"use client";
/** Planning inbox (LIFEOS-037). */
import { useSyncExternalStore } from "react";
import PlanningInbox from "@/components/planning/PlanningInbox";
export default function PlanningInboxPage() {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  if (!mounted) return <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10"><p className="text-sm text-zinc-500 dark:text-zinc-400">Loading…</p></main>;
  return <PlanningInbox />;
}
