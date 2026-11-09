import type { CSSProperties } from "react";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChartColumn,
  CircleCheck,
  ClipboardList,
  Clock,
  House,
  Settings,
  Sun,
  UserRound,
  UsersRound,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/*
 * The sign-in page's brand panel, from the prototype, in English. The product
 * preview is a static illustration: it reads no data and is hidden from
 * assistive technology. It uses only Workdeck's own statuses and screens.
 */

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Zap, title: "Faster response times", text: "More orders resolved every day." },
  { icon: UsersRound, title: "Better visibility", text: "All your data in one place." },
  { icon: ChartColumn, title: "Happier customers", text: "Quality service and full traceability." },
];

const GLOW: CSSProperties = {
  backgroundImage: [
    "radial-gradient(55% 40% at 85% 35%, color-mix(in srgb, var(--primary) 26%, transparent), transparent 70%)",
    "radial-gradient(60% 35% at 15% 105%, color-mix(in srgb, var(--primary) 24%, transparent), transparent 70%)",
    "radial-gradient(40% 30% at 0% 0%, color-mix(in srgb, var(--primary) 14%, transparent), transparent 70%)",
  ].join(", "),
};

export function BrandPanel({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        "relative isolate flex-col justify-between gap-8 overflow-hidden bg-navy px-12 py-10 text-white xl:px-16",
        className,
      )}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10" style={GLOW} />

      <div>
        <Logo size="lg" inverted />
        <p className="mt-8 max-w-[36rem] text-[30px] leading-[1.25] font-bold tracking-tight text-brand-tint">
          The complete platform for managing field service and work orders.
        </p>
        <p className="mt-3 text-base text-white/75">
          Higher productivity. Better organization. Happier customers.
        </p>
      </div>

      <ProductPreview className="hidden xl:block" />

      <div>
        <ul className="grid grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-brand-tint ring-1 ring-white/10">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-xs leading-normal text-white/65">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8 border-t border-white/10 pt-6 text-base text-white/65">
          In the field. Always one step ahead.
        </p>
      </div>
    </aside>
  );
}

/* ---- Product preview (illustration only) ---- */

const NAV: { icon: LucideIcon; label: string }[] = [
  { icon: House, label: "Dashboard" },
  { icon: ClipboardList, label: "Work orders" },
  { icon: CalendarDays, label: "Calendar" },
  { icon: UserRound, label: "Technicians" },
  { icon: ChartColumn, label: "Workload" },
  { icon: Bell, label: "Notifications" },
  { icon: Settings, label: "Settings" },
];

const KPIS: { icon: LucideIcon; value: number; label: string; tone: string }[] = [
  { icon: ClipboardList, value: 24, label: "Active orders", tone: "text-primary" },
  { icon: UsersRound, value: 8, label: "On site", tone: "text-availability-on-site" },
  { icon: CircleCheck, value: 18, label: "Completed today", tone: "text-status-completed-foreground" },
  { icon: Clock, value: 6, label: "Waiting", tone: "text-status-waiting-foreground" },
];

// Full class names, so Tailwind finds them. Colors are the Design.md status tokens.
const STATUS = {
  in_progress: {
    label: "In progress",
    dot: "bg-status-in-progress-foreground",
    ring: "border-status-in-progress-foreground",
    color: "var(--color-status-in-progress-foreground)",
  },
  scheduled: {
    label: "Scheduled",
    dot: "bg-status-scheduled-foreground",
    ring: "border-status-scheduled-foreground",
    color: "var(--color-status-scheduled-foreground)",
  },
  waiting: {
    label: "Waiting",
    dot: "bg-status-waiting-foreground",
    ring: "border-status-waiting-foreground",
    color: "var(--color-status-waiting-foreground)",
  },
  completed: {
    label: "Completed",
    dot: "bg-status-completed-foreground",
    ring: "border-status-completed-foreground",
    color: "var(--color-status-completed-foreground)",
  },
} as const;

type StatusKey = keyof typeof STATUS;

const SCHEDULE: { time: string; title: string; place: string; status: StatusKey }[] = [
  { time: "08:00", title: "Air conditioner service", place: "Northside Offices · Ljubljana", status: "in_progress" },
  { time: "10:30", title: "Electrical wiring repair", place: "Central Market · Kranj", status: "scheduled" },
  { time: "13:00", title: "Routine system inspection", place: "Riverside Clinic · Mengeš", status: "scheduled" },
  { time: "15:30", title: "Filter replacement", place: "City Library · Ljubljana", status: "waiting" },
];

const TOTALS: { status: StatusKey; count: number }[] = [
  { status: "completed", count: 18 },
  { status: "in_progress", count: 16 },
  { status: "waiting", count: 6 },
  { status: "scheduled", count: 16 },
];

const TOTAL_ORDERS = TOTALS.reduce((sum, { count }) => sum + count, 0);

const DONUT: CSSProperties = (() => {
  let start = 0;
  const stops = TOTALS.map(({ status, count }) => {
    const end = start + (count / TOTAL_ORDERS) * 100;
    const stop = `${STATUS[status].color} ${start}% ${end}%`;
    start = end;
    return stop;
  });
  const ring = "radial-gradient(farthest-side, transparent calc(100% - 12px), #000 calc(100% - 11px))";
  return {
    backgroundImage: `conic-gradient(${stops.join(", ")})`,
    mask: ring,
    WebkitMask: ring,
  };
})();

const SURFACE = "rounded-lg border border-white/10 bg-white/[0.04]";

function ProductPreview({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "w-full rounded-2xl border border-white/10 bg-white/[0.03] p-3 backdrop-blur-sm select-none",
        className,
      )}
    >
      <div className="flex gap-4">
        <div className="w-36 shrink-0 py-1">
          <Logo size="xs" inverted className="px-2 py-2" />
          <div className="mt-3 flex flex-col gap-1">
            {NAV.map(({ icon: Icon, label }, index) => (
              <div
                key={label}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px]",
                  index === 0 ? "bg-primary font-medium text-white" : "text-white/60",
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1 py-2 pr-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-base font-semibold">Good morning, Janez!</p>
              <p className="mt-0.5 text-[11px] text-white/55">
                Here’s what’s happening in the field today.
              </p>
            </div>
            <p className="flex shrink-0 items-center gap-2 text-[11px] text-white/55">
              Tue, 14 May
              <Sun className="size-3.5" />
            </p>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2.5">
            {KPIS.map(({ icon: Icon, value, label, tone }) => (
              <div key={label} className={cn(SURFACE, "p-2.5")}>
                <span className={cn("flex size-6 items-center justify-center rounded-md bg-white/10", tone)}>
                  <Icon className="size-3.5" />
                </span>
                <p className="mt-2 text-xl leading-none font-bold tabular-nums">{value}</p>
                <p className="mt-1 text-[10px] text-white/55">{label}</p>
              </div>
            ))}
          </div>

          <div className="mt-2.5 grid grid-cols-[1.4fr_1fr] gap-2.5">
            <div className={cn(SURFACE, "p-3")}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Today’s schedule</p>
                <span className="flex items-center gap-1 text-[10px] text-brand-tint/80">
                  View all
                  <ArrowRight className="size-3" />
                </span>
              </div>
              <div className="mt-3 flex flex-col gap-3">
                {SCHEDULE.map(({ time, title, place, status }, index) => (
                  <div key={time} className="grid grid-cols-[30px_10px_minmax(0,1fr)_auto] items-start gap-x-2">
                    <span className="text-[10px] text-white/60 tabular-nums">{time}</span>
                    <span className="relative flex justify-center self-stretch pt-[3px]">
                      <span className={cn("size-2.5 rounded-full border-2 bg-navy", STATUS[status].ring)} />
                      {index < SCHEDULE.length - 1 && (
                        <span className="absolute top-4 -bottom-3 w-px bg-white/15" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium">{title}</p>
                      <p className="truncate text-[10px] text-white/50">{place}</p>
                    </div>
                    <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] text-white/80">
                      <span className={cn("size-1.5 rounded-full", STATUS[status].dot)} />
                      {STATUS[status].label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className={cn(SURFACE, "p-3")}>
              <p className="text-xs font-semibold">Orders by status</p>
              <div className="relative mx-auto mt-3 size-24">
                <div className="size-full rounded-full" style={DONUT} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg leading-none font-bold tabular-nums">{TOTAL_ORDERS}</span>
                  <span className="mt-0.5 text-[9px] text-white/55">total</span>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                {TOTALS.map(({ status, count }) => (
                  <div key={status} className="flex items-center justify-between text-[10px] text-white/70">
                    <span className="flex items-center gap-1.5">
                      <span className={cn("size-2 rounded-full", STATUS[status].dot)} />
                      {STATUS[status].label}
                    </span>
                    <span className="text-white tabular-nums">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
