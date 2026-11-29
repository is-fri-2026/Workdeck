import { Calendar, ChevronRight, ClipboardList, Mail, Phone, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/admin/button-link";
import { UserAvatar } from "@/components/admin/user-avatar";
import { SURFACE } from "@/components/admin/styles";
import type { AvailabilityState } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { AvailabilityBadge } from "./availability-badge";

type TechnicianCardProps = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  specializations: string[];
  availability: AvailabilityState;
  todayOrders: number;
  todayInProgress: number;
};

function todayLine(orders: number, inProgress: number): string {
  if (orders === 0) return "Today: no orders";
  const orderWord = orders === 1 ? "order" : "orders";
  const progressPart =
    inProgress > 0 ? ` (${inProgress} in progress)` : "";
  return `Today: ${orders} ${orderWord}${progressPart}`;
}

export function TechnicianCard({
  id,
  fullName,
  email,
  phone,
  specializations,
  availability,
  todayOrders,
  todayInProgress,
}: TechnicianCardProps) {
  return (
    <div className={cn(SURFACE, "flex flex-col p-5")}>
      {/* Header: avatar + name + badge */}
      <div className="flex items-start gap-3">
        <UserAvatar name={fullName} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-tight font-semibold text-foreground wrap-anywhere">
            {fullName}
          </p>
          <div className="mt-1.5">
            <AvailabilityBadge availability={availability} />
          </div>
        </div>
      </div>

      {/* Specializations — always reserves two badge rows (2 × 20px + 6px gap)
          so contact info sits on the same line in every card. */}
      <div className="mt-3 flex min-h-11.5 flex-wrap content-start gap-1.5">
        {specializations.map((spec) => (
          <Badge key={spec} variant="secondary" className="text-xs font-medium text-muted-foreground">
            {spec}
          </Badge>
        ))}
      </div>

      {/* Contact info — phone row is always reserved, empty when no phone. */}
      <div className="mt-3 flex flex-col gap-1.5">
        {phone ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{phone}</span>
          </div>
        ) : (
          <div className="h-5" aria-hidden="true" />
        )}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Mail className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{email}</span>
        </div>
      </div>

      {/* Footer pinned to the bottom so buttons align across a grid row */}
      <div className="mt-auto pt-3">
        {/* Today line */}
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
          <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1 tabular-nums">{todayLine(todayOrders, todayInProgress)}</span>
          <ChevronRight className="size-4 shrink-0 text-subtle-foreground" aria-hidden="true" />
        </div>

        {/* Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <ButtonLink
            href={`/calendar?technician=${id}`}
            variant="outline"
            className="h-9 text-sm font-medium"
          >
            <Calendar className="size-4" data-icon="inline-start" aria-hidden="true" />
            Schedule
          </ButtonLink>
          <ButtonLink
            href={`/team/${id}`}
            className="h-9 bg-primary text-sm font-medium text-primary-foreground hover:bg-brand-hover"
          >
            <User className="size-4" data-icon="inline-start" aria-hidden="true" />
            Details
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
