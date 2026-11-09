import { SURFACE } from "@/components/admin/styles";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Shown while an admin page loads. The header stays in place. */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-5 w-80 max-w-full" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {[0, 1].map((card) => (
          <div key={card} className={cn(SURFACE, "flex items-center gap-4 p-5")}>
            <Skeleton className="size-12 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-8 w-16" />
            </div>
          </div>
        ))}
      </div>
      <div className={cn(SURFACE, "mt-8 overflow-hidden")}>
        <Skeleton className="h-11 rounded-none" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center gap-6 border-t border-border px-5 py-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="hidden h-5 w-40 sm:block" />
            <Skeleton className="ml-auto h-8 w-32" />
          </div>
        ))}
      </div>
    </div>
  );
}
