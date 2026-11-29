import {
  Building2,
  CircleCheck,
  ClipboardList,
  Clock,
  Coffee,
  HardHat,
  UserCheck,
  UserRoundCog,
  UsersRound,
  Timer,
  Wrench,
} from "lucide-react";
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
  "orders-completed": CircleCheck,
  "work-hours": Clock,
  "average-time": Timer,
} as const;

type StatCardProps = {
  icon: keyof typeof ICONS;
  label: string;
  value: number | string;
  detail?: ReactNode;
  iconClassName?: string;
  className?: string;
};

/** A metric: bold tabular value, quieter label and detail (Design.md 5.5). */
export function StatCard({ icon, label, value, detail, iconClassName, className }: StatCardProps) {
  const Icon = ICONS[icon];
  return (
    <div className={cn(SURFACE, "flex items-center gap-4 p-5", className)}>
      <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-primary", iconClassName)}>
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-3xl leading-none font-bold text-foreground tabular-nums">{value}</p>
          {detail && <p className="text-sm text-muted-foreground tabular-nums">{detail}</p>}
        </div>
      </div>
    </div>
  );
}
