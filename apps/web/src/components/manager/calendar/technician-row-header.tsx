"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { UserAvatar } from "@/components/admin/user-avatar";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatWorkload } from "@/lib/calendar";
import { AVAILABILITY_LABELS, type AvailabilityState } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { AvailabilityBadge } from "../availability-badge";

/** One technician row of the calendar (A-65). */
export type TechnicianRow = {
  id: string;
  name: string;
  specializations: string[];
  availability: AvailabilityState;
  /** Workload for the visible range (MGR-3): `waiting`, `scheduled` and `in_progress` orders. */
  scheduledMinutes: number;
  orderCount: number;
};

export type TechnicianFilters = {
  search: string;
  /** An availability state, or "" for all. */
  availability: string;
  specialization: string;
  specializations: string[];
};

/** Initials, name, specializations, availability and the workload of the visible range (A-65). */
export function TechnicianRowHeader({ row, className }: { row: TechnicianRow; className?: string }) {
  const specializations = row.specializations.join(", ");
  return (
    <div className={cn("flex min-w-0 items-start gap-2.5 px-3 py-2.5", className)}>
      <UserAvatar name={row.name} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-sm font-semibold text-foreground" title={row.name}>
          {row.name}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={specializations || undefined}>
          {specializations || "No specializations"}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <AvailabilityBadge availability={row.availability} className="px-2 py-0 text-[11px]" />
        </div>
        <p
          className="text-xs font-medium text-muted-foreground tabular-nums"
          title="Scheduled hours and orders in the shown range"
        >
          {formatWorkload(row.scheduledMinutes, row.orderCount)}
        </p>
      </div>
    </div>
  );
}

const SEARCH_DELAY_MS = 300;

/**
 * The top of the technician column: search, plus availability and
 * specialization filters (A-57, A-65). The values live in the URL, following
 * the pattern of team-filters.tsx.
 */
export function TechnicianColumnHeader({ filters }: { filters: TechnicianFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const id = useId();

  function update(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  const availabilityOptions = [
    { value: "all", label: "All" },
    ...(Object.keys(AVAILABILITY_LABELS) as AvailabilityState[]).map((value) => ({
      value,
      label: AVAILABILITY_LABELS[value],
    })),
  ];
  const specializationOptions = [
    { value: "all", label: "All specializations" },
    ...filters.specializations.map((value) => ({ value, label: value })),
  ];
  const activeCount = (filters.availability ? 1 : 0) + (filters.specialization ? 1 : 0);

  return (
    <div className="flex h-full items-center gap-2 px-3">
      <SearchInput value={filters.search} pending={pending} onSearch={(text) => update({ q: text || null })} />
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="relative size-9 shrink-0 bg-card"
              aria-label={activeCount > 0 ? `Filter technicians, ${activeCount} active` : "Filter technicians"}
            />
          }
        >
          <SlidersHorizontal aria-hidden="true" />
          {activeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
              {activeCount}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 gap-4 p-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-availability`} className="text-sm font-medium text-foreground">
              Availability
            </label>
            <Select
              items={availabilityOptions}
              value={filters.availability || "all"}
              onValueChange={(value) => {
                if (typeof value === "string") update({ availability: value === "all" ? null : value });
              }}
            >
              <SelectTrigger id={`${id}-availability`} className="h-10 w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availabilityOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-specialization`} className="text-sm font-medium text-foreground">
              Specialization
            </label>
            <Select
              items={specializationOptions}
              value={filters.specialization || "all"}
              onValueChange={(value) => {
                if (typeof value === "string") update({ specialization: value === "all" ? null : value });
              }}
            >
              <SelectTrigger id={`${id}-specialization`} className="h-10 w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {specializationOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {activeCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              className="h-9 self-start px-2 text-muted-foreground"
              onClick={() => update({ availability: null, specialization: null })}
            >
              Clear filters
            </Button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function SearchInput({
  value,
  pending,
  onSearch,
}: {
  value: string;
  pending: boolean;
  onSearch: (text: string) => void;
}) {
  const [text, setText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // A Back or a cleared filter changes the URL value; the box follows it.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string, immediately = false) {
    setText(next);
    clearTimeout(timer.current);
    if (immediately) onSearch(next.trim());
    else timer.current = setTimeout(() => onSearch(next.trim()), SEARCH_DELAY_MS);
  }

  return (
    <InputGroup className="h-9 min-w-0 flex-1 bg-card">
      <InputGroupAddon className="pl-2.5 [&>svg]:size-4">
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={text}
        aria-label="Search technicians"
        placeholder="Search technicians"
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") change(text, true);
        }}
        className="text-sm placeholder:text-subtle-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      <InputGroupAddon align="inline-end" className="pr-1.5">
        {pending && <Spinner className="text-muted-foreground" />}
        {text && (
          <InputGroupButton
            size="icon-xs"
            aria-label="Clear the search"
            onClick={() => change("", true)}
            className="text-muted-foreground"
          >
            <X />
          </InputGroupButton>
        )}
      </InputGroupAddon>
    </InputGroup>
  );
}
