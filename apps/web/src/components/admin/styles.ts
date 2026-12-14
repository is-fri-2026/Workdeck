/*
 * Class names shared by the admin screens. Every value comes from the
 * existing tokens and docs/Design.md sections 4 and 5. No new tokens.
 */

/** A white surface on the canvas: subtle border, card radius, resting shadow. */
export const SURFACE =
  "rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.05)]";

/** The main action of a screen or dialog: brand blue with the brand hover. */
export const PRIMARY_ACTION = "h-10 px-4 font-semibold hover:bg-brand-hover";

/** The confirm button of an irreversible action (Design.md 5.1, Destructive). */
export const DESTRUCTIVE_ACTION =
  "h-10 bg-destructive px-4 font-semibold text-white hover:bg-destructive/90 focus-visible:ring-destructive/30";

/** A secondary action next to a primary one. */
export const SECONDARY_ACTION = "h-10 bg-card px-4";

/** Inputs and selects in forms and filters share one height. */
export const FIELD_CONTROL = "h-10 bg-card md:text-sm";

/** Overlay shadow and radius for dialogs (Design.md 4.1 and 4.2). */
export const DIALOG_SURFACE = "rounded-2xl shadow-[0_20px_35px_rgba(15,23,42,0.14)]";
