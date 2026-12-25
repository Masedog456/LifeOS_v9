import "server-only";

/**
 * Read a person's external-processing consent, server-side (LIFEOS-CONSENT).
 *
 * The I/O half of the gate. `lib/ai/consent.ts` decides; this file is the only
 * thing that fetches the evidence, and it exists separately so the decision
 * stays testable without a database.
 *
 * ## Why the read runs as the USER and not as the service
 *
 * The client is handed a Supabase access token it already holds, and this
 * module builds a client that presents that token. Every query therefore runs
 * inside that person's RLS context, which means the database — not this code —
 * is what makes it impossible to read somebody else's consent. A service-role
 * read with a `where user_id = ?` would work too, right up until a bug put the
 * wrong id in that clause; here the wrong id returns nothing.
 *
 * That property is the answer to "account switching must never inherit another
 * person's consent": a token belongs to one account, the row it can reach
 * belongs to the same account, and there is no cache in between.
 *
 * ## Failure is not permission
 *
 * Every failure path returns `undefined`, which `evaluateConsent` resolves to
 * `unreadable` and refuses on. A network error, a missing table, a revoked
 * token and a malformed row all land there. Nothing in this file can return a
 * value that authorizes a provider call it did not positively read.
 */

import { createClient } from "@supabase/supabase-js";
import {
  evaluateConsent,
  parseConsent,
  type ConsentRecord,
  type ConsentVerdict,
  type ExternalProcessor,
} from "@/lib/ai/consent";
import { bearerToken } from "@/lib/security/api-auth";

/**
 * The one call a route makes before contacting a provider.
 *
 * Both external routes go through this rather than each assembling the token,
 * the read and the predicate themselves. Two copies of a privacy gate is two
 * places for one of them to be forgotten, and the forgotten one would be the
 * one that leaks.
 *
 * The read is skipped entirely when no provider is configured or no account was
 * verified — there is nothing to authorize, and a build with no key must not
 * make a database round-trip per request to discover that.
 */
export async function externalProcessingAllowed(input: {
  request: Request;
  processor: ExternalProcessor;
  providerConfigured: boolean;
  /** The id `guardCostBearingRoute` verified, or undefined when it verified none. */
  userId: string | undefined;
}): Promise<ConsentVerdict> {
  if (!input.providerConfigured || !input.userId) {
    return evaluateConsent({
      processor: input.processor,
      providerConfigured: input.providerConfigured,
      userId: input.userId ?? null,
      record: null,
    });
  }

  const token = bearerToken(input.request.headers.get("authorization"));
  // The guard produced a userId, which it can only have done by verifying a
  // token from this header — so a missing one here is not an ordinary state.
  // It still fails closed rather than throwing.
  if (!token) {
    return evaluateConsent({
      processor: input.processor,
      providerConfigured: true,
      userId: null,
      record: null,
    });
  }

  const record = await loadConsent(token);
  return evaluateConsent({
    processor: input.processor,
    providerConfigured: true,
    userId: input.userId,
    record,
  });
}

/**
 * Fetch the caller's consent row.
 *
 * Returns the record, `null` when the person has no row at all, or `undefined`
 * when the read could not be completed — the three states `evaluateConsent`
 * distinguishes. The `undefined`/`null` split is the whole contract: one means
 * "they have not decided", the other means "we do not know", and collapsing
 * them would turn an outage into a confident answer about someone's privacy.
 */
export async function loadConsent(token: string): Promise<ConsentRecord | null | undefined> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return undefined;

  try {
    const client = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      // The token travels as the caller's own credential. This is what puts the
      // query inside their RLS context.
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data, error } = await client
      .from("ai_consent")
      .select("external_ai, external_embeddings, granted_at, revoked_at")
      .maybeSingle();

    // An error is never "no consent recorded" — it is "we could not look".
    if (error) return undefined;
    // `maybeSingle` gives null for no row, which is a real answer: never asked.
    if (data === null) return null;

    // A row that does not parse is an unreadable row, not a refusal.
    return parseConsent(data) ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Record a decision, as the caller, for one or both processors.
 *
 * Upsert rather than insert-or-update by hand: the primary key is the user id,
 * so the database collapses "first answer" and "changed their mind" into one
 * statement, and there is no window in which a second request creates a second
 * row.
 *
 * Only the processors named in `change` are written. The other column is left
 * out of the statement entirely, so the database keeps whatever it holds at
 * that moment. Writing a value read earlier would let a slow request from one
 * device restore a permission another device had just withdrawn.
 *
 * `granted_at` and `revoked_at` are stamped from what is being SET, so the
 * provenance matches the act being performed: turning on one processor never
 * records that the other was turned off.
 */
export async function saveConsent(
  token: string,
  userId: string,
  change: { externalAi?: boolean; externalEmbeddings?: boolean },
): Promise<{ ok: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { ok: false };

  const now = new Date().toISOString();
  const grantingAny = change.externalAi === true || change.externalEmbeddings === true;
  const revokingAny = change.externalAi === false || change.externalEmbeddings === false;

  try {
    const client = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    // `user_id` is sent explicitly AND checked by the policy's `with check`.
    // Sending it is not what makes this safe — the policy is — but omitting it
    // would rely on the column default, which is a different mechanism in a
    // different place, and one of them has to be the one we can point at.
    const { error } = await client.from("ai_consent").upsert(
      {
        user_id: userId,
        ...(change.externalAi === undefined ? {} : { external_ai: change.externalAi }),
        ...(change.externalEmbeddings === undefined ? {} : { external_embeddings: change.externalEmbeddings }),
        ...(grantingAny ? { granted_at: now } : {}),
        ...(revokingAny ? { revoked_at: now } : {}),
        updated_at: now,
      },
      { onConflict: "user_id" },
    );
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}
