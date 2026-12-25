#!/usr/bin/env node
/**
 * External-AI consent gate (LIFEOS-CONSENT).
 *
 * 1. Compiles lib/, types/ and the API routes the harness drives to
 *    scripts/out (tsconfig.selftest.json).
 * 2. Runs scripts/inject-ai-consent.cjs, which drives the REAL /api/ai,
 *    /api/embed and /api/ai/consent handlers with the provider boundary
 *    instrumented, and asserts that no outbound request is made when consent
 *    is absent, withheld, revoked, unreadable, or belongs to another account.
 *
 * Exit 1 on any failure. A failure here means LifeOS may send a person's
 * beliefs, journals or reflections to a third party they did not authorize.
 * Do not deploy on this result.
 *
 * Needs no database, no credentials and no network: Supabase is stubbed and
 * `fetch` is replaced by a counter. Runs in CI on every PR.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The assertion count the harness must reach.
 *
 * Asserted, not merely "no failures": a harness that stopped building its
 * fixtures would otherwise report zero failures and pass. Maintained by hand on
 * purpose — adding an assertion should be a visible edit, and removing one must
 * not be silent.
 */
const EXPECT = 51;

process.stdout.write("· compiling to scripts/out … ");
try {
  execFileSync("npx", ["tsc", "-p", "tsconfig.selftest.json"], { cwd: root, stdio: "pipe" });
  console.log("done");
} catch (e) {
  console.log("FAILED");
  console.log(String(e.stdout ?? "") + String(e.stderr ?? ""));
  console.log("\nCONSENT GATE FAIL — the suite could not be built, so nothing was proved.");
  process.exit(1);
}

const run = spawnSync(process.execPath, [join(root, "scripts", "inject-ai-consent.cjs")], {
  cwd: root,
  encoding: "utf8",
  timeout: 120_000,
});
const out = (run.stdout ?? "") + (run.stderr ?? "");
const m = /===\s*(\d+)\s*\/\s*(\d+)\s+consent assertions\s*===/.exec(out);
const failures = out.split("\n").filter((l) => /^FAIL\b/.test(l.trim()));

if (!m || failures.length || m[1] !== m[2] || Number(m[2]) !== EXPECT) {
  console.log(out);
}

if (!m) {
  console.log("CONSENT GATE FAIL — the harness did not finish; no verdict was produced.");
  process.exit(1);
}
const [, passedStr, totalStr] = m;
const passed = Number(passedStr);
const total = Number(totalStr);

console.log(`✓ provider boundary instrumented; ${passed}/${total} assertions`);
if (total !== EXPECT) {
  console.log(`✗ expected ${EXPECT} assertions, found ${total} — the suite changed size`);
}

const bad = failures.length > 0 || passed !== total || total !== EXPECT || run.status !== 0;
console.log(`\n${bad ? "CONSENT GATE FAIL" : "CONSENT GATE PASS"} — ${passed}/${total} assertions`);
if (bad) {
  console.log("\nAn unauthorized external request may be possible. Do not deploy on this result.");
  process.exit(1);
}

/* ------------------------------------------------------------------ *
 * Phase 2 — the egress surface itself.
 *
 * The harness above proves the two gated handlers refuse an unauthorized
 * request. It cannot prove anything about a handler it does not know exists:
 * a feature that calls a provider from somewhere new is simply outside its
 * reach. Four features landed on main after this branch was cut (daily
 * practice, timers, guided sessions, the Idea atlas) and none of them opened
 * such a path — but "none of them did" is a fact about today, checked by
 * reading, and it expires the moment somebody writes the fifth.
 *
 * So the SET of files allowed to talk to the outside world is pinned here.
 * A same-origin call (`fetch("/api/...")`) is funnelled through our own routes
 * and needs no entry. Anything else — an absolute URL, or a URL this scan
 * cannot resolve statically — must be named below with its reason, or this
 * audit fails.
 * ------------------------------------------------------------------ */

/** Files that may reach a host we do not control, and why each is allowed. */
const EGRESS_ALLOWLIST = new Map([
  ["app/api/ai/route.ts",
    "the Anthropic call — gated by externalProcessingAllowed('ai')"],
  ["app/api/embed/route.ts",
    "the embedding provider — gated by externalProcessingAllowed('embeddings')"],
  ["lib/integrations/provider.ts",
    "Google OAuth token/revoke/userinfo — carries tokens, never the person's text"],
  ["lib/security/safe-fetch.ts",
    "the hardened fetch for a URL the person explicitly asked to import (audit:extract)"],
]);

/**
 * Files whose `fetch` takes a variable that is ALWAYS a same-origin path.
 *
 * This is not egress: it is a same-origin call the scan cannot resolve by
 * reading one line. Kept apart from EGRESS_ALLOWLIST on purpose — a list
 * titled "may reach a host we do not control" must not accumulate entries that
 * do nothing of the kind, or it stops meaning anything. The claim is re-checked
 * below rather than trusted: every call site of the named helper must pass a
 * literal path beginning with "/".
 */
const SAME_ORIGIN_INDIRECT = new Map([
  ["lib/billing/subscriptionStore.ts", "postForUrl"],
]);

/** The handlers that must consult the consent gate before reaching a provider. */
const MUST_GATE = new Map([
  ["app/api/ai/route.ts", "ai"],
  ["app/api/embed/route.ts", "embeddings"],
]);

const SKIP = /(^|\/)(node_modules|\.next|out)(\/|$)|selftest|-tests?\.|\.test\./;

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = `${dir}/${name}`;
    if (SKIP.test(full)) continue;
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.tsx?$/.test(full)) acc.push(full);
  }
  return acc;
}

/** Remove block comments and whole-line comments; keep string bodies intact. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => { const t = l.trim(); return !(t.startsWith("//") || t.startsWith("*")); })
    .join("\n");
}

const egressChecks = [];
const okE = (name, pass, detail = "") => egressChecks.push({ name, pass, detail });

const files = ["app", "lib", "components"].flatMap((d) => walk(join(root, d)));
const offenders = [];
for (const file of files) {
  const rel = file.slice(root.length + 1);
  const src = stripComments(readFileSync(file, "utf8"));
  for (const m of src.matchAll(/\bfetch\s*\(\s*([^,)]{0,80})/g)) {
    const arg = m[1].trim();
    // A literal same-origin path is funnelled through our own routes.
    if (/^["'`]\//.test(arg)) continue;
    if (EGRESS_ALLOWLIST.has(rel)) continue;
    if (SAME_ORIGIN_INDIRECT.has(rel) && /^[A-Za-z_$][\w$]*$/.test(arg)) continue;
    // A bare identifier that is only ever a relative path is still a risk if it
    // can be reassigned, so it is reported rather than guessed about.
    offenders.push(`${rel}: fetch(${arg.slice(0, 40)})`);
  }
}

okE("E1 no file outside the allowlist reaches a host we do not control",
  offenders.length === 0, offenders.join(" | "));

for (const [rel, processor] of MUST_GATE) {
  const src = readFileSync(join(root, rel), "utf8");
  okE(`E2 ${rel} consults the consent gate`,
    /externalProcessingAllowed\s*\(/.test(src), "no call to externalProcessingAllowed");
  okE(`E3 ${rel} names its own processor (${processor})`,
    new RegExp(`processor:\\s*["']${processor}["']`).test(src), `no processor: "${processor}"`);
}

// The same-origin claim, re-checked: every call of the helper must pass "/...".
for (const [rel, helper] of SAME_ORIGIN_INDIRECT) {
  const src = stripComments(readFileSync(join(root, rel), "utf8"));
  const calls = [...src.matchAll(new RegExp(`\\b${helper}\\s*\\(\\s*([^,)]{0,60})`, "g"))]
    .map((m) => m[1].trim())
    .filter((arg) => !/^[a-z]+:/.test(arg));
  const nonLiteral = calls.filter((arg) => !/^["'`]\//.test(arg));
  okE(`E4 ${rel}: every ${helper}() call passes a same-origin path`,
    calls.length > 0 && nonLiteral.length === 0,
    calls.length === 0 ? `no ${helper}() call found — the entry is stale`
      : `not same-origin: ${nonLiteral.join(", ")}`);
}

okE("E5 every allowlisted file still exists",
  [...EGRESS_ALLOWLIST.keys()].every((rel) => { try { return statSync(join(root, rel)).isFile(); } catch { return false; } }),
  "an allowlist entry names a file that is gone — the entry, or the scan, is stale");

const eFail = egressChecks.filter((c) => !c.pass);
for (const c of egressChecks) console.log(`${c.pass ? "✓" : "✗"} ${c.name}${c.pass ? "" : " — " + c.detail}`);
console.log(`\nEGRESS SURFACE ${eFail.length ? "FAIL" : "PASS"} — ${egressChecks.length - eFail.length}/${egressChecks.length} checks`);
if (eFail.length) {
  console.log("\nA new outbound path exists that the consent harness does not cover.");
  console.log("If it is legitimate, add it to EGRESS_ALLOWLIST with the reason.");
  process.exit(1);
}

