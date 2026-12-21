/** Real store mutations; isolated by npm test's credential/network guard. */
import { getSnapshot, restoreState, completeOccurrence, uncompleteOccurrence, updateAction, cancelAction } from "@/lib/mvpStore";
import { emptyStoreState } from "@/lib/ux/backup";
import { todayKey, addDays } from "@/lib/reviews/dates";
import { occurrenceFor } from "@/lib/mvpStore";
import { METHODS, ROUTINE_STEPS } from "./guide";
import { installDailyRoutine, routineAction } from "./actions";

export function runRoutineSelfTests() {
  const results: { name: string; pass: boolean; detail: string }[] = [];
  const check = (name: string, pass: boolean) => results.push({ name, pass, detail: pass ? "ok" : "failed" });
  const previous = getSnapshot();
  try {
    restoreState(emptyStoreState());
    check("install creates exactly six native actions", installDailyRoutine() === 6 && getSnapshot().nextActions.length === 6);
    const snapshot = JSON.stringify(getSnapshot());
    check("repeated adoption is a no-op", installDailyRoutine() === 0 && JSON.stringify(getSnapshot()) === snapshot);
    const action = routineAction(getSnapshot(), "move")!;
    const day = todayKey();
    check("local anchor avoids UTC-midnight installation bug", action.dueDate === day);
    check("daily recurrence uses canonical rule", action.recurrence?.frequency === "daily" && action.recurrence.interval === 1);
    check("today is completable", completeOccurrence(action.id, day));
    check("double completion is idempotent", !completeOccurrence(action.id, day) && getSnapshot().recurrenceCompletions.length === 1);
    check("tomorrow is separate", occurrenceFor(action, addDays(day, 1), new Map([[action.id, [day]]])) === addDays(day, 1));
    check("no missed-day backlog", occurrenceFor(action, addDays(day, 4), new Map()) === addDays(day, 4));
    uncompleteOccurrence(action.id, day);
    check("checkbox undo removes only occurrence", getSnapshot().recurrenceCompletions.length === 0 && getSnapshot().nextActions.length === 6);
    updateAction(action.id, { title: "My edited walk" });
    cancelAction(action.id);
    installDailyRoutine();
    check("adoption preserves edits and cancellation", routineAction(getSnapshot(), "move")?.title === "My edited walk" && routineAction(getSnapshot(), "move")?.status === "cancelled");
    const reloaded = JSON.parse(JSON.stringify(getSnapshot()));
    restoreState(reloaded);
    check("data survives snapshot restore without duplicates", installDailyRoutine() === 0 && routineAction(getSnapshot(), "move")?.title === "My edited walk");
    restoreState(emptyStoreState());
    check("fresh account does not inherit routine adoption", !routineAction(getSnapshot(), "move"));
    check("all methods have limits and proposed steps", METHODS.every(m => m.steps.length > 0 && m.limits.length > 40));
    check("all source links use HTTPS", METHODS.every(m => m.sources.every(s => s.url.startsWith("https://"))));
    check("spiritual practices do not imply clinical trial evidence", METHODS.filter(m => ["prayer", "silence"].includes(m.id)).every(m => m.sources.length === 0));
    check("each checklist method resolves", ROUTINE_STEPS.every(s => s.methodIds.every(id => METHODS.some(m => m.id === id))));
  } finally { restoreState(previous); }
  return { results, pass: results.every(r => r.pass), total: results.length, passed: results.filter(r => r.pass).length, failed: results.filter(r => !r.pass).length, ms: 0 };
}
