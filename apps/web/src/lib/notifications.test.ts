import { describe, expect, it } from "vitest";
import { markRead, mergeNotifications, unreadCount, type ManagerNotification } from "./notifications";

function notification(id: string, createdAt: string, readAt: string | null = null): ManagerNotification {
  return {
    id,
    type: "decline_requested",
    title: "Decline requested",
    body: "WO-00042 · Boiler service · 14 Dec, 09:00",
    read_at: readAt,
    created_at: createdAt,
    work_order_id: "order-1",
  };
}

describe("manager notifications", () => {
  it("merges server and live rows without duplicates, newest first, cut to the limit", () => {
    const server = [
      notification("b", "2026-12-14T09:00:00.000001+00:00", "2026-12-14T09:05:00+00:00"),
      notification("a", "2026-12-14T08:00:00+00:00"),
    ];
    const live = [
      notification("c", "2026-12-14T10:00:00.5+00:00"),
      notification("b", "2026-12-14T09:00:00.000001+00:00"),
    ];

    const merged = mergeNotifications(server, live, 2);

    expect(merged.map((item) => item.id)).toEqual(["c", "b"]);
    // The server copy wins, because it carries the read state.
    expect(merged[1].read_at).toBe("2026-12-14T09:05:00+00:00");
  });

  it("adds only the live notifications the server count does not include", () => {
    const server = [notification("a", "2026-12-14T08:00:00+00:00")];
    const live = [
      notification("a", "2026-12-14T08:00:00+00:00"),
      notification("c", "2026-12-14T10:00:00+00:00"),
      notification("d", "2026-12-14T11:00:00+00:00"),
    ];

    expect(unreadCount(server, 5, live)).toBe(7);
    expect(unreadCount(server, 5, [])).toBe(5);
  });

  it("marks one notification, or all of them, as read", () => {
    const now = "2026-12-14T12:00:00+00:00";
    const view = {
      items: [
        notification("a", "2026-12-14T10:00:00+00:00"),
        notification("b", "2026-12-14T09:00:00+00:00", "2026-12-14T09:30:00+00:00"),
        notification("c", "2026-12-14T08:00:00+00:00"),
      ],
      unread: 6,
    };

    const one = markRead(view, ["a", "b"], now);
    expect(one.items.map((item) => item.read_at)).toEqual([now, "2026-12-14T09:30:00+00:00", null]);
    expect(one.unread).toBe(5);

    const all = markRead(view, null, now);
    expect(all.items.every((item) => item.read_at !== null)).toBe(true);
    expect(all.unread).toBe(0);
  });
});
