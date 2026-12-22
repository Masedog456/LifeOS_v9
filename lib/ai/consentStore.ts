/**
 * The browser's view of its own external-AI consent (LIFEOS-CONSENT).
 *
 * ONE fetch, shared, in the same `useSyncExternalStore` shape as
 * `lib/authStore.ts` and `lib/billing/subscriptionStore.ts`. The Privacy Center
 * is not the only surface that may eventually want to say "this was answered
 * without sending anything out", and a per-component fetch would ask the same
 * question twice.
 *
 * ## This is a VIEW. It is not the decision.
 *
 * Nothing here authorizes anything. The gate lives on the server
 * (`lib/ai/consent-server.ts`), which reads the row itself before every
 * external call. A person who edits this state in their own browser memory
 * changes what their own screen renders and nothing else — the next AI request
 * is still decided by the server's own read, and this state is gone on reload.
 * That separation is the whole point: a consent flag the browser owns is a
 * claim the browser makes about its own permissions.
 *
 * ## Why it goes through the API route rather than Supabase directly
 *
 * `billing_subscriptions` is read straight from the browser under RLS, and
 * `ai_consent` could be too — it carries the same `auth.uid() = user_id`
 * policy. But the surface also has to say whether an external provider is
 * configured AT ALL, and only the server knows that: the keys are server-side,
 * and must stay there. One round trip that answers both questions beats a
 * Supabase read plus a second call to ask about configuration.
 *
 * ## `readable: false` is not `off`
 *
 * A read that failed is carried as its own state, never flattened into "you
 * have not consented". Rendering an unknown as an unchecked box invites a
 * person to tick it believing they are changing something, and tells them their
 * writing is held back for a reason they chose when in fact we simply do not
 * know. `lib/ai/consent.ts` draws the same distinction server-side
 * (`unreadable` vs `never_asked`), and this is its client half.
 */

import { useSyncExternalStore } from "react";
import { authedJsonHeaders } from "@/lib/security/api-token";

export interface ConsentConfigured {
  ai: boolean;
  embeddings: boolean;
}

export interface ConsentViewState {
  /** True once a definite answer is known — including "no row yet". */
  resolved: boolean;
  /** False when the server could not read the record. NOT the same as "off". */
  readable: boolean;
  externalAi: boolean;
  externalEmbeddings: boolean;
  grantedAt: string | null;
  revokedAt: string | null;
  /** Has this person ever answered? Distinguishes a default from a choice. */
  everAsked: boolean;
  /** Which external providers this deployment actually has configured. */
  configured: ConsentConfigured;
  /** Set when a write failed. Calm wording only; never a provider message. */
  error: string | null;
  /** A write is in flight; controls disable so two clicks cannot race. */
  saving: boolean;
}

const INITIAL: ConsentViewState = {
  resolved: false,
  readable: false,
  externalAi: false,
  externalEmbeddings: false,
  grantedAt: null,
  revokedAt: null,
  everAsked: false,
  configured: { ai: false, embeddings: false },
  error: null,
  saving: false,
};

/**
 * Server render: unresolved, so no server-rendered HTML ever asserts a consent
 * position. The same reason the billing gate refuses to server-render a paywall.
 */
const SERVER_SNAPSHOT: ConsentViewState = INITIAL;

let state: ConsentViewState = INITIAL;
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function set(patch: Partial<ConsentViewState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getConsentState(): ConsentViewState {
  return state;
}

export function useConsent(): ConsentViewState {
  return useSyncExternalStore(subscribeConsent, getConsentState, () => SERVER_SNAPSHOT);
}

/**
 * Forget everything. Called on sign-out and account switch.
 *
 * This matters more here than for most projections. Leaving one person's
 * answer on screen while another person is signed in would misreport, to the
 * second person, a decision the first person made — and would do it on the one
 * surface whose entire job is to state accurately whether their writing leaves
 * the machine. The server would still refuse (it reads by the caller's own
 * token), so nothing could actually be sent; the harm would be a false
 * statement, which on this surface is harm enough.
 */
export function resetConsentState(): void {
  inFlight = null;
  state = INITIAL;
  listeners.forEach((l) => l());
}

interface ConsentPayload {
  readable?: boolean;
  externalAi?: boolean;
  externalEmbeddings?: boolean;
  grantedAt?: string | null;
  revokedAt?: string | null;
  everAsked?: boolean;
  configured?: ConsentConfigured;
}

/** Fold a route response into view state, failing closed on anything odd. */
function absorb(payload: ConsentPayload | null): Partial<ConsentViewState> {
  if (!payload || payload.readable !== true) {
    return {
      resolved: true,
      readable: false,
      externalAi: false,
      externalEmbeddings: false,
      everAsked: false,
      grantedAt: null,
      revokedAt: null,
      configured: payload?.configured ?? { ai: false, embeddings: false },
    };
  }
  return {
    resolved: true,
    readable: true,
    externalAi: payload.externalAi === true,
    externalEmbeddings: payload.externalEmbeddings === true,
    grantedAt: payload.grantedAt ?? null,
    revokedAt: payload.revokedAt ?? null,
    everAsked: payload.everAsked === true,
    configured: payload.configured ?? { ai: false, embeddings: false },
  };
}

/**
 * Read the signed-in person's consent record.
 *
 * Concurrent callers share one request. A signed-out caller resolves as
 * unreadable rather than hanging: the surface has its own copy for that case,
 * and the server refuses regardless of what this says.
 */
export function refreshConsent(): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const response = await fetch("/api/ai/consent", { headers: await authedJsonHeaders() });
      const payload = (await response.json().catch(() => null)) as ConsentPayload | null;
      set(response.ok ? { ...absorb(payload), error: null } : { ...absorb(null), error: null });
    } catch {
      set({ ...absorb(null), error: null });
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/**
 * Record a change of mind.
 *
 * Only the named processors are sent; the route reads the current row before
 * writing so an unnamed one is preserved rather than reset. What comes back is
 * the route's own re-read, not an echo of the request — so the control can
 * never show a position the database did not actually take.
 */
export async function setConsent(patch: {
  externalAi?: boolean;
  externalEmbeddings?: boolean;
}): Promise<void> {
  set({ saving: true, error: null });
  try {
    const response = await fetch("/api/ai/consent", {
      method: "POST",
      headers: await authedJsonHeaders(),
      body: JSON.stringify(patch),
    });
    const payload = (await response.json().catch(() => null)) as (ConsentPayload & { error?: string }) | null;
    if (!response.ok) {
      // Say it did not save, and re-read so the control shows what is actually
      // in force rather than the position the person just clicked.
      //
      // The error is re-applied AFTER the re-read on purpose: `refreshConsent`
      // clears it, which is right for an ordinary read and wrong here. Without
      // this the sequence was "write fails → re-read succeeds → message gone",
      // leaving a person who had just clicked a privacy control with a switch
      // that silently sprang back and no statement that anything went wrong.
      const message = payload?.error ?? "That didn’t save. Nothing has changed.";
      inFlight = null;
      await refreshConsent();
      set({ error: message });
      return;
    }
    set({ ...absorb(payload), error: null });
  } catch {
    set({ error: "That didn’t save. Nothing has changed." });
  } finally {
    set({ saving: false });
  }
}
