/**
 * May this person's text be sent to an external provider? (LIFEOS-CONSENT)
 *
 * The pure half of the consent gate: the states, the predicate, and the copy.
 * No I/O, no Supabase, no `fetch` — so the policy can be asserted without a
 * network or a database, and so there is exactly ONE place where "is this
 * allowed" is decided.
 *
 * ## Why this is a gate and not a preference
 *
 * The deterministic path is not a degraded mode in LifeOS; it is the product.
 * Every AI task already has a deterministic counterpart that runs with no
 * provider configured, and the routes already fall back to it. That is what
 * makes failing closed cheap: refusing external processing costs the person a
 * better answer, never their data or their ability to work.
 *
 * So the rule is the strict one. Consent must be POSITIVELY established, from
 * the server's own read of the database, for the specific processor about to be
 * called. Everything else — no row, an unreadable row, a read that failed, a
 * revoked flag, a caller with no verified identity — resolves to "no", and the
 * caller serves the deterministic result instead.
 *
 * ## What this module deliberately does not do
 *
 * It does not read the database (see `consent-server.ts`), and it never accepts
 * a verdict supplied by the browser. A client-sent "I consented" is not an
 * input to any function here, because a claim a caller makes about its own
 * permissions is not evidence.
 */

/**
 * The external processors LifeOS can be authorized to use.
 *
 * Named by what they DO to the person's text, not by vendor: the question a
 * person is answering is "does my writing leave this machine", and that stays
 * the same question when a provider is swapped.
 */
export type ExternalProcessor = "ai" | "embeddings";

export const EXTERNAL_PROCESSORS: readonly ExternalProcessor[] = ["ai", "embeddings"] as const;

/**
 * A consent record as stored, or the fact that there isn't one.
 *
 * `null` is a first-class value here rather than an error: "this person has
 * never been asked" is an ordinary state, and it means no.
 */
export interface ConsentRecord {
  externalAi: boolean;
  externalEmbeddings: boolean;
  grantedAt: string | null;
  revokedAt: string | null;
}

/**
 * Why a decision came out the way it did.
 *
 * Carried so the route can log a reason that is a CATEGORY and never content,
 * and so diagnostics can say which of several different "no"s happened. These
 * are the only values the gate ever produces.
 */
export type ConsentReason =
  /** Positively authorized for this processor. */
  | "granted"
  /** Nothing external is configured, so nothing can leave. Not a permission. */
  | "no_external_provider"
  /** No verified account, so there is nobody whose consent this could be. */
  | "no_identity"
  /** The person has never answered. */
  | "never_asked"
  /** The person answered, for this processor, no. */
  | "withheld"
  /** The person had said yes and has since withdrawn it. */
  | "revoked"
  /** The record could not be read or did not parse. Fails closed. */
  | "unreadable";

export interface ConsentVerdict {
  /** The single value the route branches on. */
  allow: boolean;
  reason: ConsentReason;
}

/** Narrow a raw row to the record shape, or null if it is not one. */
export function parseConsent(raw: unknown): ConsentRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  // Both booleans must be present AND boolean. A half-read row is not a row:
  // treating a missing flag as false would silently convert a parse failure
  // into a confident "they said no", and the two must stay distinguishable —
  // one is a bug to fix, the other is the person's answer.
  if (typeof o.external_ai !== "boolean" || typeof o.external_embeddings !== "boolean") return null;
  const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);
  return {
    externalAi: o.external_ai,
    externalEmbeddings: o.external_embeddings,
    grantedAt: str(o.granted_at),
    revokedAt: str(o.revoked_at),
  };
}

/**
 * The decision.
 *
 * `providerConfigured` comes first because it is the cheapest and the most
 * absolute: with no key there is no external call to authorize, and asking a
 * person to consent to something that cannot happen would be theatre. It is
 * reported as its own reason so it is never mistaken for a grant — a later
 * reader must not be able to conclude from `allow: false` alone that the person
 * refused.
 */
export function evaluateConsent(input: {
  processor: ExternalProcessor;
  /** Is an external provider actually configured for this processor? */
  providerConfigured: boolean;
  /** The server-verified account id, or null when there is no verified caller. */
  userId: string | null;
  /** The row as read by the server; `null` when absent, `undefined` when the read FAILED. */
  record: ConsentRecord | null | undefined;
}): ConsentVerdict {
  if (!input.providerConfigured) return { allow: false, reason: "no_external_provider" };
  if (!input.userId) return { allow: false, reason: "no_identity" };

  // The read failed, or the row did not parse. We do not know, so we do not
  // send. Distinct from `never_asked` on purpose: this one is an incident.
  if (input.record === undefined) return { allow: false, reason: "unreadable" };
  if (input.record === null) return { allow: false, reason: "never_asked" };

  const granted = input.processor === "ai"
    ? input.record.externalAi
    : input.record.externalEmbeddings;

  if (granted) return { allow: true, reason: "granted" };
  // `revoked` and `withheld` both refuse; they differ only in what the product
  // should SAY, and the distinction is drawn from provenance rather than from a
  // third boolean that could disagree with the first two.
  return { allow: false, reason: input.record.revokedAt ? "revoked" : "withheld" };
}

/**
 * What to tell a person, in consequences rather than mechanism.
 *
 * Returns null when there is nothing to say: a granted verdict needs no notice,
 * and neither does a build with no provider configured — in that case nothing
 * external exists, so announcing a restriction would describe a choice the
 * person never faced.
 *
 * No vendor names, no "API", no model identifiers.
 *
 * These sentences deliberately claim only that NOTHING WAS SENT TO AN OUTSIDE
 * SERVICE — never that the work happened on the person's device. A refused
 * request is still answered by deterministic code inside the route handler, so
 * the text did reach Conqify's own server; "worked out on your device" would be
 * a comforting sentence that is false in exactly the moment a person is relying
 * on it. Where the answer ran is a separate question, reported separately by
 * `ProcessingLocus`, and the two must not be conflated to make the copy warmer.
 */
export function consentMessage(verdict: ConsentVerdict): string | null {
  switch (verdict.reason) {
    case "granted":
    case "no_external_provider":
      return null;
    case "never_asked":
      return "Conqify answered this itself. You haven’t turned on help from an outside AI service, so none of your writing was sent to one.";
    case "withheld":
      return "Conqify answered this itself, because you’ve chosen not to send your writing to an outside AI service.";
    case "revoked":
      return "Conqify answered this itself. You turned off help from an outside AI service, so none of your writing was sent to one.";
    case "no_identity":
      return "Conqify answered this itself. Sending anything to an outside AI service needs you signed in, so none of your writing was sent to one.";
    case "unreadable":
      return "Conqify answered this itself. We couldn’t check your privacy choice just now, so none of your writing was sent to an outside service.";
  }
}

/**
 * Where a given answer was actually computed.
 *
 * The interface has to be able to say which of three different things happened,
 * and these are those three. `app-server` is NOT a euphemism for external: it
 * means LifeOS's own server ran deterministic code, with the text reaching no
 * third party.
 */
export type ProcessingLocus = "on-device" | "app-server" | "external-provider";

/**
 * Describe a locus in one plain clause.
 *
 * Kept beside the type so the three cannot drift apart in the UI, and so a
 * surface cannot label an external call as local by writing its own copy.
 */
export function locusLabel(locus: ProcessingLocus): string {
  switch (locus) {
    case "on-device":
      return "Worked out on your device";
    case "app-server":
      return "Worked out on Conqify’s server — your writing was not sent to any outside service";
    case "external-provider":
      return "Sent to an outside AI service you authorized";
  }
}
