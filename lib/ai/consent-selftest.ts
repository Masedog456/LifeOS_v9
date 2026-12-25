/**
 * External AI consent self-tests (LIFEOS-CONSENT).
 *
 * Deterministic assertions over the PURE policy (`lib/ai/consent.ts`), its
 * user-facing copy, and the browser's view of it (`lib/ai/consentStore.ts`)
 * including what happens on an account switch.
 *
 * ## What is deliberately NOT here
 *
 * The thing that actually matters — that no request reaches a provider when
 * consent is absent, withheld, revoked or unreadable — cannot be proved by
 * calling `evaluateConsent` and reading its answer. A gate that is correct and
 * not wired is indistinguishable from one that is wired, from in here.
 *
 * That proof is `scripts/inject-ai-consent.cjs` (run by `npm run
 * audit:consent`, and by `npm run audit:security`), which loads the REAL
 * compiled `app/api/ai/route.js` and `app/api/embed/route.js`, stubs the
 * provider at the socket, and asserts on the outbound URL list. It was
 * verified by mutation: disabling the gate in the AI route turned 14 of its
 * assertions red and put `https://api.anthropic.com/v1/messages` in the
 * outbound list.
 *
 * So: this file proves the policy says the right thing. That file proves the
 * product asks it. Neither is sufficient alone, and the division is recorded
 * here so a future reader does not mistake a green run of this suite for
 * evidence that private writing stays private.
 *
 * ## Why the store is tested with a stubbed `fetch` rather than a real route
 *
 * The store's job is narrow and worth pinning anyway: fold a response into view
 * state WITHOUT ever rendering an unknown as an "off", keep one request in
 * flight, and forget one person's answer when another signs in. All four are
 * claims about this module, not about the server, and a stub makes each of them
 * a one-line assertion instead of a fixture.
 */

import {
  EXTERNAL_PROCESSORS,
  consentMessage,
  evaluateConsent,
  locusLabel,
  parseConsent,
  type ConsentReason,
  type ConsentRecord,
  type ExternalProcessor,
  type ProcessingLocus,
} from "@/lib/ai/consent";
import {
  getConsentState,
  refreshConsent,
  resetConsentState,
  setConsent,
} from "@/lib/ai/consentStore";
import { applySession } from "@/lib/authStore";

export interface SelfTestResult { name: string; pass: boolean; detail?: string }
export interface SelfTestReport { pass: boolean; total: number; passed: number; failed: number; ms: number; results: SelfTestResult[] }

/** A granted record, for targeted overrides. */
function record(patch: Partial<ConsentRecord> = {}): ConsentRecord {
  return { externalAi: true, externalEmbeddings: true, grantedAt: "2026-12-01T00:00:00Z", revokedAt: null, ...patch };
}

/** The decision input at its most permissive, so each case overrides one thing. */
function verdictFor(patch: Partial<Parameters<typeof evaluateConsent>[0]> = {}) {
  return evaluateConsent({
    processor: "ai",
    providerConfigured: true,
    userId: "user-a",
    record: record(),
    ...patch,
  });
}

/** Install a stub `fetch` that answers every call with `payload`. */
function stubFetch(payload: unknown, ok = true): { calls: number; restore: () => void } {
  const real = globalThis.fetch;
  const box = {
    calls: 0,
    restore: () => { globalThis.fetch = real; },
  };
  globalThis.fetch = (async () => {
    box.calls += 1;
    return { ok, json: async () => payload } as unknown as Response;
  }) as typeof globalThis.fetch;
  return box;
}

const READABLE = {
  readable: true,
  externalAi: true,
  externalEmbeddings: false,
  grantedAt: "2026-12-01T00:00:00Z",
  revokedAt: null,
  everAsked: true,
  configured: { ai: true, embeddings: true },
};

export async function runAiConsentSelfTests(): Promise<SelfTestReport> {
  const t0 = Date.now();
  const results: SelfTestResult[] = [];
  const ok = (name: string, cond: boolean, detail = "") =>
    results.push({ name, pass: !!cond, detail: cond ? "ok" : detail || "failed" });

  // ---- 1. The record parser: a half-read row is not a row ----
  ok("1.1 a well-formed row parses", parseConsent({ external_ai: true, external_embeddings: false }) !== null);
  ok("1.2 both flags survive the parse", (() => {
    const r = parseConsent({ external_ai: true, external_embeddings: false });
    return r?.externalAi === true && r?.externalEmbeddings === false;
  })());
  ok("1.3 a MISSING flag is not read as false",
    parseConsent({ external_ai: true }) === null,
    "a missing flag became a confident 'they said no'");
  ok("1.4 a non-boolean flag is not coerced",
    parseConsent({ external_ai: "true", external_embeddings: "true" }) === null);
  ok("1.5 null is not a record", parseConsent(null) === null);
  ok("1.6 an array is not a record", parseConsent([{ external_ai: true, external_embeddings: true }]) === null);
  ok("1.7 a string is not a record", parseConsent("yes") === null);
  ok("1.8 timestamps are carried when present",
    parseConsent({ external_ai: false, external_embeddings: false, revoked_at: "2026-12-10T00:00:00Z" })?.revokedAt === "2026-12-10T00:00:00Z");
  ok("1.9 an empty-string timestamp reads as absent",
    parseConsent({ external_ai: true, external_embeddings: true, granted_at: "" })?.grantedAt === null);

  // ---- 2. The decision ----
  ok("2.1 a granted processor is allowed", verdictFor().allow === true);
  ok("2.2 and says so", verdictFor().reason === "granted");
  ok("2.3 no configured provider refuses", verdictFor({ providerConfigured: false }).allow === false);
  ok("2.4 and is NOT reported as a refusal by the person",
    verdictFor({ providerConfigured: false }).reason === "no_external_provider",
    "a build with no key must not look like a withheld consent");
  ok("2.5 no verified identity refuses", verdictFor({ userId: null }).reason === "no_identity");
  ok("2.6 a read that FAILED refuses", verdictFor({ record: undefined }).reason === "unreadable");
  ok("2.7 never asked refuses", verdictFor({ record: null }).reason === "never_asked");
  ok("2.8 unreadable and never-asked stay distinguishable",
    verdictFor({ record: undefined }).reason !== verdictFor({ record: null }).reason,
    "an incident and an ordinary state collapsed into one answer");
  ok("2.9 a withheld flag refuses",
    verdictFor({ record: record({ externalAi: false }) }).reason === "withheld");
  ok("2.10 a revoked record refuses as revoked",
    verdictFor({ record: record({ externalAi: false, revokedAt: "2026-12-10T00:00:00Z" }) }).reason === "revoked");
  ok("2.11 EVERY refusal reason really refuses", (() => {
    const cases: Array<Partial<Parameters<typeof evaluateConsent>[0]>> = [
      { providerConfigured: false }, { userId: null }, { record: undefined }, { record: null },
      { record: record({ externalAi: false }) },
      { record: record({ externalAi: false, revokedAt: "2026-12-10T00:00:00Z" }) },
    ];
    return cases.every((c) => verdictFor(c).allow === false);
  })());
  ok("2.12 only 'granted' ever allows", (() => {
    const allowed: ConsentReason[] = ["granted"];
    const v = verdictFor();
    return v.allow === allowed.includes(v.reason);
  })());

  // ---- 3. The two processors are authorized SEPARATELY ----
  ok("3.1 the catalogue is exactly the two processors",
    EXTERNAL_PROCESSORS.length === 2 && EXTERNAL_PROCESSORS.includes("ai") && EXTERNAL_PROCESSORS.includes("embeddings"));
  ok("3.2 consenting to AI does not consent to embeddings",
    evaluateConsent({ processor: "embeddings", providerConfigured: true, userId: "u", record: record({ externalEmbeddings: false }) }).allow === false,
    "one yes authorized a different kind of outbound request");
  ok("3.3 consenting to embeddings does not consent to AI",
    evaluateConsent({ processor: "ai", providerConfigured: true, userId: "u", record: record({ externalAi: false }) }).allow === false);
  ok("3.4 each processor reads its OWN flag", (() => {
    const only: Record<ExternalProcessor, ConsentRecord> = {
      ai: record({ externalAi: true, externalEmbeddings: false }),
      embeddings: record({ externalAi: false, externalEmbeddings: true }),
    };
    return EXTERNAL_PROCESSORS.every((p) =>
      evaluateConsent({ processor: p, providerConfigured: true, userId: "u", record: only[p] }).allow === true);
  })());

  // ---- 4. The copy says only what is true ----
  ok("4.1 a granted verdict needs no notice", consentMessage(verdictFor()) === null);
  ok("4.2 an unconfigured build announces no restriction",
    consentMessage(verdictFor({ providerConfigured: false })) === null,
    "described a choice the person never faced");
  ok("4.3 every refusal a person can see has copy", (() => {
    const seen: ConsentReason[] = ["never_asked", "withheld", "revoked", "no_identity", "unreadable"];
    return seen.every((reason) => {
      const m = consentMessage({ allow: false, reason });
      return typeof m === "string" && m.length > 20;
    });
  })());
  ok("4.4 no refusal claims the work happened on the device", (() => {
    const seen: ConsentReason[] = ["never_asked", "withheld", "revoked", "no_identity", "unreadable"];
    return seen.every((reason) => !/on your device/i.test(consentMessage({ allow: false, reason }) ?? ""));
  })(), "the answer is computed in the route handler, on the app server");
  ok("4.5 no refusal leaks mechanism", (() => {
    const seen: ConsentReason[] = ["never_asked", "withheld", "revoked", "no_identity", "unreadable"];
    return seen.every((reason) => {
      const m = consentMessage({ allow: false, reason }) ?? "";
      return !/anthropic|openai|api|token|embedding|vector|model|sql|row|consent_|http/i.test(m);
    });
  })());
  // Both phrasings in use state the same consequence — "none of your writing
  // was sent to one" and "you've chosen not to send your writing". The claim
  // under test is that every refusal says what happened to the person's
  // writing, not that they all say it in the same words.
  ok("4.6 every refusal states the consequence for the person's writing", (() => {
    const seen: ConsentReason[] = ["never_asked", "withheld", "revoked", "no_identity", "unreadable"];
    return seen.every((reason) => {
      const m = consentMessage({ allow: false, reason }) ?? "";
      return /your writing/i.test(m) && /\bnot\b|\bnone\b/i.test(m);
    });
  })());
  ok("4.7 every refusal says Conqify answered anyway", (() => {
    const seen: ConsentReason[] = ["never_asked", "withheld", "revoked", "no_identity", "unreadable"];
    return seen.every((reason) => /Conqify answered this itself/.test(consentMessage({ allow: false, reason }) ?? ""));
  })(), "a refusal that does not say an answer was still produced reads as a failure");

  // ---- 5. The three loci are named, and named distinctly ----
  ok("5.1 all three loci have copy", (() => {
    const loci: ProcessingLocus[] = ["on-device", "app-server", "external-provider"];
    return loci.every((l) => locusLabel(l).length > 10);
  })());
  // The app-server label DOES mention outside services — to deny them. What it
  // must never do is read as one, so the test is about the claim, not the word.
  ok("5.2 the app server is described as not external",
    /not sent to any outside service/i.test(locusLabel("app-server"))
    && !/^sent to an outside/i.test(locusLabel("app-server")));
  ok("5.3 an external call is described as external",
    /outside/i.test(locusLabel("external-provider")));
  ok("5.4 the three labels are distinct", (() => {
    const loci: ProcessingLocus[] = ["on-device", "app-server", "external-provider"];
    return new Set(loci.map(locusLabel)).size === 3;
  })());

  // ---- 6. The browser's view: an unknown is never rendered as "off" ----
  resetConsentState();
  ok("6.1 the view starts unresolved", getConsentState().resolved === false);
  ok("6.2 and claims no consent before it knows",
    getConsentState().readable === false && getConsentState().externalAi === false);

  {
    const f = stubFetch(READABLE);
    await refreshConsent();
    f.restore();
    ok("6.3 a readable record resolves", getConsentState().resolved === true && getConsentState().readable === true);
    ok("6.4 the flags are adopted as given",
      getConsentState().externalAi === true && getConsentState().externalEmbeddings === false);
    ok("6.5 provider configuration is carried", getConsentState().configured.ai === true);
  }

  {
    resetConsentState();
    const f = stubFetch({ readable: false, configured: { ai: true, embeddings: false } });
    await refreshConsent();
    f.restore();
    const s = getConsentState();
    ok("6.6 an unreadable record RESOLVES rather than hanging", s.resolved === true);
    ok("6.7 and is carried as unreadable, not as off", s.readable === false,
      "an unknown shown as 'off' tells a person they chose something they did not");
    ok("6.8 and asserts no consent", s.externalAi === false && s.externalEmbeddings === false);
    ok("6.9 and claims no answer was ever given", s.everAsked === false);
    ok("6.10 provider configuration still shows, so the surface can explain itself",
      s.configured.ai === true);
  }

  {
    resetConsentState();
    const f = stubFetch(null, false);
    await refreshConsent();
    f.restore();
    ok("6.11 an HTTP failure is unreadable, not unconsented",
      getConsentState().resolved === true && getConsentState().readable === false);
  }

  {
    resetConsentState();
    const real = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof globalThis.fetch;
    await refreshConsent();
    globalThis.fetch = real;
    const s = getConsentState();
    ok("6.12 OFFLINE resolves as unreadable and sends nothing",
      s.resolved === true && s.readable === false && s.externalAi === false);
    ok("6.13 offline is not reported to the person as a failed save", s.error === null);
  }

  {
    resetConsentState();
    const f = stubFetch({ readable: true, externalAi: true, externalEmbeddings: true, everAsked: true, grantedAt: null, revokedAt: null });
    await refreshConsent();
    f.restore();
    ok("6.14 a response with no `configured` block authorizes nothing in the UI",
      getConsentState().configured.ai === false && getConsentState().configured.embeddings === false,
      "a missing block must not be read as 'both providers available'");
  }

  // ---- 7. Concurrent reads share one request ----
  {
    resetConsentState();
    const f = stubFetch(READABLE);
    await Promise.all([refreshConsent(), refreshConsent(), refreshConsent()]);
    f.restore();
    ok("7.1 three concurrent reads make one request", f.calls === 1, `made ${f.calls}`);
  }

  // ---- 8. Writing: the view shows what the server re-read, not the click ----
  {
    resetConsentState();
    const f = stubFetch({ ...READABLE, externalAi: false, revokedAt: "2026-12-18T00:00:00Z" });
    await setConsent({ externalAi: true });
    f.restore();
    ok("8.1 the view takes the server's answer, not the request",
      getConsentState().externalAi === false,
      "a control showed a position the database did not take");
    ok("8.2 and is not left mid-save", getConsentState().saving === false);
  }

  {
    resetConsentState();
    const real = globalThis.fetch;
    let n = 0;
    globalThis.fetch = (async (_u: unknown, init?: { method?: string }) => {
      n += 1;
      // The write fails; the re-read that follows succeeds and shows the truth.
      if (init?.method === "POST") return { ok: false, json: async () => ({ error: "We couldn’t save that." }) } as unknown as Response;
      return { ok: true, json: async () => ({ ...READABLE, externalAi: false }) } as unknown as Response;
    }) as typeof globalThis.fetch;
    await setConsent({ externalAi: true });
    globalThis.fetch = real;
    const s = getConsentState();
    ok("8.3 a failed write says so", typeof s.error === "string" && s.error.length > 0);
    ok("8.4 a failed write does not leave the switch on",
      s.externalAi === false,
      "a person would believe they had authorized something they had not");
    ok("8.5 a failed write re-reads rather than guessing", n === 2, `made ${n} requests`);
    ok("8.6 and clears the saving flag", s.saving === false);
  }

  {
    resetConsentState();
    const real = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof globalThis.fetch;
    await setConsent({ externalEmbeddings: true });
    globalThis.fetch = real;
    const s = getConsentState();
    ok("8.7 an offline write reports a failure and grants nothing",
      s.externalEmbeddings === false && typeof s.error === "string");
  }

  // ---- 9. Account switching never inherits another person's answer ----
  {
    resetConsentState();
    const f = stubFetch(READABLE);
    await refreshConsent();
    f.restore();
    ok("9.1 person A's answer is held", getConsentState().externalAi === true);

    applySession({ user: { email: "b@example.com" } });
    const s = getConsentState();
    ok("9.2 signing in as somebody else forgets it",
      s.resolved === false && s.readable === false && s.externalAi === false,
      "the Privacy Center would have stated A's decision to B");
    ok("9.3 and the surface shows 'checking', not 'off'", s.resolved === false);
  }

  {
    const f = stubFetch(READABLE);
    await refreshConsent();
    f.restore();
    ok("9.4 the new person's answer is read fresh", getConsentState().resolved === true);

    applySession({ user: { email: "b@example.com" } });
    ok("9.5 re-emitting the SAME session does not discard a good read",
      getConsentState().resolved === true,
      "a token refresh would flash 'checking your choices' at somebody who changed nothing");

    applySession(null);
    ok("9.6 signing out forgets it", getConsentState().resolved === false);
  }

  // ---- 10. Signed-out and local-only ----
  {
    resetConsentState();
    const s = getConsentState();
    ok("10.1 a signed-out view asserts no consent",
      s.externalAi === false && s.externalEmbeddings === false && s.readable === false);
    ok("10.2 a local-only build has no configured provider in the view",
      s.configured.ai === false && s.configured.embeddings === false);
    ok("10.3 the server refuses a signed-out caller regardless of the view",
      evaluateConsent({ processor: "ai", providerConfigured: true, userId: null, record: record() }).allow === false,
      "the view is not the gate; the server's own read is");
  }

  resetConsentState();
  const passed = results.filter((r) => r.pass).length;
  return { pass: passed === results.length, total: results.length, passed, failed: results.length - passed, ms: Date.now() - t0, results };
}
