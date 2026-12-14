import { ManagerHeader } from "@/components/manager/manager-header";
import { ManagerRealtime } from "@/components/manager/manager-realtime";
import { requireRole } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/labels";
import { NOTIFICATION_COLUMNS, NOTIFICATION_LIMIT } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("manager");

  const supabase = await createClient();
  // RLS returns only the manager's own notifications (DB.md 4.4).
  const [{ data: company }, { data: notifications }, { count: unreadNotifications }] = await Promise.all([
    supabase.from("companies").select("name").eq("id", profile.company_id ?? "").maybeSingle(),
    supabase
      .from("notifications")
      .select(NOTIFICATION_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(NOTIFICATION_LIMIT),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <ManagerHeader
        name={profile.full_name}
        email={profile.email}
        roleLabel={ROLE_LABELS[profile.role]}
        companyName={company?.name}
        userId={profile.id}
        notifications={notifications ?? []}
        unreadNotifications={unreadNotifications ?? 0}
      />
      {profile.company_id && <ManagerRealtime companyId={profile.company_id} />}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        {children}
      </main>
    </div>
  );
}
