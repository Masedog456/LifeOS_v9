-- LIFEOS-CONSENT — explicit authorization for external AI and embedding providers.
--
-- WHY THIS TABLE EXISTS, AND WHY IT IS NOT A PREFERENCE
--
-- LifeOS holds beliefs, journals, religious and philosophical reflection, and
-- personal circumstances. Sending any of that to a third-party model is a
-- decision only the person can make, so the decision has to be recorded
-- somewhere the browser cannot assert on their behalf.
--
-- Every other user setting in LifeOS lives in the local-first store, which is
-- exactly what makes it the wrong home for this one: that store is editable in
-- the browser, so a consent flag kept there would be a claim the client makes
-- about itself. The API routes that call Anthropic and the embedding provider
-- would then be trusting their caller to tell them whether they are allowed to
-- spend that caller's privacy. This table is read SERVER-SIDE, under the
-- caller's own RLS context, before any provider request is made.
--
-- It is deliberately NOT a synced store domain and raises no capability
-- generation in `app_schema_contract()`: nothing client-visible depends on it,
-- and `CLIENT_CONTRACT` must not move for a table the sync path never touches.
--
-- Additive and rerunnable; migrations 0001–0048 are untouched.

create table if not exists public.ai_consent (
  -- One row per person. The primary key IS the ownership column: nobody can
  -- hold two different answers to "may this product send my writing to an
  -- external model", so there is no id for two rows to disagree about.
  --
  -- `on delete cascade` matters here beyond tidiness: deleting an account must
  -- not leave behind a record that a third party was once authorized.
  user_id              uuid primary key default auth.uid() references auth.users(id) on delete cascade,

  -- The two external processors, held SEPARATELY and defaulting to false.
  --
  -- Separate because they are different disclosures: `external_ai` sends the
  -- text of what you wrote to a model that reads it; `external_embeddings`
  -- sends it to a service that returns numbers. A person may reasonably permit
  -- the second and refuse the first, and collapsing them into one flag would
  -- quietly widen whichever they chose.
  --
  -- False by default because the absence of an answer is not permission. A row
  -- created as a side effect of some other write must not authorize anything.
  external_ai          boolean not null default false,
  external_embeddings  boolean not null default false,

  -- Provenance, so the product can say WHEN rather than merely THAT. These are
  -- the audit trail for a decision about personal data; they are not inputs to
  -- the gate, which reads only the two booleans above.
  granted_at           timestamptz,
  revoked_at           timestamptz,
  updated_at           timestamptz not null default now()
);

alter table public.ai_consent enable row level security;

-- SELECT, INSERT and UPDATE, each scoped to the caller's own row.
--
-- Unlike `billing_subscriptions`, the owner is the writer here: granting and
-- revoking consent is the person's own act, not something a webhook performs
-- for them. `with check` is stated on both writing policies so a row cannot be
-- inserted or updated INTO someone else's name — `using` alone would let an
-- update move a row to another user_id.
--
-- There is deliberately no DELETE policy, and a missing policy is a denial in
-- Postgres. Revocation sets the flag to false and stamps `revoked_at`, which
-- leaves evidence that permission was withdrawn; deleting the row would erase
-- that and read, to the gate, as though consent had never been discussed. Both
-- states refuse external processing, so this costs the person nothing — it only
-- keeps the record honest.
do $$
begin
  drop policy if exists ai_consent_select on public.ai_consent;
  create policy ai_consent_select
    on public.ai_consent
    for select
    using (auth.uid() = user_id);

  drop policy if exists ai_consent_insert on public.ai_consent;
  create policy ai_consent_insert
    on public.ai_consent
    for insert
    with check (auth.uid() = user_id);

  drop policy if exists ai_consent_update on public.ai_consent;
  create policy ai_consent_update
    on public.ai_consent
    for update
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);
end $$;

-- Belt and braces, as in 0048: restate the privileges rather than inherit them,
-- so the refusal survives a future policy edit. Guarded because these roles are
-- Supabase's and this chain must also apply to a stock PostgreSQL cluster (the
-- migration rehearsal runs against one).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    -- A signed-out caller has no row and may not create one. Consent requires
    -- an identity to belong to.
    execute 'revoke all on public.ai_consent from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on public.ai_consent from authenticated';
    -- No DELETE, matching the absent policy above.
    execute 'grant select, insert, update on public.ai_consent to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant select, insert, update, delete on public.ai_consent to service_role';
  end if;
end $$;

comment on table public.ai_consent is
  'Explicit per-account authorization for external AI and embedding providers. Read server-side under the caller''s own RLS context before any provider request; absence of a row means no consent. Never a synced store domain — the browser must not be able to assert this.';
comment on column public.ai_consent.external_ai is
  'True only if this person authorized sending their text to an external language model. Default false: no answer is not permission.';
comment on column public.ai_consent.external_embeddings is
  'True only if this person authorized sending their text to an external embedding service. Held separately from external_ai because it is a different disclosure.';
comment on column public.ai_consent.revoked_at is
  'When consent was last withdrawn. Provenance only — the gate reads the booleans, never these timestamps.';
