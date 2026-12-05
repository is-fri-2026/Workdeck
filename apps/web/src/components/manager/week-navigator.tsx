import { ChevronLeft, ChevronRight } from "lucide-react";
import { ButtonLink } from "@/components/admin/button-link";
import { Button } from "@/components/ui/button";

type WeekNavigatorProps = {
  basePath: string;
  /** "9 – 15 Nov 2026" */
  label: string;
  previousWeek: string;
  nextWeek: string;
  isCurrentWeek: boolean;
};

/** Previous, Next, and This week links that keep the week in the URL (decision 9). */
export function WeekNavigator({ basePath, label, previousWeek, nextWeek, isCurrentWeek }: WeekNavigatorProps) {
  const href = (week: string) => `${basePath}?week=${week}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ButtonLink
        href={href(previousWeek)}
        scroll={false}
        variant="outline"
        size="icon"
        className="size-9 bg-card"
        aria-label="Previous week"
      >
        <ChevronLeft aria-hidden="true" />
      </ButtonLink>
      <p className="min-w-40 text-center text-sm font-medium text-foreground tabular-nums" aria-live="polite">
        {label}
      </p>
      {isCurrentWeek ? (
        <Button variant="outline" size="icon" className="size-9 bg-card" aria-label="Next week" disabled>
          <ChevronRight aria-hidden="true" />
        </Button>
      ) : (
        <ButtonLink
          href={href(nextWeek)}
          scroll={false}
          variant="outline"
          size="icon"
          className="size-9 bg-card"
          aria-label="Next week"
        >
          <ChevronRight aria-hidden="true" />
        </ButtonLink>
      )}
      {isCurrentWeek ? (
        <Button variant="outline" className="h-9 bg-card px-3" disabled>
          This week
        </Button>
      ) : (
        <ButtonLink href={basePath} scroll={false} variant="outline" className="h-9 bg-card px-3">
          This week
        </ButtonLink>
      )}
    </div>
  );
}
