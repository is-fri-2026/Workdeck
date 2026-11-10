"use client";

import { ChevronDown, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { initials } from "./user-avatar";

type UserMenuProps = {
  name: string;
  email: string;
  roleLabel: string;
  profileHref?: string;
  className?: string;
};

/** The signed-in user on the navy header, with Sign out. */
export function UserMenu({ name, email, roleLabel, profileHref, className }: UserMenuProps) {
  const signOutForm = useRef<HTMLFormElement>(null);

  return (
    <>
      {/* A plain form post, so the browser leaves the page and Back cannot show it from memory. */}
      <form ref={signOutForm} action="/sign-out" method="post" className="hidden" />
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex h-10 items-center gap-2.5 rounded-lg px-1.5 text-left text-white transition-colors duration-150 outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-primary/60 data-popup-open:bg-white/10 sm:pr-2.5",
            className,
          )}
        >
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold ring-1 ring-white/20"
          >
            {initials(name)}
          </span>
          <span className="hidden min-w-0 sm:block">
            <span className="block max-w-44 truncate text-sm leading-tight font-semibold">{name}</span>
            <span className="block text-xs leading-tight text-white/60">{roleLabel}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-white/70" aria-hidden="true" />
          <span className="sr-only">Account menu</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="w-64 p-1.5">
          <div className="px-2 py-1.5">
            <p className="truncate text-sm font-semibold text-foreground">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
          <DropdownMenuSeparator />
          {profileHref && (
            <DropdownMenuItem className="h-9 cursor-pointer px-2" render={<Link href={profileHref} />}>
              <Settings aria-hidden="true" />
              Profile settings
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="h-9 cursor-pointer px-2"
            onClick={() => signOutForm.current?.requestSubmit()}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
