"use client";

/**
 * External AI consent control (LIFEOS-CONSENT).
 *
 * The surface where a person authorizes — or withdraws — sending their writing
 * to an outside service. It renders `lib/ai/consentStore.ts` and nothing else:
 * no state of its own, no policy, no second opinion about what is allowed.
 *
 * ## What this component is careful about
 *
 * 1. It never shows a switch position the person did not choose. If the read
 *    failed, it says so and renders no switches, rather than defaulting them to
 *    off — an "off" they did not set invites them to turn it "on" believing
 *    they are changing something.
 * 2. It distinguishes "you have not authorized this" from "there is nothing to
 *    authorize". A build with no provider configured cannot send anything
 *    anywhere, and presenting a choice there would be theatre.
 * 3. It names the three places work can happen using the single copy in
 *    `lib/ai/consent.ts`, so this surface cannot describe an external call as
 *    local by writing its own words for it.
 * 4. It does not promise that refusing costs nothing. It says what actually
 *    changes: Conqify answers from its own deterministic reasoning.
 */

import { useEffect } from "react";
import { useAuth } from "@/lib/authStore";
import { refreshConsent, setConsent, useConsent } from "@/lib/ai/consentStore";
import { locusLabel, type ProcessingLocus } from "@/lib/ai/consent";

const LOCI: ProcessingLocus[] = ["on-device", "app-server", "external-provider"];

export default function AiConsentControl() {
  const auth = useAuth();
  const signedIn = auth.configured && !!auth.email;
  const consent = useConsent();

  // Keyed on the email so signing in as somebody else re-reads rather than
  // showing the previous account's answer — the same shape the billing gate
  // uses, for the same reason.
  useEffect(() => {
    if (!signedIn) return;
    void refreshConsent();
  }, [signedIn, auth.email]);

  return (
    <section className="rounded-2xl border border-black/[.06] p-4 dark:border-white/[.08]" data-ai-consent>
      <h2 className="text-sm font-semibold">Outside AI services</h2>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Most of what Conqify does is worked out by plain, repeatable rules — no model involved. A few
        things can be done better by an outside AI service, and that means sending the words you
        wrote to another company. That never happens unless you turn it on here.
      </p>

      <ul className="mt-3 divide-y divide-black/[.05] text-[13px] dark:divide-white/[.06]" data-consent-loci>
        {LOCI.map((l) => (
          <li key={l} className="py-2 text-zinc-500 dark:text-zinc-400">{locusLabel(l)}</li>
        ))}
      </ul>

      {!signedIn && (
        <p className="mt-3 text-[13px] text-zinc-500 dark:text-zinc-400" data-consent-signed-out>
          You’re not signed in, so nothing can be sent to an outside service — Conqify is working
          entirely from its own reasoning. Signing in is what makes this choice available.
        </p>
      )}

      {signedIn && !consent.resolved && (
        <p className="mt-3 text-[13px] text-zinc-500 dark:text-zinc-400">Checking your choices…</p>
      )}

      {signedIn && consent.resolved && !consent.readable && (
        <p className="mt-3 text-[13px] text-amber-700 dark:text-amber-500" data-consent-unreadable>
          We couldn’t check your privacy choices just now, so nothing is being sent to an outside
          service. Your writing is unaffected. Try again in a moment.
        </p>
      )}

      {signedIn && consent.resolved && consent.readable && (
        <div className="mt-3 flex flex-col gap-3">
          <Row
            label="Let an outside AI service help with reading, summarising and reflection"
            help="Sends the text of what you ask about. Turn this off and Conqify answers from its own reasoning instead."
            on={consent.externalAi}
            configured={consent.configured.ai}
            busy={consent.saving}
            testId="consent-ai"
            onChange={(v) => void setConsent({ externalAi: v })}
          />
          <Row
            label="Let an outside service build the search index"
            help="Sends the text being indexed, and gets back numbers used to find related notes. Turn this off and Conqify builds the index itself."
            on={consent.externalEmbeddings}
            configured={consent.configured.embeddings}
            busy={consent.saving}
            testId="consent-embeddings"
            onChange={(v) => void setConsent({ externalEmbeddings: v })}
          />
          {!consent.everAsked && (
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400" data-consent-never-asked>
              You haven’t made this choice yet. Until you do, nothing is sent.
            </p>
          )}
          {consent.revokedAt && !consent.externalAi && !consent.externalEmbeddings && (
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400" data-consent-revoked>
              You turned this off. Nothing has been sent since.
            </p>
          )}
          {consent.error && (
            <p className="text-[12px] text-amber-700 dark:text-amber-500" data-consent-error>{consent.error}</p>
          )}
        </div>
      )}
    </section>
  );
}

function Row({
  label, help, on, configured, busy, testId, onChange,
}: {
  label: string; help: string; on: boolean; configured: boolean; busy: boolean;
  testId: string; onChange: (v: boolean) => void;
}) {
  // A provider that is not configured gets a statement, not a switch. There is
  // no decision to record about a service this build cannot reach.
  if (!configured) {
    return (
      <div className="text-[13px]" data-consent-unavailable={testId}>
        <span className="font-medium text-zinc-800 dark:text-zinc-100">{label}</span>
        <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
          Not available in this version — there is no outside service set up, so nothing can be sent.
        </p>
      </div>
    );
  }
  return (
    <label className="flex items-start gap-3 text-[13px]" data-consent-row={testId}>
      <input
        type="checkbox"
        checked={on}
        disabled={busy}
        onChange={(e) => onChange(e.target.checked)}
        data-consent-toggle={testId}
        className="mt-0.5 h-4 w-4 shrink-0"
      />
      <span>
        <span className="font-medium text-zinc-800 dark:text-zinc-100">{label}</span>
        <br />
        <span className="text-zinc-500 dark:text-zinc-400">{help}</span>
      </span>
    </label>
  );
}
