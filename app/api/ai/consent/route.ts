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

  let next: { externalAi: boolean; externalEmbeddings: boolean };
  try {
    const raw = (await request.json()) as { externalAi?: unknown; externalEmbeddings?: unknown };

    /*
     * A partial request must not silently reset the other processor.
     *
     * The two flags are separate decisions, so a POST that names only one has
     * to leave the other exactly as it was — which means reading the current
     * row first. Defaulting the unnamed one to `false` would quietly revoke a
     * permission the person never mentioned; defaulting it to `true` would be
     * very much worse. If the read fails we refuse the write rather than guess:
     * we cannot preserve a value we could not see.
     */
    const current = await loadConsent(token);
    if (current === undefined) {
      return NextResponse.json(
        { error: "We couldn’t read your current privacy choices, so nothing was changed. Try again shortly." },
        { status: 503 },
      );
    }

    next = {
      externalAi: typeof raw.externalAi === "boolean" ? raw.externalAi : (current?.externalAi ?? false),
      externalEmbeddings:
        typeof raw.externalEmbeddings === "boolean"
          ? raw.externalEmbeddings
          : (current?.externalEmbeddings ?? false),
    };
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const saved = await saveConsent(token, auth.userId, next);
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
