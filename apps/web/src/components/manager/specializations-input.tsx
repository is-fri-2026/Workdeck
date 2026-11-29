"use client";

import { X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  InputGroup,
  InputGroupInput,
} from "@/components/ui/input-group";
import { FIELD_CONTROL } from "@/components/admin/styles";
import { MAX_SPECIALIZATIONS } from "@/lib/schemas/technician";
import { cn } from "@/lib/utils";

type SpecializationsInputProps = {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
};

export function SpecializationsInput({ value, onChange, error }: SpecializationsInputProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function addTag(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (trimmed.length > 50) {
      setLocalError("Use at most 50 characters.");
      return;
    }
    if (value.some((v) => v.toLowerCase() === trimmed.toLowerCase())) {
      setLocalError("This specialization is already added.");
      return;
    }
    if (value.length >= MAX_SPECIALIZATIONS) {
      setLocalError(`At most ${MAX_SPECIALIZATIONS} specializations.`);
      return;
    }
    setLocalError(null);
    onChange([...value, trimmed]);
    setText("");
  }

  function removeTag(index: number) {
    onChange(value.filter((_, i) => i !== index));
    setLocalError(null);
    inputRef.current?.focus();
  }

  const displayError = localError || error;
  const atLimit = value.length >= MAX_SPECIALIZATIONS;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-spec`} className="text-sm font-medium text-foreground">
        Specializations
      </label>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((spec, index) => (
            <Badge key={`${spec}-${index}`} variant="secondary" className="gap-1 pr-1">
              {spec}
              <button
                type="button"
                aria-label={`Remove ${spec}`}
                className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20"
                onClick={() => removeTag(index)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      {!atLimit && (
        <InputGroup className={cn(FIELD_CONTROL)}>
          <InputGroupInput
            ref={inputRef}
            id={`${id}-spec`}
            type="text"
            value={text}
            placeholder="e.g. HVAC Repair — press Enter to add"
            aria-invalid={displayError ? true : undefined}
            aria-describedby={displayError ? `${id}-spec-error` : undefined}
            onChange={(e) => {
              setText(e.target.value);
              setLocalError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addTag(text);
              }
            }}
            className="placeholder:text-subtle-foreground"
          />
        </InputGroup>
      )}
      {displayError && (
        <p id={`${id}-spec-error`} className="text-xs font-medium text-destructive">
          {displayError}
        </p>
      )}
    </div>
  );
}
