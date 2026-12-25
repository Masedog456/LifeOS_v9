/**
 * Read and change this account's external-processing consent (LIFEOS-CONSENT).
 *
 * GET  -> { externalAi, externalEmbeddings, grantedAt, revokedAt, configured }
 * POST { externalAi?, externalEmbeddings? } -> the same shape, after the write
 *
 * ## Why a route and not a synced store domain
 *
 * Every other setting in LifeOS lives in the local-first store and syncs like
 * any record. This one must not, because the store is editable in the browser:
 * a consent flag kept there would be a claim the client makes about its own
 * permissions, and the AI route would be asking the caller whether the caller
 * is allowed. Consent is read server-side, from the database, under the
 * caller's own RLS context — so this route is the only way to change it, and
 * `requireUser` means there is no anonymous way at all.
 *
 * ## Why the response reports `configured`
 *
 * So the interface can tell the difference between "you have not authorized an
 * outside service" and "this build has no outside service to authorize". Those
 * look identical from the client otherwise, and presenting a consent switch for
 * a provider that does not exist would be asking someone to decide a question
 * that cannot arise.
 */

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/security/api-auth";
import { loadConsent, saveConsent } from "@/lib/ai/consent-server";

export const runtime = "nodejs";

/** Shape returned by both verbs, so the client has one thing to parse. */
function body(
  record: Awaited<ReturnType<typeof loadConsent>>,
  configured: { ai: boolean; embeddings: boolean },
) {
  // `undefined` (the read failed) is reported as unknown rather than as false.
  // Rendering a failed read as "off" would show the person a switch position
  // they did not choose, and they might then "turn it on" believing they are
  // changing something.
  if (record === undefined) {
    return { readable: false as const, configured };
  }
  return {
    readable: true as const,
    externalAi: record?.externalAi ?? false,
    externalEmbeddings: record?.externalEmbeddings ?? false,
    grantedAt: record?.grantedAt ?? null,
    revokedAt: record?.revokedAt ?? null,
    everAsked: record !== null,
    configured,
  };
}

function configuredProviders() {
  return {
    ai: Boolean(process.env.ANTHROPIC_API_KEY),
    embeddings: Boolean(
      process.env.EMBEDDING_API_KEY &&
        process.env.EMBEDDING_PROVIDER_URL &&
        process.env.EMBEDDING_MODEL,
    ),
  };
}

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) {
    return NextResponse.json({ error: "Sign in to see your privacy choices." }, { status: auth.status });
  }
  const token = request.headers.get("authorization")!.slice("Bearer ".length);
  return NextResponse.json(body(await loadConsent(token), configuredProviders()));
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) {
    return NextResponse.json({ error: "Sign in to change your privacy choices." }, { status: auth.status });
  }
  const token = request.headers.get("authorization")!.slice("Bearer ".length);

  let raw: { externalAi?: unknown; externalEmbeddings?: unknown } | null;
  try {
    raw = (await request.json()) as typeof raw;
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  /*
   * A partial request must not touch the other processor.
   *
   * The two flags are separate decisions, so only the ones this request names
   * are written. The unnamed one is never copied from an earlier read: between
   * that read and the write another device may have withdrawn it, and writing
   * the old value back would silently restore a permission.
   */
  const change: { externalAi?: boolean; externalEmbeddings?: boolean } = {};
  if (typeof raw?.externalAi === "boolean") change.externalAi = raw.externalAi;
  if (typeof raw?.externalEmbeddings === "boolean") change.externalEmbeddings = raw.externalEmbeddings;
  if (change.externalAi === undefined && change.externalEmbeddings === undefined) {
    return NextResponse.json({ error: "No privacy choice was given, so nothing was changed." }, { status: 400 });
  }

  // If the row cannot be read, the result could not be confirmed to the person,
  // so refuse rather than report a change nobody can see.
  if ((await loadConsent(token)) === undefined) {
    return NextResponse.json(
      { error: "We couldn’t read your current privacy choices, so nothing was changed. Try again shortly." },
      { status: 503 },
    );
  }

  const saved = await saveConsent(token, auth.userId, change);
  if (!saved.ok) {
    return NextResponse.json(
      { error: "We couldn’t save that just now, so nothing was changed. Try again shortly." },
      { status: 503 },
    );
  }

  // Re-read rather than echo the request. What the route reports has to be what
  // the database holds — if a policy refused part of the write, the person must
  // see the value that is actually in force, not the one they asked for.
  return NextResponse.json(body(await loadConsent(token), configuredProviders()));
}
