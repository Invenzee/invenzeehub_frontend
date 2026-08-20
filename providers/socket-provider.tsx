"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { io, type Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { getAccessToken } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import type { ChatMessage } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

type TypingUser = { userId: string; name: string };

type SocketContextValue = {
  socket: Socket | null;
  onlineUserIds: Set<string>;
  typingByChannel: Record<string, TypingUser[]>;
  joinCard: (cardId: string) => void;
  leaveCard: (cardId: string) => void;
  joinChannel: (channelId: string) => void;
  leaveChannel: (channelId: string) => void;
  startTyping: (channelId: string) => void;
  stopTyping: (channelId: string) => void;
  isOnline: (userId: string) => boolean;
};

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  onlineUserIds: new Set(),
  typingByChannel: {},
  joinCard: () => {},
  leaveCard: () => {},
  joinChannel: () => {},
  leaveChannel: () => {},
  startTyping: () => {},
  stopTyping: () => {},
  isOnline: () => false,
});

function channelIdOf(message: ChatMessage | { channel?: string | { _id?: string } }) {
  const ch = message?.channel;
  if (!ch) return null;
  return typeof ch === "string" ? ch : ch._id || null;
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [typingByChannel, setTypingByChannel] = useState<Record<string, TypingUser[]>>(
    {}
  );

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setOnlineUserIds(new Set());
      setTypingByChannel({});
      return;
    }

    const token = getAccessToken();
    if (!token) return;

    const client = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    client.on("notification:new", () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    });

    client.on("comment:new", (comment: { card?: string | { _id?: string } }) => {
      const cardId =
        typeof comment?.card === "string"
          ? comment.card
          : comment?.card?._id;
      if (cardId) {
        queryClient.invalidateQueries({ queryKey: ["comments", cardId] });
        queryClient.invalidateQueries({ queryKey: ["card", cardId] });
      }
      queryClient.invalidateQueries({ queryKey: ["kanban"] });
    });

    const invalidateMessage = (message: ChatMessage) => {
      const channelId = channelIdOf(message);
      if (channelId) {
        queryClient.invalidateQueries({ queryKey: ["messages", channelId] });
        queryClient.invalidateQueries({ queryKey: ["pins", channelId] });
      }
      if (message.parentMessage) {
        queryClient.invalidateQueries({ queryKey: ["thread", message.parentMessage] });
      } else if (message._id) {
        queryClient.invalidateQueries({ queryKey: ["thread", message._id] });
      }
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["chat", "unread-summary"] });
    };

    client.on("message:new", (message: ChatMessage) => invalidateMessage(message));
    client.on("message:updated", (message: ChatMessage) => invalidateMessage(message));
    client.on("message:pinned", (message: ChatMessage) => invalidateMessage(message));
    client.on("message:unpinned", (message: ChatMessage) => invalidateMessage(message));
    client.on("reaction:updated", (message: ChatMessage) => invalidateMessage(message));

    client.on("message:deleted", (payload: {
      id: string;
      channelId: string;
      parentMessage: string | null;
    }) => {
      if (payload.channelId) {
        queryClient.invalidateQueries({ queryKey: ["messages", payload.channelId] });
        queryClient.invalidateQueries({ queryKey: ["pins", payload.channelId] });
      }
      if (payload.parentMessage) {
        queryClient.invalidateQueries({ queryKey: ["thread", payload.parentMessage] });
      }
      if (payload.id) {
        queryClient.invalidateQueries({ queryKey: ["thread", payload.id] });
      }
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["chat", "unread-summary"] });
    });

    client.on("channel:unread", () => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["chat", "unread-summary"] });
    });

    client.on("presence:snapshot", (payload: { onlineUserIds?: string[] }) => {
      setOnlineUserIds(new Set(payload.onlineUserIds || []));
    });

    client.on("presence:update", (payload: { userId: string; online: boolean }) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (payload.online) next.add(payload.userId);
        else next.delete(payload.userId);
        return next;
      });
    });

    client.on(
      "typing:start",
      (payload: { channelId: string; userId: string; name: string }) => {
        if (payload.userId === user._id) return;
        setTypingByChannel((prev) => {
          const list = prev[payload.channelId] || [];
          if (list.some((t) => t.userId === payload.userId)) return prev;
          return {
            ...prev,
            [payload.channelId]: [
              ...list,
              { userId: payload.userId, name: payload.name },
            ],
          };
        });
      }
    );

    client.on("typing:stop", (payload: { channelId: string; userId: string }) => {
      setTypingByChannel((prev) => {
        const list = (prev[payload.channelId] || []).filter(
          (t) => t.userId !== payload.userId
        );
        return { ...prev, [payload.channelId]: list };
      });
    });

    setSocket(client);

    return () => {
      client.disconnect();
      setSocket(null);
    };
  }, [user, queryClient]);

  const joinChannel = useCallback(
    (channelId: string) => socket?.emit("join:channel", channelId),
    [socket]
  );
  const leaveChannel = useCallback(
    (channelId: string) => socket?.emit("leave:channel", channelId),
    [socket]
  );
  const startTyping = useCallback(
    (channelId: string) => socket?.emit("typing:start", channelId),
    [socket]
  );
  const stopTyping = useCallback(
    (channelId: string) => socket?.emit("typing:stop", channelId),
    [socket]
  );
  const isOnline = useCallback(
    (userId: string) => onlineUserIds.has(userId),
    [onlineUserIds]
  );

  const value = useMemo(
    () => ({
      socket,
      onlineUserIds,
      typingByChannel,
      joinCard: (cardId: string) => socket?.emit("join:card", cardId),
      leaveCard: (cardId: string) => socket?.emit("leave:card", cardId),
      joinChannel,
      leaveChannel,
      startTyping,
      stopTyping,
      isOnline,
    }),
    [
      socket,
      onlineUserIds,
      typingByChannel,
      joinChannel,
      leaveChannel,
      startTyping,
      stopTyping,
      isOnline,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
