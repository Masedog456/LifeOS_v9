/**
 * A loggable classification of a failure, carrying no content (LIFEOS-CONSENT).
 *
 * ## The problem this solves
 *
 * Two bad options kept getting chosen between. Logging `e.message` leaks: an
 * AI or embedding provider's parse error can embed a fragment of the response,
 * which is derived from what the person wrote, so the message is potentially
 * their journal in a server log. Logging nothing leaks nothing and says
 * nothing: with no error tracking configured, `console.error` is the only
 * signal production has, and "the AI call failed" cannot distinguish an expired
 * key from a rate limit from a bug in our own parser — three situations with
 * nothing in common to do about them.
 *
 * So this returns a CATEGORY from a bounded vocabulary. It can emit a status
 * code, an abort, a vendor error `type`/`code`, or an error's constructor name,
 * and it structurally cannot emit free text: every branch either returns a
 * fixed string or a value that is length-capped and stripped to a safe
 * character class. An operator gets "http_401" or "AbortError", which is enough
 * to act on; nobody gets a sentence the person wrote.
 *
 * Three byte-identical `errorCode` helpers already existed privately in
 * `lib/billing/sync.ts`, `app/api/billing/checkout/route.ts` and
 * `app/api/billing/portal/route.ts`. This is their one shared home: a privacy
 * primitive copied per call site is one edit away from diverging, and the copy
 * that diverges is the one that logs too much.
 */

/** Characters a classification may contain. Anything else is not a category. */
const SAFE = /[^a-zA-Z0-9_.-]/g;
const MAX = 40;

/** Reduce a vendor-supplied token to a safe, bounded identifier. */
function safeToken(value: string): string | null {
  const cleaned = value.replace(SAFE, "").slice(0, MAX);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Classify an unknown thrown value.
 *
 * Ordered most-specific first: an HTTP status is the most actionable thing a
 * provider failure can tell you, and an abort is the second. The constructor
 * name is the fallback because it is always bounded and never user-derived.
 */
export function errorClass(error: unknown): string {
  if (error === null || error === undefined) return "unknown";

  if (typeof error === "object") {
    const e = error as {
      status?: unknown;
      statusCode?: unknown;
      name?: unknown;
      type?: unknown;
      code?: unknown;
      constructor?: { name?: unknown };
    };

    // An HTTP status, from whichever field the client used for it.
    const status = typeof e.status === "number" ? e.status
      : typeof e.statusCode === "number" ? e.statusCode
        : null;
    if (status !== null && Number.isInteger(status) && status >= 100 && status <= 599) {
      return `http_${status}`;
    }

    // `AbortError` is how a timeout arrives, and distinguishing "we gave up" from
    // "they refused" is most of what an operator needs at 2am.
    if (e.name === "AbortError" || e.name === "TimeoutError") return String(e.name);

    // Vendor taxonomies (Stripe's `type`/`code`, many SDKs' `code`). These are
    // vendor-defined identifiers, not messages — but they are still outside
    // data, so they are stripped and capped rather than trusted.
    if (typeof e.type === "string") { const t = safeToken(e.type); if (t) return t; }
    if (typeof e.code === "string") { const c = safeToken(e.code); if (c) return c; }

    // `name` before `constructor.name`: a subclass may set one and not the other.
    if (typeof e.name === "string") { const n = safeToken(e.name); if (n) return n; }
    const ctor = e.constructor?.name;
    if (typeof ctor === "string") { const c = safeToken(ctor); if (c) return c; }

    return "object";
  }

  // A thrown primitive. Its VALUE is not reported — a thrown string is exactly
  // the case where the value is most likely to be an interpolated message.
  return typeof error;
}
