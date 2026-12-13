"use client";

import { Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { deleteCompany } from "@/app/(admin)/admin/actions";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { pluralize } from "@/lib/labels";
import { ConfirmAction } from "./confirm-action";
import { DESTRUCTIVE_ACTION, FIELD_CONTROL } from "./styles";

type DeleteCompanyButtonProps = {
  companyId: string;
  name: string;
  managerCount: number;
  technicianCount: number;
};

/**
 * Permanently deletes a company (ADM-5). The delete stays disabled until the
 * typed name matches (Design.md 5.1), which guards against a misclick.
 */
export function DeleteCompanyButton({
  companyId,
  name,
  managerCount,
  technicianCount,
}: DeleteCompanyButtonProps) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === name.trim();

  return (
    <ConfirmAction
      trigger={
        <>
          <Trash2 data-icon="inline-start" />
          Delete company
        </>
      }
      triggerClassName="h-10 px-4"
      triggerVariant="destructive"
      title={`Delete ${name}?`}
      description={`This permanently deletes the company, all of its accounts (${pluralize(managerCount, "active manager")}, ${pluralize(technicianCount, "active technician")}, and any deactivated ones), and all of its work orders, photos, and signatures. This cannot be undone.`}
      confirmLabel="Delete company"
      confirmClassName={DESTRUCTIVE_ACTION}
      confirmDisabled={!matches}
      onOpenChange={(open) => {
        if (!open) setTyped("");
      }}
      onConfirm={async () => {
        const result = await deleteCompany(companyId, typed);
        return result.ok ? null : result.error;
      }}
    >
      <Field className="gap-1.5">
        <FieldLabel htmlFor={id} className="block font-normal wrap-anywhere">
          Type <span className="font-semibold text-foreground">{name}</span> to confirm.
        </FieldLabel>
        <Input
          id={id}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className={FIELD_CONTROL}
        />
      </Field>
    </ConfirmAction>
  );
}
