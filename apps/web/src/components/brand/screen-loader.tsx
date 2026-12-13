import Image from "next/image";
import markSrc from "./workdeck-mark.png";

/**
 * A full-screen loader: the Workdeck mark with a ring that fills around it,
 * clockwise from the top, in `durationMs` and then stays full. The ring is the
 * only motion. With reduced motion it shows full at once, and the label is what
 * assistive technology announces (Design.md 7). The keyframes are in globals.css.
 */
export function ScreenLoader({ label, durationMs }: { label: string; durationMs: number }) {
  return (
    <div
      role="status"
      className="fixed inset-0 z-50 flex animate-in items-center justify-center bg-card duration-200 fade-in motion-reduce:animate-none"
    >
      <div className="relative flex size-32 items-center justify-center">
        <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full -rotate-90">
          <circle cx="50" cy="50" r="46" fill="none" strokeWidth="3" className="stroke-primary/15" />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={1}
            className="screen-loader-ring stroke-primary"
            style={{ animationDuration: `${durationMs}ms` }}
          />
        </svg>
        <Image src={markSrc} alt="" aria-hidden="true" className="h-10 w-auto" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
