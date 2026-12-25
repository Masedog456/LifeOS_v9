#!/usr/bin/env node
/**
 * Account deletion, driven through the REAL route handler.
 *
 * Supabase and Stripe are models with a shared, ordered event log, so what is
 * asserted is not only that each thing happened but that it happened in the
 * order that keeps a person safe: billing stops first, then files, then the
 * account. The database cascade itself is proved by migration-rehearsal.mjs.
 */
const path = require("path");
const Module = require("module");
const ROOT = path.join(__dirname, "out");
const REPO = path.join(__dirname, "..");

Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: "https://stub.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-stub",
  SUPABASE_SERVICE_ROLE_KEY: "service-stub",
  STRIPE_SECRET_KEY: "sk_test_stub",
});

const results = [];
const ok = (name, pass, detail = "") => {
  results.push(!!pass);
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : ` — ${detail}`}`);
};

let log, users, files, billing, subs, fail;
function reset() {
  log = [];
  users = new Set(["alice", "bob"]);
  files = new Set(["alice/doc1/a.pdf", "alice/doc2/b.pdf", "bob/doc9/c.pdf"]);
  billing = new Map([["alice", { user_id: "alice", stripe_customer_id: "cus_alice", status: "active" }],
    ["bob", { user_id: "bob", stripe_customer_id: "cus_bob", status: "active" }]]);
  subs = new Map([["sub_old", { id: "sub_old", customer: "cus_alice", status: "canceled" }],
    ["sub_a", { id: "sub_a", customer: "cus_alice", status: "active" }],
    ["sub_due", { id: "sub_due", customer: "cus_alice", status: "past_due" }],
    ["sub_b", { id: "sub_b", customer: "cus_bob", status: "active" }]]);
  fail = {};
}

function createClient(_url, key) {
  const privileged = key === "service-stub";
  return {
    auth: {
      async getUser(token) {
        const id = token.replace(/^tok-/, "");
        return users.has(id) ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: "invalid" } };
      },
      admin: {
        async deleteUser(id) {
          if (!privileged) throw new Error("not privileged");
          if (fail.account) return { error: { message: "down" } };
          users.delete(id); billing.delete(id); log.push(`user:${id}`);
          return { error: null };
        },
      },
    },
    from() {
      let id;
      const b = { select: () => b, eq: (_c, v) => { id = v; return b; },
        async maybeSingle() {
          if (fail.billingRead) return { data: null, error: { code: "500" } };
          return { data: billing.get(id) ?? null, error: null };
        } };
      return b;
    },
    storage: { from(bucket) {
      if (bucket !== "reading-originals" || !privileged) throw new Error("unexpected storage access");
      return {
        async list(prefix, { limit }) {
          if (fail.list) return { data: null, error: { message: "down" } };
          const seen = new Map();
          for (const f of files) {
            if (!f.startsWith(`${prefix}/`)) continue;
            const [head, ...rest] = f.slice(prefix.length + 1).split("/");
            seen.set(head, { name: head, id: rest.length ? null : `id-${f}` });
          }
          return { data: [...seen.values()].slice(0, limit), error: null };
        },
        async remove(paths) {
          if (fail.remove) return { error: { message: "down" } };
          if (!fail.silentRemove) for (const p of paths) { files.delete(p); log.push(`file:${p}`); }
          return { error: null };
        },
      };
    } },
  };
}

const realResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) request = path.join(ROOT, request.slice(2));
  try { return realResolve.call(this, request, ...rest); }
  catch (e) {
    if (request.startsWith(".") || path.isAbsolute(request)) throw e;
    return require.resolve(request, { paths: [path.join(REPO, "node_modules")] });
  }
};
const realLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === "server-only") return {};
  if (request === "next/server") return { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } };
  if (request === "@supabase/supabase-js") return { createClient };
  return realLoad.call(this, request, ...rest);
};

const { getStripe, resetStripeClient } = require("@/lib/billing/stripe");
const { resetRateLimits } = require("@/lib/security/api-auth");
const { POST } = require("@/app/api/privacy/delete-account/route");

function wireStripe() {
  getStripe().subscriptions = {
    list: ({ customer }) => (async function* () { for (const s of [...subs.values()]) if (s.customer === customer) yield s; })(),
    async cancel(id) {
      if (fail.cancel) throw new Error("stripe down");
      subs.get(id).status = "canceled"; log.push(`cancel:${id}`);
    },
  };
}
const PHRASE = "DELETE MY ACCOUNT";
const req = (token, body) => ({
  headers: new Headers(token ? { authorization: `Bearer ${token}` } : {}),
  json: async () => { if (body === undefined) throw new Error("no body"); return body; },
});
const call = (token, body) => { resetRateLimits(); return POST(req(token, body)); };

(async () => {
  const quiet = console.error; console.error = () => {};
  wireStripe();

  reset();
  let r = await call(null, { confirm: PHRASE });
  ok("1 signed out is refused", r.status === 401 && log.length === 0, String(r.status));
  r = await call("tok-alice", { confirm: "yes" });
  ok("2 the wrong phrase deletes nothing", r.status === 400 && log.length === 0, String(r.status));
  r = await call("tok-alice", undefined);
  ok("3 no body deletes nothing", r.status === 400 && log.length === 0, String(r.status));

  r = await call("tok-alice", { confirm: PHRASE, userId: "bob" });
  ok("4 a confirmed request deletes the account", r.status === 200 && r.body.deleted === true && !users.has("alice"), JSON.stringify(r.body));
  ok("5 every live subscription is cancelled, and only live ones",
    log.filter((l) => l.startsWith("cancel")).join() === "cancel:sub_a,cancel:sub_due", log.join());
  ok("6 every uploaded file is removed", ![...files].some((f) => f.startsWith("alice/")), [...files].join());
  const at = (p) => log.map((l, i) => (l.startsWith(p) ? i : -1)).filter((i) => i >= 0);
  ok("7 billing stops first, then files, then the account",
    Math.max(...at("cancel")) < Math.min(...at("file")) && Math.max(...at("file")) < at("user")[0], log.join());
  ok("8 naming another account in the body does nothing to it",
    users.has("bob") && files.has("bob/doc9/c.pdf") && subs.get("sub_b").status === "active");

  reset(); fail.billingRead = true;
  r = await call("tok-alice", { confirm: PHRASE });
  ok("9 an unreadable billing record stops everything", r.status === 503 && log.length === 0, log.join());
  reset(); fail.cancel = true;
  r = await call("tok-alice", { confirm: PHRASE });
  ok("10 a failed cancellation keeps the account and files", r.status === 502 && users.has("alice") && files.has("alice/doc1/a.pdf"));
  reset(); fail.list = true;
  r = await call("tok-alice", { confirm: PHRASE });
  ok("11 files that cannot be listed keep the account", r.status === 502 && users.has("alice"));
  reset(); fail.silentRemove = true;
  r = await call("tok-alice", { confirm: PHRASE });
  ok("12 a removal that claims success but removes nothing is caught", r.status === 502 && users.has("alice"));
  reset(); fail.account = true;
  r = await call("tok-alice", { confirm: PHRASE });
  ok("13 a failed account deletion is never reported as done", r.status === 502 && !r.body.deleted);
  fail = {};
  r = await call("tok-alice", { confirm: PHRASE });
  ok("14 …and trying again finishes the job", r.status === 200 && !users.has("alice"));

  reset(); billing.delete("alice");
  r = await call("tok-alice", { confirm: PHRASE });
  ok("15 someone who never paid can still delete", r.status === 200 && !log.some((l) => l.startsWith("cancel")));

  reset(); for (let i = 0; i < 250; i++) files.add(`alice/doc1/f${i}.pdf`);
  r = await call("tok-alice", { confirm: PHRASE });
  ok("16 more files than one page holds are all removed", r.status === 200 && ![...files].some((f) => f.startsWith("alice/")));

  reset(); delete process.env.STRIPE_SECRET_KEY; resetStripeClient();
  r = await call("tok-alice", { confirm: PHRASE });
  ok("17 a paying account is kept when Stripe cannot be reached", r.status === 502 && users.has("alice"), String(r.status));

  console.error = quiet;
  const passed = results.filter(Boolean).length;
  console.log(`\n=== ${passed}/${results.length} account deletion assertions ===`);
  process.exit(passed === results.length && results.length === 17 ? 0 : 1);
})().catch((e) => { console.log(`FAIL harness threw — ${e?.stack ?? e}`); process.exit(1); });
