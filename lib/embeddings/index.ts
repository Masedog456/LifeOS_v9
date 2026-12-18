/**
 * Semantic index orchestration (LIFEOS-015, Phases 2/9).
 *
 * User-triggered, incremental, and idempotent: only records whose content hash
 * is new or changed are (re-)embedded. Batched with a configurable size and a
 * per-operation cap so the workload is bounded and visible. No automatic
 * background or whole-library re-embedding.
 */

import type { EmbeddableItem } from "@/lib/embeddings/types";
import type { EmbeddingRecord, StoreState } from "@/types/mvp";
import { embeddableItems } from "@/lib/embeddings/records";
import { authedJsonHeaders } from "@/lib/security/api-token";

export const EMBED_BATCH_SIZE = 32;
export const EMBED_MAX_PER_OP = 200;
const MAX_BATCH_RETRIES = 2;

export interface IndexStats {
  total: number;
  indexed: number;
  pending: number;
}

/**
 * The model the index is currently keyed to, or null when it is empty.
 *
 * "Currently" means the model of the most recently generated record. A store
 * can legitimately hold more than one — indexing happens in bounded batches and
 * a provider can appear or disappear between them — so this reports the one the
 * index is converging towards, which is the one new work should use.
 */
export function indexModel(state: StoreState): string | null {
  let latest: { model: string; at: string } | null = null;
  for (const e of state.embeddings) {
    if (!latest || e.generatedAt > latest.at) latest = { model: e.model, at: e.generatedAt };
  }
  return latest?.model ?? null;
}

/**
 * Items that need embedding: content changed, OR the model moved under them.
 *
 * The model half used to be missing, and that was a silent-corruption bug
 * rather than a missing feature. Staleness was keyed on content hash alone, so
 * switching `EMBEDDING_MODEL` — or merely configuring a provider where there
 * had been none — left every existing record looking perfectly fresh. Nothing
 * ever re-embedded them, so the store kept vectors from two models
 * indefinitely, and a similarity search across them is arithmetic on
 * incomparable axes that still returns a confident-looking number.
 *
 * Comparing against the index's own current model, rather than a configured
 * constant, keeps this client-side and honest: the browser does not know which
 * provider the server will use, but it does know what the server returned last
 * time, and a change in that is exactly the event worth reacting to.
 */
export function pendingItems(state: StoreState, model: string | null = indexModel(state)): EmbeddableItem[] {
  const byRecord = new Map(state.embeddings.map((e) => [e.recordId, e] as const));
  return embeddableItems(state).filter((it) => {
    const existing = byRecord.get(it.recordId);
    if (!existing) return true;
    if (existing.contentHash !== it.contentHash) return true;
    // A record embedded by a different model than the index is converging on is
    // stale even though its text has not changed.
    return model !== null && existing.model !== model;
  });
}

export function indexStats(state: StoreState): IndexStats {
  const all = embeddableItems(state);
  const pending = pendingItems(state).length;
  return { total: all.length, indexed: all.length - pending, pending };
}

interface EmbedResponse {
  provider: string;
  model: string;
  dimensions: number;
  source: "provider" | "local";
  vectors: number[][];
}

async function requestEmbeddings(texts: string[]): Promise<EmbedResponse> {
  const res = await fetch("/api/embed", {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({ texts }),
  });
  if (!res.ok) throw new Error(`embed route ${res.status}`);
  return (await res.json()) as EmbedResponse;
}

/**
 * Embed pending items (up to `max`) in batches. Returns NEW embedding records
 * to be merged into the store. A failing batch is retried, then skipped — the
 * run degrades rather than aborting.
 */
export async function runIndex(
  state: StoreState,
  opts: { batchSize?: number; max?: number } = {},
): Promise<{ records: EmbeddingRecord[]; embedded: number; failed: number; provider: string; model: string }> {
  const batchSize = Math.max(1, Math.min(opts.batchSize ?? EMBED_BATCH_SIZE, EMBED_BATCH_SIZE));
  const max = Math.max(1, Math.min(opts.max ?? EMBED_MAX_PER_OP, EMBED_MAX_PER_OP));
  const pending = pendingItems(state).slice(0, max);

  const records: EmbeddingRecord[] = [];
  const now = new Date().toISOString();
  let failed = 0;
  let provider = "local";
  let model = "lexical-v1";

  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = pending.slice(i, i + batchSize);
    let resp: EmbedResponse | null = null;
    for (let attempt = 0; attempt <= MAX_BATCH_RETRIES && !resp; attempt++) {
      try {
        resp = await requestEmbeddings(batch.map((b) => b.text));
      } catch {
        if (attempt === MAX_BATCH_RETRIES) resp = null;
      }
    }
    if (!resp) {
      failed += batch.length;
      continue;
    }
    provider = resp.provider;
    model = resp.model;
    batch.forEach((it, j) => {
      const vector = resp!.vectors[j];
      if (!vector) return;
      records.push({
        recordId: it.recordId,
        type: it.type,
        sourceId: it.sourceId,
        contentHash: it.contentHash,
        provider: resp!.provider,
        model: resp!.model,
        dimensions: resp!.dimensions,
        generatedAt: now,
        vector,
      });
    });
  }

  return { records, embedded: records.length, failed, provider, model };
}
