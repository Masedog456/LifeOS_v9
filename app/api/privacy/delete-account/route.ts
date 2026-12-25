/**
 * Permanently delete the caller's own account.
 *
 * POST { confirm: "DELETE MY ACCOUNT" } -> { deleted: true }
 *
 * The account is always the one the access token belongs to. The body carries
 * no user id, so there is no argument that could name somebody else's.
 */

import { NextResponse } from "next/server";
import { requireUser, rateLimit } from "@/lib/security/api-auth";
import { getBillingAdminClient } from "@/lib/billing/admin";
import { readSubscriptionByUser } from "@/lib/billing/store";
import { getStripe } from "@/lib/billing/stripe";
import { CONFIRM_PHRASE } from "@/lib/privacy/deletion";
import { deleteAccount, type DeletionFailure } from "@/lib/privacy/delete-account-server";

export const runtime = "nodejs";

const UNAVAILABLE = "Account deletion isn’t available right now, so nothing was deleted. Please try again shortly.";

const FAILED: Record<DeletionFailure, string> = {
  billing: "We couldn’t cancel your subscription, so nothing was deleted. Please try again shortly.",
  files: "We couldn’t remove all of your uploaded files, so your account is still open. Some files may already be gone, and any paid plan has been cancelled. Please try again.",
  updates: "Your uploaded files were removed and any paid plan was cancelled, but we couldn’t finish deleting your account. Please try again.",
  account: "Your uploaded files were removed and any paid plan was cancelled, but we couldn’t finish deleting your account. Please try again.",
};

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 503 ? UNAVAILABLE : "Sign in to delete your account." },
      { status: auth.status },
    );
  }

  const limit = rateLimit(`privacy:delete:${auth.userId}`);
  if (limit.limited) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== CONFIRM_PHRASE) {
    return NextResponse.json({ error: "Type the exact phrase to confirm." }, { status: 400 });
  }

  const admin = getBillingAdminClient();
  if (!admin) return NextResponse.json({ error: UNAVAILABLE }, { status: 503 });

  // An unreadable billing row is not "no subscription": deleting on a guess
  // could leave somebody paying for an account that no longer exists.
  const billing = await readSubscriptionByUser(auth.userId);
  if (!billing.ok) return NextResponse.json({ error: UNAVAILABLE }, { status: 503 });

  const outcome = await deleteAccount({
    userId: auth.userId,
    admin,
    customerId: billing.value?.stripeCustomerId ?? null,
    stripe: getStripe(),
  });
  if (!outcome.ok) {
    // The step only: no user id, no provider message.
    console.error("privacy/delete-account: stopped at", outcome.step);
    return NextResponse.json({ error: FAILED[outcome.step] }, { status: 502 });
  }
  return NextResponse.json({ deleted: true });
}
