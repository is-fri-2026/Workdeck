import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { UserMenu } from "@/components/admin/user-menu";
import type { ManagerNotification } from "@/lib/notifications";
import { ManagerNav } from "./manager-nav";
import { NotificationsBell } from "./notifications-bell";

type ManagerHeaderProps = {
  name: string;
  email: string;
  roleLabel: string;
  companyName?: string;
  userId: string;
  notifications: ManagerNotification[];
  unreadNotifications: number;
};

export function ManagerHeader({
  name,
  email,
  roleLabel,
  companyName,
  userId,
  notifications,
  unreadNotifications,
}: ManagerHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-navy text-white">
      <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6 md:h-16 md:flex-nowrap md:py-0 lg:px-8">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-primary/60"
        >
          <Logo size="sm" inverted />
          {companyName && (
            <span className="hidden border-l border-white/15 pl-3 text-sm text-white/65 lg:inline">
              {companyName}
            </span>
          )}
        </Link>
        <ManagerNav className="order-last w-full md:order-none md:w-auto md:flex-1" />
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <NotificationsBell userId={userId} notifications={notifications} unread={unreadNotifications} />
          <UserMenu name={name} email={email} roleLabel={roleLabel} profileHref="/profile" />
        </div>
      </div>
    </header>
  );
}
