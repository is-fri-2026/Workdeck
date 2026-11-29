"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useId, useRef } from "react";
import { FIELD_CONTROL } from "@/components/admin/styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_CHECKLIST_ITEMS, MAX_CHECKLIST_LABEL } from "@/lib/schemas/work-order";
import { cn } from "@/lib/utils";

export type ChecklistRow = { id: string | null; label: string };

type ChecklistInputProps = {
  value: ChecklistRow[];
  onChange: (items: ChecklistRow[]) => void;
};

/** Add, remove and reorder checklist rows. Empty rows are dropped on save (PRD 6.1). */
export function ChecklistInput({ value, onChange }: ChecklistInputProps) {
  const baseId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const atLimit = value.length >= MAX_CHECKLIST_ITEMS;

  function focusRow(index: number) {
    requestAnimationFrame(() => {
      listRef.current?.querySelectorAll<HTMLInputElement>("input")[index]?.focus();
    });
  }

  function add() {
    if (atLimit) return;
    onChange([...value, { id: null, label: "" }]);
    focusRow(value.length);
  }

  function update(index: number, label: string) {
    onChange(value.map((item, i) => (i === index ? { ...item, label } : item)));
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function move(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul ref={listRef} className="flex flex-col gap-2">
          {value.map(({ label }, index) => (
            <li key={`${baseId}-${index}`} className="flex items-center gap-1.5">
              <span className="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                {index + 1}.
              </span>
              <Input
                value={label}
                maxLength={MAX_CHECKLIST_LABEL}
                aria-label={`Checklist item ${index + 1}`}
                placeholder="What needs to be done"
                className={cn(FIELD_CONTROL, "min-w-0 flex-1 placeholder:text-subtle-foreground")}
                onChange={(event) => update(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    if (label.trim()) add();
                  }
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move item ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move item ${index + 1} down`}
                disabled={index === value.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove item ${index + 1}`}
                onClick={() => remove(index)}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="outline" className="h-9 bg-card" disabled={atLimit} onClick={add}>
          <Plus data-icon="inline-start" />
          Add item
        </Button>
        <p className="text-xs text-muted-foreground tabular-nums">
          {atLimit ? `Limit of ${MAX_CHECKLIST_ITEMS} items reached.` : `${value.length} of ${MAX_CHECKLIST_ITEMS}`}
        </p>
      </div>
    </div>
  );
}
