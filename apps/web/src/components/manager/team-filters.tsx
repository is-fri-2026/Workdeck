"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { FIELD_CONTROL } from "@/components/admin/styles";
import { AVAILABILITY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

type StatusOption = { value: string; label: string };

const STATUS_OPTIONS: StatusOption[] = [
  { value: "all", label: "All" },
  { value: "on_site", label: AVAILABILITY_LABELS.on_site },
  { value: "on_break", label: AVAILABILITY_LABELS.on_break },
  { value: "available", label: AVAILABILITY_LABELS.available },
];

type TeamFiltersProps = {
  search: string;
  status: string;
  specialization: string;
  specializations: string[];
};

const SEARCH_DELAY_MS = 300;

export function TeamFilters({ search, status, specialization, specializations }: TeamFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  const specOptions = [
    { value: "all", label: "All specializations" },
    ...specializations.map((s) => ({ value: s, label: s })),
  ];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <SearchFilter
        value={search}
        pending={pending}
        onSearch={(text) => update({ q: text || null })}
      />

      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Status:</span>
        <div className="flex items-center gap-1">
          {STATUS_OPTIONS.map((option) => {
            const active = status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => update({ status: option.value === "all" ? null : option.value })}
                className={cn(
                  "h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                aria-pressed={active}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex w-full flex-col gap-1.5 sm:w-56">
        <label className="sr-only" htmlFor="spec-filter">Specialization</label>
        <Select
          items={specOptions}
          value={specialization || "all"}
          onValueChange={(value) => {
            if (typeof value === "string") {
              update({ specialization: value === "all" ? null : value });
            }
          }}
        >
          <SelectTrigger id="spec-filter" className={cn(FIELD_CONTROL, "w-full")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {specOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function SearchFilter({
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
    <InputGroup className={cn(FIELD_CONTROL, "min-w-0 flex-1 basis-72")}>
      <InputGroupAddon className="pl-3 [&>svg]:size-4.5">
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={text}
        aria-label="Search technicians"
        placeholder="Search by name, specialization ..."
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") change(text, true);
        }}
        className="placeholder:text-subtle-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      <InputGroupAddon align="inline-end" className="pr-2">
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
