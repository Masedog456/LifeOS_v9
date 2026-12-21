"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import GuidedPractice from "./GuidedPractice";
import { completeOccurrence, uncompleteOccurrence, useStore } from "@/lib/mvpStore";
import { todayKey } from "@/lib/reviews/dates";
import { occursOn, readRule } from "@/lib/time/recurrence";
import { installDailyRoutine, routineAction } from "@/lib/routine/actions";
import { METHODS, ROUTINE_STEPS } from "@/lib/routine/guide";

export default function DailyPracticeCard() {
  const state = useStore();
  const [day, setDay] = useState(() => todayKey());
  const [message, setMessage] = useState("");
  useEffect(() => {
    const refresh = () => setDay(todayKey());
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  const installed = ROUTINE_STEPS.filter(s => routineAction(state, s.id)).length;
  return <section aria-labelledby="daily-practice-title" className="rounded-2xl border border-black/[.08] p-4 dark:border-white/[.10]">
    <h2 id="daily-practice-title" className="text-base font-semibold">Daily practice</h2>
    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">A small routine for attention, movement, connection and rest. Choose what helps; leave anything unchecked without catching up.</p>
    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">The combination is untested. Durations are starting proposals. Spiritual meaning and scientific evidence are separate.</p>
    {installed < ROUTINE_STEPS.length && <button type="button" className="mt-3 rounded-full border px-3 py-2 text-sm" onClick={() => setMessage(`Added ${installDailyRoutine()} daily actions. You can edit them in Actions.`)}>{installed ? "Add missing routine items" : "Add this routine to my daily actions"}</button>}
    <p role="status" className="text-xs">{message}</p>
    {installed > 0 && <div className="mt-3 space-y-3" aria-label={`Practice checklist for ${day}`}>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{day} · your device’s local date. Progress uses the existing Actions save/sync system.</p>
      {ROUTINE_STEPS.map(step => {
        const action = routineAction(state, step.id);
        if (!action) return null;
        const rule = readRule(action.recurrence);
        const active = action.status === "open" || action.status === "in_progress";
        const scheduled = active && rule && occursOn(rule, action.dueDate ?? action.createdAt.slice(0, 10), day);
        const done = state.recurrenceCompletions.some(c => c.actionId === action.id && c.occurrenceDate === day);
        return <div key={step.id} className="border-t border-black/[.06] pt-3 dark:border-white/[.08]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{step.period}</p>
          <label className="mt-1 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={done} disabled={!scheduled} onChange={e => {
            const current = todayKey();
            if (current !== day) { setDay(current); setMessage("The date changed. Please check the current day again."); return; }
            if (e.target.checked) completeOccurrence(action.id, current); else uncompleteOccurrence(action.id, current);
          }} /><span>{action.title}</span></label>
          {!scheduled && <p className="text-xs text-zinc-500 dark:text-zinc-400">Not active or scheduled today. Your action settings are preserved.</p>}
          <details className="mt-1 text-sm"><summary className="cursor-pointer">Method and research</summary><p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed">{action.description}</p></details>
        </div>;
      })}
      <Link href="/actions" className="inline-block text-sm underline">Edit routine actions or their schedule</Link>
    </div>}
    <GuidedPractice />
    <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-300">Minimum day: brief movement, one minute of practice, one next action. Optional items can stay unchecked. Review usefulness and burden after two weeks; change one element at a time.</p>
    <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Practice methods, evidence and sources</summary>
      <p className="mt-2 text-xs">Evidence labels apply to the stated outcome and study scope, not every proposed step. The following limits are our critical appraisal unless attributed to a source.</p>
      {METHODS.map(m => <article key={m.id} id={`practice-${m.id}`} className="mt-4">
        <h3 className="font-medium">{m.title}</h3><p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">{m.evidence}</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{m.steps.map(s => <li key={s}>{s}</li>)}</ol>
        <p className="mt-2 text-xs leading-relaxed"><strong>Limits and objections: </strong>{m.limits}</p>
        <ul className="mt-2 space-y-2 text-xs">{m.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.title}</a><p>{s.status}</p></li>)}</ul>
      </article>)}
    </details>
    <details className="mt-3 text-sm"><summary className="cursor-pointer">How these practices relate</summary><p className="mt-2 text-sm leading-relaxed">Working synthesis: breathing and movement affect bodily state; focused meditation trains returning attention; shikantaza emphasizes alert non-grasping; self-talk and reappraisal change perspective; prayer connects attention with devotion and values; compassion turns values into action. Silence is a setting, and sleep supports capacity. They overlap without being interchangeable. This does not establish one shared neurotransmitter mechanism, settle free will or prove a metaphysical view.</p></details>
  </section>;
}
