import { Building2, LogOut } from "lucide-react";
import type { Metadata } from "next";
import { SURFACE } from "@/components/admin/styles";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard · Workdeck",
};

/** A placeholder for managers (AC-3). The manager task builds the real dashboard. */
export default async function ManagerDashboardPage() {
  const profile = await requireRole("manager");

  // The manager's own company, through RLS (companies_select).
  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name, company_code")
    .eq("id", profile.company_id ?? "")
    .maybeSingle();

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-navy text-white">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Logo size="sm" inverted />
          <div className="flex min-w-0 items-center gap-4">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-sm font-semibold">{profile.full_name}</p>
              <p className="truncate text-xs text-white/65">{profile.email}</p>
            </div>
            {/* A plain form post, so the browser leaves the page and Back cannot show it from memory. */}
            <form action="/sign-out" method="post">
              <Button
                type="submit"
                variant="outline"
                className="h-9 border-white/20 bg-transparent px-3 text-white hover:bg-white/10 hover:text-white"
              >
                <LogOut data-icon="inline-start" />
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className={cn(SURFACE, "p-8 text-center sm:p-10")}>
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-tint text-primary">
            <Building2 className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-bold tracking-tight wrap-anywhere text-foreground">
            Welcome, {profile.full_name}
          </h1>
          {company && (
            <p className="mt-2 text-[15px] wrap-anywhere text-muted-foreground">
              {company.name} · <span className="tabular-nums">{company.company_code}</span>
            </p>
          )}
          <p className="mt-6 text-sm text-muted-foreground">
            The manager dashboard is coming in a later task.
          </p>
        </div>
      </main>
    </div>
  );
}
