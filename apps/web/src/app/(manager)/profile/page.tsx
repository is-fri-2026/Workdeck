import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Profile · Workdeck",
};

export default async function ProfilePage() {
  await requireRole("manager");

  return <PageHeader title="Profile" />;
}
