"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { FIELD_CONTROL } from "./styles";

export type FilterOption = { value: string; label: string; disabled?: boolean };

export type SelectFilterConfig = {
  /** The URL parameter, such as "manager". */
  param: string;
  label: string;
  value: string;
  /** The option that means "no filter". It is left out of the URL. */
  defaultValue: string;
  options: FilterOption[];
};

type ListFiltersProps = {
  search?: { param: string; value: string; label: string; placeholder: string };
  selects?: SelectFilterConfig[];
  /** From and To date inputs, each kept in the URL as "yyyy-MM-dd". */
  dates?: {
    from: { param: string; value: string; label: string };
    to: { param: string; value: string; label: string };
  };
  /** Parameters to drop whenever a filter changes, such as "page". */
  resetParams?: string[];
  className?: string;
};

const SEARCH_DELAY_MS = 300;

/** Search and filters kept in the URL, so they survive a reload (AD-3). */
export function ListFilters({ search, selects = [], dates, resetParams = [], className }: ListFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(param: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(param, value);
    else params.delete(param);
    for (const reset of resetParams) params.delete(reset);
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <div className={cn("flex flex-wrap items-end gap-3", className)}>
      {search && (
        <SearchFilter
          {...search}
          pending={pending}
          onSearch={(text) => update(search.param, text || null)}
        />
      )}
      {selects.map((select) => (
        <SelectFilter
          key={select.param}
          {...select}
          onSelect={(value) => update(select.param, value === select.defaultValue ? null : value)}
        />
      ))}
      {dates &&
        [dates.from, dates.to].map((date) => (
          <DateFilter
            key={date.param}
            label={date.label}
            value={date.value}
            onChange={(next) => update(date.param, next || null)}
          />
        ))}
    </div>
  );
}

function DateFilter({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex w-full flex-col gap-1.5 sm:w-44">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(FIELD_CONTROL, "w-full tabular-nums")}
      />
    </div>
  );
}

function SearchFilter({
  value,
  label,
  placeholder,
  pending,
  onSearch,
}: {
  value: string;
  label: string;
  placeholder: string;
  pending: boolean;
  onSearch: (text: string) => void;
}) {
  const [text, setText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // The URL changed from outside, such as a "Clear filters" link. A change that
  // only reflects what is typed leaves the text alone, so typing never jumps.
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
        aria-label={label}
        placeholder={placeholder}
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

function SelectFilter({
  label,
  value,
  options,
  onSelect,
}: SelectFilterConfig & { onSelect: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex w-full flex-col gap-1.5 sm:w-60">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onSelect(next);
        }}
      >
        <SelectTrigger id={id} className={cn(FIELD_CONTROL, "w-full")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
