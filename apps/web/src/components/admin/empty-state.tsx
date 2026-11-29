import { Building2, ClipboardList, History, SearchX, UsersRound, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const ICONS = {
  companies: Building2,
  managers: UsersRound,
  activity: History,
  orders: ClipboardList,
  search: SearchX,
  technicians: Wrench,
} as const;

type EmptyStateProps = {
  icon: keyof typeof ICONS;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** What a list shows when it has nothing to show, with the next step if there is one. */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  const Icon = ICONS[icon];
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-14 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div className="max-w-sm">
        <p className="text-[15px] font-semibold text-foreground">{title}</p>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
