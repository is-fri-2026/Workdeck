/**
 * delete-company: the administrator permanently deletes a company after typing
 * its name (ADM-5, AC-18, docs/DB.md section 9). The order matters:
 * 1. company_prepare_deletion checks the actor and the name, and returns the
 *    company's user IDs, so a typo never removes a file.
 * 2. Both buckets' {company_id}/ files are removed through Storage, because SQL
 *    must not delete them. A failure here changes no row, so a retry is safe.
 * 3. company_delete logs the deletion and deletes the company. The database
 *    cascades to profiles, orders, and their rows.
 * 4. The Auth users go last. Removing one first would cascade to its profile
 *    while orders still reference it, and that transaction would fail.
 * An Auth user that cannot be removed has no profile, so it reaches no data,
 * and the response names it in leftover_user_ids.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { withSupabase } from "npm:@supabase/server@1";
import { cleanupDetails, deleteUsers } from "../_shared/accounts.ts";
import { databaseErrorCode, errorResponse, handle, json, readJson } from "../_shared/http.ts";
import { deleteCompanyBody } from "../_shared/schemas.ts";

const BUCKETS = ["order-photos", "order-signatures"];

// Storage lists and removes at most 1,000 objects per call.
const PAGE_SIZE = 1000;

type Entry = { name: string; folder: boolean };

/** Every entry directly under a prefix, page by page. Folders have no id. */
async function listAll(admin: SupabaseClient, bucket: string, prefix: string): Promise<Entry[]> {
  const entries: Entry[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: PAGE_SIZE, offset });
    if (error) throw new Error(`Could not list ${bucket}/${prefix}: ${error.message}`);
    for (const item of data) entries.push({ name: item.name, folder: item.id === null });
    if (data.length < PAGE_SIZE) return entries;
  }
}

/** Removes the files under {company_id}/ and {company_id}/{order_id}/ in one bucket. */
async function removeCompanyFiles(
  admin: SupabaseClient,
  bucket: string,
  companyId: string,
): Promise<void> {
  const paths: string[] = [];
  for (const entry of await listAll(admin, bucket, companyId)) {
    const path = `${companyId}/${entry.name}`;
    if (!entry.folder) {
      paths.push(path);
      continue;
    }
    for (const file of await listAll(admin, bucket, path)) {
      if (!file.folder) paths.push(`${path}/${file.name}`);
    }
  }

  for (let start = 0; start < paths.length; start += PAGE_SIZE) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(start, start + PAGE_SIZE));
    if (error) throw new Error(`Could not remove files from ${bucket}: ${error.message}`);
  }
}

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("delete-company", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = deleteCompanyBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");
      const { company_id: companyId, confirm_name: confirmName } = parsed.data;

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      // 1. Rights, the company, and the typed name, before anything is removed.
      const { data: userIds, error: prepareError } = await admin.rpc("company_prepare_deletion", {
        p_actor_id: actorId,
        p_company_id: companyId,
        p_confirm_name: confirmName,
      });
      if (prepareError) return errorResponse(databaseErrorCode(prepareError));
      if (!Array.isArray(userIds)) {
        console.error("company_prepare_deletion returned no user list.");
        return errorResponse("unexpected");
      }

      // 2. Photos and signatures, while the company still exists.
      try {
        for (const bucket of BUCKETS) await removeCompanyFiles(admin, bucket, companyId);
      } catch (error) {
        console.error("Storage cleanup failed:", error instanceof Error ? error.message : error);
        return errorResponse("unexpected");
      }

      // 3. The log entry and the company, in one transaction.
      const { error: deleteError } = await admin.rpc("company_delete", {
        p_actor_id: actorId,
        p_company_id: companyId,
        p_confirm_name: confirmName,
      });
      if (deleteError) return errorResponse(databaseErrorCode(deleteError));

      // 4. The Auth users, now that no row references their profiles.
      const leftover = await deleteUsers(admin, userIds as string[]);
      if (leftover.length > 0) {
        console.error(`Company ${companyId} was deleted, but ${leftover.length} Auth users remain.`);
      }

      return json({ company_id: companyId, ...cleanupDetails(leftover) });
    }),
  ),
};
