import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Dashboard · Workdeck",
};

export default async function ManagerDashboardPage() {
  await requireRole("manager");

  return <PageHeader title="Dashboard" />;
}
