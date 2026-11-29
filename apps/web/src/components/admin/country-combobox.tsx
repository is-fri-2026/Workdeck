"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { COUNTRY_OPTIONS, isCountryCode, type CountryOption } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { FIELD_CONTROL } from "./styles";

// The selection value is the ISO code. The English name is the label shown and searched.
const COUNTRY_ITEMS = ComboboxPrimitive.createItems([...COUNTRY_OPTIONS], {
  getValue: (option: CountryOption) => option.value,
  getLabel: (option: CountryOption) => option.label,
});

type CountryComboboxProps = {
  id: string;
  value: string;
  onChange: (code: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
};

/** Pick a country from the ISO 3166-1 list by typing its name (decision 6). */
export function CountryCombobox({ id, value, onChange, onBlur, invalid, describedBy }: CountryComboboxProps) {
  return (
    <Combobox
      items={COUNTRY_ITEMS}
      value={isCountryCode(value) ? value : null}
      onValueChange={(code) => onChange(typeof code === "string" ? code : "")}
      autoHighlight
    >
      <ComboboxInput
        id={id}
        placeholder="Search for a country"
        className={cn(FIELD_CONTROL, "w-full")}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onBlur={onBlur}
      />
      <ComboboxContent>
        <ComboboxEmpty>No country found.</ComboboxEmpty>
        <ComboboxList>
          {(option: CountryOption) => (
            <ComboboxItem key={option.value} value={option.value}>
              {option.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
