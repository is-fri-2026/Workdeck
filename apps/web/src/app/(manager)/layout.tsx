import { ManagerHeader } from "@/components/manager/manager-header";
import { ManagerRealtime } from "@/components/manager/manager-realtime";
import { requireRole } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("manager");

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name")
    .eq("id", profile.company_id ?? "")
    .maybeSingle();

  return (
    <div className="flex flex-1 flex-col">
      <ManagerHeader
        name={profile.full_name}
        email={profile.email}
        roleLabel={ROLE_LABELS[profile.role]}
        companyName={company?.name}
      />
      {profile.company_id && <ManagerRealtime companyId={profile.company_id} />}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        {children}
      </main>
    </div>
  );
}
