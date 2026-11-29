import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Calendar · Workdeck",
};

export default async function CalendarPage() {
  await requireRole("manager");

  return <PageHeader title="Calendar" />;
}
