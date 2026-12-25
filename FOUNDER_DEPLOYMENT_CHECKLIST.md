# LifeOS — Founder-operated deployment checklist

This is the short companion to `V1_DEPLOYMENT_RUNBOOK.md`. The runbook is the full
procedure; this is only **the steps that need you** — your credentials, your accounts, your
two devices, your judgement. Everything on this list was deliberately left undone by the
agent because doing it requires access nobody should delegate.

**Scope note.** Completing this list closes **B1** (production has never been deployed) and
**B2** (two-user isolation unverified live). Those are the two Critical blockers holding
LifeOS at Late Stage 0. Nothing in the repository can close them: they are statements about
a running system, and no local test is a substitute.

**Before you start.** Values never get typed into this file, a commit, a chat, or a PR. Only
names appear here. If a step asks for a key, it goes in the hosting provider's own secrets
UI and nowhere else.

---

## What is already proven locally — do not re-do these

Run once from a clean checkout to confirm the build you are about to deploy is the build
that was tested. All of these pass on the current branch.

| Command | What it establishes | Last result |
|---|---|---|
| `npm test` | 6918 deterministic assertions, 74 suites | PASS |
| `npx tsc --noEmit` | Type soundness | 0 errors |
| `npm run lint` | — | 0 errors, 5 pre-existing warnings |
| `npm run build` | Production build compiles | PASS |
| `npm run audit:security` | Security audit incl. billing, compat, runbook parity | PASS |
| `npm run release:migrations` | **227 checks** on real PostgreSQL 16 + real pgvector, incl. two-user isolation on all 65 tables | PASS |
| `npm run audit:rls` | RLS policy shape | PASS |
| `npm run release:audit` | Release inventory | 17/17 |
| `npm run release:export` | Export/restore round-trip | 14/14 |
| `npm run release:routes` | Route inventory | 25/25 |

The isolation proof in `release:migrations` runs against a throwaway cluster whose
`auth.uid()` is a **stand-in** for Supabase's. It is a strong floor. It is not step 6 below,
and it does not close B2.

---

## 1 — Supabase project

- [ ] Create the project. Record the project URL and the **anon** key.
- [ ] Confirm you have the **service-role** key but do **not** put it in the frontend
      environment. It is read by the Stripe webhook alone (runbook §28).
- [ ] Note which region. Cross-device sync latency is felt, not measured, so pick the one
      nearest you.

**Evidence to record:** project ref, region, date.

## 2 — Migrations, in repository order

The chain is `supabase/migrations/0001_…` through `0048_…` — 48 files. Derive the list;
never retype a range (runbook §78 exists because a retyped range went stale once).

- [ ] Apply **every** migration production has not yet applied, **in filename order**.
- [ ] Database first, frontend second. Never the reverse (runbook §147).

**Evidence to record:** the highest migration applied, and the output of the parity check below.

## 3 — Schema parity

- [ ] In the Supabase SQL editor, run `select public.app_schema_contract();`
- [ ] Compare the returned capability generation against the repository's `CLIENT_CONTRACT`.

Two different things, and the runbook is explicit about not conflating them:

- **Operational migration parity** — was the whole canonical chain applied? Only step 2 and
  your own records answer this. The contract function does **not**.
- **Runtime capability compatibility** — does the server expose what this client needs? This
  is what the contract answers, and what the app enforces at runtime.

> If this RPC errors, that does **not** mean a consent grant or any other row was revoked.
> A missing or stale function is one possible cause among several — a function cache that
> has not refreshed is a common and harmless one. Diagnose before concluding anything.

**Evidence to record:** the contract generation returned, and the `CLIENT_CONTRACT` it was
compared against.

## 4 — Environment variables (names only)

Set in the hosting project, Production scope. Full table in runbook §9.

Public (safe in the browser bundle):
- [ ] `NEXT_PUBLIC_SUPABASE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the **anon** key, never the service role
- [ ] `NEXT_PUBLIC_APP_VERSION`, `NEXT_PUBLIC_BUILD_ID` *(optional)*

Must be **absent**:
- [ ] `LIFEOS_ENABLE_DEV_ROUTES` — unset in production; it exposes `/dev` routes
- [ ] `NEXT_PUBLIC_REQUIRE_PAID_ACCESS` — unset means no paywall, the right default for a beta
- [ ] `NEXT_PUBLIC_ANTHROPIC_API_KEY` and `NEXT_PUBLIC_EMBEDDING_API_KEY` — **never set
      these.** Any `NEXT_PUBLIC_*` value is compiled into the browser bundle, so a key there
      is published to every visitor. A selftest asserts they are absent from the build
      environment, but it cannot see your hosting provider's settings. Only you can confirm this.

Server-side secrets, billing only, and only when you turn billing on:
- [ ] `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_ANNUAL`

**Evidence to record:** that each name above was set or confirmed absent. No values.

## 5 — Deploy and verify the build

- [ ] Deploy. Framework preset Next.js, `npm run build`, Node 20+.
- [ ] `npm run beta:smoke` against the deployed URL.

This is 14/15 locally — the fifteenth check is HSTS, which cannot be verified over
localhost. Against real HTTPS it should be **15/15**. Security headers come from
`middleware.ts`; no provider header config is needed.

**Evidence to record:** deployed URL, commit SHA, smoke result.

## 6 — Two-account isolation *(this is B2)*

Two real accounts against live auth. Use two disposable addresses you control — never a real
user's.

- [ ] Sign in as account A. Create one distinctive record in each of: an action, a note, a
      belief, a journal entry.
- [ ] Sign out fully. Sign in as account B **in a different browser profile**, not a tab.
- [ ] Confirm **none** of A's records are visible anywhere: Today, search, the command
      palette, every list.
- [ ] As B, attempt to reach one of A's records by direct URL using its id. Expect nothing.
- [ ] Create a record as B. Return to A and confirm B's record is invisible to A.
- [ ] Export as B (step 8) and confirm the file contains **no** row belonging to A.

**Evidence to record:** date, both account identifiers, and an explicit statement per
direction. "Looks right" is not evidence; name what you checked.

## 7 — Cross-device synchronisation

- [ ] Sign in as the same account on a second device.
- [ ] Create a record on device 1; confirm it appears on device 2.
- [ ] Go offline on device 2, edit the same record on both, come back online.
- [ ] Confirm the conflict is surfaced rather than silently resolved, and that **neither**
      edit is lost. Only `next_actions` and `notes` have trigger-enforced version guards; the
      rest resolve by arrival order, so this step is where that limitation becomes visible.

**Evidence to record:** which record, which direction, and what the conflict UI did.

## 8 — Export and restoration

- [ ] Export a full backup from the running production app.
- [ ] Import it into a **fresh** disposable account.
- [ ] Confirm the restored workspace matches: counts per domain, and a spot-check of content.

**Evidence to record:** domain counts before and after.

## 9 — Deletion — disposable accounts only

- [ ] Using a **disposable** account created for this purpose and nothing else, run account
      deletion end to end.
- [ ] Confirm in Supabase that the rows are gone, not merely hidden.
- [ ] Confirm no orphaned credential or integration row survives.

> Never run this against your own account or any real user's. The migration rehearsal already
> proves cascade behaviour locally (`068: deleting the user removes …`); this step exists to
> confirm the live wiring, not the SQL.

## 10 — Rollback rehearsal

- [ ] Confirm you can roll the **frontend** back to the previous deployment, and that you
      know this does **not** roll back the database (runbook §289).
- [ ] Write down, before you need it, what you would do if a migration has to be undone.
      Forward-only is the current posture; know its limits while calm.

**Evidence to record:** that a frontend rollback was performed and the app still loaded.

---

## When you are done

Record the results in `FOUNDER_TO_MARKET_READINESS.md` §16 as a change-log row, and move B1
and B2 to the §4 resolved ledger with the date and the evidence — not before. If any step
fails, that is the finding; the stage does not advance on partial completion.

Steps 6 through 9 create and destroy real accounts and real rows. Nothing in this repository
should ever do them on your behalf.
