/** Explicit template adoption only. No writes on viewing Today, no new storage. */
import { createAction, getSnapshot, setActionDueDate, setActionRecurrence } from "@/lib/mvpStore";
import { todayKey } from "@/lib/reviews/dates";
import { ROUTINE_STEPS, ROUTINE_TAG, METHODS } from "./guide";
import type { StoreState } from "@/types/mvp";

export function routineAction(state: StoreState, stepId: string) {
  return state.nextActions.find(a => a.tags.includes(ROUTINE_TAG + stepId));
}
export function installDailyRoutine(): number {
  let added = 0;
  for (const step of ROUTINE_STEPS) {
    // Read fresh each iteration: repeat clicks or partial retries never duplicate.
    // Existing user edits/cancellation/recurrence choices are left intact.
    if (routineAction(getSnapshot(), step.id)) continue;
    const methods = METHODS.filter(m => (step.methodIds as readonly string[]).includes(m.id));
    const description = [step.description, ...methods.map(m => [m.title, m.evidence, ...m.steps, "Limits: " + m.limits, ...m.sources.map(s => `${s.title} — ${s.status}: ${s.url}`)].join("\n"))].join("\n\n");
    const id = createAction({ title: step.title, description, tags: [ROUTINE_TAG + step.id], notes: "Optional daily practice. Durations are proposals; the combined routine is untested. Leave a day unchecked without catching up. Methods and research are also on Today." });
    setActionDueDate(id, todayKey()); // Local anchor, including evenings after UTC midnight.
    setActionRecurrence(id, { frequency: "daily", interval: 1 });
    added++;
  }
  return added;
}
