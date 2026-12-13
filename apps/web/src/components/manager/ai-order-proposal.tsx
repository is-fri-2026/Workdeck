"use client";

import {
  ArrowLeft,
  CalendarClock,
  ChevronDown,
  CircleAlert,
  ListChecks,
  Pencil,
  RotateCcw,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { proposalProblems } from "@/lib/ai/proposal";
import type { OrderProposal, ProposalFields, ProposalTechnician } from "@/lib/ai/schemas";
import { formatDate, formatDayLong, formatDuration, formatTime } from "@/lib/time";
import { CategoryBadge, PriorityBadge } from "./order-badges";

type AiOrderProposalProps = {
  proposal: OrderProposal;
  /** Try again is running. */
  isGenerating: boolean;
  isCreating: boolean;
  error: string | null;
  onBack: () => void;
  onTryAgain: () => void;
  onEdit: () => void;
  onCreate: () => void;
  onSwap: (alternativeIndex: number) => void;
  onAdd: (alternativeIndex: number) => void;
  onRemove: (technicianId: string) => void;
  onUseSlot: () => void;
};

/**
 * The AI proposal, read only (A-54, A-55). Nothing is saved until Create order,
 * which is offered only once every required field is valid.
 */
export function AiOrderProposal({
  proposal,
  isGenerating,
  isCreating,
  error,
  onBack,
  onTryAgain,
  onEdit,
  onCreate,
  onSwap,
  onAdd,
  onRemove,
  onUseSlot,
}: AiOrderProposalProps) {
  const problems = useMemo(() => proposalProblems(proposal), [proposal]);
  const { fields, technicians, alternatives, conflicts, suggestedSlot } = proposal;
  const busy = isGenerating || isCreating;
  const fixed = proposal.fixedTechnicianId !== null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-b border-border px-6 pt-6 pb-4">
        <div className="flex items-center gap-2 pr-8">
          <Button type="button" variant="ghost" size="icon-sm" onClick={onBack} disabled={busy} aria-label="Back to the description">
            <ArrowLeft />
          </Button>
          <SheetTitle className="text-lg font-semibold">Proposed work order</SheetTitle>
        </div>
        <SheetDescription>Check the proposal. Nothing is saved until you create the order.</SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
        <div className="flex gap-3 rounded-lg bg-brand-tint px-4 py-3 text-sm text-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>{proposal.summary}</p>
        </div>

        <Section title="Job">
          <Rows>
            <Row label="Job title">
              <Value value={fields.job_title} problem={problems.has("job_title")} />
            </Row>
            <Row label="Priority">
              <PriorityBadge priority={fields.priority} />
            </Row>
            <Row label="Category">
              {fields.category ? <CategoryBadge category={fields.category} /> : <Missing />}
            </Row>
          </Rows>
          {fields.description ? (
            <p className="text-sm whitespace-pre-line text-foreground">{fields.description}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No description.</p>
          )}
        </Section>

        <Section title="Client">
          <Rows>
            <Row label="Client name">
              <Value value={fields.client_name} problem={problems.has("client_name")} />
            </Row>
            <Row label="Address">
              <Value value={fields.client_address} problem={problems.has("client_address")} />
            </Row>
            <Row label="Contact number">
              <Value value={fields.contact_number} problem={problems.has("contact_number")} />
            </Row>
          </Rows>
        </Section>

        <Section title="Appointment">
          <Rows>
            <Row label="Date">
              <Value value={fields.date ? formatDayLong(fields.date) : ""} problem={problems.has("date")} />
            </Row>
            <Row label="Start time">
              <Value value={fields.time} problem={problems.has("time")} />
            </Row>
            <Row label="Duration">
              <span className="tabular-nums">{formatDuration(fields.minutes * 60)}</span>
            </Row>
          </Rows>

          {conflicts.length > 0 && (
            <Alert
              role="status"
              className="border-status-waiting-foreground/30 bg-status-waiting px-3 py-2.5 text-status-waiting-foreground"
            >
              <TriangleAlert />
              <AlertTitle>Possible schedule overlap</AlertTitle>
              <AlertDescription className="text-status-waiting-foreground">
                <ul className="mt-1 flex flex-col gap-1">
                  {conflicts.map((conflict) => (
                    <li key={`${conflict.technicianId}-${conflict.orderCode}`} className="tabular-nums">
                      {conflict.technicianName} already has <span className="font-semibold">{conflict.orderCode}</span> (
                      {conflict.jobTitle}) on {formatDate(conflict.start)}, {formatTime(conflict.start)}–
                      {formatTime(conflict.end)}.
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5">You can still create the order.</p>
              </AlertDescription>
            </Alert>
          )}

          {suggestedSlot && (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
              <div className="flex gap-3">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  {fixed
                    ? `${technicians[0]?.name ?? "The technician"} is busy at that time.`
                    : "Nobody suitable is free at that time."}{" "}
                  Nearest free time:{" "}
                  <span className="font-semibold tabular-nums">
                    {formatDayLong(suggestedSlot.date)} at {suggestedSlot.time}
                  </span>{" "}
                  with {suggestedSlot.technicians.map((technician) => technician.name).join(", ")}.
                </p>
              </div>
              <Button type="button" variant="outline" className={`${SECONDARY_ACTION} self-start`} onClick={onUseSlot} disabled={busy}>
                Use this time
              </Button>
            </div>
          )}
        </Section>

        <Section title="Technicians">
          {technicians.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No technician is proposed. Without one the order stays new until one is assigned.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {technicians.map((technician) => (
                <TechnicianItem
                  key={technician.id}
                  technician={technician}
                  date={fields.date}
                  action={
                    technicians.length > 1 &&
                    technician.id !== proposal.fixedTechnicianId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onRemove(technician.id)}
                        disabled={busy}
                        aria-label={`Remove ${technician.name}`}
                      >
                        <X />
                      </Button>
                    )
                  }
                />
              ))}
            </ul>
          )}

          {alternatives.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="text-sm font-semibold text-foreground">Free alternatives</h4>
              <ul className="flex flex-col gap-2">
                {alternatives.map((alternative, index) => (
                  <TechnicianItem
                    key={alternative.id}
                    technician={alternative}
                    date={fields.date}
                    action={
                      technicians[0] ? (
                        <div className="flex shrink-0 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onSwap(index)}
                            disabled={busy}
                            aria-label={`Swap in ${alternative.name} for ${technicians[0].name}`}
                          >
                            Swap
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onAdd(index)}
                            disabled={busy}
                            aria-label={`Add ${alternative.name}`}
                          >
                            Add
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onSwap(index)}
                          disabled={busy}
                          aria-label={`Assign ${alternative.name}`}
                        >
                          Assign
                        </Button>
                      )
                    }
                  />
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section title="Checklist">
          {fields.checklist.length === 0 ? (
            <p className="text-sm text-muted-foreground">No checklist items.</p>
          ) : (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-foreground">
              {fields.checklist.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          )}
        </Section>

        <details className="group rounded-lg border border-border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <ListChecks className="size-4 text-muted-foreground" aria-hidden="true" />
              What the agent checked
            </span>
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="flex flex-col gap-3 border-t border-border px-4 py-3">
            {proposal.steps.map((step, index) => (
              <li key={index} className="flex gap-3 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{step.label}</p>
                  <p className="break-words text-muted-foreground">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </details>
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-muted/40 px-6 py-4">
        {error && (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {problems.size > 0 && (
          <p className="text-xs text-muted-foreground">Fill in the missing details in Edit to create the order.</p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className={SECONDARY_ACTION} onClick={onTryAgain} disabled={busy}>
            {isGenerating ? <Spinner data-icon="inline-start" /> : <RotateCcw data-icon="inline-start" />}
            Try again
          </Button>
          <Button type="button" variant="outline" className={SECONDARY_ACTION} onClick={onEdit} disabled={busy}>
            <Pencil data-icon="inline-start" />
            Edit
          </Button>
          <Button type="button" className={PRIMARY_ACTION} onClick={onCreate} disabled={busy || problems.size > 0}>
            {isCreating && <Spinner data-icon="inline-start" />}
            Create order
          </Button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col gap-2">{children}</dl>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

/** A required value, or a marker when it is missing or does not pass the form's rules (A-52). */
function Value({ value, problem }: { value: string; problem: boolean }) {
  if (!value) return <Missing />;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <span>{value}</span>
      {problem && (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
          <CircleAlert className="size-3.5" aria-hidden="true" />
          Check in Edit
        </span>
      )}
    </span>
  );
}

function Missing() {
  return (
    <span className="inline-flex items-center gap-1 font-medium text-destructive">
      <CircleAlert className="size-3.5" aria-hidden="true" />
      Missing
    </span>
  );
}

function TechnicianItem({
  technician,
  date,
  action,
}: {
  technician: ProposalTechnician;
  date: ProposalFields["date"];
  action?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{technician.name}</p>
          <p className="text-xs text-muted-foreground">
            {technician.specializations.length > 0 ? technician.specializations.join(" · ") : "No specializations"}
            {date &&
              ` · ${
                technician.bookedMinutes === 0
                  ? "nothing booked that day"
                  : `${formatDuration(technician.bookedMinutes * 60)} booked that day`
              }`}
          </p>
        </div>
        {action}
      </div>
      {technician.reason && <p className="text-sm text-foreground">{technician.reason}</p>}
    </li>
  );
}
