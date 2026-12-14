"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, ClipboardPlus, Sparkles } from "lucide-react";
import { unstable_rethrow, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { createWorkOrder, type CreatedOrder } from "@/app/(manager)/orders/actions";
import { draftOrderWithAi } from "@/app/(manager)/orders/ai-actions";
import { PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { addTechnician, applySuggestedSlot, proposalToForm, removeTechnician, swapTechnician } from "@/lib/ai/proposal";
import type { OrderProposal } from "@/lib/ai/schemas";
import { emptyOrderForm, orderFormSchema, type OrderFormInput, type OrderFormValues } from "@/lib/schemas/work-order";
import { cn } from "@/lib/utils";
import { AiOrderDescribe } from "./ai-order-describe";
import { AiOrderProposal } from "./ai-order-proposal";
import { OrderFormFields, OrderFormFrame } from "./order-form-fields";
import type { PickerTechnician } from "./technician-picker";

const UNEXPECTED = "Something went wrong. Try again.";

/** Manual entry, the AI description, or the AI proposal (A-47). */
type Mode = "manual" | "describe" | "proposal";

type CreateOrderSheetProps = {
  /** The technician whose profile this is. Preselected on the form. Without one, nobody is preselected. */
  technicianId?: string;
  /** Every active technician of the company, for the picker. */
  technicians: PickerTechnician[];
  /** Today as "yyyy-MM-dd" in Ljubljana, the default date. */
  today: string;
  /** The button text, which is also the sheet title. */
  triggerLabel?: string;
  /**
   * Adds "View order" to the success screen. It opens the order in the details
   * panel of /orders, from /orders itself or from another page such as the dashboard.
   */
  showViewOrder?: boolean;
};

/**
 * The Create work order form in a right-side sheet (P-7, P-8, decision 14),
 * with Describe with AI (MGR-19). The AI only proposes: the order is saved by
 * createWorkOrder, from the proposal or from the form (A-48).
 */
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
  const [mode, setMode] = useState<Mode>("manual");
  const [aiText, setAiText] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<OrderProposal | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreatingFromProposal, setIsCreatingFromProposal] = useState(false);

  const form = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: emptyOrderForm(today, technicianId),
  });
  const { handleSubmit, reset } = form;
  const { isSubmitting } = form.formState;
  const isWorking = isSubmitting || isGenerating || isCreatingFromProposal;

  function startFresh() {
    reset(emptyOrderForm(today, technicianId));
    setFormError(null);
    setCreated(null);
    setMode("manual");
    setAiText("");
    setAiError(null);
    setProposal(null);
  }

  function changeOpen(next: boolean) {
    if (isWorking) return;
    if (next) startFresh();
    setOpen(next);
  }

  /** Asks the AI for a proposal. Nothing is saved (A-48). */
  async function generate() {
    setAiError(null);
    setIsGenerating(true);
    try {
      const result = await draftOrderWithAi({ text: aiText, technicianId });
      if (!result.ok) {
        setAiError(result.error);
        return;
      }
      setProposal(result.data);
      setMode("proposal");
    } catch (error) {
      unstable_rethrow(error);
      setAiError(UNEXPECTED);
    } finally {
      setIsGenerating(false);
    }
  }

  /** Opens the manual form filled with the proposal (A-54). */
  function editProposal(current: OrderProposal) {
    reset(proposalToForm(current));
    setFormError(null);
    setMode("manual");
  }

  /** The same save as manual entry, from the proposal the manager confirmed (A-48). */
  async function createFromProposal(current: OrderProposal) {
    setAiError(null);
    setIsCreatingFromProposal(true);
    try {
      const result = await createWorkOrder(proposalToForm(current));
      if (!result.ok) {
        setAiError(result.error);
        return;
      }
      setCreated(result.data);
    } catch (error) {
      unstable_rethrow(error);
      setAiError(UNEXPECTED);
    } finally {
      setIsCreatingFromProposal(false);
    }
  }

  function viewOrder(orderId: string) {
    setOpen(false);
    if (pathname !== "/orders") {
      router.push(`/orders?order=${orderId}`);
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    params.set("order", orderId);
    params.delete("edit");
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
        ) : mode === "describe" ? (
          <AiOrderDescribe
            text={aiText}
            onTextChange={setAiText}
            isGenerating={isGenerating}
            error={aiError}
            onGenerate={generate}
            onBack={() => {
              setAiError(null);
              setMode("manual");
            }}
          />
        ) : mode === "proposal" && proposal ? (
          <AiOrderProposal
            proposal={proposal}
            isGenerating={isGenerating}
            isCreating={isCreatingFromProposal}
            error={aiError}
            onBack={() => {
              setAiError(null);
              setMode("describe");
            }}
            onTryAgain={generate}
            onEdit={() => editProposal(proposal)}
            onCreate={() => createFromProposal(proposal)}
            onSwap={(index) => setProposal(swapTechnician(proposal, index))}
            onAdd={(index) => setProposal(addTechnician(proposal, index))}
            onRemove={(id) => setProposal(removeTechnician(proposal, id))}
            onUseSlot={() => setProposal(applySuggestedSlot(proposal))}
          />
        ) : (
          <OrderFormFrame
            title={triggerLabel}
            description="Fill in the job and the appointment. The technicians get a notification and confirm it."
            submitLabel="Create order"
            formError={formError}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
            titleBadge={
              <Badge variant="outline" className="h-6 border-primary/20 bg-brand-tint px-2.5 text-primary">
                <Sparkles data-icon="inline-start" aria-hidden="true" />
                AI Powered
              </Badge>
            }
            headerExtra={
              <AiAgentCard
                disabled={isSubmitting}
                onOpen={() => {
                  setAiError(null);
                  setMode("describe");
                }}
              />
            }
          >
            <OrderFormFields form={form} technicians={technicians} />
          </OrderFormFrame>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** The Workdeck AI Agent entry point at the top of the form. It opens Describe with AI (A-47). */
function AiAgentCard({ disabled, onOpen }: { disabled: boolean; onOpen: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-brand-tint p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-foreground">Workdeck AI Agent</p>
          <p className="text-xs text-muted-foreground">Describe the job and the AI fills in the order for you.</p>
        </div>
      </div>
      <Button type="button" className={cn(PRIMARY_ACTION, "shrink-0")} disabled={disabled} onClick={onOpen}>
        <Sparkles data-icon="inline-start" aria-hidden="true" />
        Describe with AI
      </Button>
    </div>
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
