import { AdminHeader } from "@/components/admin/admin-header";
import { requireRole } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/labels";

/**
 * The administrator's shell. Every page still calls requireRole() itself,
 * because a layout does not re-render on every client navigation (Tech.md 7.2).
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const profile = await requireRole("system_admin");

  return (
    <div className="flex flex-1 flex-col">
      <AdminHeader
        name={profile.full_name}
        email={profile.email}
        roleLabel={ROLE_LABELS[profile.role]}
      />
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        {children}
      </main>
    </div>
  );
}
