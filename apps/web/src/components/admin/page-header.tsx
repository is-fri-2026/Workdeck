import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Shown above the title, such as a link back to a list. */
  eyebrow?: ReactNode;
  /** The screen's main actions, on the right. */
  actions?: ReactNode;
  className?: string;
};

/** A screen title with an optional description and actions (Design.md 3.2: page heading). */
export function PageHeader({ title, description, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0 flex-1 basis-80">
        {eyebrow && <div className="mb-3">{eyebrow}</div>}
        <h1 className="text-2xl leading-tight font-bold tracking-tight wrap-anywhere text-foreground">
          {title}
        </h1>
        {description && (
          <div className="mt-1.5 text-[15px] leading-normal text-muted-foreground">{description}</div>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
