"use client";

/**
 * Sync integrity self-tests + conflict harness (LIFEOS-033) — developer route.
 *
 * Runs `lib/sync/selftest.ts` and exposes a machine-readable summary at
 * `#sync-selftest-summary`. Also includes a dev-only harness that injects a
 * sample conflict into the reactive sync-status store and renders the real
 * `ConflictCenter`, so the `syncintegrity.mjs` E2E can exercise resolution in a
 * single page (deterministic device simulation). Client-only, self-contained.
 */

import { useMemo, useSyncExternalStore } from "react";
import { runSyncSelfTests } from "@/lib/sync/selftest";
import { setConflicts } from "@/lib/sync/status-store";
import ConflictCenter from "@/components/sync/ConflictCenter";
import type { RecordConflict } from "@/lib/sync/conflicts";
import { threeWayMerge } from "@/lib/sync/merge";
import { __setHealthForTest, __setCompatibilityForTest, saveState } from "@/lib/persistence";
import { getSnapshot } from "@/lib/mvpStore";

/**
 * Sync-health states, drivable by hand (LIFEOS-074 D-22 §9).
 *
 * D-21 showed that a state the model reports correctly can still be invisible
 * to the person looking at the screen, so the indicator has to be MEASURED in
 * each state at each viewport. There is no production Supabase in a dev or CI
 * environment to fail on demand, so the health store is driven directly and the
 * real `SyncStatus` in the global nav is what gets asserted.
 */
const HEALTH_STATES: { label: string; patch: Parameters<typeof __setHealthForTest>[0] }[] = [
  { label: "synced", patch: { mode: "supabase", state: "synced", error: undefined, localError: undefined, failedDomains: undefined } },
  { label: "incomplete", patch: { mode: "supabase", state: "incomplete", error: "goals failed", localError: undefined, failedDomains: ["goals"] } },
  { label: "failed", patch: { mode: "supabase", state: "failed", error: "network down", localError: undefined, failedDomains: undefined } },
  { label: "local-error", patch: { mode: "supabase", state: "synced", localError: "Local save failed: quota" } },
  // LIFEOS-076 §39 needs the three states the 074 harness could not reach: with
  // no Supabase in this environment `remote` stays null, so `syncing`,
  // `retrying` and `offline` never occur naturally and the 075 audit had to
  // report them as unobserved. Driving the real health store is the same
  // technique the four above already use.
  { label: "syncing", patch: { mode: "supabase", state: "syncing", error: undefined, localError: undefined, failedDomains: undefined } },
  { label: "retrying", patch: { mode: "supabase", state: "retrying", error: "network down", localError: undefined, retryAttempt: 2, failedDomains: ["goals"] } },
  { label: "offline", patch: { mode: "supabase", state: "offline", error: undefined, localError: undefined, failedDomains: undefined } },
  { label: "local", patch: { mode: "local", state: "disabled", error: undefined, localError: undefined, failedDomains: undefined } },
];

function sampleConflict(): RecordConflict {
  const base = { id: "cap-x", text: "base thought", tags: [] as string[], updatedAt: "2026-12-01T00:00:00Z" };
  const local = { ...base, text: "my edit", updatedAt: "2026-12-01T01:00:00Z" };
  const remote = { ...base, text: "their edit", tags: ["r"], updatedAt: "2026-12-01T02:00:00Z" };
  const merge = threeWayMerge(base, local, remote);
  return { domain: "captures", id: "cap-x", kind: "conflict", needsResolution: true, changedLocal: ["text"], changedRemote: ["text", "tags"], merge, base, local, remote };
}

export default function SyncTestsPage() {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const report = useMemo(() => (mounted ? runSyncSelfTests() : null), [mounted]);
  if (!report) return <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10"><h1 className="text-2xl font-semibold tracking-tight">Sync self-tests</h1><p className="mt-2 text-sm text-zinc-400">Running…</p></main>;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Sync integrity self-tests</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Three-way merge, conflict detection, tombstones, journal, idempotency, corruption isolation, referential integrity, schema upgrades, the ten cross-device scenarios, and performance.</p>
      </header>

      <div id="sync-selftest-summary" data-pass={report.pass ? "true" : "false"} data-total={report.total} data-passed={report.passed} data-failed={report.failed}
        className={`mb-5 rounded-2xl border p-4 text-sm ${report.pass ? "border-emerald-500/40 bg-emerald-500/[.06]" : "border-rose-500/40 bg-rose-500/[.06]"}`}>
        <p className="font-medium">{report.pass ? "✓ All sync self-tests pass" : "✗ Some sync self-tests failed"}</p>
        <p className="mt-1 text-zinc-500 dark:text-zinc-400">{report.passed}/{report.total} passed{report.failed > 0 ? ` · ${report.failed} failed` : ""} · {report.ms}ms</p>
      </div>

      <section className="mb-5 rounded-xl border border-black/10 p-4 dark:border-white/12">
        <h2 className="mb-2 text-sm font-semibold">Sync-health harness (dev)</h2>
        <p className="mb-2 text-xs text-zinc-500 dark:text-zinc-400">Drives the real health store. Watch the indicator in the nav.</p>
        <div className="flex flex-wrap gap-2">
          {HEALTH_STATES.map((h) => (
            <button key={h.label} type="button" data-health-state={h.label}
              onClick={() => __setHealthForTest(h.patch)}
              className="rounded-full border border-black/[.12] px-3 py-1 text-xs dark:border-white/[.15]">{h.label}</button>
          ))}
          {/*
            A real save of the CURRENT state — the same call an ordinary edit
            makes. It exists because "Local save failed" only offers a retry
            when there is something in memory to rewrite, and that precondition
            used to be met by accident: this page seeded fixtures through the
            store and thereby set it. Repairing E-7 removed the accident, so the
            precondition is now established deliberately instead of a browser
            test depending on a side effect that should never have existed.
          */}
          {/*
            LIFEOS-077 §27 — simulate an old tab meeting an upgraded database.
            Only the compatibility VERDICT is forced; the message, its wording
            and the panel's behaviour are the app's own.
          */}
          <button type="button" data-dev-compat-gated
            onClick={() => __setCompatibilityForTest({ state: "partially_compatible", gatedDomains: ["notes", "nextActions"], clientTooOld: false })}
            className="rounded-full border border-black/[.12] px-3 py-1 text-xs dark:border-white/[.15]">Simulate backend updating</button>
          <button type="button" data-dev-compat-ok
            onClick={() => __setCompatibilityForTest({ state: "compatible", gatedDomains: [], clientTooOld: false })}
            className="rounded-full border border-black/[.12] px-3 py-1 text-xs dark:border-white/[.15]">Backend up to date</button>
          <button type="button" data-dev-real-save
            onClick={() => saveState(getSnapshot())}
            className="rounded-full border border-black/[.12] px-3 py-1 text-xs dark:border-white/[.15]">Save now (real)</button>
        </div>
      </section>

      <section className="mb-5 rounded-xl border border-black/10 p-4 dark:border-white/12">
        <h2 className="mb-2 text-sm font-semibold">Conflict harness (dev)</h2>
        <button type="button" onClick={() => setConflicts([sampleConflict()])} className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">Inject sample conflict</button>
        <div className="mt-3"><ConflictCenter /></div>
      </section>

      <ul className="flex flex-col divide-y divide-black/[.05] dark:divide-white/[.06]">
        {report.results.map((r) => (
          <li key={r.name} className="flex items-start gap-2 py-1.5 text-sm">
            <span className={r.pass ? "text-emerald-500" : "text-rose-500"} aria-hidden>{r.pass ? "✓" : "✗"}</span>
            <span className="min-w-0"><span className="text-zinc-800 dark:text-zinc-100">{r.name}</span>{r.detail && r.detail !== "ok" && <span className="ml-2 text-[11px] text-zinc-400">{r.detail}</span>}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
