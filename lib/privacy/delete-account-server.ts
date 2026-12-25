import "server-only";

/**
 * Delete an account for real (server side).
 *
 * The order is the design:
 *
 *   1. Cancel any Stripe subscription. If the account went first, the person
 *      would keep being charged with no way to sign in and stop it.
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
import { ORIGINALS_BUCKET } from "@/lib/reading/originals";

export type DeletionFailure = "billing" | "files" | "account";
export type DeletionOutcome = { ok: true } | { ok: false; step: DeletionFailure };

const PAGE = 100;
/** A bound, so a listing that never empties cannot loop for ever. */
const MAX_ROUNDS = 1000;
const ENDED = new Set(["canceled", "incomplete_expired"]);

/** Cancel everything still able to charge this customer. Throws on failure. */
export async function cancelAllSubscriptions(stripe: Stripe, customerId: string): Promise<void> {
  for await (const sub of stripe.subscriptions.list({ customer: customerId, status: "all", limit: PAGE })) {
    if (!ENDED.has(sub.status)) await stripe.subscriptions.cancel(sub.id);
  }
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
      await cancelAllSubscriptions(input.stripe, input.customerId);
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
    const { error } = await input.admin.auth.admin.deleteUser(input.userId);
    if (error) return { ok: false, step: "account" };
  } catch {
    return { ok: false, step: "account" };
  }
  return { ok: true };
}
