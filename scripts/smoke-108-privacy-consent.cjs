#!/usr/bin/env node
/**
 * LIFEOS-CONSENT — the consent control, in a real browser.
 *
 * ## Why this exists
 *
 * The consent work was asserted at two levels and neither of them was the page.
 * `lib/ai/consent-selftest.ts` drives the store, and `scripts/inject-ai-consent.cjs`
 * drives the real route handlers with the provider boundary instrumented. Both
 * are strong. Neither renders anything, so the surface a person actually uses to
 * make this decision was asserted only through the data attributes its tests
 * assumed it had. That gap is named in this branch's own notes.
 *
 * ## What this can and cannot reach
 *
 * Signed-in state comes from Supabase, which is not configured in a smoke build,
 * so `signedIn` is false here and there is no way to flip it from the browser.
 * That bounds this suite to the SIGNED-OUT, provider-unconfigured path.
 *
 * That is not the leftover case — it is the default every new install and every
 * signed-out visitor lands on, and the one where a mistake is worst: a toggle
 * rendered here would invite a decision the server will not honour, and a
 * control defaulting to "on" would be a lie about what the app does. So those
 * are what this pins.
 *
 * The signed-in branches (`never asked`, `unreadable`, `granted`, `revoked`,
 * mid-save) remain covered by the deterministic store suite alone. This narrows
 * the gap; it does not close it. Closing it needs a configured Supabase project,
 * which is B1/B2 work and not available to a local smoke.
 *
 * Nothing here may throw when a selector is missing — a scenario that cannot
 * find its element records a FAILED assertion, because a crash is not a caught
 * defect.
 */
const { chromium } = require("playwright-core");

const BASE = process.env.BASE || "http://localhost:3111";
const EXEC = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";

const results = [];
let VP = "DESKTOP";
const ok = (name, cond, detail = "") => {
  results.push({ name, pass: !!cond, detail, vp: VP });
  console.log(`${cond ? "  ok  " : "  FAIL"} [${VP}] ${name}${cond ? "" : ` — ${detail}`}`);
};

const count = (page, sel) => page.evaluate((s) => document.querySelectorAll(s).length, sel);
const sectionText = (page) => page.evaluate(() => {
  const s = document.querySelector("[data-ai-consent]");
  return s ? (s.textContent || "").replace(/\s+/g, " ") : "";
});

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  /*
   * Every request the page makes, recorded. The point of this whole feature is
   * that nothing leaves without permission, so "the screen where you grant
   * permission contacts nobody" is worth asserting rather than assuming.
   */
  const offSite = [];
  page.on("request", (r) => {
    const url = r.url();
    if (/^https?:\/\//.test(url) && !/^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(url)) {
      offSite.push(url);
    }
  });

  // ---- 1. the control is on the page at all -----------------------------
  {
    await page.goto(BASE + "/privacy", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1300);
    ok("1.1 the privacy page renders the consent control",
      (await count(page, "[data-ai-consent]")) === 1, `${await count(page, "[data-ai-consent]")} sections`);
    const t = await sectionText(page);
    ok("1.2 …and says plainly that nothing is sent unless it is turned on",
      /never happens unless you turn it on/i.test(t), t.slice(0, 120));
  }

  // ---- 2. signed out: no decision is offered ----------------------------
  {
    ok("2.1 a signed-out visitor is told nothing can be sent",
      (await count(page, "[data-consent-signed-out]")) === 1);
    /*
     * The important one. A toggle here would invite a person to grant something
     * the server refuses anyway (`10.3 the server refuses a signed-out caller
     * regardless of the view`), which is a promise the product cannot keep.
     */
    ok("2.2 …and is offered NO toggle to grant it with",
      (await count(page, "[data-consent-toggle]")) === 0,
      `${await count(page, "[data-consent-toggle]")} toggles rendered while signed out`);
    ok("2.3 …no consent row at all",
      (await count(page, "[data-consent-row]")) === 0);
    /*
     * Read the STATUS copy, not the whole section. The loci list describes what
     * each destination means — "Sent to an outside AI service you authorized" is
     * a definition of that locus, not a report that anyone authorized anything.
     * A section-wide regex matches it and fails on correct copy, which is the
     * same false positive smoke-083's urgency check had to be narrowed for.
     */
    const status = await page.evaluate(() => {
      const s = document.querySelector("[data-ai-consent]");
      if (!s) return "";
      const clone = s.cloneNode(true);
      clone.querySelector("[data-consent-loci]")?.remove();
      return (clone.textContent || "").replace(/\s+/g, " ");
    });
    ok("2.4 …and no status copy claims a choice was already made",
      !/you (have )?(turned this on|allowed|authorised|authorized)/i.test(status),
      status.slice(0, 160));
    ok("2.5 …nor reports an error, because being signed out is not a failure",
      (await count(page, "[data-consent-error]")) === 0 && (await count(page, "[data-consent-unreadable]")) === 0);
  }

  // ---- 3. the three places work can happen ------------------------------
  {
    ok("3.1 the processing loci are listed",
      (await count(page, "[data-consent-loci]")) === 1);
    const loci = await page.evaluate(() => {
      const ul = document.querySelector("[data-consent-loci]");
      return ul ? [...ul.querySelectorAll("li")].map((li) => (li.textContent || "").trim()) : [];
    });
    ok("3.2 …all three of them", loci.length === 3, JSON.stringify(loci));
    ok("3.3 …each distinct, so the three are not one claim in three wordings",
      new Set(loci).size === loci.length, JSON.stringify(loci));
    /*
     * `mockFor` is deterministic but it runs in the handler, so its answer did
     * leave the device even though it reached no provider. The route reports
     * `app-server` for exactly this reason; the page must not round that down to
     * "on your device", which would be the one comforting lie available here.
     */
    ok("3.4 …and none of them calls app-server work 'on your device'",
      !loci.some((l) => /on (your|this) device/i.test(l) && /server/i.test(l)),
      JSON.stringify(loci));
  }

  // ---- 4. the page itself contacts nobody -------------------------------
  {
    ok("4.1 loading the consent screen sent no request off this machine",
      offSite.length === 0, offSite.slice(0, 3).join(" | "));
  }

  // ---- 5. a reload does not invent a choice -----------------------------
  {
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1300);
    ok("5.1 after a reload there is still no toggle",
      (await count(page, "[data-consent-toggle]")) === 0);
    ok("5.2 …and still the signed-out statement",
      (await count(page, "[data-consent-signed-out]")) === 1);
  }

  // ---- 6. a phone ------------------------------------------------------
  {
    VP = "MOBILE";
    const m = await ctx.newPage();
    m.on("pageerror", (e) => errors.push(String(e)));
    await m.setViewportSize({ width: 390, height: 844 });
    await m.goto(BASE + "/privacy", { waitUntil: "domcontentloaded" });
    await m.waitForTimeout(1300);
    ok("6.1 the control renders on a phone",
      (await count(m, "[data-ai-consent]")) === 1);
    ok("6.2 …with no toggle, same as the desktop",
      (await count(m, "[data-consent-toggle]")) === 0);
    ok("6.3 …and the page does not scroll sideways",
      await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await m.close();
    VP = "DESKTOP";
  }

  ok("7 no page errors in any scenario", errors.length === 0, errors.slice(0, 2).join(" | "));

  await ctx.close();
  await browser.close();
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} privacy-consent browser assertions`);
  process.exit(passed === results.length ? 0 : 1);
})();
