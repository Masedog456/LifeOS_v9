"use client";

/** Ask the server to delete this account, then clear this browser. */

import { getSupabaseClient } from "@/lib/supabase";
import { authedJsonHeaders } from "@/lib/security/api-token";
import { CONFIRM_PHRASE } from "@/lib/privacy/deletion";

export async function requestAccountDeletion(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/privacy/delete-account", {
      method: "POST",
      headers: await authedJsonHeaders(),
      body: JSON.stringify({ confirm: CONFIRM_PHRASE }),
    });
    const body = (await res.json().catch(() => null)) as { deleted?: boolean; error?: string } | null;
    if (res.ok && body?.deleted === true) return { ok: true };
    return { ok: false, error: body?.error ?? "We couldn’t confirm that your account was deleted. Please try again." };
  } catch {
    return { ok: false, error: "We couldn’t reach the server, so we can’t confirm that anything was deleted. Please try again." };
  }
}

/**
 * Forget everything on this device, then reload so nothing in memory can be
 * written back. The sign-out is local because the account no longer exists.
 */
export async function clearThisDevice(): Promise<void> {
  try {
    await getSupabaseClient()?.auth.signOut({ scope: "local" });
  } catch {
    // The stored session is removed with everything else below.
  }
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Storage may be blocked, in which case there is nothing stored to clear.
  }
  window.location.replace("/privacy/delete?deleted=1");
}
