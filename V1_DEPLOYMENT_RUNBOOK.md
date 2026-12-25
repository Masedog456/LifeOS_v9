# LifeOS V1 — Deployment Runbook

> Provisional draft pending Product Owner sign-off. Contains **no real secrets**.

This runbook deploys the Version 1 release candidate (`v1.0.0-rc1`) to Vercel
with an optional Supabase backend. It is written so another person can reproduce
the release.

## Required environment variables

Names only — never commit values. See `.env.example`.

| Variable | Scope | Required | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | optional | Supabase project URL for cloud sync. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | optional | Supabase **anon** key (RLS-protected). Never the service role. |
| `NEXT_PUBLIC_APP_VERSION` | public | optional | Overrides the version shown in diagnostics/exports (defaults to `1.0.0-rc1`). |
| `NEXT_PUBLIC_BUILD_ID` | public | optional | Build identifier shown in diagnostics. |
| `LIFEOS_ENABLE_DEV_ROUTES` | server | optional | **Must be unset/absent in production** — exposes `/dev` test routes only when `=1` in non-production. |
| `STRIPE_SECRET_KEY` | server | billing | **Secret.** Stripe API key. Sandbox first; live only after sandbox verification passes. |
| `STRIPE_WEBHOOK_SECRET` | server | billing | **Secret.** Signing secret of the webhook endpoint below. |
| `STRIPE_PRICE_MONTHLY` | server | billing | Recurring price id for $9/month. Not a secret; kept server-side so the browser never names a price. |
| `STRIPE_PRICE_ANNUAL` | server | billing | Recurring price id for $79/year. |
| `SUPABASE_SERVICE_ROLE_KEY` | server | billing | **Secret.** Used by the Stripe webhook alone — see the note below. |
| `APP_URL` | server | optional | Absolute origin for Stripe return URLs. Defaults to the request's own origin. |
| `NEXT_PUBLIC_REQUIRE_PAID_ACCESS` | public | optional | `"true"` engages the paid-access gate. **Unset = no paywall**, which is the safe default for an existing beta. |
| `ANTHROPIC_API_KEY` | server | optional | **Secret.** Enables the external AI path. Unset = every AI task is served by its deterministic counterpart. |
| `ANTHROPIC_MODEL` | server | optional | Model id for the AI route. Not a secret. |
| `EMBEDDING_PROVIDER_URL` | server | optional | Any OpenAI-compatible `/embeddings` endpoint. Unset = the built-in local lexical embedder. |
| `EMBEDDING_API_KEY` | server | optional | **Secret.** Credential for the above. |
| `EMBEDDING_MODEL` | server | optional | Embedding model id. **Changing it invalidates existing vectors** — see below. |
| `EMBEDDING_DIMENSIONS` | server | optional | Expected vector width. |

These seven were missing from this table until LIFEOS-CONSENT, while
`.env.example` has documented them since LIFEOS-015. The omission mattered more
after consent landed, because **whether these keys are set now changes what a
person is asked**: with none of them set there is no outside service to
authorize, and the Privacy Center says so rather than offering a switch that
could do nothing.

Setting `ANTHROPIC_API_KEY` or the three `EMBEDDING_*` variables does **not** by
itself send anything anywhere. Each external call additionally requires that the
signed-in person has authorized that processor, which the server checks against
`public.ai_consent` on every request. See "External AI consent" below.

### The service-role key (changed in LIFEOS-BILLING)

This runbook previously said the service-role key is *never* used by the app.
That is no longer true, and the reason is worth stating rather than quietly
editing: a Stripe webhook arrives from Stripe's servers with no user session,
and it must write the one table the user is forbidden to write. No RLS policy
can express that, so the write needs a privileged connection.

It is contained rather than trusted:

- read only by modules carrying `import "server-only"`, which makes a client
  import a **build error**, not a leak;
- used only by `lib/billing/store.ts` and the three billing API routes;
- limited at the database to two functions granted to `service_role`
  (migration 0048).

`npm run audit:secrets` still forbids the key anywhere a browser could reach,
and `npm run audit:billing` asserts the containment on every run. **Set it in
the server scope only. It must never appear as a `NEXT_PUBLIC_` variable.**

Billing is entirely optional: with the Stripe variables blank, checkout, the
portal and the webhook report themselves unavailable and the gate stands down.

### Stripe webhook endpoint

Register `https://<your-domain>/api/billing/webhook` in the Stripe dashboard
and subscribe it to `checkout.session.completed`,
`customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`.
Copy that endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`. Full detail
in `BILLING.md`.

## Vercel configuration

- Framework preset: Next.js. Build command `npm run build`; output is the Next
  `.next` directory. Node 20+.
- Set the public env vars above in the Vercel project (Production scope). Do
  **not** set `LIFEOS_ENABLE_DEV_ROUTES` in production.
- Security headers are emitted by the app middleware (`middleware.ts` +
  `lib/security/headers.ts`) — no extra Vercel header config is required.

## Supabase configuration

- Create a Supabase project; note the URL and **anon** key (public).
- Apply **every canonical migration the production database has not yet applied,
  in repository order**, then verify parity (below).
- Row Level Security is defined by the migrations themselves; every user-owned
  table enables RLS with `auth.uid()`-scoped policies. Verify with
  `npm run audit:rls` and `npm run release:migrations`.

### External AI consent (migration 0049)

`public.ai_consent` holds, per account, whether that person has authorized
sending their writing to an outside AI service and to an outside embedding
service — two separate answers, not one.

What an operator needs to know, and nothing more:

- **Nothing is sent without a positive answer.** The server reads the row
  itself, through the caller's own session, before every external request.
  Missing, unreadable, never-answered and withdrawn all resolve to no, and the
  request is served by the deterministic path instead. The browser cannot
  assert consent; it is not an input to the decision.
- **A deployment with no provider keys asks nobody for anything.** The gate
  short-circuits before it reads the database.
- **Withdrawal is a flag, not a deletion.** The table grants no DELETE, so a
  person who turns it off leaves a dated record that they did. Account deletion
  removes the row through the existing user cascade.
- **Nothing to configure.** There is no dashboard setting, no feature flag and
  no default to choose. Applying the migration is the whole of it.

Verified by `npm run audit:consent` (51 assertions against the real route
handlers with the provider stubbed at the socket) and by the `0049:` block of
`npm run release:migrations` (8 assertions against a real cluster, including
two-account isolation and the account-deletion cascade).

#### Order of operations, and what each wrong order costs

1. **Apply `0049_ai_consent.sql`.** Database first, as for every migration.
2. **Deploy the application.**
3. **Only then** set `ANTHROPIC_API_KEY` / `EMBEDDING_API_KEY`, if they are not
   already set.

The migration is additive and inert to code that does not know about it, so
step 1 is safe to perform at any time, including well before step 2.

**If the app is deployed before the migration is applied,** the gate queries a
table that is not there. A failed read is never read as "no consent recorded" —
it resolves to `unreadable`, which refuses (`lib/ai/consent-server.ts:119`,
asserted by `2.6 a read that FAILED refuses` and `5.1 a failed read does NOT
fall back to the last known yes`). External AI and embeddings are declined and
the deterministic local path serves instead. The result is a degraded feature,
not an unsafe one: no request leaves, and nobody's writing is exposed. Apply the
migration and the gate starts working on the next request, with no restart.

**The one genuinely unsafe combination is the reverse:** provider keys set while
a build that *predates the gate* is still serving. Such a build has no gate to
consult — it calls the provider because that is all it knows how to do. The
migration's presence changes nothing for it. This is why step 3 is last, and why
the rollback rule below is not optional.

#### Rolling back

- **Rolling the frontend back to a pre-consent build while provider keys are set
  sends unconsented data.** Remove `ANTHROPIC_API_KEY` and `EMBEDDING_API_KEY`
  **first**, then roll back. With no key configured the gate short-circuits and
  no external request is possible from any build, old or new.
- **The migration needs no rollback.** `public.ai_consent` is additive, is read
  only by code that knows it exists, and is harmless to older code. Dropping it
  would destroy the dated record of who withdrew consent and when — the one
  thing a person's withdrawal leaves behind — so it is not a rollback step. If
  the table must go, treat it as data deletion and not as a deploy operation.
- Rolling back the frontend alone leaves the table in place and consent intact.
  Re-deploying forward needs nothing re-applied.

**If you change `EMBEDDING_MODEL`,** existing vectors were produced by the old
one and are not comparable with new ones. LifeOS handles this rather than
silently mixing them: retrieval only considers vectors whose model matches the
query's, and the index treats a model change as staleness, so affected items
re-embed. The visible consequence is that semantic recall is reduced to the
deterministic lexical path until re-indexing completes — nothing is corrupted
and nothing is lost, but do not change the model on the morning of a release.

## Migrations — derive the chain, never retype it

This instruction went stale once: it named a range ending at `0031` while the
repository had already reached 47. A deployment run from it would have left production **sixteen migrations
behind the build**. So the rule is procedural, not numeric:

> Apply every canonical migration not yet present in production, in repository
> order, and verify that production reaches the repository's head before the
> frontend is deployed.

Derive the current chain rather than trusting this document:

```
ls supabase/migrations/*.sql | sort     # canonical order IS filename order
npm run audit:runbook                   # head, count, fix slot, and doc parity
```

*Current as of LIFEOS-CONSENT (2026-12-18): **49** migrations, head
`0049_ai_consent.sql`.* That is an audit **result**, not a deployment constant —
re-derive it on every release. This line has been stale twice (at `0031`, and
again at `0047` while the chain had reached `0048`), which is why the procedure
above does not depend on it.

Ordering and safety properties, all verified by `npm run release:migrations`
(229/229 against Postgres 16.15 + pgvector 0.6.0, run 2026-12-18):

- strictly ascending by filename; dense `0001..N` with no gaps or duplicates
- `CREATE TABLE IF NOT EXISTS` throughout; policies use `DROP POLICY IF EXISTS`
  + `CREATE POLICY` — the chain is **idempotent** and safe to re-run in full
- no destructive DDL anywhere in the chain
- every user-owned table enables RLS with `auth.uid()`-scoped policies

Apply via the Supabase SQL editor or the Supabase CLI. Because the chain is
idempotent, re-running it in full is the safest way to reach parity when the
applied set is uncertain.

### The next migration number

Derive it; do not read a number out of prose. The next slot is **head + 1**, and
the single permitted unplanned addition is named by
`ALLOWED_RELEASE_FIX_MIGRATION` in `lib/release/migrations.ts`.
`npm run audit:runbook` fails if that constant is not head + 1, and
`npm run release:audit` rejects any migration beyond the head except that one.

## Pre-deploy checks

```
npm run lint && npx tsc --noEmit && npm run build
npm run audit:runbook           # migration head/slot parity + doc drift  ← gate
npm run audit:compat            # runtime schema gating, proved end to end ← gate
npm run audit:security          # runbook + compat + rls + secrets + routes + auth + deps
npm run release:audit           # schema/version/inventory
npm run release:migrations      # Postgres rehearsal (local, needs pgvector)
npm run release:export          # export/restore verification
```

`audit:runbook` is a **hard gate**: it fails the release if the migration chain,
the build's declared head, the release-fix slot, or this document disagree.

`audit:compat` is the other: it builds the deterministic harnesses and runs the
94 assertions that prove the runtime schema gate actually holds a write back
(*The runtime backstop* below). It exists because that proof had been written and
then left unrunnable, which is how this runbook came to carry a "known gap" that
was not real.

Neither needs a database or credentials, so both run in CI on every PR.

The rehearsal requires the `vector` extension (migration `0010`). On Debian/
Ubuntu: `apt-get install -y postgresql-16-pgvector`. Supabase provides it
natively.

## Deploy steps — database first, frontend second

The order matters. The build ships a declared schema head; if the database is
behind it, writes are gated and sync is paused (see *Schema parity* below), so
the database must reach parity **before** the frontend that expects it.

1. **Back up / confirm recovery.** See `BACKUP_AND_RECOVERY.md`. Do this before
   any migration, not after.
2. **Inspect production migration state.** Establish which migrations are
   already applied. Because the chain is idempotent, re-running it in full is
   acceptable and is the safest option when the applied set is uncertain.
3. **Apply pending migrations** in repository order.
4. **Verify schema parity** (next section). Do not proceed on a failure.
5. **Configure the production environment** — public env vars in the Vercel
   project; `LIFEOS_ENABLE_DEV_ROUTES` must be **absent**.
6. **Merge the release PR to `main`** (do **not** tag yet) and trigger the Vercel
   production deployment from `main`. Wait for the build to succeed.
7. **Run acceptance**: post-deploy checks below, then the smoke, auth and
   **two-user isolation** matrices in `FOUNDER_TO_MARKET_READINESS.md` §10.

## Schema parity — what can and cannot be verified

**There is no migration ledger in this database, by design.**
`public.app_schema_contract()` (migration `0046`) reports *capabilities*, not a
version number — its own comment says "never the migration ledger". Do not add
one: a second copy of a client constant is the mistake that contract was written
to replace.

That makes parity verification capability-based:

```
-- against production, after applying migrations
select public.app_schema_contract();
```

Confirm the reported `contract` equals **`CLIENT_CONTRACT`** in
`lib/sync/contract.ts`, and that the capability keys the head migration publishes
are all present. Derive both rather than reading them here:

```
grep "export const CLIENT_CONTRACT" lib/sync/contract.ts
grep -nE "'contract',|'[a-z_]+', [0-9]+" $(ls supabase/migrations/*.sql | tail -1)
```

*Current as of `9b2cb8f` (2026-09-12): `contract: 3`, capabilities
`guarded_notes` 2, `guarded_next_actions` 2, `goal_horizons` 1.* Written in the
guarded form deliberately: `npm run audit:runbook` reads that number and fails
the build if it stops matching `CLIENT_CONTRACT`, so this snapshot cannot go
stale silently the way the instruction above it did.

The values are literals written *inside* each migration, so the database cannot
claim a capability it did not apply. That is exactly why the number matters: a
database stopped one migration short of the head reports the PREVIOUS
generation and omits that migration's capability.
`scripts/migration-rehearsal.mjs` §5 proves this on real Postgres — it applies
the chain to the second-to-last migration, records what the database advertises,
then applies the head and watches the generation rise in the same step the
columns arrive.

> **This instruction was itself wrong once.** It named the previous generation —
> the signature of a database one migration BEHIND the head — which would have
> certified an under-migrated production as correct. Confirm against
> `CLIENT_CONTRACT`, never against a number copied into prose.
> `npm run audit:runbook` now fails if this document names one at all.

> **Trap — read this.** `/security` (Diagnostics) shows a **Migration version**
> row, but that number is `EXPECTED_MIGRATION_VERSION` from the **build**, not
> from the database. It tells you what this app expects, never what production
> has. It is not parity evidence.
>
> The rows beneath it are a different matter: **Compatibility**, and the schema
> contract block in the downloaded report, *are* derived from what the deployed
> database answered. They are a useful confirmation after the fact — read them
> on a real session against production — but they report one browser's view, so
> the query above remains the check you run.

### The runtime backstop, and why it does not replace the check above

There **is** a runtime gate, and it fires. A note in an earlier revision of this
runbook said there was not; that note was wrong, and this section replaces it.

The path is `public.app_schema_contract()` → `loadSchemaContract()` →
`probeCompatibility()` → `evaluateContract()` → `compat.gatedDomains`, which the
flush loop in `lib/persistence.ts` applies to the dirty set **before** the push.
The database is asked once at session acquisition — before any incompatible
write can be attempted — and again on an explicit retry or after a failure whose
shape suggests the schema moved. A domain the deployed database cannot support
is never attempted, stays dirty, and therefore cannot be reported as synced; the
person is told their work is safe on this device, and it flushes by itself once
the database catches up. `npm run audit:compat` proves this end to end.

**What it does not cover, which is why step 4 is still mandatory:**

- It holds back only the domains that declare a capability requirement in
  `DOMAIN_CAPABILITY_REQUIREMENTS`. That is a deliberate blast radius, not full
  coverage — a missing migration that adds no *client-visible capability* raises
  no generation and gates nothing.
- It is a client-side check of what the server *advertises*. It does not verify
  that RLS policies, grants, indexes or column types actually match; the
  advertised capability is a literal written inside a migration, so it proves
  that migration ran, not that the schema is otherwise sound.
- It degrades to "hold the guarded domains" when the contract cannot be read. It
  cannot distinguish an under-migrated database from an unreachable one, and it
  is not designed to.

So the runtime gate protects **users** from a half-deployed database. The
capability query in step 4 is what tells **you** whether the deployment is
finished. Skipping it because "the app would catch it" is skipping the check the
app cannot perform.

> **Do not add a migration-version table to close the gaps above.** A second
> copy of a client constant is the mistake `app_schema_contract()` was written to
> replace. The gaps are the honest limits of a capability contract, not symptoms
> of a missing ledger.
>
> The "known gap" this section replaces came from re-running
> `scripts/audit-077-f3.cjs` — a diagnostic of a defect that had already been
> repaired, which by design still prints that defect — and reading its output as
> a present-tense measurement. It now prints a banner saying so. The lesson
> generalises past this document: **before recording a protection as missing,
> run the thing that would prove it present.** Here that is
> `npm run audit:compat`, which exists because it previously could not be run.

## Post-deploy checks

1. `curl -sD - <URL>/today -o /dev/null` — confirm CSP (no `unsafe-eval`), HSTS,
   Referrer-Policy, Permissions-Policy, `X-Content-Type-Options: nosniff`,
   `X-Frame-Options: DENY`.
2. Confirm `<URL>/dev/cohesion-tests` returns **404** (dev routes excluded).
3. Open `/security` (Diagnostics) — confirm the app version and build. Note that
   the migration version shown is the **build's** expectation, not the
   database's; parity is proven by the capability query above.
4. Run the 22-step production smoke test (`SmokeTestGuide` / Feature 31) with a
   disposable account.
5. Verify the auth callback works and HTTPS is enforced.

## Health checks

- Public: the app shell and `/today` render.
- Authenticated: Diagnostics reports versions, sync state, pending mutations,
  conflicts — all sanitized.

## Rollback — frontend and database are not the same operation

See `V1_ROLLBACK_REPORT.md`.

**Frontend rollback is routine.** In Vercel, **Promote** the previous
deployment. A rolled-back build must still run against the *upgraded* schema,
and it does: the chain is additive, and clients are supported from
`MIN_SUPPORTED_MIGRATION_VERSION` (currently **20**, read from
`lib/release/versions.ts`) up to the head. Rolling the frontend back does not
roll the database back, and must not be expected to.

**Database rollback is not routine and is not automated.**

- Applied migrations are **not** casually reversed. The chain contains no
  destructive DDL precisely so that forward-only is viable.
- A data-destructive migration would need its own reviewed, rehearsed reversal
  plan written *before* it is applied. None exists in the current chain.
- Recovery from a bad schema state is **restore from backup**, not a down
  migration — which is why step 1 of the deploy order is the backup.
- Rehearse recovery against disposable data, never against production.

## Cache invalidation

Vercel invalidates the CDN on each deployment. Static assets are content-hashed;
no manual purge is required for a standard deploy.

## Incident escalation

See `INCIDENT_RESPONSE.md`. Collect the sanitized diagnostic report; it contains
no record contents or secrets.

## Tag / release creation

Only after **all** gates pass (including the credentialed manual checks in
`V1_ACCEPTANCE_REPORT.md`):

```
git tag -a v1.0.0-rc1 -m "LifeOS Version 1 Release Candidate"
git push origin v1.0.0-rc1
```

Then create a GitHub **prerelease** from the tag, attach `V1_RELEASE_NOTES.md`,
and record the commit SHA and the migration head derived by `npm run audit:runbook`. If the environment
cannot push tags, create the tag via the GitHub UI (Releases → Draft a new
release → choose `v1.0.0-rc1` → mark as prerelease) and verify the tag appears on
the remote.
