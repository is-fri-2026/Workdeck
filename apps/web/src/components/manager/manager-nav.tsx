"use client";

import {
  Calendar,
  ClipboardList,
  LayoutDashboard,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

const ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === "/dashboard",
  },
  {
    href: "/orders",
    label: "Work orders",
    icon: ClipboardList,
    isActive: (pathname) => pathname.startsWith("/orders"),
  },
  {
    href: "/calendar",
    label: "Calendar",
    icon: Calendar,
    isActive: (pathname) => pathname.startsWith("/calendar"),
  },
  {
    href: "/team",
    label: "Team",
    icon: UsersRound,
    isActive: (pathname) => pathname.startsWith("/team"),
  },
];

export function ManagerNav({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Manager" className={cn("-mx-1 overflow-x-auto px-1", className)}>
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
