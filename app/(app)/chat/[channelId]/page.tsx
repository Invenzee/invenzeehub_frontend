import { Suspense } from "react";
import { ChatLayout } from "@/components/chat/chat-layout";

export default async function ChatChannelPage({
  params,
}: {
  params: Promise<{ channelId: string }>;
}) {
  const { channelId } = await params;
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
          Loading chat…
        </div>
      }
    >
      <ChatLayout channelId={channelId} />
    </Suspense>
  );
}
