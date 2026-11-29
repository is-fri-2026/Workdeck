/*
 * Throwaway check for task 008 (Claude.md "Live evidence"). Delete after running.
 * Run: pnpm tsx --env-file=.env.local --env-file=apps/web/.env.local scripts/verify.ts
 *
 * Signs in as the verify manager and calls `schedule_work_order`, the RPC behind
 * the `scheduleOrder` Server Action, on a test order it creates and cancels at the
 * end. It also joins the private Realtime channel and counts `order_changed`.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.VERIFY_MANAGER_EMAIL;
const password = process.env.VERIFY_MANAGER_PASSWORD;
if (!url || !key || !email || !password) throw new Error("Missing env: URL, publishable key, or verify manager");

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Mon 30 Nov 2026 10:00 CET is 09:00Z; 12:00 CET is 11:00Z.
const START = "2026-11-30T09:00:00.000Z";
const MOVED = "2026-11-30T11:00:00.000Z";

async function state(orderId: string, label: string) {
  const [{ data: order }, { data: techs }] = await Promise.all([
    supabase.from("work_orders").select("order_code, status, scheduled_start, scheduled_end, estimated_minutes").eq("id", orderId).single(),
    supabase.from("order_technicians").select("technician_id, confirmation, work_state").eq("work_order_id", orderId),
  ]);
  console.log(`  ${label}:`, JSON.stringify({ ...order, technicians: techs }));
}

async function printReads(range: { p_from: string; p_to: string }) {
  const [entries, workload] = await Promise.all([
    supabase.rpc("get_calendar_entries", range),
    supabase.rpc("get_technician_workload", range),
  ]);
  console.log("  get_calendar_entries:");
  for (const row of entries.data ?? []) console.log("   ", JSON.stringify(row));
  if (entries.error) console.log("    ERROR", entries.error.message);
  console.log("  get_technician_workload:");
  for (const row of workload.data ?? []) console.log("   ", JSON.stringify(row));
  if (workload.error) console.log("    ERROR", workload.error.message);
}

async function schedule(orderId: string, start: string, minutes: number, ids: string[]) {
  const { error } = await supabase.rpc("schedule_work_order", {
    p_order_id: orderId,
    p_scheduled_start: start,
    p_estimated_minutes: minutes,
    p_technician_ids: ids,
  });
  return error ? `ERROR ${error.message}` : "ok";
}

async function main() {
  const { data: auth, error: signInError } = await supabase.auth.signInWithPassword({ email: email!, password: password! });
  if (signInError || !auth.user) throw new Error(`Sign-in failed: ${signInError?.message}`);
  const { data: me } = await supabase.from("profiles").select("company_id, role").eq("id", auth.user.id).single();
  const companyId = me!.company_id!;
  console.log(`Signed in as a ${me!.role}.`);

  // Realtime: private channel, setAuth before subscribe (Tech.md 7.4, 15.2).
  let events = 0;
  await supabase.realtime.setAuth();
  const channel = supabase
    .channel(`company:${companyId}:orders`, { config: { private: true } })
    .on("broadcast", { event: "order_changed" }, () => {
      events += 1;
    });
  const joined = await new Promise<string>((resolve) => {
    channel.subscribe((status, err) => {
      if (status === "SUBSCRIBED") resolve(status);
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") resolve(`${status} ${err?.message ?? ""}`);
    });
  });
  console.log(`Realtime channel: ${joined}`);

  const { data: techs } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("company_id", companyId)
    .eq("role", "technician")
    .is("deactivated_at", null)
    .order("full_name")
    .limit(2);
  const [a, b] = techs!;
  console.log(`Technicians: A = ${a.full_name} (${a.id}), B = ${b.full_name} (${b.id})`);

  const { data: orderId, error: createError } = await supabase.rpc("create_work_order", {
    p_job_title: "Calendar check (task 008)",
    p_client_name: "Verification",
    p_client_address: "Trubarjeva 1, Ljubljana",
    p_contact_number: "+386 1 000 000",
    p_description: "Created by scripts/verify.ts and cancelled at the end.",
    p_priority: "low",
    p_category: "administration",
    p_scheduled_start: START,
    p_estimated_minutes: 60,
  });
  if (createError || !orderId) throw new Error(`create_work_order failed: ${createError?.message}`);
  console.log(`\nTest order ${orderId}`);
  await state(orderId, "created");

  console.log("\n1. Assign a new order to A (A passed twice, counts once)");
  console.log("  rpc:", await schedule(orderId, START, 60, [a.id, a.id]));
  await state(orderId, "after");

  console.log("\n2. Move the time 10:00 -> 12:00, A stays");
  console.log("  rpc:", await schedule(orderId, MOVED, 60, [a.id]));
  await state(orderId, "after");

  console.log("\n2b. Same slot and technicians again (no change)");
  console.log("  rpc:", await schedule(orderId, MOVED, 60, [a.id]));

  console.log("\n3. Replace A with B");
  console.log("  rpc:", await schedule(orderId, MOVED, 60, [b.id]));
  await state(orderId, "after");

  console.log("\n3b. Resize to 90 minutes, B stays");
  console.log("  rpc:", await schedule(orderId, MOVED, 90, [b.id]));
  await state(orderId, "after");

  console.log("\n7a. Read functions for Mon 30 Nov 2026, while B holds the test order");
  await printReads({ p_from: "2026-11-29T23:00:00.000Z", p_to: "2026-11-30T23:00:00.000Z" });

  console.log("\n4. Unassign the last technician (B)");
  console.log("  rpc:", await schedule(orderId, MOVED, 90, []));
  await state(orderId, "after");

  console.log("\n5. An in_progress order");
  const { data: running } = await supabase
    .from("work_orders")
    .select("id, order_code, scheduled_start, estimated_minutes")
    .eq("status", "in_progress")
    .limit(1)
    .single();
  console.log(`  ${running!.order_code}:`, await schedule(running!.id, running!.scheduled_start, running!.estimated_minutes!, [a.id]));

  console.log("\n6. 10 minutes");
  console.log("  rpc:", await schedule(orderId, MOVED, 10, [a.id]));

  console.log("\n7b. Read functions for today, Fri 27 Nov 2026 (Ljubljana day)");
  await printReads({ p_from: "2026-11-26T23:00:00.000Z", p_to: "2026-11-27T23:00:00.000Z" });

  console.log("\nCleanup: cancel the test order");
  const { error: cancelError } = await supabase.rpc("cancel_work_order", { p_order_id: orderId });
  console.log("  rpc:", cancelError ? `ERROR ${cancelError.message}` : "ok");
  await state(orderId, "after");

  await sleep(2500);
  console.log(`\nRealtime order_changed events received: ${events}`);
  await supabase.removeChannel(channel);
  await supabase.auth.signOut();
  console.log(`\nORDER_ID=${orderId}`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
