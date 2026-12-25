#!/usr/bin/env node
/**
 * External-AI consent gate, MEASURED at the provider boundary (LIFEOS-CONSENT).
 *
 * Drives the REAL compiled handlers — scripts/out/app/api/ai/route.js,
 * .../embed/route.js and .../ai/consent/route.js — with `next/server` and
 * `@supabase/supabase-js` stubbed, and with `globalThis.fetch` plus
 * node:http/node:https request wrapped so every outbound attempt is COUNTED.
 *
 * The assertion that matters is not "the response says it used a mock". A route
 * could call Anthropic, throw away the answer, and still say that. It is
 * "`fetch` was never invoked with a provider URL" — the request did not happen.
 * Every refusal case below asserts an outbound count of zero.
 *
 * Why not a UI test: a toggle proves a toggle renders. The question is whether
 * the server refuses, so the server is what is driven, with the browser absent.
 *
 * Prints `=== P / T consent assertions ===`; exit 1 on any failure.
 */

const path = require("path");
const Module = require("module");
const http = require("http");
const https = require("https");

const ROOT = path.join(__dirname, "out");
const REPO = path.join(__dirname, "..");

// --------------------------------------------------------------- stubs ----

class StubResponse {
  constructor(body, init = {}) {
    this.body = body;
    this.status = init.status ?? 200;
    this.headers = new Map(Object.entries(init.headers ?? {}));
  }
  async json() { return this.body; }
}
const nextServerStub = { NextResponse: { json: (body, init) => new StubResponse(body, init) } };

/* ---- the fake Supabase ------------------------------------------------- *
 * `sessions` maps a token to a user id, exactly as `auth.getUser` would.
 * `rows` maps a user id to that user's ai_consent row — and the stub reads it
 * BY TOKEN, never by a caller-supplied id, which is what the real RLS context
 * does. That is what makes the account-switching assertions meaningful: there
 * is no parameter a test could pass to reach another user's row.
 */
const sessions = new Map();
const rows = new Map();
let readFails = false;     // simulate an unreadable row / failed read
let writeFails = false;
let holdWrite = null;        // a promise: keeps one write waiting, to interleave two devices

function createClientStub(_url, _anon, opts) {
  const auth = opts?.global?.headers?.Authorization ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const uid = token ? sessions.get(token) ?? null : null;
  return {
    auth: {
      async getUser(t) {
        const id = sessions.get(t);
        return id ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: "invalid" } };
      },
    },
    from(table) {
      if (table !== "ai_consent") throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return {
            async maybeSingle() {
              if (readFails) return { data: null, error: { message: "unavailable" } };
              if (!uid) return { data: null, error: { message: "no rls identity" } };
              const row = rows.get(uid);
              return { data: row ?? null, error: null };
            },
          };
        },
        async upsert(payload) {
          if (holdWrite) { const h = holdWrite; holdWrite = null; await h; }
          if (writeFails) return { error: { message: "write failed" } };
          if (!uid) return { error: { message: "no rls identity" } };
          // The policy's `with check (auth.uid() = user_id)`, enforced here so
          // a write aimed at another account fails the way the database would.
          if (payload.user_id !== uid) return { error: { message: "rls violation" } };
          // A new row takes the column defaults from migration 0049; an existing
          // row keeps every column the statement does not name.
          const defaults = { external_ai: false, external_embeddings: false, granted_at: null, revoked_at: null };
          rows.set(uid, { ...(rows.get(uid) ?? defaults), ...payload });
          return { error: null };
        },
      };
    },
  };
}

/* ---- the provider boundary --------------------------------------------- */
let outboundFetch = [];
let outboundSocket = 0;
globalThis.fetch = async (url) => {
  outboundFetch.push(String(url));
  // A provider that "works", so a granted path can be distinguished from a
  // refused one by its RESULT as well as by the call having happened.
  return {
    ok: true,
    status: 200,
    async json() {
      return {
        content: [{ text: '{"summary":"from the provider"}' }],
        data: [{ embedding: [0.5, 0.5] }, { embedding: [0.25, 0.75] }],
      };
    },
  };
};
for (const mod of [http, https]) {
  const real = mod.request;
  mod.request = function (...args) { outboundSocket++; return real.apply(this, args); };
}

const realResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) request = path.join(ROOT, request.slice(2));
  try {
    return realResolve.call(this, request, ...rest);
  } catch (e) {
    if (request.startsWith(".") || path.isAbsolute(request)) throw e;
    return require.resolve(request, { paths: [path.join(REPO, "node_modules")] });
  }
};
const realLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === "server-only") return {};
  if (request === "next/server") return nextServerStub;
  if (request === "@supabase/supabase-js") return { createClient: createClientStub };
  return realLoad.call(this, request, ...rest);
};

// -------------------------------------------------------------- harness ----

const results = [];
const ok = (n, pass, detail) => {
  results.push({ n, pass: !!pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${n}${pass ? "" : ` — ${detail ?? ""}`}`);
};

const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "https://stub.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-stub",
};

function setEnv(extra) {
  for (const k of [
    "ANTHROPIC_API_KEY", "EMBEDDING_API_KEY", "EMBEDDING_PROVIDER_URL", "EMBEDDING_MODEL",
    "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ]) delete process.env[k];
  Object.assign(process.env, ENV, extra ?? {});
}

function req(body, token) {
  return {
    headers: { get: (h) => (h.toLowerCase() === "authorization" && token ? `Bearer ${token}` : null) },
    json: async () => body,
  };
}

function reset() {
  outboundFetch = [];
  outboundSocket = 0;
  readFails = false;
  writeFails = false;
}

/** Outbound calls that actually went to a provider, ignoring any stub chatter. */
const providerCalls = () =>
  outboundFetch.filter((u) => /anthropic\.com|embeddings\.example/.test(u));

(async () => {
  const aiRoute = require(path.join(ROOT, "app/api/ai/route.js"));
  const embedRoute = require(path.join(ROOT, "app/api/embed/route.js"));
  const consentRoute = require(path.join(ROOT, "app/api/ai/consent/route.js"));

  sessions.set("tok-alice", "alice");
  sessions.set("tok-bob", "bob");

  const AI_BODY = { task: "summary", text: "A private reflection about my faith and my family." };
  const EMBED_BODY = { texts: ["a private journal line", "another"] };
  const WITH_AI = { ANTHROPIC_API_KEY: "sk-test" };
  const WITH_EMBED = {
    EMBEDDING_API_KEY: "ek-test",
    EMBEDDING_PROVIDER_URL: "https://embeddings.example/v1/embeddings",
    EMBEDDING_MODEL: "text-embedding-3-small",
  };

  // ============================================= 1. THE GRANTED BASELINE ----
  // Without this the suite could pass by never calling the provider at all.
  setEnv(WITH_AI); reset();
  rows.set("alice", { external_ai: true, external_embeddings: true, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  let res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("1.1 an authorized account DOES reach the provider", providerCalls().length === 1, JSON.stringify(outboundFetch));
  ok("1.2 …and the answer is the provider's", res.body.source === "ai", JSON.stringify(res.body));
  ok("1.3 …labelled as having left for an outside service", res.body.locus === "external-provider", String(res.body.locus));

  // ================================================ 2. NEVER ASKED -> NO ----
  setEnv(WITH_AI); reset();
  rows.delete("alice");
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("2.1 with no consent row the provider is NOT contacted", providerCalls().length === 0, JSON.stringify(outboundFetch));
  ok("2.2 …no socket was opened either", outboundSocket === 0, String(outboundSocket));
  ok("2.3 …and the person still gets an answer", typeof res.body.result !== "undefined" && res.body.source === "mock");
  ok("2.4 …reported as never asked", res.body.consent === "never_asked", String(res.body.consent));
  ok("2.5 …with a notice that claims only that nothing was sent",
    /none of your writing was sent/.test(res.body.notice ?? ""), String(res.body.notice));
  ok("2.6 …and the notice does NOT claim the work happened on the device",
    !/on your device/i.test(res.body.notice ?? ""), String(res.body.notice));
  ok("2.7 …and the locus says app-server, because this handler ran it",
    res.body.locus === "app-server", String(res.body.locus));

  // =================================================== 3. WITHHELD -> NO ----
  setEnv(WITH_AI); reset();
  rows.set("alice", { external_ai: false, external_embeddings: false, granted_at: null, revoked_at: null });
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("3.1 an explicit no is honoured", providerCalls().length === 0 && res.body.source === "mock");
  ok("3.2 …distinguished from never having been asked", res.body.consent === "withheld", String(res.body.consent));

  // ==================================================== 4. REVOKED -> NO ----
  setEnv(WITH_AI); reset();
  rows.set("alice", { external_ai: false, external_embeddings: false, granted_at: "2026-11-01T00:00:00Z", revoked_at: "2026-12-10T00:00:00Z" });
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("4.1 revocation stops the provider call", providerCalls().length === 0 && res.body.source === "mock");
  ok("4.2 …and is reported as revoked, not as a refusal never given", res.body.consent === "revoked", String(res.body.consent));

  // ========================================= 5. UNREADABLE -> FAIL CLOSED ----
  setEnv(WITH_AI); reset();
  rows.set("alice", { external_ai: true, external_embeddings: true, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  readFails = true;
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("5.1 a failed read does NOT fall back to the last known yes", providerCalls().length === 0, JSON.stringify(outboundFetch));
  ok("5.2 …it is reported as unreadable, not as the person's answer", res.body.consent === "unreadable", String(res.body.consent));
  readFails = false;

  // ======================================== 6. NO VERIFIED IDENTITY -> NO ----
  setEnv(WITH_AI); reset();
  res = await aiRoute.POST(req(AI_BODY, "tok-not-a-session"));
  ok("6.1 an unverifiable token never reaches the provider", providerCalls().length === 0);
  ok("6.2 …and is refused by the auth guard before consent is even consulted", res.status === 401, String(res.status));
  reset();
  res = await aiRoute.POST(req(AI_BODY, null));
  ok("6.3 no token at all, likewise", providerCalls().length === 0 && res.status === 401);

  // ================================= 7. ACCOUNT SWITCHING NEVER INHERITS ----
  setEnv(WITH_AI); reset();
  rows.set("alice", { external_ai: true, external_embeddings: true, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  rows.delete("bob");
  res = await aiRoute.POST(req(AI_BODY, "tok-bob"));
  ok("7.1 Bob does not inherit Alice's consent", providerCalls().length === 0, JSON.stringify(outboundFetch));
  ok("7.2 …and Bob's own state is what is reported", res.body.consent === "never_asked", String(res.body.consent));
  reset();
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("7.3 …while Alice's own consent still works in the same process",
    providerCalls().length === 1 && res.body.source === "ai");

  // ================================== 8. LOCAL-ONLY / NO PROVIDER AT ALL ----
  setEnv({}); reset();   // no ANTHROPIC_API_KEY
  rows.delete("alice");
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("8.1 with no provider configured the route answers without one", res.body.source === "mock" && providerCalls().length === 0);
  ok("8.2 …and does not demand a login to do it", res.status === 200, String(res.status));
  reset();
  res = await aiRoute.POST(req(AI_BODY, null));
  ok("8.3 …signed out included — local-only use is unaffected", res.status === 200 && res.body.source === "mock");

  // ============================================== 9. THE EMBEDDING ROUTE ----
  setEnv(WITH_EMBED); reset();
  rows.set("alice", { external_ai: false, external_embeddings: true, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  res = await embedRoute.POST(req(EMBED_BODY, "tok-alice"));
  ok("9.1 embeddings are authorized SEPARATELY from AI", providerCalls().length === 1 && res.body.source === "provider",
    `${JSON.stringify(outboundFetch)} ${res.body.source}`);
  setEnv(WITH_EMBED); reset();
  rows.set("alice", { external_ai: true, external_embeddings: false, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  res = await embedRoute.POST(req(EMBED_BODY, "tok-alice"));
  ok("9.2 …so AI consent does not authorize the embedding provider", providerCalls().length === 0, JSON.stringify(outboundFetch));
  ok("9.3 …and local vectors are still produced, so indexing works", Array.isArray(res.body.vectors) && res.body.vectors.length === 2);
  ok("9.4 …labelled app-server, not on-device: this handler computed them", res.body.locus === "app-server", String(res.body.locus));
  setEnv(WITH_EMBED); reset();
  readFails = true;
  res = await embedRoute.POST(req(EMBED_BODY, "tok-alice"));
  ok("9.5 an unreadable row fails closed here too", providerCalls().length === 0 && res.body.source === "local");
  readFails = false;

  // ============================================ 10. THE CONSENT ENDPOINT ----
  setEnv(WITH_AI); reset();
  rows.delete("alice");
  res = await consentRoute.GET(req(null, "tok-alice"));
  ok("10.1 a fresh account reads as not yet asked", res.body.everAsked === false && res.body.externalAi === false,
    JSON.stringify(res.body));
  ok("10.2 …and reports that a provider IS configured, so the choice is real",
    res.body.configured?.ai === true, JSON.stringify(res.body.configured));
  res = await consentRoute.POST(req({ externalAi: true }, "tok-alice"));
  ok("10.3 granting one processor is recorded", res.body.externalAi === true, JSON.stringify(res.body));
  ok("10.4 …and does NOT silently grant the other", res.body.externalEmbeddings === false, JSON.stringify(res.body));
  res = await consentRoute.POST(req({ externalEmbeddings: true }, "tok-alice"));
  ok("10.5 a partial update leaves the unnamed processor alone",
    res.body.externalAi === true && res.body.externalEmbeddings === true, JSON.stringify(res.body));
  res = await consentRoute.POST(req({ externalAi: false }, "tok-alice"));
  ok("10.6 revocation is recorded and stamped", res.body.externalAi === false && !!res.body.revokedAt, JSON.stringify(res.body));
  reset();
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("10.7 …and takes effect on the very next request", providerCalls().length === 0, JSON.stringify(outboundFetch));
  res = await consentRoute.GET(req(null, "tok-not-a-session"));
  ok("10.8 the endpoint itself requires an account", res.status === 401, String(res.status));
  readFails = true;
  res = await consentRoute.GET(req(null, "tok-alice"));
  ok("10.9 an unreadable row is reported as unknown, never as 'off'",
    res.body.readable === false, JSON.stringify(res.body));
  res = await consentRoute.POST(req({ externalAi: true }, "tok-alice"));
  ok("10.10 …and a write is refused rather than guessing the other flag", res.status === 503, String(res.status));
  readFails = false;

  // ======================================== 11. NOTHING LEAKS INTO A LOG ----
  // The provider throws something whose message contains the person's text; the
  // route must log a classification and never that message.
  setEnv(WITH_AI); reset();
  rows.set("alice", { external_ai: true, external_embeddings: true, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  const SECRET = "my private reflection about my faith";
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { const e = new Error(`parse failed near: ${SECRET}`); e.status = 502; throw e; };
  const logged = [];
  const realErr = console.error;
  console.error = (...a) => { logged.push(a.join(" ")); };
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  console.error = realErr;
  globalThis.fetch = realFetch;
  ok("11.1 a provider failure still answers the person", res.body.source === "mock" && res.body.degraded === true);
  ok("11.2 the exception message never reaches the log",
    logged.length > 0 && !logged.some((l) => l.includes(SECRET)), JSON.stringify(logged));
  ok("11.3 …but a classification does, so the failure is still diagnosable",
    logged.some((l) => /http_502/.test(l)), JSON.stringify(logged));

  ok("11.4 …and is labelled as having left, because the text was sent before it failed",
    res.body.locus === "external-provider", String(res.body.locus));
  setEnv(WITH_EMBED); reset();
  globalThis.fetch = async () => { const e = new Error("down"); e.status = 502; throw e; };
  console.error = () => {};
  res = await embedRoute.POST(req(EMBED_BODY, "tok-alice"));
  console.error = realErr;
  globalThis.fetch = realFetch;
  ok("11.5 a failed embedding call is labelled the same way, with local vectors",
    res.body.source === "local" && res.body.locus === "external-provider", String(res.body.locus));

  // ============================ 12. TWO DEVICES CANNOT RESTORE A REFUSAL ----
  // Device B's embeddings write is held open while device A withdraws AI.
  setEnv(WITH_AI); reset();
  rows.set("alice", { user_id: "alice", external_ai: true, external_embeddings: false, granted_at: "2026-12-01T00:00:00Z", revoked_at: null });
  let release; holdWrite = new Promise((r) => { release = r; });
  const deviceB = consentRoute.POST(req({ externalEmbeddings: true }, "tok-alice"));
  await new Promise((r) => setTimeout(r, 25));
  const deviceA = await consentRoute.POST(req({ externalAi: false }, "tok-alice"));
  release(); await deviceB;
  ok("12.1 the withdrawal is confirmed to device A", deviceA.body.externalAi === false, JSON.stringify(deviceA.body));
  ok("12.2 …and device B's later write does not undo it", rows.get("alice").external_ai === false, JSON.stringify(rows.get("alice")));
  ok("12.3 …while device B's own choice is kept", rows.get("alice").external_embeddings === true);
  reset();
  res = await aiRoute.POST(req(AI_BODY, "tok-alice"));
  ok("12.4 …so nothing reaches the AI provider afterwards", providerCalls().length === 0, JSON.stringify(outboundFetch));
  rows.delete("alice");
  res = await consentRoute.POST(req({ externalEmbeddings: true }, "tok-alice"));
  ok("12.5 turning one on never records that the other was turned off", !res.body.revokedAt, JSON.stringify(res.body));
  res = await consentRoute.POST(req({}, "tok-alice"));
  ok("12.6 a request naming no choice changes nothing", res.status === 400, String(res.status));

  // ------------------------------------------------------------ report ----
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n=== ${passed}/${results.length} consent assertions ===`);
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => {
  console.log(`FAIL harness threw — ${e && e.stack ? e.stack : e}`);
  process.exit(1);
});
