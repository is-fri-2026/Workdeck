import { Button } from "@/components/ui/button";

// Setup check page. Replaced by the sign-in route in build step 1.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Workdeck</h1>
      <p className="text-sm text-muted-foreground">
        Č Ć Š Ž Đ č ć š ž đ
      </p>
      <span className="rounded-md bg-status-scheduled px-2 py-0.5 text-xs font-semibold text-status-scheduled-foreground">
        Scheduled
      </span>
      <Button>Primary action</Button>
    </main>
  );
}
