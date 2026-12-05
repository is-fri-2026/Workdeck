"use client";

import { CalendarDays } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useTransition } from "react";
import { FIELD_CONTROL } from "@/components/admin/styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDayRange } from "@/lib/time";
import { cn } from "@/lib/utils";

type OrderDateFilterProps = {
  /** "yyyy-MM-dd" or "". */
  from: string;
  to: string;
};

/** One button for the appointment date range, with From, To and Clear in a popover. */
export function OrderDateFilter({ from, to }: OrderDateFilterProps) {
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const active = Boolean(from || to);

  function write(next: { from?: string; to?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={`Appointment date: ${formatDayRange(from, to)}`}
            className={cn(FIELD_CONTROL, "justify-start gap-2 px-3 font-medium tabular-nums", pending && "opacity-70")}
          />
        }
      >
        <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
        {formatDayRange(from, to)}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-4 p-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-from`} className="text-sm font-medium text-foreground">
            From
          </label>
          <Input
            id={`${id}-from`}
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => write({ from: event.target.value })}
            className={cn(FIELD_CONTROL, "w-full tabular-nums")}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-to`} className="text-sm font-medium text-foreground">
            To
          </label>
          <Input
            id={`${id}-to`}
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => write({ to: event.target.value })}
            className={cn(FIELD_CONTROL, "w-full tabular-nums")}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          className="h-9 self-start px-2 text-muted-foreground"
          disabled={!active}
          onClick={() => write({ from: "", to: "" })}
        >
          Clear
        </Button>
      </PopoverContent>
    </Popover>
  );
}
