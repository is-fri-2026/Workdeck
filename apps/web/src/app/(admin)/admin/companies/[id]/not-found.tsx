import { EmptyState } from "@/components/admin/empty-state";
import { SECONDARY_ACTION, SURFACE } from "@/components/admin/styles";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/admin/button-link";

/** A company link that points nowhere: a wrong ID, or a company that no longer exists. */
export default function CompanyNotFound() {
  return (
    <div className={cn(SURFACE, "mx-auto mt-10 max-w-lg")}>
      <EmptyState
        icon="companies"
        title="Company not found"
        description="This company does not exist. It may have been deleted, or the link is wrong."
        action={
          <ButtonLink href="/admin" className={SECONDARY_ACTION}>
            Go to the dashboard
          </ButtonLink>
        }
      />
    </div>
  );
}
