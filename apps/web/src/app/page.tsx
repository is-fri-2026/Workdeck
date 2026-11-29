import { redirect } from "next/navigation";
import { getSignedInRedirect } from "@/lib/auth";

/** `/` has no content. It sends each visitor to sign-in or to their home. */
export default async function Home() {
  redirect((await getSignedInRedirect()) ?? "/login");
}
