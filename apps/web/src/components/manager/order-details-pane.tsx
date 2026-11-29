"use client";

import { X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

const WIDE_QUERY = "(min-width: 1280px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True at 1280 px and wider. Before the browser is known, the narrow layout is assumed. */
export function useIsWide() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

/** Removes `order` (and `edit`) from the URL, which closes the panel. Other parameters stay. */
function useCloseOrder() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("order");
    params.delete("edit");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
}

export function CloseOrderButton() {
  const close = useCloseOrder();
  return (
    <Button type="button" variant="ghost" size="icon-sm" aria-label="Close details" onClick={close}>
      <X />
    </Button>
  );
}

/**
 * The order details beside the list at 1280 px and wider, and over it as a
 * right-side sheet below that (MGR-6). It is only rendered while an order is
 * selected, so the slide-in runs once when it opens.
 */
export function OrderDetailsPane({ children }: { children: ReactNode }) {
  const wide = useIsWide();
  const close = useCloseOrder();

  if (wide) {
    return (
      <aside
        aria-label="Work order details"
        className="sticky top-20 flex max-h-[calc(100dvh-6.5rem)] w-[26rem] shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.05)] duration-200 animate-in fade-in-0 slide-in-from-right-6 motion-reduce:animate-none"
      >
        {children}
      </aside>
    );
  }

  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <SheetContent showCloseButton={false} className="w-full gap-0 p-0 data-[side=right]:sm:max-w-md">
        <SheetTitle className="sr-only">Work order details</SheetTitle>
        <SheetDescription className="sr-only">The details of the selected work order.</SheetDescription>
        {children}
      </SheetContent>
    </Sheet>
  );
}
