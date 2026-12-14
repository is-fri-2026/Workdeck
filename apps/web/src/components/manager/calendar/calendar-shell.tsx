"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  type Modifier,
  type Over,
} from "@dnd-kit/core";
import { CircleAlert, Inbox, Info, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { scheduleOrder } from "@/app/(manager)/calendar/actions";
import { ButtonLink } from "@/components/admin/button-link";
import { EmptyState } from "@/components/admin/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import {
  applyScheduleChange,
  changeEffects,
  dayTimeline,
  pointerToSlot,
  resizedMinutes,
  SNAP_MINUTES,
  weekDropStart,
  type CalendarBreak,
  type CalendarEntry,
  type CalendarView,
  type OrderSummary,
  type Schedule,
  type ScheduleChange,
} from "@/lib/calendar";
import { dayStartIso } from "@/lib/time";
import { useIsWide } from "../order-details-pane";
import type { PickerTechnician } from "../technician-picker";
import { AssignPopover } from "./assign-popover";
import { blockKey, DragPreview } from "./calendar-block";
import { CalendarLegend } from "./calendar-legend";
import type { DragData, DropData, Ghost, PendingChange } from "./drag-types";
import { MoveConfirmPopover } from "./move-confirm-popover";
import { TechnicianColumnHeader, type TechnicianFilters, type TechnicianRow } from "./technician-row-header";
import { DEFAULT_SCALE, TimelineDay, type WorkHoursView } from "./timeline-day";
import { TimelineMonth } from "./timeline-month";
import { TimelineWeek } from "./timeline-week";
import { UnassignedPanel } from "./unassigned-panel";

export type { TechnicianRow } from "./technician-row-header";

/*
 * The manager calendar (MGR-14 to MGR-16, A-57 to A-69). It holds the
 * DndContext: a drop is turned into a change, confirmed in a popover, then saved
 * by `scheduleOrder`. The change shows at once through useOptimistic and is
 * replaced by the revalidated page, or reverted when the save fails.
 */

const MINUTE_REFRESH_MS = 60_000;

type CalendarShellProps = {
  view: CalendarView;
  date: string;
  today: string;
  /** The server's time, so the first render matches on both sides. */
  nowIso: string;
  days: string[];
  rows: TechnicianRow[];
  /** Every active technician, for the popovers and the details panel. */
  technicians: PickerTechnician[];
  entries: CalendarEntry[];
  breaks: CalendarBreak[];
  unassigned: OrderSummary[];
  workHours: WorkHoursView;
  filters: TechnicianFilters;
  loadFailed: boolean;
  /** The order details panel. While it is open it replaces the unassigned panel (A-68). */
  panel: ReactNode | null;
};

/** Where a drag would land, worked out from the drop target and the pointer. */
type Target =
  | { kind: "row"; technicianId: string; start: string }
  | { kind: "cell"; technicianId: string; day: string }
  | { kind: "unassigned" };

type Message = { tone: "error" | "info"; text: string };

/** The clock for the now line and live work (A-62, A-66), ticking every minute. */
function useNow(initialIso: string): number {
  const [now, setNow] = useState(() => Date.parse(initialIso));
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, MINUTE_REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return now;
}

function pointerOf(event: Event | null): { x: number; y: number } | null {
  if (event && "clientX" in event && "clientY" in event) {
    const { clientX, clientY } = event as MouseEvent;
    return { x: clientX, y: clientY };
  }
  return null;
}

/** The pointer decides the drop target. Keyboard drags have no pointer, so their rectangle does. */
const collisionDetection: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length > 0 ? within : rectIntersection(args);
};

function dragLabel(active: Active): string {
  return (active.data.current as DragData | undefined)?.label ?? "the order";
}

function dropLabel(over: Over): string {
  return (over.data.current as DropData | undefined)?.label ?? "the calendar";
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${dragLabel(active)}.`,
  onDragOver: ({ active, over }) =>
    over ? `${dragLabel(active)} is over ${dropLabel(over)}.` : `${dragLabel(active)} is not over a drop target.`,
  onDragEnd: ({ active, over }) =>
    over ? `${dragLabel(active)} was dropped on ${dropLabel(over)}.` : `${dragLabel(active)} was dropped.`,
  onDragCancel: ({ active }) => `Moving ${dragLabel(active)} was cancelled.`,
};

const screenReaderInstructions = {
  draggable:
    "Press Enter to open the order. To move it, press Space, use the arrow keys, then press Space to drop it or Escape to cancel.",
};

function sameGhost(a: Ghost | null, b: Ghost | null): boolean {
  if (a === null || b === null) return a === b;
  return a.start === b.start && a.minutes === b.minutes && a.technicianIds.join() === b.technicianIds.join();
}

export function CalendarShell({
  view,
  date,
  today,
  nowIso,
  days,
  rows,
  technicians,
  entries,
  breaks,
  unassigned,
  workHours,
  filters,
  loadFailed,
  panel,
}: CalendarShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const wide = useIsWide();
  const now = useNow(nowIso);

  const [scale, setScale] = useState<number | null>(null);
  const base = useMemo(() => ({ entries, unassigned }), [entries, unassigned]);
  const [data, applyOptimistic] = useOptimistic(base, applyScheduleChange);
  const [saving, startSaving] = useTransition();
  const [active, setActive] = useState<DragData | null>(null);
  const [liveGhost, setLiveGhost] = useState<Ghost | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const origin = useRef({ x: 0, y: 0, grab: 0 });

  // How far the drag has moved on screen. dnd-kit's event `delta` also adds the scroll of
  // the container under the pointer, measured against the one the drag started in, so a
  // card dragged from the panel onto the scrolled timeline landed hours late. Drops are
  // worked out in viewport coordinates instead, from the raw translate recorded here.
  const translate = useRef({ x: 0, y: 0 });
  const modifiers = useMemo<Modifier[]>(
    () => [
      ({ transform }) => {
        translate.current = { x: transform.x, y: transform.y };
        return transform;
      },
    ],
    [],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Enter opens an order, so only Space picks one up and drops it.
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Tab"] } }),
  );

  const timeline = useMemo(() => dayTimeline(date), [date]);
  const names = useMemo(() => new Map(technicians.map((technician) => [technician.id, technician.name])), [technicians]);

  const withParams = useCallback(
    (changes: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      const query = params.toString();
      return query ? `${pathname}?${query}` : pathname;
    },
    [pathname, searchParams],
  );

  const openOrder = useCallback(
    (orderId: string) => router.push(withParams({ order: orderId, edit: null }), { scroll: false }),
    [router, withParams],
  );

  const dayHref = useCallback((day: string) => withParams({ view: "day", date: day }), [withParams]);

  function technicianIdsOf(orderId: string): string[] {
    return [...new Set(data.entries.filter((entry) => entry.id === orderId).map((entry) => entry.technicianId))];
  }

  /** Where the drag is on screen now: the pointer, or for a keyboard drag the block's left edge. */
  function dragPoint(): { x: number; y: number } {
    return { x: origin.current.x + translate.current.x, y: origin.current.y + translate.current.y };
  }

  function resolveTarget(over: Over | null): Target | null {
    const drop = over?.data.current as DropData | undefined;
    if (!drop) return null;
    if (drop.kind !== "row") return drop;

    const element = document.querySelector<HTMLElement>(`[data-day-row="${drop.technicianId}"]`);
    if (!element) return null;
    // Both sides are on screen, so the row's own rect already carries the timeline's scroll.
    const px = dragPoint().x - origin.current.grab - element.getBoundingClientRect().left;
    const dayMinutes = (timeline.end - timeline.start) / 60_000;
    const start = pointerToSlot(px, scale ?? DEFAULT_SCALE, dayStartIso(date) ?? "", dayMinutes - SNAP_MINUTES);
    return { kind: "row", technicianId: drop.technicianId, start };
  }

  /** A drop as a change to confirm, a reason it cannot happen, or null when nothing would change. */
  function buildChange(drag: DragData, target: Target, anchor: { x: number; y: number }): PendingChange | string | null {
    if (drag.kind === "card") {
      if (target.kind === "unassigned") return null;
      const order = drag.order;
      const start = target.kind === "row" ? target.start : weekDropStart(order.scheduledStart, target.day);
      return {
        kind: "assign",
        order,
        previous: { start: order.scheduledStart, minutes: order.estimatedMinutes, technicianIds: [] },
        next: { start, minutes: order.estimatedMinutes, technicianIds: [target.technicianId] },
        anchor,
      };
    }

    const entry = drag.entry;
    const current = technicianIdsOf(entry.id);
    const previous: Schedule = { start: entry.scheduledStart, minutes: entry.estimatedMinutes, technicianIds: current };

    if (drag.kind === "resize") return null;

    if (target.kind === "unassigned") {
      return {
        kind: "unassign",
        order: entry,
        previous,
        next: { ...previous, technicianIds: current.filter((id) => id !== entry.technicianId) },
        draggedTechnicianId: entry.technicianId,
        anchor,
      };
    }

    // A move keeps the duration. Moving the time moves every technician's block (A-60).
    const start = target.kind === "row" ? target.start : weekDropStart(entry.scheduledStart, target.day);
    if (target.technicianId !== entry.technicianId && current.includes(target.technicianId)) {
      return `${names.get(target.technicianId) ?? "That technician"} is already on ${entry.orderCode}.`;
    }
    const next: Schedule = {
      start,
      minutes: entry.estimatedMinutes,
      technicianIds: current.map((id) => (id === entry.technicianId ? target.technicianId : id)),
    };
    if (changeEffects(previous, next).unchanged) return null;
    return {
      kind: target.technicianId === entry.technicianId ? "move" : "reassign",
      order: entry,
      previous,
      next,
      draggedTechnicianId: entry.technicianId,
      anchor,
    };
  }

  function resizeChange(entry: CalendarEntry, deltaX: number, anchor: { x: number; y: number }): PendingChange | null {
    const minutes = resizedMinutes(entry.estimatedMinutes, deltaX, scale ?? DEFAULT_SCALE);
    if (minutes === entry.estimatedMinutes) return null;
    const current = technicianIdsOf(entry.id);
    return {
      kind: "resize",
      order: entry,
      previous: { start: entry.scheduledStart, minutes: entry.estimatedMinutes, technicianIds: current },
      next: { start: entry.scheduledStart, minutes, technicianIds: current },
      draggedTechnicianId: entry.technicianId,
      anchor,
    };
  }

  function handleDragStart(event: DragStartEvent) {
    const drag = event.active.data.current as DragData | undefined;
    if (!drag) return;
    const initial = event.active.rect.current.initial;
    const pointer = pointerOf(event.activatorEvent) ?? {
      x: (initial?.left ?? 0) + 1,
      y: (initial?.top ?? 0) + (initial?.height ?? 0) / 2,
    };
    // A block keeps the spot where it was grabbed; a card lands where the pointer is.
    origin.current = { ...pointer, grab: drag.kind === "block" && initial ? pointer.x - initial.left : 0 };
    setActive(drag);
    setPending(null);
    setMessage(null);
    setSheetOpen(false);
  }

  function handleDragMove(event: DragMoveEvent) {
    const drag = event.active.data.current as DragData | undefined;
    if (!drag || view !== "day") return;
    let ghost: Ghost | null = null;
    if (drag.kind === "resize") {
      ghost = resizeChange(drag.entry, event.delta.x, { x: 0, y: 0 })?.next ?? null;
    } else {
      const target = resolveTarget(event.over);
      if (target?.kind === "row") {
        const change = buildChange(drag, target, { x: 0, y: 0 });
        if (change && typeof change !== "string") ghost = change.next;
      }
    }
    setLiveGhost((current) => (sameGhost(current, ghost) ? current : ghost));
  }

  function handleDragEnd(event: DragEndEvent) {
    const drag = event.active.data.current as DragData | undefined;
    setActive(null);
    setLiveGhost(null);
    if (!drag) return;
    const anchor = dragPoint();

    if (drag.kind === "resize") {
      setPending(resizeChange(drag.entry, event.delta.x, anchor));
      return;
    }
    const target = resolveTarget(event.over);
    if (!target) return;
    const change = buildChange(drag, target, anchor);
    if (typeof change === "string") setMessage({ tone: "info", text: change });
    else setPending(change);
  }

  function handleDragCancel() {
    setActive(null);
    setLiveGhost(null);
  }

  function confirm(technicianIds?: string[]) {
    if (!pending) return;
    const change: ScheduleChange = {
      orderId: pending.order.id,
      start: pending.next.start,
      minutes: pending.next.minutes,
      technicianIds: technicianIds ?? pending.next.technicianIds,
    };
    const code = pending.order.orderCode;
    setPending(null);
    setMessage(null);
    startSaving(async () => {
      applyOptimistic(change);
      try {
        const result = await scheduleOrder(change.orderId, change.start, change.minutes, change.technicianIds);
        if (!result.ok) setMessage({ tone: "error", text: `${code} was not changed. ${result.error}` });
      } catch {
        setMessage({ tone: "error", text: `${code} was not changed. Check the connection and try again.` });
      }
    });
  }

  function clearFilters() {
    router.replace(withParams({ q: null, availability: null, specialization: null }), { scroll: false });
  }

  const ghost = pending ? (pending.kind === "unassign" ? null : pending.next) : liveGhost;
  const draggingKey =
    active?.kind === "block"
      ? blockKey(active.entry)
      : pending?.draggedTechnicianId
        ? `${pending.order.id}:${pending.draggedTechnicianId}`
        : null;
  const filtered = Boolean(filters.search || filters.availability || filters.specialization);

  const corner = <TechnicianColumnHeader filters={filters} />;
  const empty = filtered ? (
    <EmptyState
      icon="search"
      title="No technicians match these filters."
      description="Try a different search or filter."
      action={
        <Button type="button" variant="outline" className="h-9 bg-card" onClick={clearFilters}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon="technicians"
      title="No technicians yet."
      description="Add technicians on the Team page to schedule their work."
      action={
        <ButtonLink href="/team" variant="outline" className="h-9 bg-card">
          Go to Team
        </ButtonLink>
      }
    />
  );

  const unassignedPanel = (className?: string) => (
    <UnassignedPanel
      orders={data.unassigned}
      now={now}
      draggable={view !== "month"}
      blockDragging={active?.kind === "block"}
      onOpenOrder={openOrder}
      className={className}
    />
  );

  return (
    <DndContext
      id="calendar-dnd"
      sensors={sensors}
      modifiers={modifiers}
      collisionDetection={collisionDetection}
      accessibility={{ announcements, screenReaderInstructions }}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex flex-col gap-3">
        {loadFailed && (
          <Alert variant="destructive" role="alert">
            <CircleAlert />
            <AlertTitle>Part of the calendar could not be loaded.</AlertTitle>
            <AlertDescription>Reload the page to try again.</AlertDescription>
          </Alert>
        )}

        <div aria-live="polite" className="empty:hidden">
          {saving ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner /> Saving the change…
            </p>
          ) : message ? (
            <div
              role={message.tone === "error" ? "alert" : undefined}
              className={
                message.tone === "error"
                  ? "flex items-start gap-2 rounded-lg border border-destructive/30 bg-priority-urgent px-3 py-2 text-sm text-destructive"
                  : "flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground"
              }
            >
              {message.tone === "error" ? (
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <p className="flex-1">{message.text}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Dismiss"
                onClick={() => setMessage(null)}
              >
                <X />
              </Button>
            </div>
          ) : null}
        </div>

        {!wide && !panel && (
          <div className="flex justify-end">
            <Button type="button" variant="outline" className="h-9 bg-card" onClick={() => setSheetOpen(true)}>
              <Inbox aria-hidden="true" />
              Unassigned orders ({data.unassigned.length})
            </Button>
          </div>
        )}

        <div className="flex h-[calc(100dvh-13rem)] min-h-[34rem] items-stretch gap-4">
          <section
            aria-label="Technician schedules"
            className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
          >
            {view === "day" ? (
              <TimelineDay
                date={date}
                today={today}
                now={now}
                rows={rows}
                entries={data.entries}
                breaks={breaks}
                workHours={workHours}
                scale={scale}
                onScaleChange={setScale}
                ghost={ghost}
                draggingKey={draggingKey}
                corner={corner}
                empty={empty}
                onOpenOrder={openOrder}
              />
            ) : view === "week" ? (
              <TimelineWeek
                days={days}
                today={today}
                now={now}
                rows={rows}
                entries={data.entries}
                breaks={breaks}
                draggingKey={draggingKey}
                corner={corner}
                empty={empty}
                onOpenOrder={openOrder}
              />
            ) : (
              <TimelineMonth
                days={days}
                today={today}
                rows={rows}
                entries={data.entries}
                corner={corner}
                empty={empty}
                dayHref={dayHref}
              />
            )}
            <CalendarLegend />
          </section>

          {panel ?? (wide ? unassignedPanel("w-[21rem] shrink-0") : null)}
        </div>
      </div>

      {!wide && !panel && (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-sm">
            <SheetTitle className="sr-only">Unassigned orders</SheetTitle>
            <SheetDescription className="sr-only">
              Drag an order onto a technician to schedule it. The sheet closes while you drag.
            </SheetDescription>
            {unassignedPanel("h-full rounded-none border-0 shadow-none")}
          </SheetContent>
        </Sheet>
      )}

      <DragOverlay dropAnimation={null}>
        {active && active.kind !== "resize" ? (
          <DragPreview order={active.kind === "card" ? active.order : active.entry} />
        ) : null}
      </DragOverlay>

      {pending &&
        (pending.kind === "assign" ? (
          <AssignPopover
            key={`${pending.order.id}|${pending.next.start}|${pending.next.technicianIds.join()}`}
            change={pending}
            technicians={technicians}
            entries={data.entries}
            saving={saving}
            onCancel={() => setPending(null)}
            onConfirm={confirm}
          />
        ) : (
          <MoveConfirmPopover
            key={`${pending.kind}|${pending.order.id}|${pending.next.start}|${pending.next.minutes}|${pending.next.technicianIds.join()}`}
            change={pending}
            technicians={technicians}
            saving={saving}
            onCancel={() => setPending(null)}
            onConfirm={() => confirm()}
          />
        ))}
    </DndContext>
  );
}
