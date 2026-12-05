import type { Metadata } from "next";
import { BrandPanel } from "@/components/auth/brand-panel";
import { Logo } from "@/components/brand/logo";
import { requirePasswordChange } from "@/lib/auth";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = {
  title: "Set a new password · Workdeck",
};

/**
 * The first sign-in with a temporary password (AC-3, AD-15): only a new
 * password and its confirmation (decision 21). Every other page sends an
 * account with a temporary password here until it is changed.
 */
export default async function ChangePasswordPage() {
  const profile = await requirePasswordChange();

  return (
    <div className="grid flex-1 lg:grid-cols-[minmax(0,56fr)_minmax(0,44fr)]">
      <main className="flex flex-col items-center justify-center bg-card px-4 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center text-center">
            <Logo size="md" />
            <h1 className="mt-8 text-[32px] leading-tight font-bold tracking-tight text-foreground">
              Set a new password
            </h1>
            <p className="mt-3 text-[15px] text-muted-foreground">
              You signed in with a temporary password. Choose a new one to continue.
            </p>
          </div>

          <ChangePasswordForm className="mt-10" />

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="wrap-anywhere">Signed in as {profile.email}.</span>
            {/* A plain form post, so the browser leaves the page and Back cannot show it from memory. */}
            <form action="/sign-out" method="post">
              <button
                type="submit"
                className="rounded-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* After the form in the DOM, so keyboard and screen reader users reach the form first. */}
      <BrandPanel className="hidden lg:order-first lg:flex" />
    </div>
  );
}
