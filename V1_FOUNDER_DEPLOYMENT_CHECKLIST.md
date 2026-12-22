# Conqify — Founder-Operated Deployment Checklist

**For: Mason. Status: prepared, not executed. Nothing in this document has been
run against production, and nothing in it should be run by an agent.**

This exists because two Stage-1 blockers cannot be closed from a development
container:

- **B1 — production deployment.** Never performed. No deployment exists.
- **B2 — live two-account isolation.** Unverified against a real Supabase
  project with two real accounts.

Everything that *could* be verified without your credentials has been, and is
listed in `FOUNDER_TO_MARKET_READINESS.md` with the command that proves it.
What is left is the part that needs you: a Vercel project, a Supabase project,
and two email addresses. This document is the shortest honest path through it.

**Read this first:**

- No step here provisions a paid resource. Vercel Hobby and Supabase Free are
  enough for everything below. Where a step would cost money, it says so and
  stops.
- Step 8 (deletion) uses **disposable test accounts only**. Never run it
  against your own account. It is irreversible.
- Every variable is named. **No values appear anywhere in this repository**,
  and none should be pasted into a chat, an issue or a commit.
- If a step fails, stop at that step. The later steps assume the earlier ones
  passed, and a deployment half-done is worse than one not started.

---

## 0. Before you begin — what to have open

| Thing | Where | Why |
|---|---|---|
| Supabase project | supabase.com → new project (Free tier) | Database, auth, RLS |
| Vercel project | vercel.com → import this repository | Hosting |
| Two email addresses | Anything you can receive mail at | Isolation testing (step 7) |
| Two more, disposable | A throwaway provider | Deletion testing (step 8) |

Pick a region close to you for Supabase. Write down nothing but the project
URL; the keys go straight into Vercel.

---

## 1. Environment variables — names only

Set these in **Vercel → Project → Settings → Environment Variables**, scope
**Production**. Values come from the Supabase dashboard
(Project Settings → API).

**Minimum for a working deployment with sync:**

| Name | Scope | Value comes from |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase → anon public key |

That is genuinely all. Everything else is optional and every one of them is
safe to leave blank — the product degrades to a deterministic path rather than
breaking.

**Must be ABSENT in production:**

| Name | Why |
|---|---|
| `LIFEOS_ENABLE_DEV_ROUTES` | Exposes `/dev` test surfaces. Do not set it. |

**Optional — outside AI services.** Leave blank for launch. With these blank,
the Privacy Center tells people plainly that there is no outside service set up
and offers no switch, which is the most defensible state to launch in.

| Name | Scope | Note |
|---|---|---|
| `ANTHROPIC_API_KEY` | Server | Secret. Spends money per request. |
| `ANTHROPIC_MODEL` | Server | Not a secret. |
| `EMBEDDING_PROVIDER_URL` | Server | Any OpenAI-compatible `/embeddings` endpoint. |
| `EMBEDDING_API_KEY` | Server | Secret. |
| `EMBEDDING_MODEL` | Server | Changing it later re-indexes; see the runbook. |
| `EMBEDDING_DIMENSIONS` | Server | Not a secret. |

**Optional — billing.** Leave blank for launch. Blank means checkout, the
portal and the webhook all report themselves unavailable and no paywall exists.

| Name | Scope |
|---|---|
| `STRIPE_SECRET_KEY` | Server, secret |
| `STRIPE_WEBHOOK_SECRET` | Server, secret |
| `STRIPE_PRICE_MONTHLY` | Server |
| `STRIPE_PRICE_ANNUAL` | Server |
| `SUPABASE_SERVICE_ROLE_KEY` | Server, secret — **never** `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_REQUIRE_PAID_ACCESS` | Public — anything but `"true"` = no paywall |
| `APP_URL` | Server |

**Optional — other.**

| Name | Scope |
|---|---|
| `NEXT_PUBLIC_APP_VERSION` | Public |
| `NEXT_PUBLIC_BUILD_ID` | Public |
| `NEXT_PUBLIC_FEEDBACK_URL` | Public |

☐ `NEXT_PUBLIC_SUPABASE_URL` set
☐ `NEXT_PUBLIC_SUPABASE_ANON_KEY` set
☐ `SUPABASE_SERVICE_ROLE_KEY` is **not** set with a `NEXT_PUBLIC_` prefix
☐ `LIFEOS_ENABLE_DEV_ROUTES` is absent

---

## 2. Database migrations — the order

**The order is filename order. There is nothing to decide.**

Get the list from the repository rather than from this document — this document
has been stale about it twice before:

```
ls supabase/migrations/*.sql | sort
```

As of this writing that is **49 files, `0001_…` through `0049_ai_consent.sql`**.
Re-derive it; do not trust the number.

**How to apply:** Supabase dashboard → SQL Editor. Paste each file's contents
in order and run it. Or, with the Supabase CLI linked to the project,
`supabase db push`.

The chain is idempotent — every table is `CREATE TABLE IF NOT EXISTS`, every
policy is `DROP POLICY IF EXISTS` then `CREATE POLICY`, and there is no
destructive DDL anywhere in it. **Running the whole chain from `0001` is
therefore the safest thing to do, and is the right move whenever you are
unsure what has already been applied.** This is rehearsed on every CI run
against a real Postgres 16 cluster (`npm run release:migrations`, 229 checks,
including applying the chain three times in a row and asserting the result is
identical).

One prerequisite: migration `0010` creates the `vector` extension. On Supabase
this works out of the box. If it errors, enable **pgvector** under Database →
Extensions first, then re-run.

☐ Every migration applied, in filename order
☐ No errors, or the chain re-run cleanly after enabling pgvector

---

## 3. Schema compatibility — verify before deploying the frontend

Run this in the Supabase SQL Editor:

```sql
select public.app_schema_contract();
```

**What you should see:** a JSON object whose `contract` is `3`, with a
`capabilities` object containing at least `guarded_notes`, `guarded_next_actions`
and `goal_horizons`.

**What it means — and does not mean.** This is a *capability contract*: the
database stating which features it can support. It is **not** a migration
ledger. A matching `contract: 3` does not prove every migration was applied; it
proves the ones that advertise capabilities were. Those are two different
questions and neither substitutes for the other:

- *Did the whole chain get applied?* → step 2, and your own record of it.
- *Can the app safely talk to this database?* → this query, and the runtime
  gate below.

**There is also a runtime backstop, and it works.** The app reads this same
function at sign-in and on reconnect, and refuses to push any domain whose
capability the database does not advertise — the data stays on the device,
marked unsynced, and the app does not claim to have synced it. It is proved
end-to-end by `npm run audit:compat` (67 assertions). It does not replace this
manual check, because it answers the capability question and not the migration
question.

☐ `app_schema_contract()` returns `contract: 3`
☐ `capabilities` includes `guarded_notes`, `guarded_next_actions`, `goal_horizons`

---

## 4. Authentication configuration

Conqify uses **passwordless email (magic link)**. There are no passwords and no
anonymous accounts, by design — private data is never synced until a durable,
email-verified identity exists.

In **Supabase → Authentication**:

☐ **Providers → Email** is enabled
☐ **Providers → Anonymous sign-ins** is **disabled** (it must stay off)
☐ **URL Configuration → Site URL** = your production origin, e.g.
  `https://app.conqify.com`
☐ **URL Configuration → Redirect URLs** includes that same origin
☐ **Email templates → Magic Link** — send yourself one and confirm it arrives

The Site URL being wrong is the single most common cause of "the link in my
email goes to localhost". Check it before anything else if sign-in misbehaves.

☐ A magic link sent to your own address arrives and signs you in

---

## 5. Production build validation

Before deploying, from a clean checkout of the branch you intend to ship:

```
npm ci
npm run lint
npx tsc --noEmit
npm run build
npm test
npm run audit:security
npm run release:audit
npm run release:export
```

Every one of these runs with no credentials and no database, and every one of
them is also a required CI job — so if CI is green on the commit you are
deploying, you do not need to run them again locally. Check the commit's checks
on GitHub instead.

`npm run release:migrations` needs a local Postgres with pgvector and is
therefore the one gate that does not run from a plain checkout. CI runs it.

☐ CI green on the exact commit being deployed
☐ Vercel build succeeded
☐ The deployed URL loads and shows the Today surface

---

## 6. Cross-device synchronization

With sign-in working on the deployed URL:

☐ Sign in on your laptop. Capture something — "Call the dentist Friday".
☐ Sign in **as the same account** on your phone.
☐ The capture appears. (It may take a few seconds; it is not instant.)
☐ Change it on the phone. The laptop reflects the change.
☐ Put the phone in airplane mode. Capture two more things.
☐ Turn airplane mode off. Both reach the laptop, and nothing was lost.
☐ The sync indicator never says "Synced" while something is still queued.

That last one matters more than it looks. A false "Synced" is the specific
failure this product has been hardened against twice; if you ever see it,
stop and report it rather than working around it.

---

## 7. Two-account isolation — B2

**This is the blocker. Nothing else on this list is as important.**

Use two real email addresses. Do this on one device, signing out between.

☐ Sign in as **A**. Create: a note, a next action, a goal, a journal entry.
  Write something distinctive in each — "A-ONLY-7f3" or similar.
☐ Sign out. Confirm the app still works signed out, with A's data still
  visible locally (this is correct — Conqify is local-first and sign-out is not
  a wipe).
☐ **Reset local data** (Privacy → Diagnostics, or a fresh private window).
☐ Sign in as **B**. Create B's own distinctive records.
☐ **Search for A's distinctive string as B. Nothing should match.**
☐ Export B's data (Privacy → Export my data). Open the archive. **A's string
  must not appear anywhere in it.**
☐ Sign out, reset local data, sign back in as **A**. A's records return and
  B's are absent.

Then, in the Supabase SQL Editor, confirm it at the database rather than in the
UI:

```sql
-- Should return one row per user, never rows belonging to someone else.
select user_id, count(*) from public.notes group by user_id;
select user_id, count(*) from public.next_actions group by user_id;
select user_id, count(*) from public.ai_consent group by user_id;
```

The SQL Editor runs as a privileged role and therefore sees everything — that
is expected and is not a finding. What you are checking is that each row has
the *right* owner.

☐ No record of A's is owned by B, or the reverse
☐ B's export contains nothing of A's

If any part of this fails, **stop and do not invite anyone else**. Isolation is
enforced by RLS policies that are rehearsed against a real cluster on every CI
run, so a failure here means the policies did not reach this database — most
likely a migration that did not apply.

---

## 8. Export and restoration

☐ Privacy → Export my data. The archive downloads.
☐ Open it. It contains your records, a manifest and a checksum.
☐ Reset local data.
☐ Privacy → Recover items → restore from the archive.
☐ Your records come back. Counts match.
☐ Restore the *same* archive a second time. **Nothing is duplicated.**

---

## 9. Deletion — disposable accounts only

> **Irreversible. Use a throwaway email address. Never your own account, and
> never an account holding anything you want.**

☐ Create a disposable account. Put a few records in it.
☐ Privacy → Delete my account. Read the disclosure; it is accurate, including
  the part about provider backups not being instantly purged.
☐ Complete the deletion.
☐ In the SQL Editor, confirm the records are gone:

```sql
select count(*) from public.notes where user_id = '<the disposable account id>';
select count(*) from public.ai_consent where user_id = '<the disposable account id>';
```

Both should be `0`. The consent record going with the account is the point of
the cascade, and is asserted against a real cluster on every CI run.

☐ A second disposable account's data is **untouched** by the first's deletion

---

## 10. Production security headers

Run this against the deployed origin:

```
curl -sI https://<your-domain>/ | sort
```

☐ `content-security-policy` present, and contains `frame-ancestors 'none'`
☐ `content-security-policy` does **not** contain `unsafe-eval`
☐ `strict-transport-security: max-age=63072000; includeSubDomains; preload`
☐ `x-content-type-options: nosniff`
☐ `referrer-policy: strict-origin-when-cross-origin`
☐ `x-frame-options: DENY`
☐ `permissions-policy: camera=(), microphone=(), geolocation=(), interest-cohort=()`
☐ `cross-origin-opener-policy: same-origin`
☐ `x-permitted-cross-domain-policies: none`

Also confirm the dev surfaces are not exposed:

```
curl -s -o /dev/null -w '%{http_code}\n' https://<your-domain>/dev
```

☐ Not `200`

These headers come from the app's own middleware, not from Vercel
configuration, so there is nothing to set — this step is verification, not
setup.

---

## 11. Rollback and recovery

**Know this before you need it: the frontend and the database roll back
differently, and the database largely does not.**

**Frontend rollback — fast, safe, reversible.**
Vercel → Deployments → the previous deployment → **Promote to Production**.
Takes seconds. Because the migration chain is additive and the client supports
schema versions from 20 upward, an older frontend runs against the newer
database without harm.

**One exception, and it matters more than the rest of this section.** A build
that predates external-AI consent has no consent gate in it — it calls the
provider because that is the only behaviour it knows. Rolling back to such a
build while `ANTHROPIC_API_KEY` or `EMBEDDING_API_KEY` is set would send
people's writing to an outside service none of them authorized, and the
`ai_consent` table cannot prevent it: code that never reads the table is not
restrained by what the table says.

So the order on the way back is the reverse of the order on the way out:

☐ Remove `ANTHROPIC_API_KEY` and `EMBEDDING_API_KEY` **first**
☐ *Then* promote the older deployment

With no key configured the gate short-circuits before it reads anything, and no
external request is possible from any build. Restore the keys only once a build
containing the gate is serving again.

☐ You know where this button is, before you deploy

**Database rollback — effectively not available.**
There is no down-migration. The chain is additive by policy precisely so that
rollback is rarely needed: a newer database serves an older client. If a
migration itself is the problem, the recovery is a forward fix — the single
slot named by `ALLOWED_RELEASE_FIX_MIGRATION` in `lib/release/migrations.ts`
(currently `0050_v1_release_fix.sql`), not a revert.

**Before any migration run, take a backup.** Supabase → Database → Backups.
On the Free tier this is manual and retention is limited; that is a real
constraint, not a formality.

☐ Backup taken before applying migrations

**If data appears wrong after a deploy:** the local-first design is the
recovery path. Every device still holds its own copy, and the export in step 8
is a complete one. Before touching the database, export from a device that
still looks correct.

☐ You have an export from before the deploy

---

## What this checklist does not cover

- **Custom domain and DNS.** Vercel's own documentation is better than anything
  this repository could say.
- **Email deliverability at volume.** Supabase's built-in email sender is rate
  limited and is fine for you and a handful of testers. A real launch needs a
  configured SMTP provider.
- **Anything paid.** No step here requires a paid plan, and no step should be
  taken as advice to buy one.

## When you finish

Record the outcome in `FOUNDER_TO_MARKET_READINESS.md`:

- **B1** closes when the deployment exists and step 5's last three boxes are
  ticked.
- **B2** closes when step 7 passes in full, including the two SQL checks.

Until both are ticked by you, against a real deployment, LifeOS stays at
**Late Stage 0**. Nothing an agent runs in a container can move it.
