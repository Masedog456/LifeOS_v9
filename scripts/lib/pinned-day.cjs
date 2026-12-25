/**
 * A pinned clock for date-sensitive browser suites (F15).
 *
 * THE DEFECT THIS EXISTS TO END
 * -----------------------------
 * Four suites — 081, 082, 084, 098 — built their fixtures with offsets from the
 * real clock and a comment that said "so the fixture always lands inside this
 * week". It does not. In Conqify a week STARTS ON MONDAY and "this week" ends
 * TODAY (`resolveWeekRange("this_week")`, `lib/memory/query.ts`), so the window
 * is one day long on a Monday, two on a Tuesday, and only seven on a Sunday. A
 * fixture that seeds three days of history is therefore inside the window on a
 * Sunday and outside it on a Monday — and the suites went red the night the
 * clock crossed into a Monday, on application code that had not changed.
 *
 * The product was right every time. The suites were asking a question whose
 * answer legitimately depends on what day it is, and then asserting one answer.
 *
 * WHAT THIS DOES
 * --------------
 * Pins the browser's notion of now to one fixed instant, and derives the
 * fixtures' day keys from that same instant, so the page and the fixture always
 * agree and neither depends on the real calendar. The timezone is pinned too:
 * a day key is a LOCAL day, so an unpinned zone would reintroduce the same bug
 * one timezone at a time.
 *
 * The default instant is a SUNDAY, deliberately: that is the day on which "this
 * week" is a full seven days, which is the scenario these suites describe. It
 * is not a day chosen to make them pass — it is the day on which the question
 * they ask has a week's worth of history to answer from.
 *
 * Override with `PIN_DATE` to run the same suite at another instant.
 */

/** Sunday, 20 December 2026 — "this week" is Mon 14th … Sun 20th. */
const DEFAULT_PIN = "2026-12-20T12:00:00.000Z";

const PINNED_ISO = process.env.PIN_DATE || DEFAULT_PIN;
const PINNED = new Date(PINNED_ISO);
if (Number.isNaN(PINNED.getTime())) {
  console.error(`pinned-day: PIN_DATE is not a date: ${PINNED_ISO}`);
  process.exit(2);
}

/**
 * A local day key, offset in whole days from the pinned instant.
 *
 * Computed in UTC because the browser context is pinned to UTC, so this and the
 * application's own `todayKey()` are the same day by construction.
 */
function dayKey(offset = 0) {
  const d = new Date(PINNED.getTime());
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

/** An instant on that day, at a given UTC hour. */
function instantAt(offset = 0, hour = 9) {
  return `${dayKey(offset)}T${String(hour).padStart(2, "0")}:00:00.000Z`;
}

/**
 * The first Monday strictly after the pinned day.
 *
 * Conqify weeks start on Monday, so this is the day on which "this week" is at
 * its SHORTEST — one day. That used to be the day these suites failed on; it is
 * now a day they deliberately test.
 */
function nextMondayKey() {
  const d = new Date(PINNED.getTime());
  do { d.setUTCDate(d.getUTCDate() + 1); } while (d.getUTCDay() !== 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Context options every pinned suite merges in.
 *
 * `timezoneId` is the half of the fix that is easy to forget: the clock can be
 * pinned to the right instant and still land on the wrong DAY in a zone behind
 * or ahead of UTC.
 */
const PINNED_CONTEXT = { timezoneId: "UTC", locale: "en-US" };

/**
 * Pin a page's clock. Must be called before the first navigation.
 *
 * `setFixedTime` fixes what `Date.now()` and `new Date()` return without
 * installing fake timers, so intervals, transitions and React's scheduler keep
 * working normally — which matters, because these suites drive a live page.
 */
async function pinClock(page) {
  await page.clock.setFixedTime(PINNED);
}

/** Pin a page's clock to a specific day key, at midday UTC. */
async function pinClockTo(page, key) {
  await page.clock.setFixedTime(new Date(`${key}T12:00:00.000Z`));
}

module.exports = {
  PINNED, PINNED_ISO, PINNED_CONTEXT, dayKey, instantAt, nextMondayKey, pinClock, pinClockTo,
};
