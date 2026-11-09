import { FileText } from "lucide-react";
import Link from "next/link";
import { AvatarGroup } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { countryName } from "@/lib/countries";
import type { Database } from "@/lib/database.types";
import { pluralize } from "@/lib/labels";
import { companyToValues } from "@/lib/schemas/company";
import { formatDate } from "@/lib/time";
import { CompanyFormDialog } from "./company-form-dialog";
import { NoManagerTag } from "./tags";
import { UserAvatar } from "./user-avatar";
import { ButtonLink } from "./button-link";

export type CompanyRow = Database["public"]["Functions"]["get_admin_companies"]["Returns"][number];

const HEAD = "h-11 px-4 text-[13px] font-semibold text-muted-foreground first:pl-5 last:pr-5";
const CELL = "px-4 py-3.5 align-middle first:pl-5 last:pr-5";

/** Companies, newest first (AD-2): code, name, industry, place, managers, technicians, created. */
export function CompanyTable({ companies }: { companies: CompanyRow[] }) {
  return (
    <Table className="min-w-[960px]">
      <TableHeader>
        <TableRow className="border-border bg-muted/70 hover:bg-muted/70">
          <TableHead className={HEAD}>Company</TableHead>
          <TableHead className={HEAD}>Industry</TableHead>
          <TableHead className={HEAD}>Location</TableHead>
          <TableHead className={HEAD}>Managers</TableHead>
          <TableHead className={`${HEAD} text-right`}>Technicians</TableHead>
          <TableHead className={HEAD}>Created</TableHead>
          <TableHead className={`${HEAD} text-right`}>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {companies.map((company) => (
          <TableRow key={company.id} className="border-border hover:bg-muted/40">
            <TableCell className={`${CELL} max-w-72 whitespace-normal`}>
              <Link
                href={`/admin/companies/${company.id}`}
                className="rounded-sm font-semibold wrap-anywhere text-foreground outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {company.name}
              </Link>
              <p className="mt-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {company.company_code}
              </p>
            </TableCell>
            <TableCell className={`${CELL} max-w-48 whitespace-normal text-foreground`}>
              {company.industry}
            </TableCell>
            <TableCell className={`${CELL} max-w-48 whitespace-normal`}>
              <p className="text-foreground">{company.city}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{countryName(company.country_code)}</p>
            </TableCell>
            <TableCell className={`${CELL} max-w-80 whitespace-normal`}>
              <ManagersCell names={company.manager_names} count={company.manager_count} />
            </TableCell>
            <TableCell className={`${CELL} text-right text-foreground tabular-nums`}>
              {company.technician_count}
            </TableCell>
            <TableCell className={`${CELL} text-muted-foreground tabular-nums`}>
              {formatDate(company.created_at)}
            </TableCell>
            <TableCell className={CELL}>
              <div className="flex justify-end gap-2">
                <CompanyFormDialog
                  mode="edit"
                  trigger="row"
                  companyId={company.id}
                  initialValues={companyToValues(company)}
                />
                <ButtonLink href={`/admin/companies/${company.id}`} className="h-8 bg-card px-2.5">
                  <FileText data-icon="inline-start" />
                  Details
                </ButtonLink>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** The number of active managers and their names, or "No manager" (decision 16). */
function ManagersCell({ names, count }: { names: string[]; count: number }) {
  if (count === 0) return <NoManagerTag />;
  return (
    <div className="flex items-center gap-3">
      {/* A small overlap, so both initials stay readable. */}
      <AvatarGroup className="shrink-0 -space-x-1.5 *:data-[slot=avatar]:ring-card">
        {names.map((name, index) => (
          <UserAvatar key={`${index}-${name}`} name={name} />
        ))}
      </AvatarGroup>
      <div className="min-w-0">
        <p className="text-sm text-foreground">{names.join(", ")}</p>
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
          {pluralize(count, "active manager")}
        </p>
      </div>
    </div>
  );
}
