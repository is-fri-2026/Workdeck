"use client";

import { ArrowLeft, CircleAlert, Sparkles } from "lucide-react";
import { useId } from "react";
import { PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { SheetClose, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { AI_TEXT_MAX, AI_TEXT_MIN } from "@/lib/ai/schemas";

const PLACEHOLDER =
  "Describe the job in English. For example: The air conditioner at Ana Novak's flat, Prešernova 5, Ljubljana, runs but does not cool. Call her on 041 234 567. Tomorrow at 10:00, about 1 hour 30 minutes.";

type AiOrderDescribeProps = {
  text: string;
  onTextChange: (text: string) => void;
  isGenerating: boolean;
  error: string | null;
  onGenerate: () => void;
  onBack: () => void;
};

/** Describe with AI: the manager's description and Generate (MGR-19, A-47). */
export function AiOrderDescribe({ text, onTextChange, isGenerating, error, onGenerate, onBack }: AiOrderDescribeProps) {
  const id = useId();
  const length = text.trim().length;
  const canGenerate = length >= AI_TEXT_MIN && length <= AI_TEXT_MAX && !isGenerating;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canGenerate) onGenerate();
      }}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <SheetHeader className="border-b border-border px-6 pt-6 pb-4">
        <div className="flex items-center gap-2 pr-8">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onBack}
            disabled={isGenerating}
            aria-label="Back to the form"
          >
            <ArrowLeft />
          </Button>
          <SheetTitle className="text-lg font-semibold">Describe with AI</SheetTitle>
        </div>
        <SheetDescription>
          The AI fills in the order and suggests technicians. Nothing is saved until you create the order.
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        <Field className="gap-1.5">
          <FieldLabel htmlFor={`${id}-text`}>Job description</FieldLabel>
          <Textarea
            id={`${id}-text`}
            rows={9}
            value={text}
            maxLength={AI_TEXT_MAX}
            disabled={isGenerating}
            placeholder={PLACEHOLDER}
            aria-describedby={`${id}-hint`}
            onChange={(event) => onTextChange(event.target.value)}
            className="bg-card placeholder:text-subtle-foreground md:text-sm"
          />
          <div id={`${id}-hint`} className="flex justify-between gap-4 text-xs text-muted-foreground">
            <span>Include the client, address, contact number, the problem, and when.</span>
            <span className="shrink-0 tabular-nums">
              {text.length.toLocaleString("en")} / {AI_TEXT_MAX.toLocaleString("en")}
            </span>
          </div>
        </Field>

        {isGenerating && (
          <div role="status" className="flex items-start gap-3 rounded-lg bg-brand-tint px-4 py-3 text-sm text-primary">
            <Spinner className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>Reading the description, then checking technicians, their schedules and free slots…</p>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-muted/40 px-6 py-4">
        {error && (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SheetClose
            render={<Button type="button" variant="outline" className={SECONDARY_ACTION} />}
            disabled={isGenerating}
          >
            Cancel
          </SheetClose>
          <Button type="submit" className={PRIMARY_ACTION} disabled={!canGenerate}>
            {isGenerating ? <Spinner data-icon="inline-start" /> : <Sparkles data-icon="inline-start" />}
            Generate
          </Button>
        </div>
      </div>
    </form>
  );
}
