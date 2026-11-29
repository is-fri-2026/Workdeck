import {
  Activity,
  Building2,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Clock,
  Coffee,
  HardHat,
  UserCheck,
  UserRoundCog,
  UsersRound,
  Timer,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SURFACE } from "./styles";

const ICONS = {
  companies: Building2,
  users: UsersRound,
  managers: UserRoundCog,
  technicians: Wrench,
  "team-total": UsersRound,
  "team-on-site": HardHat,
  "team-on-break": Coffee,
  "team-available": UserCheck,
  "orders-today": ClipboardList,
  "orders-active": Activity,
  "orders-completed": CircleCheck,
  urgent: TriangleAlert,
  "work-hours": Clock,
  "average-time": Timer,
} as const;

type StatCardProps = {
  icon: keyof typeof ICONS;
  label: string;
  value: number | string;
  detail?: ReactNode;
  iconClassName?: string;
  /** Makes the whole card a link, such as to a filtered list. */
  href?: string;
  /** Shown below the value, such as a small chart and a note. */
  footer?: ReactNode;
  className?: string;
};

/** A metric: bold tabular value, quieter label and detail (Design.md 5.5). */
export function StatCard({ icon, label, value, detail, iconClassName, href, footer, className }: StatCardProps) {
  const Icon = ICONS[icon];
  const body = (
    <>
      <div className="flex items-center gap-4">
        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-primary", iconClassName)}>
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
            {label}
            {href && (
              <ChevronRight
                className="size-4 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
                aria-hidden="true"
              />
            )}
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-3xl leading-none font-bold text-foreground tabular-nums">{value}</p>
            {detail && <div className="text-sm text-muted-foreground tabular-nums">{detail}</div>}
          </div>
        </div>
      </div>
      {footer && <div className="mt-auto pt-4">{footer}</div>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          SURFACE,
          "group flex flex-col p-5 outline-none transition-[box-shadow,border-color] duration-150 ease-out hover:border-input hover:shadow-[0_4px_10px_rgba(15,23,42,0.07)] focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
          className,
        )}
      >
        {body}
      </Link>
    );
  }

  return <div className={cn(SURFACE, "flex flex-col p-5", className)}>{body}</div>;
}
