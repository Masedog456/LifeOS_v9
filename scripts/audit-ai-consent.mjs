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
const EXPECT = 43;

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
