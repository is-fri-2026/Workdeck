import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Json, Tables } from "@/lib/database.types";
import { COMPANY_FIELD_LABELS, ROLE_LABELS, isCompanyField, pluralize } from "@/lib/labels";
import { formatDateTime, formatRelativeDateTime } from "@/lib/time";
import { ActivityActionTag } from "./tags";
import { UserAvatar } from "./user-avatar";

export type ActivityEntry = Tables<"activity_logs">;

/** The columns both activity lists read. */
export const ACTIVITY_COLUMNS =
  "id, action, actor_id, actor_name, actor_role, company_id, company_name, company_code, target_user_id, target_name, target_role, details, created_at";

const HEAD = "h-11 px-4 text-[13px] font-semibold text-muted-foreground first:pl-5 last:pr-5";
const CELL = "px-4 py-3 align-middle first:pl-5 last:pr-5";

type ActivityTableProps = {
  entries: ActivityEntry[];
  /** The company column is left out on a company's own page. */
  showCompany?: boolean;
};

/** Time, action, who performed it, company, and target, newest first. */
export function ActivityTable({ entries, showCompany = true }: ActivityTableProps) {
  const now = new Date();
  return (
    <Table className={showCompany ? "min-w-[900px]" : "min-w-[720px]"}>
      <TableHeader>
        <TableRow className="border-border bg-muted/70 hover:bg-muted/70">
          <TableHead className={HEAD}>Time</TableHead>
          <TableHead className={HEAD}>Action</TableHead>
          <TableHead className={HEAD}>Performed by</TableHead>
          {showCompany && <TableHead className={HEAD}>Company</TableHead>}
          <TableHead className={HEAD}>Details</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.id} className="border-border hover:bg-muted/40">
            <TableCell className={`${CELL} text-foreground tabular-nums`}>
              <time dateTime={entry.created_at} title={formatDateTime(entry.created_at)}>
                {formatRelativeDateTime(entry.created_at, now)}
              </time>
            </TableCell>
            <TableCell className={CELL}>
              <ActivityActionTag action={entry.action} />
            </TableCell>
            <TableCell className={`${CELL} max-w-64 whitespace-normal`}>
              <div className="flex items-center gap-3">
                <UserAvatar name={entry.actor_name} />
                <div className="min-w-0">
                  <p className="font-medium wrap-anywhere text-foreground">{entry.actor_name}</p>
                  <p className="text-xs text-muted-foreground">{ROLE_LABELS[entry.actor_role]}</p>
                </div>
              </div>
            </TableCell>
            {showCompany && (
              <TableCell className={`${CELL} max-w-64 whitespace-normal`}>
                <CompanyCell entry={entry} />
              </TableCell>
            )}
            <TableCell className={`${CELL} max-w-80 whitespace-normal`}>
              <EntryDetails entry={entry} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CompanyCell({ entry }: { entry: ActivityEntry }) {
  if (!entry.company_name) return <span className="text-muted-foreground">—</span>;
  return (
    <div>
      {entry.company_id ? (
        <Link
          href={`/admin/companies/${entry.company_id}`}
          className="rounded-sm font-medium wrap-anywhere text-foreground outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {entry.company_name}
        </Link>
      ) : (
        // The company was deleted later. The entry keeps its name (decision 20).
        <span className="font-medium wrap-anywhere text-foreground">{entry.company_name}</span>
      )}
      {entry.company_code && (
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{entry.company_code}</p>
      )}
    </div>
  );
}

function readUpdateDetails(details: Json) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return { fields: [], previousName: null };
  }
  const changed = Array.isArray(details.changed_fields) ? details.changed_fields : [];
  return {
    fields: changed.filter(isCompanyField).map((field) => COMPANY_FIELD_LABELS[field]),
    previousName: typeof details.previous_name === "string" ? details.previous_name : null,
  };
}

/** The counts a company deletion removed, or null when they are missing. */
function readDeleteDetails(details: Json) {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const { user_count: users, order_count: orders } = details;
  return typeof users === "number" && typeof orders === "number" ? { users, orders } : null;
}

/** The target of the action, or the fields a company update changed (AD-9). */
function EntryDetails({ entry }: { entry: ActivityEntry }) {
  if (entry.action === "company_deleted") {
    const counts = readDeleteDetails(entry.details);
    if (!counts) return <span className="text-muted-foreground">—</span>;
    return (
      <p className="text-sm text-foreground">
        <span className="text-muted-foreground">Removed: </span>
        {pluralize(counts.users, "account")}, {pluralize(counts.orders, "work order")}
      </p>
    );
  }

  if (entry.action === "company_updated") {
    const { fields, previousName } = readUpdateDetails(entry.details);
    return (
      <div className="text-sm">
        <p className="text-foreground">
          <span className="text-muted-foreground">Changed: </span>
          {fields.length > 0 ? fields.join(", ") : "—"}
        </p>
        {previousName && (
          <p className="mt-0.5 text-xs wrap-anywhere text-muted-foreground">
            Previously “{previousName}”
          </p>
        )}
      </div>
    );
  }

  if (entry.target_name) {
    return (
      <div className="text-sm">
        <p className="font-medium wrap-anywhere text-foreground">{entry.target_name}</p>
        {entry.target_role && (
          <p className="text-xs text-muted-foreground">{ROLE_LABELS[entry.target_role]}</p>
        )}
      </div>
    );
  }

  return <span className="text-muted-foreground">—</span>;
}
