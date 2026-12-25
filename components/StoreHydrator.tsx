"use client";

import { useEffect } from "react";
import { hydrate } from "@/lib/mvpStore";
import { subscribe } from "@/lib/security/multi-tab";
import { leaveDeletedAccount } from "@/lib/privacy/delete-account-client";

/**
 * Hydrates the MVP store from localStorage once, after the first paint, and
 * leaves at once if another tab deletes the account. This tab still holds the
 * records in memory, and its next save would write them back to the browser.
 */
export default function StoreHydrator() {
  useEffect(() => {
    hydrate();
    return subscribe((signal) => {
      if (signal.type === "account-deleted") leaveDeletedAccount();
    });
  }, []);
  return null;
}
