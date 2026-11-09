import { cn } from "@/lib/utils";

const SIZES = {
  xs: { text: "gap-1.5 text-[13px]", mark: "h-3 w-4" },
  sm: { text: "gap-2 text-lg", mark: "h-4.5 w-6" },
  md: { text: "gap-3 text-[32px]", mark: "h-8 w-10" },
  lg: { text: "gap-3.5 text-[40px]", mark: "h-10 w-12" },
} as const;

type LogoProps = {
  size?: keyof typeof SIZES;
  /** White wordmark, for dark surfaces. */
  inverted?: boolean;
  className?: string;
};

/** The Workdeck mark and wordmark. The text is the accessible name. */
export function Logo({ size = "sm", inverted = false, className }: LogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center leading-none font-bold tracking-tight",
        SIZES[size].text,
        inverted ? "text-white" : "text-foreground",
        className,
      )}
    >
      <svg
        viewBox="0 0 40 32"
        aria-hidden="true"
        className={cn("shrink-0 text-primary", SIZES[size].mark)}
        fill="none"
        stroke="currentColor"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 5 12 27 20 11 28 27 36 5" />
      </svg>
      Workdeck
    </span>
  );
}
