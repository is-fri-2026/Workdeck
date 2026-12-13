"use client";

/*
 * Neutral tags (Design.md 5.2 and 9.3). Each one pairs its label with an
 * icon, so meaning never depends on color. This is a client module because
 * the Badge render hook cannot run in a Server Component.
 */
import {
  Ban,
  Building2,
  CircleCheck,
  KeyRound,
  LockKeyhole,
  LogIn,
  PencilLine,
  Trash2,
  UserPlus,
  UserRoundX,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ACTIVITY_ACTION_LABELS, type ActivityAction } from "@/lib/labels";
import { cn } from "@/lib/utils";

const TAG = "h-6 gap-1.5 rounded-md px-2 text-xs font-medium [&>svg]:size-3.5!";
const NEUTRAL = "bg-muted text-muted-foreground";

const ACTION_ICONS: Record<ActivityAction, LucideIcon> = {
  company_created: Building2,
  company_updated: PencilLine,
  company_deleted: Trash2,
  user_created: UserPlus,
  user_deactivated: UserX,
  password_reset: KeyRound,
  password_changed: LockKeyhole,
  signed_in: LogIn,
};

export function ActivityActionTag({ action }: { action: ActivityAction }) {
  const Icon = ACTION_ICONS[action];
  return (
    <Badge variant="secondary" className={cn(TAG, NEUTRAL)}>
      <Icon aria-hidden="true" />
      {ACTIVITY_ACTION_LABELS[action]}
    </Badge>
  );
}

/** Active or Deactivated (decision 13). */
export function AccountStatusTag({ deactivated }: { deactivated: boolean }) {
  return deactivated ? (
    <Badge variant="secondary" className={cn(TAG, NEUTRAL)}>
      <Ban aria-hidden="true" />
      Deactivated
    </Badge>
  ) : (
    <Badge variant="outline" className={cn(TAG, "border-border bg-card text-foreground")}>
      <CircleCheck aria-hidden="true" className="text-muted-foreground" />
      Active
    </Badge>
  );
}

/** A company without an active manager (decision 4). */
export function NoManagerTag() {
  return (
    <Badge variant="secondary" className={cn(TAG, NEUTRAL)}>
      <UserRoundX aria-hidden="true" />
      No manager
    </Badge>
  );
}

/** A readable code such as CMP-00001, in tabular numerals. */
export function CodeTag({ code, className }: { code: string; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(TAG, "border-border bg-card text-muted-foreground tabular-nums", className)}
    >
      {code}
    </Badge>
  );
}
