"use client";

import { History, LayoutDashboard, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

// Dashboard, Managers, and Activity (P-5). Company details belong to the dashboard.
const ITEMS: NavItem[] = [
  {
    href: "/admin",
    label: "Dashboard",
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === "/admin" || pathname.startsWith("/admin/companies"),
  },
  {
    href: "/admin/managers",
    label: "Managers",
    icon: UsersRound,
    isActive: (pathname) => pathname.startsWith("/admin/managers"),
  },
  {
    href: "/admin/activity",
    label: "Activity",
    icon: History,
    isActive: (pathname) => pathname.startsWith("/admin/activity"),
  },
];

export function AdminNav({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Administration" className={cn("-mx-1 overflow-x-auto px-1", className)}>
      <ul className="flex items-center gap-1">
        {ITEMS.map(({ href, label, icon: Icon, isActive }) => {
          const active = isActive(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-primary/60",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-white/75 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
