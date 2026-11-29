import { CalendarDays, ChevronRight, KeyRound, Mail, Phone, Wrench } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SURFACE } from "@/components/admin/styles";
import { UserAvatar } from "@/components/admin/user-avatar";
import { Badge } from "@/components/ui/badge";
import type { AvailabilityState } from "@/lib/labels";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/utils";
import { AvailabilityBadge } from "./availability-badge";

type TechnicianProfileHeaderProps = {
  fullName: string;
  email: string;
  phone: string | null;
  specializations: string[];
  mustChangePassword: boolean;
  createdAt: string;
  availability: AvailabilityState;
  /** The order the technician is working on, when they are working or on a break on one. */
  currentOrder: { code: string; jobTitle: string } | null;
  /** The primary action, such as Assign work order. */
  action: ReactNode;
};

/** Breadcrumb, identity, live state and contact details of a technician (P-1, decision 19). */
export function TechnicianProfileHeader({
  fullName,
  email,
  phone,
  specializations,
  mustChangePassword,
  createdAt,
  availability,
  currentOrder,
  action,
}: TechnicianProfileHeaderProps) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/team" className="rounded-sm hover:text-foreground hover:underline">
          Team
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium wrap-anywhere text-foreground">
          {fullName}
        </span>
      </nav>

      <section className={cn(SURFACE, "flex flex-col gap-6 p-5 sm:p-6")}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 flex-1 basis-96 items-start gap-4">
            <UserAvatar name={fullName} size="lg" className="size-16 text-xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h1 className="text-2xl leading-tight font-bold tracking-tight wrap-anywhere text-foreground">
                  {fullName}
                </h1>
                <AvailabilityBadge availability={availability} />
              </div>
              {specializations.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Specializations">
                  {specializations.map((specialization) => (
                    <li key={specialization}>
                      <Badge variant="secondary" className="text-xs font-medium text-muted-foreground">
                        {specialization}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
              {currentOrder && (
                <p className="mt-2.5 flex items-center gap-2 text-sm text-muted-foreground">
                  <Wrench className="size-4 shrink-0" aria-hidden="true" />
                  <span className="wrap-anywhere">
                    Now on{" "}
                    <span className="font-semibold text-foreground tabular-nums">{currentOrder.code}</span>
                    {" · "}
                    {currentOrder.jobTitle}
                  </span>
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">{action}</div>
        </div>

        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 border-t border-border pt-5 sm:grid-cols-2 xl:grid-cols-4">
          <InfoItem icon={Mail} label="Email">
            {email}
          </InfoItem>
          <InfoItem icon={Phone} label="Phone">
            {phone ?? "Not provided"}
          </InfoItem>
          <InfoItem icon={KeyRound} label="Sign-in">
            {mustChangePassword ? "Waiting for first sign-in" : "Active"}
          </InfoItem>
          <InfoItem icon={CalendarDays} label="Member since">
            <span className="tabular-nums">{formatDate(createdAt)}</span>
          </InfoItem>
        </dl>
      </section>
    </div>
  );
}

function InfoItem({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-tint text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 text-sm font-medium wrap-anywhere text-foreground">{children}</dd>
      </div>
    </div>
  );
}
