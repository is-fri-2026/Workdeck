import Image from "next/image";
import { cn } from "@/lib/utils";
import markSrc from "./workdeck-mark.png";

// The mark is 512x317 and fills its whole box, so height drives the size.
const SIZES = {
  xs: { text: "gap-1.5 text-[13px]", mark: "h-2.5" },
  sm: { text: "gap-2 text-lg", mark: "h-4" },
  md: { text: "gap-3 text-[32px]", mark: "h-7" },
  lg: { text: "gap-3.5 text-[40px]", mark: "h-9" },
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
      <Image
        src={markSrc}
        alt=""
        aria-hidden="true"
        className={cn("w-auto shrink-0", SIZES[size].mark)}
      />
      Workdeck
    </span>
  );
}
