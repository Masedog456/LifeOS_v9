> **PROVISIONAL — NOT FINAL.** The canonical structure for this document is
> defined in Project Plan v1.0 §10, which has not yet been supplied to
> Claude Code. The 8-section structure below is a Product Owner-directed
> proposal (updated 2026-07-09). Do not treat section names, order, or
> content as authoritative until confirmed against Plan v1.0 §10. Likewise,
> the directory structure in §4 is provisional pending Project Plan v2.0
> §5.

# PROJECT_MEMORY.md

## 1. Product North Star

LifeOS is an AI-native operating system for lifelong intellectual,
personal, and spiritual formation. It turns books, articles, notes,
conversations, reflections, and lived experience into organized
knowledge, an evolving worldview synthesis, and practical life formation —
via scanning/capture, compiling, categorizing, organizing, note-taking,
quote saving, megathreads, knowledge graphs, and a Constitution Engine
that turns knowledge into an integrated way of life.

Single user. See `VISION.md` for the full statement (also provisional,
pending Product Owner approval).

## 2. Current Sprint Status

- **2026-12-21 — Guided practices and timers:** Today includes proposed
  microsteps for eleven practices, explicit start/pause/resume/reset/next/stop,
  editable step durations and deadline-based reload recovery. Timer expiry never
  advances a step or marks a checklist item complete. Account-scoped device
  settings provide optional open-app reminders, snooze/dismiss and explicitly
  enabled browser alerts/sound. Closed-app reminder delivery is a separately
  scheduled ChatGPT channel; private schedule details stay in the private log.
  No new backend table or provider calls. Account-data clearing removes the
  matching device practice state. Live release verification is tracked privately.


- **2026-12-21 — Free beta and guarded insert ownership:** Owner approved
  free-beta production access; NEXT_PUBLIC_REQUIRE_PAID_ACCESS is false.
  Routine adoption and reload persistence were verified in the signed-in UI.
  Cloud verification found next_actions inserts rejected by RLS: the guarded
  RPC's JSON population does not apply the auth.uid() column default. Adapter
  now supplies the authenticated owner explicitly for guarded actions/notes;
  database ownership policies and invoker permissions remain authoritative.
  Final live verification is tracked in the private development log.


- **2026-12-21 — Daily practice routine:** Added an opt-in Today checklist using
  existing recurring Actions and completion history, plus methods, evidence
  labels, source links and critical limits. No new database schema or AI calls.
  Adoption is explicit and idempotent; edits and cancelled actions are preserved.
  Days use the device's local calendar; unchecked days do not require catch-up.
  There is no separate durable skip record. Spiritual options are voluntary.
  Validation and deployment status are recorded in the change log below.

- 2026-12-16 — AI endpoint privacy hardening (PR #124, review branch): replaced raw exception-message logging in `app/api/ai/route.ts` and `app/api/embed/route.ts`. Provider JSON parsing errors can contain response fragments derived from what the person wrote. **Superseded in its final form by LIFEOS-CONSENT**, which logs a bounded classification (`errorClass`) rather than PR #124's fixed message, so an operator can still distinguish an expired key from a rate limit from a parse bug. The deterministic fallback and the response contract are unchanged. Also made the dated capture smoke assertion independent of the weekday.

- Date: 2026-07-18
- **LIFEOS-025 — Generation 1 Hardening, Coherence & Daily Use: implemented.**
  The capstone sprint: no new reasoning subsystem — the existing product becomes
  a coherent, reliable daily-use system, formally completing Generation 1.
  (1) **Daily Home** (`/today`): a pure PROJECTION over existing state — needs
  attention (active recommendations), to review (pending proposals), continue
  (open dialogues + unresolved tensions), active research, open decisions, due
  reviews (90-day-stale beliefs), practices, recent captures, and recently
  completed. Duplicates nothing; viewing creates no records. (2) **Navigation
  IA**: grouped Primary nav (Today · Capture/Inbox · Knowledge: Library/World/
  Constitution · Reasoning: Compare/Inquiry/Threads/Reason/Research/Dialogue/
  Author · Reflection: Reflect/Review · Action: Decide/Orchestrator · System:
  Health) — consistent naming (no renames of existing destinations), no
  duplicate destinations, keyboard-accessible, mobile-fitting, and the brand
  mark is a persistent link back to Daily Home from every page. (3)
  **Onboarding** (`/welcome`): a four-step first-run tour (what LifeOS is + the
  cognitive loop; a REAL first capture in the user's own words — nothing
  synthetic planted; the first-belief judgment loop with the live Inbox count;
  the LifeOS Inbox + a suggested next step). Skippable at every step,
  restartable, persisted per user (localStorage `lifeos.prefs.v1` + own-rows
  `user_prefs` mirror, migration 0020). (4) **Persistence hardening** (audit +
  fixes): silent localStorage failures now surfaced + logged; corrupt local
  data is PRESERVED under a backup key (never silently overwritten) and
  surfaced; automatic retry with capped exponential backoff (5 attempts) then
  manual retry; explicit offline state with auto-flush on reconnect; in-flight
  guard prevents interleaved/duplicate remote writes; adoption gate closes the
  hydration race where a write could push before the local↔remote reconcile
  decision; recent-save-errors ring buffer. The `SyncStatus` indicator now
  reflects REAL states: saved / saving / offline / retrying / error /
  local-only. (5) **System Health** (`/health`, production-visible):
  deterministic + observational — persistence connectivity/config, schema +
  migration compatibility, hydration, recommendation-scan + graph-build status,
  record counts by domain, orphaned references, duplicate signatures, stale
  sync baseline, recent save errors, corrupt-backup presence; human-readable
  remediation on every finding; no secrets. (6) **Data integrity**
  (`lib/integrity/checks.ts`): 10 deterministic READ-ONLY checks (missing
  referenced records, duplicate signatures, invalid statuses, malformed
  confidence, orphaned graph records, syntheses w/o tensions, tensions w/o
  dialogues, recommendations→missing records, revision ordering, ownership
  model); the single repair offered (drop stale recommendations) touches only
  DERIVED data and is recreatable by re-scan — knowledge is never auto-deleted
  or rewritten. (7) **Generation 1 readiness scorecard** on /health: ten
  dimensions each with status/evidence/known gaps/blocking flag — no decorative
  single score. (8) `app/error.tsx`: recoverable error boundary (no raw
  exceptions; data-safety message + reset + Daily Home). Migration
  `0020_generation_one_hardening.sql`: additive own-rows `user_prefs` only
  (health/integrity/diagnostics stay derived — no speculative tables).
  Verified: **41/41 gen1 checks** (onboarding, projection purity, nav IA,
  keyboard focus, health panel, integrity + safe repair, corrupt-blob recovery,
  empty-state sweep across 12 primary modules, mobile viewports) + **ALL prior
  suites re-run green** (orchestration 22, synthesis 22, dialogue 19, research
  21, authoring 23, world 21, formation 26, decision, semantic, review,
  threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source, graph
  15, auth, sync); migration applied + idempotent on Postgres 16 built from
  0001–0019; `lint`/`build` green. Still one AI route.
- Date: 2026-07-18
- **LIFEOS-024 — Cognitive Orchestration & Active Intelligence: implemented.**
  Makes the subsystems collaborate: a lightweight **Cognitive Orchestrator**
  observes the store and coordinates existing modules so the user no longer has
  to decide which subsystem to reach for. It generates **opportunities, not
  content** — deterministic `Recommendation`s surfaced in a single **LifeOS
  Inbox** (`/orchestrator`). NO AI (adds no `/api/ai` task); nothing is ever
  executed automatically and no knowledge is mutated. **Architecture invariant:
  no subsystem depends on another — all communication flows through the
  orchestrator.** Eight deterministic, read-only **scanners**
  (`lib/orchestrator/scanners/{belief,research,graph,dialogue,review,formation,
  decision,world}.ts`), each inspecting ONLY its own subsystem and returning
  proposals: belief→`open_dialogue` (two accepted beliefs in tension via a
  contradicts edge or opposing concepts); research→`create_synthesis` (a project
  cites evidence against an accepted belief); graph→`elevate_concept` /
  `merge_duplicate_concepts`; world→`new_principle`; dialogue→`unresolved_tension`
  / `create_research_question` (repeated synthesis failure) / `formation_exercise`
  (recurring cross-dialogue conflict) / `import_source` (missing referenced
  record) / `confidence_decline` (a synthesis's confidence keeps dropping);
  review→`review_belief` (unreviewed for months); formation→`repeat_reflection`;
  decision→`revisit_decision` (decided, no outcome review). The orchestrator
  (`lib/orchestrator/index.ts`) runs the scanners, dedupes by signature, and
  MERGES with stored recommendations — preserving the user's accept/dismiss/
  snooze/complete decisions and dropping only un-engaged recommendations whose
  signal disappeared. `Recommendation` carries type / priority / confidence /
  rationale / originating subsystem / suggested action / affected objects /
  timestamp / dismissed / accepted / completed / snoozedUntil. **UI**: the LifeOS
  Inbox filters by status / priority / subsystem; each card shows priority,
  subsystem, confidence, affected chips, an inspectable rationale ("Why am I
  seeing this?"), and Act-on-this (jump to the originating object) / Done /
  Snooze / Dismiss / Reopen. Persistence: `recommendations` array + local/Supabase
  adapters + additive migration `0019_cognitive_orchestrator.sql` (own-rows RLS,
  indexes on user/created/subsystem/type/signature, idempotent; 0001–0018
  untouched). Verified: **22/22 orchestration checks** + **ALL prior suites
  re-run green** (synthesis 22, dialogue 19, research 21, authoring 23, world 21,
  formation 26, decision, semantic, review, threads, inquiry, compare, retrieval,
  reason, qa3, pdf, long-source, graph 15); migration applied + idempotent on a
  real Postgres 16 schema built from 0001–0018; `lint`/`build` green. Still one
  AI route (no new task/endpoint).
- Date: 2026-07-18
- **LIFEOS-023 — Dialectical Synthesis & Tension Resolution: implemented.** Turns
  a dialogue into genuine dialectical *reasoning*: the engine surfaces tensions
  between the user's beliefs, assumptions, evidence and perspectives, then helps
  build increasingly coherent syntheses. The goal is **not** debate, persuasion,
  or winning — it is the progressive refinement of understanding, and uncertainty
  is preserved wherever justified. Deterministic-first, evidence-first, human-
  directed, and **AI-FREE** (no new `/api/ai` task). Built by REUSING the
  LIFEOS-021 knowledge graph and the LIFEOS-022 dialogue context. New records:
  `Tension` (kind ∈ conflicting_beliefs / incompatible_assumptions /
  unresolved_paradox / competing_values / empirical_disagreement /
  logical_inconsistency / definition_mismatch; thesis + antithesis with their
  source refs; evidence links; separated confidence; unresolved questions;
  status; stable `signature` for dedupe) and `Synthesis` (integrates one or more
  tensions; preserved insights, discarded assumptions, common ground, remaining
  uncertainty; separated confidence; append-only revisions; provenance
  outcomes). **Tension detection** (`lib/dialectic/tensions.ts`): deterministic,
  EXPLICIT signals only — graph `contradicts` edges, a concept's declared
  `opposingConcepts`, ≥2 competing framework/principle perspectives, research
  hypotheses citing evidence both ways, and unanswered challenges in the
  transcript. Nothing inferred by language modelling; nothing auto-resolved.
  **Synthesis generation** (`lib/dialectic/synthesis.ts`): deterministic
  scaffolds — a higher-order **integration** (never a compromise), a **scoped**
  resolution, and always a **deferral** that preserves the tension when
  integration isn't justified. **Separated confidence**
  (`lib/dialectic/confidence.ts`): factual / logical / evidential / experiential,
  each tracked independently and NEVER collapsed into one score; `unknown` is
  first-class. **Conversation memory** (`lib/dialectic/memory.ts`): derived
  previous / abandoned syntheses, unresolved tensions, and recurring conflicts
  (records recurring across tensions). **Knowledge integration**: a synthesis can
  become a Belief/Constitution proposal (→ Inbox), a Concept or Principle (World
  Model), or a Research project — each REUSES the existing creators and is
  recorded as provenance; nothing mutates a record automatically. **UI**: a new
  **Dialectical Workspace** (a "Dialectic" tab on `/dialogue/[id]`) where the
  user inspects tensions, compares viewpoints, expands evidence, sees the
  deterministic why-flagged rationale, accepts/rejects/revises syntheses, writes
  their own, and continues the dialogue from any synthesis — every reasoning
  structure inspectable, nothing hidden. Persistence: `tensions` + `syntheses`
  arrays + local/Supabase adapters + additive migration
  `0018_dialectical_synthesis.sql` (own-rows RLS, indexes, idempotent; 0001–0017
  untouched). Freshness: `tensionDeps` / `synthesisDeps`. Verified: **22/22
  synthesis checks** + **ALL prior suites re-run green** (dialogue 19, research
  21, authoring 23, world 21, formation 26, decision, semantic, review, threads,
  inquiry, compare, retrieval, reason, qa3, pdf, long-source, graph 15); migration
  applied + idempotent on a real Postgres 16 schema built from 0001–0017;
  `lint`/`build` green. Still one AI route (no new task/endpoint). Reasoning-
  record integration is deferred (reasonings require the AI route) — noted as a
  future extension.
- Date: 2026-07-17
- **LIFEOS-022 — Socratic Dialogue & Dialectical Engine: implemented.** A
  structured environment to *investigate* an idea through disciplined dialogue —
  **not** a chatbot, **not** roleplay, **not** autonomous reasoning. Evidence-
  first, deterministic-first, human-directed, and AI-FREE (adds no `/api/ai`
  task — the Socratic engine is deterministic, matching "not a chatbot"). Built
  largely by REUSING earlier subsystems. New `DialogueSession` record (id/title/
  topic/purpose/status open→active→paused→concluded→archived/participants/
  seedRefs/turns/outcomes/append-only history/freshness fingerprint). Dialogue
  turns (`DialogueTurn`) are typed (question/response/challenge/clarification/
  counterargument/evidence/reflection/summary), authored (you/socratic/
  perspective), each carrying its own citations + flags (insight/new_question/
  dead_end) — provenance on every turn. **Socratic engine**
  (`lib/dialogue/socratic.ts`, `generateInquiries`): deterministic, always emits
  the six classic moves ("What do you mean by…?", "What evidence supports this?",
  "Could the opposite be true?", "What assumptions are hidden?", "What follows if
  this is true?", "What would falsify this?"), plus per-framework/principle
  perspective a "How would [X] respond?" line and graph-grounded lines for
  contradicting beliefs / related research / decision history / related concepts
  — never chooses automatically, always offers multiple lines of inquiry.
  **Perspective engine**: viewpoints (Current/Past Constitution, Frameworks,
  Principles, Beliefs, Research projects, Authors) each cite the record they are
  sourced from — nothing invented. **Graph integration**
  (`lib/dialogue/context.ts`, `buildDialogueContext`): REUSES `lib/graph`
  (`buildGraph`/`relationshipsOf`) to surface related concepts / supporting +
  contradicting beliefs / related research / authoring / decision + formation
  history — never inferred silently. **Outcomes**: dialogue → Research /
  Knowledge / Decision / Concept / Principle / Framework, or Belief/Constitution
  proposal → Inbox — every outcome REUSES the existing creators
  (`createResearchProject`/`createKnowledgeProject`/`createDecision`/
  `createConcept`/`createPrinciple`/`createFramework`/`sendToInbox`), recorded as
  provenance on the dialogue; nothing is automatic and proposals never auto-add.
  **Timeline** (`lib/dialogue/timeline.ts`): derived read-only from session +
  turns (insights/new questions/dead ends) + outcomes, append-only. Freshness:
  `dialogueDeps`. Persistence: `dialogueSessions` array + local/Supabase adapters
  + additive migration `0017_dialogue_engine.sql` (own-rows RLS, jsonb columns,
  0001–0016 untouched). UI: `/dialogue` (list + create, seedable from
  constitution/threads/research/concepts) and `/dialogue/[id]` (tabbed Dialogue/
  Perspectives/Graph/Outcomes/Timeline). Nav + entry points from Constitution
  ("Question in dialogue →") and Threads ("Investigate in dialogue →"). Verified:
  **19/19 dialogue checks** + **ALL prior suites re-run green** (research 21,
  authoring 23, world 21, formation 26, decision, semantic, review, threads,
  inquiry, compare, retrieval, reason, qa3, pdf, long-source, graph 15), zero
  runtime errors; `lint`/`build` green. Still one AI route (no new task/endpoint).
- Date: 2026-07-17
- **LIFEOS-021 — Unified graph & persistence scaling: implemented.** An
  architecture-strengthening sprint — NO new end-user feature, NO AI, NO new
  endpoints, deterministic-first and NON-BREAKING (every prior regression suite
  re-runs green). (1) Unified reference index (`lib/graph/references.ts`): one
  `buildGraphEdges` pass enumerates EVERY explicit reference across all record
  types, tagged by relation (referenced-by/used-in/investigated-by/authored-
  from/mentioned-in/supports/contradicts/related-to/derived-from/cites/part-of)
  — nothing inferred. (2) Knowledge graph service + relationship API
  (`lib/graph/index.ts`): buildGraph, lookup, forward/backReferences
  (categorized), relationshipsOf, dependencyChain, provenance, parents/children,
  and integrity (brokenReferences/orphanRecords/duplicateIds). No viz, no
  embeddings, no AI. (3) Incremental persistence: dirty domains computed by
  immutable-array reference equality vs the last synced snapshot (ZERO store
  changes); `saveState(state, dirty?)` gains an optional dirty set; SupabaseAdapter
  pushes only dirty tables when supplied, full state otherwise (backward
  compatible); local fallback + offline preserved. (4) Performance layer
  (`lib/perf/profile.ts`): deterministic `profile()` + `measureStore()`. (5)
  Store modularization (`lib/stores/*.ts`): domain FACADES (knowledge/research/
  author/world/reasoning/decision/graph) re-exporting each domain's API — a
  justified non-breaking choice (physically splitting the 2200-line store would
  touch ~25 imports and risk the suite, which the sprint forbids). (6)
  Developer diagnostics (`app/diagnostics/page.tsx`, dev-only): counts, dirty
  domains, sync queue, graph size, integrity, hydration/migration status, perf.
  Migration `0016_graph_and_incremental_sync.sql`: additive updated_at indexes +
  own-rows `sync_meta` cursor table (0001–0015 untouched). Verified: **15/15
  graph/diagnostics checks** + **ALL prior suites re-run green** (research 21,
  authoring 23, world 21, formation 26, decision 34, semantic 19, review,
  threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source), zero
  runtime errors; `lint`/`build` green. Incremental remote push + sync_meta are
  code-complete but credential-pending. Still one AI route (no new task/endpoint).
- Date: 2026-07-17
- **LIFEOS-020 — Research workspace: implemented.** A structured environment to
  investigate a question BEFORE writing conclusions. **Not** autonomous
  research, **not** web browsing, **not** an agent — evidence-first,
  deterministic-first, human-directed, and AI-FREE (adds no `/api/ai` task).
  Built largely by REUSING earlier subsystems. New `ResearchProject` record: a
  primary question + a `questions` layer (subquestions/unknowns/assumptions/
  definitions/success-criteria/open-problems, each history-bearing), an evidence
  `assembly` (**reuses** LIFEOS-019 `ProjectAssembly`/`assembleEvidence` —
  references across all record types, never copies), project-local notes,
  competing `hypotheses` (user-stated confidence, supporting/contradicting
  evidence, open questions, status, history — never auto-selected), an explicit
  user-authored argument map (`argumentNodes` claim/evidence/counterargument/
  objection/rebuttal/open-question/unknown + `argumentEdges` supports/
  contradicts/objects_to/rebuts/answers/raises/depends_on — nothing inferred),
  append-only project history, freshness fingerprint, optional
  `seededProjectId`. Gap detection (`lib/research/gaps.ts`): deterministic
  unsupported-claim/missing-evidence/contradictory-evidence/duplicate-evidence/
  orphan-question/unresolved-hypothesis — never resolves. Timeline
  (`lib/research/timeline.ts`): derived read-only aggregation of append-only
  histories. Export (`lib/research/export.ts`): maps research → the SAME
  `ExportDoc` and REUSES the LIFEOS-019 MD/HTML/DOCX/PDF writers; provenance
  preserved. Research→Author (`seedAuthorFromResearch`): REUSES
  `createKnowledgeProject({assembly})` — same evidence ids, no duplication.
  Shared `components/EvidencePicker.tsx` extracted and used by BOTH authoring +
  research (authoring refactored onto it, re-verified). Freshness:
  `researchDeps`. Persistence: array + adapters + additive migration
  `0015_research_workspace.sql` (own-rows RLS, rerunnable; 0001–0014 untouched).
  New `/research` + `/research/[id]` (Overview/Questions/Evidence/Hypotheses/
  Arguments/Timeline/Gaps/Export tabs, filter+search); components HypothesisList,
  ArgumentMap, GapList, ResearchTimeline, ResearchExportBar, shared
  EvidencePicker; Nav "Research"; entry points from Megathreads + Constitution.
  Verified: **21/21 research checks** (incl. export bytes + author handoff) +
  authoring still **23/23** after the shared-component refactor + all prior
  suites (world 21, formation 26, decision 34, semantic 19, review, threads,
  inquiry, compare, retrieval, reason, qa3, pdf, long-source), zero runtime
  errors; `lint`/`build` green. Supabase `research_projects` sync/RLS/
  cross-device is code-complete but credential-pending. Still one AI route (no
  new task); no agents, autonomous research, web browsing, or auto Constitution
  changes.
- Date: 2026-07-17
- **LIFEOS-019 — Knowledge synthesis & authoring engine: implemented.** The
  synthesis layer — the user turns everything they have learned into a book/
  essay/lecture/course/paper/blog/guide/philosophy. **Not** a chatbot, **not**
  autonomous writing: evidence-first, human-directed, deterministic-first; the
  system assembles evidence, proposes outlines, and drafts ONE section at a time
  on request, never writing the whole work on its own and never inventing a
  citation. New `KnowledgeProject` record: title/description/purpose/audience,
  `kind`, status, an `assembly` (chosen evidence ids across ALL nine record
  types — references, never copies), generated `outlineOptions` + chosen
  outline, `sections` (each `DraftSection` with `DraftParagraph[]` carrying
  paragraph-level citations, append-only `versions`, fingerprint), append-only
  project `history`, freshness fingerprint. Assembly (`lib/authoring/assembly.ts`):
  deterministic provenance-bearing packet whose ids ARE real record ids.
  Outlines (`lib/authoring/outline.ts`): per-kind deterministic templates seeded
  with the project's own concepts/threads + one AI candidate (`outline_generate`);
  human chooses. Section drafting (`lib/authoring/draft.ts`+`schema.ts`): one
  `section_draft` AI call → cited paragraphs; uncited marked UNSUPPORTED
  (surfaced + removable); 8 transforms (rewrite/expand/compress/clarify +
  academic/popular/technical/conversational) re-draft a single section, pushing
  the prior into append-only version history. Citations (`citations.ts`):
  resolve ids→labels, unsupported detection, coverage. Cross-references
  (`crossref.ts`, Phase 7): deterministic related-concepts/missing-evidence/
  contradictions/older-drafts/relevant-decisions/formation-insights/duplicate-
  paragraphs — NEVER auto-inserted. Export (`lib/authoring/export/`, Phase 9):
  deterministic, DEPENDENCY-FREE Markdown/HTML/DOCX(store-only zip + OOXML via a
  pure-TS CRC32 zip writer)/PDF(minimal Helvetica writer w/ wrapping+pagination);
  all render one `ExportDoc`, citations preserved as [n] + numbered references.
  Freshness: `projectDeps` over every assembled record. Single AI route
  preserved (`outline_generate` + `section_draft` added). Persistence: array +
  adapters + additive migration `0014_authoring_engine.sql` (own-rows RLS,
  rerunnable; 0001–0013 untouched). New `/author` + `/author/[id]`; components
  AuthoringSection (draft/transform/citations/crossref/history), ExportBar; Nav
  "Author"; entry point from Threads ("Write from this thread"). Verified:
  **23/23 authoring checks** (incl. export byte verification — valid DOCX zip
  unzips to 4 OOXML parts; PDF has startxref/Pages/Helvetica) + all prior suites
  (21/21 world, 26/26 formation, 34/34 decision, 19/19 semantic, review, threads,
  inquiry, compare, retrieval, reason, qa3, pdf, long-source), zero runtime
  errors; `lint`/`build` green. Supabase `knowledge_projects` sync/RLS/
  cross-device is code-complete but credential-pending. Still one AI route; no
  agents, autonomous writing, chatbot, notifications, or auto Constitution
  changes.
- Date: 2026-07-17
- **LIFEOS-018 — Worldview & concept graph: implemented.** The conceptual
  backbone of LifeOS — a model of the user's evolving understanding of reality.
  **Not** a graph visualization, **not** embeddings, **not** agents:
  deterministic-first, human-reviewed, nothing inferred silently, nothing
  changes a belief or the Constitution. Four new store arrays: `Concept`
  (name/aliases/definition/description, cross-type links to beliefs/threads/
  sources/practices, denormalized parent/child/related/opposing concept
  structure maintained ONLY via approved relationships, principle links, open
  questions, append-only history, fingerprint), `ConceptRelationship`
  (first-class edge with 12 types + required reason + citations + confidence +
  source + `approved` flag; only approved edges shape the graph),
  `Principle` (reusable, many-to-many with beliefs and concepts), `Framework`
  (framework/tradition/school/paradigm/map that ORGANIZES concepts/principles,
  never owns beliefs, append-only membership history). Extraction
  (`lib/world/extract.ts`): deterministic candidates from source key-concepts/
  belief themes/concept-seeded threads, then one `concept_extract` AI call
  proposing new concepts/missing links/duplicates/missing definitions/possible
  principles/worldview clusters; validation (`lib/world/schema.ts`) bounds
  shapes, clamps relationship types, filters citations to real ids; every
  proposal reviewable; honest mock offline. Tensions (`lib/world/tensions.ts`):
  deterministic isolated/unsupported/duplicate concepts, circular definitions,
  contradictory principles, framework overlap — never auto-resolved. Evolution
  timeline (`lib/world/timeline.ts`): derived, read-only, chronological.
  Relationship approval (`lib/world/relationships.ts`) maps each type onto the
  concepts' structural arrays. Freshness: concept fingerprint over linked
  records + a `concept-config:` dep; "review" recomputes with no AI. Single AI
  route preserved (`concept_extract` added). Persistence: 4 arrays + adapters +
  additive migration `0013_world_model.sql` (4 tables, own-rows RLS, rerunnable;
  0001–0012 untouched). New `/world` (Concepts/Frameworks/Principles/Tensions/
  Review/Timeline tabs) + `/world/concept/[id]`; components ConceptRelationships
  (approve/reject), TensionList, WorldTimeline; Nav "World"; entry points from
  Constitution ("Model as a concept") and Threads. Verified: **21/21 world
  checks** + all prior suites (26/26 formation, 34/34 decision, 19/19 semantic,
  review, threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source),
  zero runtime errors; `lint`/`build` green. Supabase world tables sync/RLS/
  cross-device is code-complete but credential-pending. Still one AI route; no
  agents, graph visualization, embeddings, notifications, or auto Constitution
  changes.
- Date: 2026-07-16
- **LIFEOS-017 — Reflective practice & daily formation: implemented.** A place
  the user returns to in order to examine themselves, integrate experience, and
  grow — the bridge from knowledge → experience → reflection → belief revision
  → character. **Not** productivity, task management, streaks, or gamification.
  **LifeOS asks and clarifies; it never concludes for the user**, and nothing
  changes the Constitution, a decision, or a thread automatically. New
  `FormationSession` record: a typed session (morning/evening/decision-review/
  book-integration/conversation-review/failure/success/conflict/practice/open/
  **custom**), a generated prompt set, an **immutable** reflection body,
  explicit links to decisions/beliefs/practices/threads/inquiries/sources/
  reflections, user-authored structured capture (lessons, unresolved questions,
  emotional observations, revised assumptions, belief candidates, follow-up
  reflections), a capped evidence packet (≤40 real record ids), a validated
  `FormationSynthesisData` with append-only history + judgments, and a
  freshness fingerprint (evidence + a `formation-config:` dep so "your
  reflection changed" surfaces). Reflection engine (`lib/formation/prompts.ts`):
  deterministic, examining prompts drawn from the user's own knowledge, never
  shallow/productivity. Synthesis: one `formation_synthesis` call on the single
  `/api/ai` route, deterministic-extraction first; validation
  (`lib/formation/sessionSchema.ts`) drops uncited belief-revision suggestions
  (flagged) and softens moralizing/false-certainty language; honest mock
  offline. Formation timeline (`lib/formation/timeline.ts`): derived, read-only,
  chronological, deduped. Cadence review (`lib/formation/cadence.ts`): Today/
  Week/Month/Year/Life, invitational (never notifications). Human control:
  every insight judgeable (Accept → Belief Inbox); belief candidates promote by
  explicit action; attach to Megathread; unresolved questions → inquiry — all
  user-initiated. Persistence: `formationSessions` state + adapters + additive
  migration `0012_reflective_practice.sql` (own-rows RLS, rerunnable; 0001–0011
  untouched). New `/formation`, `/formation/[id]`, `/formation/timeline`; entry
  points from Nav ("Reflect"), Constitution, Megathreads, Decisions, Inquiry,
  Library, Review. Verified: **26/26 formation checks** + all prior suites
  (34/34 decision, 19/19 semantic/freshness, reasoning, review, threads,
  inquiry, compare, retrieval, qa3, PDF, long-source), zero runtime errors;
  `lint`/`build` green. Supabase `formation_sessions` sync/RLS/cross-device is
  code-complete but credential-pending. Still one AI route; no agents, graph
  UI, notifications, or auto Constitution changes.
- Date: 2026-07-16
- **LIFEOS-016 — Decision intelligence: implemented.** A structured workspace
  for meaningful decisions grounded in the user's own records. **LifeOS
  clarifies tradeoffs; it never chooses.** `Decision` record: question,
  status (exploring/narrowed/decided/deferred/abandoned), 2–8 options
  (named/do-nothing/defer/hybrid with benefits/costs/risks/reversibility/
  time-horizon/assumptions/open-questions), editable criteria + optional 1–5
  weights, a −2..+2 ratings grid, constraints/assumptions, capped evidence
  packet (≤40 real record ids across beliefs/reflections/practices/sources/
  comparisons/inquiries/threads/reasonings/earlier decisions, lexical+local-
  semantic ranked, entry-point seeds force-included), validated
  `DecisionAnalysisResult`, append-only history/judgments/revisions/
  outcome-reviews, provisional/final choice + rationale + USER-stated
  confidence, freshness fingerprint (evidence + a `decision-config:` dep so
  "criterion or option changed" surfaces). Deterministic first
  (`lib/decision/tradeoffs.ts`): weighted totals from the user's own ratings,
  labeled one perspective, zero AI needed. AI: one `decision_synthesis` call
  (+ `decision_verify` for ≥5 options) on the single `/api/ai` route;
  validation (`lib/decision/schema.ts`) drops uncited grounded findings
  (flagged), forces values-alignment verdicts to supports/conflicts/mixed/
  unclear (never certainty), flags prescriptive ("you should choose") and
  falsely-certain (guarantees, invented probabilities) language; speculative
  sections (scenarios/pre-mortem/regret/missing-evidence) are reflective and
  probability-free; honest mock offline. Safety (`lib/decision/safety.ts`):
  calm cautions for medical/legal/financial/self-harm/dangerous topics
  (professional belongs in the decision; 988 line), autonomy preserved,
  ordinary decisions get no banner. Human control: final choice only via an
  explicit action with the user's own rationale; defer/abandon/reopen;
  insights → Belief Inbox; attach to Megathread; outcome reviews reflective +
  append-only (no gamification); rerun preserves prior analysis + rationale +
  choice, never silently reverses a decision. Persistence: `decisions` state
  + adapters + additive migration `0011_decision_intelligence.sql` (own-rows
  RLS, rerunnable; 0001–0010 untouched). New `/decisions` + `/decisions/[id]`;
  entry points from Nav ("Decide"), Constitution, Megathreads, Reasoning, and
  Review (reflection → decision evidence). Verified: **34/34 decision
  checks** + all prior suites (19/19 semantic/freshness, 19/19 reasoning,
  23/23 formation, 21/21 megathread, 22/22 dialectic, 15/15 comparison, 9/9
  regression, 12/12 long-source, 16/16 PDF, 11/11 retrieval), zero runtime
  errors; `lint`/`build` green. Supabase `decisions` sync/RLS/cross-device is
  code-complete but credential-pending. Still one AI route; no agents, graph
  UI, notifications, or auto Constitution changes.
- Date: 2026-07-13
- **LIFEOS-015 — Semantic retrieval & evidence freshness: implemented.** An
  OPTIONAL semantic layer that improves recall/candidate-selection without
  replacing deterministic logic, plus deterministic freshness tracking for
  saved results. No graph UI, no agents; Constitution never auto-changes;
  deterministic retrieval never weakened. Provider seam (`lib/embeddings/`):
  provider-independent `EmbeddingProvider` interface; a built-in **local
  lexical embedder** (synonym-aware bag-of-concepts, 128-d, deterministic,
  offline, zero-config) powers live in-browser hybrid ranking; a gated HTTP
  provider (`/api/embed`, `EMBEDDING_API_KEY`+`EMBEDDING_PROVIDER_URL`+
  `EMBEDDING_MODEL`, server-only, text never logged) produces the durable
  index, with a local fallback so indexing works unconfigured. Hybrid ranking
  (`search.ts`): additive semantic term strictly BELOW exact(×6)/concept(×4)
  authority (exact/concept always outrank weak semantic; semantic-only capped
  ~×2.5), new "Semantically related" label, raw scores never shown; activates
  only after the user builds an index. Index (`lib/embeddings/{records,index}`):
  ten eligible record kinds with content hashes (no keys/auth, no duplicate
  originalText); user-triggered, batched, idempotent (`runIndex` skips
  unchanged hashes, caps per op, retries); durable in `embeddings` pgvector
  table (own-row RLS, `match_embeddings` RPC, migration `0010`). Reasoning
  (`passes.ts`): semantic WIDENS candidate pools (contradiction pairing over
  neighbours) but findings require the deterministic gate — semantic alone
  never labels a contradiction, all findings keep provenance. Freshness
  (`lib/freshness/fingerprint.ts`): every saved comparison/inquiry/thread-
  synthesis/weekly-review/reasoning stores a deterministic fingerprint (dep
  record ids + content hashes + pipeline version + embedding model);
  `freshnessStatus` → current/potentially_stale/stale/unknown with reasons
  ("2 beliefs were revised", "new evidence was added", "pipeline changed").
  Rerun (`components/FreshnessBadge.tsx`): explicit only, preserves prior
  result in append-only history, never overwrites user conclusions, shows
  approximate AI/embedding calls; comparison gained a rerun; inquiry/thread/
  reasoning/weekly reuse existing flows. New `/api/embed` route + Library
  "Semantic index" panel (visible workload, incremental indexing). Verified:
  **19/19 semantic/freshness checks** + **19/19 reasoning + 23/23 formation +
  21/21 megathread + 22/22 dialectic + 15/15 comparison + 9/9 regression +
  12/12 long-source + 16/16 PDF + 11/11 retrieval**, zero runtime errors;
  `lint`/`build` green. Supabase `embeddings` sync/RLS + a real embedding
  provider are code-complete but credential-pending (local-embedder mode fully
  verified).
- Date: 2026-07-12
- **LIFEOS-014 — Reasoning engine: implemented.** Higher-order, deterministic-
  first reasoning across the whole knowledge system (sources, beliefs,
  revisions, comparisons, inquiries, Megathreads, reflections, practices). No
  autonomous agents, no graph UI; the Constitution never changes automatically.
  `ReasoningQuery` record: question, one of 8 modes, optional scope (all /
  selected sources|beliefs|threads|comparisons|inquiries), evidence packet
  (references, not text copies), strict structured result, judgments,
  provisional conclusion, status, append-only `history`. Evidence graph
  (`lib/reasoning/graph.ts`): `resolveScope` (conservative expansion) +
  `buildReasoningGraph` build an INTERNAL node/edge structure + a capped
  packet whose ids ARE real record ids (never a graph UI, never duplicating
  text). Deterministic passes (`lib/reasoning/passes.ts`) run before any AI and
  produce the grounded result: support audit (counts, **no truth score**),
  contradiction audit (comparison disagreements / inquiry both-sided readings /
  opposing-polarity belief pairs / revision reversals — cautiously classified,
  a definitional difference ≠ a logical contradiction), influence trace
  (source→capture→belief→revision; comparison/inquiry→belief), assumption audit
  (recurrence-deduped), belief-impact (may-support/challenge, affected threads,
  reopened inquiries — mutates nothing), change-over-time, unresolved synthesis.
  AI layer (`reasoning_synthesis` + optional `reasoning_verify`): one call adds
  narrative key-findings validated to drop uncited claims (flagged) + flag
  overconfidence; verify only for ≥30-node graphs; mock echoes the seed. Cost
  controls: max scope sources, max packet size, approximate call/record counts,
  partial-coverage warning, confirmation for ≥2-call runs, no background
  reasoning. Human judgment (`app/reason/[id]`): accept finding→Belief Inbox /
  rewrite / question / reject; mark a candidate contradiction resolved or
  unresolved; provisional conclusion + status; reopen a referenced inquiry;
  attach the result to a Megathread; re-run pushes the prior result into
  append-only history. Persistence: `reasonings` state + adapters + additive
  migration `0009_reasoning_engine.sql` (own-rows RLS, rerunnable; migrations
  0001–0008 untouched). New `/reason` + `/reason/[id]`; entry points from Nav,
  Constitution (belief + header), Reader, Megathread. Verified: **19/19
  reasoning checks** + **23/23 formation + 21/21 megathread + 22/22 dialectic +
  15/15 comparison + 9/9 regression + 12/12 long-source + 16/16 PDF + 11/11
  retrieval**, zero runtime errors; `lint`/`build` green. Still one AI route.
  Supabase sync/RLS/cross-device of `reasonings` are code-complete but
  credential-pending.
- Date: 2026-07-12
- **LIFEOS-013 — Daily formation & review: implemented.** A calm daily/weekly
  review that helps the user reconnect with past knowledge and decide what
  should change — LifeOS surfaces and asks, the human interprets and decides.
  **No** embeddings, graph UI, background agents, notifications, streaks,
  points, badges, or gamification; nothing high-stakes changes automatically.
  New records (`types/mvp.ts`): `Reflection` (immutable `response` + separate
  append-only `annotations`), `PracticeCandidate` (status machine + required
  `derivedFrom` provenance + append-only `history`), `ReviewSession` (daily/
  weekly with surfaced items, judgments, reflection ids, accepted practices,
  optional synthesis). Daily selection (`lib/formation/daily.ts`,
  `buildDailyReview`) is deterministic + explainable: ≤3 items from a fixed-
  priority pool (questioned belief / unresolved question / recent thread change
  / stale belief / past thought-or-quote), each with a reason, filtered by the
  existing LIFEOS-009 feedback store (dismiss/snooze/postpone) and same-day
  review history — no infinite feed. Reflection flow (`app/review`): affirm /
  revise / question / dismiss / postpone / reflect; saving a reflection never
  changes a belief; "revise" routes through the existing append-only
  `reviseBelief` flow. Practices (`lib/formation/practice.ts` +
  `practice_suggest`): AI proposes small practices citing derivation,
  guardrailed against medical/legal/financial/dangerous/moralizing content,
  provisional until the user accepts or rewrites — no scheduling, no streaks.
  Weekly (`lib/formation/weekly.ts` + `weekly_synthesis`): deterministic counts
  + week-over-week deltas first, **one optional** AI narrative whose highlights
  cite real record ids (validated). Alignment (`alignment.ts` +
  `alignment_reflection`): grounded only in accepted beliefs + reflections +
  accepted practices, cautious wording, never accuses/diagnoses, never infers
  from missing data. AI/cost: deterministic selection → capped packet (evidence
  ids ARE record ids) → ≤1 call per user action → validation → mock fallback;
  approximate call count shown; no background calls. Home stays quiet (one
  "Begin today's review" link, no metrics). Persistence: `reflections`/
  `practices`/`reviews` state + adapters + additive migration
  `0008_formation_engine.sql` (immutable reflection response via trigger,
  own-rows RLS, rerunnable; migrations 0001–0007 untouched). New `/review` +
  `/review/weekly`; Nav "Review" + Home link. Verified: **23/23 formation
  checks** + **21/21 megathread + 22/22 dialectic + 15/15 comparison + 9/9
  regression + 12/12 long-source + 16/16 PDF + 11/11 retrieval**, zero runtime
  errors; `lint`/`build` green. Still one AI route. Supabase sync/RLS/cross-
  device of the new tables are code-complete but credential-pending.
- Date: 2026-07-12
- **LIFEOS-012 — Megathreads & longitudinal knowledge: implemented.** Living,
  provenance-grounded VIEWS (not folders, not copies) showing how a topic /
  question / belief develops across sources, captures, comparisons, inquiries,
  judgments, and revisions over time. `Megathread` record stores a seed, human
  title/description/status, **member references** (pointers to existing
  records — no source text duplicated), curation (`pinned`/`excluded`), a
  cautious synthesis + its evidence packet, unresolved questions, notes, and
  append-only `judgments`/`revisions`. Membership (`lib/megathread/
  membership.ts`) is deterministic + explainable: `initialMembers` seeds from
  a belief/comparison/inquiry/source + direct inputs; `candidateMembers` adds
  retrieval-related + structurally-linked records, each with a reason — AI
  never silently adds, beliefs only by explicit user action. Timeline
  (`lib/megathread/timeline.ts`) is a chronological READ-MODEL derived at
  render time (never stored → never rewrites history), each event keeping
  provenance (type/date/source/page/origin/relation); excluded members
  skipped. Synthesis (`lib/megathread/run.ts` + `synthesis.ts`): capped
  evidence packet (reuses inquiry evidence + inquiry findings) → **one**
  `thread_synthesis` call on the single `/api/ai` route → strict validation
  dropping points citing invalid evidence (flagged); belief-evolution +
  recent-changes computed deterministically from the timeline and injected
  (always accurate); mock (`lib/mockThreadSynthesis.ts`) works offline;
  regeneration explicit, no background regen. Human curation
  (`app/threads/[id]`): add/remove/pin/exclude members, edit title/desc/notes,
  rewrite the current understanding, add/resolve questions, archive; each
  synthesis insight → Accept into the Belief Inbox / Question / Reject;
  Constitution never auto-changes. Persistence: `megathreads` state + adapters
  + additive migration `0007_megathreads.sql` (jsonb row, own-rows RLS,
  rerunnable; migrations 0001–0006 untouched). New `/threads` workspace +
  `/threads/[id]`; entry points from Nav, Constitution, Reader, Compare,
  Inquiry. Verified: **21/21 megathread checks** + **22/22 dialectic + 15/15
  comparison + 9/9 regression + 12/12 long-source + 16/16 PDF + 11/11
  retrieval**, zero runtime errors; `lint`/`build` green. No graph UI, agents,
  or auto Constitution changes; still one AI route. Supabase sync/RLS/cross-
  device of `megathreads` are code-complete but credential-pending.
- Date: 2026-07-12
- **LIFEOS-011 — Dialectical intelligence: implemented.** A dialectical
  inquiry workspace that investigates one question through evidence,
  arguments, objections, and unresolved tensions — without letting AI decide
  what the user must believe, and never auto-changing the Constitution. Built
  on the retrieval + comparison layers. Evidence packet
  (`lib/dialectic/evidence.ts`) reuses `buildEvidence` for source/belief/
  passage inputs, then appends belief **revisions**, prior **comparison
  findings**, and **terminology** disputes, continuing the `E1…En` id
  sequence; same caps. Flow: packet → **one** structured `dialectic` call on
  the single `/api/ai` route → strict validation (`lib/dialectic/schema.ts`
  drops any substantive assertion whose evidence ids aren't in the packet →
  flagged) → **optional** `dialectic_verify` second pass for ≥4 sources. Mock
  (`lib/mockDialectic.ts`) is honest: derives an affirmative case from
  question/word overlap and states plainly it cannot detect a genuine
  counter-position (no fake symmetric balance). Strict `DialecticResultData`:
  question, definitions, assumptions, strongest affirmative/negative cases,
  supporting evidence, counterarguments, rebuttals, terminology disputes,
  distinctions, unresolved ambiguities, possible syntheses, what-would-change,
  questions-for-human, relation-to-beliefs, reasoning issues, limitations.
  Argument quality (Phase 5): `argType` tags (premise/conclusion/objection/
  rebuttal/qualification/analogy/definition/empirical/interpretive/theological/
  personal_judgment), named reasoning defects only when present, false-
  certainty language flagged, disagreement ≠ contradiction. Human judgment
  (`components/DialecticResult`): each insight → Accept/Rewrite into the
  existing Belief Inbox, Question, Reject, or save without adopting; write your
  own provisional conclusion; set status (open/provisional/unresolved/
  resolved). Evolution: re-running with added sources pushes the prior result
  into **append-only `history`** (never overwritten). Cost controls: max 5
  sources, per-source + total caps, approximate call count, partial-coverage
  warning, confirmation for ≥4-source runs. Persistence: `inquiries` state +
  adapters + additive migration `0006_dialectical_intelligence.sql` (jsonb
  row, own-rows RLS, rerunnable; migrations 0001–0005 untouched). New
  `/inquiry` workspace + `/inquiry/[id]`; entry points from Nav, Compare,
  Constitution, Reader. Verified: **22/22 dialectic checks** + **15/15
  comparison + 9/9 regression + 12/12 long-source + 16/16 PDF + 11/11
  retrieval**, zero runtime errors; `lint`/`build` green. No graph UI, agents,
  or auto belief changes; still one AI route. Supabase sync/RLS/cross-device
  of `inquiries` are code-complete but credential-pending.
- Date: 2026-07-12
- **LIFEOS-010 — Comparative intelligence: implemented.** Cross-source
  comparison over 2–5 sources (or a belief + sources) that preserves genuine
  differences and exact provenance. Flow is **deterministic-first**: a capped
  evidence packet (`lib/comparison/evidence.ts` — per source: metadata,
  summary, ≤3 chunk summaries, ≤4 exact quotes with page/offset, ≤6 concepts,
  ≤3 candidate claims; belief text; passage quote — ranked for relevance to
  the question via the LIFEOS-009 `search` engine, stable ids `E1…En`,
  `MAX_PACKET_CHARS` budget) → **one** structured `compare` call on the
  single `/api/ai` route → strict validation (`lib/comparison/schema.ts`
  drops any point whose `evidenceIds` aren't in the packet → flagged, never
  shown as a conclusion) → **optional** `compare_verify` second pass only for
  ≥4 sources. Strict result schema (`ComparisonResultData`): title, question,
  sources, shared concepts, agreements, disagreements (classified: logical /
  practical / definitional / level-of-analysis / historical / ambiguity),
  terminology differences, assumptions, strongest evidence per position,
  unresolved tensions, questions, relation-to-beliefs, limitations, coverage
  — every agreement/disagreement cites evidence ids. Terminology protection:
  cautious language required, flattening phrasing ("identical",
  "interchangeable") flagged. Human judgment (`components/ComparisonResult`):
  each insight → Accept/Rewrite into the existing Belief Inbox, Question,
  Reject, or save without adopting; **never** auto-updates the Constitution;
  judgments append-only on the `Comparison`. Cost controls: max 5 sources,
  per-source + total-size caps, approximate call count shown, partial-
  coverage warning, confirmation for expensive (≥4-source) runs. Mock
  (`lib/mockCompare.ts`) yields a real evidence-cited result offline.
  Persistence: `comparisons` state + adapters + additive migration
  `0005_comparative_intelligence.sql` (jsonb row, own-rows RLS, rerunnable;
  migrations 0001–0004 untouched). New `/compare` workspace + `/compare/[id]`;
  entry points from Nav, Library, Reader, Constitution. Verified: **15/15
  comparison checks** (2-source, 5-source cap, belief-vs-sources, agreements/
  disagreements cite evidence, partial coverage labeled, unsupported claims
  dropped + flagged, insight → Inbox, Constitution unchanged, persistence) +
  **9/9 regression + 12/12 long-source + 16/16 PDF + 11/11 retrieval**, zero
  runtime errors; `lint`/`build` green. No graph UI, megathreads, or agents;
  still one AI route. Supabase sync/RLS/cross-device of `comparisons` are
  code-complete but credential-pending (local mode fully verified).
- Date: 2026-07-12
- **LIFEOS-009 — Intelligent Library retrieval: implemented (deterministic).**
  Retrieval across every record type (source / summary / concept / quote /
  chunk / candidate belief / capture / unresolved proposal / belief /
  earlier revision) with **no embeddings, no pgvector, no AI route, no
  background jobs** — it runs in-memory in the browser. `lib/retrieval/
  records.ts` (`buildRecords`) projects the existing store into normalized
  `RetrievalRecord`s that keep provenance (sourceId/page/href) and are
  **never persisted** (no large-text duplication). `lib/retrieval/search.ts`
  ranks with explainable weighted signals — exact phrase (×6), concept
  overlap (×4), token overlap (×3), title/author (×2), page provenance,
  belief-status boost, recency (×0.5) — exact + concept above recency; each
  result carries a human "why it matched" reason and **raw scores are never
  shown**. Dedup by normalized text + per-source diversity cap.
  `relatedTo()` powers contextual "what else relates" (limit 5, 1/source).
  Surfaces: **Library** search grouped by type with provenance/why-matched;
  **Home** capture resurfacing (async, after save, ≤1 primary + up to 2
  more, never blocks saving, quiet/dismissible); **Constitution** per-belief
  related evidence (collapsed, excludes the belief itself, never
  auto-resolves contradictions); **Reader** "find related from your library"
  (collapsed, excludes current source). **Feedback** (relevant /
  not_relevant / dismiss / snooze) persists to the append-only
  `retrieval_feedback` table (migration `0004_retrieval.sql`, own-rows RLS)
  and **only re-ranks/filters deterministically** — no ML recommender, no
  auto belief changes, no cross-user data. Safeguards: limited counts,
  source diversity, snoozed items hidden until expiry, no gamification.
  Verified: **11/11 retrieval checks** (resurfacing appears + never blocks
  save, grouped search, why-matched shown, no raw scores, feedback suppresses
  the exact item + persists, Constitution/Reader related sections) +
  **9/9 regression + 12/12 long-source + 16/16 PDF**, zero runtime errors;
  `lint`/`build` green. Additive migration only; migrations 0001–0003
  untouched.
- Date: 2026-07-11
- **LIFEOS-008 — Real PDF ingestion: implemented.** The `pdfAdapter` seam
  now does genuine **client-side, page-aware pdf.js extraction**
  (`lib/ingestion/pdfExtract.ts`; worker served from
  `public/pdf.worker.min.js`, copied at build via
  `scripts/copy-pdf-worker.mjs` — git-ignored, version-matched). Extracts
  text per page, keeps a `pageMap` (page→char-range), records `pdfMeta`
  (filename/size/pageCount/mime/uploadedAt/extractedPages). **Only extracted
  text is stored — never the binary**, so no upload, no Vercel body limits,
  and **no Supabase Storage bucket** (Phase 6 storage was genuinely
  optional). Page-aware chunks (`pageStart`/`pageEnd`), quote page
  references (derived), page-labeled reading view. Honest
  `extractionStatus` (text_extracted / partial_text / scanned_ocr_required /
  extraction_failed) with scanned/failed → needs-text + PDF re-upload retry;
  OCR is status-only (not implemented). Limits: 25 MB / 1500 pages / ~600k
  chars; password-protected + corrupt handled with clear messages; no
  document text or secrets logged. Shared `lib/textNormalize.ts` keeps
  extraction offsets and pipeline chunking aligned. Additive migration
  `0003_pdf_ingestion.sql` (jsonb columns; RLS/triggers untouched) +
  adapter mapping. Verified with real generated PDFs: **16/16 PDF checks**
  (multi-page extraction, reading order, page provenance, chunk page ranges,
  no-binary-stored, Full analysis, refresh persistence, scanned + broken
  handling) + **9/9 regression + 12/12 long-source**, zero runtime errors;
  `lint`/`build` green. No retrieval/embeddings/graphs/OCR/EPUB; still one
  AI route.
- Date: 2026-07-10
- **LIFEOS-007 — Long-source intelligence + cost controls: implemented.**
  Sources are now analyzed from their **full content** via chunk-level
  map/reduce over the single `/api/ai` route (added `map` and
  `reduce_summary` tasks + deterministic mocks), not just the opening 8k.
  Chunks became operational: `buildChunks` gives stable ids +
  char offsets, deterministic across reruns. Three modes: **Quick**
  (default on ingest — representative 3-chunk sample, labeled *sampled*),
  **Full** (all chunks up to a 40-chunk cap), **on-demand** per-stage
  retry. Reduce is deterministic for concepts/quotes/beliefs (conservative
  dedup, `lib/dedup.ts`) and one AI call for the source summary — so short
  sources cost ~1 call, Full ≈ N+1. Cost controls: concurrency 3,
  skip-already-mapped (idempotent/resumable), approximate call count shown,
  cancel support. Extended `ProcessingState` + independent per-stage status
  (a stage failing never erases another's results). Provenance: per-source
  `chunkResults` + `analysis` metadata (mode/coverage/source ai|mock/
  unmatchedQuotes); quotes verified as exact source substrings, unmatched
  dropped + counted. Minimal Reader analysis panel (Quick/Full/per-stage
  retry/status/coverage/≈calls). Additive migration
  `0002_long_source_analysis.sql` (rerunnable jsonb columns; RLS/triggers
  untouched) + adapter mapping. Verified: 9/9 regression + 12/12 long-source
  checks (deterministic chunking, sampled vs full coverage, beyond-8000
  processing, exact-quote provenance, dedup, refresh persistence, per-stage
  retry) with zero runtime errors; `lint`/`build` green. No graphs,
  embeddings, vectors, megathreads, agents, OCR, EPUB, or new AI routes.
- **LIFEOS-006 — Knowledge Ingestion Engine: implemented.** Extracted a
  durable ingestion architecture out of the UI without changing UX,
  persistence, auth, or the single AI route. New `lib/ingestion/`: an
  `IngestionAdapter` interface + registry + three adapters (text = fully
  automated; url = automated, dependency-free HTML→text via a new non-AI
  `/api/extract` route with SSRF guard/timeout/caps and graceful fallback;
  pdf = clean `extractPdfText` seam with honest needs-text fallback — no
  fragile dependency added). `lib/ingestion/index.ts` `ingest()` is the
  single entry the UI calls. Refactored `lib/pipeline.ts` into an ordered,
  replaceable `PIPELINE_STAGES` array (normalize → chunk → metadata →
  summary → quotes → concepts → belief-candidates, + inactive questions/
  relationships seams), preserving behavior and never mutating the
  immutable original. `AddSource.tsx` now routes through `ingest()` (same
  three tabs; URL genuinely fetches now). Added `INGESTION.md`. Verified
  9/9 flow regression, `/api/extract` logic paths (pdf seam, SSRF block,
  400, graceful public-fetch fallback), lint+build green. No graphs,
  embeddings, vectors, megathreads, background agents, or new AI routes.
- **LIFEOS-005 — Production deployment prep + verification: done for
  everything possible without live access; live checks PENDING.** Verified
  the repo is Vercel-ready: env usage is exactly the three expected vars
  (+ optional `ANTHROPIC_MODEL`), standard Next scripts, Next.js
  auto-detected (no `vercel.json` needed), and the app builds AND serves in
  production mode (`next start`) with no env set (local fallback) — so a
  misconfigured env never breaks the build. One minimal production-compat
  fix: the `/api/ai` route now sets `maxDuration = 30` + `runtime =
  "nodejs"` and lowers its internal abort to 25s, so a slow Anthropic call
  degrades to mock before Vercel's function timeout kills it. Confirmed no
  service-role usage, no secrets in tracked files, no secret values in the
  client bundle. Documented (in `PERSISTENCE_QA.md`): the deployment-branch
  decision (merge to `main` or set Vercel Production Branch — current work
  is on `claude/lifeos-implementation-xwrikz`), the `NEXT_PUBLIC_*`
  build-time inlining gotcha, the full live QA chain, and an Anthropic
  failure→cause diagnosis table (401 key / 404 model / 429 credits / etc.).
  **I cannot access the live URL, Supabase, or the Anthropic key from here,
  so all Supabase-auth, real-AI, and cross-browser live checks remain
  PENDING human verification — none are claimed passed.**
- **LIFEOS-004.1 — Durable email identity: implemented (auth/remote paths
  unverified pending credentials).** Replaced anonymous-only
  identity with **email magic-link** sign-in (`signInWithOtp`). Remote sync
  now activates ONLY for a durable, email-verified session — never for
  anonymous or signed-out states, so no private data leaves the browser
  before a permanent account exists. Added `lib/authStore.ts` (reactive auth
  UI state + sign-in/out), `components/AuthControl.tsx` (minimal nav sign-in
  form / signed-in email + sign-out). The persistence facade now drives
  remote enable/disable from `onAuthStateChange`, with a wrong-user-safe,
  idempotent migration (adopt remote if it has data; migrate local up only
  if local is unowned or already this user's; never migrate another
  account's local data). Anonymous auth fully removed. Local-only mode
  remains the pre-sign-in default and is fully verified (no Sign-in button
  when unconfigured, "Saved locally", full flow, no runtime errors); auth +
  cross-device paths are credential-dependent and pending. `lint`/`build`
  green; no secret values in the client bundle.
- **LIFEOS-004 — Durable persistence + real AI: implemented (Supabase path
  unverified pending credentials).** Added a Supabase schema
  (`supabase/migrations/0001_initial_schema.sql`: sources, captures,
  proposals, beliefs, belief_revisions, user_judgments, saved_quotes; UUID
  PKs; per-row `user_id`; RLS own-rows-only; append-only
  revisions/judgments/quotes; immutability triggers on original/capture
  text). Introduced a persistence **adapter** boundary (`lib/adapters/*`:
  `LocalPersistenceAdapter`, `SupabasePersistenceAdapter`) behind
  `lib/persistence.ts`, which keeps the store's instant local write and
  layers a debounced remote sync, one-time local→remote migration (never
  deletes local), and a "Saved locally / Syncing / Synced / Sync failed"
  indicator (`components/SyncStatus.tsx`) with Retry. Anonymous Supabase
  auth for the single-user MVP. Hardened the single `/api/ai` route
  (task/JSON validation → 400, 30s timeout, mock-degrade with `degraded`
  flag, no source-text logging, server-only key). **Local mode remains the
  default and is fully verified (9/9 flow + refresh persistence + sync
  label + AI 400s); Supabase/real-AI paths need the human to add
  credentials and run the migration — see `PERSISTENCE_QA.md`.** No new
  product features; UX unchanged.
- **LIFEOS-003 — Knowledge Engine MVP: implemented.** Added a
  Knowledge Library subsystem alongside (not replacing) the Belief Ledger.
  New screens: Library (`app/library/page.tsx` — browse/search/filter,
  add source) and Reader (`app/library/[id]/page.tsx` — read, highlight→
  save quote, ask one AI question, send selection/candidates to the Belief
  Inbox). New processing pipeline (`lib/pipeline.ts`): capture → extract →
  chunk → summary → quotes → concepts → candidate beliefs, each stage
  through the ONE AI route. Consolidated `/api/propose` → `/api/ai`
  (task-dispatched: summary/quotes/concepts/beliefs/question); the old
  route is deleted and Home now goes through `lib/aiClient`. Storage seam
  extracted to `lib/persistence.ts` (the Supabase swap point). Candidate
  beliefs never auto-enter the Constitution — they go through the existing
  Belief Inbox. Manual-text ingestion is fully automated; PDF/URL create
  typed, provenance-tracked sources that await their text in the reader
  (auto-extraction is a later ingestion adapter). Verified end-to-end in a
  browser (9/9 checks) incl. the LIFEOS-002 flow still working; `lint` and
  `build` green. Still localStorage-only (no Supabase/auth/deploy).
- Date: 2026-07-09
- **LIFEOS-002 — Belief Thread MVP: implemented.** First
  working product. Three client screens over a localStorage store (no
  DB): Home/Capture (`app/page.tsx`), Belief Inbox (`app/inbox/page.tsx`,
  one proposal at a time, Rewrite primary), Constitution
  (`app/constitution/page.tsx`, beliefs by theme, expandable, CSS-only
  thread line, re-judgeable over time). One AI call (`app/api/propose`)
  with deterministic mock fallback when `ANTHROPIC_API_KEY` is absent.
  MVP adapter types in `types/mvp.ts` (ontology in `types/lifeos.ts`
  untouched). Verified end-to-end in a real browser (capture → analyze →
  rewrite → accept → inbox clear → Constitution thread bends). `lint` and
  `build` green. Note: this is a client-only prototype; localStorage is
  per-browser and not yet backed by Supabase (LIFEOS-001 T3–T6 still
  open).
- Sprint 1, Day 1 — **LIFEOS-001** is in progress (its deploy/env tasks
  T3–T6 remain deferred; the MVP above runs locally without them).
  - **T1 — Scaffold the application: done.** Next.js (App Router,
    TypeScript, Tailwind, ESLint) app scaffolded; `npm run dev` / `build`
    / `lint` verified locally. Committed as `fe95773`.
  - **T2 — Repository hygiene & project memory: in progress.** Doc
    stabilization pass (`VISION.md` + `PROJECT_MEMORY.md` restructure)
    committed and pushed as `0164889` on `claude/lifeos-implementation-xwrikz`.
    Full T2 acceptance criteria (final push, `.env` hygiene verification)
    still open pending T3+.
  - **Foundation architecture pass (out-of-band, Product Owner-directed,
    before T3):** committed as `4f8b78b`. Added `PRINCIPLES.md`,
    `ONTOLOGY.md`, `ARCHITECTURE.md`, `AI_AGENT_RULES.md`,
    `types/lifeos.ts`. Docs/spec only — no database calls, no schema
    created, no secrets touched.
  - **Domain-model hardening pass (out-of-band, Product Owner-directed,
    before T3):** committed as `aac56e1`. Expanded `Source.type` beyond
    book/article, added `ProvenanceMeta` (createdBy/updatedBy/aiModel/
    sourceLocation/confidence/evidenceIds) to AI-touchable objects, and
    added `UserJudgment`. `types/lifeos.ts` + `ONTOLOGY.md` +
    `ARCHITECTURE.md` updated to match. Still docs/spec only.
  - **Cognitive architecture pass (out-of-band, Product Owner-directed,
    before T3):** committed as `f108aea`. Added `COGNITIVE_ARCHITECTURE.md`
    — the knowledge lifecycle, AI role architecture, event architecture,
    canonical identity system, object state machines, background
    pipelines, human oversight boundaries, failure modes, and future
    expansion path. Design document only — no code, database, Supabase,
    auth, API routes, or UI touched.
  - **Architecture pilot (out-of-band, Product Owner-directed, before
    T3):** committed as `618b13a`. Added `PILOT_GOSPEL_OF_THOMAS_SAYING_37.md`
    — a manual, hand-simulated run of the full 12-stage lifecycle against
    a real interpretive question (Gospel of Thomas, Saying 37), exhibiting
    all 13 core ontology object types and stress-testing them before any
    schema is written. Found real friction (`Book.authorIds` required —
    breaks on anonymous/pseudonymous works; `ArgumentPremise`
    claimId-vs-inline-statement promotion undefined; authorship
    representable two inconsistent ways) alongside real validation.
  - **Pilot lessons applied (out-of-band, Product Owner-directed, before
    T3):** committed as `8613477`. All Gospel of Thomas pilot findings
    applied: `Book.authorIds` optional, `authorAttribution` added to
    `Source` (types + `ONTOLOGY.md` authorship representation rule);
    `ONTOLOGY.md` `Argument` premise-promotion rule; pilot notes +
    trust-tiering spike in `COGNITIVE_ARCHITECTURE.md`; `confidence`
    marked uncalibrated in `ARCHITECTURE.md`.
  - **Adversarial product review + UX design freeze (out-of-band,
    Product Owner-directed, before T3):** in progress. A brutal external
    review (delivered in chat, not filed) recommended **NARROW**: freeze
    the docs, ship the boring LIFEOS-001 deploy, then build the minimal
    "belief ledger" and use it on a real book before writing more
    architecture. Following that, a Product Design Freeze produced
    `UX_SPECIFICATION.md` — the MVP interaction blueprint scoped to
    exactly three screens (Capture, Belief Inbox, Constitution), plus a
    ruthless six-week MoSCoW cut that REMOVEs most of the ontology's
    speculative objects and all of `COGNITIVE_ARCHITECTURE.md`'s
    pipeline/role/event machinery from MVP scope (deferred, not deleted).
    Design/spec only — no code, database, Supabase, auth, API routes, or
    UI components. See §7 and §8. **Note:** the review and UX spec are
    advisory design artifacts; they do not themselves change the frozen
    architecture or the `ONTOLOGY.md`/`types` on disk — any actual
    narrowing of the build is a future Product-Owner decision.
  - **T3–T6:** not started. Explicitly deferred — no Supabase, Anthropic,
    Vercel, or environment secret work has been done.
- What exists: scaffolded app only. No database tables, no auth, no AI
  calls, no deployment, no production URL.

## 3. Architecture Decisions

- Stack (frozen per Project Plan v2.0): Next.js (App Router, TypeScript)
  + Tailwind + Supabase + Vercel + Anthropic API.
- Single user; simple UI; AI will live in exactly one route (not built
  yet).
- No schema or stack deviations permitted without Product Owner approval
  + a Change Log entry (§8) logged **before** implementation.
- TypeScript strict mode is on (`tsconfig.json`).

## 4. File/Folder Structure

Only the structure explicitly known today is implemented; this is
provisional pending Project Plan v2.0 §5:

```
app/            # App Router routes
app/api/        # API routes (empty placeholder for now)
components/     # shared UI components (empty placeholder for now)
lib/            # shared utilities / clients (empty placeholder for now)
docs/           # project documentation (empty placeholder for now)
types/          # shared TypeScript types (empty placeholder for now)
```

`docs/` and `types/` were added at the Product Owner's request beyond the
ticket's original explicit list and are not yet confirmed against Plan
v2.0 §5.

## 5. Feature Roadmap

Immediate (this ticket, LIFEOS-001):
- Finish T2 (this pass) → T3 (env config) → T4 (health check page) → T5
  (Vercel deploy) → T6 (close-out). Each remains blocked on inputs listed
  in §7.

Next ticket:
- **LIFEOS-002: Auth + RLS**

Longer-term (from `VISION.md`, not sequenced or committed yet — capability
list only, sourced from the vision direction given 2026-07-09):
- Scanning / capture
- Compiling & categorizing
- Organizing & note-taking
- Quote saving
- Megathreads
- Knowledge graphs
- Constitution Engine

None of the longer-term items are scheduled. They are recorded here so
future sprint planning has a reference point, not as a commitment to
scope or order.

## 6. AI/Agent Instructions

- Architecture is FROZEN per Project Plan v2.0 — do not introduce new
  stack components, schema, or structural deviations without explicit
  Product Owner approval logged in §8 *before* implementation.
- Never invent or fabricate secrets, credentials, or "approved" document
  content (e.g. VISION.md, Plan v1.0/v2.0 text). Where real content is
  missing, use clearly marked placeholders/provisional drafts and stop to
  ask, per the governing ticket's instructions.
- Do not build outside the scope of the current ticket/task instruction,
  even if adjacent work seems natural to do while in the file.
- Keep this document's §2 and §7 current at the end of every work session.
- §8 (Change Log) is append-only — never edit or delete prior entries.

## 7. Open Questions / Blockers

- Daily practice: code and local validation complete on 2026-12-21; production
  deployment verification pending. No separate skip record or new cloud schema.


- `VISION.md` is a strong provisional draft, not the Product Owner's
  final approved document — needs sign-off.
- This document's own structure needs sign-off against Plan v1.0 §10.
- Directory structure (§4) needs sign-off against Plan v2.0 §5 — `docs/`
  and `types/` are unconfirmed additions.
- Supabase Project URL + anon key: not yet provided.
- Anthropic API key: not yet provided.
- Vercel deploy approach (dashboard vs. CLI token): not yet decided.
- These block T3 (env config), T4 (health check page needs Supabase
  client), and T5 (Vercel deploy) respectively.

## 8. Change Log (append-only)

- 2026-07-09 — `npm`'s package-name rules reject capital letters, and the
  repo directory is `LifeOS`. Scaffolded `create-next-app` into a temp
  directory using the lowercase name `lifeos`, then moved the generated
  files into the repo root (excluding `node_modules`, reinstalled in
  place). `package.json`'s `"name"` field is `"lifeos"`. No effect on app
  behavior or the frozen stack.
- 2026-07-09 — `create-next-app`'s default `.gitignore` used a blanket
  `.env*` pattern, which would have also ignored `.env.example` (required
  to be committed). Replaced it with explicit `.env`, `.env.local`,
  `.env.*.local` entries plus a `!.env.example` negation.
- 2026-07-09 — `create-next-app` also generates `AGENTS.md` and a
  one-line `CLAUDE.md` by default. Removed both as out of scope for this
  ticket; not part of the requested file list.
- 2026-07-09 — Proceeded with T1 (scaffolding) only, per explicit Product
  Owner instruction, while VISION.md, Plan v1.0 §10, Plan v2.0 §5,
  Supabase credentials, Anthropic key, and Vercel deploy approach remained
  outstanding. T1 committed as `fe95773` and pushed to
  `claude/lifeos-implementation-xwrikz`.
- 2026-07-09 — T2 documentation stabilization pass: replaced placeholder
  `VISION.md` with a strong provisional vision draft (per Product Owner
  direction) and restructured `PROJECT_MEMORY.md` to an 8-section format
  (Product North Star / Current Sprint Status / Architecture Decisions /
  File-Folder Structure / Feature Roadmap / AI-Agent Instructions / Open
  Questions-Blockers / Change Log), also per explicit Product Owner
  direction. Both remain provisional pending final Plan v1.0 §10 and Plan
  v2.0 §5. Committed and pushed as `0164889` (repo stop hook required a
  clean working tree).
- 2026-07-09 — Foundation architecture pass, explicitly directed by the
  Product Owner as an out-of-band insertion before T3: added
  `PRINCIPLES.md`, `ONTOLOGY.md`, `ARCHITECTURE.md`, `AI_AGENT_RULES.md`,
  and `types/lifeos.ts`. This is design/spec and TypeScript type
  definitions only — no database calls, no Supabase schema created, no
  secrets touched, no product features implemented. Flagged here because
  the governing LIFEOS-001 ticket's Definition of Done says "nothing
  outside this ticket's scope was built"; this pass is scope the Product
  Owner explicitly requested mid-session, layered on top of the ticket
  rather than replacing it. All new docs are marked provisional pending
  Product Owner approval, consistent with existing docs. Committed and
  pushed as `4f8b78b`.
- 2026-07-09 — Domain-model hardening pass, explicitly directed by the
  Product Owner as a second out-of-band insertion before T3. Changed
  `types/lifeos.ts`: (1) widened `Source.type` from `book`/`article`-only
  to a 10-member `SourceType` union (`book`, `article`, `pdf`, `webpage`,
  `video`, `podcast`, `conversation`, `journal`, `image`, `other`) so the
  system doesn't assume all sources are books/articles, while `Book` and
  `Article` remain narrowed subtypes; (2) added a `ProvenanceMeta` mixin
  (`createdBy`, `updatedBy`, `aiModel`, `sourceLocation`, `confidence`,
  `evidenceIds`) applied to `Claim`, `Concept`, `Argument`,
  `ConstitutionEntry`, and `Relationship` — the objects most likely to be
  AI-touched or synthesized — folding in and removing `Claim`'s prior
  standalone `confidence` field as now redundant; (3) added `Actor`
  (`"user" | "ai"`) and `UserJudgment` (records accept/reject/question/
  revise verdicts on AI-proposed content) types, and added
  `"UserJudgment"` to `OntologyType`; (4) documented that `Relationship`
  already connects any two `OntologyType` members independently (no code
  change needed, just a clarifying comment). Updated `ONTOLOGY.md`
  (Source section, new UserJudgment section, cross-cutting notes) and
  `ARCHITECTURE.md` (future Supabase table list: added `user_judgments`,
  clarified `sources`/`books`/`articles` split) to match. Still
  design/spec and types only — no database calls, no Supabase schema
  created, no secrets touched. Committed and pushed as `aac56e1`.
- 2026-07-09 — Cognitive architecture pass, explicitly directed by the
  Product Owner as a third out-of-band insertion before T3. Added
  `COGNITIVE_ARCHITECTURE.md`: the process/verb layer sitting alongside
  `ONTOLOGY.md` (nouns) and `ARCHITECTURE.md` (tech shape) — Mission,
  12-stage Knowledge Lifecycle (Capture through Review, explicitly
  cyclical via Review feeding back into Capture/Compare/Revise), 10-role
  AI Role Architecture (explicitly scoped as functional/prompt-level
  personas within the one frozen AI route, not separate services),
  12-event append-only Event Architecture, Canonical Identity System
  (including a flagged open question: "Virtue" isn't a first-class
  ontology object yet, treated as a tagged `Concept` for now rather than
  unilaterally expanding the ontology), 7 object state machines, 9
  background pipelines, an explicit Human Oversight list ("AI proposes,
  human disposes"), 7 failure modes with safeguards, and a Future
  Expansion section arguing the ontology's center can stay fixed while
  expansion happens at the edges. Also linked the new doc from
  `README.md`. Design document only — no code, database, Supabase, auth,
  API routes, or UI components touched. A self-critique of this document
  was delivered directly to the Product Owner rather than embedded in the
  file, to keep the file's structure exactly as specified. Committed and
  pushed as `f108aea`.
- 2026-07-09 — Architecture pilot, explicitly directed by the Product
  Owner as a manual stress test before any database implementation. Added
  `PILOT_GOSPEL_OF_THOMAS_SAYING_37.md`: hand-simulated all 12 lifecycle
  stages against the question "what does Saying 37 reveal about spiritual
  nakedness, shame, perception, and realization?", producing illustrative
  example records for all 13 requested ontology object types (Source,
  Quote, Claim, Concept, Question, Argument, Relationship, Megathread,
  ConstitutionEntry, Practice, Reflection, Revision, UserJudgment), each
  labeled by content type (source text / summary / interpretation /
  ai-proposed / human-judgment placeholder). Flagged the Quote's own
  provenance honestly: its text was recalled from training data, not
  captured from an actual uploaded source, and is marked as unverified
  pending real capture — a deliberate, useful demonstration of
  `AI_AGENT_RULES.md` rule 2 rather than an oversight. Findings: real
  friction in `Book.authorIds` (required, breaks on the Gospel of
  Thomas's pseudonymous attribution), `ArgumentPremise`'s undefined
  claimId-vs-inline-statement promotion rule, and dual/inconsistent ways
  to represent authorship (`Source.authorIds` vs. a `Relationship`); real
  validation of `Quote`/`Claim`/`Relationship`/`Revision`/`UserJudgment`
  and the `ConstitutionEntry`→`Practice` state-machine gate (correctly
  prevented a `Practice` record from being created while its
  `ConstitutionEntry` stayed `draft`). Also confirmed, concretely, the
  previous pass's self-critique that "AI proposes, human disposes" has a
  real review-queue-volume problem: one saying alone produced 2 pending
  `UserJudgment`s, a contested claim pair, and a stuck-in-draft
  constitution entry. Recommendations were written into the pilot
  document only; `ONTOLOGY.md`, `types/lifeos.ts`, `ARCHITECTURE.md`, and
  `COGNITIVE_ARCHITECTURE.md` were deliberately left unmodified, per
  instruction, pending a future explicitly-scoped pass. Also linked the
  new doc from `README.md`. Design/analysis only — no code, database,
  Supabase, auth, API routes, or UI components touched.
- 2026-07-09 — Applied the Gospel of Thomas pilot's recommendations,
  explicitly approved by the Product Owner. Changed `types/lifeos.ts`:
  removed `Book`'s required-`authorIds` override (now inherits
  `Source.authorIds?: ID[]`) and added `AuthorAttribution` (`"confirmed"
  | "traditional" | "disputed" | "anonymous"`) plus
  `Source.authorAttribution?`, so anonymous/pseudonymous/disputed
  authorship (the normal case for the scripture/classical-text material
  in `VISION.md`'s scope, not an edge case) can be represented honestly
  instead of forcing a fabricated or overstated attribution. Placed on
  `Source` rather than only `Book` so `Article` and future source types
  inherit it too, per instruction. Updated `ONTOLOGY.md`: added an
  authorship representation rule (structural fields for stable/known
  attribution — including explicitly-uncertain attribution recorded as
  data — vs. `Relationship` records for contested/discovered/
  interpretive authorship claims) and an `Argument` premise-promotion
  rule (inline `ArgumentPremise.statement` is fine while `draft`, but
  every conclusion-supporting premise must be promoted to a real `Claim`
  before the `Argument` can go `active`). Updated
  `COGNITIVE_ARCHITECTURE.md`: added pilot notes under the Classify and
  Synthesize lifecycle stages (Classify may collapse into Extract for
  small captures; Compare and Synthesize may blur together in simple use
  cases — both framed as statements about stage granularity, not changes
  to what the stages produce), and added a "Future design spike:
  trust-tiering" subsection under §8 — explicitly **not designed yet**,
  proposing low-stakes proposals could someday get lighter-weight
  confirmation UX while every high-stakes decision already listed in §8
  continues to require the same explicit human judgment, with no
  lowering of that bar. Updated `ARCHITECTURE.md`: marked
  `ProvenanceMeta.confidence` as uncalibrated in the AI processing
  pipeline section, with an explicit rule that it must never be used for
  UI sorting/filtering/gating, review-queue auto-triage, or to drive any
  automated belief, `ConstitutionEntry`, or `Practice` change. Still
  docs/types only — no database calls, no Supabase schema created, no
  secrets touched, no API routes or UI components created. Committed and
  pushed as `8613477`.
- 2026-07-09 — Adversarial product review (delivered in chat, not filed
  to the repo) at Product Owner request: a deliberately skeptical
  external-architect critique concluding **NARROW** — freeze the docs,
  finish the LIFEOS-001 deploy, build the minimal "belief ledger" (paste
  → AI-proposed claims → human accept/rewrite/reject/question →
  Constitution page with provenance chains), and use it on a real book
  for two weeks before any further architecture. Flagged that the repo is
  currently exhibiting its own §1 failure mode (much architecture, zero
  usage) and that "AI proposes, human disposes" review-volume is the
  central viability question, not a refinement.
- 2026-07-09 — Product Design Freeze at Product Owner request: added
  `UX_SPECIFICATION.md`, the MVP interaction blueprint. Scopes the entire
  MVP to exactly three screens — Capture (frictionless immutable intake),
  Belief Inbox (one-card-at-a-time judgment, with inline Rewrite as the
  hero action because rewriting-in-your-own-words is where information
  becomes belief), and Constitution (worldview by theme, each belief
  expandable to its full belief→claim→quote→source provenance chain, with
  revision history and held-open questions). Answered the ten product
  questions (home screen = the Constitution; the one AI call = passage →
  1–3 quote-anchored claims; etc.) and produced a ruthless six-week
  MoSCoW ranking that REMOVEs Argument, Megathread, Project, Person,
  Tradition, Practice-as-object, the event system, all background
  pipelines, named AI roles, vector/graph/dedup, and surfaced
  `confidence` from MVP scope (deferred, not deleted). Design/spec only —
  no code, database, Supabase, auth, API routes, or UI components
  created; linked from `README.md`. This and the adversarial review are
  advisory: they do not modify the frozen architecture or the on-disk
  `ONTOLOGY.md`/`types/lifeos.ts`; any actual build-narrowing is a future
  Product-Owner call.
- 2026-07-09 — Implemented **LIFEOS-002 Belief Thread MVP**, the first
  working product, per the narrow scope. New files: `types/mvp.ts` (MVP
  adapter types mapped to the ontology; `types/lifeos.ts` untouched),
  `lib/proposals.ts` (deterministic mock proposal generator),
  `lib/mvpStore.ts` (localStorage-backed reactive store via
  `useSyncExternalStore`), `app/api/propose/route.ts` (the single AI call
  — one Anthropic `fetch` when `ANTHROPIC_API_KEY` is set, deterministic
  mock otherwise or on any failure), `components/{Nav,StoreHydrator,
  ThreadLine}.tsx`, `app/inbox/page.tsx`, `app/constitution/page.tsx`.
  Rewrote `app/page.tsx` (Home/Capture, replacing the scaffold default),
  updated `app/layout.tsx` (metadata + Nav + hydrator) and `globals.css`
  (sans font). Removed `app/api/.gitkeep` (real route now present). Data
  is localStorage only — no Supabase, no auth, no DB, per the "don't
  block on database setup" instruction. AI: one call only, no background
  agents/roles/embeddings/vector/graph search; no automatic Constitution
  changes without a user judgment. Verified with `npm run lint` (0),
  `npm run build` (0), and an end-to-end browser drive of the full
  capture→inbox→rewrite→accept→constitution loop, including the thread
  line rendering Proposed→Rewritten and a belief being questioned later.
  The `ANTHROPIC_API_KEY` path is written but UNTESTED (no key
  configured) — the mock fallback path is what was exercised. This is the
  first commit that adds runtime product code rather than docs/types.
- 2026-07-09 — QA + hardening pass on the LIFEOS-002 MVP (no new
  features, no UX redesign, no Supabase/auth/deploy). Bugs fixed: (1)
  `hydrate()` used `parsed.x ?? []`, which kept a non-array value from
  malformed/hand-edited localStorage and would crash later `map`/`filter`
  — now coerced via `Array.isArray`, and each belief's `revisions`/
  `judgments` are guaranteed to exist; (2) Home's double-submit guard
  relied on React state (`busy`), so a fast double-click could create a
  duplicate capture — added a synchronous `useRef` guard. Safeguards:
  `ThreadLine` guards `!revisions?.length`; added a `resetStore()` action
  and a confirm-gated "Reset local prototype data" footer on the
  Constitution page (plus a documented `localStorage.removeItem` manual
  path). Added `QA_CHECKLIST.md` (all requested flows + edge cases +
  reset + mock-fallback) and linked it from `README.md`. No automated
  test framework added — deliberately, per instruction, since the store
  depends on localStorage + `useSyncExternalStore`; QA is manual.
  Re-verified with `lint`, `build`, and a browser drive of the full loop
  plus the reset control and malformed-storage recovery. Product scope
  unchanged.
- 2026-07-10 — Implemented **LIFEOS-003 Knowledge Engine MVP**. Added the
  Knowledge Library as a subsystem beside the Belief Ledger (LIFEOS-002
  untouched in behavior). New files: `lib/persistence.ts` (the single
  storage seam — localStorage today, the one place to change for
  Supabase), `lib/mockAI.ts` (deterministic summary/quotes/concepts/
  answer mocks), `lib/aiClient.ts` (client wrapper for the one AI route,
  with local mock fallback), `lib/pipeline.ts` (chunking + the
  capture→…→candidate-beliefs pipeline), `lib/labels.ts`,
  `app/api/ai/route.ts` (the single task-dispatched AI route),
  `components/AddSource.tsx`, `app/library/page.tsx`,
  `app/library/[id]/page.tsx`. Extended `types/mvp.ts` (KnowledgeSource,
  chunk, processing/status enums; `Capture.sourceId`) reusing the
  ontology's `SourceType`. Extended `lib/mvpStore.ts` with `sources` +
  library actions/selectors, routed persist/hydrate through the seam, and
  normalized source arrays on hydrate. Deleted `app/api/propose/route.ts`;
  updated `app/page.tsx` and `components/Nav.tsx`; updated
  `QA_CHECKLIST.md` endpoint references. Candidate beliefs flow only
  through the existing Belief Inbox (never auto into the Constitution).
  Fixed a *test-harness* false failure (a `text=Read` selector matching
  the "Ready" processing label + clicking a Link before hydration) — the
  source→belief backlink itself was correct; direct-load inspection showed
  the provenance link resolving. Verified 9/9 in a browser (pipeline,
  send-to-inbox, judge, Constitution, source backlink, ask, save quote,
  search, and the LIFEOS-002 flow) with zero runtime errors; `lint` and
  `build` green. Still localStorage-only — no Supabase, auth, or deploy.
  Known deferral: automatic PDF/URL text extraction (a later ingestion
  adapter); today those inputs prompt for the text in the reader.
- 2026-07-10 — Implemented **LIFEOS-004 durable persistence + real AI**.
  Added `@supabase/supabase-js`; `supabase/migrations/0001_initial_schema.sql`
  (7 tables, UUID PKs, per-row `user_id`, RLS restricting each user to
  their own rows, append-only `belief_revisions`/`user_judgments`/
  `saved_quotes` via insert-only policies, and BEFORE-UPDATE triggers
  making `original_text` and capture `text` immutable). New code:
  `lib/supabase.ts` (client factory — null in local mode, throws only on
  half-configuration; reads only the two public vars), `lib/adapters/types.ts`
  (PersistenceAdapter interface), `lib/adapters/localAdapter.ts`,
  `lib/adapters/supabaseAdapter.ts` (relational row mapping;
  insert-or-ignore for append-only tables). Rewrote `lib/persistence.ts`
  as a facade: synchronous local write first, debounced remote sync
  second, sync-status observable, `retrySync`, and `initRemote` (anonymous
  sign-in + one-time local→remote migration keyed by user id that never
  deletes local data and prevents duplicate imports). Store gained
  `replaceState` (adopt remote without a re-push loop). New components
  `SyncStatus` (in Nav) and `PersistenceBootstrap` (in layout). Hardened
  `app/api/ai/route.ts`: validates task (400) and JSON (400), caps input,
  30s AbortController timeout, logs only failure reasons (never source
  text), and degrades to mock with a `degraded:true` flag so production
  clearly shows when mock is used. Updated `.env.example` (added
  `ANTHROPIC_MODEL`, clarified public vs server-only). Added
  `PERSISTENCE_QA.md` with the exact Supabase/Vercel manual steps and both
  checklists. Verified LOCAL mode end-to-end (9/9 flow, refresh
  persistence, "Saved locally" indicator, AI 400 validation, mock
  fallback) with lint+build green; confirmed the Anthropic key value is
  never in the client bundle (only the identifier appears inside a
  user-facing mock hint string). The Supabase and real-Anthropic paths are
  code-complete but UNVERIFIED here — no credentials were available; they
  activate automatically once the human adds env vars and runs the
  migration. No product features added; UX unchanged.
- 2026-07-10 — Implemented **LIFEOS-004.1 durable email account
  authentication**. Chose email magic link (`signInWithOtp`) as the sole
  remote identity and REMOVED anonymous auth entirely — remote sync is
  gated on a permanent, email-verified session, satisfying "do not sync
  private data until a durable identity exists." New files:
  `lib/authStore.ts` (reactive auth state: configured/loading/email/phase,
  plus `signInWithEmail`/`signOut`), `components/AuthControl.tsx` (calm nav
  sign-in popover with loading/sent/error states; shows email + Sign out
  when signed in; renders nothing when Supabase is unconfigured). Rewrote
  the persistence facade's init: `initPersistence` sets up
  `onAuthStateChange`; `handleSession` enables a SupabaseAdapter only when a
  session exists (else remote=null, local-only) and reflects state into the
  auth store and sync health; `migrateOrAdopt` is idempotent and
  wrong-user-safe (remote-has-data → adopt; remote-empty + local unowned or
  ours → migrate up; remote-empty + local belongs to another account →
  start clean, never cross-migrate). `PersistenceBootstrap` now calls
  `initPersistence`. Duplicate prevention: id-keyed upserts (sources/
  beliefs), insert-or-ignore on `(belief_id, seq)` (revisions/judgments)
  and `(source_id, text)` (quotes), and a `migratedFor` user-id marker.
  Set `emailRedirectTo = window.location.origin`; sign-in is user-initiated
  so there is no redirect loop. Updated `.env.example`, `PERSISTENCE_QA.md`
  (email/Site-URL/redirect-URL dashboard steps; anonymous stays disabled;
  auth + cross-device marked credential-pending), and `README.md`. Verified
  LOCAL/unconfigured mode (no Sign-in button, "Saved locally", full 9/9
  flow, zero runtime errors) with `lint`/`build` green and no secret values
  in the client bundle. Auth, remote sync, and cross-device are
  credential-dependent and remain PENDING human verification.
- 2026-07-10 — **LIFEOS-005 production verification.** Inspected all
  deployment-relevant config: env usage is exactly
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `ANTHROPIC_API_KEY` (+ optional `ANTHROPIC_MODEL`); public Supabase vars
  are client-safe, the Anthropic key is server-only (only in
  `app/api/ai/route.ts`), no service-role key anywhere, no `.env*` tracked.
  Minimal production-compat code change: added `export const maxDuration =
  30` and `export const runtime = "nodejs"` to `app/api/ai/route.ts` and
  reduced `REQUEST_TIMEOUT_MS` 30s→25s so the graceful mock fallback fires
  before Vercel's serverless timeout. Verified `npm run lint`=0, `npm run
  build`=0, AND that the production server (`next start`) serves all pages
  and `/api/ai` (mock path) — confirming no local-only assumption breaks a
  production runtime. Documented the deployment branch decision (work is on
  `claude/lifeos-implementation-xwrikz`; Vercel Production deploys from the
  Production Branch, default `main` — merge or reconfigure), the
  `NEXT_PUBLIC_*` build-time inlining requirement, the full production QA
  chain, and an Anthropic failure-diagnosis table, all in
  `PERSISTENCE_QA.md`. Live Supabase-auth, real-Anthropic, and
  cross-browser checks are credential/deploy-dependent and were NOT
  performed here — they remain PENDING and are unclaimed. No product
  features, UI, or ontology changes.
- 2026-07-10 — Implemented **LIFEOS-006 knowledge ingestion engine** (an
  architecture pass, not new product features). New files:
  `lib/ingestion/{types,textAdapter,urlAdapter,pdfAdapter,registry,index}.ts`
  (adapter interface + registry + 3 adapters + `ingest()` entry),
  `app/api/extract/route.ts` (non-AI extraction seam: real URL HTML→text
  with SSRF guard + 12s timeout + 3MB/100k caps; PDF seam returns
  needsText), `INGESTION.md` (architecture doc + how to add adapters).
  Refactored `lib/pipeline.ts` from a monolithic function into an ordered
  `PIPELINE_STAGES` array where each stage is independently replaceable
  (added a normalize stage that never touches the immutable original, and
  inactive questions/relationships seams). Refactored `components/AddSource.tsx`
  to call `ingest()` (UX unchanged — same Text/PDF/URL tabs; URL now
  actually fetches, with a "Fetching…" state, and degrades to paste on
  failure). Reused the existing ontology `SourceType`/`SourceInput`; added
  no schema columns, so persistence/auth/AI contracts are untouched.
  Deliberately did NOT add pdf.js or any PDF parser (the ticket's "don't
  hack around limitations") — PDF stays a clean seam. Verified: 9/9 flow
  regression through the new adapter/pipeline, `/api/extract` paths
  (pdf/SSRF/400/graceful-fetch-fallback), `lint`=0, `build`=0. No graphs,
  embeddings, vectors, search engines, megathreads, background agents, or
  additional AI routes.
- 2026-07-10 — Implemented **LIFEOS-007 long-source intelligence + cost
  controls**. New: `lib/dedup.ts` (deterministic conservative dedup),
  `supabase/migrations/0002_long_source_analysis.sql` (additive/rerunnable
  jsonb columns `chunk_results`/`analysis`/`stages` on `sources`; RLS +
  immutability triggers untouched; existing data preserved). Extended
  `types/mvp.ts` (chunk offsets/label; `ChunkResult`, `AnalysisMeta`,
  `StageStatus`, `ProcessingMode`, `Coverage`; new `ProcessingState`
  values; `emptyStages`/`emptyAnalysis`). Rewrote `lib/pipeline.ts` into
  chunk-based map/reduce with modes (quick/full), representative sampling,
  40-chunk safety cap, concurrency 3, cooperative cancel, skip-already-
  mapped idempotency, per-stage status, and `estimateCalls`. Extended the
  single AI route (`app/api/ai/route.ts`) with `map` (structured per-chunk,
  with quote-span verification) and `reduce_summary` tasks + validation +
  mock fallback; added mocks to `lib/mockAI.ts` and helpers to
  `lib/aiClient.ts`. Updated `lib/mvpStore.ts` (`getSource`, init new
  fields), `lib/labels.ts` (new state labels), the Reader
  (`app/library/[id]/page.tsx` — minimal `AnalysisPanel`: Quick/Full/
  per-stage retry/status/coverage/≈calls), and `lib/adapters/supabaseAdapter.ts`
  (map new columns). Ingestion default stays conservative (auto-Quick).
  Verified 9/9 regression + 12/12 long-source checks via the mock path;
  real-AI + Supabase persistence of the new columns remain credential-
  dependent (pending). Docs updated (`INGESTION.md`, `PERSISTENCE_QA.md`,
  `PROJECT_MEMORY.md`). No product redesign; no graphs/embeddings/vectors/
  megathreads/agents/OCR/EPUB/comparative intelligence; still one AI route.
- 2026-07-11 — Implemented **LIFEOS-008 real PDF ingestion**. Added
  `pdfjs-dist` + `scripts/copy-pdf-worker.mjs` (predev/prebuild copies the
  worker to `public/pdf.worker.min.js`; git-ignored). New:
  `lib/ingestion/pdfExtract.ts` (client pdf.js page-aware extraction +
  limits + scanned/failed detection), `lib/textNormalize.ts` (shared
  normalizer so extraction offsets == pipeline chunk offsets),
  `supabase/migrations/0003_pdf_ingestion.sql`. Extended `types/mvp.ts`
  (chunk `pageStart`/`pageEnd`; `PageSpan`, `PdfMeta`, `ExtractionStatus`;
  source `pdfMeta`/`pageMap`/`extractionStatus`), `lib/ingestion/types.ts`
  (IngestionResult PDF fields), `lib/ingestion/pdfAdapter.ts` (real
  extraction), `lib/ingestion/index.ts` + `lib/mvpStore.ts` (`addSource`
  carries PDF fields), `lib/pipeline.ts` (page-annotated chunks via
  `pageMap`; uses shared normalizer), the Reader (PDF meta + extraction
  status, page-labeled read view, quote page refs, re-upload retry),
  `lib/adapters/supabaseAdapter.ts` (map new columns), `eslint.config.mjs`
  (ignore `public/**` vendored worker). Decision: **do not store the PDF
  binary** (client extraction, text-only) → no Storage bucket/policies
  needed, safest posture. Verified with generated fixtures (16/16 PDF +
  9/9 regression + 12/12 long-source, no runtime errors); real-AI/Supabase
  persistence of the new columns remain credential-pending. `lint`=0,
  `build`=0.
- 2026-07-12 — Implemented **LIFEOS-009 intelligent Library retrieval**,
  fully **deterministic** (no embeddings, pgvector, AI route, or background
  jobs). New: `lib/retrieval/records.ts` (`buildRecords` — a transient,
  never-persisted normalized view over the store, with provenance),
  `lib/retrieval/search.ts` (`search`/`relatedTo`/`resurfaceLabel` —
  weighted explainable ranking: exact ×6, concept ×4, token ×3, title ×2,
  provenance, status boost, recency ×0.5; dedup by normalized text +
  per-source diversity cap; human "why matched" reason, never raw scores;
  feedback boosts/suppresses deterministically), `components/
  RetrievalResults.tsx` (shared results list with provenance + feedback
  controls), `supabase/migrations/0004_retrieval.sql` (append-only
  `retrieval_feedback`, own-rows RLS, rerunnable, migrations 0001–0003
  untouched). Extended `types/mvp.ts` (`RecordType`, `RetrievalRecord`,
  `FeedbackVerdict`, `FeedbackEntry`, `StoreState.feedback`),
  `lib/mvpStore.ts` (`feedback` state + `recordFeedback` action),
  `lib/persistence.ts` + `lib/adapters/localAdapter.ts` +
  `lib/adapters/supabaseAdapter.ts` (carry/round-trip feedback). Wired into
  the Library (grouped deep search replacing title-only filter at ≥2 chars),
  Home (async capture resurfacing that never blocks the save; ≤1 primary +
  up to 2 more), Constitution (collapsed per-belief related evidence,
  excludes the belief, no auto contradiction resolution), and Reader
  (collapsed "find related from your library", excludes current source).
  Feedback tunes ranking **only** — no ML recommender, no auto belief
  changes, no cross-user data. Verified 11/11 retrieval + 9/9 regression +
  12/12 long-source + 16/16 PDF checks, zero runtime errors; `lint`=0,
  `build`=0. Docs updated (`ARCHITECTURE.md`, `PERSISTENCE_QA.md`,
  `PROJECT_MEMORY.md`). Still one AI route; no graphs/megathreads/agents.
- 2026-07-12 — Implemented **LIFEOS-010 comparative intelligence**. New:
  `lib/comparison/evidence.ts` (deterministic, capped, provenance-bearing
  evidence packet built via the LIFEOS-009 retrieval layer),
  `lib/comparison/schema.ts` (strict result validation — drops points citing
  invalid evidence ids, flags flattening language), `lib/comparison/run.ts`
  (orchestrator: packet → one `compare` call → validate → optional
  `compare_verify` for ≥4 sources), `lib/mockCompare.ts` (deterministic
  offline comparison), `components/ComparisonResult.tsx` (result view + human
  judgment controls), `app/compare/page.tsx` + `app/compare/[id]/page.tsx`,
  `supabase/migrations/0005_comparative_intelligence.sql`. Extended
  `types/mvp.ts` (`ComparisonInputRef`, `EvidenceItem`/`EvidenceGroup`,
  `ComparisonResultData` + sub-types, `Comparison`, `StoreState.comparisons`),
  `app/api/ai/route.ts` (`compare` + `compare_verify` tasks, larger
  max_tokens, evidence input parsing), `lib/aiClient.ts` (`runComparison` /
  `verifyComparison`), `lib/mvpStore.ts` (`comparisons` state +
  `saveComparison` / `judgeComparisonInsight`), `lib/persistence.ts`,
  `lib/adapters/localAdapter.ts`, `lib/adapters/supabaseAdapter.ts` (load/
  save/delete + row mappers). Entry points added to `components/Nav.tsx`,
  `app/library/page.tsx`, `app/library/[id]/page.tsx`,
  `app/constitution/page.tsx`. Insights flow into the existing Belief Inbox;
  the Constitution is never changed automatically. Verified 15/15 comparison
  + 9/9 regression + 12/12 long-source + 16/16 PDF + 11/11 retrieval checks,
  zero runtime errors; `lint`=0, `build`=0. Supabase persistence of
  `comparisons` (sync/RLS/cross-device) is code-complete but credential-
  pending. No graph UI, megathreads, background agents, or new AI routes
  beyond the single `/api/ai`.
- 2026-07-12 — Implemented **LIFEOS-011 dialectical intelligence**. New:
  `lib/dialectic/evidence.ts` (inquiry evidence packet — reuses comparison
  evidence + belief revisions + comparison findings + terminology, continuing
  the `E1…En` sequence), `lib/dialectic/schema.ts` (strict dialectic
  validation — drops ungrounded substantive assertions, flags false-certainty/
  flattening, clamps argType/fallacy tags), `lib/dialectic/run.ts`
  (orchestrator: packet → one `dialectic` call → validate → optional
  `dialectic_verify` for ≥4 sources; plus `evolveInquiryFlow` that appends to
  history), `lib/mockDialectic.ts` (honest deterministic dialectic, no fake
  balance), `components/DialecticResult.tsx` (result view + per-insight human
  judgment), `app/inquiry/page.tsx` + `app/inquiry/[id]/page.tsx` (workspace,
  detail with provisional conclusion / status / evolve / append-only history),
  `supabase/migrations/0006_dialectical_intelligence.sql`. Extended
  `types/mvp.ts` (`InquiryInputRef`, `ArgumentType`, `FallacyType`,
  `DialecticPoint`, `DialecticResultData` + sub-types, `Inquiry`,
  `InquiryRevision`, `StoreState.inquiries`; widened `EvidenceKind` +
  `EvidenceGroup.ref`), `app/api/ai/route.ts` (`dialectic` +
  `dialectic_verify` tasks, 4096 max_tokens for dialectic), `lib/aiClient.ts`
  (`runDialectic` / `verifyDialectic`), `lib/mvpStore.ts` (`inquiries` state +
  `saveInquiry` / `updateInquiry` / `judgeInquiryInsight` /
  `setInquiryConclusion` / `setInquiryStatus`), `lib/persistence.ts`,
  `lib/adapters/localAdapter.ts`, `lib/adapters/supabaseAdapter.ts` (load/
  save/delete + row mappers). Entry points added to `components/Nav.tsx`,
  `app/compare/[id]/page.tsx`, `app/constitution/page.tsx`,
  `app/library/[id]/page.tsx`. Insights flow into the existing Belief Inbox;
  the Constitution is never changed automatically; reasoning history is
  append-only. Verified 22/22 dialectic + 15/15 comparison + 9/9 regression +
  12/12 long-source + 16/16 PDF + 11/11 retrieval checks, zero runtime errors;
  `lint`=0, `build`=0. Supabase persistence of `inquiries` (sync/RLS/cross-
  device) is code-complete but credential-pending. No graph UI, autonomous
  agents, auto Constitution changes, or new AI routes beyond the single
  `/api/ai`.
- 2026-07-12 — Implemented **LIFEOS-012 megathreads & longitudinal knowledge**.
  New: `lib/megathread/membership.ts` (deterministic, explainable seed +
  candidate members), `lib/megathread/timeline.ts` (chronological read-model,
  never stored), `lib/megathread/evidence.ts` (capped packet reusing inquiry
  evidence + inquiry findings), `lib/megathread/synthesis.ts` (strict
  validation — drops ungrounded points, flags flattening), `lib/megathread/
  run.ts` (orchestrator: one `thread_synthesis` call + deterministic belief-
  evolution/recent-changes injection), `lib/mockThreadSynthesis.ts`,
  `components/ThreadTimeline.tsx`, `components/ThreadSynthesis.tsx`,
  `app/threads/page.tsx` + `app/threads/[id]/page.tsx`,
  `supabase/migrations/0007_megathreads.sql`. Extended `types/mvp.ts`
  (`Megathread`, `ThreadMemberRef`, `TimelineItem`, `ThreadSynthesisData`,
  `MegathreadStatus`/`SeedType`, `StoreState.megathreads`),
  `app/api/ai/route.ts` (`thread_synthesis` task, 3072 max_tokens),
  `lib/aiClient.ts` (`synthesizeThread`), `lib/mvpStore.ts` (megathreads state
  + create/update/member-curation/synthesis/questions/judgment actions),
  `lib/persistence.ts`, `lib/adapters/localAdapter.ts`,
  `lib/adapters/supabaseAdapter.ts` (load/save/delete + row mappers). Entry
  points added to `components/Nav.tsx`, `app/constitution/page.tsx`,
  `app/library/[id]/page.tsx`, `app/compare/[id]/page.tsx`,
  `app/inquiry/[id]/page.tsx`. Threads store only references (no text copies);
  timeline is derived; synthesis insights flow into the Belief Inbox; the
  Constitution is never changed automatically. Verified 21/21 megathread +
  22/22 dialectic + 15/15 comparison + 9/9 regression + 12/12 long-source +
  16/16 PDF + 11/11 retrieval checks, zero runtime errors; `lint`=0,
  `build`=0. Supabase persistence of `megathreads` (sync/RLS/cross-device) is
  code-complete but credential-pending. No graph UI, autonomous agents, auto
  Constitution changes, or new AI routes beyond the single `/api/ai`.
- 2026-07-12 — Implemented **LIFEOS-013 formation engine (daily & weekly
  review)**. New: `lib/formation/daily.ts` (deterministic ≤3-item selection,
  feedback-filtered), `lib/formation/weekly.ts` (deterministic counts/deltas +
  weekly-synthesis orchestrator), `lib/formation/alignment.ts` (cautious
  alignment reflection), `lib/formation/practice.ts` (practice suggestion +
  safety guardrails), `lib/formation/schema.ts` (weekly/alignment validation —
  drop uncited claims, flag accusatory language), `lib/mockFormation.ts`,
  `components/PracticeList.tsx`, `app/review/page.tsx` + `app/review/weekly/
  page.tsx`, `supabase/migrations/0008_formation_engine.sql`. Extended
  `types/mvp.ts` (`Reflection`, `PracticeCandidate`, `ReviewSession`,
  `WeeklySynthesisData`, `AlignmentData`, `CitedClaim` + enums,
  `StoreState.{reflections,practices,reviews}`), `app/api/ai/route.ts`
  (`practice_suggest` / `weekly_synthesis` / `alignment_reflection` tasks; bumped
  evidence-id length 12→64 so real record-id citations validate),
  `lib/aiClient.ts` (`suggestPractices` / `weeklySynthesis` /
  `alignmentReflection`), `lib/mvpStore.ts` (reflection/practice/review state +
  actions + `getStoreSnapshot`), `lib/persistence.ts`,
  `lib/adapters/localAdapter.ts`, `lib/adapters/supabaseAdapter.ts` (load/save/
  delete + row mappers). Entry point added to `components/Nav.tsx` and the Home
  page (one quiet link). Reflections never change beliefs; a revise routes
  through the existing revision flow; practices require explicit acceptance;
  the Constitution never changes automatically; Home has no gamification.
  Verified 23/23 formation + 21/21 megathread + 22/22 dialectic + 15/15
  comparison + 9/9 regression + 12/12 long-source + 16/16 PDF + 11/11 retrieval
  checks, zero runtime errors; `lint`=0, `build`=0. Supabase persistence of the
  new tables (sync/RLS/cross-device) is code-complete but credential-pending.
  No embeddings, graph UI, autonomous agents, notifications/streaks/points, or
  new AI routes beyond the single `/api/ai`.
- 2026-07-12 — Implemented **LIFEOS-014 reasoning engine**. New:
  `lib/reasoning/graph.ts` (scope resolution + internal evidence graph + capped
  packet with real record-id evidence), `lib/reasoning/passes.ts` (deterministic
  support/contradiction/influence/assumption/belief-impact/change-over-time/
  unresolved passes — no truth scores, cautious tension classification, no
  mutation), `lib/reasoning/schema.ts` (AI-layer validation — drop uncited
  findings, flag overconfidence), `lib/reasoning/run.ts` (orchestrator: scope →
  graph → deterministic pass → packet → one `reasoning_synthesis` call →
  validate → optional `reasoning_verify` for ≥30 nodes; plus `rerunReasoning`
  appending history), `lib/mockReasoning.ts`, `components/ReasoningResult.tsx`,
  `app/reason/page.tsx` + `app/reason/[id]/page.tsx`,
  `supabase/migrations/0009_reasoning_engine.sql`. Extended `types/mvp.ts`
  (`ReasoningQuery`, `ReasoningMode`, `ReasoningScope`, `ReasoningNode`/`Edge`,
  `ReasoningResultData`, `SupportAudit`, `ReasoningTension`, `InfluenceChain`,
  `StoreState.reasonings`), `app/api/ai/route.ts` (`reasoning_synthesis` /
  `reasoning_verify` tasks), `lib/aiClient.ts` (`reasoningSynthesis` /
  `verifyReasoning`), `lib/mvpStore.ts` (reasoning state + save/update/judge/
  conclusion/status/attach-to-thread actions), `lib/persistence.ts`,
  `lib/adapters/localAdapter.ts`, `lib/adapters/supabaseAdapter.ts` (load/save/
  delete + row mappers), `components/Nav.tsx` (+ flex-wrap for the fuller nav).
  Entry points added to `app/constitution/page.tsx` (belief + header),
  `app/library/[id]/page.tsx`, `app/threads/[id]/page.tsx`. Findings cite real
  record ids; unsupported are dropped/flagged; a finding can enter the Belief
  Inbox; a result can attach to a Megathread; a prior inquiry can be reopened;
  reasoning history is append-only; the Constitution never changes
  automatically. Verified 19/19 reasoning + 23/23 formation + 21/21 megathread +
  22/22 dialectic + 15/15 comparison + 9/9 regression + 12/12 long-source +
  16/16 PDF + 11/11 retrieval checks, zero runtime errors; `lint`=0, `build`=0.
  Supabase persistence of `reasonings` (sync/RLS/cross-device) is code-complete
  but credential-pending. No autonomous agents, graph UI, auto Constitution
  changes, or new AI routes beyond the single `/api/ai`.
- 2026-07-13 — Implemented **LIFEOS-015 semantic retrieval & evidence
  freshness** (base: merged LIFEOS-014 on `main`; branch restarted from
  `origin/main`). New: `lib/embeddings/{types,local,records,index}.ts`
  (provider seam + local lexical embedder + embeddable-record extraction +
  batched idempotent indexing), `lib/hash.ts`, `app/api/embed/route.ts`
  (provider-independent embedding route, local fallback, no text logging),
  `lib/retrieval/semantic.ts` (query vector + cosine + index gate),
  `lib/freshness/fingerprint.ts` (deterministic freshness),
  `components/{FreshnessBadge,SemanticIndexPanel}.tsx`,
  `supabase/migrations/0010_semantic_retrieval.sql` (pgvector `embeddings`
  table + own-row RLS + `match_embeddings` RPC). Extended `types/mvp.ts`
  (`EmbeddingRecord`, `EmbeddableType`, `SavedFingerprint`, `FreshnessStatus`,
  `StoreState.embeddings`, `fingerprint?` + Comparison `history?`),
  `lib/retrieval/search.ts` (additive semantic term below exact/concept +
  "Semantically related" label), `lib/reasoning/passes.ts` (semantic candidate
  widening for contradiction pairing, gated by deterministic polarity),
  `lib/comparison/run.ts` (+`rerunComparison`), `lib/dialectic/run.ts`,
  `lib/reasoning/run.ts` (fingerprints), `lib/mvpStore.ts` (embeddings state +
  `addEmbeddings`/`updateComparison` + fingerprints on thread/weekly synthesis),
  `lib/persistence.ts`, `lib/adapters/{localAdapter,supabaseAdapter}.ts`
  (embeddings load/save/delete + pgvector mappers). Wired semantic (gated on
  `state.embeddings.length > 0`) into Library search, Home/Constitution/Reader
  related, and Megathread/comparison evidence selection; added freshness badges
  + rerun to compare/inquiry/thread/reason/weekly detail pages; Library gained
  a Semantic index panel. Deterministic retrieval unchanged when no index
  exists; exact/concept always outrank weak semantic; semantic alone never
  labels a contradiction; rerun preserves history + conclusions. Verified 19/19
  semantic/freshness + all prior suites (19/19 reasoning, 23/23 formation,
  21/21 megathread, 22/22 dialectic, 15/15 comparison, 9/9 regression, 12/12
  long-source, 16/16 PDF, 11/11 retrieval), zero runtime errors; `lint`=0,
  `build`=0. Supabase `embeddings` sync/RLS + a real embedding provider are
  code-complete but credential-pending. No graph UI, autonomous agents, auto
  Constitution changes, or new AI routes beyond `/api/ai` (+ the non-AI
  `/api/embed` + `/api/extract` utility routes).
- 2026-07-16 — Implemented **LIFEOS-016 decision intelligence** (base: merged
  LIFEOS-015 on `main`; branch restarted from `origin/main`). New:
  `lib/decision/{safety,tradeoffs,evidence,schema,run}.ts` (sensitive-topic
  cautions; deterministic weighted tradeoffs from user ratings; capped
  evidence packet over beliefs/reflections/practices/sources/comparisons/
  inquiries/threads/reasonings/earlier decisions; strict validation dropping
  uncited findings + flagging prescriptive/falsely-certain language;
  orchestrator with optional verify for ≥5 options), `lib/mockDecision.ts`,
  `components/DecisionAnalysisView.tsx`, `app/decisions/page.tsx` +
  `app/decisions/[id]/page.tsx`,
  `supabase/migrations/0011_decision_intelligence.sql`. Extended
  `types/mvp.ts` (`Decision`, `DecisionOption`, `DecisionCriterion`,
  `DecisionAnalysisResult` + sub-types, `OutcomeReview`,
  `StoreState.decisions`), `app/api/ai/route.ts` (`decision_synthesis` +
  `decision_verify`, 4096 max_tokens; decision context carried in `draft`),
  `lib/aiClient.ts` (`decisionSynthesis`/`verifyDecision`),
  `lib/freshness/fingerprint.ts` (resolves reasonings/practices/decisions +
  `decision-config:` deps; `decisionDeps`; new change nouns incl. "criterion
  or option changed"), `lib/mvpStore.ts` (decisions state + create/option/
  criterion/rating/analysis/choice/outcome-review/judgment/attach actions —
  `setFinalChoice` is the ONLY path to a final choice),
  `lib/persistence.ts`, `lib/adapters/{localAdapter,supabaseAdapter}.ts`
  (load/save/delete + row mappers). Entry points: `components/Nav.tsx`
  ("Decide"), `app/constitution/page.tsx`, `app/threads/[id]/page.tsx`,
  `app/reason/[id]/page.tsx`, `app/review/page.tsx` (saved reflection → "use
  as decision evidence"). Verified 34/34 decision + all prior suites, zero
  runtime errors; `lint`=0, `build`=0. Supabase `decisions` persistence is
  code-complete but credential-pending. README unchanged (no setup required;
  the workspace is self-describing). No agents, graph UI, notifications,
  gamification, auto Constitution changes, or new AI routes beyond `/api/ai`.
- 2026-07-16 — Implemented **LIFEOS-017 reflective practice & daily formation**
  (base: merged LIFEOS-016 on `main`; branch restarted from `origin/main`).
  New: `lib/formation/{prompts,sessionEvidence,sessionSchema,sessionRun,
  timeline,cadence}.ts` (deterministic non-shallow prompt engine from the
  user's own knowledge; capped evidence packet; validation dropping uncited
  belief-revision suggestions + softening moralizing/false-certainty language;
  deterministic-first synthesis orchestrator; derived read-only chronological
  timeline; five-horizon invitational cadence review), `lib/mockFormationSession.ts`,
  `components/FormationSynthesisView.tsx` + `components/FormationTimeline.tsx`,
  `app/formation/page.tsx` (type picker + create + cadence tabs + recent
  sessions), `app/formation/[id]/page.tsx` (workspace: prompts, immutable
  reflection, structured capture, run/rerun synthesis + FreshnessBadge,
  judgeable synthesis, belief-candidate → Inbox, attach-to-thread),
  `app/formation/timeline/page.tsx`, `supabase/migrations/0012_reflective_practice.sql`.
  Extended `types/mvp.ts` (`FormationSession`, `FormationSynthesisData`,
  `FormationFinding`, `FormationTimelineItem` + enums, `StoreState.formationSessions`),
  `app/api/ai/route.ts` (`formation_synthesis`, 3072 max_tokens; context in
  `draft`, reflection in `text`), `lib/aiClient.ts` (`formationSynthesis`),
  `lib/freshness/fingerprint.ts` (resolves formation sessions +
  `formation-config:` deps; `formationDeps`; "your reflection changed" noun),
  `lib/mvpStore.ts` (formationSessions state + create/reflection(immutable)/
  fields/status/link/synthesis/judge/attach actions), `lib/persistence.ts`,
  `lib/adapters/{localAdapter,supabaseAdapter}.ts` (load/save/delete + row
  mappers). Entry points: `components/Nav.tsx` ("Reflect"),
  `app/constitution/page.tsx`, `app/threads/[id]/page.tsx`,
  `app/decisions/[id]/page.tsx`, `app/inquiry/[id]/page.tsx`,
  `app/library/[id]/page.tsx`, `app/review/page.tsx`. Verified 26/26 formation
  + all prior suites (decision 34, semantic 19, review, threads, inquiry,
  compare, retrieval, reason, qa3, pdf, long-source), zero runtime errors;
  `lint`=0, `build`=0. Supabase `formation_sessions` persistence is
  code-complete but credential-pending. README unchanged. No agents, graph UI,
  notifications, gamification, auto Constitution changes, or new AI routes
  beyond `/api/ai`.
- 2026-07-17 — Implemented **LIFEOS-018 world model** (base: merged LIFEOS-017
  on `main`; branch restarted from `origin/main`). New:
  `lib/world/{relationships,extract,tensions,schema,run,timeline}.ts` (12-type
  relationship metadata + structural mapping; deterministic concept-candidate
  extraction + evidence packet; deterministic tension detection; proposal
  validation; proposal orchestrator; derived read-only evolution timeline),
  `lib/mockWorld.ts`, `components/{ConceptRelationships,TensionList,WorldTimeline}.tsx`,
  `app/world/page.tsx` (Concepts/Frameworks/Principles/Tensions/Review/Timeline
  tabs) + `app/world/concept/[id]/page.tsx`,
  `supabase/migrations/0013_world_model.sql` (4 tables, own-rows RLS). Extended
  `types/mvp.ts` (`Concept`, `ConceptRelationship` + 12 types, `Principle`,
  `Framework` + kinds, `WorldProposal`, `WorldTension`, `WorldTimelineItem`,
  `StoreState.{concepts,conceptRelationships,principles,frameworks}`),
  `app/api/ai/route.ts` (`concept_extract`, 3072 max_tokens),
  `lib/aiClient.ts` (`proposeWorldModel`),
  `lib/freshness/fingerprint.ts` (resolves concepts/principles/frameworks +
  `concept-config:` dep; `conceptDeps`; new change nouns),
  `lib/mvpStore.ts` (4 arrays + concept/relationship(propose→approve)/principle/
  framework actions — approval is the ONLY way an edge enters the graph),
  `lib/persistence.ts`, `lib/adapters/{localAdapter,supabaseAdapter}.ts`
  (load/save/delete + row mappers). Entry points: `components/Nav.tsx`
  ("World"), `app/constitution/page.tsx` ("Model as a concept"),
  `app/threads/[id]/page.tsx`. Verified 21/21 world + all prior suites
  (formation 26, decision 34, semantic 19, review, threads, inquiry, compare,
  retrieval, reason, qa3, pdf, long-source), zero runtime errors; `lint`=0,
  `build`=0. Supabase world-model persistence is code-complete but
  credential-pending. README unchanged. No agents, graph visualization,
  embeddings, notifications, auto Constitution changes, or new AI routes beyond
  `/api/ai`.
- 2026-07-17 — Implemented **LIFEOS-019 knowledge authoring** (base: merged
  LIFEOS-018 on `main`; branch restarted from `origin/main`). New:
  `lib/authoring/{assembly,outline,draft,schema,citations,crossref}.ts`
  (deterministic evidence assembly; per-kind outline candidates + AI candidate;
  section drafting with paragraph-level citation validation; unsupported
  detection + coverage; deterministic cross-reference engine), `lib/authoring/
  export/{model,markdown,html,zip,docx,pdf,index}.ts` (dependency-free exporters
  — a pure-TS CRC32 store-only zip powering a minimal OOXML .docx, and a minimal
  Helvetica PDF writer with wrapping+pagination; all render one ExportDoc so
  citations are preserved identically), `lib/mockAuthoring.ts`,
  `components/{AuthoringSection,ExportBar}.tsx`, `app/author/page.tsx` +
  `app/author/[id]/page.tsx`, `supabase/migrations/0014_authoring_engine.sql`.
  Extended `types/mvp.ts` (`KnowledgeProject`, `DraftSection`, `DraftParagraph`,
  `SectionVersion`, `OutlineOption`, `ProjectAssembly`, `ProjectEvidence`,
  `CrossRef` + enums, `StoreState.knowledgeProjects`), `app/api/ai/route.ts`
  (`outline_generate` + `section_draft`), `lib/aiClient.ts`
  (`generateOutlines`/`draftSection`), `lib/freshness/fingerprint.ts`
  (`projectDeps`), `lib/mvpStore.ts` (knowledgeProjects + create/assemble/
  outline-choose/section-draft(history-preserving)/transform/paragraph-edit/
  export actions), `lib/persistence.ts`, `lib/adapters/{localAdapter,
  supabaseAdapter}.ts` (load/save/delete + row mappers). Entry point:
  `app/threads/[id]/page.tsx` ("Write from this thread"); `components/Nav.tsx`
  ("Author"). Verified 23/23 authoring (incl. export byte verification: DOCX is
  a valid zip unzipping to 4 OOXML parts, PDF has startxref/Pages/Helvetica) +
  all prior suites (world 21, formation 26, decision 34, semantic 19, review,
  threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source), zero
  runtime errors; `lint`=0, `build`=0. Supabase `knowledge_projects`
  persistence is code-complete but credential-pending. README unchanged. No
  agents, autonomous writing, chatbot, notifications, auto Constitution changes,
  or new AI routes beyond `/api/ai`.
- 2026-07-17 — Implemented **LIFEOS-020 research workspace** (base: merged
  LIFEOS-019 on `main`; branch restarted from `origin/main`). Heavily reuse-
  driven and AI-free (no `/api/ai` change). New: `lib/research/{gaps,timeline,
  export}.ts` (deterministic gap detection; derived read-only timeline; research
  → ExportDoc reusing the LIFEOS-019 export writers), `components/{HypothesisList,
  ArgumentMap,GapList,ResearchTimeline,ResearchExportBar,EvidencePicker}.tsx`
  (EvidencePicker extracted as a SHARED component now used by authoring too),
  `app/research/page.tsx` + `app/research/[id]/page.tsx` (Overview/Questions/
  Evidence/Hypotheses/Arguments/Timeline/Gaps/Export dashboard),
  `supabase/migrations/0015_research_workspace.sql`. Extended `types/mvp.ts`
  (`ResearchProject`, `ResearchQuestionSet`/`Item`/`Definition`, `Hypothesis`,
  `ArgumentNode`/`Edge`, `ResearchGap`, `ResearchTimelineItem` + enums,
  `StoreState.researchProjects`), `lib/freshness/fingerprint.ts`
  (`researchDeps`), `lib/mvpStore.ts` (researchProjects + create/question-set/
  evidence(reuses ProjectAssembly)/hypothesis/argument/author-handoff actions —
  `seedAuthorFromResearch` reuses `createKnowledgeProject`), `lib/persistence.ts`,
  `lib/adapters/{localAdapter,supabaseAdapter}.ts` (load/save/delete + row
  mappers). Refactored `app/author/[id]/page.tsx` onto the shared EvidencePicker.
  Entry points: `components/Nav.tsx` ("Research"), `app/threads/[id]/page.tsx`
  ("Investigate this thread"), `app/constitution/page.tsx` ("Investigate this").
  Verified 21/21 research (incl. export bytes + author handoff) + authoring
  still 23/23 after the refactor + all prior suites (world 21, formation 26,
  decision 34, semantic 19, review, threads, inquiry, compare, retrieval, reason,
  qa3, pdf, long-source), zero runtime errors; `lint`=0, `build`=0. Supabase
  `research_projects` persistence is code-complete but credential-pending.
  README unchanged. No agents, autonomous research, web browsing, chatbot,
  notifications, auto Constitution changes, or new AI routes beyond `/api/ai`.
- 2026-07-17 — Implemented **LIFEOS-021 unified graph and persistence** (base:
  merged LIFEOS-020 on `main`; branch restarted from `origin/main`). An
  architecture sprint — deterministic, no AI, no new endpoints, non-breaking.
  New: `lib/graph/{references,index}.ts` (unified reverse-reference index +
  knowledge-graph/relationship API with integrity checks),
  `lib/perf/profile.ts` (deterministic profiling), `lib/stores/{index,knowledge,
  research,author,world,reasoning,decision,graph}.ts` (domain facade modules
  re-exporting the store API), `app/diagnostics/page.tsx` (dev-only diagnostics),
  `supabase/migrations/0016_graph_and_incremental_sync.sql` (additive updated_at
  indexes + own-rows `sync_meta`). Modified (backward-compatible): `lib/adapters/
  types.ts` (`saveState(state, dirty?)`), `lib/persistence.ts` (dirty-domain
  diffing by immutable-array reference equality; `getSyncDiagnostics`;
  lastSyncedState baseline), `lib/adapters/{localAdapter,supabaseAdapter}.ts`
  (dirty-gated per-table upserts; local ignores dirty). No store mutation code
  changed. Verified 15/15 graph/diagnostics (dev) + EVERY prior regression suite
  re-run green (research 21, authoring 23, world 21, formation 26, decision 34,
  semantic 19, review, threads, inquiry, compare, retrieval, reason, qa3, pdf,
  long-source), zero runtime errors; `lint`=0, `build`=0. Incremental remote
  push + sync_meta indexes are code-complete but credential-pending. README
  unchanged. No agents, AI, endpoints, visualization, embeddings, or breaking
  changes.
- 2026-07-17 — Implemented **LIFEOS-022 Socratic dialogue & dialectical engine**
  (base: LIFEOS-021 on the same branch — LIFEOS-021 was never merged/PR'd, so
  this commit stacks on top of it; the branch now carries TWO unmerged commits).
  A structured environment to investigate an idea through disciplined dialogue —
  deterministic-first, evidence-first, human-directed, AI-FREE (no new `/api/ai`
  task; the Socratic engine is deterministic, matching "not a chatbot / not
  roleplay / not autonomous reasoning"). New: `lib/dialogue/{socratic,context,
  timeline}.ts` (deterministic Socratic-move generator with graph-grounded lines;
  graph context reusing `lib/graph`; derived read-only timeline),
  `components/{SocraticPrompts,DialogueThread,DialogueGraphContext,DialogueTimeline}.tsx`,
  `app/dialogue/page.tsx` + `app/dialogue/[id]/page.tsx` (tabbed Dialogue/
  Perspectives/Graph/Outcomes/Timeline), `supabase/migrations/0017_dialogue_engine.sql`
  (own-rows RLS jsonb `dialogue_sessions`; 0001–0016 untouched). Modified:
  `types/mvp.ts` (DialogueSession/DialogueTurn/Perspective/DialogueInquiry/
  DialogueTimelineItem + status/kind/author/flag/perspective-kind unions;
  `dialogueSessions` on StoreState), `lib/mvpStore.ts` (dialogue actions +
  outcome spawners REUSING existing creators + hydrate mapper),
  `lib/freshness/fingerprint.ts` (`dialogueDeps`), `lib/persistence.ts` +
  `lib/adapters/{localAdapter,supabaseAdapter}.ts` (dialogueSessions array +
  row mappers, dirty-gated upsert), `components/Nav.tsx` (Dialogue link),
  `app/constitution/page.tsx` + `app/threads/[id]/page.tsx` (dialogue entry
  points). Verified 19/19 dialogue + EVERY prior regression suite re-run green
  (research 21, authoring 23, world 21, formation 26, decision, semantic, review,
  threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source, graph 15),
  zero runtime errors; `lint`=0, `build`=0. Supabase `dialogue_sessions`
  persistence is code-complete but credential-pending. README unchanged (it
  carries no per-module list). No agents, chatbot, roleplay, autonomous
  reasoning, web browsing, auto Constitution changes, or new AI routes beyond
  `/api/ai`.
- 2026-07-18 — Implemented **LIFEOS-023 dialectical synthesis & tension
  resolution** (base: LIFEOS-022 on `main`; branch restarted from `origin/main`).
  Deterministic, evidence-first, AI-FREE. New: `lib/dialectic/{confidence,
  tensions,synthesis,memory}.ts` (separated four-axis confidence; explicit-signal
  tension detection reusing the graph + dialogue context; deterministic synthesis
  scaffolds incl. a deferral that preserves uncertainty; derived conversation
  memory), `components/{ConfidenceMeter,TensionCard,SynthesisPanel,
  DialecticWorkspace}.tsx`, a "Dialectic" tab on `app/dialogue/[id]/page.tsx`,
  `supabase/migrations/0018_dialectical_synthesis.sql` (own-rows-RLS `tensions` +
  `syntheses`; indexes; idempotent; 0001–0017 untouched). Modified: `types/mvp.ts`
  (Tension/Synthesis/DialecticConfidence/DialecticEvidenceLink/SynthesisRevision
  + `DialecticTensionKind`/`TensionStatus`/`SynthesisStatus`; `tensions` +
  `syntheses` on StoreState), `lib/mvpStore.ts` (detect/author/status actions +
  synthesis accept/reject/revise/continue + integration spawners REUSING existing
  creators + hydrate mapper), `lib/freshness/fingerprint.ts` (`tensionDeps`/
  `synthesisDeps`), `lib/persistence.ts` + `lib/adapters/{localAdapter,
  supabaseAdapter}.ts` (two arrays + row mappers, dirty-gated upsert). Verified
  22/22 synthesis + EVERY prior suite re-run green (dialogue 19, research 21,
  authoring 23, world 21, formation 26, decision, semantic, review, threads,
  inquiry, compare, retrieval, reason, qa3, pdf, long-source, graph 15); migration
  applied + idempotent on a real Postgres 16 schema built from 0001–0017;
  `lint`=0, `build`=0. Supabase `tensions`/`syntheses` persistence is
  code-complete but credential-pending. README unchanged. No agents, debate/
  persuasion engine, autonomous reasoning, auto record mutation, or new AI routes
  beyond `/api/ai`. Reasoning-record integration deferred (needs the AI route).
- 2026-07-18 — Implemented **LIFEOS-024 cognitive orchestration & active
  intelligence** (base: LIFEOS-023 on `main`; branch restarted from `origin/main`).
  Deterministic, read-only, AI-FREE. New: `lib/orchestrator/index.ts` (lightweight
  orchestrator: run scanners, dedupe by signature, merge preserving user
  decisions), `lib/orchestrator/types.ts` (scanner contract + signature helper),
  `lib/orchestrator/scanners/{belief,research,graph,dialogue,review,formation,
  decision,world}.ts` (eight pure per-subsystem scanners — no scanner imports
  another), `components/RecommendationCard.tsx`, `app/orchestrator/page.tsx`
  (the LifeOS Inbox: filter by status/priority/subsystem, accept/dismiss/snooze/
  complete, inspect rationale, jump to originating object),
  `supabase/migrations/0019_cognitive_orchestrator.sql` (own-rows-RLS
  `recommendations`; indexes; idempotent; 0001–0018 untouched). Modified:
  `types/mvp.ts` (Recommendation + RecommendationType/Priority/Target +
  OrchestratorSubsystem; `recommendations` on StoreState), `lib/mvpStore.ts`
  (refreshRecommendations + accept/dismiss/snooze/complete/reopen + hydrate
  mapper), `lib/persistence.ts` + `lib/adapters/{localAdapter,supabaseAdapter}.ts`
  (recommendations array + row mappers, dirty-gated upsert), `components/Nav.tsx`
  (Orchestrator entry). The orchestrator is the SOLE cross-subsystem coordination
  point (no subsystem depends on another; no circular deps). Verified 22/22
  orchestration + EVERY prior suite re-run green (synthesis 22, dialogue 19,
  research 21, authoring 23, world 21, formation 26, decision, semantic, review,
  threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source, graph 15);
  migration applied + idempotent on a real Postgres 16 schema built from
  0001–0018; `lint`=0, `build`=0. Supabase `recommendations` persistence is
  code-complete but credential-pending. README unchanged. No agents, autonomous
  actions, auto record mutation, content generation, or new AI routes beyond
  `/api/ai` — the orchestrator only surfaces deterministic opportunities.
- 2026-07-18 — Implemented **LIFEOS-025 Generation 1 hardening, coherence &
  daily use** (base: LIFEOS-024 on `main`; branch restarted from `origin/main`).
  The Gen-1 capstone: no new reasoning subsystem. New: `app/today/page.tsx`
  (Daily Home — pure projection, duplicates nothing), `app/welcome/page.tsx`
  (skippable/restartable 4-step onboarding; real first capture, never synthetic
  data), `app/health/page.tsx` (System Health + Generation 1 readiness
  scorecard; observational, no secrets), `app/error.tsx` (recoverable error
  boundary), `lib/integrity/checks.ts` (10 deterministic read-only checks +
  one safe derived-data repair), `lib/prefs.ts` (per-user prefs, local-first +
  `user_prefs` mirror), `supabase/migrations/0020_generation_one_hardening.sql`
  (own-rows `user_prefs` only). Modified: `lib/persistence.ts` (retry w/
  backoff, offline detection + reconnect flush, in-flight guard, adoption gate
  vs hydration race, corrupt-blob backup, surfaced local-save failures,
  save-error ring buffer), `lib/adapters/types.ts` (SyncState + offline/
  retrying + localError/retryAttempt), `components/SyncStatus.tsx` (real
  states: saved/saving/offline/retrying/error/local-only),
  `components/Nav.tsx` (grouped Gen-1 IA; brand → Daily Home; Health entry),
  `lib/mvpStore.ts` (`repairStaleRecommendations`). Verified 41/41 gen1 +
  EVERY prior suite re-run green (orchestration 22, synthesis 22, dialogue 19,
  research 21, authoring 23, world 21, formation 26, decision, semantic,
  review, threads, inquiry, compare, retrieval, reason, qa3, pdf, long-source,
  graph 15, auth, sync); 0020 applied + idempotent on Postgres 16 from
  0001–0019; mobile viewports clean at 390px; `lint`=0, `build`=0. README
  unchanged. No agents, no new AI routes, no speculative ontology, no
  auto-mutation — Daily Home and System Health are projections/observations.
- 2026-07-18 — **Generation 1 RC validation plan** (post-LIFEOS-025 merge; no
  feature, no migration, no architecture change). Verified the FULL migration
  chain 0001→0020 applies in order on a fresh Postgres 16 with zero errors
  (0010/pgvector runs on Supabase where the extension exists), yields 29
  tables with RLS enabled on all 29, and the whole chain re-runs idempotently.
  New: `RELEASE_VALIDATION.md` (production schema verification SQL,
  credentialed Supabase acceptance checklist, two-user RLS test plan,
  seven-day /today-centered dogfooding plan, v1.0.0-rc1 + v1.0.0 release
  criteria, rollback procedure) and `.github/ISSUE_TEMPLATE/finding.yml`
  (severity / data-loss risk / module / repro / expected / actual / evidence).
  README links the new doc. No app code touched.
- 2026-07-24 — Implemented **LIFEOS-026 Living Memory & Insight Engine** (base:
  Generation 1 / v1.0.0-rc1 on `main`; branch restarted from `origin/main`).
  Makes LifeOS feel like a living memory: deterministic, read-only, self-
  explaining resurfacing of the user's own history — no new LLM orchestration,
  no autonomous agent, no background jobs, no hidden reasoning, no knowledge
  mutation, no duplicate storage, everything derived from existing objects.
  New engines under `lib/memory/`: `explanation.ts` (Feature 7 — shared
  `MemoryExplanation`: triggers + evidence-refs + qualitative confidence +
  generatedAt + "Suggested because:" summary; `isCompleteExplanation` gate),
  `living.ts` (Feature 1 — 10 rules, multi-reason merge-map keyed by record id,
  most-reasons-first), `timeline.ts` (Feature 2 — belief formation/revisions,
  captures, accepted syntheses, research/formation milestones, decision
  outcomes, dialogue completions, newest-first), `themes.ts` (Feature 3 —
  concept themes via explicit refs + name/alias mention, monthly frequency
  buckets; precompiled per-theme matcher), `recommendation.ts` (Feature 4 —
  `explainRecommendation` → shared explanation), `continue.ts` (Feature 5 —
  open threads to resume), `prompts.ts` (Feature 6 — changed_view /
  never_challenged / multi_source / hidden_link, each evidence-bearing), and
  `selftest.ts` (54 fixture-driven assertions incl. projection purity + perf
  budget). New UI: `app/memory/page.tsx`, `app/timeline/page.tsx`,
  `app/themes/page.tsx`, `app/themes/[id]/page.tsx`, `app/dev/memory-tests/
  page.tsx`, and `components/ExplanationDetail.tsx` (one disclosure for every
  explanation). Modified: `app/today/page.tsx` (Continue thinking / From your
  memory / Reflection prompts sections), `components/RecommendationCard.tsx`
  (structured explanation replaces the raw rationale toggle), `components/
  Nav.tsx` (Memory group: Memory · Timeline · Themes). Optimized two O(n³)/
  regex-per-record hot paths (Living Memory concept-term precompute; Themes
  precompiled matcher) so the 300× perf budget holds (<1.5s). Verified 29/29
  memory E2E + 54/54 self-tests + EVERY prior suite re-run green (gen1 41,
  orchestration 22, synthesis 22, dialogue 19, research 21, world 21,
  formation 26, authoring 23, decision 33, compare 15, inquiry 22, threads 21,
  reason, retrieval 11, semantic 19, sync, graph 15). NO migration — every
  surface is a computed projection; the chain stays 0001–0020. `lint`=0,
  `build`=0. Screenshots captured (memory, timeline, theme detail, today-with-
  memory, orchestrator explanation). No agents, no new AI routes, no auto-
  mutation — the whole subsystem observes and explains, never acts.
- 2026-07-25 — Implemented **LIFEOS-027 Command Center & friction elimination**
  (base: LIFEOS-026 on `main`; branch restarted from `origin/main`). A unified
  command center to make the existing system dramatically faster to use daily —
  NO new cognitive engine, no LLM/embeddings/background jobs. New reusable
  library `lib/command/`: `types.ts`, `records.ts` (one record→label/href/field
  catalog), `ranking.ts` (documented deterministic scoring: exact 1000 > prefix
  800 > contains 600 > alias 400 > body 200; ties by recency→title length→id),
  `search.ts` (normalized index built once per store snapshot, queried per
  keystroke), `recent.ts` (recent history cap-20 + pinning, stored as record
  refs in prefs, reconciled against the store for deletes/renames; pure
  helpers), `shortcuts.ts` (pure `resolveKey` + typing guards + platform
  labels + "g" chords), `registry.ts` (extensible provider registry, dedupe by
  id), `commands.ts` (navigation + Create-Anything reusing canonical flows +
  Continue Work reusing LIFEOS-026 `buildContinueThinking` + recent/pinned
  providers), `events.ts` (window-event bridge), and `selftest.ts` (39
  assertions). New UI `components/command/`: `CommandPalette` (combobox/listbox,
  arrows/Enter/Escape, focus trap, aria-activedescendant, no network to open),
  `CommandResult`, `QuickCapture` (reuses `addCapture`; tiny default flow, draft
  preservation, duplicate-submit guard, success link), `ShortcutHelp`,
  `MobileCommandTrigger`, and `CommandCenter` (single orchestrator in the root
  layout: one-overlay state, global shortcuts, chord, focus restoration,
  route-based recent tracking). Modified: `app/layout.tsx` (mounts
  CommandCenter), `components/Nav.tsx` (regrouped Today·Capture·Think·Research·
  Memory·Decide·System with no destination removed/renamed + a ⌘K search
  button), `app/today/page.tsx` (Pinned section + quick-capture button),
  `lib/prefs.ts` (adds `recent`/`pinned` to Prefs — reuses the local +
  `user_prefs` mirror). Keyboard map: ⌘/Ctrl+K palette, ⌘/Ctrl+⇧+K quick
  capture, `/` search, `?` help, Escape close, `g`-chords. NO migration — recent/
  pinning reuse `user_prefs` (0020); chain stays 0001–0020. Verified 27/27
  command E2E + 39/39 self-tests + FULL regression re-run green (gen1 41,
  memory 29, dialogue 19, synthesis 22, orchestration 22, research 21, world 21,
  formation 26, authoring 23, decision 33, compare 15, inquiry 22, threads 21,
  reason, retrieval 11, semantic 19, sync, graph 15); `lint`=0, `build`=0.
  Screenshots captured (command palette, mobile command bar). Privacy: results
  derive only from the local store + own prefs; nothing sent externally, no
  search terms logged. No agents, no new AI routes, no auto-mutation.
- 2026-07-25 — Implemented **LIFEOS-028 Reading companion foundation** (base:
  LIFEOS-027 on `main`; branch restarted from `origin/main`). The canonical
  document model for all future reading/research/study — deterministic, offline,
  no LLM/embeddings/OCR/PDF/EPUB/AI/background jobs (architecture only). New
  types: `ReadingDocument` → `DocumentSection` → `Passage` (+ `Highlight`,
  `Annotation`, `ReadingProgress`, `Citation`), added to `StoreState`. New
  `lib/library/`: `importer.ts` (plain + markdown parsers; PDF/EPUB/HTML declared
  as interfaces, not implemented), `documents.ts` (assembly + dashboard + author
  projections), `reader.ts` (navigation), `progress.ts` (status/percent/estimate),
  `highlights.ts`, `annotations.ts` (+ safe inline markdown), `citations.ts`
  (build/format/href/reverse-lookup), `selftest.ts` (46 assertions). Store
  actions (`lib/mvpStore.ts`): createDocument, updateDocumentMeta, deleteDocument,
  set notes/section-note, openDocumentAt, markPassageRead, setDocumentStatus,
  add/update/remove highlight + annotation, createBeliefFromText, and
  `convertPassage` (capture/belief/concept/question/research/synthesis via
  existing canonical creators, writing a Citation + linking the record).
  Persistence: documents + citations added to EMPTY_STATE/normalize/hydrate/
  localAdapter — LOCAL ONLY, NO migration (chain stays 0001–0020). Search:
  extended `lib/command/records.ts` (reuses LIFEOS-027) to index documents,
  authors, passages, highlights, reading notes. UI: `app/reading` (Library Home +
  import), `app/document/[id]` (three-pane reader, inline highlights, notes,
  convert menu, J/K/H/N/Esc, mobile pane switch), `app/reading/author/[name]`,
  `app/dev/reading-tests`; Nav gains a Read group (Reading · Library); command
  palette gains New document + Open Reading. Verified 30/30 reading E2E + 46/46
  self-tests + FULL regression re-run green (gen1 41, memory 29, command 27,
  dialogue 19, synthesis 22, orchestration 22, research 21, world 21, formation
  26, authoring 23, decision 33, compare 15, inquiry 22, threads 21, reason,
  retrieval 11, semantic 19, sync, graph 15); `lint`=0, `build`=0. Screenshots
  captured (reader desktop + mobile). No AI, no migration, no auto-mutation —
  the source text is immutable; notes/highlights/citations are separate records.
- 2026-07-25 — **LIFEOS-028 persistence amendment** (same PR #17, unmerged;
  before-merge fix). The reading library was local-blob-only; made it durable,
  cross-device, user-isolated, RLS-protected, consistent with the Supabase
  architecture. NEW migration `0021_reading_library.sql` (additive, idempotent,
  rerunnable; 0001–0020 untouched): six tables — reading_documents (progress
  embedded as jsonb, 1:1; import_complete flag), document_sections,
  document_passages, document_highlights, document_annotations,
  document_citations — each with id/user_id/timestamps, FKs (section→document,
  passage→document+section, highlight/annotation→document+passage,
  citation→document +optional passage/highlight on-delete-set-null; external
  record_kind/record_id NON-FK so citations never cascade-delete knowledge),
  own-row RLS (24 policies) with child-parent EXISTS checks, 24 indexes, and an
  atomic `import_reading_document(payload jsonb)` RPC. NEW `lib/library/rows.ts`
  (pure flatten/rebuild/diff). Adapter: `saveState(state, dirty, base)` — new
  docs import via RPC, existing docs push only changed rows (`diffById`) + delete
  removed, doc deletion cascades; `loadState` rebuilds the nested hierarchy
  resiliently (missing tables → empty). `types.ts`/`localAdapter`/`persistence.ts`
  pass the base snapshot. UI: `SyncStatus` on the reading dashboard + reader
  (4 states); import size guard (`checkImportSize` — warn >400 KB w/ confirm,
  block >1.5 MB); author page shows broken citation targets visibly as
  "(removed)". Migration validated on Postgres 16 (built from 0001–0020, 0010
  pgvector Supabase-only/skipped): applied 3× idempotently; 6 tables, RLS on all
  6, 24 policies, 24 indexes, 16 FKs, RPC present; doc-delete cascades children;
  cross-user isolation + child-attach block enforced by RLS. Reading self-tests
  now 60 (added flatten/rebuild/diff/malformed-row/new-vs-existing). Verified
  30/30 reading E2E + FULL regression green (gen1 41, memory 29, command 27,
  dialogue 19, synthesis 22, orchestration 22, research 21, world 21, formation
  26, authoring 23, decision 33, compare 15, inquiry 22, threads 21, reason,
  retrieval 11, semantic 19, sync, graph 15); `lint`=0, `build`=0. Local-first
  preserved; sync failures never destroy local data. Manual step for production:
  apply `0021_reading_library.sql` in Supabase (SQL editor / CLI).
- 2026-07-26 — Implemented **LIFEOS-029 Unified Workspace & Context Engine**
  (base: LIFEOS-028 on `main`; branch restarted from `origin/main`). Makes the
  app feel unified — every object reveals relationships; any entity is
  inspectable in place. NO new reasoning system, LLM, embeddings, or storage
  (nav memory reuses `user_prefs`; chain stays 0001–0021 — no 0022). New
  `lib/entities/`: `entity.ts` (unified describe/ref for every kind, reusing
  `resolveRecord` + graph), `relationships.ts` (grouped navigable relationships
  from graph edges + domain links + citations, memoized per graph via WeakMap),
  `backlinks.ts` (who-links-to-me grouped by kind), `activity.ts`/`timeline.ts`
  (chronological history), `preview.ts` (hover-card data + one-hop neighbors),
  `inspector.ts` (reactive store + navigation memory in prefs), `selftest.ts`
  (30 assertions). New `components/entity/`: `Inspector` (ONE impl — desktop
  right drawer + mobile bottom sheet; Overview/Relationships/Backlinks/Timeline/
  Graph tabs; tablist ARIA, arrow-key nav, Escape, focus restoration, scroll/tab/
  section memory), `ContextPanel`, `RelationshipExplorer`, `BacklinksPanel`,
  `EntityTimeline`, `GraphPreview` (radial mini graph), `HoverCard`, `EntityLink`
  (click→inspect, hover→card). Mounted `<Inspector/>` in root layout; command
  palette record rows gain an Inspect (ⓘ) action; reader linked-knowledge panel
  uses EntityLink; `prefs.ts` gains an `inspector` field. Verified 18/18 entity
  E2E + 30/30 self-tests + FULL regression green (reading 30, gen1 41, memory 29,
  command 27, dialogue 19, synthesis 22, orchestration 22, research 21, world 21,
  formation 26, authoring 23, decision 33, compare 15, inquiry 22, threads 21,
  reason, retrieval 11, semantic 19, sync, graph 15); `lint`=0, `build`=0.
  Screenshots (inspector desktop + mobile). Relationships memoized per graph
  (no O(n²)); everything deterministic and derived — no auto-mutation, no AI.
- 2026-07-27 — Implemented **LIFEOS-030 Workspaces, Sessions & Thinking Modes**
  (base: LIFEOS-029 on `main`; branch restarted from `origin/main`). Adds the
  concept of active thinking sessions so LifeOS understands "what am I working on
  right now?" — first-class **Workspaces** that GROUP existing entities (never
  copy — `members`/`pinned` are typed references resolved live) and **Sessions**
  (8 thinking modes; only one active at a time) with a derived activity timeline,
  resume-where-I-left-off memory, session notes, and a per-workspace dashboard.
  Deterministic and offline throughout: NO AI, agents, embeddings, background
  workers, or analytics. New `lib/workspaces/`: `workspace.ts` (model +
  membership + `entityWorkspaces` + referenced frontier), `sessions.ts`
  (lifecycle + `sessionOutputs` derived from activity + recency grouping),
  `activity.ts` (record policy + `resumePatchFor`), `resume.ts`, `dashboard.ts`
  (Feature-4 projection), `search.ts` (workspace-scoped — REUSES the LIFEOS-027
  engine), `tracking.ts` (store sink wrappers), `current.ts` (reactive
  current-workspace pointer in prefs), `selftest.ts` (35 assertions). Store gains
  workspace/session actions + `recordSessionActivity`; capture creation,
  `openInspector`, the command palette, and the reader auto-feed the active
  session's timeline. New UI: global `SessionBanner` (workspace, type, live
  elapsed clock, quick notes, End/Switch — renders nothing when idle), nav
  `WorkspaceSelector`, `/workspaces` (index + create), `/workspace/[id]`
  (dashboard: session controls, resume, scoped search, goals, members, notes,
  timeline). Inspector `ContextPanel` gains "Belongs to workspace(s)" + add-to;
  command center gains Switch/Resume/End-session + a `workspace` entity kind
  (searchable + inspectable). Migration **0022_workspaces.sql** (two additive,
  RLS-protected tables — `workspaces` + `workspace_sessions`; goals/members/
  pinned/resume/activity embedded as jsonb; single-active enforced in-app, not by
  a partial unique index that could reject bulk upserts; validated idempotent 3×
  on Postgres 16 incl. cascade). Supabase adapter syncs both tables by dirty
  domain (row-level upsert/delete) and loads resiliently. Chain now **0001–0022**.
  Verified 23/23 workspaces E2E + 35/35 self-tests + FULL regression green
  (entity 18, command 27, reading 30, gen1 41, memory 29, dialogue 19, synthesis
  22, orchestration 22, research 21, world 21, formation 26, authoring 23,
  decision, compare, inquiry, threads, reason, retrieval, semantic, sync, graph
  15); `tsc`=0, `lint`=0, `build`=0. Screenshots (workspace desktop + mobile).
- 2026-07-27 — Implemented **LIFEOS-031 Goals, Projects & Execution Engine**
  (base: LIFEOS-030 on `main`; branch restarted from `origin/main`). Adds
  intentional execution so LifeOS understands "what am I trying to accomplish?":
  first-class **Goals** (highest-level object), **Projects** (belong to goals,
  hold milestones, live in a workspace), and **Milestones** (embedded, MANUAL
  completion only). Sessions optionally attribute activity to a goal/project.
  Deterministic and offline: NO AI, agents, embeddings, background workers,
  analytics, auto-planning, auto-prioritization, calendar, or notifications. New
  `lib/execution/`: `goals.ts`, `projects.ts`, `milestones.ts`, `progress.ts`
  (fully DERIVED progress — completed milestones/projects + optional manual
  override; never infers completion or flips status), `dashboard.ts` (goal +
  project projections), `relationships.ts` (entity↔goal/project for the
  inspector), `tracking.ts` (session attribution + contribution, no new
  tracking), `current.ts` (reactive goal/project pointers in prefs), `selftest.ts`
  (33 assertions). Store gains goal/project/milestone actions + session
  goal/project linking + `startProjectSession`. New UI: `/goals` + `/goal/[id]`
  and `/projects` + `/project/[id]` dashboards (progress bars, milestones,
  session timelines, related-work + linked-knowledge pickers, status/priority/
  manual-progress editing, notes), nav "Execute" group, session banner shows the
  current goal, inspector ContextPanel "Goals & projects" section, command center
  New/Switch/Resume goal & project commands + goal/project/milestone entity kinds
  (searchable, reusing the LIFEOS-027 engine). Migration **0023_execution.sql**
  (two additive, RLS tables — goals + projects; milestones/refs embedded jsonb;
  `goal_id` FK ON DELETE SET NULL so deleting a goal orphans not deletes its
  projects; validated idempotent 3× on Postgres 16 incl. FK-orphan). Adapter
  syncs by dirty domain + loads resiliently. Chain now **0001–0023**. Verified
  25/25 execution E2E + 33/33 self-tests + FULL regression green (workspaces 23,
  entity 18, command 27, reading 30, gen1 41, memory 29, dialogue 19, synthesis
  22, orchestration 22, research 21, world 21, formation 26, authoring 23,
  decision, compare, inquiry, threads, reason, retrieval, semantic, sync, graph
  15); `tsc`=0, `lint`=0, `build`=0. Screenshots (goal + project + mobile).
- 2026-07-27 — Implemented **LIFEOS-032 Daily Use, Reliability & Product Polish**
  (base: LIFEOS-031 on `main`; branch restarted from `origin/main`). A refinement
  sprint — NO new domain, NO AI/agents/embeddings/analytics/calendar/
  notifications. Adds a shared, deterministic UX layer. New `lib/ux/`:
  `dirty-state` (isDirty + `useUnsavedGuard` beforeunload), `confirmations`
  (`buildImpact`: name/type/children/linked-survive/reversibility/severity),
  `feedback` (toast store + windowed dedup + safe actions/undo), `backup`+`restore`
  (versioned JSON envelope over all StoreState domains + safe prefs; validate →
  preview merge/overwrite → pure applyRestore; malformed rejected, original
  preserved), `diagnostics` (sanitized sync snapshot — masks email, strips
  JWT/bearer/keys, never doc contents), `performance` (budgets), `onboarding`
  (first-run checklist derived from state), `selftest` (40 assertions). New
  `components/ux/`: `ToastProvider` (polite live region), `ConfirmDialog` +
  global `requestConfirm`/`ConfirmHost` (ONE confirmation pattern; focus-trapped
  alertdialog; safest-action focus; high-impact acknowledgement gate — replaces
  every window.confirm), `EmptyState`, `ErrorState`, `SaveStatus` (never "Saved"
  before remote flush), `UnsavedChangesDialog`, `BackupRestore` + `SyncDiagnostics`
  (reliability center on /health), `FirstRun` (dismissible checklist on Today).
  Wired: goal/project delete + local-reset now route through the shared confirm
  with computed impact; toasts on capture/milestone/session/workspace/backup/
  restore; /health gains reliability center + backup/restore + first-run restart;
  palette sets `commandOpened`, `openInspector` sets `inspected`. `persistence.ts`
  tracks `lastSyncAt`. NO migration — all client-side/prefs; chain stays
  **0001–0023**. New docs: `ACCESSIBILITY.md`, `UX_AUDIT.md` (friction table +
  mobile 320/390/430 + perf budgets). Verified 27/27 ux E2E + 40/40 self-tests +
  FULL regression green (execution 25, workspaces 23, entity 18, command 27,
  reading 30, gen1 41, memory 29, dialogue 19, synthesis 22, orchestration 22,
  research 21, world 21, formation 26, authoring 23, decision, compare, inquiry,
  threads, reason, retrieval, semantic, sync, graph 15); `tsc`=0, `lint`=0,
  `build`=0. Screenshots (health reliability center, confirm dialog, mobile confirm).
- **LIFEOS-033 — Sync Conflicts, Recovery & Data Integrity.** New `lib/sync/`
  (schema, merge, conflicts, tombstones, operations, journal, recovery,
  integrity, restore-safety, status-store, selftest) + `lib/migrations/`
  (state-version, upgrade-state, upgrade-backup) + `components/sync/`
  (ConflictCenter, ConflictDialog, RecoveryPanel, IntegrityReport). Deterministic
  **three-way** merge/conflict detection (base = last-synced snapshot); no
  last-write-wins on user content, no prose auto-concat, no AI. Delete integrity
  via tombstones (migration **0024** `sync_tombstones` — the ONLY durable
  server-side metadata; revision derived from existing `updated_at`, so no
  columns added to historical tables; chain now **0001–0024**). `mvpStore.hydrate`
  now **isolates malformed rows out of the in-memory store** (source in
  localStorage preserved) so a single null/id-less record never crashes a
  consumer; `lib/graph` `snippet()` hardened against non-string labels. `/health`
  gains Conflict Center + Recovery + Data-integrity panels; `SaveStatus` and Sync
  Reliability diagnostics extended (all sanitized). Dev route `/dev/sync-tests`
  runs 45 self-tests incl. 10 cross-device scenarios + a perf budget. Verified:
  `syncintegrity.mjs` E2E **22/22**; full regression green (gen1 41, graph 15,
  entity 18, workspaces 23, execution 25, ux 27, reading 30, command 27,
  memory 29, orchestration 22, synthesis 22, world 21, dialogue 19, research 21,
  formation 26, authoring 23, reason/inquiry/retrieval/compare/decision/review/
  threads pass; `semantic` embedding checks fail only for missing pgvector —
  environmental, pre-existing). `tsc`=0, `lint`=0, `build`=0. Migration 0024
  validated on Postgres 16 (idempotent 3×, 4 RLS policies, cross-user isolation).
  New doc `SYNC_INTEGRITY.md`; updated ARCHITECTURE / README / PERSISTENCE_QA /
  UX_AUDIT. Screenshots: conflict dialog (desktop + mobile), sync health.
- **LIFEOS-034 — Daily Review & Planning Loop.** New `lib/reviews/` (dates,
  day-summary, open-loops, tomorrow-focus, review, weekly-rollup, relationships,
  selftest) + `components/reviews/` (DailyReviewFlow + 5 step components,
  DaySummary, ReviewHistory, WeeklyRollup, TodayReviewCard, EntityPicker) +
  `/daily` routes (today, `[date]`, history, `week/[start]`). First-class
  **DailyReview** record — one per user per LOCAL date (canonical `date` stored
  separately from timestamps; DST-correct; DB `unique(user_id, date)` so timezone
  travel never forks a duplicate). The **day summary** deterministically REPORTS
  existing activity (counts + linked sources) and infers nothing; wins/lessons/
  friction/open-loops/tomorrow-focus are all the user's input (nothing auto-
  written, nothing marked complete). Lessons convert to a Capture (canonical
  creator) — no new knowledge subtype. Weekly rollup is a **projection, not
  persisted**. Migration **0025** `daily_reviews` (normalized metadata + jsonb
  content, RLS, unique(user,date)); chain now **0001–0025**. Integrated into
  Today (progressive-disclosure card), command center (start/continue/complete/
  reopen/history/resume-focus), entity API + backlinks + search (`daily_review`
  kind), and the LIFEOS-033 sync layer (tombstoned deletes). Verified:
  `dailyreview.mjs` E2E **27/27**, `runReviewSelfTests` **56/56** (local-date /
  DST / timezone-travel / day-summary determinism / open-loops / focus ordering /
  weekly rollup / relationships / search / schema purity / perf). Full regression
  green (gen1 41, graph 15, entity 18, workspaces 23, execution 25, ux 27,
  reading 30, command 27, memory 29, orchestration 22, synthesis 22, world 21,
  dialogue 19, research 21, formation 26, authoring 23; older AI-engine dev-only
  suites unchanged/orthogonal). `tsc`=0, `lint`=0, `build`=0. Migration 0025
  validated on Postgres 16 (idempotent 3×, 4 RLS policies, unique(user,date)
  enforced, cross-user isolation). New doc `DAILY_REVIEW.md`; updated ARCHITECTURE
  / README / PERSISTENCE_QA / UX_AUDIT / SYNC_INTEGRITY. Constraints: no AI /
  agents / embeddings / scoring / streaks / gamification / auto-prioritization /
  calendar / notifications / analytics.

- **LIFEOS-035 — Inbox Zero & Capture Processing.** New `lib/inbox/` (capture-status,
  queue, defer, history, conversion, split, merge, merge-rules, relationships,
  processing, memory, selftest) + `components/inbox/` (InboxPage, InboxQueue,
  CaptureProcessor, ConversionPreview, SplitCapture, MergeCaptures, DeferCapture,
  ProcessingHistory, BatchActionBar, TodayInboxCard) + `/process` routes (queue,
  `[id]`). A deterministic workflow answering "what should happen to this
  capture?" — clarify / convert / split / merge / link / defer / archive / discard
  — that **never decides meaning for the user** (suggestedActions are shape/context
  hints only). Processing metadata is **additive on the canonical `captures`
  table** (not a new table): `processing_status` enum (inbox/processing/processed/
  deferred/archived/discarded; existing captures default **inbox**, no duplicate
  record), separate `working_text` (original `text` stays IMMUTABLE via the 0001
  trigger, always recoverable + revert), `deferred_until` (local day key reusing
  `lib/reviews/dates.ts`; deferred returns to inbox on hydrate, no workers/
  notifications), and jsonb source-context / links / tags / lineage / compact
  history. **Convert** reuses the existing canonical creators and preserves the
  source as lineage (belief built inline against the existing capture id to avoid a
  duplicate; "question→inquiry" intentionally dropped to avoid malformed AI-shaped
  records). **Merge** is an explicit user op, NEVER used by sync. **Discard** is a
  soft reversible status (`discarded_at`), never a permanent delete, tombstone-
  compatible. **No batch conversion** (each conversion reviewed individually).
  Field-level sync (`merge-rules.ts`) UNIONs links/tags/lineage/history and raises
  conflicts on divergent status/content — never discards lineage silently.
  Migration **0026** `0026_capture_processing.sql` (additive columns + 3 indexes:
  status / deferred / split_from; RLS inherited); chain now **0001–0026**.
  Integrated into Today (compact non-judgmental inbox card — no streaks/scores/
  guilt), daily review (`captures_processed` group + single `inbox:backlog`
  open-loop aggregate), session/workspace (captures inherit `sourceContext`),
  command center (`nav:process` + contextual capture commands), entity API +
  backlinks + search (status + tags; summary uses `workingText ?? text`), and
  queue navigation memory (`prefs.inbox`: view/sort/filter/active, restores on
  reload). Verified: `inbox.mjs` E2E **35/35** across the 27 scenarios (open inbox,
  keyboard nav, focused processor with original always visible, rewrite + revert,
  convert, link-without-convert, split, merge, defer, restore-deferred-on-load,
  archive/restore, discard-confirm-reversible, batch without batch-convert,
  history, Today, queue-memory reload, mobile), `runInboxSelfTests` **54/54**
  (status defaults / queue filter-sort-view / defer local-date / split-merge
  planners + lineage / conversion preview / backlinks / sync conflict rules /
  projection purity / perf). Full deterministic regression green across all 10
  committed self-test suites (command 39, entity 30, execution 33, inbox 54,
  memory 54, reading 60, review 56, sync 45, ux 40, workspace 35 = **446**).
  `tsc`=0, `lint`=0, `build`=0 (clean rebuild). Migration 0026 validated on
  Postgres 16 (full chain idempotent 3×; new columns' defaults; legacy insert
  defaults to inbox with empty collections; status+working_text update succeeds
  while `text` change rejected as immutable; RLS enabled). New doc
  `CAPTURE_PROCESSING.md`; updated ARCHITECTURE / README / PERSISTENCE_QA /
  UX_AUDIT / SYNC_INTEGRITY / DAILY_REVIEW. Constraints: no AI / LLMs / agents /
  embeddings / auto-classification / auto-rewriting / auto-conversion / auto-
  splitting / auto-prioritization / scores / streaks / gamification / calendar /
  notifications / analytics / collaboration.

- **LIFEOS-036 — Next Actions & Commitments.** New `lib/actions/` (action,
  status, queue, dependencies, defer, waiting, history, templates, relationships,
  tracking, merge-rules, memory, selftest) + `components/actions/` (ActionQueue,
  ActionList, ActionDetail, ActionCreator, ActionFilters, ActionHistory,
  ActionDependencies, ActionTemplatePicker, BatchActionBar, TodayActions,
  ProjectActions) + `/actions` routes (queue, `[id]`). A focused next-action layer
  answering "what can I concretely do next?" — the leaf of Goal → Project →
  Milestone → **Next Action** → Session. The system **never generates,
  prioritizes, or schedules** actions; every field is user-selected. Three
  first-class records: **NextAction** (open/in_progress/waiting/deferred/completed/
  cancelled; size/energy/context user-chosen, never calculated; manual `order` +
  explicit `pinned`; compact append-only history), **ActionDependency** (explicit
  cycle-safe edge, `blockedId` blocked by `blockerId`), **ActionTemplate**
  (reusable shape, explicitly instantiated — no recurrence engine). The **Next**
  view is deterministic (`isNextEligible`): open/in-progress, not deferred-future,
  not waiting, not terminal, not **blocked** — respecting manual order with pins.
  Dependencies reject self-loops + direct/indirect **cycles** at the app layer;
  missing endpoints degrade gracefully (orphan-safe); completing a blocker makes
  the blocked eligible but **never starts it**. Defer/waiting reuse LIFEOS-034
  local-dates (deferred returns to Next when due; waiting follow-ups surfaced,
  never auto-acted). **Completion is always manual and never cascades** to a
  milestone/project/goal/other action. **Start** reuses the existing single-session
  engine (session banner shows the current action; `action_activity` events) — no
  second tracker. **Batch** ops require impact confirmation; **NO** batch
  title/notes, **NO** batch conversion. Migration **0027** `0027_next_actions.sql`
  (three tables; **soft references, no FK cascade** so deleting a project/milestone/
  goal never removes an action; dep `check(blocker≠blocked)` + `unique`; RLS 4
  policies/table); chain now **0001–0027**. Integrated into Today (compact calm
  card — no streaks/scores), daily review (created/started/completed/deferred
  groups + in-progress/waiting-due/overdue open-loop candidates), session banner +
  attribution, command center (`nav:actions` + contextual start/complete/defer/
  wait/resume/from-capture/from-milestone), entity API + backlinks + search
  (`action`/`action_template` kinds), capture processing (`→ Next action` preserves
  the capture), project dashboard (`ProjectActions`), and queue navigation memory
  (`prefs.actions`). Field-level sync (`merge-rules.ts`) UNIONs tags/links/history/
  dependency-additions and raises conflicts on completed-vs-cancelled, deferred-vs-
  started, divergent title/description, project reassignment, and different
  completion notes — never losing completion history or dependencies. Verified:
  `actions.mjs` E2E **39/39** across the required scenarios (create/from-project/
  from-capture, start, complete, reopen, defer+return, someday, waiting, dependency
  blocking, cycle rejection, template instantiation, batch defer/complete, milestone
  + Today + daily-review integration, command center, queue-memory restore, mobile,
  keyboard), `runActionSelfTests` **62/62** (lifecycle / Next eligibility / manual
  ordering / inheritance / defer-wait-someday / dependency cycles+unblock+missing /
  templates / projections / sync conflict rules / history dedup / projection purity /
  perf). Full deterministic regression green across all 11 committed self-test
  suites (command 39, entity 30, execution 33, inbox 54, memory 54, reading 60,
  review 56, sync 45, ux 40, workspace 35, action 62 = **508**). `tsc`=0, `lint`=0,
  `build`=0 (clean rebuild). Performance: Next-queue derivation over **20,000
  actions + ~3,000 dependencies ~19 ms**; a 3,000-deep cycle check **~2 ms**.
  Migration 0027 validated on Postgres 16 (full chain idempotent 3×; column
  defaults; self-dependency check enforced; soft project_id ref to a missing
  project accepted/orphan-safe; **RLS cross-user isolation** via a non-superuser
  role — user1 sees only user1's actions, user2 only user2's). New doc
  `NEXT_ACTIONS.md`; updated ARCHITECTURE / README / PERSISTENCE_QA / UX_AUDIT /
  SYNC_INTEGRITY / DAILY_REVIEW / CAPTURE_PROCESSING. Constraints: no AI / LLMs /
  agents / embeddings / automatic task generation / automatic prioritization /
  scheduling / calendar / notifications / reminders / scores / streaks /
  gamification / analytics / collaboration / realtime presence.
- **LIFEOS-037 — Planning Views & Focus Modes.** New `lib/planning/` (horizon,
  history, board, today-plan, weekly-plan, focus, capacity, commitments,
  planning-inbox, relationships, card-meta, merge-rules, memory, selftest) +
  `components/planning/` (PlanningBoard, PlanningColumn, PlanningCard, TodayPlan,
  WeeklyPlan, CapacityView, CommitmentReview, PlanningInbox, FocusMode,
  FocusPanels, InterruptionLog, TodayPlanCard, InspectorPlanning) + `/plan`
  routes (board, `today`, `week`, `commitments`, `inbox`) and `/focus`.
  A deterministic planning + focus layer that **displays and organizes the
  user's choices; it never decides what matters.** A *planning horizon*
  (today/this_week/later/someday/unscheduled) is a manual label expressing
  intent, **NOT a deadline**; the core invariant is **a move changes only a
  record's horizon and manual order — never status, deadline, priority, or
  hierarchy.** Two first-class records: **PlanningAssignment** (a **generic
  typed record reference** ref.kind+ref.id, one per record; manual `order`;
  compact append-only history) and **FocusSession** (one target of
  action/milestone/project/document/workspace/entity/custom; optional attached
  session; panel visibility; manually logged interruptions + history). Every
  view is a **pure function of `(state, today)`**: the **Today plan** surfaces
  explicit `today` assignments then user-flagged derived candidates
  (pinned/in-progress/waiting-due/deferred-returns/tomorrow-focus) and **never
  auto-fills an empty plan**; the **weekly view** is a review (this-week +
  active milestones + projects touched + follow-ups + completed-this-week),
  **NOT a 7-day calendar grid**; **capacity** reports **counts only** against a
  user soft limit, phrased neutrally ("7 selected, preferred limit 5") —
  **never blocks, never scores**; the **active-project safeguard** notes an
  active project with no open action and offers **Create/Link/Leave**, **never
  auto-creating or labeling it unhealthy**. **Focus Mode** centers one target,
  hides nonessential nav (**no auto-fullscreen**), loads only **bounded**
  target-related data (never the whole graph), reuses the LIFEOS-030 session
  engine, logs interruptions **manually** (no auto-detection/scoring), and
  remembers panels **per target type** in `prefs.planning` (where capacity soft
  limits also live — preferences, not records). Board supports drag-drop,
  keyboard 1–5, multi-select, manual ordering, filters (workspace/goal/project/
  type/context/tag), collapsed groups, and a mobile list. Migration **0028**
  `0028_planning_focus.sql` (two tables; **soft references, no FK cascade** so
  deleting a project/action never removes a plan/focus; `UNIQUE(user_id,
  ref_kind, ref_id)` so sync never duplicates an assignment; RLS 4
  policies/table); chain now **0001–0028**. Integrated into Today (compact
  `TodayPlanCard`), daily review (focus sessions + interruptions/friction),
  capture (explicit "Plan…" horizon — no auto-scheduling), reading (a document
  is a focus target; planning never touches progress), command center
  (nav:plan/today-plan/commitments/planning-inbox/focus + focus:end/focus:action),
  inspector (`InspectorPlanning`), and entity API/search. Merge rules
  (`merge-rules.ts`) key assignments by **record reference** (not assignment id)
  so a record planned on two devices resolves to **one** assignment; conflicts
  on same-record-different-horizon, incompatible order, removed-vs-moved,
  focus-ended-vs-extended, and same-capacity-limit-changed-differently; union
  interruptions + history by id — **never duplicating an assignment or losing
  focus history**. Verified: `planning.mjs` E2E **27/27** (board columns +
  orphan, inbox flags + assign, board move buttons, keyboard move, multi-select,
  Today plan, focus on action + timer, interruption log, panel toggle, end
  focus, focus on project, commitment review + capacity message, active-project
  safeguard, capture→plan, preference persistence, mobile board, mobile focus,
  weekly view), `runPlanningSelfTests` **68/68** (horizon / history / board /
  today / weekly / focus / capacity / commitments / inbox / safeguard / merge
  rules / memory / local-date / projection purity / perf). Full deterministic
  regression green across all 12 committed self-test suites (command 39, entity
  30, execution 33, inbox 54, memory 54, reading 60, review 56, sync 45, ux 40,
  workspace 35, action 62, planning 68 = **576**). `tsc`=0, `lint`=0, `build`=0
  (clean rebuild). Performance (self-test §18, realistic fixture): board
  `<250ms`, today+weekly `<300ms`, planning inbox `<400ms` (O(1) existence sets +
  assignment index — orphan detection never rescans the record arrays).
  Migration 0028 validated on Postgres 16 (full chain `0001–0028` idempotent 3×;
  column defaults `unscheduled`/`0`; `(user_id, ref_kind, ref_id)` uniqueness
  enforced; soft ref to a missing record accepted/orphan-safe; **RLS cross-user
  isolation** via a non-superuser role — user1 sees only user1's rows, and
  cannot update user2's). New doc `PLANNING_AND_FOCUS.md`; updated ARCHITECTURE /
  README / PERSISTENCE_QA / UX_AUDIT / SYNC_INTEGRITY / DAILY_REVIEW /
  CAPTURE_PROCESSING. Constraints: no AI / LLMs / agents / embeddings /
  automatic prioritization / scheduling / calendar integration / notifications /
  reminders / productivity scores / streaks / gamification / analytics /
  collaboration / realtime presence / automatic time estimation.
- **LIFEOS-038 — Knowledge Maintenance & Integrity.** New `lib/maintenance/`
  (integrity, duplicates, relationships, citations, evidence, archive, review,
  dashboard, staleness, merge, history, merge-rules, preferences, search,
  record, selftest) + `components/maintenance/` (KnowledgeHealth, DuplicateReview,
  RelationshipIntegrity, EvidenceReview, MaintenanceQueue, CitationIntegrity,
  ArchiveReview, MergeWorkspace, HealthInspector, PlanningMaintenanceHint) +
  `/maintenance` routes (dashboard, review, duplicates, evidence, relationships,
  citations, archive, merge). Deterministic maintenance tools that **identify
  candidates; the user decides** — no AI, no embeddings, no automatic
  classification/rewriting/merging/repair, no semantic search, no scores. Two
  first-class records: **MaintenanceEvent** (append-only compact log — reviewed/
  review_requested/archived/unarchived/merged/citation_added/citation_removed/
  relationship_repaired/duplicate_ignored/maintenance_resolved/dismissed; generic
  typed ref + optional related ref; NEVER deleted) and **DuplicateCandidate** (a
  user DECISION on a deterministically-detected group, keyed by a STABLE
  `hash(reason + sorted member keys)` so the same duplicate on two devices
  resolves to ONE row). A single **`buildMaintenanceIndex`** pass drives every
  projection (existence sets, citation/reference indexes, archive + last-reviewed
  folded from events, decided-duplicate set) — O(records) with O(1) lookups.
  **Knowledge Health** = 10 deterministic counts (orphan entities/documents/
  beliefs, uncited claims, duplicate candidates, archived items, unresolved
  maintenance, inactive projects, stale research, broken references), never a
  score. **Duplicate detection** is exact-signal only (title / normalized title /
  URL / ISBN / DOI / identifier / alias). **Relationship** (missing parents/
  children, broken backlinks, dangling planning/focus/citation, orphan sessions,
  invalid milestones) and **research** integrity are report-only. **Staleness**
  states age as fact ("Last reviewed 9 months ago", never "Needs update").
  **Citation integrity** offers a real repair (remove broken/duplicate citation).
  **Archive** is reversible and deletes nothing; **merge** previews then preserves
  history/citations/backlinks, keeps the primary's id, archives losers
  (reversible), never destroys evidence. Archive state + last-reviewed are DERIVED
  from the event log — no columns added to existing tables. Migration **0029**
  `0029_knowledge_maintenance.sql` (two tables; **soft refs, no FK cascade**; RLS
  4 policies/table); chain now **0001–0029**. Integrated into the inspector
  (`HealthInspector`), command center (Open Knowledge Health / Review Queue /
  Duplicates / Evidence / Relationships / Citations / Archive / Merge), daily
  review (reports the day's maintenance decisions — never injects into Today),
  search (needs-review/orphan/duplicate/archived/uncited/inactive/resolved filter
  sets), and the planning board (a hint that only links, never moves a card).
  Merge rules (`merge-rules.ts`) UNION events + dismissed/ignored ids (history
  never lost) and raise conflicts on divergent duplicate decisions and
  archive-vs-restore. Verified: `maintenance.mjs` E2E **27/27** (dashboard, review
  duplicates, merge, ignore-persists, repair citation, archive+restore, review
  queue + reason filter + dismiss-persists, merge workspace, evidence,
  relationships, command center, inspector, daily review, planning hint, offline
  persistence, mobile), `runMaintenanceSelfTests` **85/85**. Full deterministic
  regression green across all 13 committed suites (command 39, entity 30,
  execution 33, inbox 54, memory 54, reading 60, review 56, sync 45, ux 40,
  workspace 35, action 62, planning 68, maintenance 85 = **661**). `tsc`=0,
  `lint`=0, `build`=0 (clean rebuild). Performance (self-test §17, 20k beliefs /
  4k docs / 10k citations / 3k concepts / 2k events): index build `<250ms`,
  dashboard `<400ms`, duplicates `<300ms`, review queue `<500ms`. Migration 0029
  validated on Postgres 16 (full chain `0001–0029` idempotent 3×; defaults;
  orphan-safe soft refs; **RLS cross-user isolation** via a non-superuser role).
  New doc `KNOWLEDGE_MAINTENANCE.md`; updated ARCHITECTURE / README /
  PERSISTENCE_QA / SYNC_INTEGRITY / DAILY_REVIEW / PLANNING_AND_FOCUS /
  NEXT_ACTIONS. Constraints: no AI / embeddings / automatic decisions / automatic
  merges / automatic repairs / productivity scores / assistants / semantic search.
- **LIFEOS-039 — Deterministic System Insights.** New `lib/insights/` (range,
  activity, coverage, metrics, definitions, memory, attention, projects, goals,
  actions, captures, reading, knowledge, reviews, focus, change-log,
  period-summary, comparison, dormancy, contributions, relationships, export,
  search, merge-rules, selftest) + `components/insights/` (21 components +
  `useInsights` hook) + `/insights` routes (home + 14 subroutes). **Descriptive
  views over already-recorded activity — the system reports what happened; it
  does NOT decide what was good, productive, or important.** Every view is a pure
  projection over `StoreState` for a user-selected date range: no AI, no
  embeddings, no semantic interpretation, no recommendations, no predictions, no
  productivity/health scores, no streaks, no gamification. The architectural core
  is a single **range-bounded activity index** (`buildActivityIndex`) that
  flattens every existing compact history (sessions, focus, action/planning/
  capture histories, reading/citation events, belief/concept/research touches,
  daily reviews, maintenance events) into one time-sorted `ActivityEvent[]`,
  memoized once per store snapshot; `eventsInRange` binary-searches a slice so
  every card reuses the same array (no per-card re-scan). **Time-range model**
  (`range.ts`): canonical local-date semantics, deterministic
  `[start, next-day-start)` inclusivity, DST-safe day boundaries, `previousRange`
  for comparisons, last range persisted in prefs. **Language is constrained and
  test-enforced:** comparisons say "12 sessions, previously 9" (never improved/
  declined/better/worse/ahead/behind); dormancy says "no recorded activity in 90
  days" (never abandoned/stale/neglected); referenced records are "referenced N
  times" (never important); Home shows counts + durations only, never a composite
  score. **No new event storage:** migration **0030** `0030_deterministic_insights.sql`
  adds only `saved_insight_views` (display intent — insight + range + filters +
  grouping; NEVER calculated results; RLS 4 policies; 3 indexes; idempotent);
  chain now **0001–0030**. Saved-view merge (`merge-rules.ts`) unions independent
  views and surfaces edit/delete conflicts without duplicating ids or altering
  source records. Integrated into Today (compact `TodayInsightsCard`), daily
  review (factual snapshot + link to period summary), planning (factual context,
  never reorders/alters), inspector (`InspectorActivity` section), command center
  (Open Insights / Attention / Project Activity / Capture Flow / Knowledge / Review
  / Change Log / Compare / Activity for current record), and search (factual
  activity filters). Verified: `insights.mjs` E2E **33/33**, `runInsightsSelfTests`
  **97/97**. Full deterministic regression green across all 14 suites (**758**
  assertions). `tsc`=0, `lint`=0, `build`=0. Performance (self-test §17, 20k
  actions / 5k sessions / 10k captures → ~35k events): index build `85ms`, home
  metrics `34ms`, attention `19ms`, change log `11ms`. Migration 0030 validated on
  Postgres 16 (full chain `0001–0030` idempotent 3×; defaults; RLS cross-user
  isolation via non-superuser role). New doc `DETERMINISTIC_INSIGHTS.md`; updated
  ARCHITECTURE / README / PERSISTENCE_QA / UX_AUDIT / SYNC_INTEGRITY / DAILY_REVIEW /
  CAPTURE_PROCESSING / NEXT_ACTIONS / PLANNING_AND_FOCUS / KNOWLEDGE_MAINTENANCE.
  Constraints: no AI / LLMs / agents / embeddings / recommendations / prioritization /
  coaching / predictions / forecasts / productivity or health scores / streaks /
  gamification / leaderboards / social comparison / notifications / surveillance.
  "Insights describe recorded activity. They do not judge the person living it."
- **LIFEOS-040 — Security, Privacy & Production Hardening.** New `lib/security/`
  (threat-model, auth-boundaries, authorization-audit, input-limits, safe-url,
  redaction, errors, headers, schema-compatibility, storage-resilience, multi-tab,
  health, dev-routes, diagnostics, selftest), `lib/backup/` (versioning, manifest,
  export, verify, import-preview, restore, recovery, selftest), `lib/privacy/`
  (data-map, deletion, retention, permissions) + `components/security|backup|privacy`
  + routes `/security` `/backup` `/recovery` `/privacy` `/privacy/delete` +
  `middleware.ts` (headers/CSP) + `scripts/` (audit-rls, scan-secrets, audit-routes,
  audit-deps). **No product features, no new state manager, no AI.** Authorization is
  Postgres **RLS** (never app filtering); `authorization-audit.ts` + `npm run
  audit:rls` fail when any user-owned table lacks policies (**54 tables / 31
  migrations** verified). Input safety: the single `dangerouslySetInnerHTML` sink
  (`renderMarkdownInline`) now escapes quotes and routes links through `safeHref`
  (closes an attribute-injection hole); `input-limits.ts` bounds size/JSON depth;
  `safe-url.ts` protocol-allowlists. `redaction.ts` = allowlist-only diagnostics
  (no content/secrets); `errors.ts` SafeError (no stacks) behind
  `SecurityErrorBoundary`. `schema-compatibility.ts` fails **closed** to read/export.
  `headers.ts` strong CSP (no `unsafe-eval`; documented framework `unsafe-inline`
  exception) applied by middleware, validated by self-test, **0 CSP console
  violations** while hydrating. `/dev` production-gated (404 without
  `LIFEOS_ENABLE_DEV_ROUTES=1`). Backup: deterministic account export (manifest +
  FNV-1a checksums, no secrets), verification, import preview/dry-run, transactional
  restore + rollback, Recovery Center. Privacy: data map, deletion-semantics
  registry, honest account-deletion state machine (`DELETE MY ACCOUNT` phrase +
  freeze), retention disclosures. Security-patched **next 16.2.10→16.2.12**; 3
  residual transitive highs (postcss/sharp) are documented, allowlisted exceptions
  outside the runtime attack surface. Migration **0031** adds 4 RLS retention tables
  (sanitized_error_events, export_history, import_history, account_deletion_requests)
  — never record contents; chain now **0001–0031**. Verified: security selftest
  **94/94**, backup **38/38**, `security.mjs` E2E **34/34**, full regression
  **890/890** (16 suites — no prior test weakened), `tsc`/`lint`/`build` 0, chain
  0001–0031 idempotent 3× with non-superuser RLS isolation, all four audit scripts
  pass. New docs SECURITY_AND_PRIVACY / THREAT_MODEL / BACKUP_AND_RECOVERY /
  PRODUCTION_OPERATIONS / INCIDENT_RESPONSE; updated ARCHITECTURE / README /
  PERSISTENCE_QA / UX_AUDIT / SYNC_INTEGRITY / DETERMINISTIC_INSIGHTS /
  KNOWLEDGE_MAINTENANCE / PLANNING_AND_FOCUS / NEXT_ACTIONS / CAPTURE_PROCESSING /
  DAILY_REVIEW. Constraints: no AI / content logging / keystroke logging / custom
  crypto / e2e-encryption claims / silent destructive repair / hidden telemetry.
  "Security protects the user's life record. It must not become another way to
  observe the user."
- **LIFEOS-041 — Product Cohesion, Onboarding, Accessibility & Visual Polish.**
  New `lib/design/` (tokens, color, typography-in-tokens, principles, terminology,
  microcopy, density, motion, responsive, confirmation, route-inventory, selftest),
  `lib/onboarding/` (steps, state, sample-workspace, education, merge-rules,
  selftest), `lib/accessibility/` (keyboard, landmarks, focus, announcements,
  audit, selftest) + `components/design/` (EmptyState, LoadingState, StatusNotice,
  ShortcutReference, HelpDrawer) + `components/onboarding/` (OnboardingShell,
  SampleWorkspacePreview) + routes `/onboarding` `/help` + `/dev/cohesion-tests`.
  **No product capability, no domain redesign, no new state manager, no AI.**
  Makes the completed systems feel like ONE coherent product: quiet, precise,
  serious, personal. Design tokens emitted to `app/globals.css` (light+dark,
  focus ring, reduced-motion); a **restrained semantic color model** (WCAG-AA
  checked, no rainbow record-type taxonomy, no red/green performance coding); a
  typography scale (no <11px text, hierarchy without weight-only); 10 traceable
  **principles**; canonical **terminology** (+ deprecated-term detector) and
  **microcopy** (forbidden-phrase scan, canonical empty-state + error-language
  models); **confirmation model** (4 proportional levels reusing LIFEOS-040
  deletion semantics — destructive never pre-focused, permanent needs a typed
  phrase); **responsive** decisions (mobile bottom-bar not a shrunk sidebar,
  inspector→drawer below lg, tables stack→scroll→full; no 320/390px overflow);
  **motion** (short, reduced-motion aware). **Accessibility** (WCAG 2.2 AA):
  conflict-free keyboard model with text-entry suppression + visible affordances,
  landmarks/headings, safe focus (initial focus never destructive) + trapping,
  live-region announcements (redacted), target-size/naming audit with documented
  exceptions. **Onboarding**: calm skippable/resumable first-run teaching through
  use (links to real surfaces, no demo sandbox, no confetti); optional
  clearly-marked **sample workspace** (create/remove in ONE action); route-aware
  **Help Center** + shortcut reference + glossary + dismissible contextual
  education. **No new migration** — onboarding v2 + UI prefs + dismissed education
  extend the existing RLS-protected `user_prefs` (0020); sync rules applied
  client-side (steps union unless a later versioned reset; dismissed education
  union; UI-pref conflicts surfaced). Verified: design selftest **63/63**,
  accessibility **35/35**, onboarding **29/29**, `cohesion.mjs` E2E **26/26**;
  full regression **1017/1017** across 19 suites (no prior test weakened);
  `tsc`/`lint`/`build` 0; migration chain **0001–0031** idempotent 3× with
  `user_prefs` RLS cross-user isolation; no model-id leak; no forbidden phrases in
  new UI copy. New docs DESIGN_SYSTEM / PRODUCT_LANGUAGE / ONBOARDING /
  RESPONSIVE_BEHAVIOR / HELP_SYSTEM (+ ACCESSIBILITY updated); updated ARCHITECTURE,
  README, UX_AUDIT, PERSISTENCE_QA, SYNC_INTEGRITY, SECURITY_AND_PRIVACY,
  BACKUP_AND_RECOVERY, PRODUCTION_OPERATIONS, DETERMINISTIC_INSIGHTS,
  KNOWLEDGE_MAINTENANCE, PLANNING_AND_FOCUS, NEXT_ACTIONS, CAPTURE_PROCESSING,
  DAILY_REVIEW. Constraints honored: no gamification, streaks, engagement
  analytics, dark patterns, forced onboarding, autoplay tutorials, or confetti.
  "Polish makes LifeOS quieter, clearer, and easier to trust — not louder."

- **LIFEOS-042 — Version 1 Release Candidate (`v1.0.0-rc1`).** A release-candidate
  sprint: **no new features, domains, or workflows** — only release packaging,
  evidence, and demonstrated fixes. Added `lib/release/` (versions, inventory,
  routes, migrations, limitations, checklist, acceptance, fixtures, evidence,
  selftest), `components/release/` (ReleaseStatus, AcceptanceMatrix,
  KnownLimitations, ReleaseEvidence, SmokeTestGuide, DemoWorkspace), the
  read-only `/release` surface, `/dev/release-tests`, and `scripts/`
  (release-audit, migration-rehearsal, route-smoke, export-verify,
  release-checklist, visual-regression, browser-matrix). Version identifiers are
  centralized in `lib/release/versions.ts` and surfaced identically in
  Diagnostics + `/release`: tag `v1.0.0-rc1`, app `1.0.0-rc1`, migration `31`,
  state `1`, export archive `1`, supported migration range `20–31`.
  **No new migration** (schema stays at 0031). Evidence (all real, reproducible):
  migration rehearsal on Postgres 16 **35/35** (clean apply, idempotent ×3, RLS on
  all 54 tables, every policy scoped to `auth.uid()`, 7 checkpoint upgrades, and
  a LIVE two-user isolation probe where B cannot SELECT/UPDATE/DELETE A's rows);
  release audit **17/17**; export/restore verify **14/14**; release self-tests
  **48/48**; full regression **1065/1065** across 20 suites; cohesion E2E 26/26;
  release E2E 14/14; route smoke 21/21; visual regression 27/27 clean;
  browser-matrix Chromium 141 5/5; `audit:security` PASS; `tsc`/`lint`/`build` 0.
  The acceptance matrix (`lib/release/acceptance.ts`) is HONEST by construction —
  a credentialed gate can never be marked an automated pass (self-test enforced),
  so 12 manual credentialed checks (live auth, live cross-device sync, live
  deletion, production headers, real-browser matrix, production smoke, rollback
  redeploy) remain and are listed in `V1_ACCEPTANCE_REPORT.md`. New docs:
  V1_RELEASE_NOTES, V1_KNOWN_LIMITATIONS, V1_RELEASE_CHECKLIST (with the freeze
  policy + release-blocker definition), V1_DEPLOYMENT_RUNBOOK, V1_ACCEPTANCE_REPORT,
  V1_ROLLBACK_REPORT, V1_BROWSER_SUPPORT, V1_PERFORMANCE_REPORT. The `v1.0.0-rc1`
  tag is **prepared but NOT created** — it is held until every gate (including the
  credentialed manual ones) passes. "This sprint proves readiness; it does not
  manufacture confidence."

- **LIFEOS-043 — Navigation & Information Architecture redesign (no new features).**
  Pure IA: `components/Nav.tsx` rewritten from a flat wrapped row of ~35
  destinations across ~12 groups into **six intention-based primary
  destinations** — Today, Capture, Work, Learn, Reflect, More — with the deeper
  tools moved one click away behind grouped dropdown menus (progressive
  disclosure). No route was added, removed, or renamed as a concept; only
  regrouped and given consumer-facing labels. The brand mark still returns to
  Today; the command palette (⌘K) still reaches every destination directly; the
  belief-inbox pending badge moved onto the Capture menu. Menus are a disclosure
  pattern (button + `aria-expanded` + `aria-haspopup`, Esc/outside-click/nav to
  close, plain-link keyboard semantics). Mobile: the six items wrap to two tidy
  rows with **no horizontal overflow**. Verified: tsc/lint/build 0; a keyboard +
  reachability check 9/9 (all 37 existing destinations reachable, logo→Today,
  Enter opens / Esc closes, nav landmark labelled); desktop + mobile screenshots.
  Full regression 1016/1017 — the one miss is a marginal, load-sensitive memory
  **perf-budget** assertion (≈1531ms vs a 1500ms threshold), unrelated to this
  presentation-only change and green in prior sprints; no test was weakened.

- **LIFEOS-047 — Native Reading Upload, Document Ingestion & AI Study Foundation.**
  A real consumer vertical layered on the EXISTING reading library — no parallel
  document system, no cloned UI, no gimmicky AI, and nothing fabricated. `/reading`
  gets one obvious **`＋ Add reading`** entry (`components/reading/AddReadingPanel.tsx`)
  with Upload / Link / Paste tabs, drag-and-drop on desktop and the native picker on
  mobile, architected for future EPUB/PPTX/audio/video. Uploads (PDF text, TXT,
  Markdown) are validated (`lib/reading/ingest.ts`), extracted, and land as normal
  `ReadingDocument`s that open in the existing Reader. **Page provenance is preserved
  end-to-end**: `extractPdf`'s `PageSpan[]` → `assignPages` (maps passage offsets to
  real pages, never invents one) → `assembleDocumentFromParsed` (keeps `page`, unlike
  the string-based assembler). Honest processing states (uploading/processing/ready/
  needs_attention/failed) with a guarded state machine; scanned/encrypted/corrupt PDFs
  are explained, never faked; the stored original is never dropped on failure (Retry).
  Duplicate detection by whitespace-stable content hash → "Already in your library /
  Open existing / Upload another copy". A restrained **Ask · Summarize · Study** panel
  (`components/reading/StudyPanel.tsx`, logic in `lib/reading/study.ts`) sits *under*
  reading: deterministic retrieval over THIS document only, a **char budget** so the
  whole book is never sent, **grounded citations built from real chunk locations**
  (never parsed from the model — page numbers are never invented), honest "doesn't
  cover that" when nothing is retrieved, and on-device deterministic Study aids that
  never mutate beliefs/Knowledge. **Save to LifeOS** reuses `convertPassage(...,{text})`
  + `addAnnotation` so every saved item keeps a citation home. Provenance rides on
  `sourceMetadata` (jsonb — **no data migration**). Migration **0032** provisions the
  binary-original home: a **private** `reading-originals` bucket (never public, 25 MB)
  with per-user `storage.objects` RLS by `<uid>/…` prefix, and an RLS-scoped
  `reading_document_files` metadata table (checksum/size/state — never file text);
  live byte-upload wiring is a documented next increment (`originalStored` stays
  `false` until then — never a false "stored"). Release model advanced to head **0032**
  (reserved release-fix slot → 0033); `audit:rls` **55/55**, release self-tests
  **48/48**, security **94/94**. New self-tests `lib/reading/selftest.ts`
  (`/dev/reading-ingest-tests`) **40/40**. New doc `READING_INGESTION.md`. Deferred by
  design (documented, not faked): live embeddings, live binary upload, DOCX extraction.

- **LIFEOS-047A — Complete private Reading file persistence.** Finishes the one
  item 047 left deferred: the uploaded ORIGINAL binary is now genuinely, privately
  preserved — no second file-storage system, no redesign. `lib/reading/originals.ts`
  is pure orchestration over an injectable `OriginalsBackend` seam (real Supabase
  backend built from the authenticated client; an in-memory RLS-like fake drives
  tests): `backupOriginal` uploads bytes to a **deterministic** per-user path
  `<uid>/<documentId>/<file>` THEN writes the metadata row, reporting success only
  when BOTH land — so `originalStored` is truthful, never optimistic; a metadata
  failure removes the just-written object (no orphan). `removeOriginalsForDocument`
  deletes only that document's own folder + rows (path- & RLS-scoped, covers
  orphaned partial uploads); `resolveOriginalUrl` mints a **short-lived signed URL**
  for the owner only (never public, never another user's path).
  `lib/reading/backupManager.ts` keeps extraction + ReadingDocument creation the
  fast path and uploads in the background, holding the picked `File` for the session
  to power an honest in-session **Retry** (retry-after-failure can't survive reload —
  documented); it's a silent no-op in local-only mode / signed out. Provenance
  (`originalStored`/`originalBackup`/`originalStoragePath`/`originalFileId`) rides on
  `source_metadata` (jsonb) so it's durable and cross-device — another device
  resolves the original by metadata lookup + signed URL. Reader UI
  (`components/reading/OriginalStatus.tsx`): calm *Uploading original… / Original
  safely stored / not backed up + Retry*, and a *Remove* that cleans up the original
  (reusing `buildImpact` + `ConfirmDialog`) before deleting — refusing to delete if
  cleanup can't complete (no orphan, no fake success). **Root-cause fix:** 0032's
  `(user_id, checksum)` UNIQUE index would block the legitimate "Upload another copy"
  flow; migration **0033** makes it non-unique (dedup is a per-user UX affordance,
  not a DB constraint) — also wired the "Upload another copy" button to actually
  force a second copy. Release model advanced to head **0033** (reserved fix → 0034)
  coherently across versions/schema-compat/authorization-audit/selftests/audit +
  rehearsal scripts. Reading self-tests **58/58** (added original upload/metadata/
  originalStored-truthfulness/storage-fail/metadata-fail-orphan-cleanup/retry/
  signed-URL/cross-user-isolation/upload-another-copy/correct-target-deletion/orphan
  cleanup over the fake backend); release **48/48**, security **94/94**, `audit:rls`
  **55 tables**, release-audit **17/17**. **Live Supabase Storage validation with
  disposable users remains a manual release check** (no live credentials here) —
  stated, not faked. Still deferred (documented): embeddings, OCR, DOCX, EPUB/PPTX/
  audio/video.

- **LIFEOS-048 — Closed Beta Readiness & Production Validation (not a feature sprint).**
  Determined whether an ordinary person can safely use the product, favoring real
  behavior over test-count vanity. Reused existing validation infra (no duplicate
  systems). **Security fixes (real, in-attack-surface):** upgraded `pdfjs-dist`
  6.1.200 → **6.2.108** to clear GHSA-hq66-cqwq-w95j (arbitrary JS execution on
  opening a malicious PDF — directly relevant since we parse user-uploaded PDFs;
  validated a real PDF still extracts end-to-end through the UI), and pinned
  `nanoid` ≥3.3.17 via `overrides` (DoS advisory; transitive). `audit:deps` now
  PASS with only the documented `next→postcss/sharp` transitive exceptions. Fixed a
  **secret-scan false positive** by scoping the "service-role in client" rule to
  client-bundleable code (`scripts/` Node CLIs like the 047A live validator are not
  bundled; real secret *values* still caught everywhere). **Consumer walkthrough
  (headless Chromium, local prod build): 18/18** — capture-first root, capture
  persists across reload, reading add→reader→grounded Ask+citation→save-as-note,
  search finds the prior capture, review reachable, nav + `<main>` + all buttons
  named + 320px no-overflow + zero JS errors. Capture sign-in-race repro **13/13**
  (data-loss bug stays fixed). **Audit:** production security headers verified LIVE
  on the running server (8 headers incl. CSP without `unsafe-eval`, HSTS preload,
  nosniff, frame DENY, COOP); sign-in is nav `AuthControl` (magic-link; hidden only
  in local-only mode); no route exposes private data pre-auth (local-first render +
  stateless API routes + Supabase RLS boundary); account deletion (`/privacy/delete`,
  "DELETE MY ACCOUNT") + content deletion both exist. **Findings:** `/api/ai` +
  `/api/embed` are unauthenticated → provider-cost abuse risk (MEDIUM, cost not
  privacy — documented in the runbook to monitor + spend-cap); **no in-app feedback
  path existed (HIGH)** → added a minimal, config-gated `FeedbackLink` on Help
  (`NEXT_PUBLIC_FEEDBACK_URL`; calm beta fallback, no hardcoded address). **New
  tooling:** `scripts/beta-smoke.mjs` + `npm run beta:smoke` (post-deploy: HTTPS,
  security headers, no 5xx on core routes, `/dev` gated 404, Supabase reachable;
  13/15 locally = the 2 expected-local http+dev-enabled failures). **New docs:**
  `CLOSED_BETA.md` (user-facing), `BETA_RUNBOOK.md` (founder ops + STOP conditions +
  rollback pointers), `BETA_VALIDATION.md` (critical-path A–W with AUTO-PASS vs
  MANUAL-REQUIRED status + the founder manual pack M1–M11). **Final gates:** tsc 0,
  lint 0 err (1 pre-existing warning), build ✓, reading 58/58, security 94/94,
  release 48/48, `audit:security` PASS, release-audit 17/17, full regression
  **1030/1030** across 18 suites. **Verdict: READY WITH MANUAL CHECKS** — the
  automatable critical path is green and the security posture is sound; the
  remaining gates (real email sign-in, cross-device sync, live two-user Storage/RLS,
  Safari/iPhone/Android, deployed headers) genuinely require a founder with live
  credentials/devices and are specified as MANUAL, never faked.

- **LIFEOS-049 — Complete Reading Intelligence (book-length study).** Phase-0 audit
  proved the limitation was **not** ingestion truncation for ordinary books but the
  study layer. Three defects, found in code: (1) **PRIMARY** — `summarizeScope`
  scored all chunks equally in reading order and filled ONE 8,000-char context, so
  "summarize this book" summarized its **first ~4 pages**; (2) `extractedPages`
  counted every page attempted, including image-only pages that produced no text, so
  "readable pages" was never computed and `partial_text`/"Extracted N of M" was
  computed then **discarded** by the UI; (3) retrieval was lexical-only, top-6, no
  diversity — and PDFs go through the *plain* parser, yielding exactly **one**
  section ("Body"), so section-level understanding was impossible. Fixes, smallest
  correct architecture: `lib/reading/completeness.ts` (deterministic ingestion report
  → `source_metadata.ingestion`, jsonb, no migration; never "complete" unless every
  page was read; unreadable pages collapse into honest ranges); `lib/reading/chunking.ts`
  (stable ~750-token retrieval chunks w/ ~12% overlap, **separate from Reader
  passages**, each mapping to document/section/passageIds/page-range; deterministic
  PARTS grouped by **character budget** — a fixed chunk count silently dropped each
  part's tail, caught by my own test); `lib/reading/retrieval.ts` (hybrid lexical +
  semantic cosine with MMR diversity + deterministic tie-breaks, lexical fallback
  always); `lib/reading/synthesis.ts` (map/reduce: chunks → part summaries → document
  synthesis, whole book never in one request, honest `coverage`, part summaries marked
  `derived`, lineage to real passages) + deterministic on-device Document Map;
  `lib/reading/semanticIndex.ts` + migration **0034** `reading_chunk_embeddings`
  (per-user RLS, vectors **deliberately not** in the localStorage blob, batched via the
  existing `/api/embed`, resumable/idempotent by content hash, honest partial state,
  document readable regardless, deleted with the reading). **Citation precision fix:**
  answers now resolve to the *specific passage inside a chunk* — a fact on p.120 cites
  p.120, not the chunk's start page. UI: quiet expandable **Import details** in the
  Reader (plain language; older docs say "not recorded" rather than claiming
  completeness). Validated at book scale on a real 120-page PDF: ingest 1.2 s, Ask
  103 ms citing p.120 verbatim, whole-doc summarize 134 ms. Reading self-tests
  **108/108** (was 58; +50 incl. late-document retrieval, full-coverage synthesis,
  bounded-budget proofs, index lifecycle/partial/resume/isolation, legacy-doc
  compatibility); full regression **1080/1080**; release 48/48; security 94/94;
  `audit:rls` 56 tables; release-audit 17/17. Persistence risk **documented, not
  silently expanded**: book-length docs still sit in the single-key local blob (the
  LIFEOS-048 whole-state wall) — the working-set/IndexedDB fix stays out of scope.
  Still deferred: OCR, DOCX, EPUB, audio/video.

- **LIFEOS-050 — Provenance generalization.** Phase-0 audit found two concrete
  places where AI prose could silently acquire authority it never earned, both at
  the Reader's Study→Save boundary: (1) `convertPassage` attached a real source
  **Citation** regardless of whether the saved text was the source's words or the
  model's — so an Ask answer became a belief/research record *carrying a citation
  to p.167 of the book*; (2) the concept branch **hard-coded `source: "user"`**,
  actively stamping AI prose as user-authored. Saving AI text as a note had the
  same problem structurally (notes are user-authored by construction). Fix, with
  **no migration and no new table**: new `lib/provenance/` contract —
  `OriginType` (7 values incl. honest `unknown`), free-string `originSystem` so a
  new AI product never needs a migration, and **two-axis grounding**
  (`{source, self}`) because "what the book says" and "what I once thought" are
  different evidence and collapsing them is the actual failure mode; exactly one
  type (`original_source`) may ground a source claim. Classification is
  **structural at read time** (`classify.ts`) rather than stamped on rows — a
  Capture is user-authored because of what it is — so **no user data was
  rewritten** and legacy records classify correctly, falling to `unknown` (never a
  flattering guess) for the genuinely ambiguous kinds. Lineage
  (`quoted_from|derived_from|imported_from` over the existing `RecordRefLite`)
  generalizes the 049 rule: one `derived_from` anywhere permanently removes source
  authority. `ProvenanceSegment[]` + `effectiveOrigin` (least-privileged wins) let
  a future mixed-authorship artifact keep user turns and AI turns distinct —
  representable now, **no importer built**. Behavioral fixes: a Citation is written
  only when the text can ground a source claim (AI saves still get the navigable
  `linked` ref); concept `source` records the true producer; AI text saved as a
  note carries its attribution in the note body where it survives export.
  Restrained UI: one "AI-generated" marker on the save row. New self-tests
  `lib/provenance/selftest.ts` (`/dev/provenance-tests`) **51/51**; full regression
  **1131/1131** across 19 suites; reading 108/108, release 48/48, security 94/94,
  audit:security 4/4 PASS, release-audit 17/17; tsc/lint/build clean. **No
  migration added.** Deliberately NOT enabled yet: any importer, provider,
  connector, OAuth, MCP, retrieval filtering, or claim verification.

- **LIFEOS-050A — Provenance boundary adversarial validation (validation/fix-only).**
  Attacked the merged LIFEOS-050 contract on both axes. **Source axis held
  completely**: no `conqify_ai`/`external_ai`/`derived`/`unknown` origin can mint a
  Citation through any convertPassage target, so the headline fix is sound.
  **Authorship axis was still launderable** — a real defect: records whose *kind*
  structurally guarantees user authorship (Capture, annotation/note) have nowhere
  to store provenance, so AI prose saved into one classified as `user_authored` at
  read time and gained `self` authority. The attribution line LIFEOS-050 wrote into
  note text was present but **the classifier never read it**. Smallest fix: made the
  marker a shared, machine-readable primitive (`attributionPrefix` /
  `detectAttribution` / `withAttribution` in `lib/provenance`), taught
  `classifyOrigin` to read it (text-declared origin overrides structural
  authorship), and routed both writers through it — StudyPanel's note save and
  `convertPassage`'s `capture` target (the only structurally-user-authored
  conversion destination; the others already default to safe `unknown`). Because
  the marker *is* the content, it survives editing, export, restore and sync with
  no schema change — and if the user deletes it while rewriting in their own words,
  authorship transfers, which is exactly when it should. **Save ≠ authorship** is
  now enforced, not merely intended. No ontology expansion, no migration. Tests
  80/80 (was 51; +29 adversarial: citation attacks across all six conversion
  targets, note/capture laundering, multi-hop, double-stamp guard, rewrite
  semantics, export round trip, query-authority separation). Full regression
  **1160/1160** across 19 suites.

- **PRODUCT FINDING (not implemented) — Conditional Practice / Protocol.** A real
  missing primitive observed during 050A: material of the form *"WHEN/IF [trigger]
  → [intended response]"* (e.g. *"When my child is in a fight-or-flight reaction,
  stay at least two arm's lengths away"*) is **not a belief** and is poorly served
  by Capture, Belief or NextAction. Likely future shape: trigger · intended
  response · optional reason · provenance · lifecycle (active/paused/retired). A
  future classifier could *suggest* "this looks like a protocol" and extract the
  trigger/action for confirmation — **classification may be automatic; adoption
  must not be.** No schema, model, route or UI was created for this. Recorded so it
  is not lost; gated on beta evidence.

- **LIFEOS-050B — Pre-beta defect repair (fix-only).** Two defects named by the
  Beta Product Signal audit, both confirmed against `main`, both repaired at the
  smallest boundary. No telemetry, no counters, no new primitive, no migration.

  **D-1 — the user's own thought was classified as AI.** `convertCapture`'s
  practice branch hard-coded `addPractices(..., "mock")`, so a Practice made from
  a Capture the user typed classified as `conqify_ai` and **lost `self`
  authority** over their own thinking. The audit described this as passing
  `"mock"` where the type permitted `"user"`; the code says something sharper.
  `PracticeCandidate.source` is `"ai" | "mock" | "user"` — the *model* can express
  user authorship — but `addPractices`' parameter was narrowed to `"ai" | "mock"`,
  so the creator **could not represent it at all** and the call site had no honest
  value to pass. Root cause is therefore the narrowed creator signature, not a
  careless argument. Fix: widen the parameter to `PracticeCandidate["source"]`,
  and classify the capture's real origin at the call site via a new
  `practiceSourceFor(origin)` in `lib/provenance/classify.ts` (mirroring the
  existing `conceptSourceFor` idiom). This is the inverse of the 050A defect —
  provenance must neither **gain** false authorship nor **lose** real authorship.

  The same edit had to not re-open 050A. Blanket-stamping `"user"` would have
  made Capture → Practice a fresh laundering route for AI prose sitting inside a
  Capture, so the mapping is deliberately **stricter** than the concept one: only
  `user_authored` / `imported_user_authored` earn `"user"`; machine, derived and
  **unknown** all fail safe to `"ai"`. Because 050A's `detectAttribution` is what
  makes AI-in-a-Capture detectable at all, this sprint is **based on 050A
  (PR #43), which must merge first** — on `main` alone the fix would be unsafe.

  **D-2 — a diagnostic claimed an action that never existed.** Confirmed, and
  broader than reported. `OUTCOME_LABEL` in `lib/insights/captures.ts` carried
  twelve keys against the six-member `CaptureProcessingStatus` union: seven —
  `rewritten`, `split`, `merged`, `converted`, `linked_project`,
  `linked_knowledge`, `restored` — name capture *history actions* and were
  therefore unreachable, while `processing` was missing and would have rendered
  as a raw key. "Converted to action" was the worst: unreachable **and** false,
  since none of the eleven `convertCapture` targets creates a `NextAction`. Fixed
  by typing the map `Record<CaptureProcessingStatus, string>`, which makes the
  drift a compile error. The reachable instance was in
  `lib/insights/contributions.ts`: the `Capture → action` edge counted a
  `capture_converted` event **that nothing emits**, OR'd with every
  `capture_processed` event — so merely marking a capture processed asserted an
  action that was never created. It now counts actions actually carrying
  `sourceCaptureId`.

  **Capture → NextAction is NOT missing, and was NOT built here.** The audit's
  companion claim — that "call the dentist" has nowhere to go — is **wrong**, and
  is corrected rather than acted on. The path exists, works and is tested: the
  `→ Next action` control in `components/inbox/CaptureProcessor.tsx` routes to
  `/actions?fromCapture=<id>`, `inheritFromCapture` pre-fills title/context/tags,
  `createActionFromCapture` stamps `sourceCaptureId`, the command center offers
  "Create action from current capture", the column persists as
  `source_capture_id`, and `lib/actions/selftest.ts` 4.3 covers it. It is
  documented in `NEXT_ACTIONS.md` and `CAPTURE_PROCESSING.md`. No promise was
  broken, so nothing was restored and no feature was added.

  Validation: full regression **1281/1281** across 22 suites (was 1262/1262;
  +19 — provenance 93/93 with 13 new D-1 assertions, insights 103/103 with 6 new
  D-2 assertions). tsc/lint/build clean, `audit:security` PASS, `release:audit`
  17/17, migration count unchanged at 34. One pre-existing flake observed and not
  touched: `lib/memory/selftest.ts` asserts a 1500ms wall-clock budget over a
  300× scaled state, which fails intermittently under container load on the base
  commit as well as this one.

- **PRODUCT FINDING (not implemented) — Practice cadence is temporal, never
  conditional.** Structural evidence for the Protocol finding above, recorded
  during 050B and deliberately left unbuilt. `PracticeCandidate` carries
  `cadence?: PracticeCadence`, whose entire vocabulary is `once | daily | weekly |
  occasional` — every member answers *how often*. A protocol answers *under what
  condition*: "when my child is in fight-or-flight, stay two arm's lengths away"
  has no frequency, and forcing it into `occasional` would record something the
  user did not mean. Practice is therefore **not** a near-miss to be widened but a
  structurally distinct primitive, and `PracticeCandidate` was **not** modified to
  shoehorn conditions into cadence. Beta measures how often testers produce
  conditional material; existence is already established from the model.

- **BETA OBSERVATION (no instrumentation added).** The LIFEOS-050B repairs change
  what Insights *report*, not what LifeOS *records*: no event, counter, field or
  telemetry was introduced, and the D-2 fix strictly **removes** an inflated
  count. The Beta Product Signal conclusion stands unchanged — for the first
  10–15 users, existing histories + Insights + Diagnostics + founder interviews
  are sufficient, and Ask/Summarize remaining unpersisted stays an accepted
  observation limitation to be answered by watching rather than by counters.

- 2026-11-19 — PR 1 (security): `next` and `eslint-config-next` 16.2.12 →
  16.4.6 and `npm audit fix` (0 advisories after). `POST /api/extract` now
  requires a signed-in user (503 when Supabase is unconfigured, so URL import
  falls back to paste in local-only mode), is rate-limited to 20 a minute per
  user per instance, caps its request body at 8 KB, and fetches only through
  the new `lib/security/safe-fetch.ts`: address checked inside the socket's
  DNS lookup (no check/use gap, DNS rebinding refused), every answer must be
  public, manual redirects (max 3) re-validated per hop, one total deadline,
  3 MB cap after decompression, ports 80/443 only. Helpers moved to
  `lib/ingestion/extract-server.ts`. New `npm run audit:extract`
  (route harness + safe-fetch suite, local servers only) added to
  `audit:security`. Stale name-based dependency exceptions removed.

- 2026-11-22 — PR 2 (testing & CI): `npm test` (`scripts/run-tests.mjs`) now
  compiles `lib/` and runs every self-test suite plus 6 deterministic harnesses,
  failing on any failed assertion, throw, load error, empty suite, or selftest
  file that nothing runs. `scripts/test-guard.cjs` deletes credential-shaped env
  vars and refuses non-loopback DNS/TCP/fetch for every test process. The four
  long-standing failures are fixed: three stale release pins (0048 head, 0049
  fix slot) and 105.25, which compared a real-clock deferral with a fixed date.
  Fixture timestamps meaning local times now use `lib/testing/local-time.ts`
  (fixed a Los Angeles crash in today/daily); far-from-UTC zones still fail in
  several suites and are listed as a tracked gap in docs/TESTING.md. New suites
  for `lib/reasoning` (42) and `lib/decision` (53), which had none. The
  migration rehearsal now requires PostgreSQL 16 and the REAL pgvector (exit 2
  = NOT RUN), validates function bodies, and refuses a stand-in. New
  `.github/workflows/ci.yml` (typecheck, lint, self-tests ×5 clocks/zones,
  audits, migration rehearsal, 30 browser smokes in 3 shards, route smoke) with
  no secrets and a read-only token. 30 browser smokes made portable
  (`CHROME`, `BASE`) and run via `npm run test:browser`. See docs/TESTING.md.

---

## BETA-EVIDENCE CANDIDATES (recorded LIFEOS-050C — none implemented)

The pre-beta gate found that several strategically important directions existed
only in conversation. They are written down here so they survive as text rather
than as memory, and so a future sprint can be judged against what was actually
intended.

**None of these is built. None is scheduled.** Each is gated on evidence from the
closed beta, not on enthusiasm. The discipline that matters: a direction earns
implementation when testers repeatedly hit its absence — not when it becomes
interesting to build.

### A. Protocol / Conditional Practice

Structure: **WHEN / IF [trigger] → [intended response]**.

Structurally distinct from Practice, whose `PracticeCadence` vocabulary is
`once | daily | weekly | occasional` — every member answers *how often*, and a
protocol has no frequency at all. Example: *"When my child is in a fight-or-flight
reaction, stay at least two arm's lengths away."* Forcing that into `occasional`
would record something the user did not mean, which is why `PracticeCandidate`
was left unmodified in LIFEOS-050B.

Possible future behavior: a Capture reading "when X happens, do Y" is *suggested*
as a Protocol, with the trigger and response extracted for confirmation.
**Automatic classification may be allowed; automatic adoption must not be.**

Likely shape: trigger · intended response · optional reason · provenance ·
lifecycle (active/paused/retired).

### B. Generic AI-output import / AI portability

Future intake of AI output produced elsewhere — ChatGPT, Claude, Gemini,
NotebookLM, Mindgrasp, and whatever follows.

**Strong preference for robust generic import first** — paste, Markdown, export
file — before any provider-specific API. Generic import covers every provider at
once, cannot break when a vendor changes an endpoint, and requires no OAuth.

Non-negotiable: imported AI output **retains external-AI provenance**. The
LIFEOS-050 segment model already represents mixed authorship (a conversation
interleaving the user's prompts with the model's replies) precisely so an
importer cannot flatten it into "the user's notes."

### C. Source verification

Future capability: take an imported or generated AI claim, check it against the
user's own original source, and report **supported / partially supported / not
found / uncertain**, with citations resolving to real source passages.

This is the natural endpoint of the provenance work: LIFEOS-050 established that
AI prose can never *be* evidence; verification asks whether it *agrees with*
evidence. The 049 retrieval layer and the citation model are the two pieces this
would build on.

### D. Provenance-aware universal retrieval

Queries should eventually distinguish four questions that are currently one:

- *What did the source say?*
- *What did I think?*
- *What did AI tell me?*
- *What have I learned about X?*

`groundingAuthority` already returns the two axes these need. **One knowledge
universe — no per-provider retrieval islands.** A connector that brings its own
private index defeats this before it starts, which is why the connector
principles below forbid it.

### E. Return / dormancy

`lib/insights/dormancy.ts` (`dormancyView`) is already a working primitive for
resurfacing material that has gone quiet. Observe whether beta users find value
in returning to dormant items **before** expanding it into a feature. The risk to
avoid is building a notification engine for a product whose whole premise is calm.

### F. Persistence scaling

Known future wall: the whole-state / localStorage architecture. Directions when
it becomes necessary — a smaller working set, IndexedDB or structured local
persistence, lazy/paginated loading, derived indexes held outside core state.

**Do not implement until real usage or a reliability failure forces it.** Beta
load (10–15 users) is far below the point where this matters, and rebuilding
persistence speculatively would put the durability guarantees at risk for no
present gain.

### G. Connector roadmap

**Restructured into two tracks (LIFEOS-052).** The Life Organization Gap Audit
found that **Google Calendar was absent from this list entirely** — the most
consequential omission in the roadmap for a product aiming at life organization,
because calendar is the only external system that reliably knows what is actually
happening to the user this week, and unlike email it carries almost no
unstructured private content.

**LIFE CONTEXT**

1. **Google Calendar — HIGH-VALUE LIFE-ORGANIZATION CANDIDATE. Not implemented.**
   Read relevant events, attach Conqify context (a preparation note, a question
   the user wanted to ask), never write and never rebuild the calendar. Highest
   life context per unit of privacy risk. Gated on the internal date/time model
   existing first: a calendar connector with nothing to attach to events is a
   read-only feed.
2. **Google Drive / Google Docs** — user-selected files only (insurance, forms,
   warranties, contracts).
3. **Contacts** — reference identities only, and only after a Person model exists.
4. **Gmail** — deferred. Highest privacy risk of any candidate, and its main value
   (commitments and follow-ups) is unbuildable until Person and dates exist.
   Never mailbox ingestion; only ever a narrow, user-selected-message workflow.

**KNOWLEDGE / LEARNING**

1. **Generic AI interoperability** (see B — the preferred first AI step)
2. **Readwise** — highlights (a deliberate non-goal in `UX_SPECIFICATION.md`;
   revisit only on repeated beta demand)
3. **Zotero**
4. **ChatGPT / Claude / Gemini import paths**
5. **NotebookLM / Mindgrasp** — only if stable APIs *and* beta demand justify it
6. **Scoped, read-only external-AI access (MCP-style)** — latest, most cautious

**Expected sequence** (from the Gap Audit): Notes / Capture front door →
minimal time model → Protocol + classification → Calendar read connector.

The original flat candidate list, preserved:

1. **Readwise** — highlights (noted as a deliberate non-goal in
   `UX_SPECIFICATION.md`; revisit only on repeated beta demand)
2. **Google Drive / Google Docs**
3. **Zotero**
4. **Generic AI interoperability** (see B — the preferred first step)
5. **ChatGPT / Claude / Gemini import paths**
6. **NotebookLM / Mindgrasp** — only if stable APIs *and* beta demand justify it
7. **Scoped, read-only external-AI access (MCP-style)** — latest, most cautious

Principles, which matter more than the list:

- **One index, not one per connector.** All imported material enters the same
  provenance-aware knowledge universe (see D).
- **Snapshot / manual import before live sync.** Sync multiplies failure modes
  and privacy surface; a file does not.
- **Least privilege.** Avoid broad mailbox or whole-Drive access; scope to what
  the user explicitly picks.
- **No unstable private APIs.** A connector built on an unpublished endpoint is a
  future outage with the founder's name on it.
- **Direct connectors require repeated beta demand plus stable API support** —
  both, not either.

### H. Capture → NextAction discoverability

The capability **exists and works**: `CaptureProcessor`'s `→ Next action` control
routes to `/actions?fromCapture=<id>`, `inheritFromCapture` pre-fills, and
`createActionFromCapture` stamps `sourceCaptureId`. It is absent only from
`convertCapture`'s conversion *menu*.

Track whether beta users **find** it. **Do not duplicate the conversion path** —
a second route to the same record is how two subtly different behaviors get born.
If testers reliably miss it, the fix is discoverability (a pointer from the
conversion menu), not a new target.

---

- **LIFEOS-051A — Large-book reading: the coverage walls (partial sprint, scoped).**
  The sprint premise was "remove the 600k extraction ceiling." The audit
  disproved it: **the binding constraint was somewhere else entirely, and it bit
  four times earlier.**

  Measured against the real shipped pipeline (synthetic books at ~1,800 chars per
  page, running `parseInput → assignPages → buildRetrievalChunks →
  buildDocumentParts`), there were **three** truncations stacked on each other,
  not one:

  1. **`MAX_PARTS_PER_RUN = 40` with `parts.slice(0, 40)`** — the whole-document
     synthesis took the FIRST 40 parts. At the measured ~0.5 parts/page this
     stopped covering a whole book at **81 pages**: a 300-page book was
     summarized from its first 27% and a 500-page book from its first 24%. This
     was the real ceiling, and it is the same first-N failure LIFEOS-049 fixed at
     the chunk level, still present one layer up.
  2. **The reduce stage `break`** — part summaries past
     `SYNTHESIS_CONTEXT_BUDGET` (7,000 chars) were silently discarded, so even
     within those 40 parts only the earliest summaries reached the final call.
  3. **`MAX_EXTRACT_CHARS = 600_000`** — ~333 pages of prose. A 500-page book
     lost its last third; a 1,000-page book lost two thirds.

  Fixes: `selectParts` samples **evenly across the whole work** (always keeping
  first and last, deterministic, in reading order) instead of taking the opening;
  `reduceToOne` folds summaries through **multiple levels** instead of dropping
  the tail; `MAX_PARTS_PER_RUN` raised 40 → 240 (~480 pages covered in full); and
  the extraction cap raised 600k → 4M and re-documented as a **resource** bound,
  so `MAX_PAGES = 1500` now binds first for any realistic book. Coverage is still
  reported honestly, and the note now says the sample is spread across the work
  rather than leaving "24%" to be misread as "the first 24%".

  Measured before → after, same fixtures (5 unique facts planted at 0/25/50/75/100%):

  | pages | facts ingested | facts reachable by whole-book synthesis |
  |---|---|---|
  | 100 | 5/5 → 5/5 | 4/5 → **5/5** |
  | 300 | 5/5 → 5/5 | 2/5 → **5/5** |
  | 500 | 3/5 → 5/5 | 1/5 → **5/5** |
  | 1000 | 2/5 → 5/5 | 1/5 → **3/5** (opening, three-quarter, **final**) |

  Compute was never the problem: parse, page assignment and chunking all run in
  **single-digit to ~26 milliseconds** even at 1,000 pages.

  **NOT done, and deliberately deferred to 051B** (the sprint's §2/§3/§4): the
  local working set. The entire store — every document's full text — is still one
  `JSON.stringify(state)` in one localStorage key. Measured: a 500-page book is
  **0.90 MB** of JSON, so roughly **5 such books fill a typical 5 MB quota**,
  and that quota is shared with everything else in LifeOS. The remote side is
  already normalized (`document_sections` / `document_passages` with row-level
  sync), so this is a LOCAL persistence problem only. Incremental page-by-page
  ingestion, normalized local source storage, an IndexedDB working set, lazy
  range loading and a migration for existing documents are all still open.

- **BETA-EVIDENCE CANDIDATE (F, updated) — persistence scaling is now measured,
  not theoretical.** The number to beat: **~5 books of 500 pages** before the
  local quota is the wall. This is the concrete trigger for the F entry above.

- **LIFEOS-052 — Notes, Topics & the Capture front door.** The first sprint of
  the life-organization track, and the smallest change that makes the daily loop
  close.

  **The problem, restated precisely.** `CONVERSION_TARGETS` offered eleven
  destinations for a processed capture — belief, concept, decision, research,
  dialogue, reflection, principle, framework, practice, project note, workspace
  note. **Every one was intellectual.** Searching the type system for a note
  entity returned `notes: string` as a *field* on ten records plus
  `ResearchNote` scoped inside a `ResearchProject`. So the product's own stated
  principle — *not every useful thought needs to become formal knowledge* — was
  **unimplementable**: every exit from Capture was a promotion.

  **What was built.** A `Note` primitive with deliberately **no status, no
  lifecycle, no confidence, and no epistemic standing** — those are exactly what
  make the formal records expensive to file into. `lib/notes/` holds pure
  helpers, topics, and a promotion planner shaped like `lib/inbox/conversion.ts`.
  Migration `0035_notes.sql` (RLS-protected, tombstone-compatible) plus adapter
  load/sync make notes real cross-device user data. Notes register with the
  **existing** command index rather than getting one of their own.

  **Topics are Workspaces — no new entity, no discriminator.** `Workspace` was
  already documented as grouping entities "around a project or life area". A
  `kind: "project" | "area"` field was considered and rejected: it would cost a
  schema/migration/sync change, force a distinction users must understand (the
  taxonomy bureaucracy the audit warned against), and require guessing a kind for
  every existing workspace — manufacturing structure from old data. Nothing
  forecloses adding it later; notes point at a workspace id either way.

  **Provenance held at the newest door.** `note` was already in the classifier's
  `USER_AUTHORED_KINDS`, so the risk was real: AI prose kept as a note reading
  back as the user's own thinking — the LIFEOS-050A hole arriving by a new route.
  `fromAiText` is stored on the note and carried from the capture's *classified*
  origin, and an attribution marker in the body still overrides structural
  authorship. Promotion classifies from the note rather than assuming, so an AI
  note promotes to a practice that reads back as `conqify_ai` (the LIFEOS-050B
  D-1 boundary).

  **The front door, regrouped not rebuilt.** Destinations now carry a
  `ConversionGroup`: `keep` (Note first), `context` (append to a project or
  workspace), and `formal` (the nine epistemic targets, behind one "Make it
  formal" disclosure). **Nothing was removed.** Next action is presented beside
  Note but is NOT a twelfth target — `NEXT_ACTION_ROUTE` points at the existing
  `/actions?fromCapture=` flow, following candidate H's explicit instruction that
  the fix is discoverability, not a second route to the same record.

  **Promotion is short on purpose.** Only Knowledge (concept), Practice, and
  Project note — each reusing a creator that already exists. "Question" was
  requested conditionally ("if such target currently exists") and **does not**:
  `Inquiry` is the output of a dialectical analysis run, with no simple
  question-creator to reuse, and inventing one to fill a menu slot would add the
  parallel implementation the module exists to avoid.

  **Two defects found and fixed while in the area:**

  1. **`STORE_DOMAINS` was silently discarding nine domains on restore.**
     `upgradeState` treats that list as an allow-list and drops anything missing
     from it, and it had not been updated since the execution/planning work: a
     user restoring a backup lost every **next action, daily review, action
     dependency, action template, planning assignment, focus session, maintenance
     event, duplicate candidate, and saved insight view**. Adding a tenth
     omission while editing that exact line was not defensible, so all nine were
     restored alongside `notes`. Strictly additive — data that was being thrown
     away now survives.
  2. **`returnSuggestion` excluded never-active records.** Records with no
     activity at all report `Infinity` days and were being filtered out — hiding
     exactly what a Return signal exists to surface. They are now included with
     their own true wording ("No recorded activity yet.") rather than a number.

  **Today gained one signal, not two.** The capture count was **already built**
  (`TodayInboxCard`, LIFEOS-035) — `captureInboxSignal` delegates to the same
  `queueCounts` rather than recounting, because two independent counts of one
  thing is how a UI starts contradicting itself. The genuinely missing piece was
  Return: `dormancyView` has been a working primitive since LIFEOS-039 but lived
  at `/insights/dormancy`, inside a menu of eighteen, so nothing ever came back.
  `TodayReturnCard` surfaces **one** item, always with its reason, dismissible,
  never a list. `RETURN_FORBIDDEN_WORDS` is asserted by tests so guilt language
  cannot creep in.

  **Release model advanced.** Head moved 0034 → 0035, so the reserved
  release-fix slot became `0036_v1_release_fix.sql`; `EXPECTED_MIGRATION_VERSION`,
  `RELEASE_MIGRATION_COUNT`, the checkpoint list, the rehearsal script and the
  release audit all moved together (57 public tables).

  Notes suite **90/90** new assertions; full regression **1382/1382** across 23
  suites. tsc/lint/build clean, `audit:security` PASS, `release:audit` 17/17.

  **Not built, deliberately:** dates, deadlines, recurrence, reminders, Protocol,
  Person, Event, Commitment, Calendar, any connector, AI classification,
  universal retrieval, nested topics, a rich editor, and the Reading working-set
  migration. Contextual note fields (project/workspace/research) were **not**
  migrated — they were never the same thing as a standalone Note, and
  manufacturing structure from old data was explicitly out of scope.

---

- **LIFEOS-053 — Minimal time model.** One field, and a careful account of why it
  is only one.

  **Audit finding that shaped the sprint.** Semantic dates already existed at
  every level of the hierarchy *except the one that matters daily*:
  `Goal.targetDate`, `Project.startDate` + `targetDate`, `Milestone.targetDate`.
  The **leaf** — `NextAction`, the thing a person actually does — had
  `deferredUntil`, `waitingSince` and `followUpDate` but **no due date**. So
  "call the dentist by Friday" was unrepresentable, and that job stayed with
  whatever reminders app the user already had.

  **Added: exactly one field.** `NextAction.dueDate?: DayKey` ("yyyy-mm-dd"),
  plus migration `0036_action_due_date.sql` (nullable `date` column, partial
  index, RLS unchanged) and `lib/actions/due.ts` — a pure classifier
  (overdue/today/tomorrow/soon/later/none), ordering, and summary.

  **Deliberately NOT added, each for a stated reason:**

  - **A start / "not before" date** — `deferredUntil` **already is one**. Adding
    a second would have created exactly the duplicate semantics the brief warned
    about. This was the single most useful audit finding.
  - **A due TIME.** Every named use case is a day ("by Friday", "before the
    15th", "expires next month"). A datetime needs a stored timezone to mean
    anything and drifts across travel and DST — it converts a deadline into a
    bug. Real appointments belong to the future Event layer.
  - **A recurrence engine.** Both existing recurrence concepts are
    **descriptive only** — `PracticeCadence` is a label, and
    `ActionTemplate.suggestedRecurrence` is documented as "a plain human
    description, never a schedule the system acts on". There is nothing to
    extend, and a half-built engine is precisely how duplicate actions get
    generated. Recurring responsibilities remain the largest known everyday gap.
  - **Dates on Notes.** Note = useful information; Action = something to do. A
    note with a deadline is a task wearing a disguise.
  - **New dates on Goals/Projects/Milestones** — they already have them.

  **Timezone: date-only means no shift is possible.** A due date is compared as a
  `DayKey` with the same local-date helpers Capture deferral and Daily Review
  already use. No `Date` instant is constructed to answer "is this overdue?", so
  nothing converts to UTC and back, and a deadline set on the 22nd is the 22nd in
  every timezone and across DST. Month, year, leap-day and both DST transitions
  are asserted.

  **Language.** "Was due Mon, Aug 10" — past tense, stated once, no day-count, no
  exclamation. `DUE_FORBIDDEN_WORDS` extends the Return ban from LIFEOS-052 and is
  test-asserted, including an explicit check that no "N days late" count is ever
  rendered. A deadline is the easiest place for a calm product to start nagging.

  **Return stays distinct from due.** Return says "this may be worth revisiting";
  a due date says "this needs attention by X". Dormant material never becomes
  fake overdue work — dormancy has no due date and cannot acquire one.

  **Today** gained one card: *Needs attention* (overdue + due today, together,
  because on a Tuesday morning they are the same question) and *Next 7 days*.
  Upcoming deliberately EXCLUDES today and overdue so it never restates Today.
  Waiting follow-ups keep surfacing through their existing path — not duplicated.

  Actions suite 62 → **123**; full regression **1443/1443** across 23 suites.
  Release head 0035 → 0036; reserved fix slot now `0037_v1_release_fix.sql`.

  **Confirmed not built:** notifications/reminders of any kind, Protocol,
  Calendar connector, Event, Person, Commitment, AI classification, date parsing
  from capture text, universal retrieval, persistence rewrite.

- **ROADMAP SEQUENCE — as recorded at LIFEOS-053 (HISTORICAL; superseded by the
  CURRENT ROADMAP SEQUENCE at the end of this file).** Kept for its finding, not
  its ordering — that ordering listed Protocol as upcoming, and Protocol has since
  shipped. The finding still holds: **Protocol is not recurrence** — a conditional
  trigger ("when X happens → do Y") has no cadence, and the time model added in
  053 deliberately gives it nothing to be confused with.

---

- **LIFEOS-054 — Protocols & deterministic capture classification.** Beta-evidence
  candidate A, built at last, plus the classifier that Note (LIFEOS-052) made safe.

  **Protocol is its own noun, and the reason is structural.** Every member of
  `PracticeCadence` — `once | daily | weekly | occasional` — answers *how often*.
  A protocol has **no frequency at all**; it has a **condition**. Filing "when my
  child is in a fight-or-flight reaction, give him physical space" as
  `occasional` records something the user never said. `practice_candidates` is
  untouched, no legacy practice was migrated, and historical intent was not
  inferred (§21). Fields: trigger · response · optional reason · status
  (active/paused/retired) · provenance · source capture. Migration
  `0037_protocols.sql`, RLS + tombstones.

  **Deliberately absent from Protocol:** cadence, due date, next-occurrence,
  schedule, trigger engine, notification — and **no streak, compliance rate, or
  success score**. A protocol is a remembered intention, not a behaviour to be
  graded. Today does **not** surface protocols: no reliable trigger detection
  exists, and a guessed trigger is worse than none.

  **The classifier is deterministic and pure.** `lib/capture/classify.ts` — no
  AI, no network, no state. Rule ORDER carries most of the correctness, and the
  two orderings that matter are counter-intuitive: a conditional *contains* an
  action verb ("when X, **call** Y"), and a waiting clause contains one too
  ("waiting for Sarah to **send**"), so protocol and waiting must both be tested
  **before** the action rule or every protocol misroutes. Informational markers
  beat imperatives, which is why "Recipe: buy chicken, simmer" stays a note.

  **Confidence means routing, never truth.** Three coarse bands
  (`high | likely | possible`), no percentage — fake precision invites trust the
  rules have not earned. Nothing computes belief confidence, psychological
  certainty, or importance; those would be judgments about the user's own
  thinking. Every suggestion carries a plain-language reason ("Uses a when →
  response pattern"), never a regex.

  **Restraint where it matters most.** "I think X" and "I believe X" classify as
  **Note**, not Belief — a declarative sentence is not evidence someone wants a
  belief recorded, and Belief stays an intentional promotion. Reflection is
  suggested only on **explicit** reflective language ("I've realized…") and never
  above `likely`. Project requires an outcome verb and is only ever `possible`,
  because a wrong Project costs far more than a wrong Note. Belief, Decision and
  Principle are **not suggestible types at all**.

  **Multi-intent is reported, not resolved.** Collapsing "call the dentist, and
  remember to give him space when he's overwhelmed" into one type would silently
  drop what the person said, so the capture is flagged and routed to the existing
  `planSplit` flow. No fragment is lost.

  **Question has no fake destination.** There is no simple question record —
  `Inquiry` is the output of a dialectical analysis run — so a question is offered
  as a Note and the UI says so plainly rather than pointing at something that
  does not exist.

  **Nothing is created automatically.** Even "Call the dentist" yields a
  proposal. Protocol trigger/response are **editable before the record exists**,
  so a machine's reading of a sentence never becomes the user's stated intention
  without their hands on it. Provenance travels with the capture's *classified*
  origin, so routing through the classifier cannot launder AI prose into an
  authored intention (LIFEOS-050A/050B).

  **Waiting reuses existing semantics** — classification extracts `waitingOn` and
  points at the existing action route; **no parallel waiting system**. Known
  limitation: setting waiting status is still a second step on the action page.

  Protocols suite **91** new assertions; full regression **1535/1535** across 24
  suites. Release head 0036 → 0037; reserved fix slot now `0038_v1_release_fix.sql`
  (58 tables). No date parsing was added — "Call dentist Friday" classifies as an
  action and the user sets Friday through the existing due-date control.

- **FUTURE VISUALIZATION LAYER (roadmap only — nothing implemented).** Potential
  representations: calendar, timeline, charts, relationship graphs. Potential
  inputs: actions, projects, notes, reading, practices, protocols, calendar
  events, connector data. **Principles, which matter more than the list:**
  visualizations explain the user's life rather than rate it; **no gamified life
  score, no fake wellness or productivity index**; factual views over judgments;
  connectors feed one shared data model rather than provider-specific dashboards;
  contextual visualization beats a dashboard wall. Nothing was built.

## CURRENT ROADMAP SEQUENCE (authoritative)

This block supersedes every earlier ROADMAP SEQUENCE note in this file. Earlier
blocks are kept for their sprint-specific findings, not for their ordering.
**Nothing below is implemented.**

**LIFE ORGANIZATION**

1. Notes / Capture front door — ✅ shipped (LIFEOS-052)
2. Minimal time model — ✅ shipped (LIFEOS-053)
3. Protocol + deterministic Capture classification — ✅ shipped (LIFEOS-054)
4. **Google Calendar read connector** — *the next high-value life connector.*
   Read relevant events and attach Conqify context; never write, never rebuild the
   calendar. Now genuinely ready: there are dates, notes and protocols for events
   to attach to.
5. Recurrence / recurring responsibilities — the largest remaining everyday gap.
   Both existing recurrence concepts (`PracticeCadence`,
   `ActionTemplate.suggestedRecurrence`) are DESCRIPTIVE only; there is no engine
   to extend, and a half-built one is how duplicate actions get generated.
6. Visualization architecture — see FUTURE VISUALIZATION LAYER above.

Later, and only on beta evidence: narrow Gmail (highest privacy risk of any
candidate), Drive / Docs, Contacts where justified, Return evolution, and
Person / Event / Commitment.

**KNOWLEDGE**

1. Reading / library scaling — the measured 051B wall: **~0.90 MB of JSON per
   500-page book, so roughly five such books approach a typical 5 MB localStorage
   quota.** The remote side is already normalized, so this is a LOCAL problem.
2. Generic AI portability / import — paste, Markdown, export file before any API
3. Source verification — supported / partially supported / not found / uncertain
4. Provenance-aware universal retrieval — one knowledge universe, no per-connector
   islands. Today the command palette indexes 27 record kinds while `RecordType`
   covers 9 knowledge-only types; unifying those two is this item.
5. Readwise
6. Zotero
7. Drive / Docs
8. NotebookLM / Mindgrasp — conditional on stable APIs *and* repeated demand
9. Scoped, read-only MCP-style AI access — last, and most cautious

**Connector principles (unchanged):** one index, not one per connector; snapshot /
manual import before live sync; least privilege; no unstable private APIs; direct
connectors require repeated beta demand **and** stable API support, both.

---

- **LIFEOS-055S — Public AI cost boundary (security repair, no features).**

  **The hole.** At public launch (`10cc1a5`), `POST /api/ai` accepted requests
  from the open internet and — with `ANTHROPIC_API_KEY` set — spent real money on
  them. **Nothing identified the caller.** `/api/embed` had the same shape for a
  paid embedding provider. Before this repair the abuse boundary was: *anyone who
  knew the URL could bill our Anthropic account, at ~1024–4096 max_tokens per
  request, with no cap on request count.* Only `MAX_INPUT_CHARS` bounded a single
  call; nothing bounded the number of calls.

  **The fix, and why it is not a parallel auth system.** It reuses the only
  identity Conqify has: the Supabase session the browser already holds. The
  client attaches its existing access token; the server validates it with
  `auth.getUser(jwt)` using the **public anon key**. No new credential, no new
  table, **no service-role key**, RLS untouched.

  **The policy that matters — auth is tied to the money, not the URL.**
  Authentication is required when, and only when, a request could actually spend:
  if no provider key is configured the route can only return deterministic mocks,
  so demanding a login there would break local development and signed-out use for
  no security gain. A rejected caller never reaches the provider. Every existing
  client already falls back to mocks on a non-OK response, so signed-out use
  degrades honestly rather than breaking.

  **Rate limiting, honestly bounded.** A small in-memory per-user bucket
  (60/min). Vercel runs many instances, so this is a **per-instance speed bump,
  not a distributed quota** — the real cost control is that every paid request
  now requires an account. A shared-state quota was deliberately not built.

  **Two things checked and deliberately NOT changed:**
  - **Model.** Default is `claude-sonnet-5` — current and valid. No evidence
    justified changing it, so it was left alone.
  - **Logging.** `[ai] task=… failed: …` interpolates only the task enum and an
    error string like `anthropic_401`. **No user text, no keys, no tokens** in
    logs or error responses. Verified, not assumed.

  **The `anthropic_401` was never a code defect.** It is Anthropic rejecting the
  credential — a wrong, expired, or malformed `ANTHROPIC_API_KEY` in Vercel. The
  code handled it correctly by degrading to mocks and saying so.

  **Stale audit found in passing.** `scripts/audit-auth.mjs` still enforced the
  closed-beta invariant `shouldCreateUser: false` and so failed against the
  intentional public-signup switch in PR #51. Updated to guard the CURRENT
  posture — public email self-registration allowed, **anonymous auth still
  forbidden**, no side doors — and to require `shouldCreateUser` be **explicit**,
  because the posture of a public auth surface should never be an accident.
  Public signup was not reverted.

  **Residual, documented not fixed:** `/api/extract` fetches user-supplied URLs
  and is unauthenticated. It bears no provider cost and is SSRF-guarded
  (protocol/localhost/private-range checks), so it was left outside this minimal
  repair — but it is an outbound fetcher on a public domain and should get an
  identity or IP bound if abuse appears.

---

- **LIFEOS-055T — Reading → Ask returned 401 for a signed-in user (live defect).**

  **Symptom.** Production logged `POST /api/ai → 401` while the user was visibly
  signed in and `ANTHROPIC_API_KEY` was correctly configured. The UI then said
  *"no AI key configured… Set ANTHROPIC_API_KEY"* — sending the founder to fix an
  environment variable that was already right.

  **Traced path (only one `/api/ai` call site exists).**
  `StudyPanel` → `askDocument` (`lib/reading/study.ts`) → `askQuestion`
  (`lib/aiClient.ts`) → `fetch("/api/ai", { headers: await authedJsonHeaders() })`.
  The 055S plumbing was present and correct; there is no Reading-specific direct
  fetch, no second Supabase client, and no storage-key mismatch —
  `getSupabaseClient()` is a single cached singleton with `persistSession: true`
  shared by `authStore`, `persistence`, and the token helper.

  **Root cause: the client sent an EXPIRED token.** `currentAccessToken()` asked
  for `getSession()` and forwarded whatever came back. A Supabase access token is
  a short-lived JWT (~1 hour) and `autoRefreshToken` only keeps it fresh while
  the tab is awake. A long-lived or backgrounded tab is therefore still *signed
  in* — email shown, sync working, `onAuthStateChange` never fired — while the
  stored access token is stale. The server correctly rejected it. **The server
  guard was right; the client was sending a dead credential.**

  **Repair.** `currentAccessToken()` now treats a token as usable only if it is
  actually still valid (`tokenIsFresh`, with a 60-second skew for clock drift and
  flight time) and refreshes exactly once when it is not. The server guard was
  NOT weakened, `/api/ai` did NOT become anonymous, and no service-role
  credential was introduced.

  **Second defect, same report: the fallback copy lied.** `mockAnswer` asserted
  *"no AI key configured"* for every failure — expired session, rate limit,
  provider outage, and genuinely-missing key alike. That copy is now
  cause-neutral, and `aiClient` classifies the actual failure
  (`auth | rate_limited | provider | offline`) so the Reader can say *"Sign in
  again — your session expired."* A message that names the wrong cause is worse
  than a vague one, because it sends someone to change a setting that was fine.

  **Durable lesson.** Attaching a token is not the same as attaching a *valid*
  token. Any future client that authenticates a cost-bearing call must check
  freshness, not merely presence.

- **LIFEOS-056 — The Living Constitution (implemented).**

  The normative layer: *what have I consciously adopted as part of how I intend
  to live?* Not a belief (what is true), not a practice (what is done), not a
  goal (what is wanted), not a protocol (a conditional intention), and never
  source authority or AI output. **No AI was added in this sprint.**

  **Route semantics corrected first.** `/constitution` rendered the Belief
  Ledger (`app/constitution/page.tsx` imported `Belief`, `affirmBelief`,
  `questionBelief`, `reviseBelief`). The ledger moved to `/beliefs` — 36 code
  references rewritten, nav, command palette, route inventory and release route
  list updated — and the Constitution now owns `/constitution`. No legacy
  redirect was kept: the repository showed no compatibility need, and the
  product is pre-public.

  **One new primitive, two tables.** `ConstitutionElement` with exactly four
  kinds — `purpose · value · principle · standard` — plus an append-only
  `ConstitutionRevision` log (migration `0038_constitution.sql`, 60 public
  tables). `principle` is shown as **"Guiding Principle"** so it is never
  confused with the knowledge-side `principles` table (0013), which organizes
  concepts rather than governing conduct. `boundary`, `rule`, `identity`,
  `aspiration`, `question` and `commitment` were deliberately NOT shipped; each
  has a named home (a boundary is a negatively-stated standard; a rule is a
  Protocol or a standard; a question is a Note; the rest await beta evidence).

  **`adoptedAt` is the load-bearing field.** `normalizeNewElement` can only ever
  produce a draft — there is no creation input that yields an adopted element,
  and a test asserts exactly that. Only `adoptConstitutionElement`, reached from
  an explicit "Add to Constitution", sets it. Adoption is also not authorship:
  `fromAiText` survives adoption, and `classifyOrigin` checks it *before*
  structural authorship, so machine prose kept as a constitutional statement is
  still read back as machine prose and can never ground a source claim.

  **Edit ≠ revise.** `classifyStatementChange` is a deterministic rule (same
  reasoning as the capture classifier: instant, free, offline, no model drifting
  between releases). A typo fix is an `edited`; a replaced meaningful word is a
  `revised`. It only ever SUGGESTS — the UI lets the author overrule it, because
  only they know whether a rewording changed what they meant. The bias is
  deliberate: mislabelling a revision as an edit silently loses history, so it
  fails toward keeping history.

  **Retire ≠ delete, enforced in the foreign keys.** Retiring keeps the row, the
  wording and the whole revision log. Deleting removes the element and
  **cascades its revisions** (`on delete cascade`), because a revision stores
  `previous_statement` — any other choice would leave sensitive wording behind
  and make it undeletable merely because history exists. `supersedes_id` uses
  `on delete set null`, so a successor is never orphaned and never dangles.
  Unrelated user writing is untouched, and the delete confirmation says so.

  **Relationships without a new island.** `linkedRefs: RecordRefLite[]` embedded
  on the element, plus the shared reader the pre-056 audit specified:
  `RecordKind` gained the life-side kinds, `GraphEdge` now carries `toKind` where
  the source knows it, and one declarative `REF_SOURCES` pass reads embedded
  reference fields. That closed the **pre-existing** Action/Note island as a side
  effect — `NextAction.linkedEntityRefs` and `Note.linkedEntityRefs` were
  storable and syncable but invisible to every graph consumer. No relationships
  table, no edge metadata, no graph rewrite, zero relationship migrations.

  **`excludeFromAi` shipped with the primitive**, not retrofitted. Audit finding:
  every AI call takes an explicit `text` argument built from Reading passages
  (`lib/reading/study.ts` → `askQuestion`); **no path assembles `StoreState` into
  an AI packet**, so a Constitution element cannot leak merely by existing in
  state. `aiVisibleElements` exists so the first path that ever wants one has an
  obviously-correct thing to call. An excluded element still lists, searches,
  graphs, versions and exports — exclusion is from AI, not from its own author.

  **Correction to the pre-056 risk note (R1).** That note claimed graph
  expansion was a meaningful performance risk. **Measurement disproved it:** on
  the 300× store `buildGraph` costs 1–7 ms of ~1000 ms (~0.6%), while
  `buildThemes` accounts for 88–92% and never touches the graph at all. Graph
  expansion is not a performance concern for this or any following sprint. The
  memory suite's sensitivity is `buildThemes` under container load, which remains
  out of scope.

  **Durable lesson.** The gate that makes "AI proposes; the user adopts" real is
  a *field*, not a UI convention. Because `adoptedAt` is unset by construction
  and settable from exactly one function, no future importer, promotion path, or
  AI surface can make something constitutional by accident — it would have to
  call the adopt action deliberately, which is exactly the act we want a human to
  perform.
- **LIFEOS-055U — A fresh visitor had no way to sign in (live defect).**

  **Symptom.** A first-ever Incognito load of `app.conqify.com` rendered no
  "Get started" button, no email field, and no error — just a header reading
  *"Saved locally."* Nothing indicated a fault. The founder had already proven
  this was **not** a missing environment variable: the shipped client bundle
  contained the correct Supabase project URL, a compiled anon key, and
  `isSupabaseConfigured()` folded to `true`.

  **Traced path.** `RootLayout` → `StoreHydrator` → `PersistenceBootstrap`
  (mounted, `app/layout.tsx`) → `initPersistence` → `getSupabaseClient()` →
  `onAuthStateChange` → `handleSession` → `applySession` → `AuthControl` /
  `SyncStatus`. Ruled out by inspection: a single cached Supabase singleton is
  shared by `authStore`, `persistence` and the token helper; there is no second
  client and no storage-key mismatch.

  **Root cause: the app waited for an event it never asked for.** In the
  *configured* path, `applySession()` was the only function that could clear
  `loading`, and it was reachable only from the `onAuthStateChange` callback.
  `getSession()` appeared nowhere in startup. So the entire signed-out UI hung
  on an `INITIAL_SESSION` event arriving — with no timeout, no fallback, and
  `void initPersistence(...)` swallowing any rejection. If that event was slow
  or never arrived, the store stayed at `configured: true, loading: true`
  forever; `AuthControl` renders `…` in exactly that state, so there was no
  sign-in control, and health stayed local — *"Saved locally."* That is the
  reported symptom exactly.

  **Repair (smallest that closes it).** Startup now registers the listener
  first, then **asks** for the session with `getSession()` under an 8-second
  timeout. `setAuthUnavailable()` ends `loading` without claiming to know the
  session, so a failed check renders the sign-in control *plus* an honest note
  instead of a silent dead end, and `PersistenceBootstrap` no longer discards a
  rejection. Because the same startup session can now arrive twice, exactly one
  of {`INITIAL_SESSION`, the explicit read} is allowed to drive adoption, and
  session handling is serialized — two overlapping `migrateOrAdopt` runs would
  race their `replaceState` calls. Public Early Access
  (`shouldCreateUser: true`) and the 055S/055T AI auth boundary are untouched.

  **Diagnostics.** `lib/security/auth-bootstrap.ts` records booleans and short
  opaque phase labels only (`supabaseConfigured`, `bootstrapStarted`,
  `listenerRegistered`, `initialSessionReceived`, `sessionPresent`,
  `resolvedByFallback`). `isSafeDiagnostic` rejects any failure string that is
  long, non-slug, or contains `@`, so no key, token, email or user content can
  reach a log.

  **Durable lesson.** A UI state that can only be exited by an inbound event is
  a hang waiting to happen. Startup must *request* what it needs, bound the
  wait, and have a state that means "we could not find out" — distinct from
  both "signed out" and "still checking."

- **LIFEOS-057 — Constitution in Practice (implemented).**

  The smallest deterministic bridge between *what I said matters* and *what
  Conqify has recorded*. **No AI, no migration, no new persisted domain.**

  **The durable distinction this sprint establishes.**

  - **CONSTITUTION** = what the user has consciously adopted.
  - **RECORDED LIFE** = what Conqify has evidence for.
  - **COMPARISON** = an observation over those two sets.
  - It is **not** a judgment of the person, and Conqify does not observe a life —
    only what was entered into Conqify.

  **Evidence is derived, never stored.** `buildConstitutionEvidence(state,
  element, range, { index })` projects an element against the existing activity
  index; `buildConstitutionEvidenceMap` projects many over ONE shared index.
  Nothing is persisted, so a stale number can never be shown as current — the
  rule `SavedInsightView` already follows. `EXPORT_DOMAINS` is unchanged.

  **Only explicit links count.** Evidence comes from `element.linkedRefs`. No
  text similarity, no keyword matching, no embeddings. A statement about family
  never acquires evidence because a note happens to mention family.

  **Honest instrumentation, disclosed.** `buildActivityIndex` emits timestamped
  events for actions, documents, sessions and captures — and **none at all** for
  practices, protocols or notes. For those, the only recorded facts are the
  record's own `createdAt`/`updatedAt`, reported as "Created"/"Updated" rather
  than as activity. `EVIDENCE_CAPABILITY` encodes the difference and the coverage
  line states it, so a zero against a protocol reads as *"Conqify records no
  ongoing activity for these"* rather than implying nothing happened.

  **Three permanently distinct situations, never collapsed.**

  | Situation | What is said |
  |---|---|
  | no links | "This element is not yet connected to records Conqify can use as evidence." |
  | links, nothing recorded | "No related activity was recorded in Conqify during this period." |
  | links with records | "N linked records. M recorded K entries during this period." |

  The first is the one that matters most: an element with no links is
  **unobservable, not unlived**. Saying "no activity" there would be the single
  most damaging sentence the feature could produce, and a test asserts it never
  appears.

  **The wording contract is code.** `lib/constitution/copy.ts` produces every
  user-facing sentence from counts and dates, and `FORBIDDEN_EVIDENCE_WORDS`
  bans two families for the same reason — moral verdicts ("neglected",
  "failing") judge the person, and disguised verdicts ("score", "adherence",
  "aligned") smuggle the same judgment in behind a number. A test generates 99
  real sentences across three elements x three windows and asserts none contains
  a forbidden word, no percentage, and no traffic-light colour.

  **Two observations kept separate** (they can differ): "you have not edited this
  element in N days" is about the Constitution; "no linked activity has been
  recorded in N days" is about the records. Merging them would state something
  neither fact supports.

  **Performance.** One activity index per page, threaded into every projection:
  60 elements x 8 links over a 500-action store costs 45 ms shared vs 88 ms
  rebuilding per element. The Constitution page itself computes nothing unless
  the user opens "Recorded life" — the document stays a document.

  **Product finding for beta.** The link picker excludes completed actions, so a
  finished action cannot be linked after the fact — evidence only accrues when
  the link precedes the work. Recorded as an observation, not fixed here.

  **Durable lesson.** The dangerous half of an observation is the sentence, not
  the number. Putting every sentence behind a tested contract is what keeps a
  comparison from quietly becoming a scoreboard — and the hardest case is
  absence, where the honest answer is about the product's blind spot rather than
  the person's life.

- **LIFEOS-058 — Life Architecture Interview & Constitution Builder (implemented).**
  The guided route into a Constitution for someone who does not already have one
  written: a calm, one-question-at-a-time interview that proposes wording, and
  a review screen where every proposal must be accepted, altered, shelved, or
  thrown away individually.

  **The durable chain, and the rule that it never collapses.** Each arrow below
  is a separate step on a separate surface, and no code path skips one:

      USER EXPERIENCE -> USER ANSWER -> AI INTERPRETATION -> PROPOSAL
        -> EXPLICIT HUMAN ADOPTION -> CONSTITUTION -> OPERATIONAL LINKS
        -> RECORDED LIFE

  Restated as the invariant the sprint was built around: an INTERVIEW ANSWER is
  not a Constitution, an AI SYNTHESIS is not a Constitution, and a PROPOSAL is
  not a Constitution. Only an explicit human adoption creates an element.

  **Zero migrations, deliberately.** In-flight session state lives in ONE
  browser-local key (`conqify.interview.v1`), outside `StoreState`: not synced,
  not exported, not in a backup, not in a tombstone ledger. These answers can
  contain religion, sexuality, addiction, money, trauma and family conflict, and
  an `interview_sessions` table would have put all of it on a server permanently
  in exchange for a convenience the browser already provides. The only durable
  artifacts are what the user chose: an adopted or kept-as-draft element, and —
  strictly opt-in — their answers saved as an ordinary Note. (This paragraph
  originally claimed sign-out took the interview with it. It did not; see
  LIFEOS-058A below, which made that true.)

  **Proposals never touch the store.** A proposal is session-local until the user
  acts. Dismiss writes nothing at all, because there was never anything there to
  remove. Adopt is `createConstitutionElement` followed by
  `adoptConstitutionElement` — the SAME single gate from 056, called from a click
  handler. No second adoption mechanism was written.

  **Adoption is not authorship, and editing a proposal is not either.**
  `updateConstitutionElement` clears `fromAiText` on any statement change,
  because for an element the user already owns, editing is authoring. On the
  proposal path the rule is stricter: `fromAiText` survives unless fewer than
  half the model's meaning-bearing words do, measured against the ORIGINAL
  wording so a chain of small edits cannot creep past it. Fixing one word in a
  sentence the model wrote must not launder it into user-authored provenance.
  The bias is the safe direction: over-attributing to the machine costs a label,
  under-attributing costs the product its central guarantee.

  **Four independent layers stop prompt injection**, so any one failing leaves
  the others standing: (1) source text is defused before packing, so it cannot
  emit the delimiters or headers that would forge a band boundary; (2) the output
  schema has no verbs — no field can express a state change; (3) the validator
  rejects instruction-shaped prose, unknown kinds, forbidden fields, invented
  answer ids, and source refs the user never attached; (4) the store gate is
  reachable only from a click. The adversarial tests assert the OUTCOME (nothing
  adopted), not that any single layer caught it.

  **The model gets less than the user does.** `aiVisibleElements` withholds every
  `excludeFromAi` element from the context, and the disclosure says how many were
  withheld — but the deterministic duplicate check runs locally over ALL active
  elements, including the hidden ones. So the user is warned they already have
  something similar while the model never learns that element exists.

  **Skipping means forgetting.** Skipping a section deletes the answers already
  given in it, and the context builder filters skipped domains a second time
  independently. A skip that left the answer in place, still sendable, would make
  the skip a lie.

  **Philosophy vs. operations.** `classifyStatement` routes conditional
  ("when X, I will Y") toward Protocol, errands toward Action, and quantified
  outcomes toward Goal — as an OFFER with the Constitution still available, never
  a block. A Constitution that fills up with to-dos is a document that expires.

  **Literal arithmetic only.** The feasibility check sums durations the user
  actually stated and counts, without estimating, the commitments that named
  none. "About 7 hours before sleep, meals, transportation, or other
  responsibilities" is a fact about sentences; "you lack discipline" is a verdict,
  and there is no feasibility score.

  **Cost.** Two call sites, both after a batch of answers: one follow-up call per
  completed domain, one synthesis at review. Never on keystroke, blur, timer, or
  in the background. Measured: ~682 tokens (short) to ~2,618 tokens (14 domains,
  40 stored elements); follow-up calls omit the Constitution entirely.

  **Validation.** Interview suite 255/255; full regression 2165/2165 across 26
  suites; integration 64/64; migration rehearsal 46/46 (unchanged — no new
  migration); founder browser smoke 49/49; failure-mode smoke 22/22 covering
  provider failure, malformed output, prompt-injected source text, and a skipped
  sensitive section.

  **Two defects the browser smoke caught that the unit tests could not.** The
  start button did nothing, because the disclosure branch also matched whenever
  the session was null; and interview position was an index into a derived,
  mutable queue, so "Back" could land on a question the user had never seen.
  Position is now tracked by question id. Both were invisible to pure tests
  because both were about a real sequence of clicks.

  **Durable lesson.** The safest place for sensitive data is nowhere. Asking
  "does this need to persist?" before "what table does this need?" turned a
  migration, a sync path, an export domain and a deletion story into one
  localStorage key — and made the privacy guarantee something a user can verify
  rather than something they have to trust.

- **LIFEOS-058A — Interview session privacy truthfulness hotfix (implemented).**
  Founder acceptance of the merged 058 found that its pre-consent disclosure told
  the user *"Signing out or clearing your data deletes them"* — and sign-out did
  not delete them. Every automated gate had passed.

  **How a green build shipped a false privacy promise.** The cleanup was real:
  `clearInterviewSession()` worked, and `clearState()` called it. But
  `clearState()` is reached only from `resetStore()`, and sign-out never goes
  near it — `handleSession(null)` deliberately keeps local data, because Conqify
  is local-first and the app must keep working signed out. So the sentence and
  the code were each defensible on their own, and nothing in the test suite
  joined them. The claim lived in JSX; the cleanup lived in a different module.

  **The seam: the ACTION, not the resulting state.** `authStore.signOut()` now
  calls `clearInterviewSession()`. That function has exactly one caller — the
  "Sign out" button — so it cannot fire for `INITIAL_SESSION`, a bootstrap
  timeout, a provider error, or simply loading the app signed out, all of which
  surface as the same null session. Hooking `handleSession(null)` would have
  deleted a signed-out person's interview the moment their own app loaded.

  **Cleanup runs before the provider call.** A privacy action must not be
  contingent on a network round-trip. The browser smoke proves the point by
  aborting the provider host: the answers are gone anyway.

  **Only the interview key.** Ordinary local data still survives sign-out —
  Notes, Constitution elements and Actions are asserted present afterwards. The
  interview is the one exception because it is scaffolding holding answers the
  user has not yet chosen to keep. Anything they DID keep is an ordinary record.

  **Copy is now code.** `lib/interview/disclosure.ts` holds the bullets and a
  `DELETION_PATHS` list pairing every path the copy names with the function that
  performs it, following `lib/constitution/copy.ts`. A test asserts the pairing,
  and that the exact original sentence would now fail. `"clearing your data"` is
  banned outright — no control is called that.

  **A second false statement, pre-dating 058.** `lib/privacy/retention.ts` said
  local device data stays "until you clear it or sign out". Corrected, with the
  interview's stricter policy stated as its own row rather than blurred into the
  general one.

  **A control that could not be reached.** `ResetLocalData` sat below `/beliefs`'
  empty-state early return, so someone who had only used the Constitution
  Builder — who therefore has no beliefs — could not reach the one general
  control that clears local data. It now renders in both branches. An empty
  belief ledger says nothing about whether there is local data to reset.

  **Validation.** Interview suite 290/290 (255 → 290, +35 privacy assertions);
  full regression 2200/2200 across 26 suites; integration 64/64; rehearsal 46/46
  (no migration); tsc clean; eslint 0 errors; build compiled; audit:security and
  release:audit PASS. Browser: 058A smoke 21/21 driving the REAL "Sign out"
  button, plus the four earlier suites re-run green (49/49, 22/22, 24/24, 18/18).
  Storage scanned end-to-end for a disposable phrase: zero occurrences.

  **Durable lesson.** A privacy promise is a claim about a code path, so it needs
  a test that traverses that path. Copy sitting in a component is unfalsifiable
  by construction — the fix was not better wording but moving the sentence
  somewhere a test could reach it, and pinning each promise to the function that
  keeps it.

- **LIFEOS-059 — Internal product review (analysis only, no product code).**
  The closed-beta evidence loop (PR #61) was built and then closed unmerged: it
  answered a question nobody was asking, because there are no external testers.
  Replaced with a review of the product itself, from three user lenses, against
  the code on `main`. Full findings in `INTERNAL_PRODUCT_REVIEW_059.md`.

  **Diagnosis.** Conqify is an excellent instrument for thinking about a life and
  a weak one for running it. Organization **2/4**, Understanding **3/4**,
  Guidance **2/4**. Understanding is overbuilt; Organization — specifically
  *intake* and *time* — is underbuilt. The data model for tasks is good; the path
  in and the vocabulary of *when* are not.

  **The evidence that settled it.** The capture classifier was executed against
  the ten torture-test sentences: 4 clean, 2 partial, **4 outright failures**,
  and three of the four failures are about time (`Dentist Tuesday at 2:30` and
  `Every Sunday refill my medication box` both degrade silently to notes). The
  classifier performs **no date extraction at all**, so `dueDate` exists and
  nothing populates it. Separately, 5 of 9 time cases are unrepresentable.

  **The centre-of-gravity finding.** "This is PKM pretending to be life
  management" is TRUE AS EXPERIENCED, FALSE AS BUILT. The life-management
  machinery exists — actions, dependencies, horizons, due handling — but the
  primary capture surface turns what you type into *belief proposals*, the badged
  inbox is the belief inbox, and Learn+Reflect+Thinking is 16 nav destinations
  against Work's 5. Getting a task in takes five steps through two different
  inboxes.

  **On the Constitution.** Keep it; stop putting it early. The mechanism is sound
  (adoption gated on `adoptedAt`, revisions preserved, references not duplicates)
  but it is setup-heavy and return-light: Today never mentions it, and Protocols
  are deliberately never surfaced, so both are write-only in daily practice. It
  is currently an onboarding gate; it should be an earned destination.

  **Next three sprints, all Organization.** (1) capture lands where it belongs —
  inline classification, one-tap confirm, deterministic date extraction, and
  plain Capture made local-only; (2) a model of time — an Event with a datetime
  and a recurrence rule materialising only the next occurrence, no calendar sync,
  no notifications; (3) who owes me what — broader waiting detection and a
  `waitingOnPerson` grouping string, explicitly not a People record.

  **Lessons carried forward from the closed PR, without its code.** Privacy
  claims belong where a test can hold them to behaviour. Evidence must stay
  strictly subordinate to product behaviour. Silent Constitution mutation is a
  stop-the-line invariant. Feedback must never silently become AI context.
  Local-first privacy remains the default.

  **Durable lesson.** Every noun in this product was justified when it was added
  and the total was never re-examined — 44 store domains, 40 nav destinations,
  three Inboxes, two Principles, three words for how you intend to behave. A
  well-documented codebase makes each local addition easy to defend, which is
  exactly what lets the global cost accumulate unchallenged. Sprint scope should
  occasionally be spent on subtraction.

- **LIFEOS-060 — Universal Capture 2.0 (the front door).**
  Repairs the intake bottleneck LIFEOS-059 measured. Zero migrations, zero new
  store domains, zero new life nouns.

  **Universal Capture is the front door.** The primary input used to send every
  capture to a model and answer *"N beliefs waiting in your Inbox"*, so an errand
  needed five more steps through two other inboxes to become a task. Now the
  deterministic pass runs inline on the capture surface and confirmation creates
  the records there. The browser smoke asserts the user never visits `/process`
  or `/inbox`.

  **Raw source must survive interpretation.** Three layers, kept apart: the RAW
  CAPTURE is persisted and never rewritten; the INTERPRETATION is transient and
  never persisted; LIFE RECORDS are created only on confirm. Persisting the
  interpretation was considered and rejected — a stored machine reading is a
  second account of the user's life that can drift from the first, and a pure
  function reproduces it exactly on demand. That decision is why this sprint
  needed no migration.

  **One capture may yield multiple records.** `decompose` splits on intent SHAPE
  rather than on type disagreement, which is what `detectMultiIntent` did — it
  saw one kind in "call the advisor, finish the dashboard, buy dog food" and
  collapsed three errands into one. The merge-back rule keeps it safe: a fragment
  stands alone only if it carries its own intent signal, so "Call Mom, Dad, and
  the dentist" stays one action. Over-splitting is worse than under-splitting,
  because a wrong split creates records the user must delete.

  **Authority belongs at mutation, not interpretation.** Read aggressively, write
  carefully. A guess costs nothing until it becomes a record, so authority scales
  with what a wrong write would cost: an errand is `auto_with_undo` and arrives
  pre-ticked, a Project or Protocol is `confirm`, and low confidence caps
  authority at `confirm` whatever the kind. Belief and Constitution are not in
  `CandidateKind` at all — this pipeline cannot write one by any path, including
  the AI path, because the type does not exist.

  **Deterministic first, AI escalation as needed.** `classifyCapture` was not
  replaced: every LIFEOS-059 failure was a missing CAPABILITY (dates, waiting
  phrasing, decomposition), not a wrong rule. The model is asked only when a
  substantial segment matched nothing, may propose only action/waiting/note,
  never sets a date, and is never pre-ticked. Context sent is the capture text
  plus project TITLES — asserted by a test that plants a note body and a belief
  in the store and checks neither reaches the payload.

  **Note is the safe fallback.** "Keep the whole thing as a note" is always
  present and never depends on interpretation having worked.

  **Unresolved time must remain explicit until Time Foundation.** The parser
  resolves a day or reports why it could not: `time_of_day`, `recurrence`,
  `month_only`, `vague`, `past`. "October" never becomes October 1st. "Every
  Sunday" never becomes one arbitrary Sunday — recurrence is matched BEFORE
  weekdays precisely so it cannot be. Where a day IS resolvable but the kind
  cannot hold it ("Dentist appointment Tuesday at 2:30" reads as a note), the
  date rides along, the UI says it is not being kept, and Action is one tap away.

  **Three defects found by running the pipeline rather than reasoning about it.**
  (1) "Finish the dashboard" fell through to Note — `ACTION_VERBS` had no
  completion verbs, the most common everyday errand shape. (2) "I want to learn
  Spanish" became an action titled "learn Spanish", which sits in Next forever;
  it now routes to Goal at `possible` confidence. (3) A note's editable text was
  its date-stripped title, so committing "Dentist appointment Tuesday at 2:30"
  would have stored it without "Tuesday" — a silent drop of exactly the kind §19
  forbids, introduced by the date-stripping meant to serve it.

  **An occasion is not a task (acceptance patch).** "I need to remember Mom's
  birthday" first shipped as an Action, which reproduced the LIFEOS-059 defect in
  a new place: an Action carries completion semantics and a birthday has none, so
  ticking it off is meaningless and leaving it open makes it permanent debris in
  Next. It now routes to a Note, unticked, reporting `occasion` as unresolved and
  saying plainly that timed events are not supported yet. No date is invented and
  no Event noun was added — the fix was to fail truthfully, not to build early.
  The rule fires on the occasion itself, not the word: "Call Mom on her birthday"
  is still an Action, because calling someone is a thing you finish.

  **Validation.** Capture suite 176/176; full regression 2376/2376 across 27
  suites; integration 64/64; browser smoke 57/57 (A–G) with no page errors;
  rehearsal 46/46 with no migration; interpretation 0.69ms worst case against a
  store of 200 projects / 2000 notes / 2000 actions.

  **Durable lesson.** The date-stripping that made titles clean is the same
  change that silently dropped a word from a note — a correctness feature and a
  data-loss bug in one edit, invisible to every unit test because both halves
  were individually right. What caught it was printing the actual output of all
  eleven torture sentences and reading them. Run the thing; do not reason about
  the thing.

- **LIFEOS-061 — Time foundation.** Conqify learns WHEN. Migration 0040 adds
  exactly two tables (`events`, `recurrence_completions`) and two nullable
  columns (`next_actions.due_time`, `.recurrence`). Head advanced 0039 → 0040.

  **Event ≠ Action.** An Action has completion semantics — you finish it, and
  finishing is the outcome. An Event has none: it happens, then it has happened.
  `events` has no status column, no `completed_at`, no checkbox anywhere in the
  UI, asserted by both the suite and the browser smoke. Event vs Action is
  decided by INTENT, never by the presence of a time: "Dinner with Mom Friday at
  7" happens, "Send Mom the form Friday at 7" is a step. Getting it wrong toward
  Action is the worse failure — it puts a checkbox on dinner.

  **Time of day ≠ due date alone.** `LocalTime` is `HH:mm`, 24-hour, validated —
  a WALL-CLOCK reading, never an instant. Chosen over minutes-since-midnight
  because it sorts lexicographically (Today orders a day with a string compare),
  is readable in a raw export, and invites no arithmetic that drifts toward
  timezone logic. `24:00` is rejected rather than normalised: it and `00:00` name
  different days. `dueTime` without `dueDate` is refused by a database CHECK, not
  merely by TypeScript.

  **Recurrence ≠ many future rows.** Occurrences are DERIVED from
  `(rule, anchor, completions)`; nothing writes a future row. Two devices compute
  the same value, so there is no materialization race, no dedupe pass, and no
  cleanup job — **purity provides the uniqueness guarantee**. What is persisted
  is what happened: one row per completion, `unique (action_id, occurrence_date)`.
  A weekly action creates 0 future rows, not 52.

  **Skipped, never clamped.** Monthly on the 31st SKIPS February and April.
  Yearly February 29 occurs only in leap years and never slides to the 28th.
  Clamping is the popular choice and it is a lie: it produces an obligation on a
  date the user never named.

  **A recurring source stays a source.** Completing one occurrence writes a
  completion row and NEVER sets the action to done. Stopping recurrence keeps all
  prior history and leaves an ordinary action carrying the one outstanding
  occurrence. Deleting the source deletes the history derived solely from it — a
  deliberate privacy position, stated in those words in the confirm copy, because
  autobiographical memory must never outrank a deletion.

  **Past events remain history.** No archive step, no status transition, no
  cleanup. A past event leaves Today by not matching today's date; that is the
  whole mechanism, and it is why it cannot be lost.

  **Malformed recurrence costs the schedule, never the record.** `readRule`
  returns null for anything malformed and NEVER repairs it — a guessed rule would
  replace the user's data with ours and then look like theirs. The event still
  loads and still appears on its own date. Sixteen hostile JSONB shapes are
  asserted not to throw anywhere.

  **Unsupported recurrence stays explicit.** "Twice a week" names a count with no
  days; "third Thursday" names a pattern the model cannot express. Both are
  refused with the user's own phrase quoted back, and the two failures are
  reported separately because they are different.

  **A defect the sprint's own copy nearly shipped.** With recurrence and timed
  events now representable, three strings still said they were not — including
  the LIFEOS-060 occasion label. A false apology beside a working feature is the
  same class of defect as a false promise, and only running the OLD smoke against
  the new build caught it.

  **Performance.** The first implementation filtered the whole completion list
  once per source: 280ms at 1000 sources / 12,000 completions, a global
  historical scan per source. Indexing completions once brought it to 11.3ms.

  **Validation.** Time suite 157/157; capture 178/178; full regression 2535/2536
  across 28 suites; integration 64/64; migration rehearsal 63/63 including 17 new
  0040 checks against real Postgres; browser smoke 44/44 (061) and 57/57 (060).
  The single failure is a pre-existing marginal wall-clock budget in the memory
  suite (1575ms vs 1500ms) that fails identically on unmodified main; it was not
  weakened.

  **Durable lesson.** A capability landing does not just add code — it invalidates
  every sentence that apologised for its absence. Search for the old apology as
  deliberately as you write the new feature.

- **LIFEOS-062 — Today Intelligence.** Today becomes a restrained command center.
  Zero migrations, zero new store domains, zero new nouns.

  **Today is a projection, not storage.** `buildTodayIndexes` runs once and
  `buildTodayView` reads it; every section renders from that single object. The
  audit found `buildActivityIndex` running TWICE per render (Return card and
  Insights card) with each card deriving its own slice — the shape that makes a
  page slow without any one card being slow. Not one new scanner was written:
  `buildActivityIndex`, `buildBlocksMap`, `buildBlockedByMap`, `completionIndex`,
  `eventsOnDay`, `assignmentFor`, `returnSuggestion` and the whole of
  `lib/actions/due.ts` are composed, not replaced.

  **Suggested Next is derived, never persisted.** No id, no record, no store
  domain. Completing it changes state, the store re-renders, and the
  recommendation is recomputed from scratch — there is no cached suggestion to go
  stale. Acting on it does not make it user-authored.

  **Recommendations require an explanation.** `reasons` is never empty. If the
  best candidate has no grounding fact, the function returns `NO_STANDOUT`
  verbatim rather than a filler suggestion. A recommendation with nothing to say
  for itself is indistinguishable from a guess.

  **One recommendation, or none — never a ranking wall.** A leaderboard of five
  is a second decision problem handed back to someone who opened the app because
  they had one already.

  **Observable urgency ≠ inferred importance.** The ordering is lexicographic —
  nine yes/no facts compared in sequence, first difference wins — not a weighted
  sum. `urgency * 0.37 + importance * 0.22` is a number nobody can defend and
  nobody can explain. Overdue, due-today, follow-up-due, returned-today,
  blocks-other, due-soon, planned-today, fits-before-event, then a stable
  tie-breaker. **There is no priority rule at all:** `NextAction` has none, and
  inheriting a Project's priority would let the ordering claim the user
  prioritised THIS action when what they prioritised was its container.

  **Waiting ≠ actionable. Blocked ≠ executable.** Both are excluded from
  recommendation for the same reason — neither can be started, and telling
  someone to do something they cannot do is worse than saying nothing. A blocked
  item's BLOCKER is recommended instead; a waiting item surfaces in Waiting with
  its follow-up flagged.

  **Size claims only where the user sized it.** An explicitly `large` action is
  not recommended into a 20-minute gap; an UNSIZED action makes no duration claim
  in either direction rather than being guessed at.

  **A genuine tie yields no recommendation.** The stable tie-breaker exists to
  make the ORDER deterministic, not to manufacture a reason. When it is the only
  thing separating two candidates, Today says nothing.

  **No data ≠ no life activity.** `COVERAGE_NOTE` states that Today reflects what
  was RECORDED. `FORBIDDEN_TODAY_WORDS` is asserted against every string the
  projection produces and in the browser against the whole page.

  **The Constitution is context, never rank.** An ADOPTED element that EXPLICITLY
  links to an action contributes one sentence. It is never compared, weighted, or
  used to order anything — a draft element contributes nothing, and a link never
  outranks an observable fact.

  **Three defects the rewrite introduced and the old smokes caught.** (1) The
  page kept its own `empty` check and rendered a competing "Nothing here yet"
  panel that always won, so the capture-focused empty state could never appear.
  (2) An undated action captured thirty seconds ago had nowhere to land — not
  due, not planned, not blocked — so `alsoToday` was added, bounded to
  in-progress / planned-today / created-today so it can never become a backlog
  dump. (3) The rewrite dropped the recurring-event schedule label, so a standing
  meeting looked like a one-off. All three were found by re-running the LIFEOS-060
  and LIFEOS-061 smokes against the new page, not by the new tests.

  **Validation.** Today suite 92/92; full regression 2627/2628 across 29 suites;
  integration 64/64; browser smoke 46/46 (062), 44/44 (061), 57/57 (060);
  rehearsal 63/63 with NO migration; Today at 1000 actions / 500 events / 500
  recurrence sources / 100 projects: indexes 3.4ms, view 12.3ms, total 14.5ms.
  The single failure is the pre-existing marginal memory wall-clock budget that
  fails identically on unmodified main; it was not weakened.

  **Durable lesson.** Replacing four cards with one projection is a rewrite, and
  a rewrite silently drops behaviour that no new test knows to look for. The
  previous sprints' browser smokes were the only thing that noticed.

- **LIFEOS-063 — Executive Loop Acceptance (dogfood + review).** An acceptance
  sprint, not a feature sprint. Question: does the CAPTURE → UNDERSTAND →
  UNDERSTAND WHEN → SURFACE TODAY → ACT → RECOMPUTE loop built by 060/061/062
  actually reduce the work of running a day? Verdict: **partially accepted — the
  loop holds, it has no memory.** Full findings in
  `EXECUTIVE_LOOP_ACCEPTANCE_063.md`.

  **Method: a deterministic seven-day replay through the real pipeline.**
  `lib/dogfood/{scenario,replay,ops}.ts` runs a scripted week through
  `interpret → toCommitCandidate → commitCapture → buildTodayIndexes →
  buildTodayView → recommendNextAction`. Nothing is simulated; `ops.ts` is a thin
  adapter onto the real store functions. **No telemetry was added** — no beta
  event system, no analytics, no logger, no new domain, no new route. This is a
  developer-only fixture no running code path reads.

  **`realDogfoodOps()` throws in a browser.** The replay wipes the store, and in
  a browser that store holds a real person's life. A comment is a convention; a
  throw is a fence. The selftest exercises the throw rather than describing it.

  **Two clocks, and the discipline that came out of it.** Three behaviours read a
  stored timestamp rather than the day being asked about — `alsoToday`
  (`createdAt`), `waitingDays` (`waitingSince`), and a recurring action's
  occurrence anchor (`dueDate ?? createdAt`). A fixed-date fixture makes all
  three look broken. So the replay takes an `anchor` and runs twice: fixed week
  (deterministic dates) and live anchor (clocks agree). **Anything that fails
  under both is a product finding; anything that fails only under the fixed week
  is the fixture.** Two suspected defects were caught by that rule and NOT
  reported — a recurring action stopping to a date five months out, and a wait
  reporting "0 days".

  **What the week measured.** 58 interactions across seven days; **9 (16%)**
  anywhere other than Capture and Today; Today needed **zero** interactions to be
  correct on any day. Suggested Next scored 10/10 against §21's cases. The quiet
  day rendered no sections and manufactured no suggestion. Capture scored 1/2:
  four of eight §19 shapes reach useful state in three interactions with no
  taxonomy knowledge; four require a filing decision.

  **Three defects found by running it, all invisible to 2627 unit assertions.**
  (1) `/today` kept a SECOND "You're all caught up. Nothing is waiting on you
  right now" panel, gated only on the legacy knowledge collections, so it fired
  while the page listed three overdue actions and a due follow-up — the same
  defect LIFEOS-062 fixed at the other end of the page. (2) `setActionDueTime`
  refused any time without a `dueDate`, and a recurring action deliberately has
  none, so "every day at 8" displayed 08:00 on the confirmation screen and stored
  nothing. (3) `extractRecurrence` returned `null` — not `unsupported` — for
  "every weekday", so unlike every other unrepresentable phrase it produced no
  disclosure and the event collapsed to one arbitrary day.

  **Repairs (§30 only): local, no migration, no domain, no new noun.** Deleted
  the duplicate empty-state panel; let a recurrence rule name the day a `dueTime`
  needs (`setActionDueTime` accepts a due date OR a rule, `commitCapture` sets
  recurrence first, Today renders the time on a recurring row); reported
  weekday/weekend recurrence as `unsupported_pattern` instead of swallowing it
  (**weekday-set support itself was NOT added** — that is capability, deferred);
  and stripped the preposition that governed a resolved date, so titles stopped
  reading "Return the library books by".

  **Known gaps are asserted, not just written down.** `lib/dogfood/selftest.ts`
  §5 pins the limitations the report documents and this sprint deliberately did
  not fix — "Replace…" is a note, "Dentist Thursday at 2:30" is a note, a leading
  "Still " defeats waiting detection, `waitingOn` swallows the object. Each fails
  the day the gap closes, which is the only way a documented limitation stays
  true once someone touches the parser.

  **The diagnosis.** 060/061/062 were the right three sprints. The product's
  remaining problem is not that it does not understand — it is that it does not
  REMEMBER and does not let you CHANGE YOUR MIND. It hears "I need to" and cannot
  hear "I did", "I didn't", or "move it". `buildInsightTimeline` returned **0
  entries** for a week containing 52 activity events, because it indexes
  knowledge records, not a lived week. Conqify has a present tense and no past
  tense.

  **Next three sprints, chosen from the evidence:** (1) Week in Review — a
  read-only narrative projection over the activity index, needing **no new
  persisted data**; (2) Temporal editing — rescheduling as language, the
  highest-frequency single cause of leaving; (3) Capture coverage II —
  appointments, completions, waiting phrasing. Calendar sync is the right FOURTH
  sprint: the Event model is three fields and a richer recurrence vocabulary
  short of connector-ready, and both calendar departures were caused by capture
  failures rather than by the missing connector.

  **Validation.** Full regression **2709/2709 across 30 suites** (dogfood 81/81);
  integration 64/64; browser smokes 30/30 (063), 46/46 (062), 43/44 (061 — the
  one failure is a clock-dependent assertion whose latest seeded event is 14:30,
  and it fails identically on unmodified main), 57/57 (060); rehearsal 63/63 with
  **no migration**; tsc clean; eslint 0 errors (2 pre-existing warnings); build
  compiled; audit:security PASS; release:audit PASS 17/17.

  **Durable lesson.** Printing real pipeline output found three defects; a second
  pass asking "and WHY is that wrong?" removed two false ones before they reached
  the report. Running the thing is necessary and not sufficient — explaining the
  output is the other half.

- **LIFEOS-064 — Week in Review (autobiographical memory, read-only).** The gap
  LIFEOS-063 named — *"Conqify has a present tense and no past tense"* — closed
  as a **projection**, not a store. `buildAutobiographicalTimeline(state, range)`
  and `buildWeekReview(state, rangeKind)` in `lib/memory/week.ts`, surfaced on
  `/memory`. **Zero migrations. Zero new store domains. Zero new nav
  destinations. Zero new user-facing nouns. No AI.**

  **Confirmed principles.**
  - *Autobiographical memory is a projection over recorded life.* Deriving it
    rather than storing it means deleting a source removes its memory for free,
    editing one updates it for free, and a derived sentence can never be
    mistaken for something the user wrote. All three are asserted.
  - *Created ≠ completed.* Separate kinds, never merged, never summed. Ten
    actions created and never touched appear in Added and in nothing else.
  - *Scheduled ≠ attended.* The kind is `event_scheduled`; there is no
    `event_happened`, because no attendance field exists anywhere in the schema.
    The section is headed "On the calendar" and states the limitation.
  - *Touched ≠ progressed.* `Project` carries `createdAt`/`updatedAt` and **no
    history at all**, so a project line counts dated linked records and the
    section says Conqify keeps no history of project changes.
  - *Derived memory ≠ user authorship.* Every line carries the provenance of its
    source; a note with `fromAiText` is recorded in the timeline but never
    presented under "In your own words".
  - *No record ≠ nothing happened.* The empty state says nothing was **recorded**,
    and `FORBIDDEN_REVIEW_WORDS` is asserted against everything the product
    writes — but never against the user's own text.
  - *Week review works with no AI, offline, with no key, transmitting nothing.*

  **The §4 evidence audit, which decided the architecture.** `buildActivityIndex`
  already flattens action and capture history — including `action_completed`,
  `action_deferred` (with its target day) and `action_waiting` (with the person).
  So **§12's open question resolved positively: the deferral transition IS
  recorded**, and "deferred this week" is a fact rather than a guess from the
  current `deferredUntil`. What the index does NOT carry: **events, notes and
  projects — zero entries for all three**, because it predates LIFEOS-060 and
  -061. Those are read directly here rather than added to the shared index,
  because extending it would change what `dormancyView`, `periodSummary` and
  Today's Return card consider a record.

  **Recurring completions are distinguished by their detail.** `completeOccurrence`
  writes a `completed` history entry whose `detail` is the OCCURRENCE DATE.
  Reading it as an ordinary completion would claim a standing responsibility had
  ended; the timeline splits `recurring_completion` from `completed_action` on
  exactly that field.

  **Two bugs found by printing real output rather than reasoning about it.**
  (1) The deterministic summary counted `added`, which is CAPPED for readability
  — so the headline number would silently become "added 12 actions" for a week
  with thirty. It now counts the timeline; the section is a bounded view, the
  sentence is the fact. (2) Current state leaked into past ranges: a wait that
  began after the period, and actions created after it, both appeared under
  "last week". Both are now filtered by the range end, and the residue — status
  is *current* status — is stated as a limitation rather than silently wrong.

  **Language rules apply to the product, not the person.** The torture week
  deliberately contains a user reflection reading *"Good week for sleep."* The
  review must neither adopt that language itself nor censor the user for using
  it, and the browser smoke asserts both halves.

  **Product-claim retest (LIFEOS-063 §28).** *"What happened this week?"*
  **FAIL → PASS**. *"What did I accomplish?"*, *"What remains open?"*, *"What am
  I waiting on?"* all **PASS**. *"What changed?"* stays **PARTIAL**: additions,
  deferrals, completions and new waits are reported; what an edit changed is not,
  because notes and projects carry no edit log.

  **Validation.** Full regression **2799/2799 across 31 suites** (week review
  90/90, dogfood 81/81); integration 64/64; browser smokes 58/58 (064), 30/30
  (063), 46/46 (062), 43/44 (061 — the same clock-dependent assertion that fails
  identically on unmodified main), 57/57 (060); rehearsal 63/63 with **no
  migration**; tsc clean; eslint 0 errors; build compiled; audit:security PASS;
  release:audit PASS 17/17. Performance at a year of data (1096 actions, 183
  events, 183 notes, 100 projects): index 2.0ms, one week **2.6ms**, one year
  3.7ms for 2249 autobiographical events.

  **Durable lesson.** A summary sentence and the section beneath it must be
  computed from different things: the section is bounded for readability, the
  sentence is the fact. Counting the rendered list is how a headline number
  quietly becomes a cap.

- **LIFEOS-065 — Temporal Editing.** "The dentist moved to Friday at 3" now
  changes the dentist appointment. Natural-language editing of existing Actions
  and Events, through Universal Capture, with an explicit change-confirmation
  state before anything is written. **Zero migrations. Zero new store domains.
  Zero new update APIs. Zero new user-facing nouns.**

  **Confirmed principles.**
  - *Update intent ≠ create intent.* Detection requires BOTH an edit verb AND a
    schedule, so "move the sofa to the garage" stays an ordinary capture while
    "move the dentist to Friday" does not. Getting this wrong in the create
    direction leaves the user with two dentist appointments.
  - *Ambiguous target ≠ silent mutation.* Two records matching means two rows,
    no default selection, and no Confirm button until one is chosen. There is no
    code path that can pick the newer one.
  - *Reschedule ≠ duplicate.* Every torture case asserts the record COUNT before
    and after, and that the id is unchanged.
  - *dueDate ≠ defer.* "Move the deadline to tomorrow" changes what is owed;
    "come back to this tomorrow" hides it and leaves the due date alone.
  - *Occurrence ≠ series.* LIFEOS-061 has no recurrence exceptions, so
    "Tuesday's staff meeting" is refused with an explanation rather than
    silently changing every Tuesday.
  - *Completed history ≠ editable future plan.* A completed action is blocked,
    not reopened, and recurring completions are never touched.
  - *Mutation authority belongs AFTER target resolution.* The dispatcher takes a
    resolved target and re-checks the refusal itself; a guard that lives only in
    the UI is not a guard.
  - *Week Review must not claim edit history it does not have.*

  **The §4 audit answered the architecture: no new update API.** Every operation
  maps onto a setter that already enforces its own invariants — `setActionDueDate`,
  `setActionDueTime` (a time needs a day), `setActionRecurrence` (the rule must
  parse), `stopActionRecurrence` (history preserved), `deferAction` (writes the
  transition), `updateEvent` (valid time range), `deleteEvent`. The single
  extension was letting `updateEvent` accept `recurrence` rather than adding a
  second event-recurrence setter.

  **Event has no cancellation state, and "cancel" is not mapped onto delete.**
  `LifeEvent` has no status; only `deleteEvent` exists. So cancelling names the
  consequence in those words — *"removing it deletes it, and it won't appear in
  your history"* — and the destructive apply requires an explicit flag the UI
  passes only from a button labelled "Delete it".

  **The AI never mutates, and its answer is validated against what it was given.**
  An invented record id, an operation outside the enum, a malformed date or time,
  or an operation with nothing to apply are all discarded rather than coerced.
  The escalation context carries titles, dates, times, type and a project title —
  **1061 bytes for 12 candidates** — and no note body, description, reflection,
  belief or Constitution element. Completed actions are not even offered.

  **Five defects found by running the 14 torture cases before writing any UI.**
  (1) `decompose` did not split "I didn't work out today. Move it to tomorrow.",
  so the referent was never found — fixed with a sentence-boundary split plus a
  referent extractor that strips subject, negation and day. (2) "work out" did
  not match "Workout" — fixed with whitespace-collapsed comparison on both
  sides, which can merge words but never substitute them. (3) "Make the paper
  due Monday" searched for a record called "paper due". (4) "Move the staff
  meeting from Tuesday to Wednesday" proposed *Every Tuesday → Every Tuesday*,
  because the generic date parser takes the FIRST weekday and only the second is
  the instruction. (5) "Come back to the assignment tomorrow" was not recognised
  as an edit at all and would have created a duplicate.

  **Week Review consequence.** `setActionDueDate` already appends a `due_set`
  history entry carrying the new day, so a rescheduled ACTION is now reported in
  the week's "what changed?". A rescheduled EVENT is not, because `LifeEvent`
  has no history at all — the review states that asymmetry rather than smoothing
  it, and "what changed?" stays PARTIAL for exactly that reason.

  **Validation.** Full regression **2918/2918 across 32 suites** (temporal
  editing 119/119); integration 64/64; browser smokes 45/45 (065), 58/58 (064),
  30/30 (063), 46/46 (062), 43/44 (061 — the same clock-dependent assertion that
  fails identically on unmodified main), 57/57 (060); rehearsal 63/63 with **no
  migration**; tsc clean; eslint 0 errors; build compiled; audit:security PASS;
  release:audit PASS 17/17. Performance at 1000 actions / 500 events / 100
  projects: rejecting a capture 0.00ms, one edit **1.85ms**, two edits 3.09ms.

  **Durable lesson.** A detector for mutations needs a NEGATIVE test suite
  before it needs a positive one. Half of this sprint's assertions are changes
  that must not happen, and three of the five defects above were only visible
  because the torture cases were run before any UI existed to make them look
  plausible.

- **LIFEOS-066 — Capture Coverage II.** Ordinary people should not have to
  phrase life in Conqify's dialect. Seven language gaps the LIFEOS-063 dogfood
  proved, closed without redesigning Universal Capture and without adding a
  single record type. **Zero migrations. Zero new store domains. Zero new
  user-facing nouns.**

  **Confirmed principles.**
  - *Expand understanding without expanding ontology.* Every gap was a PARSER
    gap. Nothing here was solved by inventing a record type, and the one new
    concept — a completion — is an operation on an Action that already exists.
  - *Completion is an UPDATE, never a creation.* There is deliberately no path
    that makes an Action called "finished deployment" in order to tick it. A
    completion the user never had is history they never lived.
  - *Strong shapes may ask; weak shapes must earn it.* "I finished the X" opens
    the panel even when nothing matches, because the user should be told nothing
    was ticked. "Called the dentist" only speaks when it names something open —
    most past-tense sentences in a capture box are just notes about the day.
  - *Not-done is not the inverse of done.* "I didn't work out today" is a fact
    about a day: no completion, no reschedule, no flag, no streak, no moral
    language. It becomes a note that says what did not change.
  - *A narrow heuristic is the point, not a limitation.* An appointment head
    plus a CLOCK is an Event; the same words without a time are a note. "Dentist
    Thursday at 2:30" happens; "Dentist Thursday" is a reminder to ring them.
  - *The word alone decides nothing.* "Remember to X" is the errand X; "Remember
    Mom's birthday" is an occasion; "Remember to give him space when he gets
    overwhelmed" is a conditional and keeps its protocol shape.
  - *Confidence hides a hedge; it must not hide a disclosure.* See below.

  **One panel, one dispatcher.** `complete` was added to LIFEOS-065's
  `EditOperation` enum rather than given a mutation surface of its own, so it
  inherits `matchEditTargets`, `authorityFor`, `ChangeConfirm` and
  `applyTemporalEdit` unchanged — including "no recency tie-breaker": two open
  actions called "Proposal" means two rows and a question, exactly as it does
  for a reschedule. A wrong completion is worse than a wrong date change,
  because the item simply stops appearing.

  **A bounded morphology table, never a stemmer.** Suffix-stripping turns "need"
  into "ne" and "red" into "r", silently, and then matches titles that share the
  mangled prefix. `lib/capture/morphology.ts` writes out every past/base pair and
  lives in its own module because `decompose` needs it to know where to CUT and
  `completion` needs it to know what a sentence is ABOUT — importing one from the
  other would be a cycle, and two copies would drift.

  **Six defects found by printing real pipeline output before writing any UI.**
  (1) `cleanObject` required leading whitespace before a trailing day word, so
  "Worked out this morning" searched for "morning". (2) A weak past-tense shape
  surfaced already-completed matches, opening a panel to announce that nothing
  would happen. (3) The missed-work object kept its verb, so "I didn't finish
  the proposal" never found "Proposal". (4) `decompose` could not cut on a
  past-tense verb, so "Called the dentist and booked a haircut for Friday at 3"
  was one note that reported a completion and lost an appointment. (5)
  `stripResolvedTemporal` left a dangling copula — "Mom's birthday is" — on every
  occasion Event. (6) `looksLikeMissed` did not accept "never got around to".

  **The one the SMOKE found, which the selftests could not.** The missed-work
  explanation was computed correctly and never rendered: `reason` is hidden when
  confidence is high, and the routing here is certain. So the sentence a user
  most needs to read — *"Nothing was marked complete and nothing was
  rescheduled"* — was invisible on screen while 132 assertions passed. Fixed
  with an explicit `disclosure` field rendered unconditionally, the same way an
  unstorable date already is. **Confidence is a hedge about ROUTING; a statement
  about what did not happen is not a hedge and must not share its visibility.**

  **§32 gap transitions, documented rather than deleted.** Four LIFEOS-063
  limitation assertions went red, which is what they were written to do. None was
  removed or weakened: each was rewritten as the affirmative assertion of the
  behaviour that replaced it, keeping its FR number so the friction ledger and
  the test still point at each other — FR-4 (errand verbs), FR-5 (bare
  appointments), FR-6 (leading "Still"), FR-12 (`waitingOn` swallowing its
  object). FR-10 is untouched and still fails-on-close. The dogfood replay's
  escape-hatch count dropped 3 → 1, and the remaining one is asserted exactly so
  a future sprint closing it turns red the same way.

  **Capture acceptance re-scored on the UNCHANGED §19 rubric: 1 → 2.** Six of
  eight probe shapes now reach useful saved state in three interactions with no
  taxonomy decision, up from four. B — *"Dentist Thursday at 2:30"*, which 063
  called "among the most common things anyone types into a life-management app"
  — went from a Note with its date disclosed and then dropped, to an Event with
  the date AND the time. F and G still take four, and that is deliberate: a
  reflection and a genuinely ambiguous phrase are offered unticked, never
  assumed. The rubric was not altered.

  **Validation.** Full regression **3053/3054 across 33 suites** (new capture
  coverage suite 132/132, temporal editing 119/119, dogfood 82/82); browser
  smokes 54/54 (066), 45/45 (065), 58/58 (064), 46/46 (062), 57/57 (060), and
  29/30 (063) + 43/44 (061) — both failures being the same NOW-section assertion
  whose fixtures seed morning event times, proven clock-dependent by seeding an
  event still ahead on the clock and watching the section appear. tsc clean;
  eslint 0 errors (2 pre-existing warnings); build compiled. Interpretation runs
  on SUBMIT, not per keystroke: 0.40ms per sentence at 100 actions, 2.15ms at
  1000, 10.08ms at 5000.

  **Known pre-existing failure, not weakened.** `memory` "perf: all engines under
  budget" reports ~1650ms against a 1500ms budget. Verified in a clean worktree
  at the LIFEOS-065 base commit `653800f`: it fails there identically, at the
  same magnitude. This container is slower than the one the budget was set on.
  The budget was left alone.

  **Durable lesson.** Selftests prove the parser; only the browser proves the
  PRODUCT. A field can be parsed correctly, asserted correctly, and still never
  reach the screen — and the assertion that would have caught it is the one that
  reads what is actually rendered, not what the function returned.

- **LIFEOS-067 — Calendar Integration Foundation.** External calendar events can
  now enter the same shared life model Today, Capture, Week in Review and
  Temporal Editing already use — without a second calendar island, and without a
  provider becoming a life concept. **One migration (0041, four nullable columns
  on `events`). Zero new store domains. Zero new user-facing nouns. Zero
  provider tables.** Read/reconcile only; no write-back.

  **Confirmed principles.**
  - *Provider ≠ life ontology.* There is no `GoogleCalendarEvent`. An imported
    appointment is a `LifeEvent` from the moment it lands, which is why Today,
    Week in Review and Capture handle it without knowing calendars exist.
  - *External id ≠ title/date match.* Reconciliation keys on
    `(provider, calendarId, eventId)` and nothing else. Titles and dates change —
    that is the entire reason the feature is worth building — and two people can
    have a meeting called "Standup" that is not the same meeting.
  - *External Event ≠ user-authored.* An import carries no `sourceCaptureId` and
    no `fromAiText`. Connecting a calendar does not make its contents the user's
    writing *inside Conqify*.
  - *Calendar sync ≠ calendar dashboard.* No grid, no provider surface. Settings
    gets connection state and a disconnect button; Today stays the one place a
    schedule appears.
  - *Read failure ≠ deletion signal.* A failed fetch returns nothing and says so.
  - *Partial fetch ≠ authoritative absence.* Removal requires `scope.complete`,
    which defaults to false.
  - *Local enrichment must survive external refresh.* Enforced by the patch TYPE,
    not by care — see below.
  - *Today consumes one Event model regardless of origin.*

  **Identity is all-or-nothing, and that is a Postgres fact, not a style choice.**
  A unique index on `(user_id, provider, calendar_id, event_id)` does NOT
  guarantee idempotence if `calendar_id` can be NULL: Postgres treats NULLs as
  DISTINCT, so the same event would import twice and the index would not notice.
  0041 therefore carries a CHECK requiring provider + calendar id + event id
  together, or all four columns absent. `external_updated_at` stays outside that
  rule because not every provider supplies a trustworthy timestamp, and a missing
  one must degrade to reconcile-by-identity rather than make the row malformed.
  Proved against real Postgres in the rehearsal, not just in TypeScript.

  **Ownership is enforced by a type with no member for the forbidden thing.**
  `ExternalOwnedPatch` has no `notes` and no `linkedEntityRefs`. A refresh
  physically cannot overwrite the user's annotation or their project link — not
  "does not", *cannot*. External calendars own when a thing happens; Conqify owns
  what the user made of it.

  **What was NOT claimed.** `external_updated_at` says when the PROVIDER changed
  something. It does not say whether the local copy changed since the last
  successful sync — that needs a reconciliation baseline this schema does not
  add. So full local-vs-upstream edit conflict detection is **deferred**, and the
  integration is read-only precisely so the undetectable conflict is one the
  product does not let you create: a temporal edit against an externally-owned
  Event is refused out loud, naming the calendar and warning that the next
  refresh would put it back.

  **Timezone is a connector-semantics boundary, not polish.** Conqify's time
  model is deliberately zoneless — a `LocalTime` is a wall-clock reading. Three
  provider shapes, three different answers: an all-day date is exact; a floating
  date-time IS Conqify's model and is taken verbatim; an INSTANT (zoned or
  offset-bearing) is **refused** as `timezone_unsupported` unless the caller
  states a home offset, because there is no user home-timezone field and
  rendering it in whatever zone the server runs in would be a lie. A fixed
  numeric offset plus a stated home offset converts by exact integer arithmetic
  — no timezone database, and the DAY rolls when it should. The provider's
  original strings survive as transient metadata so nothing is silently lost.

  **Recurrence is mapped or preserved, never simplified.** `BYDAY=MO,WE,FR`
  becomes a rule. `BYSETPOS=3` ("third Thursday"), `COUNT`, `UNTIL` and
  positional weekdays do not: the event is still imported as a single dated
  occurrence, the raw rule is kept and REPORTED, and Conqify makes no recurrence
  claim. A flattened "every Thursday" would put a meeting on three days a month
  it does not happen, and the user would have no way to tell we invented it.

  **Provider choice: fixture-ready, live deferred — and the blocker is correct.**
  `signInWithOAuth()` is on the FORBIDDEN list in `scripts/audit-auth.mjs`
  (*"creates accounts on first sign-in"*), enforced by the `audit:security`
  release gate. Conqify authenticates by email OTP; there is no OAuth client, no
  token store, and no server route that could hold a client secret. Network
  reachability was never the problem — googleapis answers 401 from the container.
  A real connector needs an explicit **account-link** flow, separate from
  sign-in, with read-only scope. Authentication-as-calendar-authorization is a
  back door, and the audit is right to forbid it.

  **Two fixture mistakes worth remembering.** (1) A "malformed time" was asserted
  to reject as `malformed_date`; the parser was more precise than the test. (2)
  Existing rows were built with `allDay: undefined` while a date-only payload
  normalizes to `allDay: true` — so the reconciler correctly reported a real
  difference and it looked like an over-eager diff. **A fixture must mirror what
  the write path actually writes, or it tests a state the product never produces.**

  **Validation.** Full regression **3203/3204 across 34 suites** (new calendar
  suite 150/150); browser smokes 34/34 (067), 54/54 (066), 45/45 (065), 58/58
  (064), 46/46 (062), 44/44 (061), 57/57 (060); migration rehearsal **72/72 with
  0041 applied**, including nine new checks proving the identity CHECK, the
  duplicate-import refusal, the same-id-different-calendar case, and the absence
  of any credential-shaped column on `events`; release audit 17/17; audit:security
  PASS; tsc clean; eslint 0 errors. Reconciliation is linear: 100/1000/5000
  events all well inside budget, with no title comparison in the matching path.

  **Two known failures, neither caused by this sprint.** `memory` "perf: all
  engines under budget" (~1650ms vs 1500ms) fails identically at base commit
  `653800f` in a clean worktree. Smoke-063 A2 fails because `week-store.json` is a
  frozen dated snapshot whose newest event is 2026-08-22; from 2026-08-23 onward
  it contains no event dated today, so the NOW section is correctly absent. The
  product was verified on this build: seed an event still ahead and the section
  appears. Neither assertion was weakened and the frozen acceptance snapshot was
  not rewritten.

  **Durable lesson.** The reconciler was written and fully tested before any
  provider existed. That ordering is not tidiness — a reconciliation bug found by
  a live connector is found by moving somebody's real appointment, and a wrong
  merge has no undo: it destroys the note and the project link attached to a
  record that no longer exists.

- **LIFEOS-068 — Integration Account Linking Foundation.** A signed-in Conqify
  user can grant Conqify access to an external service **without that service
  becoming a way to log in**. The complete linking architecture — OAuth state
  machine, PKCE, AES-256-GCM credential vault, provider seam, refresh semantics,
  disconnect and account-deletion purge — built and tested against fixtures.
  **One migration (0042). Zero new store domains. No tokens anywhere near the
  browser. The security gate was not touched.**

  **Confirmed principles.**
  - *Authentication ≠ integration authorization.* Conqify auth answers "who is
    this user?"; an integration answers "what has this ALREADY-authenticated
    user permitted us to read?". Collapsing them is how a calendar connector
    quietly becomes a login provider.
  - *Provider connection ≠ Conqify login.* Asserted structurally: nothing in
    `lib/integrations/**` or `app/api/integrations/**` calls `signInWithOAuth`,
    `linkIdentity`, `signUp`, `signInAnonymously`, or `setSession`.
  - *Tokens are server secrets.* Never in `StoreState`, never exported, never
    logged, never returned by a route, never plaintext at rest.
  - *OAuth state is user-bound and one-time.* The raw value is never stored —
    only `sha256(state)` — and the claim is a single conditional UPDATE.
  - *The Calendar adapter does not own OAuth.* Linking is its own layer, so a
    future Gmail or Drive integration can reuse the same linked account.
  - *Disconnect revokes access without deleting unrelated life data.*
  - *Least privilege by default.*

  **Supabase's `linkIdentity()` was evaluated and REJECTED, for two independent
  reasons.** It writes to `auth.identities`, which by definition makes Google a
  way to authenticate as that user — §34's exact prohibition. And `auth-js`
  delivers `provider_refresh_token` on the **client session object**: using it
  would route a Google refresh token through the browser. Neither is fixable by
  being careful; both are what the API does.

  **The vault fails closed, and the path that would not exist does not exist.**
  There is no branch anywhere reading `if (vault unavailable) → store plaintext`.
  An unavailable vault is a first-class implementation that REFUSES, so a caller
  cannot forget to check it. `delete` is the one exception and deliberately
  succeeds: a disconnect must never be blocked by a broken vault.

  **Why the production backend ships unwired.** Reading a credential table the
  browser cannot reach needs a privileged database connection. Every server
  route here carries only the USER's JWT, so RLS evaluates as that user and a
  table they cannot read is one our route cannot read either. Obtaining that
  connection needs a privileged Supabase credential that (a) does not exist in
  this environment and (b) is refused inside `app/lib/components` by
  `scripts/scan-secrets.mjs` — a release gate left deliberately untouched. So
  `supabaseTokenVault` takes the handle as an ARGUMENT and the resolver passes
  `null`. **Nothing looks the credential up dynamically or assembles its name
  from fragments**; passing a regex while defeating its intent is worse than
  being blocked, because the next reader still believes the guarantee holds.

  **The migration's shape is the security boundary.** `integration_accounts` and
  `integration_oauth_states` are ordinary RLS tables. `integration_credentials`
  lives in a **`private` schema** — PostgREST exposes `public`, so a table
  outside it has no REST path at all, which is stronger than a restrictive
  policy on a reachable table because it does not depend on the policy being
  right. There is **no plaintext token column anywhere in the schema**: the
  credential row is ciphertext, IV, auth tag and key version. Proved against
  real Postgres — including that the application role cannot see the table in
  `information_schema`, cannot select from it, and that deleting the user
  cascades metadata, states and credentials to zero.

  **The refresh rule that silently kills integrations.** Google returns a
  refresh token on FIRST consent and usually omits it afterwards. Writing back
  whatever arrived nulls the stored one, and the integration dies an hour later
  with nothing the user can act on. So an absent `refreshToken` in a refresh
  response **preserves** the stored one; a present one rotates it. And
  `invalid_grant` is the ONLY response that marks an integration revoked — a
  timeout or a 500 means "try again", not "the user took access away".

  **Three test-quality lessons, each of which had made an assertion vacuous.**
  (1) The structural scan ran from the compiled harness's directory, found zero
  files, and every "nothing calls signInWithOAuth" assertion passed against an
  empty string — *a structural test that cannot see the code is not a passing
  test*, so it now fails loudly when the source root is missing. (2) The scan
  matched its own file, which necessarily contains the strings it forbids. (3)
  It matched DOC COMMENTS explaining why those APIs are absent — the same trap
  `scripts/audit-auth.mjs` documents having fallen into, so its comment-stripper
  was borrowed rather than reinvented.

  **A real route defect the browser found.** A forged OAuth state produced HTTP
  500: the refusing store throws, and the throw escaped the handler. A stack
  trace on a page Google redirected someone to tells them nothing and is a bad
  place for anything the server knows. Both routes now catch and redirect with a
  status word from a closed set — never the provider's message.

  **Validation.** Full regression **3360/3360 across 35 suites** (new
  integrations suite 156/156); migration rehearsal **96/96 with 0042**,
  including the private-schema isolation and cascade-deletion proofs; release
  audit 17/17; **audit:security PASS — including the auth audit, unchanged**;
  tsc clean; eslint 0 errors.

  **Durable lesson.** The blocker that ends a sprint is worth more than a
  workaround that hides it. `signInWithOAuth` is forbidden here for a good
  reason, and the correct response was to build the thing that does not need it
  — an account-link flow that never touches authentication — and to stop at the
  point where a real secret would have to be stored insecurely.

- **LIFEOS-069 — Executive Memory Query.** A person can now ask Conqify what
  happened — "what did I finish last week?", "what am I waiting on?", "what did
  I say about teaching?" — and get an answer built only from records they made.
  Eight question classes (COMPLETION, EVENTS, WAITING, CHANGES, PROJECT,
  REFLECTION, OPEN_WORK, TIME), routed deterministically, retrieved from the
  evidence backbone LIFEOS-064 already built, and rendered with the provenance
  of each source attached. **Zero migrations; head remains 0042; no new store
  domain; no embeddings; nothing persisted.**

  **Memory query reuses the autobiographical timeline.** No second evidence
  model was created. `buildAutobiographicalTimeline` already returns exactly
  what an answer needs — a dated fact with a `recordRef`, an `evidence` field
  naming the column it came from, and an `OriginType` — so the query layer is a
  filter over it, not a parallel index. That reuse is what makes the three
  confusions unrepeatable: a COMPLETION answer filters `COMPLETION_KINDS` and
  therefore *cannot* count a created action, because no code path exists that
  would have to remember not to.

  **Retrieval precedes synthesis, and the AI seam enforces it.** The
  deterministic path answers every supported question end to end with no model
  call. `buildEvidencePacket` exists for the day one is added, and it hands over
  only facts already retrieved plus the ids they came from —
  `validateAiPlan` then REJECTS any class, range or id outside that set rather
  than repairing it. Coercing "almost valid" model output is how a question
  about June gets answered about July.

  **"You said" requires authorship evidence.** Two conditions, both recorded:
  the provenance says `user_authored`, and the record is a kind a person writes
  in (reflection, note, capture, decision). An Event titled "Teaching prep" is
  neither, so it can support "what was scheduled about teaching" and never "what
  did I say about teaching". `imported_user_authored` is deliberately excluded
  too — the user wrote it somewhere else and an importer chose what to carry
  across, which is a fidelity Conqify cannot vouch for. AI prose kept in a note
  is real evidence *of what a model produced*, and is labelled as such.

  **Current state ≠ historical state.** "What was I waiting on last Tuesday?"
  is answered from `waitingSince` plus still-being-open — a wait that began
  before that day and is still live was demonstrably live then — and is marked
  **PARTIALLY_ANSWERED** with the gap named: a wait that closed in between left
  no trace at all. A wait that STARTED after the asked day is excluded outright.
  Presenting today's list as though it were Tuesday's is the one way a
  projection can lie about a past range.

  **Scheduled ≠ attended. Created ≠ completed. Linked activity ≠ progress.**
  Every EVENTS answer carries the attendance limitation unconditionally, and no
  branch anywhere constructs the words "you attended". Every PROJECT answer is
  counts of dated linked records — a project touched at 23:00 last night with no
  dated activity reports **NO_RECORDED_EVIDENCE**, not momentum.

  **There is no second date parser.** `lib/capture/dates.ts` leans FORWARD by
  design ("August 25" in September means next August), which is right for a
  deadline and exactly wrong for a memory. So `resolveMemoryRange` maps a small
  closed vocabulary of backward-looking phrases — relative windows, named
  months, named weekdays — onto `resolveRange`/`resolveWeekRange`, and every
  range is produced by those existing helpers. Anything outside the three shapes
  is reported `unresolved` rather than guessed at.

  **Deleted source disappears from answers, for free.** An answer is a value
  computed from `(state, question)`; there is no cache and no `MemoryAnswer`
  table, so removing a record removes its memory with no invalidation step.
  Proved in the browser: ask, delete the note, ask again, the fact is gone and
  nothing remains in storage.

  **No evidence produces no invented life history.** Four statuses, and the
  fourth is deliberate: `NEEDS_CHOICE`. Ambiguity is not a grade of evidence —
  "partially answered" implies something was answered and "no recorded evidence"
  is false when the problem is that there is too much. Two records called
  "Dashboard" produce a question, never a tie-break, and **recency is never a
  secret tie-breaker**. An emotion question is never fully answered however good
  the match: Conqify stores text, and a note containing "worried" is evidence
  that the word was written, not that the feeling was had.

  **Two dead links were fixed on the way through.** LIFEOS-064 gave a Reflection
  the ref kind `formation`, so every Week in Review link to one resolved
  `/formation/<id>` — a route that looks up formation SESSIONS and 404s. A
  Reflection has no detail page at all (`buildFormationTimeline` gives it no
  href for that reason), so both the timeline and the lexical index now point at
  `/formation/timeline`, where its text is actually shown. Reflections and
  Events joined the existing command index rather than getting one of their own;
  the `formation` label became "Reflection sessions" so two different records
  stop sharing one word.

  **Validation.** Full regression **3495/3495 across 36 suites** (new
  memory/query suite 135/135); browser smoke **44/44** first pass; smokes
  066/067/068 at 54/54, 35/35, 30/30; migration rehearsal 96/96 **still at
  0042**; release audit 17/17 including `migration count == 42`;
  audit:security PASS; tsc clean; eslint 0 errors. Performance at realistic
  scale (1,200 actions, 400 events, 600 notes, 200 reflections, 40 projects):
  a week, a month and a year all answer inside budget with the indexes reused.

  **Durable lesson.** Printing the real answers before writing a single
  assertion found six wording and grouping defects that 135 green assertions
  would have happily preserved — an attribution calling an Action "a note", a
  summary whose counts added to fewer items than it listed, a wait printed twice
  under two dates. And two of the four initial test failures were the TEST being
  wrong, not the product: a limitation that says "no record of whether you
  attended" is the honest sentence, and a regex scanning it for the word
  "attended" fails the honest sentence while passing the dishonest one.

- **LIFEOS-070 — Forgetting & Commitment Awareness.** Conqify can now answer
  "what am I forgetting?" — overdue work, follow-up dates that arrived,
  deferrals that came back, recurring occurrences due, blocked work whose
  blockage itself needs attention, approaching deadlines, projects with nothing
  startable left, and open commitments that have simply gone quiet. Eight signal
  kinds, one deduplicated list, every row carrying the dated fact it came from.
  **Zero migrations; head remains 0042; no new store domain; nothing persisted.**

  **Forgotten ≠ old.** Nothing surfaces because it is aged. Every signal names a
  field a person could open the record and check — `dueDate`, `followUpDate`,
  `history[].returned`, a recurrence occurrence, an unmet dependency edge, a
  project's linked actions, the activity index. Dormancy is last in the order
  and by far the most conditioned, because a long silence is the weakest
  evidence that anything is wrong.

  **Situational awareness ≠ priority score.** There is no urgency number, no
  risk band, no weighting and no hidden probability. Ordering is
  `COMMITMENT_ORDER`, a fixed lexicographic list; ties break on the date the
  signal carries and then the title. A test asserts no key matching
  `score|urgency|risk|priority|weight|rank|probability` appears anywhere in the
  output.

  **Two live defects the audit found by RUNNING the product, not reading it.**
  (1) *Returned-from-deferral had never once rendered.* Hydrate cleared
  `deferredUntil` — correctly, the deferral is over — while both consumers
  tested `deferredUntil === today`, so the predicate was already false by first
  paint. Worse, hydrate wrote no `returned` history event (only the manual path
  did) and `buildActivityIndex` had no mapping for one, so the return left **no
  trace anywhere**. (2) *Future-deferred items were not quiet:* `alsoToday`
  excluded waiting and blocked but not deferred, so "remind me next week"
  captured today sat under TODAY for the rest of the day. Both were live code
  with zero selftest and zero smoke coverage. That is how they survived four
  sprints.

  **The repair is structural, not a patch.** `returnDueActions` now writes the
  `returned` event ITSELF, so the branch that could forget no longer exists —
  both call sites get identical evidence by construction. The durable source of
  truth is the history event, never a stale field: `returnedOn(action, day)`
  reads history, and `deferredUntil` is left correctly cleared.

  **Waiting ≠ actionable. Blocked ≠ executable.** A wait with no follow-up date
  produces no signal — there is no defensible duration threshold in this product
  and §13 said do not invent one. A dependency now reads "**Blocked by** X"; the
  old copy said "Waiting on X", conflating a prerequisite of your own with
  something you are expecting from someone else. And blocked work surfaces only
  when the blockage has evidence behind it — the blocker is overdue or dormant,
  or the blocked item is itself due — rather than dumping every future blocked
  task into view.

  **No next action ≠ project failure.** "No executable next action is recorded"
  — exported as one constant so Today, the signal layer and Memory say the same
  sentence. *Executable* is the load-bearing word: a project whose only actions
  are blocked or waiting does have next actions, just none that can be started,
  and the older copy was untrue about exactly that case. Never "stalled", never
  "at risk".

  **One commitment should not appear multiple times.** The audit found a single
  overdue action rendered in THREE sections with three different wordings —
  "Overdue by 1 day" in Suggested Next, "Was due Sun, Aug 23" in Needs
  Attention, and "No recorded activity in 120 days" as a Return suggestion. Now
  one record yields one row under its highest-priority kind, with the rest
  attached as secondary reasons; dormancy is *suppressed* for anything already
  flagged, because a blocked item is quiet BECAUSE it is blocked.

  **One date computation, two explicitly named windows.** Four horizon constants
  existed and two of them both meant "due soon" while covering different ranges
  (7 days in Today's Upcoming, 3 in the recommender). The shared fact is now
  `daysUntilDue` — horizon-free — and each consumer applies its own named window:
  `UPCOMING_WINDOW_DAYS` and `RECOMMENDATION_HORIZON_DAYS`. Suggested Next keeps
  its narrower bar; it just no longer calls it the same thing.

  **Suggested Next stayed a separate decision layer.** Both read
  `commitmentFactsFor`. Commitment awareness deliberately includes what a
  recommender must exclude — waiting, blocked, projects — because "what may be
  slipping out of view?" and "what should I do now?" are different questions
  over the same evidence. A dead `follow_up_due` reason was removed from the
  recommender rather than left as decorative coverage: `followUpDate` is written
  only by `markActionWaiting`, and waiting actions are never executable, so it
  could never fire.

  **"What am I forgetting?" is bounded by what Conqify recorded.** Memory Query
  routes those questions into the *same* `buildCommitmentSignals` call Today
  renders, so the two surfaces cannot drift. Empty state is "Nothing stands out
  from what Conqify has recorded" — never "you're all caught up", which would be
  a claim about a life rather than about a database.

  **Deleted source disappears from signals.** Signals are values computed from
  `(state, TodayIndexes)`; completing or deleting a record removes its signal
  with no invalidation step, proved in the browser both ways.

  **Validation.** Full regression **3621/3621 across 37 suites** (new commitment
  suite 124/124); browser smoke **39/39**; smokes 060–062, 065–069 all green;
  migration rehearsal 96/96 **still at 0042**; release audit 17/17;
  audit:security PASS; tsc clean; eslint 0 errors. Performance, reusing
  `TodayIndexes`: 100 actions 17ms · 1,000 actions 28ms · 5,000 actions 171ms —
  linear, with an O(n) dependency chain rather than any n² traversal.

  **Durable lesson, twice over.** The audit's findings came from seeding a
  fixture into the deployed build and reading which section each row landed in —
  three of the conclusions I had drawn from reading the code were wrong. And two
  of the five smoke failures were the TEST, not the product: one assertion read
  `localStorage` immediately after hydrate (the store persists on the next
  write, not on load), and another completed the very item a later assertion
  checked. A failing assertion is a claim that needs the same verification as a
  passing one.

  **Known harness debt (not a product defect).** `smoke-064`'s `week-store.json`
  is a frozen snapshot dated 2026-08-18. Its range assertions were written when
  "last week" meant Aug 10–16; the calendar has since rolled to Monday Aug 24,
  which moves "last week" to Aug 17–23 and swallows the fixture. Proven by
  computing `resolveWeekRange("last_week", …)` for both days, and by the fact
  that 070 changes **no** week, range or date code (empty diff). Week in Review's
  real coverage is the deterministic `memory/week` suite — 90/90, fixed dates.
  The snapshot needs re-dating in a future sprint.

- **LIFEOS-071 — Commitment Resolution.** A surfaced commitment can now be acted
  on where it appears: complete, defer, reschedule, done-for-today, open the
  blocker, set the next follow-up, stop waiting, add a project's next action.
  Nine resolution kinds, bounded per signal, at most three inline. **Zero
  migrations; head remains 0042; no new domain, no new life noun, no new history
  kind.**

  **Signal ≠ command.** The resolver returns DESCRIPTIONS of mutations; nothing
  runs on a render. Three rules are enforced by shape rather than by care:
  `RESOLUTIONS_BY_KIND` is a fixed table (an overdue row cannot offer "open
  blocker"; a blocked row cannot offer "complete"), the `ResolutionOps` interface
  has no destructive member at all, and there is no `cancel` or `delete`
  resolution kind to filter out.

  **Resolution targets the source record.** Nothing mutates a
  `CommitmentSignal` — it is recomputed from state, so a resolved commitment
  stops being surfaced because its EVIDENCE changed, not because something
  crossed it off. Proved twice in the browser: completing from Memory removed
  the row on Today, and the item that blocker was blocking stopped reporting
  itself blocked.

  **Waiting ≠ completed, and a follow-up date is not a follow-up.** The audit
  found `followUpDate` has exactly one writer — `markActionWaiting` — which
  resets `waitingSince` to now. Pushing a follow-up through it would silently
  restart the wait clock and falsify the one dated fact the waiting signal rests
  on. And there is no `followed_up` history kind, so **"mark followed up" was not
  built**: `setNextFollowUpDate` moves the date and preserves `waitingSince`;
  `stopWaiting` ends the wait, clears its fields, and returns the action to
  `open` — never to `completed`. Both controls say so before the press.

  **`restored` was the wrong history kind, and that mattered.** It is emitted
  only by `restoreAction`, documented as cancelled/completed → open, and rendered
  as "Action reopened". A wait ending is none of those, so `stopWaiting` uses the
  generic `edited` event with the status transition attached and a detail that
  says "stopped waiting on Marcus". Truthful, and no new kind invented.

  **Blocked ≠ executable.** A blocked row's primary — and only mutating —
  affordance is opening the blocker. One blocker links straight through; two ask
  which, **never resolved by recency**. No completion, no defer, no reschedule:
  offering those would be the product suggesting something the user cannot do.

  **Recurring occurrence ≠ whole series.** A recurring signal offers "Done for
  today" and has no whole-action completion in its set at all. The control says
  "the repeat stays", the outcome message repeats it, and the undo removes only
  that occurrence. Proved in the browser: after completing, the action is still
  `open`, its rule survives, and exactly one completion row exists.

  **AI may propose, user confirms — so nothing was proposed.** §16 allows an AI
  suggestion for a project's next action behind confirmation. Conqify does not
  invent a commitment and attribute it to someone, so the control is a text field
  the user fills. Empty input creates nothing, asserted three ways.

  **No silent cancellation.** Cancel and delete are absent from the resolution
  surface entirely and stay on the record's own page, where the consequences are
  visible. A one-click cancel beside "you may be forgetting this" is how someone
  loses work they meant to keep.

  **Two defects the browser found that no fixture could.** (1) A future-deferred
  action with a stale past due date kept reporting itself **overdue** — LIFEOS-070
  fixed this for Today's own section and left the same hole in the SIGNAL layer,
  so deferring did not end the signal. (2) `stop_waiting` is a `confirm` action
  with no presets, and the panel rendered only its (empty) choice list plus
  "Never mind" — **the operation could be started and never completed**. Both
  are now pinned by assertions.

  **Validation.** Full regression **3731/3731 across 38 suites** (new resolution
  suite 108/108, commitment 126/126); browser smoke **62/62**; smokes 060–063,
  065–070 green; migration rehearsal 96/96 **still at 0042**; release audit
  17/17; audit:security PASS; tsc clean; eslint 0 errors. Resolution derivation
  is ~0.11ms per signal and trivial against signal generation (1,000 signals:
  70ms to generate, 108ms to resolve), reusing the page's existing
  `TodayIndexes` — no store scan per button.

  **Durable lesson.** Both real defects this sprint were *reachability* failures,
  not logic failures: code that computed the right answer and could never be
  exercised. 108 green assertions against a recording fake could not see either,
  because a fake cannot tell you that the button opens an empty panel. The
  deterministic suite proves WHICH primitive runs; only the browser proves that
  a person can run it.

- **LIFEOS-072 — Next Action Guidance.** Suggested Next became a grounded
  decision layer: it names one action, explains itself from recorded facts, says
  what it beat, and resolves through the same controls every commitment row uses.
  No second recommendation engine, no priority score, no autonomous planner.
  **ZERO migrations — head stays 0042; 46 store domains; no new life noun.**

  **Guidance ≠ priority score.** Nothing here produces a number the user can see.
  Ordering is a lexicographic walk over recorded facts — an unpassed due *time*
  today, then overdue, due today, returned today, today's recurring occurrence,
  how many live dependents it unblocks, a date inside the narrow
  `RECOMMENDATION_HORIZON_DAYS = 3` window, planned-for-today, fits-before-event.
  Every step is a property of a record, and the explanation names the first fact
  that actually separated the winner from the runner-up, so the sentence can
  never disagree with the decision it explains.

  **A tie is not permission to guess.** When nothing but the stable tie-breaker
  separates the top two, there is no recommendation at all: "No single next
  action stands out from what Conqify has recorded", plus how many were
  considered. Not newest, not oldest, not alphabetical, not a hidden score.
  Memory answers the identical question with the identical sentence, because
  "What should I do next?" routes into the SAME recommender — a ninth query kind,
  not a second guidance path.

  **Eligibility is shared, not re-derived.** `isDeferredAhead` lives in
  `lib/actions/defer.ts` and is the one definition of "parked in the future",
  consumed by the recommender, the commitment signals, and Today's return list.
  Never recommended: waiting, blocked, cancelled, completed, future-deferred, a
  future recurring occurrence. A recurring occurrence due TODAY *is* recommendable
  — LIFEOS-062's blanket exclusion made real work permanently invisible.

  **Five audit defects, pinned.** A future deferral recommended because its old
  due date had passed; a blocker recommended for unblocking something already
  completed; a recurring occurrence that could never be recommended at all; a
  timed deadline still ahead losing to one already passed; "planned today" that
  stayed true forever (`updatedAt` is polluted by reordering, so planning
  assignment history became the day marker — no persistence added).

  **Two more the deterministic suite could not find.** The browser caught Today's
  older "worth returning to" fallback announcing an action deferred a month out as
  "No recorded activity in 120 days" — `dormancyView` reads every action
  regardless of status, so the surface answered a question the user had already
  answered. And the §30 claim retest caught the counterfactual asserting facts the
  records did not carry: an **undated** runner-up described as "due later", a
  runner-up that unblocks one thing told it "doesn't unblock anything", a
  runner-up with a real date told it had none. Each clause read true in its own
  fixture because the fixture happened to give the runner-up the property the
  sentence assumed.

  **Validation.** Full regression **3823/3823 across 39 suites** (new guidance
  suite 87/87); browser smoke-072 **43/43**; smokes 060–063, 065–071 green at
  528/529 — the single failure (063 A2, a wall-clock NOW-event artifact) proved
  identical on an unmodified pre-072 build. Migration rehearsal 96/96 still at
  0042; release audit 17/17; audit:security PASS; tsc clean; eslint 0 errors.
  Recommendation is 2ms at 100 actions, 19ms at 1,000, 93ms at 5,000, reusing the
  page's existing `TodayIndexes`.

  **Durable lesson.** Two regressions this sprint pinned behaviour the sprint
  deliberately changed, and both were replaced with affirmative assertions of the
  new rule rather than relaxed — a test that only says "not the old thing" stops
  proving anything. And a green counterfactual assertion is worth exactly as much
  as its fixture: three false sentences shipped past 87 passing assertions
  because every fixture gave the runner-up the property the clause assumed.
  Printing real product output found all three in one pass.

- **LIFEOS-073 — Daily Executive Loop.** The day became a loop instead of a
  dashboard: a compact orientation at the top of Today, the existing engines
  doing the acting, and a derived "Review today" closing it. **ZERO migrations —
  head stays 0042; 46 store domains; no new life noun; nothing persisted.**

  **The day is a loop, not a dashboard.** The audit found ELEVEN headings on
  Today and no way to know the shape of a day without reading all of them.
  `DailyExecutiveView` composes one reading path — FIXED, then ATTENTION, then
  NEXT — from engines that already existed: `recommendNextAction` (072),
  `buildCommitmentSignals` (070), `buildRangeReview` (064), `resolutionsForAction`
  (071). No second recommender, no second attention model, no second tomorrow
  engine. If two surfaces ever disagree about the day, that is a bug in one
  shared model rather than a difference of opinion between two.

  **Morning is orientation, not planning.** The orientation states counts of
  records and names what is fixed. It never schedules flexible work into slots:
  an Event and an explicit due TIME are `fixedToday`; a bare due date, today's
  recurring occurrence and planned-today work are `flexibleToday` and are labelled
  "yours to place". Implying Conqify had put them in the calendar would be the
  product inventing a schedule it never made.

  **Evening is closure, not judgment — and not a form.** `/today/review` requires
  nothing, writes nothing, and creates no `DailyReview` by being visited. The
  seven-step `/daily` wizard remains, named as what it is: optional reflection on
  top of evidence the user did not have to type. "Review today" is a thing you
  can do, never "your day is complete".

  **One grouping, two ranges.** `buildWeekReview` became a thin wrapper over
  `buildRangeReview(state, range)`, so Week in Review supplies a week and the
  daily loop supplies one local calendar day — with the same three refusals:
  scheduled ≠ attended, created ≠ completed, touched ≠ progressed.

  **"Unblocked today" is not something the product can say.** The §11 audit
  found `removeActionDependency` writes an `unblocked` event for EVERY edge
  removal regardless of whether other blockers remain, that completing a blocker
  — the common route — writes nothing on the dependent at all, and that
  `pruneDependencies` removes edges silently. So the timeline maps the truthful
  fact, `prerequisite_removed`, and the limitation is stated rather than the
  transition inferred from present state.

  **Five recorded transitions that no reader read.** Returned, restored,
  planned/moved, stopped-waiting and due-cleared were all in the store and
  produced ZERO autobiographical lines. Stopping a wait is read STRUCTURALLY —
  `fromStatus: "waiting"` on the generic `edited` event LIFEOS-071 deliberately
  reused — never by matching its detail string, so rewording the detail cannot
  silently drop the fact.

  **One predicate for "gone quiet".** `canGoQuiet`/`actionDormancy` centralise
  LIFEOS-070's rule: open, not waiting, not deferred, not finished, and no date
  already explaining the silence. Three call sites had been deciding it
  differently, which is how one page came to show an action **due today** as "No
  recorded activity in 116 days" and the same record as "30 days" in one place
  and "120 days" in another — the blocker explanation had been printing the
  THRESHOLD where the elapsed count belonged.

  **Four defects the model found only when its output was printed.** Same-day
  create+complete listed twice in `changedToday` (the dedup had been applied to
  `added` alone, and `changedToday` reads the raw timeline); a parked deferral
  shown as still open under its stale pre-deferral due date; a wait duplicated
  between Still Open and Waiting; and untimed rows sorting ABOVE an 11:00
  appointment because `localeCompare` ranks a punctuation sentinel below digits.

  **And one the §29 claim retest found.** `overdueActions` covers the "overdue"
  bucket and `upcomingActions` covers "tomorrow"|"soon" — the "today" bucket
  belonged to neither, so work due today and unfinished dropped out of "still
  open" entirely. The retest printed an empty Still Open on a day whose headline
  item was due that afternoon.

  **Validation.** Full regression **3952/3952 across 40 suites** (new daily suite
  125/125); browser smoke-073 **41/41**; smokes 060–063, 065–072 at the 072
  baseline — 063's single wall-clock NOW-event failure proved pre-existing by an
  EMPTY DIFF across `indexes.ts`, `events.ts`, `recurrence.ts` and every
  `isNow`/`nowEvent`/`nextEvent` line. Migration rehearsal 96/96 at 0042; release
  audit 17/17; audit:security PASS; tsc clean; eslint 0 errors. The daily view is
  8ms at 100 actions, 67ms at 1,000, 315ms at 5,000, reusing `TodayIndexes` and
  the activity index the page already built.

  **Durable lesson.** Every one of the five defects above was invisible to a
  green test suite and visible in one printed page of real output. A model that
  passes 121 assertions can still say "Added X" directly above "Completed X",
  because no assertion had thought to ask. Print the thing before believing it.

- **LIFEOS-074 D-8 — CROSS-DEVICE SYNC INTEGRITY (accepted broad P2, deferred to
  a dedicated future sprint).** The integrity audit found that `lib/sync/merge.ts`
  and `lib/sync/conflicts.ts` — three-way field merge and conflict detection,
  complete and covered by the sync suite — are called by **no production code
  path**. `threeWayMerge` is reachable only from the selftest and
  `/dev/sync-tests`; sync `detectConflicts` only from the selftest;
  `setConflicts` only from a `/dev` button labelled "Inject sample conflict". The
  `ConflictCenter` mounted on `/health` is real and, in production, can only ever
  be empty.

  **The live cross-device strategy is therefore last-write-wins on the whole
  row.** The push path diffs local rows and upserts them blind — no read of the
  remote row, no version check. Adoption takes remote wholesale and re-adds only
  records whose *id* is absent remotely, so an unpushed edit to an existing
  record is discarded. Simulated against the real functions: A completes an
  action, B (stale) defers it, B pushes last, and the completion **and its
  history event** are both gone; A edits `dueDate` while B edits `dueTime` —
  non-overlapping fields the merge layer handles cleanly — and the later push
  reverts the other.

  **Severity P2, not P1, and the reason matters.** `/health` already discloses
  this as a gap ("Cross-device conflict strategy is last-write-wins per domain"),
  the behaviour needs genuine concurrency, and no single-client path loses data.
  A disclosed architectural limitation is a different thing from a hidden false
  claim, and inflating it would have been the easier and less honest call.

  **D-9, fixed here:** `SYNC_INTEGRITY.md` had described the layer as live —
  "never last-write-wins on user content" — which is true of the function and
  false of the product. It now opens with a §0 separating what is LIVE from what
  is BUILT BUT NOT WIRED, states the last-write-wins strategy plainly, and marks
  the three affected guarantees.

  **Pinned at runtime, not by grep.** `lib/sync/roundtrip-selftest.ts` §7 drives
  the real mapper and the real adoption function and asserts the limitation,
  alongside what the merge layer *would* have done. It is written to FAIL when
  the wiring lands — that is its purpose, so the document and the implementation
  move together instead of drifting apart again.

  **Future sprint — CROSS-DEVICE SYNC INTEGRITY.** North star: *"two devices
  should not silently erase each other's life facts."* Scope: base-version
  tracking, read-before-push, three-way merge plumbing, per-record conflict
  generation, conflict UX, resolution persistence, stale-client browser torture,
  retry/idempotency semantics. The existing layer is deliberately preserved as
  its groundwork — not deleted, not partially wired.

---

## Consent control, asserted in a browser — 2026-12-22

The gap this branch recorded against itself — *"the rendered consent control has
no browser-level assertion … a Privacy Center smoke is worth adding"* — is now
`scripts/smoke-108-privacy-consent.cjs`, 18 assertions, registered in the runner.

**What it can reach, and what it cannot.** `signedIn` comes from Supabase, which
a smoke build does not configure, so the browser cannot reach the signed-in
branches at all. That bounds this suite to the signed-out, provider-unconfigured
path — which is not the leftover case but the default every new install and
every signed-out visitor lands on, and the one where a mistake is worst: a
toggle rendered there would invite a decision the server refuses anyway
(`10.3 the server refuses a signed-out caller regardless of the view`). The
signed-in branches stay covered by the deterministic store suite alone. The gap
is narrowed, not closed; closing it needs a configured project, which is B1/B2.

It also asserts that loading the consent screen sends **no request off this
machine** — worth stating rather than assuming, on the one page whose subject is
that nothing leaves without permission.

**Distinguishing proof, and what the first attempt taught.** Removing the
`signedIn` guard from the render produced no toggle and the suite stayed green:
the signed-out path is guarded TWICE, because `refreshConsent` is itself gated
on `signedIn`, so `consent.resolved` never becomes true and the second guard
holds. Defence in depth, found by a mutation failing to bite. Rendering a switch
past every guard fails four assertions across both viewports and after a reload.
Restored.

**One assertion had to be narrowed before it was right.** A section-wide regex
for "a choice was already made" matched the locus label *"Sent to an outside AI
service you authorized"* — a definition of that destination, not a report about
anyone. It now reads the status copy with the loci list removed. Same false
positive that smoke-083's urgency check needed narrowing for.

**Contrast on the new surface.** `AiConsentControl.tsx` is new on this branch, so
the convergence on `text-zinc-500 dark:text-zinc-400` never touched it: eight
class attributes were a bare `text-zinc-400` (2.54:1 on the paper background) or
a `text-zinc-500` with no dark variant (4.08:1 in dark). Both now follow the
convention. Measured on the rendered page with the canvas doing the lab()->sRGB
conversion: **4.67:1 light, 7.51:1 dark**, against 4.08:1 before in dark. A first
measurement that parsed `lab(...)` as if it were RGB reported 17.89 and 1.16 and
was discarded as invalid rather than believed. The three signed-in-only
paragraphs were changed by the same rule but cannot be rendered in this harness,
so they are verified by the rule and not by measurement.

**Still open:** `/privacy` is not in `CONTRAST_SURFACES` on the accessibility
branch, so this surface would have shipped unswept even after that work merges.
Adding it belongs with whichever of the two lands second.

## Consent integration onto current main — 2026-12-22

`beta/external-ai-consent` (PR #125) and `fix/ai-safe-error-logging-20261216`
(PR #124) brought together on one branch over `main` at `474a657`. Both were
`mergeable_state: dirty`; neither had moved since it was last recorded (#124
still at `3705804`).

**The logging fix was already covered, and better.** PR #124 replaced
`e.message` with a FIXED string, which leaks nothing and says nothing.
LIFEOS-CONSENT had independently replaced the same two call sites with
`errorClass(e)` — a bounded vocabulary (`http_401`, `AbortError`, a stripped
and length-capped vendor code, else a constructor name) that structurally
cannot emit free text. The merge keeps the classification on both routes; #124's
smoke-103 weekday fix is taken as-is. The PROJECT_MEMORY bullet describing
#124's fixed-message form was corrected rather than copied, because that form is
not what ships.

**The four properties the sprint asked to prove were already proven**, by
`scripts/inject-ai-consent.cjs` driving the real handlers with `fetch` replaced
by a counter: absent consent (2.1, 2.2 "no socket was opened either"),
revocation (4.1, 10.7), a failed read (5.1, 5.2 — never the last known yes), and
cross-account (7.1-7.3, 6.1-6.3). The database half is independent: the `0049:`
rehearsal block proves user B cannot read, write as, or reassign user A's row,
and that revocation is a flag the table grants no DELETE for.

**What was missing was the shape of the hole, not the hole itself.** The harness
proves the two gated handlers refuse; it can say nothing about a handler it does
not know exists. Four features landed on main after this branch was cut — daily
practice, timers, guided sessions, the Idea atlas — and none of them opens an
external path (checked by reading every egress call site). But that is a fact
about today. `audit:consent` now also pins the SET of files allowed to reach a
host we do not control, with a reason for each, and asserts that both gated
handlers still consult the gate and name their own processor. A same-origin
`fetch("/api/...")` needs no entry; anything else must be named or the audit
fails. `lib/billing/subscriptionStore.ts` is tracked separately as a same-origin
call the scan cannot resolve statically, and the claim is re-verified rather
than trusted: every `postForUrl()` call must pass a literal `/` path.

**Distinguishing proof.** Adding `fetch("https://api.anthropic.com/v1/messages")`
to `components/routine/GuidedPractice.tsx` — a new feature quietly calling a
provider — fails E1 and names the file and URL. Making the AI route ignore its
own verdict (`if (false && !verdict.allow)`) fails eight assertions including
`2.1 with no consent row the provider is NOT contacted`, which reports the URL
the instrumented boundary recorded. Both mutations were verified to have applied
by hash before being trusted, after a first attempt silently no-opped on a
wrong target string. Both restored; baseline re-verified.

**Deployment ordering, which 0049 changes.** Migration first, then the app, then
the provider keys. App-before-migration is safe: the gate reads a missing table,
resolves to `unreadable`, and refuses. The one unsafe combination is a build
that PREDATES the gate serving while keys are set — it has no gate to consult,
and the table cannot restrain code that never reads it. So the founder checklist
now requires removing `ANTHROPIC_API_KEY` and `EMBEDDING_API_KEY` BEFORE
promoting an older deployment; its previous claim that "an older frontend runs
against the newer database without harm" was true of every earlier migration and
is not true of this one. The migration itself needs no rollback: dropping the
table would destroy the dated record of withdrawal.

Validation on the integration branch: tsc clean; lint 0 errors / 5 pre-existing
warnings; `npm test` 6990/6990 across 75 suites plus 6/6 harnesses; build PASS;
`audit:security` PASS (consent 43/43, egress 7/7, billing 16/16, extract 28+90,
RLS, secrets, routes, auth, deps); `release:migrations` **229/229** on real
PostgreSQL 16 with real pgvector.

**Open, and for the founder:** slot 0050 is reserved by
`ALLOWED_RELEASE_FIX_MIGRATION` for `0050_v1_release_fix.sql`, while the private
PR #125 follow-up candidate adds `0050_ai_consent_atomic_patch.sql`. Those
cannot both be 0050. Not resolved here. B1 and B2 remain OPEN; LifeOS remains
Late Stage 0.

## LIFEOS-CONSENT — External AI consent, server-enforced (2026-12-18)

Branch `beta/external-ai-consent`, from `main` at `6704b2c`. Migration **0049**.

**North star:** *"nothing a person writes reaches another company unless that person said it
could."*

**What was true before.** With `ANTHROPIC_API_KEY` set, a signed-in person's text went to
Anthropic the moment they used a Reading or reflection surface. Nobody was asked, there was no
record of a decision, nothing to revoke, and the interface drew no distinction between work done
by deterministic code and work sent to a third party. That is what the route was written to do, in
a build where the key was expected to be absent — which makes it a defect the day the key is set,
and a deployment decision is not a safe place to leave that implicit.

**One gate, on the server.** `guardCostBearingRoute` → `externalProcessingAllowed` →
`evaluateConsent` → the provider call, or not. `lib/ai/consent.ts` holds the pure policy and the
copy; `lib/ai/consent-server.ts` reads `public.ai_consent` **through the caller's own
`Authorization` header**, so the database and not the code is what makes reading another person's
consent impossible. There is no server-side ownership check that could be written wrong, because
there is none.

**Five states, and the distinctions that matter.** `granted` · `no_external_provider` (nothing is
configured, so nothing can leave — reported separately so it can never be mistaken for a refusal
the person made) · `no_identity` · `never_asked` · `withheld` · `revoked` · `unreadable`. The
`undefined`-vs-`null` split — *the read failed* versus *they were never asked* — is carried end to
end, and the Privacy Center renders the first as "we couldn't check" rather than as an unticked
box. An "off" a person did not set invites them to tick it believing they are changing something.

**No duplicate source of truth.** Reuses the existing API-route layer, the existing
`useSyncExternalStore` projection shape (`lib/ai/consentStore.ts`, modelled on
`subscriptionStore`), and the existing `StoredVector.model` field. `CLIENT_CONTRACT` was
deliberately **not** bumped: nothing client-visible depends on the consent row.

**Failing closed is cheap by construction.** Every AI task already has a deterministic counterpart
that the route serves when no key is configured. Refusing costs a better answer, never data or the
ability to work. The copy says exactly that and never claims the work happened on the person's
device — it did not; the deterministic answer is computed in the route handler, on the app server,
and `locus` reports the three places separately for that reason.

**Three defects found by my own gates, not by inspection:**

- **F8** — `cosine` truncated to the shorter of two vectors (`Math.min`), and embedding staleness
  was keyed on content hash alone. Together those meant a change of `EMBEDDING_MODEL` would
  silently compare incompatible vectors and never re-embed. Latent rather than active: the one
  production caller (`StudyPanel`) passes no vectors. Fixed at the root — mismatched lengths score
  0, retrieval filters to the query's own model, and the index treats a model change as staleness.
- **F9** — a failed consent write had its own error message wiped by the re-read that followed it,
  so a person who clicked a privacy control saw the switch spring back and no explanation. Caught
  by assertion 8.3 of the new suite.
- **F10** — `globalThis.navigator = { onLine: false }` does not work on Node ≥18; the global is an
  accessor with no setter and the assignment is silently discarded. Three harnesses do exactly
  that, so the offline branch of `probeCompatibility` had **no coverage at all**. Fixed with
  `Object.defineProperty` and documented in place.

**One decision recorded rather than taken silently.** `ai_consent` grants **no DELETE**, so
withdrawal is a dated flag and not an erasure — there has to be a durable answer to "did I ever
authorise this, and when did I stop". That is only defensible because the row holds two flags and
two timestamps and none of the person's writing, and because `on delete cascade` removes it with
the account. Both are now asserted against a real cluster rather than claimed in a comment.

**Proof.** 43 route assertions (`npm run audit:consent`, provider stubbed at the socket and
outbound URLs captured) · 67 pure/store assertions (`lib/ai/consent-selftest.ts`) · 8 live-Postgres
`0049:` assertions. Four mutations, each reverted: disabling the AI route's gate failed **14**
assertions with `https://api.anthropic.com/v1/messages` in the captured outbound list; removing the
account-switch reset failed 3; folding an unreadable record as "off" failed 4; and on the
compatibility side, removing `invalidateCompatibility` on adapter swap and treating offline as
compatible failed J7 and J12.

**Gates:** `npm test` 6910/6910 across 72 suites, PASS at all five CI clock/TZ combinations ·
`audit:security` PASS · **rehearsal 229/229 on real PostgreSQL 16.15 + pgvector 0.6.0, genuinely
run** · `release:export` 14/14 · lint 0 errors · tsc 0 errors · build PASS.

**Not in this sprint, and worth naming:** the rendered consent control has no browser-level
assertion — the deterministic coverage drives the store and the routes, and the UI is asserted only
through its data attributes. A Privacy Center smoke is worth adding. Also: CI runs the browser
smokes with no `TZ` and no `--clock`, so browser-test date determinism is asserted by one pinned
clock inside one script rather than by the matrix the self-tests get.

**B1 and B2 remain OPEN and untouched. LifeOS remains Late Stage 0.**


## Daily practice change log — 2026-12-21

- Added six editable recurring checklist actions, adopted explicitly from Today.
- Added focused meditation, gentle breathing, shikantaza, silence, prayer,
  realistic self-talk, exercise, compassion, reappraisal, light and sleep methods.
- Separated proposed durations and synthesis from published findings, consensus
  guidance and religious instruction. Combined routine is untested.
- Existing local-first and optional account sync paths remain the data owner;
  no parallel storage, automatic notifications or external AI requests added.
- Verification: routine store suite 16/16; typecheck clean; lint 0 errors,
  five existing warnings. Full regression 6854/6854 across 72 suites plus 6/6 harnesses; production build passed; new browser smoke 15/15 (including reload, undo, local midnight, mobile overflow and a fresh browser profile).
- Open limitations: no separate skip record; concurrent cross-device changes
  retain the existing sync limitations; live cloud/account testing not performed.


## Guarded cloud insert fix — 2026-12-21

Production routine adoption exposed an omitted user_id in push_guarded_rows
payloads. jsonb_populate_record(NULL, payload) supplies NULL for missing columns,
so the ordinary auth.uid() default cannot run. The adapter now reads its existing
getUser-based uid helper before each guarded push and supplies that verified id;
signed-out writes fail before the write RPC. No schema, grants or RLS changes.
The ownership field is never added to domain objects.

Verification: 6861/6861 assertions across 73 suites plus 6/6 harnesses; new
owner-enforcing transport regression 7/7. Removing the owner field makes three
new assertions fail (mutation reverted). Production build and targeted lint pass.
This transport regression models the server's ownership rejection; it is not an
independent live database isolation test. Live routine save verification pending
at commit time; see private release evidence for the final result. Four older,
independently reproduced week-boundary browser test failures remain open.


## Guided routine change log — 2026-12-21

Added guided practice catalog and durable device timer state; Today entry point;
editable open-app reminder windows and time zone; snooze/dismiss; optional generic
browser alerts with explicit permission and optional sound for the current visit.
No sensitive practice names appear in native alert text. No background web-push
claim: Today must remain open for local alerts; elapsed timers reconcile on return.
Checklist progress remains in existing account Actions/completion storage.

Timer/reminder state uses per-account device keys and is removed when that
account's data is cleared. Source evidence remains separate from the proposed
microstep durations. No automatic practice completion or coercive streaks.

Validation: production build and targeted lint PASS; 6890/6890 assertions across
74 suites plus 6/6 harnesses; browser guide 22/22, daily checklist 15/15 and
existing one-Today 16/16. Tests cover pause, reload, expiry, no automatic completion,
snooze, dismissal, denied permission, account reset and mobile overflow. Security
audit results and live deployment are tracked in the private development log.
Known limits: device-only timer/settings persistence; browser/OS notification
permission and background throttling; reminder messages are not app progress
observations; four pre-existing week-boundary browser failures remain recorded.
