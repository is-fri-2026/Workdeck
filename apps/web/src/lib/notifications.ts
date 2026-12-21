import { z } from "zod";
// Relative paths, not "@/", so Vitest can load this file without the app's path alias.
import { Constants, type Tables } from "./database.types";

/*
 * The manager notification center (MGR-17, A-86, Tech.md 7.4). The layout reads
 * the latest rows through RLS, and Realtime adds each new one without a reload
 * (AC-16). Pure, so the merge and the read state are unit tested in
 * notifications.test.ts.
 */

export type ManagerNotification = Pick<
  Tables<"notifications">,
  "id" | "type" | "title" | "body" | "read_at" | "created_at" | "work_order_id"
>;

/** What the bell shows: the merged list and the number of unread notifications. */
export type NotificationView = { items: ManagerNotification[]; unread: number };

export const NOTIFICATION_LIMIT = 20;

export const NOTIFICATION_COLUMNS = "id, type, title, body, read_at, created_at, work_order_id";

/**
 * The `notification_created` payload from `private.dispatch_notification`
 * (DB.md 7.2). A new notification is always unread.
 */
export const notificationPayloadSchema = z
  .object({
    id: z.guid(),
    type: z.enum(Constants.public.Enums.notification_type),
    work_order_id: z.guid(),
    title: z.string(),
    body: z.string(),
    created_at: z.iso.datetime({ offset: true }),
  })
  .transform((payload): ManagerNotification => ({ ...payload, read_at: null }));

/** Newest first. Equal times fall back to the ID, so the order never jumps. */
function newestFirst(a: ManagerNotification, b: ManagerNotification): number {
  return Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id);
}

/**
 * The server rows plus the live ones, without duplicates, newest first, cut to
 * `limit`. A server row wins over a live copy, because it carries `read_at`.
 */
export function mergeNotifications(
  server: readonly ManagerNotification[],
  live: readonly ManagerNotification[],
  limit: number,
): ManagerNotification[] {
  const seen = new Set(server.map((item) => item.id));
  const extra = live.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return [...server, ...extra].sort(newestFirst).slice(0, limit);
}

/** The server's unread count, plus the unread live notifications it does not know yet. */
export function unreadCount(
  server: readonly ManagerNotification[],
  serverUnread: number,
  live: readonly ManagerNotification[],
): number {
  const known = new Set(server.map((item) => item.id));
  const fresh = new Set(live.filter((item) => item.read_at === null && !known.has(item.id)).map((item) => item.id));
  return serverUnread + fresh.size;
}

/**
 * The optimistic reducer for `useOptimistic`: marks the given notifications as
 * read, or all of them for `null`, until the revalidated layout arrives.
 */
export function markRead(
  view: NotificationView,
  ids: readonly string[] | null,
  now: string = new Date().toISOString(),
): NotificationView {
  if (ids === null) {
    return { items: view.items.map((item) => (item.read_at ? item : { ...item, read_at: now })), unread: 0 };
  }

  const wanted = new Set(ids);
  let marked = 0;
  const items = view.items.map((item) => {
    if (item.read_at || !wanted.has(item.id)) return item;
    marked += 1;
    return { ...item, read_at: now };
  });
  return { items, unread: Math.max(0, view.unread - marked) };
}
