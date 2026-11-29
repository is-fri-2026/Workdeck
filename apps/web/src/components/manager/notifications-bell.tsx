"use client";

import { Bell } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function NotificationsBell() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex size-10 items-center justify-center rounded-lg text-white/75 transition-colors duration-150 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-primary/60 data-popup-open:bg-white/10"
        aria-label="Notifications"
      >
        <Bell className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72 p-4">
        <p className="text-center text-sm text-muted-foreground">No notifications yet.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
