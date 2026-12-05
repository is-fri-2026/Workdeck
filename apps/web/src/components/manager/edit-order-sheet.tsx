"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Pencil } from "lucide-react";
import { unstable_rethrow, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { updateWorkOrder } from "@/app/(manager)/orders/actions";
import { PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  editOrderSchema,
  orderToForm,
  type EditableOrder,
  type OrderFormInput,
  type OrderFormValues,
} from "@/lib/schemas/work-order";
import { OrderFormFields, OrderFormFrame } from "./order-form-fields";
import type { PickerTechnician } from "./technician-picker";

const UNEXPECTED = "Something went wrong. Try again.";

type EditOrderSheetProps = {
  orderId: string;
  orderCode: string;
  order: EditableOrder;
  /** Every active technician of the company, for the picker. */
  technicians: PickerTechnician[];
  /** False once work has started (A-7). */
  canEditTechnicians: boolean;
  /** Opens the sheet on the first render, for `?edit=1` (A-45). */
  defaultOpen?: boolean;
};

/** Edit order: the shared form, prefilled, in a right-side sheet (MGR-8). */
export function EditOrderSheet({
  orderId,
  orderCode,
  order,
  technicians,
  canEditTechnicians,
  defaultOpen = false,
}: EditOrderSheetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(defaultOpen);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(editOrderSchema),
    defaultValues: orderToForm(order),
  });
  const { handleSubmit, reset } = form;
  const { isSubmitting } = form.formState;

  function changeOpen(next: boolean) {
    if (isSubmitting) return;
    // Every opening starts from the order as it is stored now.
    if (next) {
      reset(orderToForm(order));
      setFormError(null);
      setSaved(false);
    }
    setOpen(next);
    // Closing drops `edit` from the URL, so a reload does not open the sheet again.
    if (!next && searchParams.has("edit")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("edit");
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await updateWorkOrder(orderId, values);
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setSaved(true);
    } catch (error) {
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger render={<Button className={`${PRIMARY_ACTION} w-full`} />}>
        <Pencil data-icon="inline-start" />
        Edit order
      </SheetTrigger>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        {saved ? (
          <div className="flex flex-1 flex-col">
            <SheetHeader className="px-6 pt-6 pb-4">
              <SheetTitle className="sr-only">Work order updated</SheetTitle>
              <SheetDescription className="sr-only">The changes were saved.</SheetDescription>
            </SheetHeader>
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center" role="status">
              <span className="flex size-14 items-center justify-center rounded-full bg-status-completed text-status-completed-foreground">
                <CircleCheck className="size-8" aria-hidden="true" />
              </span>
              <p className="text-xl font-semibold text-foreground tabular-nums">{orderCode} updated</p>
            </div>
            <div className="flex justify-end border-t border-border bg-muted/40 px-6 py-4">
              <SheetClose render={<Button type="button" variant="outline" className={SECONDARY_ACTION} />}>
                Close
              </SheetClose>
            </div>
          </div>
        ) : (
          <OrderFormFrame
            title="Edit work order"
            description={`${orderCode}. Technicians are notified of the changes.`}
            submitLabel="Save changes"
            formError={formError}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
          >
            <OrderFormFields
              form={form}
              technicians={technicians}
              excludeOrderId={orderId}
              techniciansLocked={!canEditTechnicians}
            />
          </OrderFormFrame>
        )}
      </SheetContent>
    </Sheet>
  );
}
