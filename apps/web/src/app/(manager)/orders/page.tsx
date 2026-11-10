import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Work orders · Workdeck",
};

export default async function OrdersPage() {
  await requireRole("manager");

  return <PageHeader title="Work orders" />;
}
