import type {
  NotificationType,
  CardPriority,
  UserDepartment,
  UserRole,
  UserStatus,
} from "./types";

export const USER_ROLES: { value: UserRole; label: string }[] = [
  { value: "super_admin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "member", label: "Member" },
];

/** Roles that can be assigned when inviting users (not super_admin). */
export const INVITE_ROLES: { value: UserRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "member", label: "Member" },
];

export const USER_DEPARTMENTS: { value: UserDepartment; label: string }[] = [
  { value: "dev", label: "Development" },
  { value: "design", label: "Design" },
  { value: "video", label: "Video" },
  { value: "marketing", label: "Marketing" },
  { value: "leadgen", label: "Lead Gen" },
  { value: "sales", label: "Sales" },
  { value: "coldcall", label: "Cold Call" },
  { value: "other", label: "Other" },
];

export const USER_STATUSES: { value: UserStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "invited", label: "Invited" },
  { value: "disabled", label: "Disabled" },
];

export const ADMIN_ROLES: UserRole[] = ["super_admin", "admin"];

/** Roles eligible to be assigned as workspace owners. */
export const WORKSPACE_OWNER_ROLES: UserRole[] = ["super_admin", "admin"];

/** Roles eligible to be workspace members (managers run boards; members are rostered). */
export const WORKSPACE_MEMBER_ROLES: UserRole[] = ["manager", "member"];

export const CARD_PRIORITIES: { value: CardPriority; label: string; color: string }[] = [
  { value: "low", label: "Low", color: "bg-slate-400" },
  { value: "medium", label: "Medium", color: "bg-sky-500" },
  { value: "high", label: "High", color: "bg-amber-500" },
  { value: "urgent", label: "Urgent", color: "bg-rose-500" },
];

export function formatCardPriority(priority: CardPriority) {
  return CARD_PRIORITIES.find((p) => p.value === priority)?.label ?? priority;
}

export function formatRole(role: UserRole) {
  return USER_ROLES.find((r) => r.value === role)?.label ?? role;
}

export function formatDepartment(department: UserDepartment) {
  return USER_DEPARTMENTS.find((d) => d.value === department)?.label ?? department;
}

export function formatStatus(status: UserStatus) {
  return USER_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export const NOTIFICATION_TYPES: { value: NotificationType; label: string }[] = [
  { value: "mention", label: "Mention" },
  { value: "assigned", label: "Assigned" },
  { value: "due_soon", label: "Due soon" },
  { value: "comment", label: "Comment" },
  { value: "card_moved", label: "Card moved" },
  { value: "message", label: "Message" },
  { value: "board_invite", label: "Board invite" },
  { value: "board_delete_request", label: "Delete request" },
  { value: "board_delete_approved", label: "Delete approved" },
  { value: "board_delete_rejected", label: "Delete rejected" },
];

export function formatNotificationType(type: NotificationType) {
  return NOTIFICATION_TYPES.find((t) => t.value === type)?.label ?? type;
}
