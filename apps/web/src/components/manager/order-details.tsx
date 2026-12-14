import { Check, Circle, PencilLine } from "lucide-react";
import type { ReactNode } from "react";
import { UserAvatar } from "@/components/admin/user-avatar";
import type { OrderDetails } from "@/app/(manager)/orders/order-details";
import { canFinishOnBehalf, finishTimeDefaults, orderPermissions } from "@/lib/orders";
import { formatDate, formatDateTime, formatDuration, formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CloseOrderButton } from "./order-details-pane";
import { OrderActionsMenu } from "./order-actions-menu";
import { CategoryBadge, ConfirmationBadge, OrderStatusBadge, PriorityBadge, WorkStateBadge } from "./order-badges";
import { DeclineRequestActions } from "./decline-request-actions";
import { EditOrderSheet } from "./edit-order-sheet";
import { FinishOnBehalfDialog } from "./finish-on-behalf-dialog";
import type { PickerTechnician } from "./technician-picker";

const MAX_PHOTOS = 3;

/** The details panel of one order: header, scrolling cards, and the Edit button (MGR-6). */
export function OrderDetailsContent({
  details,
  technicians,
  openEdit = false,
}: {
  details: OrderDetails;
  technicians: PickerTechnician[];
  /** Opens the Edit sheet right away, from the dashboard's Edit order (A-45). */
  openEdit?: boolean;
}) {
  const permissions = orderPermissions(details.status);
  const done = details.checklist.filter((item) => item.done).length;
  const commenters = details.technicians.filter((technician) => technician.comment);
  // Decided when the panel renders; a reload or a realtime refresh updates it (MGR-11).
  const now = new Date();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-start gap-2 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-foreground tabular-nums">{details.code}</h2>
            <OrderStatusBadge status={details.status} />
          </div>
          <p className="mt-1 text-[15px] font-medium wrap-anywhere text-foreground">{details.jobTitle}</p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            Created {formatDateTime(details.createdAt)}
          </p>
        </div>
        {permissions.canCancel && <OrderActionsMenu orderId={details.id} orderCode={details.code} />}
        <CloseOrderButton />
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-muted/40 p-4">
        <Card title="Order details">
          <dl className="flex flex-col gap-3">
            <Row label="Client">{details.clientName}</Row>
            <Row label="Address">{details.clientAddress}</Row>
            <Row label="Contact number">
              <span className="tabular-nums">{details.contactNumber}</span>
            </Row>
            <Row label="Description">
              {details.description ? (
                <span className="whitespace-pre-line">{details.description}</span>
              ) : (
                <span className="text-muted-foreground">No description.</span>
              )}
            </Row>
            <Row label="Category">
              <CategoryBadge category={details.category} />
            </Row>
            <Row label="Priority">
              <PriorityBadge priority={details.priority} />
            </Row>
            <Row label="Appointment">
              <span className="tabular-nums">
                {formatDate(details.scheduledStart)}, {formatTime(details.scheduledStart)}–
                {formatTime(details.scheduledEnd)}
              </span>
            </Row>
            <Row label="Planned duration">
              <span className="tabular-nums">
                {details.estimatedMinutes === null ? "—" : formatDuration(details.estimatedMinutes * 60)}
              </span>
            </Row>
          </dl>
        </Card>

        <Card title="Technicians">
          {details.technicians.length === 0 ? (
            <p className="text-sm text-muted-foreground">No technician is assigned.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {details.technicians.map((technician) => (
                <li key={technician.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar name={technician.name} size="sm" />
                    <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere text-foreground">
                      {technician.name}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ConfirmationBadge state={technician.confirmation} />
                    <WorkStateBadge state={technician.workState} />
                    {technician.enteredByManager && (
                      <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-muted px-2 text-xs font-medium whitespace-nowrap text-muted-foreground">
                        <PencilLine className="size-3.5" aria-hidden="true" />
                        Entered by manager
                      </span>
                    )}
                  </div>
                  {technician.startedAt && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Started {formatDateTime(technician.startedAt)}
                      {technician.finishedAt && <> · Finished {formatDateTime(technician.finishedAt)}</>}
                      {technician.workSeconds !== null && <> · Work time {formatDuration(technician.workSeconds)}</>}
                    </p>
                  )}
                  {technician.declineRequest && (
                    <>
                      <p className="rounded-md bg-muted px-3 py-2 text-sm wrap-anywhere text-foreground">
                        <span className="font-medium">Decline request: </span>
                        {technician.declineRequest.reason}
                      </p>
                      {permissions.canDecideDecline && (
                        <DeclineRequestActions
                          requestId={technician.declineRequest.id}
                          technicianName={technician.name}
                          orderCode={details.code}
                          isLastTechnician={details.technicians.length === 1}
                        />
                      )}
                    </>
                  )}
                  {canFinishOnBehalf(
                    { status: details.status, scheduledStart: details.scheduledStart, workState: technician.workState },
                    now,
                  ) && (
                    <div>
                      <FinishOnBehalfDialog
                        orderId={details.id}
                        orderCode={details.code}
                        technician={technician}
                        defaults={finishTimeDefaults(
                          {
                            scheduledStart: details.scheduledStart,
                            scheduledEnd: details.scheduledEnd,
                            startedAt: technician.startedAt,
                          },
                          now,
                        )}
                        needsReason={
                          !details.signature &&
                          details.technicians.every((other) => other.id === technician.id || other.workState === "finished")
                        }
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Checklist"
          aside={
            details.checklist.length > 0 ? (
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                {done}/{details.checklist.length}
              </span>
            ) : null
          }
        >
          {details.checklist.length === 0 ? (
            <p className="text-sm text-muted-foreground">No checklist items.</p>
          ) : (
            <>
              <div
                role="progressbar"
                aria-label="Checklist progress"
                aria-valuemin={0}
                aria-valuemax={details.checklist.length}
                aria-valuenow={done}
                className="mb-3 h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(done / details.checklist.length) * 100}%` }}
                />
              </div>
              <ul className="flex flex-col gap-2">
                {details.checklist.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 text-sm">
                    {item.done ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 size-4 shrink-0 text-subtle-foreground" aria-hidden="true" />
                    )}
                    <span className={cn("wrap-anywhere", item.done ? "text-muted-foreground" : "text-foreground")}>
                      <span className="sr-only">{item.done ? "Done: " : "Not done: "}</span>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card title="Work time">
          <dl className="flex flex-col gap-3">
            <Row label="First start">
              <span className="tabular-nums">
                {details.startedAt ? formatDateTime(details.startedAt) : "Not started"}
              </span>
            </Row>
            <Row label="Last finish">
              <span className="tabular-nums">
                {details.finishedAt
                  ? formatDateTime(details.finishedAt)
                  : details.startedAt
                    ? "Still running"
                    : "Not started"}
              </span>
            </Row>
            <Row label="Order duration">
              <span className="tabular-nums">
                {details.durationSeconds !== null
                  ? formatDuration(details.durationSeconds)
                  : details.startedAt
                    ? "Still running"
                    : "Not started"}
              </span>
            </Row>
          </dl>
        </Card>

        <Card
          title="Field records"
          aside={
            <span className="text-sm font-semibold text-muted-foreground tabular-nums">
              {details.photos.length} of {MAX_PHOTOS} photos
            </span>
          }
        >
          <div className="flex flex-col gap-4">
            <div>
              <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Photos</h4>
              {details.photos.length === 0 ? (
                <p className="text-sm text-muted-foreground">No photos.</p>
              ) : (
                <ul className="grid grid-cols-3 gap-2">
                  {details.photos.map((photo) => (
                    <li key={photo.id}>
                      {photo.url ? (
                        <a
                          href={photo.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block aspect-square overflow-hidden rounded-md border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {/* Signed, expiring URL of a private file, so next/image does not apply. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photo.url} alt={`Photo ${photo.slot}`} className="size-full object-cover" />
                        </a>
                      ) : (
                        <span className="flex aspect-square items-center justify-center rounded-md bg-muted px-1 text-center text-xs text-muted-foreground">
                          Photo {photo.slot} unavailable
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Comments</h4>
              {commenters.length === 0 ? (
                <p className="text-sm text-muted-foreground">No comments.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {commenters.map((technician) => (
                    <li key={technician.id} className="rounded-md bg-muted px-3 py-2 text-sm">
                      <p className="text-xs font-medium text-muted-foreground">{technician.name}</p>
                      <p className="mt-0.5 whitespace-pre-line wrap-anywhere text-foreground">{technician.comment}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Signature</h4>
              {!details.signature ? (
                <p className="text-sm text-muted-foreground">No signature recorded.</p>
              ) : details.signature.url ? (
                <figure className="flex flex-col gap-1.5">
                  <div className="rounded-md border border-border bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={details.signature.url}
                      alt={`Signature of ${details.signature.signerName ?? "the client"}`}
                      className="h-28 w-full object-contain"
                    />
                  </div>
                  <figcaption className="text-sm text-foreground">{details.signature.signerName}</figcaption>
                </figure>
              ) : (
                <p className="rounded-md bg-muted px-3 py-2 text-sm wrap-anywhere text-foreground">
                  <span className="font-medium">No signature: </span>
                  {details.signature.noSignatureReason ?? "The signature is unavailable."}
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      <footer className="border-t border-border bg-card p-4">
        {permissions.canEdit ? (
          <EditOrderSheet
            orderId={details.id}
            orderCode={details.code}
            technicians={technicians}
            canEditTechnicians={permissions.canEditTechnicians}
            defaultOpen={openEdit}
            order={{
              job_title: details.jobTitle,
              client_name: details.clientName,
              client_address: details.clientAddress,
              contact_number: details.contactNumber,
              description: details.description,
              priority: details.priority,
              category: details.category,
              scheduled_start: details.scheduledStart,
              estimated_minutes: details.estimatedMinutes,
              technician_ids: details.technicians.map((technician) => technician.id),
              checklist: details.checklist.map((item) => ({ id: item.id, label: item.label })),
            }}
          />
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            {details.status === "completed" ? "Completed" : "Cancelled"} orders can&apos;t be edited.
          </p>
        )}
      </footer>
    </div>
  );
}

/** The panel when the order in the URL does not exist, or belongs to another company. */
export function OrderNotFound() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
        <h2 className="text-lg font-bold text-foreground">Work order</h2>
        <CloseOrderButton />
      </header>
      <p className="px-5 py-10 text-center text-sm text-muted-foreground" role="status">
        This work order was not found.
      </p>
    </div>
  );
}

function Card({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-start gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-anywhere text-foreground">{children}</dd>
    </div>
  );
}
