import { revalidatePath } from "next/cache";

/**
 * Every manager page that shows orders. Called by the order and calendar
 * actions after a write. It lives outside the "use server" files, which may
 * only export actions.
 */
export function revalidateOrders() {
  revalidatePath("/dashboard");
  revalidatePath("/orders");
  revalidatePath("/calendar");
  revalidatePath("/team/[id]", "page");
  revalidatePath("/team/[id]/orders", "page");
}
