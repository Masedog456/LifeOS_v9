import "server-only";

/** Make sure a Stripe customer cannot be charged again. */

import type Stripe from "stripe";

const ENDED = new Set(["canceled", "incomplete_expired"]);

/**
 * Close open checkouts, then cancel everything still able to charge.
 *
 * Checkouts go first: one that is paid between the two steps leaves a
 * subscription that the second step then finds. Throws on failure.
 */
export async function stopAllBilling(stripe: Stripe, customerId: string): Promise<void> {
  for await (const session of stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 })) {
    try {
      await stripe.checkout.sessions.expire(session.id);
    } catch (error) {
      // It may have been paid or expired since it was listed. Anything still
      // open is a real failure.
      const now = await stripe.checkout.sessions.retrieve(session.id);
      if (now.status === "open") throw error;
    }
  }
  for await (const sub of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
    if (!ENDED.has(sub.status)) await stripe.subscriptions.cancel(sub.id);
  }
}
