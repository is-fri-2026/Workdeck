"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, ClipboardPlus } from "lucide-react";
import { unstable_rethrow, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { createWorkOrder, type CreatedOrder } from "@/app/(manager)/orders/actions";
import { PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { emptyOrderForm, orderFormSchema, type OrderFormInput, type OrderFormValues } from "@/lib/schemas/work-order";
import { OrderFormFields, OrderFormFrame } from "./order-form-fields";
import type { PickerTechnician } from "./technician-picker";

const UNEXPECTED = "Something went wrong. Try again.";

type CreateOrderSheetProps = {
  /** The technician whose profile this is. Preselected on the form. Without one, nobody is preselected. */
  technicianId?: string;
  /** Every active technician of the company, for the picker. */
  technicians: PickerTechnician[];
  /** Today as "yyyy-MM-dd" in Ljubljana, the default date. */
  today: string;
  /** The button text, which is also the sheet title. */
  triggerLabel?: string;
  /** Adds "View order" to the success screen. It opens the order in the details panel of /orders. */
  showViewOrder?: boolean;
};

/** The Create work order form in a right-side sheet (P-7, P-8, decision 14). */
export function CreateOrderSheet({
  technicianId,
  technicians,
  today,
  triggerLabel = "Assign work order",
  showViewOrder = false,
}: CreateOrderSheetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedOrder | null>(null);

  const form = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: emptyOrderForm(today, technicianId),
  });
  const { handleSubmit, reset } = form;
  const { isSubmitting } = form.formState;

  function startFresh() {
    reset(emptyOrderForm(today, technicianId));
    setFormError(null);
    setCreated(null);
  }

  function changeOpen(next: boolean) {
    if (isSubmitting) return;
    if (next) startFresh();
    setOpen(next);
  }

  function viewOrder(orderId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("order", orderId);
    setOpen(false);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await createWorkOrder(values);
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setCreated(result.data);
    } catch (error) {
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger render={<Button className={PRIMARY_ACTION} />}>
        <ClipboardPlus data-icon="inline-start" />
        {triggerLabel}
      </SheetTrigger>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        {created ? (
          <CreatedState
            order={created}
            onProfile={Boolean(technicianId)}
            onCreateAnother={startFresh}
            onViewOrder={showViewOrder ? () => viewOrder(created.id) : undefined}
          />
        ) : (
          <OrderFormFrame
            title={triggerLabel}
            description="Fill in the job and the appointment. The technicians get a notification and confirm it."
            submitLabel="Create order"
            formError={formError}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
          >
            <OrderFormFields form={form} technicians={technicians} />
          </OrderFormFrame>
        )}
      </SheetContent>
    </Sheet>
  );
}

function CreatedState({
  order,
  onProfile,
  onCreateAnother,
  onViewOrder,
}: {
  order: CreatedOrder;
  onProfile: boolean;
  onCreateAnother: () => void;
  onViewOrder?: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <SheetHeader className="px-6 pt-6 pb-4">
        <SheetTitle className="sr-only">Work order created</SheetTitle>
        <SheetDescription className="sr-only">The work order was created.</SheetDescription>
      </SheetHeader>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center" role="status">
        <span className="flex size-14 items-center justify-center rounded-full bg-status-completed text-status-completed-foreground">
          <CircleCheck className="size-8" aria-hidden="true" />
        </span>
        <div className="max-w-sm">
          <p className="text-xl font-semibold text-foreground tabular-nums">{order.code} created</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {order.technicianCount === 0
              ? onProfile
                ? "No technician is assigned, so the order is new and does not appear on this profile."
                : "No technician is assigned, so the order is new until one is assigned."
              : order.technicianCount === 1
                ? "The technician was notified and needs to confirm the order."
                : `The ${order.technicianCount} technicians were notified and need to confirm the order.`}
          </p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
        <SheetClose render={<Button type="button" variant="outline" className={SECONDARY_ACTION} />}>
          Close
        </SheetClose>
        <Button
          type="button"
          variant={onViewOrder ? "outline" : "default"}
          className={onViewOrder ? SECONDARY_ACTION : PRIMARY_ACTION}
          onClick={onCreateAnother}
        >
          Create another
        </Button>
        {onViewOrder && (
          <Button type="button" className={PRIMARY_ACTION} onClick={onViewOrder}>
            View order
          </Button>
        )}
      </div>
    </div>
  );
}
