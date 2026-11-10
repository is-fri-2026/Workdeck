"use client";

import { Check, Copy, Info } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DIALOG_SURFACE, PRIMARY_ACTION } from "./styles";

export type ShownCredential = { full_name: string; email: string; password: string };

type CredentialsDialogProps = {
  credentials: ShownCredential[] | null;
  title: string;
  description: string;
  accountNoun?: string;
  onClose: () => void;
};

/**
 * Shows sign-in details once, with Copy buttons (decision 8, AD-6, AD-11).
 * A click outside does not close it, so the passwords are not lost by accident.
 */
export function CredentialsDialog({ credentials, title, description, accountNoun = "manager", onClose }: CredentialsDialogProps) {
  return (
    <Dialog
      open={credentials !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      disablePointerDismissal
    >
      <DialogContent className={cn(DIALOG_SURFACE, "gap-0 p-0 sm:max-w-lg")}>
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto px-6 pb-5">
          <Alert className="border-border bg-brand-tint/60 px-3 py-2.5">
            <Info className="text-primary" />
            <AlertDescription className="text-foreground">
              Copy the passwords now. They are not shown again, and each {accountNoun} must
              change theirs at the first sign-in.
            </AlertDescription>
          </Alert>

          <ul className="flex flex-col gap-3">
            {(credentials ?? []).map((credential) => (
              <li key={credential.email} className="rounded-lg border border-border bg-card p-4">
                <p className="text-sm font-semibold wrap-anywhere text-foreground">
                  {credential.full_name}
                </p>
                <dl className="mt-3 flex flex-col gap-2.5">
                  <CredentialRow
                    label="Email"
                    value={credential.email}
                    copyLabel={`Copy the email of ${credential.full_name}`}
                  />
                  <CredentialRow
                    label="Temporary password"
                    value={credential.password}
                    copyLabel={`Copy the temporary password of ${credential.full_name}`}
                    monospace
                  />
                </dl>
              </li>
            ))}
          </ul>
        </div>

        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button type="button" className={PRIMARY_ACTION} onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CredentialRow({
  label,
  value,
  copyLabel,
  monospace = false,
}: {
  label: string;
  value: string;
  copyLabel: string;
  monospace?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
        <dd
          className={cn(
            "mt-0.5 text-sm wrap-anywhere text-foreground",
            monospace && "font-mono text-[15px] font-semibold tracking-wide",
          )}
        >
          {value}
        </dd>
      </div>
      <CopyButton value={value} label={copyLabel} />
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8 shrink-0 bg-card px-2.5"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        } catch {
          // Clipboard access can be refused. The value stays visible to copy by hand.
        }
      }}
    >
      {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </Button>
  );
}
