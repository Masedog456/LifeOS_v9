"use client";

/** Ask the server to delete this account, then clear this browser. */

import { getSupabaseClient } from "@/lib/supabase";
import { authedJsonHeaders } from "@/lib/security/api-token";
import { broadcast } from "@/lib/security/multi-tab";
import { CONFIRM_PHRASE } from "@/lib/privacy/deletion";

/**
 * Has the account already gone?
 *
 * The answer to a deletion can be lost on the way back. Asking Supabase about
 * the current session settles it: a deleted user is reported as not found.
 * Anything else, including no answer, is not proof.
 */
async function accountIsGone(): Promise<boolean> {
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.auth.getUser();
    return error?.code === "user_not_found";
  } catch {
    return false;
  }
}

export async function requestAccountDeletion(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/privacy/delete-account", {
      method: "POST",
      headers: await authedJsonHeaders(),
      body: JSON.stringify({ confirm: CONFIRM_PHRASE }),
    });
    const body = (await res.json().catch(() => null)) as { deleted?: boolean; error?: string } | null;
    if (res.ok && body?.deleted === true) return { ok: true };
    if (await accountIsGone()) return { ok: true };
    return { ok: false, error: body?.error ?? "We couldn’t confirm that your account was deleted. Please try again." };
  } catch {
    if (await accountIsGone()) return { ok: true };
    return { ok: false, error: "We couldn’t reach the server, so we can’t confirm that anything was deleted. Please try again." };
  }
}

function forgetStorage(): void {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Storage may be blocked, in which case there is nothing stored to clear.
  }
}

/** Clear this tab and load a fresh page, so nothing in memory is saved again. */
export function leaveDeletedAccount(): void {
  forgetStorage();
  window.location.replace("/privacy/delete?deleted=1");
}

/** Long enough for other tabs to leave before the final clear. */
const OTHER_TABS_MS = 400;

/**
 * Forget everything in this browser. Other open tabs are told first, then
 * storage is cleared after they have gone. The sign-out is local because the
 * account no longer exists.
 */
export async function clearThisDevice(): Promise<void> {
  try {
    await getSupabaseClient()?.auth.signOut({ scope: "local" });
  } catch {
    // The stored session is removed with everything else below.
  }
  broadcast("account-deleted");
  await new Promise((resolve) => setTimeout(resolve, OTHER_TABS_MS));
  leaveDeletedAccount();
}
