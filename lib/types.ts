export type UserRole = "super_admin" | "admin" | "manager" | "member";

export type UserStatus = "active" | "invited" | "disabled";

export type UserDepartment =
  | "dev"
  | "design"
  | "video"
  | "marketing"
  | "leadgen"
  | "sales"
  | "coldcall"
  | "other";

export interface User {
  _id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  department: UserDepartment;
  status: UserStatus;
  hasPassword?: boolean;
  accessExpiresAt?: string | null;
  uiPrefs?: {
    theme?: "light" | "dark";
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkspaceUser {
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: UserRole;
  department: UserDepartment;
}

export interface Workspace {
  _id: string;
  name: string;
  description: string;
  status: "active" | "archived";
  owners: WorkspaceUser[];
  members: WorkspaceUser[];
  createdBy: WorkspaceUser;
  createdAt: string;
  updatedAt: string;
}

export interface BoardMember {
  user: WorkspaceUser;
  addedBy?: WorkspaceUser | string | null;
  addedAt?: string;
}

export interface Board {
  _id: string;
  workspace: string | { _id: string; name: string; status?: string };
  name: string;
  position: number;
  members: BoardMember[];
  createdBy?: WorkspaceUser | string | null;
  createdAt: string;
  updatedAt: string;
}

export type BoardDeleteRequestStatus = "pending" | "approved" | "rejected";

export interface BoardDeleteRequest {
  _id: string;
  board: string | { _id: string; name: string; workspace?: string; position?: number };
  workspace: string | { _id: string; name: string; status?: string };
  boardName: string;
  requestedBy: WorkspaceUser;
  status: BoardDeleteRequestStatus;
  reviewedBy?: WorkspaceUser | null;
  reviewedAt?: string | null;
  reason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KanbanList {
  _id: string;
  board: string;
  title: string;
  position: number;
  cards: KanbanCard[];
  createdAt: string;
  updatedAt: string;
}

export type CardPriority = "low" | "medium" | "high" | "urgent";

export interface CardLabel {
  name: string;
  color: string;
}

export interface ChecklistItem {
  _id?: string;
  text: string;
  done: boolean;
}

export interface KanbanCard {
  _id: string;
  list: string;
  workspace: string;
  title: string;
  description: string;
  assignees: WorkspaceUser[];
  watchers?: WorkspaceUser[];
  labels: CardLabel[];
  checklist: ChecklistItem[];
  dueDate: string | null;
  startDate?: string | null;
  dueComplete?: boolean;
  isArchived?: boolean;
  priority: CardPriority;
  position: number;
  coverUrl?: string | null;
  coverAttachmentId?: string | null;
  commentCount?: number;
  attachmentCount?: number;
  attachments?: CardAttachment[];
  createdBy: WorkspaceUser;
  createdAt: string;
  updatedAt: string;
}

export interface CardAttachment {
  _id: string;
  url: string;
  filename: string;
  uploadedBy: WorkspaceUser | string;
  size: number;
  mimeType?: string;
  isCover?: boolean;
  createdAt?: string;
}

export interface KanbanData {
  board: Board;
  lists: KanbanList[];
  workspace: {
    _id: string;
    name: string;
    status: "active" | "archived";
  };
}

export interface CommentReaction {
  emoji: string;
  userIds: string[];
}

export interface CardComment {
  _id: string;
  card: string;
  author: WorkspaceUser;
  text: string;
  mentions: WorkspaceUser[];
  attachments: { url: string; filename: string; size?: number }[];
  reactions?: CommentReaction[];
  createdAt: string;
  updatedAt: string;
}

export type ActivityAction =
  | "created"
  | "moved"
  | "assigned"
  | "unassigned"
  | "commented"
  | "due_date_changed"
  | "priority_changed"
  | "label_added"
  | "label_removed"
  | "checklist_updated"
  | "attachment_added"
  | "attachment_removed"
  | "title_changed"
  | "description_changed"
  | "archived"
  | "unarchived"
  | "copied"
  | "watcher_added"
  | "watcher_removed"
  | "shared";

export interface CardActivity {
  _id: string;
  card: string | null;
  workspace: string;
  action: ActivityAction;
  actor: WorkspaceUser;
  meta: Record<string, unknown>;
  timestamp: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
  code?: string;
  details?: unknown;
}

export interface AuthSession {
  accessToken: string;
  user: User;
  requiresPasswordSetup: boolean;
}

export type NotificationType =
  | "mention"
  | "assigned"
  | "due_soon"
  | "comment"
  | "card_moved"
  | "message"
  | "board_invite"
  | "board_delete_request"
  | "board_delete_approved"
  | "board_delete_rejected";

export type NotificationSourceType =
  | "card"
  | "message"
  | "board"
  | "channel"
  | "board_delete_request";

export interface Notification {
  _id: string;
  user: string;
  type: NotificationType;
  sourceType: NotificationSourceType;
  sourceId: string;
  title: string;
  body: string;
  read: boolean;
  channelDelivered?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UnreadCount {
  unreadCount: number;
}

export type ChannelType = "public" | "private" | "dm";

export interface Channel {
  _id: string;
  workspace: string | null;
  name: string | null;
  topic?: string;
  description?: string;
  type: ChannelType;
  members: WorkspaceUser[];
  createdBy: WorkspaceUser | string;
  dmKey?: string | null;
  isMember?: boolean;
  unreadCount?: number;
  hasUnread?: boolean;
  isMuted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatUnreadSummary {
  totalUnread: number;
  channelsWithUnread: number;
}

export interface MessageAttachment {
  _id?: string;
  url: string;
  filename: string;
  size?: number;
  mimeType?: string;
  publicId?: string | null;
  resourceType?: string;
  uploadedBy?: WorkspaceUser | string;
}

export interface MessageReaction {
  emoji: string;
  users: WorkspaceUser[] | string[];
}

export interface ChatMessage {
  _id: string;
  channel: string | Channel;
  sender: WorkspaceUser;
  text: string;
  contentFormat?: "plain" | "html";
  attachments: MessageAttachment[];
  mentions: WorkspaceUser[];
  parentMessage: string | null;
  reactions: MessageReaction[];
  editedAt: string | null;
  pinnedAt?: string | null;
  pinnedBy?: WorkspaceUser | string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageListMeta {
  hasMore: boolean;
  nextCursor: string | null;
}

export interface ThreadData {
  parent: ChatMessage;
  replies: ChatMessage[];
}
