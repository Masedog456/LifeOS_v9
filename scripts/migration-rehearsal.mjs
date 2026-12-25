#!/usr/bin/env node
/**
 * Migration rehearsal (LIFEOS-042, Feature 4).
 *
 * Stands up a throwaway PostgreSQL 16 cluster and rehearses the complete
 * migration chain against it:
 *
 *   - clean apply 0001 -> 0039 in order
 *   - repeated application (idempotency) x3 on the same database
 *   - upgrade from every representative checkpoint (pre-reading ... current)
 *   - constraint + index + RLS survival after the full chain
 *   - RLS enabled on every user-owned table with the required policies
 *   - a LIVE two-user isolation probe: as a non-superuser role, user B can
 *     neither see, update, nor delete user A's rows
 *
 * It NEVER modifies historical migrations and NEVER touches a real database.
 * Postgres refuses to run as root, so every step runs as the `postgres` OS user.
 *
 * ## Requirements (PR 2: explicit, never silently substituted)
 *
 *   - PostgreSQL 16 server binaries: `initdb`, `pg_ctl`, `postgres`, `psql` in
 *     $PG_BIN (default /usr/lib/postgresql/16/bin). Debian/Ubuntu package:
 *     `postgresql-16`.
 *   - The REAL pgvector extension for that server (`postgresql-16-pgvector`).
 *     Migration 0010 runs `create extension vector`; a stand-in (for example a
 *     `vector` domain over text) is detected and REFUSED, because it lets the
 *     chain apply while proving nothing about the vector columns and functions.
 *   - A `postgres` OS user, and either running as root or passwordless
 *     `sudo -n` (CI runners have both).
 *
 * Function bodies ARE validated (`check_function_bodies = on`). An earlier
 * version turned validation off to tolerate a pgvector stand-in; with the real
 * extension required there is nothing left to tolerate.
 *
 * Exit codes — distinct so no caller can mistake one for another:
 *   0  MIGRATION REHEARSAL PASS     every check ran and passed
 *   1  MIGRATION REHEARSAL FAIL     a check failed or the rehearsal errored
 *   2  MIGRATION REHEARSAL NOT RUN  a requirement above is missing; nothing
 *                                   was rehearsed and nothing may be inferred
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, rmSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migDir = join(root, "supabase", "migrations");
const PGBIN = process.env.PG_BIN || "/usr/lib/postgresql/16/bin";
const REQUIRED_PG_MAJOR = 16;
const DATADIR = "/tmp/pg-rc-rehearsal/data";
const PORT = "54329";
const PGUSER = "postgres";

const results = [];
const ok = (name, cond, detail = "") => { results.push({ name, pass: !!cond, detail: cond ? "" : detail }); };

const isRoot = typeof process.getuid === "function" && process.getuid() === 0;
/** Run a command with root privileges: directly when root, else `sudo -n`. */
function asRoot(cmd, args, opts = {}) {
  return isRoot
    ? execFileSync(cmd, args, { encoding: "utf8", ...opts })
    : execFileSync("sudo", ["-n", cmd, ...args], { encoding: "utf8", ...opts });
}

/**
 * Requirements that must hold before anything is rehearsed. Each missing one is
 * reported by name with the package that provides it; any → exit 2, NOT RUN.
 */
function preflight() {
  const missing = [];
  for (const bin of ["initdb", "pg_ctl", "postgres", "psql"]) {
    if (!existsSync(join(PGBIN, bin))) missing.push(`${join(PGBIN, bin)} not found — install postgresql-${REQUIRED_PG_MAJOR} or set PG_BIN`);
  }
  if (!missing.length) {
    const v = execFileSync(join(PGBIN, "postgres"), ["--version"], { encoding: "utf8" });
    const major = Number((v.match(/(\d+)(?:\.\d+)?/) || [])[1]);
    if (major !== REQUIRED_PG_MAJOR) missing.push(`PostgreSQL ${REQUIRED_PG_MAJOR} required, found: ${v.trim()}`);
  }
  try { execFileSync("id", ["-u", PGUSER], { stdio: "ignore" }); }
  catch { missing.push(`OS user '${PGUSER}' does not exist (created by the postgresql-${REQUIRED_PG_MAJOR} package)`); }
  if (!isRoot) {
    try { execFileSync("sudo", ["-n", "true"], { stdio: "ignore" }); }
    catch { missing.push("not root and passwordless `sudo -n` is unavailable (needed to run as the postgres user)"); }
  }
  return missing;
}

function notRun(reasons) {
  console.log("MIGRATION REHEARSAL NOT RUN — requirements missing; nothing was rehearsed:");
  for (const r of reasons) console.log(`  - ${r}`);
  process.exit(2);
}

function asPostgres(cmd, args, opts = {}) {
  return execFileSync("sudo", ["-n", "-u", PGUSER, cmd, ...args], { encoding: "utf8", ...opts });
}
/** Run SQL text through psql on our cluster; returns stdout. Throws on error. */
function psql(db, sql, extra = []) {
  return asPostgres(join(PGBIN, "psql"), ["-p", PORT, "-h", "/tmp/pg-rc-rehearsal", "-d", db, "-v", "ON_ERROR_STOP=1", "-Atq", ...extra, "-c", sql]);
}
function psqlFile(db, file) {
  return asPostgres(join(PGBIN, "psql"), ["-p", PORT, "-h", "/tmp/pg-rc-rehearsal", "-d", db, "-v", "ON_ERROR_STOP=1", "-f", file]);
}

function migrationFiles() {
  return readdirSync(migDir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
}

/** Bootstrap the auth shim every migration expects (auth.users + auth.uid()). */
const AUTH_BOOTSTRAP = `
-- Supabase API roles. Modelled here (like auth and storage below) so the
-- REVOKEs in 0042 are actually exercised rather than skipped: the point of
-- those statements is that anon and authenticated end up with no grant on the
-- private credential schema, and that is only provable if the roles exist.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('app.uid', true), '')::uuid
$$;
`;

/**
 * Bootstrap the STORAGE shim (LIFEOS-054d).
 *
 * Migrations 0032+ target Supabase, which provides a managed `storage` schema
 * that stock Postgres does not have — so the rehearsal previously died at 0032
 * on `relation "storage.buckets" does not exist` and could never reach the
 * migrations this release actually adds (0035–0037). The gate was reported as
 * "cannot run" for that reason alone.
 *
 * This is scaffolding of exactly the same kind as AUTH_BOOTSTRAP above: the
 * smallest surface 0032 touches, created in a THROWAWAY cluster only. It proves
 * our migration chain applies cleanly, idempotently and in order; it does NOT
 * substitute for a rehearsal against a real copy of the production Supabase
 * schema, because it models Supabase's storage tables rather than reproducing
 * them.
 */
const STORAGE_BOOTSTRAP = `
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text, name text, owner uuid, created_at timestamptz default now()
);
create or replace function storage.foldername(name text) returns text[]
  language sql immutable as $$ select string_to_array(name, '/') $$;
`;

/**
 * Migrations are applied from a staged copy, not from the checkout: psql runs
 * as the `postgres` OS user, which cannot read a checkout under a home
 * directory that is not world-readable (a GitHub runner's /home/runner is 750).
 * The copy is byte-identical; the source files are never modified.
 */
const SQL_STAGE = "/tmp/pg-rc-rehearsal/sql";

function setup() {
  asRoot("rm", ["-rf", "/tmp/pg-rc-rehearsal"]);
  mkdirSync(SQL_STAGE, { recursive: true });
  for (const f of migrationFiles()) copyFileSync(join(migDir, f), join(SQL_STAGE, f));
  asRoot("chown", ["-R", "postgres:postgres", "/tmp/pg-rc-rehearsal"]);
  asPostgres(join(PGBIN, "initdb"), ["-D", DATADIR, "-A", "trust", "--username", PGUSER], { stdio: "ignore" });
  asPostgres(join(PGBIN, "pg_ctl"), ["-D", DATADIR, "-o", `-p ${PORT} -k /tmp/pg-rc-rehearsal -c listen_addresses=''`, "-w", "start"], { stdio: "ignore" });
}
function teardown() {
  try { asPostgres(join(PGBIN, "pg_ctl"), ["-D", DATADIR, "-w", "-m", "immediate", "stop"], { stdio: "ignore" }); } catch { /* ignore */ }
  try { asRoot("rm", ["-rf", "/tmp/pg-rc-rehearsal"]); } catch { rmSync("/tmp/pg-rc-rehearsal", { recursive: true, force: true }); }
}

function createDbWithAuth(name) {
  psql("postgres", `drop database if exists ${name} with (force);`).trim();
  psql("postgres", `create database ${name};`);
  // Function bodies are validated as they are created. (This used to be OFF to
  // tolerate a pgvector stand-in whose operators did not exist; the real
  // extension is now required — see requireRealPgvector — so validation is on.)
  psql("postgres", `alter database ${name} set check_function_bodies = on;`);
  psql(name, AUTH_BOOTSTRAP);
  psql(name, STORAGE_BOOTSTRAP);
  psql(name, SUPABASE_DEFAULT_PRIVILEGES);
}

/**
 * LIFEOS-077 §22 — model Supabase's default privileges BEFORE any migration runs.
 *
 * ## Why this had to be added
 *
 * The 0045 rehearsal asserted "anon cannot execute push_guarded_rows" and it was
 * GREEN. Live inspection after deployment found anon holding EXECUTE anyway.
 *
 * The assertion was green for a reason that does not hold in production. This
 * harness *fabricates* a bare `anon` role on a throwaway cluster, and a bare
 * role has no default privileges configured — so `revoke all ... from public`
 * plus `grant ... to authenticated` genuinely left anon with nothing, and there
 * was no default grant for the REVOKE to miss.
 *
 * Supabase configures ALTER DEFAULT PRIVILEGES so that functions created in
 * `public` are granted EXECUTE to anon / authenticated / service_role at CREATE
 * time. Those are ROLE-specific grants; `REVOKE ALL ... FROM public` revokes the
 * PUBLIC pseudo-role and does not touch them.
 *
 * Modelling it here means the hazard is now present in the rehearsal, so a
 * migration that forgets to name `anon` explicitly FAILS here instead of
 * shipping and being caught by a production advisor. A test that cannot
 * reproduce the environment it claims to protect is not evidence.
 */
const SUPABASE_DEFAULT_PRIVILEGES = `
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`;

function applyChain(db, files) {
  for (const f of files) psqlFile(db, join(SQL_STAGE, f));
}

function run() {
  const files = migrationFiles();
  ok("migration files present", files.length === 49, `found ${files.length} migration files, expected 49`);

  // 1) Clean apply 0001 -> 0039 on a fresh database.
  createDbWithAuth("rc_clean");
  applyChain("rc_clean", files);
  const tableCount = Number(psql("rc_clean", "select count(*) from pg_tables where schemaname='public';").trim());
  // 62 since LIFEOS-061 added exactly two: `events` and `recurrence_completions`.
  // LIFEOS-067's 0041 adds COLUMNS to `events` and no table at all — a provider
  // is transport, not a life concept, so there is no second event table.
  // LIFEOS-068's 0042 adds TWO public tables (integration_accounts,
  // integration_oauth_states) and one PRIVATE one, which is not counted here
  // because it is deliberately outside `public` — see the credential checks below.
  // LIFEOS-BILLING's 0048 adds ONE public table (billing_subscriptions);
  // LIFEOS-CONSENT's 0049 adds ONE more (ai_consent).
  ok("clean apply 0001->0049 (66 public tables)", tableCount === 66, `got ${tableCount} public tables`);

  // 2) Idempotency: re-apply the whole chain twice more on the same DB.
  applyChain("rc_clean", files);
  applyChain("rc_clean", files);
  const tableCount3 = Number(psql("rc_clean", "select count(*) from pg_tables where schemaname='public';").trim());
  ok("idempotent x3 (stable table count)", tableCount3 === 66, `after 3x got ${tableCount3}`);

  // 3) RLS enabled on every public table + each has policies.
  const noRls = psql("rc_clean", `select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relrowsecurity=false order by 1;`).trim();
  ok("RLS enabled on every public table", noRls === "", `tables missing RLS: ${noRls.replace(/\n/g, ", ")}`);
  const noPolicy = psql("rc_clean", `select t.tablename from pg_tables t where t.schemaname='public' and not exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=t.tablename) order by 1;`).trim();
  ok("every public table has >=1 policy", noPolicy === "", `tables without policy: ${noPolicy.replace(/\n/g, ", ")}`);

  // 4) Ownership defaults: user_id columns default to auth.uid().
  const ownedNoDefault = psql("rc_clean", `select table_name from information_schema.columns where table_schema='public' and column_name='user_id' and (column_default is null or column_default not like '%auth.uid()%') order by 1;`).trim();
  ok("user_id columns default to auth.uid()", ownedNoDefault === "", `user_id without auth.uid() default: ${ownedNoDefault.replace(/\n/g, ", ")}`);

  // 5) Constraints + indexes survive (spot-check core tables exist with PKs + indexes).
  const pkCount = Number(psql("rc_clean", "select count(*) from pg_constraint where contype='p' and connamespace='public'::regnamespace;").trim());
  ok("primary keys preserved (>=56)", pkCount >= 56, `found ${pkCount} PKs`);
  const idxCount = Number(psql("rc_clean", "select count(*) from pg_indexes where schemaname='public';").trim());
  ok("indexes preserved (>=56)", idxCount >= 56, `found ${idxCount} indexes`);
  for (const t of ["captures", "reading_documents", "document_passages", "document_citations", "workspaces", "goals", "projects", "next_actions", "daily_reviews", "planning_assignments", "focus_sessions", "maintenance_events", "saved_insight_views", "sync_tombstones", "sanitized_error_events"]) {
    const exists = psql("rc_clean", `select to_regclass('public.${t}') is not null;`).trim();
    ok(`table present: ${t}`, exists === "t", `to_regclass returned ${exists}`);
  }

  // 6) Checkpoint upgrades: for each checkpoint, apply through N on a fresh DB,
  //    then apply the remainder — must reach 60 tables cleanly.
  const checkpoints = [
    ["pre-reading", 20], ["pre-workspaces", 21], ["pre-actions", 26],
    ["pre-planning", 27], ["pre-maintenance", 28], ["pre-security", 30],
    ["pre-reading-ingestion", 31], ["pre-reading-originals", 32], ["pre-reading-semantic", 33], ["pre-constitution", 37], ["pre-successor-cascade", 38],
    // LIFEOS-078: an installed client sitting on 0046 must reach 0047 cleanly.
    ["pre-goal-horizons", 46],
    // LIFEOS-BILLING: and a database at 0047 — which is what production is on
    // the day billing ships — must reach 0048 cleanly.
    ["pre-billing", 47],
  ];
  for (const [id, through] of checkpoints) {
    const db = `rc_cp_${through}`;
    createDbWithAuth(db);
    const first = files.filter((f) => Number(f.slice(0, 4)) <= through);
    const rest = files.filter((f) => Number(f.slice(0, 4)) > through);
    applyChain(db, first);
    applyChain(db, rest);
    const c = Number(psql(db, "select count(*) from pg_tables where schemaname='public';").trim());
    // The property under test never changes — an upgraded database must reach
    // exactly the same table count as a clean install — only the number moves as
    // planned migrations add tables. 64 since LIFEOS-068's 0042 added
    // `integration_accounts` and `integration_oauth_states`.
    ok(`checkpoint upgrade ${id} (through ${through})`, c === 66, `reached ${c} tables`);
    psql("postgres", `drop database if exists ${db} with (force);`);
  }

  // 7) LIVE two-user isolation on a representative table (captures), as a
  //    non-superuser role so RLS is enforced.
  psql("rc_clean", `
    do $$ begin if not exists (select 1 from pg_roles where rolname='rc_app') then create role rc_app nologin; end if; end $$;
    grant usage on schema public to rc_app;
    grant select, insert, update, delete on all tables in schema public to rc_app;
    -- rc_app models the app's connection role. In Supabase that role IS
    -- \`authenticated\`, which 0045 grants directly; here the stand-in needs the
    -- same grant so the guarded RPC can be exercised as a non-superuser with
    -- RLS in force. The production grant is asserted separately below.
    grant execute on function public.push_guarded_rows(text, jsonb) to rc_app;
    grant execute on function public.guarded_assignments(text) to rc_app;
    -- LIFEOS-077: rc_app stands in for the authenticated role, and 0046
    -- deliberately grants the contract function to authenticated alone. Without
    -- this the scaffolding role cannot read it, which is the grant working
    -- rather than failing.
    grant execute on function public.app_schema_contract() to rc_app;
  `);
  const A = "11111111-1111-1111-1111-111111111111";
  const B = "22222222-2222-2222-2222-222222222222";
  psql("rc_clean", `insert into auth.users(id) values ('${A}'), ('${B}') on conflict do nothing;`);
  // User A inserts a capture (user_id auto-fills from auth.uid()).
  psql("rc_clean", `set role rc_app; set app.uid='${A}'; insert into public.captures(id, text) values (gen_random_uuid(), 'A private note');`);
  // User B must see zero of A's captures.
  const bSees = psql("rc_clean", `set role rc_app; set app.uid='${B}'; select count(*) from public.captures;`).trim();
  ok("isolation: B cannot SELECT A's rows", bSees === "0", `B saw ${bSees} rows`);
  // User B cannot update A's rows.
  const bUpd = psql("rc_clean", `set role rc_app; set app.uid='${B}'; with u as (update public.captures set text='hacked' returning 1) select count(*) from u;`).trim();
  ok("isolation: B cannot UPDATE A's rows", bUpd === "0", `B updated ${bUpd} rows`);
  // User B cannot delete A's rows.
  const bDel = psql("rc_clean", `set role rc_app; set app.uid='${B}'; with d as (delete from public.captures returning 1) select count(*) from d;`).trim();
  ok("isolation: B cannot DELETE A's rows", bDel === "0", `B deleted ${bDel} rows`);
  // A still sees exactly its own row.
  const aSees = psql("rc_clean", `set role rc_app; set app.uid='${A}'; select count(*) from public.captures;`).trim();
  ok("isolation: A still sees its own row", aSees === "1", `A saw ${aSees} rows`);

  // 7a) LIFEOS-BILLING §7 — THE FORGERY PROBE.
  //
  // The claim under test is the one §7 calls a stop-the-line defect if it
  // fails: a signed-in person, on their own connection, cannot set
  // `status = active` and take the product for free.
  //
  // It is probed here rather than asserted in a unit test because the control
  // IS Postgres, not application code. A mocked client can only show that our
  // own stub refuses; only a real cluster can show that the database does.
  //
  // Note that `rc_app` was granted INSERT/UPDATE/DELETE on every public table a
  // few lines above. That is left in place deliberately: it stacks the table
  // privileges in the attacker's favour, so what follows proves RLS alone
  // refuses. The REVOKE is then checked separately, on the role Supabase
  // actually uses.
  {
    const asApp = (uid, sql) => psql("rc_clean", `set role rc_app; set app.uid='${uid}'; ${sql}`);
    const asSuper = (sql) => psql("rc_clean", sql);
    const refuses = (fn) => { try { fn(); return false; } catch { return true; } };

    // A legitimate row, written the way the webhook writes one: privileged.
    asSuper(`insert into public.billing_subscriptions
      (user_id, stripe_customer_id, status, current_period_end, last_event_at)
      values ('${A}', 'cus_forgery_probe_A', 'canceled', now() + interval '30 days', now())
      on conflict (user_id) do nothing;`);

    ok("billing: a user can read their own subscription row",
      asApp(A, "select count(*) from public.billing_subscriptions;").trim() === "1");
    ok("billing: B cannot see A's subscription row",
      asApp(B, "select count(*) from public.billing_subscriptions;").trim() === "0");

    const updated = asApp(A, `with u as (update public.billing_subscriptions set status='active' where user_id='${A}' returning 1) select count(*) from u;`).trim();
    ok("billing: a user cannot UPDATE their own status to active", updated === "0", `updated ${updated} rows`);
    const stillCanceled = asSuper(`select status from public.billing_subscriptions where user_id='${A}';`).trim();
    ok("billing: …and the stored status is unchanged", stillCanceled === "canceled", `status is ${stillCanceled}`);

    ok("billing: a user cannot INSERT a subscription for themselves",
      refuses(() => asApp(B, `insert into public.billing_subscriptions(user_id, stripe_customer_id, status) values ('${B}', 'cus_forged_B', 'active');`)));
    ok("billing: …and no row appeared for them",
      asSuper(`select count(*) from public.billing_subscriptions where user_id='${B}';`).trim() === "0");

    ok("billing: a user cannot claim another user's Stripe customer",
      refuses(() => asApp(B, `insert into public.billing_subscriptions(user_id, stripe_customer_id, status) values ('${B}', 'cus_forgery_probe_A', 'active');`)));

    const deleted = asApp(A, "with d as (delete from public.billing_subscriptions returning 1) select count(*) from d;").trim();
    ok("billing: a user cannot DELETE their subscription row", deleted === "0", `deleted ${deleted} rows`);

    // The privilege layer, on the role Supabase really uses. Independent of the
    // policy set, so a future policy edit cannot open this on its own.
    const dml = asSuper(`select count(*) from information_schema.role_table_grants
      where grantee='authenticated' and table_schema='public' and table_name='billing_subscriptions'
        and privilege_type in ('INSERT','UPDATE','DELETE');`).trim();
    ok("billing: the authenticated role holds no INSERT/UPDATE/DELETE privilege", dml === "0", `found ${dml} grants`);
    const sel = asSuper(`select count(*) from information_schema.role_table_grants
      where grantee='authenticated' and table_schema='public' and table_name='billing_subscriptions'
        and privilege_type='SELECT';`).trim();
    ok("billing: …but it may still SELECT its own row", sel === "1", `found ${sel} grants`);

    // The write door is granted to nobody the browser can be.
    const applySig = "public.apply_stripe_subscription(uuid,text,text,text,text,text,timestamptz,boolean,timestamptz)";
    const attachSig = "public.attach_stripe_customer(uuid,text)";
    for (const [role, sig, label] of [
      ["authenticated", applySig, "apply_stripe_subscription"],
      ["authenticated", attachSig, "attach_stripe_customer"],
      ["anon", applySig, "apply_stripe_subscription"],
      ["anon", attachSig, "attach_stripe_customer"],
    ]) {
      const can = asSuper(`select has_function_privilege('${role}', '${sig}', 'execute');`).trim();
      ok(`billing: ${role} cannot execute ${label}`, can === "f", `has_function_privilege returned ${can}`);
    }
    // …and the write door is open to the one role that needs it. A revoke that
    // took the grant away from everybody would pass the four checks above while
    // breaking every webhook.
    for (const [sig, label] of [[applySig, "apply_stripe_subscription"], [attachSig, "attach_stripe_customer"]]) {
      const can = asSuper(`select has_function_privilege('service_role', '${sig}', 'execute');`).trim();
      ok(`billing: service_role CAN execute ${label}`, can === "t", `has_function_privilege returned ${can}`);
    }
    const srDml = asSuper(`select count(*) from information_schema.role_table_grants
      where grantee='service_role' and table_schema='public' and table_name='billing_subscriptions'
        and privilege_type in ('INSERT','UPDATE','SELECT');`).trim();
    ok("billing: service_role can write the projection", srDml === "3", `found ${srDml} of 3 grants`);

    // Leave the table as we found it so later sections see a clean fixture.
    asSuper(`delete from public.billing_subscriptions where user_id in ('${A}', '${B}');`);
  }

  // 7b) LIFEOS-056D — the Constitution deletion-privacy cascade, probed against
  //     real Postgres. A conceptual revision spans two elements: the transition
  //     row is OWNED by the predecessor but carries the SUCCESSOR's wording.
  //     Deleting the successor must take that row with it, or the deleted
  //     statement survives in the predecessor's history.
  {
    const EA = "aaaaaaaa-0000-0000-0000-00000000000a";  // predecessor
    const EB = "bbbbbbbb-0000-0000-0000-00000000000b";  // successor
    const SECRET = "SECRET SUCCESSOR WORDING";
    const asA = (sql) => psql("rc_clean", `set role rc_app; set app.uid='${A}'; ${sql}`);
    asA(`
      insert into public.constitution_elements(id, kind, statement, status, adopted_at)
        values ('${EA}', 'principle', 'Original constitutional wording', 'retired', now());
      insert into public.constitution_elements(id, kind, statement, status, adopted_at, supersedes_id)
        values ('${EB}', 'principle', '${SECRET}', 'active', now(), '${EA}');
      -- unrelated predecessor history that must survive
      insert into public.constitution_revisions(id, element_id, change_kind, new_statement)
        values (gen_random_uuid(), '${EA}', 'created', 'Original constitutional wording');
      -- the transition: owned by A, carries B's wording, points at B
      insert into public.constitution_revisions(id, element_id, successor_id, change_kind, previous_statement, new_statement)
        values (gen_random_uuid(), '${EA}', '${EB}', 'revised', 'Original constitutional wording', '${SECRET}');
      -- the successor's own history
      insert into public.constitution_revisions(id, element_id, change_kind, new_statement)
        values (gen_random_uuid(), '${EB}', 'adopted', '${SECRET}');
    `);
    const before = asA(`select count(*) from public.constitution_revisions where new_statement like '%SECRET SUCCESSOR%';`).trim();
    ok("056D: the successor's wording is present before deletion", before === "2", `found ${before} rows`);

    asA(`delete from public.constitution_elements where id = '${EB}';`);

    const bGone = asA(`select count(*) from public.constitution_elements where id = '${EB}';`).trim();
    ok("056D: the successor row is gone", bGone === "0", `${bGone} rows remain`);
    const leaked = asA(`select count(*) from public.constitution_revisions where new_statement like '%SECRET SUCCESSOR%';`).trim();
    ok("056D: NO deleted wording remains in constitution_revisions", leaked === "0", `${leaked} row(s) still hold it`);
    const bySuccessor = asA(`select count(*) from public.constitution_revisions where successor_id = '${EB}';`).trim();
    ok("056D: the transition cascaded via successor_id", bySuccessor === "0", `${bySuccessor} rows remain`);
    const aAlive = asA(`select count(*) from public.constitution_elements where id = '${EA}';`).trim();
    ok("056D: the predecessor survives", aAlive === "1", `${aAlive} rows`);
    const aHistory = asA(`select count(*) from public.constitution_revisions where element_id = '${EA}';`).trim();
    ok("056D: the predecessor's unrelated history survives", aHistory === "1", `${aHistory} rows`);
    // Deleting the predecessor must still take its own history with it.
    asA(`delete from public.constitution_elements where id = '${EA}';`);
    const aHistAfter = asA(`select count(*) from public.constitution_revisions where element_id = '${EA}';`).trim();
    ok("056D: deleting the predecessor cascades its own history", aHistAfter === "0", `${aHistAfter} rows`);
  }

  // 0040 — Time foundation (LIFEOS-061). The constraints and the cascade are
  //        product guarantees, so they are proved against real Postgres rather
  //        than trusted to the client that writes the rows.
  {
    const AID = "cccccccc-0000-0000-0000-00000000000c";
    const asA = (sql) => psql("rc_clean", `set role rc_app; set app.uid='${A}'; ${sql}`);
    const tryA = (sql) => {
      try { psql("rc_clean", `set role rc_app; set app.uid='${A}'; ${sql}`); return true; }
      catch { return false; }
    };

    asA(`insert into public.next_actions(id, title, due_date) values ('${AID}', 'Refill medication box', current_date);`);

    // A due TIME needs a due DATE — the constraint, not just the TypeScript.
    // These two UPDATE a guarded table, so since 0045 they must advance
    // sync_version like any legitimate writer. That they failed the moment the
    // trigger landed is the old-client property working, not a regression —
    // see the §3 checks below.
    ok("061: due_time with a due_date is accepted",
      tryA(`update public.next_actions set due_time = '09:00', sync_version = sync_version + 1 where id = '${AID}';`));
    ok("061: due_time WITHOUT a due_date is refused",
      !tryA(`insert into public.next_actions(id, title, due_time) values (gen_random_uuid(), 'no day', '09:00');`));
    ok("061: a malformed due_time is refused",
      !tryA(`update public.next_actions set due_time = '25:99' where id = '${AID}';`));
    ok("061: 24:00 is refused (it names a different day than 00:00)",
      !tryA(`update public.next_actions set due_time = '24:00' where id = '${AID}';`));
    ok("061: 23:59 is accepted",
      tryA(`update public.next_actions set due_time = '23:59', sync_version = sync_version + 1 where id = '${AID}';`));

    // 0043 (LIFEOS-074): a RECURRENCE RULE also names the day.
    //
    // The 0040 check encoded "a time with no day names no moment" and predated
    // LIFEOS-063 R-2, which made "every day at 8" a first-class shape — a time
    // with a rule and no standalone date. The mismatch was invisible only
    // because the Supabase mapper never wrote either column; once it did, this
    // row was the one that would have wedged sync.
    ok("074: due_time with a RECURRENCE and no due_date is accepted",
      tryA(`insert into public.next_actions(id, title, due_time, recurrence)
            values (gen_random_uuid(), 'every day at 8', '08:00', '{"frequency":"daily","interval":1}'::jsonb);`));
    // …and the shape that is still meaningless is still refused. 0043 adds one
    // disjunct; it does not legitimize a time attached to nothing.
    ok("074: due_time with NEITHER a due_date nor a recurrence is still refused",
      !tryA(`insert into public.next_actions(id, title, due_time)
             values (gen_random_uuid(), 'no day at all', '09:00');`));
    ok("074: …and a malformed time is still refused even WITH a recurrence",
      !tryA(`insert into public.next_actions(id, title, due_time, recurrence)
             values (gen_random_uuid(), 'bad time', '25:99', '{"frequency":"daily","interval":1}'::jsonb);`));
    // Exactly one constraint of this name survives the chain — the drop/recreate
    // in 0043 must not leave the 0040 version behind alongside it.
    const dueTimeChecks = asA(`select count(*) from pg_constraint
      where conname = 'next_actions_due_time_needs_date';`).trim();
    ok("074: exactly one due_time constraint exists after the chain",
      dueTimeChecks === "1", `found ${dueTimeChecks}`);

    // 0040's cascade, stated as a fact the APP must match (LIFEOS-074 §2).
    // `recurrence_completions.action_id` references `next_actions` ON DELETE
    // CASCADE, so a completion whose action is gone cannot be inserted at all.
    // That is what makes a locally-orphaned completion row dangerous: adoption
    // re-adds it as "local-only by id" and the next push is rejected forever.
    ok("074: a completion for a NON-EXISTENT action is refused",
      !tryA(`insert into public.recurrence_completions(id, action_id, occurrence_date)
             values (gen_random_uuid(), gen_random_uuid(), date '2026-08-25');`));

    // 0044 (LIFEOS-074): the three execution pointers a session already kept.
    // SOFT references, matching 0027's rule — plain uuids with no foreign key,
    // so deleting a project never cascades away a session and the client's bulk
    // array upsert cannot be rejected on row order.
    const sessCols = asA(`select count(*) from information_schema.columns
      where table_schema='public' and table_name='workspace_sessions'
        and column_name in ('goal_id','project_id','current_action_id');`).trim();
    ok("074: workspace_sessions carries all three execution pointers",
      sessCols === "3", `found ${sessCols}`);
    const sessFks = asA(`select count(*) from information_schema.table_constraints tc
      join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name
      where tc.table_name='workspace_sessions' and tc.constraint_type='FOREIGN KEY'
        and k.column_name in ('goal_id','project_id','current_action_id');`).trim();
    ok("074: …as soft references, with no foreign key", sessFks === "0", `found ${sessFks}`);

    // ---- LIFEOS-075 C-2: ONE tombstone on the parent is enough --------------
    //
    // The repair mints a single `documents` tombstone when a reading is
    // deleted, on the argument that the database already owns every child row.
    // §2 of the brief says to prove that rather than assume it, because "the
    // cascade handles it" is exactly the kind of belief that produced D-24.
    // So: build a full reading — section, passage, highlight, annotation,
    // citation, and a file-metadata row — delete ONLY the parent, and count.
    const DOCID = "11111111-1111-4111-8111-111111111111";
    const SECID = "22222222-2222-4222-8222-222222222222";
    const PASID = "33333333-3333-4333-8333-333333333333";
    const HLID  = "44444444-4444-4444-8444-444444444444";
    // user_id auto-fills from the auth.uid() column default, as everywhere else here.
    asA(`insert into public.reading_documents(id, title, kind, status, authors, tags, notes, source_metadata, progress)
         values ('${DOCID}', 'Being and Time', 'book', 'reading', '{}', '{}', '', '{}'::jsonb, '{}'::jsonb);`);
    asA(`insert into public.document_sections(id, document_id, title, "order")
         values ('${SECID}', '${DOCID}', 'I', 1);`);
    asA(`insert into public.document_passages(id, document_id, section_id, text, "order")
         values ('${PASID}', '${DOCID}', '${SECID}', 'Dasein', 1);`);
    asA(`insert into public.document_highlights(id, document_id, passage_id, color, text, start_offset, end_offset)
         values ('${HLID}', '${DOCID}', '${PASID}', 'yellow', 'Dasein', 0, 6);`);
    asA(`insert into public.document_annotations(id, document_id, passage_id, text)
         values (gen_random_uuid(), '${DOCID}', '${PASID}', 'note to self');`);
    asA(`insert into public.document_citations(id, document_id, passage_id, record_kind, record_id)
         values (gen_random_uuid(), '${DOCID}', '${PASID}', 'belief', 'b1');`);
    asA(`insert into public.reading_document_files(id, document_id, storage_path, filename, checksum)
         values (gen_random_uuid(), '${DOCID}', '${A}/${DOCID}/being.pdf', 'being.pdf', repeat('a', 64));`);

    const childCount = () => Number(asA(`select
        (select count(*) from public.document_sections    where document_id = '${DOCID}')
      + (select count(*) from public.document_passages    where document_id = '${DOCID}')
      + (select count(*) from public.document_highlights  where document_id = '${DOCID}')
      + (select count(*) from public.document_annotations where document_id = '${DOCID}')
      + (select count(*) from public.document_citations   where document_id = '${DOCID}');`).trim());
    ok("075: a reading with all five child kinds is set up", childCount() === 5, `found ${childCount()}`);

    // Delete ONLY the parent row — exactly what the adapter now does.
    asA(`delete from public.reading_documents where id = '${DOCID}';`);
    ok("075: deleting the reading cascades away every child row",
      childCount() === 0, `${childCount()} child rows survived the parent delete`);

    // And the one row that does NOT cascade, stated rather than assumed:
    // `reading_document_files.document_id` is a SOFT reference (0032 declares no
    // foreign key), so the app deletes it explicitly in removeOriginalsForDocument.
    const fileRows = asA(`select count(*) from public.reading_document_files where document_id = '${DOCID}';`).trim();
    ok("075: file metadata does NOT cascade — the app owns that cleanup",
      fileRows === "1", `found ${fileRows}`);
    const fileFks = asA(`select count(*) from information_schema.table_constraints tc
      join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name
      where tc.table_name='reading_document_files' and tc.constraint_type='FOREIGN KEY'
        and k.column_name = 'document_id';`).trim();
    ok("075: …because document_id carries no foreign key (0027 soft-reference doctrine)",
      fileFks === "0", `found ${fileFks}`);
    asA(`delete from public.reading_document_files where document_id = '${DOCID}';`);

    // ---- LIFEOS-076 §27: the 0045 stale-write guard, against real Postgres --
    //
    // Everything the design claims is checked here, because the whole point of
    // moving the invariant into the database is that it holds for writers who
    // never agreed to it. A guard that is only proved through the new client is
    // the same mistake as a version column nothing consults.
    const GA = "aaaaaaaa-0000-4000-8000-00000000000a";
    const GN = "bbbbbbbb-0000-4000-8000-00000000000b";

    const cols = asA(`select count(*) from information_schema.columns
      where table_schema='public' and column_name='sync_version'
        and table_name in ('next_actions','notes');`).trim();
    ok("076: both protected tables carry sync_version", cols === "2", `found ${cols}`);
    const dflt = asA(`select count(*) from information_schema.columns
      where table_schema='public' and column_name='sync_version'
        and table_name in ('next_actions','notes') and column_default like '%1%';`).trim();
    ok("076: …defaulting to 1, so existing rows migrate without a data rewrite", dflt === "2", `found ${dflt}`);

    // §4 — creation is untouched. A brand-new row, including a recurring one.
    ok("076: a new action inserts normally at version 1",
      tryA(`insert into public.next_actions(id, title) values ('${GA}', 'Guarded action');`));
    ok("076: a new NOTE inserts normally at version 1",
      tryA(`insert into public.notes(id, body) values ('${GN}', 'first body');`));
    ok("076: a new RECURRING action inserts normally too",
      tryA(`insert into public.next_actions(id, title, due_time, recurrence)
            values (gen_random_uuid(), 'every day at 8', '08:00', '{"frequency":"daily","interval":1}'::jsonb);`));
    const v1 = asA(`select sync_version from public.next_actions where id = '${GA}';`).trim();
    ok("076: …and starts at version 1", v1 === "1", `got ${v1}`);

    // §2 — one step forward is the only accepted move.
    ok("076: a current write (1 -> 2) succeeds",
      tryA(`update public.next_actions set title = 'renamed', sync_version = 2 where id = '${GA}';`));
    ok("076: a STALE write (1 -> 2 when the server is already at 2) is REFUSED",
      !tryA(`update public.next_actions set title = 'stale clobber', sync_version = 2 where id = '${GA}';`));
    ok("076: …and the durable value survived the refused write",
      asA(`select title from public.next_actions where id = '${GA}';`).trim() === "renamed");
    ok("076: a version JUMP (2 -> 9) is refused",
      !tryA(`update public.next_actions set title = 'jump', sync_version = 9 where id = '${GA}';`));
    ok("076: an UNCHANGED version is refused",
      !tryA(`update public.next_actions set title = 'nochange', sync_version = 2 where id = '${GA}';`));
    ok("076: going BACKWARDS is refused",
      !tryA(`update public.next_actions set title = 'back', sync_version = 1 where id = '${GA}';`));
    ok("076: §22 a non-positive version is refused by the check constraint",
      !tryA(`update public.next_actions set title = 'zero', sync_version = 0 where id = '${GA}';`));

    // §3 — THE OLD-CLIENT PROPERTY. This is the one that decides whether the
    // guard is real: a writer that knows nothing about sync_version leaves the
    // column untouched, so NEW equals OLD, which is not OLD + 1.
    ok("076: §3 an OLD client's update, omitting sync_version entirely, is REFUSED",
      !tryA(`update public.next_actions set title = 'old client wins' where id = '${GA}';`));
    ok("076: §3 …so the newer durable state survives an outdated client",
      asA(`select title from public.next_actions where id = '${GA}';`).trim() === "renamed");
    ok("076: §3 the same holds for notes",
      !tryA(`update public.notes set body = 'old client body' where id = '${GN}';`));
    ok("076: §3 …and the note's durable body survives",
      asA(`select body from public.notes where id = '${GN}';`).trim() === "first body");

    // §3 — an old client's UPSERT is the realistic shape, not a bare UPDATE.
    // PostgREST assigns only the columns in the payload, so the conflict branch
    // leaves sync_version alone. Modelled here as the same statement it emits.
    ok("076: §3 an old client's UPSERT on an existing id is refused too",
      !tryA(`insert into public.notes(id, body) values ('${GN}', 'upsert clobber')
             on conflict (id) do update set body = excluded.body;`));
    ok("076: §3 …and the body is still the durable one",
      asA(`select body from public.notes where id = '${GN}';`).trim() === "first body");

    // §14 — an existing id with a wrong version must never become an INSERT.
    const before14 = asA(`select count(*) from public.notes where id = '${GN}';`).trim();
    tryA(`insert into public.notes(id, body, sync_version) values ('${GN}', 'insert fallback', 1)
          on conflict (id) do update set body = excluded.body, sync_version = excluded.sync_version;`);
    const after14 = asA(`select count(*) from public.notes where id = '${GN}';`).trim();
    ok("076: §14 a stale existing id never becomes a second inserted row",
      before14 === "1" && after14 === "1", `${before14} -> ${after14}`);
    ok("076: §14 …and its body is untouched",
      asA(`select body from public.notes where id = '${GN}';`).trim() === "first body");

    // §11/§16 — a legitimate write from the CURRENT version still works, so a
    // completed action is not made permanently immutable.
    ok("076: §11 a legitimate reopen from the current version (2 -> 3) succeeds",
      tryA(`update public.next_actions set status = 'open', completed_at = null, sync_version = 3 where id = '${GA}';`));
    ok("076: §11 …terminal state is protection, not permanent immutability",
      asA(`select status from public.next_actions where id = '${GA}';`).trim() === "open");

    // §15 — deletion is unaffected, and a stale guarded write cannot resurrect.
    asA(`delete from public.next_actions where id = '${GA}';`);
    ok("076: §15 a guarded row can still be deleted", asA(`select count(*) from public.next_actions where id = '${GA}';`).trim() === "0");
    ok("076: §15 …and a stale UPDATE cannot bring it back",
      asA(`with u as (update public.next_actions set title = 'zombie', sync_version = 4 where id = '${GA}' returning 1) select count(*) from u;`).trim() === "0");

    // §13/§28 — the RPC exists, is SECURITY INVOKER, and is not executable by anon.
    const rpcSec = asA(`select case when p.prosecdef then 'definer' else 'invoker' end
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname='public' and p.proname='push_guarded_rows';`).trim();
    ok("076: §13 push_guarded_rows is SECURITY INVOKER, so RLS still governs",
      rpcSec === "invoker", `it is ${rpcSec}`);
    const anonExec = asA(`select has_function_privilege('anon', 'public.push_guarded_rows(text, jsonb)', 'execute');`).trim();
    ok("076: §28 …and anon cannot execute it", anonExec === "f", `anon execute = ${anonExec}`);
    const authExec = asA(`select has_function_privilege('authenticated', 'public.push_guarded_rows(text, jsonb)', 'execute');`).trim();
    ok("076: §28 …while a signed-in user can — the production grant is real",
      authExec === "t", `authenticated execute = ${authExec}`);

    /* ======================================================================
     * LIFEOS-077 — 0046, the deployed database describing itself.
     * ====================================================================== */

    // The environment now models Supabase's default privileges, so this proves
    // the hazard is really present rather than absent by accident. A function
    // created in `public` WITHOUT an explicit revoke must land in anon's hands.
    psql("rc_clean", `create or replace function public.rc_default_grant_probe() returns int language sql as $$ select 1 $$;`);
    const probeAnon = asA(`select has_function_privilege('anon', 'public.rc_default_grant_probe()', 'execute');`).trim();
    ok("077: §22 the rehearsal now reproduces Supabase default grants — a new function DOES reach anon",
      probeAnon === "t",
      `anon execute on an unprotected new function = ${probeAnon}; if 'f', the hazard is not modelled and the S-45B assertions below prove nothing`);
    psql("rc_clean", `drop function public.rc_default_grant_probe();`);

    // §32 — the contract exists and answers.
    const contract = asA(`select public.app_schema_contract()::text;`).trim();
    ok("077: app_schema_contract() exists and returns a payload", contract.startsWith("{"), contract);
    let parsed = {};
    try { parsed = JSON.parse(contract); } catch { /* left empty; assertions below fail loudly */ }
    // The HEAD's generation, which moves with each capability change. What
    // 0046 ALONE advertises — and that 0047 raises it — is proved separately
    // below, on a database stopped at 46, so this line stays a head check and
    // does not quietly become the only record of what 0046 said.
    ok("077: …carrying a coarse contract generation", parsed.contract === 3, JSON.stringify(parsed.contract));
    ok("077: …a global minimum that does NOT lock out pre-0045 clients",
      parsed.min_client_contract === 1, JSON.stringify(parsed.min_client_contract));
    ok("077: …and the precise capability levels write gating consults",
      parsed.capabilities?.guarded_notes === 2 && parsed.capabilities?.guarded_next_actions === 2,
      JSON.stringify(parsed.capabilities));
    ok("077: §2 the payload is capability-oriented — it never leaks the migration ledger",
      !/migration|schema_migrations|\b004[0-9]\b/i.test(contract), contract);

    // §24 — invoker, like everything else in this family.
    const contractSec = asA(`select case when p.prosecdef then 'definer' else 'invoker' end
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname='public' and p.proname='app_schema_contract';`).trim();
    ok("077: §24 app_schema_contract is SECURITY INVOKER", contractSec === "invoker", `it is ${contractSec}`);

    // §21 — the grants, now meaningful because the default-privilege hazard is real.
    const cAnon = asA(`select has_function_privilege('anon', 'public.app_schema_contract()', 'execute');`).trim();
    ok("077: §21 anon cannot execute the contract function", cAnon === "f", `anon execute = ${cAnon}`);
    const cAuth = asA(`select has_function_privilege('authenticated', 'public.app_schema_contract()', 'execute');`).trim();
    ok("077: §21 …while a signed-in user can", cAuth === "t", `authenticated execute = ${cAuth}`);
    const gaAnon = asA(`select has_function_privilege('anon', 'public.guarded_assignments(text)', 'execute');`).trim();
    ok("077: §21 S-45B — anon's inherited grant on guarded_assignments is revoked",
      gaAnon === "f", `anon execute = ${gaAnon}`);
    const srvExec = asA(`select has_function_privilege('service_role', 'public.push_guarded_rows(text, jsonb)', 'execute');`).trim();
    ok("077: §21 service_role retains EXECUTE — a decision, not an inheritance",
      srvExec === "t", `service_role execute = ${srvExec}`);

    // §23 — search_path pinned on all four, with no new warning introduced.
    const unpinned = asA(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public'
        and p.proname in ('enforce_sync_version','push_guarded_rows','guarded_assignments','app_schema_contract')
        and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))
      order by 1;`).trim();
    ok("077: §23 S-45A — every function in this family pins search_path",
      unpinned === "", `still mutable: ${unpinned.split("\n").join(", ")}`);

    // §28 — 0046 adds detection and must not have weakened the 0045 backstop.
    const stillGuarded = asA(`select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid
      where c.relname in ('notes','next_actions') and t.tgname like '%sync_version_guard';`).trim();
    ok("077: §28 the 0045 CAS triggers are untouched — layered defence intact",
      stillGuarded === "2", `${stillGuarded} guard triggers found`);
    // `tryA` returns false when the statement raised — which is what a refusal
    // looks like. An omitted sync_version must still be refused after 0046.
    const guardStillBites = tryA(`update public.notes set title='no' where id='${GN}';`);
    ok("077: §28 …and a sync_version-omitting update is still refused after 0046",
      guardStillBites === false, "the 0045 guard stopped biting — 0046 weakened it");

    // The RPC's own behaviour: accepted vs stale, per row, in one call.
    const R1 = "cccccccc-0000-4000-8000-00000000000c";
    asA(`insert into public.notes(id, body) values ('${R1}', 'rpc base');`);
    const rpcOk = asA(`select public.push_guarded_rows('notes', jsonb_build_array(
        jsonb_build_object('id','${R1}','user_id','${A}','body','rpc current','linked_refs','[]'::jsonb,
                           'tags','{}'::text[],'from_ai_text',false,'archived',false,'sync_version',2,
                           'created_at',now(),'updated_at',now())))::text;`);
    ok("076: §13 the RPC ACCEPTS a current-version row", /"accepted":\s*\["${R1}"\]/.test(rpcOk.replace(/\s/g, "")) || rpcOk.includes(R1), rpcOk.slice(0, 160));
    ok("076: …and applied it", asA(`select body from public.notes where id = '${R1}';`).trim() === "rpc current");
    const rpcStale = asA(`select public.push_guarded_rows('notes', jsonb_build_array(
        jsonb_build_object('id','${R1}','user_id','${A}','body','rpc stale','linked_refs','[]'::jsonb,
                           'tags','{}'::text[],'from_ai_text',false,'archived',false,'sync_version',2,
                           'created_at',now(),'updated_at',now())))::text;`);
    ok("076: §13 the RPC reports a STALE row instead of failing the batch",
      rpcStale.includes('"stale"') && rpcStale.includes(R1) && !/"accepted": *\["/.test(rpcStale), rpcStale.slice(0, 200));
    ok("076: §13 …and the durable body survived the stale attempt",
      asA(`select body from public.notes where id = '${R1}';`).trim() === "rpc current");
    ok("076: §12 the stale row did not prevent a healthy row in the SAME batch",
      (() => {
        const R2 = "dddddddd-0000-4000-8000-00000000000d";
        asA(`insert into public.notes(id, body) values ('${R2}', 'sibling');`);
        const mixed = asA(`select public.push_guarded_rows('notes', jsonb_build_array(
            jsonb_build_object('id','${R1}','user_id','${A}','body','stale again','linked_refs','[]'::jsonb,
                               'tags','{}'::text[],'from_ai_text',false,'archived',false,'sync_version',2,'created_at',now(),'updated_at',now()),
            jsonb_build_object('id','${R2}','user_id','${A}','body','sibling updated','linked_refs','[]'::jsonb,
                               'tags','{}'::text[],'from_ai_text',false,'archived',false,'sync_version',2,
                           'created_at',now(),'updated_at',now())))::text;`);
        return asA(`select body from public.notes where id = '${R2}';`).trim() === "sibling updated" && mixed.includes("stale");
      })());
    ok("076: §28 the RPC refuses a table it does not guard",
      !tryA(`select public.push_guarded_rows('goals', '[]'::jsonb);`));

    /* ======================================================================
     * LIFEOS-078 — 0047, Goal horizon / successor / history (§11).
     * ====================================================================== */

    const GOAL_OLD = "eeeeeeee-0000-4000-8000-00000000001a";
    const GOAL_NEW = "eeeeeeee-0000-4000-8000-00000000001b";
    const GOAL_SUC = "eeeeeeee-0000-4000-8000-00000000001c";

    // §7. THE deployment-order guarantee: a pre-078 client writes the OLD row
    // shape, naming none of the three new columns, and it must remain valid.
    ok("078: §7 an OLD-shape goal insert still works after 0047",
      tryA(`insert into public.goals(id, title, description, status, priority, notes, tags,
                                     linked_workspaces, linked_knowledge)
            values ('${GOAL_OLD}', 'Old client goal', '', 'active', 'medium', '',
                    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb);`));
    ok("078: §7 …and an OLD-shape UPDATE too",
      tryA(`update public.goals set title = 'Old client goal, edited' where id = '${GOAL_OLD}';`));
    // The NOT NULL column must not be what breaks that client.
    const histDefault = asA(`select history::text from public.goals where id = '${GOAL_OLD}';`).trim();
    ok("078: §10 history defaults to an empty array for a row that never named it",
      histDefault === "[]", `history = ${histDefault}`);
    const oldHorizon = asA(`select coalesce(horizon, 'NULL') from public.goals where id = '${GOAL_OLD}';`).trim();
    ok("078: §9 …and an existing goal is NOT back-filled with a guessed horizon",
      oldHorizon === "NULL", `horizon = ${oldHorizon}`);

    // §8. The CHECK: the five values, plus NULL, and nothing else.
    for (const h of ["now", "near", "medium", "long", "life"]) {
      ok(`078: §8 horizon '${h}' is accepted`,
        tryA(`update public.goals set horizon = '${h}' where id = '${GOAL_OLD}';`));
    }
    ok("078: §8 NULL is accepted — \"not said yet\" is a real state",
      tryA(`update public.goals set horizon = null where id = '${GOAL_OLD}';`));
    ok("078: §8 a value outside the five is REFUSED by the database",
      !tryA(`update public.goals set horizon = 'eventually' where id = '${GOAL_OLD}';`));
    ok("078: §8 …including the empty string, which is not a horizon",
      !tryA(`update public.goals set horizon = '' where id = '${GOAL_OLD}';`));
    ok("078: §8 …and the constraint also guards INSERT",
      !tryA(`insert into public.goals(id, title, horizon) values (gen_random_uuid(), 'Bad', 'someday');`));

    // §10. history is jsonb and takes what the client writes.
    ok("078: §10 an append-only history array round-trips",
      tryA(`update public.goals set history = '[{"id":"h1","at":"2026-09-01T10:00:00Z","kind":"created"}]'::jsonb
            where id = '${GOAL_OLD}';`));
    const histBack = asA(`select history->0->>'kind' from public.goals where id = '${GOAL_OLD}';`).trim();
    ok("078: §10 …and reads back intact", histBack === "created", `got ${histBack}`);
    ok("078: §10 history cannot be set to NULL — the column is NOT NULL",
      !tryA(`update public.goals set history = null where id = '${GOAL_OLD}';`));

    // §9. The successor FK, and the deletion behaviour it was chosen for.
    asA(`insert into public.goals(id, title) values ('${GOAL_NEW}', 'Predecessor'), ('${GOAL_SUC}', 'Successor');`);
    ok("078: §9 a successor pointing at a real goal is accepted",
      tryA(`update public.goals set successor_goal_id = '${GOAL_SUC}', status = 'replaced' where id = '${GOAL_NEW}';`));
    ok("078: §9 a successor pointing at nothing is REFUSED by the FK",
      !tryA(`update public.goals set successor_goal_id = '99999999-0000-4000-8000-999999999999' where id = '${GOAL_NEW}';`));
    // The whole reason for SET NULL rather than CASCADE: deleting the goal you
    // moved on TO must not delete the record of where you came from.
    asA(`delete from public.goals where id = '${GOAL_SUC}';`);
    const predAlive = asA(`select count(*) from public.goals where id = '${GOAL_NEW}';`).trim();
    ok("078: §9 deleting the successor does NOT delete the predecessor",
      predAlive === "1", `${predAlive} predecessor rows`);
    const predSucc = asA(`select coalesce(successor_goal_id::text, 'NULL') from public.goals where id = '${GOAL_NEW}';`).trim();
    ok("078: §9 …and its pointer is SET NULL, never left dangling",
      predSucc === "NULL", `successor_goal_id = ${predSucc}`);
    const predStatus = asA(`select status from public.goals where id = '${GOAL_NEW}';`).trim();
    ok("078: §9 …while the predecessor's own status is untouched — it WAS replaced",
      predStatus === "replaced", `status = ${predStatus}`);
    // An unindexed referencing column makes every goal DELETE seq-scan.
    const succIdx = asA(`select count(*) from pg_indexes
      where schemaname='public' and tablename='goals' and indexdef like '%successor_goal_id%';`).trim();
    ok("078: §9 the referencing column is indexed", succIdx === "1", `${succIdx} matching indexes`);

    // §3. The contract, re-read from the database after 0047.
    const c78 = asA(`select public.app_schema_contract()::text;`).trim();
    let p78 = {};
    try { p78 = JSON.parse(c78); } catch { /* assertions below fail loudly */ }
    ok("078: §3 the contract generation is now 3", p78.contract === 3, JSON.stringify(p78.contract));
    ok("078: §6 min_client_contract remains 1 — 0047 is additive",
      p78.min_client_contract === 1, JSON.stringify(p78.min_client_contract));
    ok("078: §3 goal_horizons is advertised at level 1",
      p78.capabilities?.goal_horizons === 1, JSON.stringify(p78.capabilities));
    ok("078: §3 …and the 0046 capabilities are UNCHANGED, not replaced",
      p78.capabilities?.guarded_notes === 2 && p78.capabilities?.guarded_next_actions === 2,
      JSON.stringify(p78.capabilities));
    ok("078: §3 the payload still never leaks the migration ledger",
      !/migration|schema_migrations|\b004[0-9]\b/i.test(c78), c78);

    // §3. `create or replace` must not have relaxed the function's security.
    const sec78 = asA(`select case when p.prosecdef then 'definer' else 'invoker' end
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname='public' and p.proname='app_schema_contract';`).trim();
    ok("078: §3 app_schema_contract is still SECURITY INVOKER after the replace",
      sec78 === "invoker", `it is ${sec78}`);
    const path78 = asA(`select coalesce(array_to_string(p.proconfig, ','), 'NONE')
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname='app_schema_contract';`).trim();
    ok("078: §3 …and search_path is still pinned (S-45A)",
      path78 === "search_path=pg_catalog, public", `proconfig = ${path78}`);

    // §3. The grants, against an environment that reproduces Supabase's
    // default privileges — so a silent re-grant to anon would be VISIBLE here.
    const anon78 = asA(`select has_function_privilege('anon', 'public.app_schema_contract()', 'execute');`).trim();
    ok("078: §3 anon still cannot execute the contract function", anon78 === "f", `anon execute = ${anon78}`);
    const auth78 = asA(`select has_function_privilege('authenticated', 'public.app_schema_contract()', 'execute');`).trim();
    ok("078: §3 …while authenticated still can", auth78 === "t", `authenticated execute = ${auth78}`);

    // §11. 0047 must not have weakened anything 0045 or 0046 established.
    const guards78 = asA(`select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid
      where c.relname in ('notes','next_actions') and t.tgname like '%sync_version_guard';`).trim();
    ok("078: §11 the 0045 CAS triggers survive 0047", guards78 === "2", `${guards78} guard triggers`);
    ok("078: §11 …and a sync_version-omitting update is still refused",
      tryA(`update public.notes set title='no' where id='${GN}';`) === false);
    const unpinned78 = asA(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public'
        and p.proname in ('enforce_sync_version','push_guarded_rows','guarded_assignments','app_schema_contract')
        and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'))
      order by 1;`).trim();
    ok("078: §11 every function in the family still pins search_path",
      unpinned78 === "", `still mutable: ${unpinned78.split("\n").join(", ")}`);
    const gaAnon78 = asA(`select has_function_privilege('anon', 'public.guarded_assignments(text)', 'execute');`).trim();
    ok("078: §11 …and 0046's S-45B revoke still holds", gaAnon78 === "f", `anon execute = ${gaAnon78}`);

    // Two-user isolation on the new columns: a new column inherits the table's
    // policies, but that is worth PROVING rather than assuming.
    const bSeesGoals = psql("rc_clean", `set role rc_app; set app.uid='${B}'; select count(*) from public.goals where horizon is not null;`).trim();
    ok("078: user B sees none of user A's horizons", bSeesGoals === "0", `${bSeesGoals} rows`);

    asA(`delete from public.goals where id in ('${GOAL_OLD}', '${GOAL_NEW}');`);

    // §5. The UPGRADE, on its own database: what 0046 advertises, and what
    // applying 0047 to it changes. Run here rather than inferred from the head,
    // because "the contract moved when the columns arrived" is the claim the
    // whole deployment order rests on.
    {
      createDbWithAuth("rc_0046");
      applyChain("rc_0046", files.filter((f) => Number(f.slice(0, 4)) <= 46));
      const at46 = psql("rc_0046", `select public.app_schema_contract()::text;`).trim();
      let p46 = {};
      try { p46 = JSON.parse(at46); } catch { /* assertions below fail loudly */ }
      ok("078: §5 a database at 0046 advertises contract 2", p46.contract === 2, JSON.stringify(p46.contract));
      ok("078: §5 …and does NOT claim goal_horizons",
        p46.capabilities?.goal_horizons === undefined, JSON.stringify(p46.capabilities));
      // And the goals table genuinely lacks the columns — which is WHY the
      // client must gate rather than try.
      const cols46 = psql("rc_0046", `select count(*) from information_schema.columns
        where table_schema='public' and table_name='goals'
          and column_name in ('horizon','successor_goal_id','history');`).trim();
      ok("078: §5 …because the columns are genuinely absent at 0046", cols46 === "0", `${cols46} of 3 present`);

      applyChain("rc_0046", files.filter((f) => Number(f.slice(0, 4)) === 47));
      const at47 = psql("rc_0046", `select public.app_schema_contract()::text;`).trim();
      let p47 = {};
      try { p47 = JSON.parse(at47); } catch { /* assertions below fail loudly */ }
      ok("078: §5 applying 0047 raises the contract to 3", p47.contract === 3, JSON.stringify(p47.contract));
      ok("078: §5 …and advertises goal_horizons in the SAME step as the columns",
        p47.capabilities?.goal_horizons === 1
        && psql("rc_0046", `select count(*) from information_schema.columns
             where table_schema='public' and table_name='goals'
               and column_name in ('horizon','successor_goal_id','history');`).trim() === "3",
        JSON.stringify(p47.capabilities));
      ok("078: §6 …while min_client_contract stays 1 across the upgrade",
        p46.min_client_contract === 1 && p47.min_client_contract === 1,
        `${p46.min_client_contract} -> ${p47.min_client_contract}`);
      psql("postgres", `drop database if exists rc_0046 with (force);`);
    }

    // C-4: the checksum column must hold a 64-character SHA-256 hex digest.
    // Checked before writing any code that assumed it — the alternative was a
    // migration, and the brief's rule is zero migrations unless forced.
    const sumType = asA(`select data_type from information_schema.columns
      where table_schema='public' and table_name='reading_document_files' and column_name='checksum';`).trim();
    ok("075: checksum is an unbounded text column, so SHA-256 needs no migration",
      sumType === "text", `type is ${sumType}`);
    ok("075: …and a full 64-character digest is accepted",
      tryA(`insert into public.reading_document_files(id, document_id, storage_path, filename, checksum)
            values (gen_random_uuid(), gen_random_uuid(), '${A}/x/y.pdf', 'y.pdf', repeat('9', 64));`));

    // Occurrence identity: the anti-duplicate guarantee.
    asA(`insert into public.recurrence_completions(id, action_id, occurrence_date) values (gen_random_uuid(), '${AID}', date '2026-08-23');`);
    ok("061: a duplicate (action, occurrence) completion is refused",
      !tryA(`insert into public.recurrence_completions(id, action_id, occurrence_date) values (gen_random_uuid(), '${AID}', date '2026-08-23');`));
    const one = asA(`select count(*) from public.recurrence_completions where action_id = '${AID}';`).trim();
    ok("061: exactly one completion row survives the duplicate attempt", one === "1", `${one} rows`);

    // Deleting the source takes its derived history with it — the deliberate
    // privacy position of §6 of the continuation brief.
    asA(`delete from public.next_actions where id = '${AID}';`);
    const after = asA(`select count(*) from public.recurrence_completions where action_id = '${AID}';`).trim();
    ok("061: deleting a recurring action cascades its completion history", after === "0", `${after} rows`);

    // Events: constraints, and a malformed rule that must still LOAD.
    const EV = "dddddddd-0000-0000-0000-00000000000d";
    ok("061: an event with a start and a later end is accepted",
      tryA(`insert into public.events(id, title, date, start_time, end_time) values ('${EV}', 'Class', current_date, '09:00', '10:30');`));
    ok("061: an overnight event is refused rather than reordered",
      !tryA(`insert into public.events(id, title, date, start_time, end_time) values (gen_random_uuid(), 'Party', current_date, '23:00', '01:00');`));
    ok("061: an all-day event with a start time is refused",
      !tryA(`insert into public.events(id, title, date, all_day, start_time) values (gen_random_uuid(), 'Holiday', current_date, true, '09:00');`));
    ok("061: an end time with no start is refused",
      !tryA(`insert into public.events(id, title, date, end_time) values (gen_random_uuid(), 'Dangling', current_date, '10:00');`));
    // Malformed recurrence JSONB is a LOAD-PATH concern, not a write barrier:
    // the row must be storable and readable so the client can ignore the rule
    // and keep the event (§9 of the continuation brief).
    ok("061: an event with a malformed recurrence rule still stores",
      tryA(`insert into public.events(id, title, date, recurrence) values (gen_random_uuid(), 'Broken rule', current_date, '{"frequency":"fortnightly"}'::jsonb);`));
    const loads = asA(`select count(*) from public.events;`).trim();
    ok("061: and every event row still loads", Number(loads) >= 2, `${loads} rows`);

    // 0041 — external calendar identity (LIFEOS-067). Both guarantees are
    // enforced in the DATABASE, because the TypeScript that writes these rows is
    // exactly the thing a bug would live in.
    //
    // The unique index is only meaningful if identity is COMPLETE: Postgres
    // treats NULLs as distinct, so a row with a null calendar id would import
    // twice and the index would not notice. That is what the CHECK prevents.
    ok("067: a complete external identity is accepted",
      tryA(`insert into public.events(id, title, date, all_day, external_provider, external_calendar_id, external_event_id)
            values (gen_random_uuid(), 'Dentist', current_date, true, 'google', 'primary@example.com', 'evt-1');`));
    ok("067: provider + event id with NO calendar id is refused",
      !tryA(`insert into public.events(id, title, date, all_day, external_provider, external_event_id)
             values (gen_random_uuid(), 'Half', current_date, true, 'google', 'evt-2');`));
    ok("067: a calendar id with no provider is refused",
      !tryA(`insert into public.events(id, title, date, all_day, external_calendar_id)
             values (gen_random_uuid(), 'Half', current_date, true, 'primary@example.com');`));
    ok("067: an external_updated_at with no identity is refused",
      !tryA(`insert into public.events(id, title, date, all_day, external_updated_at)
             values (gen_random_uuid(), 'Orphan stamp', current_date, true, now());`));
    ok("067: importing the SAME external event twice is refused",
      !tryA(`insert into public.events(id, title, date, all_day, external_provider, external_calendar_id, external_event_id)
             values (gen_random_uuid(), 'Dentist again', current_date, true, 'google', 'primary@example.com', 'evt-1');`));
    ok("067: the same event id in a DIFFERENT calendar is a different event",
      tryA(`insert into public.events(id, title, date, all_day, external_provider, external_calendar_id, external_event_id)
            values (gen_random_uuid(), 'Work dentist', current_date, true, 'google', 'work@example.com', 'evt-1');`));
    // The partial index must not constrain purely local events, which are the
    // overwhelming majority and all carry four NULLs.
    ok("067: two local events with no identity never collide",
      tryA(`insert into public.events(id, title, date, all_day) values (gen_random_uuid(), 'Local A', current_date, true);`)
      && tryA(`insert into public.events(id, title, date, all_day) values (gen_random_uuid(), 'Local B', current_date, true);`));
    // Unlinking (disconnect) must be a legal transition, not a constraint fight.
    ok("067: clearing identity on disconnect is accepted",
      tryA(`update public.events set external_provider = null, external_calendar_id = null,
            external_event_id = null, external_updated_at = null where external_event_id = 'evt-1' and external_calendar_id = 'work@example.com';`));
    // And a token must never end up here. Asserted as an absence of columns.
    const tokenCols = asA(`select count(*) from information_schema.columns
      where table_schema='public' and table_name='events'
      and (column_name ilike '%token%' or column_name ilike '%secret%' or column_name ilike '%refresh%');`).trim();
    ok("067: no credential-shaped column exists on events", tokenCols === "0", `${tokenCols} columns`);

    // 0042 — integration account linking (LIFEOS-068). The guarantees that
    // matter here are about REACHABILITY and SECRETS, so they are proved
    // against real Postgres rather than trusted to the client.
    const IA = "eeeeeeee-0000-0000-0000-00000000000e";

    // The credential table lives OUTSIDE `public`, which is the whole point:
    // PostgREST exposes `public`, so a table that is not in it has no REST path.
    const credInPublic = asA(`select count(*) from information_schema.tables
      where table_schema='public' and table_name='integration_credentials';`).trim();
    ok("068: the credential table is NOT in the public schema", credInPublic === "0", `${credInPublic} found`);
    // Asked as the SUPERUSER, because `information_schema` only shows what the
    // querying role may reach — and the app role deliberately may not reach this
    // table at all. That invisibility is asserted separately, just below.
    const credExists = psql("rc_clean", `select count(*) from pg_tables
      where schemaname='private' and tablename='integration_credentials';`).trim();
    ok("068: …it exists in the private schema", credExists === "1", `${credExists} found`);
    // The app role cannot even SEE it — the strongest form of the guarantee.
    const credVisible = asA(`select count(*) from information_schema.tables
      where table_schema='private' and table_name='integration_credentials';`).trim();
    ok("068: …and the application role cannot see it at all", credVisible === "0", `${credVisible} visible`);
    ok("068: …nor select from it",
      !tryA(`select count(*) from private.integration_credentials;`));

    // No plaintext token column can exist even by mistake.
    const plaintextCols = asA(`select count(*) from information_schema.columns
      where table_schema='private' and table_name='integration_credentials'
      and column_name in ('access_token','refresh_token','id_token','client_secret','token','secret');`).trim();
    ok("068: no plaintext token column exists on the credential table", plaintextCols === "0", `${plaintextCols} columns`);
    const publicSecretCols = asA(`select count(*) from information_schema.columns
      where table_schema='public'
      and (column_name in ('access_token','refresh_token','id_token','client_secret')
           or column_name ilike '%client_secret%');`).trim();
    ok("068: no secret-shaped column exists anywhere in public", publicSecretCols === "0", `${publicSecretCols} columns`);

    // The API roles must not be able to reach the private schema at all.
    const anonUsage = asA(`select count(*) from information_schema.role_usage_grants
      where object_schema='private' and grantee in ('anon','authenticated');`).trim();
    ok("068: the API roles hold no grant on the private schema", anonUsage === "0", `${anonUsage} grants`);
    const credGrants = asA(`select count(*) from information_schema.role_table_grants
      where table_schema='private' and grantee in ('anon','authenticated');`).trim();
    ok("068: …and none on the credential table", credGrants === "0", `${credGrants} grants`);

    // Status is a closed set, and `connected` must be fully identified.
    asA(`insert into public.integration_accounts(id, provider, status) values ('${IA}', 'google', 'pending');`);
    ok("068: a pending integration with no provider account id is legal",
      asA(`select count(*) from public.integration_accounts where id = '${IA}';`).trim() === "1");
    ok("068: an unknown status is refused",
      !tryA(`update public.integration_accounts set status = 'banana' where id = '${IA}';`));
    ok("068: connecting without a provider account id is refused",
      !tryA(`update public.integration_accounts set status = 'connected' where id = '${IA}';`));
    ok("068: connecting WITH an identity and a date is accepted",
      tryA(`update public.integration_accounts set status='connected', provider_account_id='goog-1', connected_at=now() where id = '${IA}';`));

    // One canonical link per provider account (§18).
    ok("068: a second link to the SAME provider account is refused",
      !tryA(`insert into public.integration_accounts(id, provider, provider_account_id, status, connected_at)
             values (gen_random_uuid(), 'google', 'goog-1', 'connected', now());`));
    ok("068: a different provider account is a different link",
      tryA(`insert into public.integration_accounts(id, provider, provider_account_id, status, connected_at)
            values (gen_random_uuid(), 'google', 'goog-2', 'connected', now());`));
    ok("068: several pending rows can coexist",
      tryA(`insert into public.integration_accounts(id, provider, status) values (gen_random_uuid(), 'google', 'pending');`)
      && tryA(`insert into public.integration_accounts(id, provider, status) values (gen_random_uuid(), 'google', 'pending');`));

    // OAuth state: hashed, expiring, one-time.
    const SH = "a".repeat(64);
    ok("068: a state row requires a sha256-shaped hash",
      !tryA(`insert into public.integration_oauth_states(state_hash, provider, verifier_ciphertext, verifier_iv, verifier_tag, verifier_key_version, expires_at)
             values ('not-a-hash', 'google', 'c', 'i', 't', 1, now() + interval '10 minutes');`));
    ok("068: a valid state row is accepted",
      tryA(`insert into public.integration_oauth_states(state_hash, provider, verifier_ciphertext, verifier_iv, verifier_tag, verifier_key_version, expires_at)
            values ('${SH}', 'google', 'c', 'i', 't', 1, now() + interval '10 minutes');`));
    ok("068: a state that expires before it was created is refused",
      !tryA(`insert into public.integration_oauth_states(state_hash, provider, verifier_ciphertext, verifier_iv, verifier_tag, verifier_key_version, expires_at)
             values ('${"b".repeat(64)}', 'google', 'c', 'i', 't', 1, now() - interval '1 minute');`));
    // The atomic claim: exactly one of two identical statements can win.
    const first = asA(`update public.integration_oauth_states set consumed_at = now()
      where state_hash = '${SH}' and consumed_at is null and expires_at > now() returning state_hash;`).trim();
    const second = asA(`update public.integration_oauth_states set consumed_at = now()
      where state_hash = '${SH}' and consumed_at is null and expires_at > now() returning state_hash;`).trim();
    ok("068: a state can be claimed exactly once", first !== "" && second === "", `first='${first}' second='${second}'`);

    // §16/§29. Deleting the user takes metadata, states and credentials with it.
    // Seeded as the SUPERUSER on purpose: the application role cannot reach this
    // schema, which is the guarantee asserted above. A privileged connection is
    // what a future credential vault would use, and it is what the cascade
    // behaviour below has to be proved against.
    const asSuper = (sql) => psql("rc_clean", sql);
    const trySuper = (sql) => { try { psql("rc_clean", sql); return true; } catch { return false; } };
    asSuper(`insert into private.integration_credentials(integration_account_id, access_ciphertext, access_iv, access_tag, key_version)
             values ('${IA}', 'c', 'i', 't', 1);`);
    ok("068: a refresh envelope must be complete or absent",
      !trySuper(`update private.integration_credentials set refresh_ciphertext = 'c' where integration_account_id = '${IA}';`));
    ok("068: …and a complete one is accepted",
      trySuper(`update private.integration_credentials
                set refresh_ciphertext='c', refresh_iv='i', refresh_tag='t' where integration_account_id = '${IA}';`));
    psql("rc_clean", `delete from auth.users where id = '${A}';`);
    const leftAccounts = psql("rc_clean", `select count(*) from public.integration_accounts;`).trim();
    const leftStates = psql("rc_clean", `select count(*) from public.integration_oauth_states;`).trim();
    const leftCreds = psql("rc_clean", `select count(*) from private.integration_credentials;`).trim();
    ok("068: deleting the user removes integration metadata", leftAccounts === "0", `${leftAccounts} rows`);
    ok("068: …and their pending OAuth states", leftStates === "0", `${leftStates} rows`);
    ok("068: …and every credential — no orphaned secret survives", leftCreds === "0", `${leftCreds} rows`);
    ok("061: a non-object recurrence is refused",
      !tryA(`insert into public.events(id, title, date, recurrence) values (gen_random_uuid(), 'Bad type', current_date, '"weekly"'::jsonb);`));

    // Two-user isolation on both new tables.
    const asB = (sql) => psql("rc_clean", `set role rc_app; set app.uid='${B}'; ${sql}`);
    const bSeesEvents = asB(`select count(*) from public.events;`).trim();
    ok("061: user B sees none of user A's events", bSeesEvents === "0", `${bSeesEvents} rows`);
    const bSeesCompletions = asB(`select count(*) from public.recurrence_completions;`).trim();
    ok("061: user B sees none of user A's completion history", bSeesCompletions === "0", `${bSeesCompletions} rows`);

    /*
     * 0049 — ai_consent, proved against the database rather than by reading the
     * policy text. The chain-wide `auth.uid()` check below says every policy
     * mentions the right function; these say the right things actually happen.
     *
     * This table is the one place in LifeOS where a wrong answer sends a
     * person's journal to a third party, so "the SQL looks correct" is not the
     * standard it has to meet.
     *
     * Both users are re-created first: the 068 cascade assertions above delete
     * user A on purpose, to prove that removing an account removes its
     * credentials. Anything after that point has to re-establish its own
     * fixtures rather than assume the ones it was handed still exist.
     */
    psql("rc_clean", `insert into auth.users(id) values ('${A}'), ('${B}') on conflict do nothing;`);
    ok("0049: a person can record their own consent",
      tryA(`insert into public.ai_consent(user_id, external_ai) values ('${A}', true);`));
    const aSees = asA(`select count(*) from public.ai_consent;`).trim();
    ok("0049: …and read it back", aSees === "1", `${aSees} rows`);
    const bSeesConsent = asB(`select count(*) from public.ai_consent;`).trim();
    ok("0049: user B sees none of user A's consent", bSeesConsent === "0", `${bSeesConsent} rows`);
    // The `with check` on insert: a row cannot be created in another name.
    ok("0049: user B cannot record consent AS user A",
      !((sql) => { try { psql("rc_clean", `set role rc_app; set app.uid='${B}'; ${sql}`); return true; } catch { return false; } })(
        `insert into public.ai_consent(user_id, external_ai) values ('${A}', true);`));
    // The `with check` on update: an existing row cannot be moved to another name.
    ok("0049: a consent row cannot be reassigned to another account",
      !tryA(`update public.ai_consent set user_id = '${B}' where user_id = '${A}';`));
    // No DELETE policy, so revocation leaves evidence rather than erasing it.
    const deletedConsent = asA(`delete from public.ai_consent where user_id = '${A}'; select count(*) from public.ai_consent;`).trim();
    ok("0049: consent cannot be deleted — revocation is a flag, not an erasure",
      deletedConsent === "1", `${deletedConsent} rows remain`);
    // Default-deny: a row created without naming the flags authorizes nothing.
    asA(`delete from public.ai_consent where false;`);
    psql("rc_clean", `delete from public.ai_consent where user_id = '${A}';`);
    ok("0049: a row created without naming the flags authorizes nothing",
      asA(`insert into public.ai_consent(user_id) values ('${A}');
           select (external_ai or external_embeddings)::text from public.ai_consent where user_id='${A}';`).trim() === "false");
    psql("rc_clean", `delete from public.ai_consent where user_id = '${A}';`);

    /*
     * The other half of "there is no DELETE policy".
     *
     * Withholding DELETE is only defensible if the record still goes when the
     * account does — otherwise it is data a person cannot get rid of. The
     * audit (`scripts/audit-rls.mjs`) states that `on delete cascade` handles
     * it; this is the assertion that the cascade is real, on a real cluster,
     * rather than a sentence in a comment.
     */
    psql("rc_clean", `insert into auth.users(id) values ('${A}') on conflict do nothing;`);
    asA(`insert into public.ai_consent(user_id, external_ai) values ('${A}', true);`);
    psql("rc_clean", `delete from auth.users where id = '${A}';`);
    const afterCascade = psql("rc_clean", `select count(*) from public.ai_consent where user_id = '${A}';`).trim();
    ok("0049: deleting the account removes the consent record (cascade)",
      afterCascade === "0", `${afterCascade} rows survived account deletion`);
    psql("rc_clean", `insert into auth.users(id) values ('${A}') on conflict do nothing;`);

    asA(`delete from public.events where id is not null;`);
  }

  // Deleting an account relies on this: every public table that names a user must
  // go with that user, or records would outlive the account they belong to.
  const kept = psql("rc_clean", `select c.table_name from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'user_id' and not exists (
      select 1 from pg_constraint k where k.contype = 'f' and k.confdeltype = 'c'
        and k.confrelid = 'auth.users'::regclass and k.conrelid = format('public.%I', c.table_name)::regclass)
    order by 1;`).trim();
  ok("deleting an account deletes its rows in every user-owned table", kept === "", `no cascade: ${kept.replace(/\n/g, ", ")}`);

  // Every user-owned policy references auth.uid() (isolation is by policy, not luck).
  const weakPolicies = psql("rc_clean", `select distinct tablename from pg_policies where schemaname='public' and coalesce(qual,'')||coalesce(with_check,'') not like '%uid%' order by 1;`).trim();
  ok("every policy scopes to auth.uid()", weakPolicies === "", `policies not scoped by uid: ${weakPolicies.replace(/\n/g, ", ")}`);
}

/** Refuse to rehearse unless the server offers the REAL pgvector extension. */
/**
 * B2 — two-user isolation, measured on every table rather than argued from three.
 *
 * ## The gap this closes
 *
 * Isolation was asserted structurally — RLS on, >=1 policy, every policy's text
 * containing `uid`, `user_id` defaulting to `auth.uid()` — plus BEHAVIOURAL
 * checks on exactly three tables (events, recurrence_completions, horizons).
 * The structural half is a substring test: `using (auth.uid() is not null)`
 * contains `uid`, scopes nothing, and would hand every authenticated user every
 * row in the table while the rehearsal stayed green. Sixty-two tables rested on
 * that.
 *
 * In the same spirit as SUPABASE_DEFAULT_PRIVILEGES above — a test that cannot
 * reproduce the hazard it claims to protect against is not evidence.
 *
 * ## Why it also proves A CAN see their own rows
 *
 * An isolation test alone is passed trivially by `using (false)`: nobody sees
 * anything, including the owner, and "B sees 0 rows" is perfectly satisfied by a
 * table nobody can read. So each table is asserted from both sides — the owner
 * reads their row, the stranger reads nothing. Neither assertion is worth much
 * without the other.
 *
 * ## Why the rows are generated rather than written by hand
 *
 * Sixty-five tables. Hand-written fixtures for three of them is precisely how
 * the other sixty-two came to be covered by a substring match. Required columns
 * are filled from `information_schema` by type, foreign keys are resolved to a
 * real parent row, and the pass repeats so a table whose parent is filled later
 * still gets its turn.
 */
function verifyTenantIsolation(db) {
  const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const sup = (sql) => psql(db, sql);
  const asUser = (uid, sql) => psql(db, `set role rc_app; set app.uid='${uid}'; ${sql}`);

  sup(`insert into auth.users(id) values ('${A}'), ('${B}') on conflict do nothing;`);

  const tables = sup(`select tablename from pg_tables where schemaname='public' order by 1;`)
    .split("\n").map((x) => x.trim()).filter((x) => /^[a-z_]+$/.test(x));

  const columnsOf = (t) => sup(
    `select column_name||'~'||data_type||'~'||is_nullable||'~'||coalesce(column_default,'')
     from information_schema.columns where table_schema='public' and table_name='${t}' order by ordinal_position;`)
    .split("\n").map((x) => x.trim()).filter(Boolean)
    .map((r) => { const [name, type, nullable, def] = r.split("~"); return { name, type, nullable, def }; });

  const foreignKeysOf = (t) => Object.fromEntries(sup(
    `select kcu.column_name||'~'||ccu.table_name||'~'||ccu.column_name
     from information_schema.table_constraints tc
     join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name
     join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
     where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public' and tc.table_name = '${t}';`)
    .split("\n").map((x) => x.trim()).filter(Boolean)
    .map((r) => { const [c, rt, rc] = r.split("~"); return [c, { rt, rc }]; }));

  const literalFor = (col) => {
    // `expires_at` is not decoration: integration_oauth_states CHECKs that it is
    // after `created_at`, so a bare now() for both is refused — correctly.
    if (/expires|expiry|valid_until/.test(col.name)) return "now() + interval '1 hour'";
    // integration_oauth_states CHECKs `state_hash ~ '^[0-9a-f]{64}$'`. The
    // constraint is telling us what a valid row is, so satisfy it rather than
    // work around it: two md5s are exactly 64 hex characters.
    if (/hash/.test(col.name) && /char|text/.test(col.type)) return "md5(random()::text) || md5(random()::text)";
    if (/uuid/.test(col.type)) return "gen_random_uuid()";
    if (/timestamp|date/.test(col.type)) return "now()";
    if (/bool/.test(col.type)) return "false";
    if (/int|numeric|real|double/.test(col.type)) return "1";
    if (/json/.test(col.type)) return `'{}'::jsonb`;
    if (/ARRAY/.test(col.type)) return `'{}'`;
    if (/USER-DEFINED|vector/.test(col.type)) return "null";
    return `'zz'`;
  };

  const seeded = new Set();
  const unseeded = {};
  for (let pass = 0; pass < 6 && seeded.size < tables.length; pass++) {
    for (const t of tables) {
      if (seeded.has(t)) continue;
      const cols = columnsOf(t), fk = foreignKeysOf(t);
      const required = cols.filter((c) => c.name === "id" || c.name === "user_id" || (c.nullable === "NO" && !c.def));
      const pairs = []; let waitingOnParent = false;
      for (const c of required) {
        if (c.name === "user_id") { pairs.push([c.name, `'${A}'`]); continue; }
        if (fk[c.name] && c.name !== "id") {
          const schema = fk[c.name].rt === "users" ? "auth" : "public";
          const parent = sup(`select ${fk[c.name].rc} from ${schema}.${fk[c.name].rt} limit 1;`).trim();
          if (!parent) { waitingOnParent = true; break; }
          pairs.push([c.name, `'${parent}'`]);
          continue;
        }
        pairs.push([c.name, literalFor(c)]);
      }
      if (waitingOnParent) { unseeded[t] = "a parent row did not exist yet"; continue; }
      try {
        sup(`insert into public.${t}(${pairs.map((p) => p[0]).join(",")}) values (${pairs.map((p) => p[1]).join(",")});`);
        seeded.add(t); delete unseeded[t];
      } catch (e) { unseeded[t] = String(e.stderr || e.message || e).replace(/\s+/g, " ").slice(0, 100); }
    }
  }

  ok("B2: every public table could be given a row to test with",
    Object.keys(unseeded).length === 0,
    Object.entries(unseeded).map(([t, why]) => `${t}: ${why}`).join(" | "));

  // Both directions, per table. Either one alone is passed by a broken policy.
  const ownerBlind = [], strangerSees = [];
  for (const t of [...seeded].sort()) {
    const mine = asUser(A, `select count(*) from public.${t};`).trim();
    if (mine === "0") ownerBlind.push(t);
    const theirs = asUser(B, `select count(*) from public.${t};`).trim();
    if (theirs !== "0") strangerSees.push(`${t}=${theirs}`);
  }
  ok(`B2: the owner reads their own row in all ${seeded.size} tables`,
    ownerBlind.length === 0, `unreadable by their owner: ${ownerBlind.join(", ")}`);
  ok(`B2: a second account reads NOTHING in all ${seeded.size} tables`,
    strangerSees.length === 0, `leaked to a stranger: ${strangerSees.join(", ")}`);

  // Reading is not the only way to reach another person's data.
  const writable = [], deletable = [];
  for (const t of [...seeded].sort()) {
    const up = asUser(B, `with x as (update public.${t} set user_id = user_id returning 1) select count(*) from x;`).trim();
    if (up !== "0") writable.push(`${t}=${up}`);
    const del = asUser(B, `with x as (delete from public.${t} returning 1) select count(*) from x;`).trim();
    if (del !== "0") deletable.push(`${t}=${del}`);
  }
  ok("B2: a second account can UPDATE nothing of theirs", writable.length === 0, `updatable: ${writable.join(", ")}`);
  ok("B2: a second account can DELETE nothing of theirs", deletable.length === 0, `deletable: ${deletable.join(", ")}`);

  // Stronger than the substring test: the policy must actually EQUATE a column
  // to auth.uid(), which `auth.uid() is not null` does not.
  const unscoped = sup(
    `select distinct tablename||'.'||policyname from pg_policies where schemaname='public'
     and coalesce(qual,'')||coalesce(with_check,'') !~ '(auth\\.uid\\(\\) = [a-z_]+|[a-z_]+ = auth\\.uid\\(\\))' order by 1;`).trim();
  ok("B2: every policy equates a column to auth.uid(), not merely mentions it",
    unscoped === "", `policies that only mention uid: ${unscoped.replace(/\n/g, ", ")}`);

  sup(`delete from auth.users where id in ('${A}', '${B}');`);
}

function requireRealPgvector() {
  const avail = psql("postgres", `select coalesce(max(default_version), '') from pg_available_extensions where name = 'vector';`).trim();
  if (!avail) return [`pgvector is not installed for this server — install postgresql-${REQUIRED_PG_MAJOR}-pgvector`];
  return [];
}

/** After the chain: prove `vector` is the real extension type, with its operators. */
function verifyPgvectorIsReal(db) {
  const ext = psql(db, `select coalesce(max(extversion), '') from pg_extension where extname = 'vector';`).trim();
  ok("pgvector: extension created by the chain (0010)", !!ext, "no 'vector' row in pg_extension");
  const typtype = psql(db, `select coalesce(max(typtype::text), '') from pg_type where typname = 'vector';`).trim();
  ok("pgvector: `vector` is a base type, not a stand-in domain", typtype === "b", `typtype '${typtype}' (d = domain stand-in)`);
  let dist = "";
  try { dist = psql(db, `select ('[1,2,3]'::vector <=> '[1,2,4]'::vector) > 0;`).trim(); } catch (e) { dist = `error: ${String(e.stderr || e.message).split("\n")[0]}`; }
  ok("pgvector: cosine-distance operator <=> works", dist === "t", dist);
  console.log(`pgvector ${ext || "(absent)"} on PostgreSQL ${psql("postgres", "show server_version;").trim()}`);
}

const missingBeforeStart = preflight();
if (missingBeforeStart.length) notRun(missingBeforeStart);

let failed = false;
try {
  setup();
  const missingInCluster = requireRealPgvector();
  if (missingInCluster.length) { teardown(); notRun(missingInCluster); }
  run();
  verifyPgvectorIsReal("rc_clean");
  verifyTenantIsolation("rc_clean");
} catch (e) {
  failed = true;
  console.error("REHEARSAL ERROR:", e.message);
  if (e.stderr) console.error(String(e.stderr).slice(0, 2000));
} finally {
  teardown();
}

for (const r of results) console.log(`${r.pass ? "✓" : "✗"} ${r.name}${r.pass ? "" : " — " + r.detail}`);
const passed = results.filter((r) => r.pass).length;
const allPass = !failed && passed === results.length && results.length > 0;
console.log(`\n${allPass ? "MIGRATION REHEARSAL PASS" : "MIGRATION REHEARSAL FAIL"} — ${passed}/${results.length} checks`);
process.exit(allPass ? 0 : 1);
