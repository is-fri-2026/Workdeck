"use client"; // Error boundaries must be Client Components.

import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { PRIMARY_ACTION, SECONDARY_ACTION, SURFACE } from "@/components/admin/styles";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/admin/button-link";

/** Shown when an admin page fails to load, for example when the database cannot be reached. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={cn(SURFACE, "mx-auto mt-10 max-w-lg p-8 text-center")}>
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-foreground">This page could not load</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Something went wrong while loading the data. Try again in a moment.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button type="button" className={PRIMARY_ACTION} onClick={() => retry()}>
          <RotateCw data-icon="inline-start" />
          Try again
        </Button>
        <ButtonLink href="/admin" className={SECONDARY_ACTION}>
          Go to the dashboard
        </ButtonLink>
      </div>
    </div>
  );
}
