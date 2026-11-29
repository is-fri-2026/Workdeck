"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Fragment, useMemo } from "react";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";

export type PickerTechnician = { id: string; name: string };

type TechnicianPickerProps = {
  id: string;
  technicians: PickerTechnician[];
  value: string[];
  onChange: (ids: string[]) => void;
  invalid?: boolean;
  describedBy?: string;
  /** Shows the chips but cannot change them, such as once work has started (A-7). */
  disabled?: boolean;
};

/** Add or remove active technicians as chips (decision 16). */
export function TechnicianPicker({
  id,
  technicians,
  value,
  onChange,
  invalid,
  describedBy,
  disabled,
}: TechnicianPickerProps) {
  const anchor = useComboboxAnchor();
  const names = useMemo(() => new Map(technicians.map((technician) => [technician.id, technician.name])), [technicians]);
  const items = useMemo(
    () =>
      ComboboxPrimitive.createItems([...technicians], {
        getValue: (technician: PickerTechnician) => technician.id,
        getLabel: (technician: PickerTechnician) => technician.name,
      }),
    [technicians],
  );

  return (
    <Combobox
      multiple
      autoHighlight
      disabled={disabled}
      items={items}
      value={value}
      onValueChange={(next) => onChange(Array.isArray(next) ? next.filter((item) => typeof item === "string") : [])}
    >
      <ComboboxChips
        ref={anchor}
        className={disabled ? "min-h-10 cursor-not-allowed bg-muted opacity-70" : "min-h-10 bg-card"}
        aria-invalid={invalid || undefined}
      >
        <ComboboxValue>
          {(selected: string[]) => (
            <Fragment>
              {selected.map((technicianId) => (
                <ComboboxChip key={technicianId} showRemove={!disabled}>
                  {names.get(technicianId) ?? "Unknown technician"}
                </ComboboxChip>
              ))}
              <ComboboxChipsInput
                id={id}
                placeholder={selected.length === 0 ? "Search for a technician" : ""}
                aria-describedby={describedBy}
                className="placeholder:text-subtle-foreground"
              />
            </Fragment>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>No technician found.</ComboboxEmpty>
        <ComboboxList>
          {(technician: PickerTechnician) => (
            <ComboboxItem key={technician.id} value={technician.id}>
              {technician.name}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
