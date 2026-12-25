import "server-only";

/**
 * Delete an account for real (server side).
 *
 * The order is the design:
 *
 *   1. Close open Stripe checkouts and cancel any subscription. If the account
 *      went first, the person would keep being charged with no way to sign in
 *      and stop it. This runs again at the end, because a second tab can start
 *      a checkout in between; the webhook catches anything later than that.
 *   2. Remove uploaded reading files. Storage objects do not cascade when a
 *      user is deleted, so nothing else would ever remove them.
 *   3. Delete the auth user. Every user-owned table references `auth.users`
 *      with `on delete cascade`, which the migration rehearsal proves.
 *
 * Any failure stops the sequence and is reported. Every step can be repeated,
 * so trying again after a partial failure is safe. Nothing here reports success
 * for work it did not confirm.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { stopAllBilling } from "@/lib/billing/stop";
import { ORIGINALS_BUCKET } from "@/lib/reading/originals";

export type DeletionFailure = "billing" | "files" | "updates" | "account";
export type DeletionOutcome = { ok: true } | { ok: false; step: DeletionFailure };

const PAGE = 100;
/** A bound, so a listing that never empties cannot loop for ever. */
const MAX_ROUNDS = 1000;
/** Postgres and PostgREST codes for "there is no such table". */
const NO_TABLE = new Set(["42P01", "PGRST205"]);

/**
 * Remove this person from the website's updates list. It is keyed by email and
 * belongs to no account, so no cascade reaches it. Throws on failure.
 */
export async function removeFromUpdatesList(admin: SupabaseClient, userId: string): Promise<void> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data?.user) throw new Error("user_unreadable");
  const email = data.user.email?.trim().toLowerCase();
  if (!email) return;
  const removed = await admin.from("beta_signups").delete().eq("email", email);
  if (removed.error && !NO_TABLE.has(removed.error.code)) throw new Error("remove_failed");
}

/** Remove every object under `<uid>/`. Throws unless the folder ends up empty. */
export async function removeUserFiles(admin: SupabaseClient, userId: string): Promise<void> {
  const bucket = admin.storage.from(ORIGINALS_BUCKET);

  const list = async (prefix: string) => {
    const { data, error } = await bucket.list(prefix, { limit: PAGE });
    if (error || !data) throw new Error("list_failed");
    return data;
  };

  const empty = async (prefix: string, depth: number): Promise<void> => {
    if (depth > 4) throw new Error("too_deep");
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const entries = await list(prefix);
      if (entries.length === 0) return;
      // Storage reports a folder as an entry with no id.
      const files = entries.filter((e) => e.id).map((e) => `${prefix}/${e.name}`);
      for (const folder of entries.filter((e) => !e.id)) await empty(`${prefix}/${folder.name}`, depth + 1);
      if (files.length > 0) {
        const { error } = await bucket.remove(files);
        if (error) throw new Error("remove_failed");
      }
    }
    throw new Error("not_empty");
  };

  await empty(userId, 0);
}

export async function deleteAccount(input: {
  userId: string;
  admin: SupabaseClient;
  /** Null when this person has never had a Stripe customer. */
  customerId: string | null;
  stripe: Stripe | null;
}): Promise<DeletionOutcome> {
  if (input.customerId) {
    if (!input.stripe) return { ok: false, step: "billing" };
    try {
      await stopAllBilling(input.stripe, input.customerId);
    } catch {
      return { ok: false, step: "billing" };
    }
  }

  try {
    await removeUserFiles(input.admin, input.userId);
  } catch {
    return { ok: false, step: "files" };
  }

  try {
    await removeFromUpdatesList(input.admin, input.userId);
  } catch {
    return { ok: false, step: "updates" };
  }

  try {
    const { error } = await input.admin.auth.admin.deleteUser(input.userId);
    if (error) return { ok: false, step: "account" };
  } catch {
    return { ok: false, step: "account" };
  }

  // The account is gone, so these cannot change the answer. They catch what
  // another tab or device did while the steps above were running.
  try {
    if (input.customerId && input.stripe) await stopAllBilling(input.stripe, input.customerId);
    await removeUserFiles(input.admin, input.userId);
  } catch {
    console.error("privacy/delete-account: final sweep failed");
  }
  return { ok: true };
}
