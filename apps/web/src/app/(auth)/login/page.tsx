import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandPanel } from "@/components/auth/brand-panel";
import { Logo } from "@/components/brand/logo";
import { isDenyReason } from "@/lib/access";
import { getSignedInRedirect } from "@/lib/auth";
import { ACCESS_DENIED_MESSAGES } from "@/lib/errors";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in · Workdeck",
};

/** One sign-in page for every web role. Managers use it from their own task. */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const destination = await getSignedInRedirect();
  if (destination) redirect(destination);

  // Only a known reason key becomes a message. Anything else is ignored.
  const { reason } = await searchParams;
  const message = isDenyReason(reason) ? ACCESS_DENIED_MESSAGES[reason] : null;

  return (
    <div className="grid flex-1 lg:grid-cols-[minmax(0,56fr)_minmax(0,44fr)]">
      <main className="flex flex-col items-center justify-center bg-card px-4 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center text-center">
            <Logo size="md" />
            <h1 className="mt-8 text-[32px] leading-tight font-bold tracking-tight text-foreground">
              Sign in to your account
            </h1>
            <p className="mt-3 text-[15px] text-muted-foreground">
              Enter your email and password to continue.
            </p>
          </div>
          <LoginForm initialMessage={message} className="mt-10" />
        </div>
      </main>

      {/* After the form in the DOM, so keyboard and screen reader users reach the form first. */}
      <BrandPanel className="hidden lg:order-first lg:flex" />
    </div>
  );
}
