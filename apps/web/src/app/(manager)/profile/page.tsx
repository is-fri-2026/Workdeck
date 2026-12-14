import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { UserAvatar } from "@/components/admin/user-avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { ChangeEmailForm } from "./change-email-form";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = {
  title: "Profile · Workdeck",
};

export default async function ProfilePage() {
  const profile = await requireRole("manager");

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name")
    .eq("id", profile.company_id ?? "")
    .maybeSingle();

  const details = [
    { label: "Email", value: profile.email },
    { label: "Role", value: ROLE_LABELS[profile.role] },
    { label: "Company", value: company?.name ?? "—" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Profile settings" description="Your account details, email and password." />

      <div className="flex flex-col gap-6">
        <Card aria-labelledby="account-heading" className="[--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle id="account-heading" className="text-lg font-semibold">
              Account
            </CardTitle>
            <CardDescription>Only your email and password can be changed here.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <UserAvatar name={profile.full_name} size="lg" className="size-14 text-lg" />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold wrap-anywhere text-foreground">{profile.full_name}</p>
              <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {details.map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                    <dd className="text-sm wrap-anywhere text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </CardContent>
        </Card>

        <Card aria-labelledby="email-heading" className="[--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle id="email-heading" className="text-lg font-semibold">
              Change email
            </CardTitle>
            <CardDescription>
              The new email takes effect at once. No verification email is sent.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChangeEmailForm />
          </CardContent>
        </Card>

        <Card aria-labelledby="password-heading" className="[--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle id="password-heading" className="text-lg font-semibold">
              Change password
            </CardTitle>
            <CardDescription>You stay signed in on this device after the change.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
