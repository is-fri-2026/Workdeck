import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { AdminNav } from "./admin-nav";
import { UserMenu } from "./user-menu";

type AdminHeaderProps = {
  name: string;
  email: string;
  roleLabel: string;
};

/** The administrator's navy header: brand, navigation (P-5), and the account menu. */
export function AdminHeader({ name, email, roleLabel }: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-navy text-white">
      <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6 md:h-16 md:flex-nowrap md:py-0 lg:px-8">
        <Link
          href="/admin"
          className="flex shrink-0 items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-primary/60"
        >
          <Logo size="sm" inverted />
          <span className="hidden border-l border-white/15 pl-3 text-sm text-white/65 lg:inline">
            Administration
          </span>
        </Link>
        <AdminNav className="order-last w-full md:order-none md:w-auto md:flex-1" />
        <UserMenu name={name} email={email} roleLabel={roleLabel} className="ml-auto md:ml-0" />
      </div>
    </header>
  );
}
