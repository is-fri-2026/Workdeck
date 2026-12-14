"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  Bell,
  CircleAlert,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  ClipboardPlus,
  MessageSquareWarning,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { markNotificationsRead } from "@/app/(manager)/notification-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Enums } from "@/lib/database.types";
import {
  NOTIFICATION_LIMIT,
  markRead,
  mergeNotifications,
  notificationPayloadSchema,
  unreadCount,
  type ManagerNotification,
} from "@/lib/notifications";
import { createClient } from "@/lib/supabase/client";
import { formatRelativeDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";

// The same icons as the mobile list. A Record, so a new type fails typecheck until it has one.
const NOTIFICATION_ICONS: Record<Enums<"notification_type">, LucideIcon> = {
  order_assigned: ClipboardPlus,
  order_edited: PencilLine,
  order_cancelled: CircleX,
  decline_approved: CircleCheck,
  decline_rejected: CircleAlert,
  decline_requested: MessageSquareWarning,
  order_completed: ClipboardCheck,
};

const CONNECTION_ERROR = "Check the connection and try again.";

type NotificationsBellProps = {
  userId: string;
  /** The latest notifications from the layout, newest first. */
  notifications: ManagerNotification[];
  /** All unread notifications, not only those in the list. */
  unread: number;
};

/**
 * The manager notification center (MGR-17, A-86, Tech.md 7.4). The first list
 * comes from the layout. New notifications arrive on the private channel
 * `user:{id}:notifications` and appear without a reload (AC-16). A click marks
 * the notification as read and opens its order on /orders.
 */
export function NotificationsBell({ userId, notifications, unread }: NotificationsBellProps) {
  const router = useRouter();
  const [live, setLive] = useState<ManagerNotification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startSaving] = useTransition();

  const view = useMemo(
    () => ({
      items: mergeNotifications(notifications, live, NOTIFICATION_LIMIT),
      unread: unreadCount(notifications, unread, live),
    }),
    [notifications, unread, live],
  );
  const [shown, applyRead] = useOptimistic(view, markRead);

  useEffect(() => {
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    let cancelled = false;
    let joinedBefore = false;

    async function subscribe() {
      // Private channels authorize with the user's token, set before joining (Tech.md 15.2).
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase
        .channel(`user:${userId}:notifications`, { config: { private: true } })
        .on("broadcast", { event: "notification_created" }, (message) => {
          const parsed = notificationPayloadSchema.safeParse(message.payload);
          if (!parsed.success) return;
          setLive((current) => mergeNotifications([], [parsed.data, ...current], NOTIFICATION_LIMIT));
        })
        .subscribe((status) => {
          if (status !== "SUBSCRIBED") return;
          // Notifications sent while the channel was down come with the refreshed layout.
          if (joinedBefore) router.refresh();
          joinedBefore = true;
        });
    }

    void subscribe();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, router]);

  function save(ids: string[] | null) {
    setError(null);
    startSaving(async () => {
      applyRead(ids);
      try {
        const result = await markNotificationsRead(ids);
        if (!result.ok) setError(result.error);
      } catch {
        setError(CONNECTION_ERROR);
      }
    });
  }

  function open(item: ManagerNotification) {
    // Navigate first. A navigation started while a Server Action is pending would
    // discard that action's revalidated layout; queued after the push, the action's
    // response refreshes the bell on the order page.
    router.push(`/orders?order=${item.work_order_id}`);
    if (item.read_at === null) save([item.id]);
  }

  const badge = shown.unread > 9 ? "9+" : String(shown.unread);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="relative flex size-10 items-center justify-center rounded-lg text-white/75 transition-colors duration-150 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-primary/60 data-popup-open:bg-white/10"
        aria-label={`Notifications, ${shown.unread} unread`}
      >
        <Bell className="size-5" />
        {shown.unread > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] leading-none font-semibold text-white tabular-nums ring-2 ring-navy"
          >
            {badge}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="max-h-[min(32rem,var(--available-height))] w-96 max-w-[calc(100vw-1rem)] p-0"
      >
        <div className="sticky top-0 z-10 flex min-h-11 items-center justify-between gap-2 border-b border-border bg-popover px-4 py-1.5">
          <p className="text-sm font-semibold text-foreground">Notifications</p>
          {shown.unread > 0 && (
            <DropdownMenuItem
              closeOnClick={false}
              onClick={() => save(null)}
              className="px-2 font-medium text-primary focus:bg-primary/10 focus:text-primary"
            >
              Mark all as read
            </DropdownMenuItem>
          )}
        </div>

        {error && (
          <p role="alert" className="px-4 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {shown.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          <div className="py-1">
            {shown.items.map((item) => (
              <NotificationRow key={item.id} item={item} onSelect={() => open(item)} />
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationRow({ item, onSelect }: { item: ManagerNotification; onSelect: () => void }) {
  const Icon = NOTIFICATION_ICONS[item.type];
  const unread = item.read_at === null;

  return (
    <DropdownMenuItem
      onClick={onSelect}
      className={cn(
        "items-start gap-3 rounded-none border-l-4 py-3 pr-4 pl-3",
        // Unread rows: brand blue at 15%, a brand blue left border, a bold title and a dot (Design.md 5.9).
        unread ? "border-l-primary bg-primary/15 focus:bg-primary/20" : "border-l-transparent",
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className={cn("min-w-0 flex-1 text-sm text-foreground", unread ? "font-semibold" : "font-normal")}>
            {unread && <span className="sr-only">Unread: </span>}
            {item.title}
          </p>
          {unread && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
        </div>
        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{item.body}</p>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatRelativeDateTime(item.created_at)}</p>
      </div>
    </DropdownMenuItem>
  );
}
