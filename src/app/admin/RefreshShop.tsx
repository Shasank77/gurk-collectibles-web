"use client";

import { useActionState } from "react";
import { refreshShop } from "./refreshActions";

/**
 * Admin pages read the Sheet live; the shop keeps a copy for up to 5 minutes. This pushes Sheet edits made outside the
 * admin (straight in the Sheet, or by the Monday reprice) to the website now.
 */
export function RefreshShop() {
  const [at, action, pending] = useActionState(async () => refreshShop(), "");
  return (
    <form action={action} className="flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs text-muted">
      <span>Admin pages read the Sheet live. The shop catches up within 5 minutes.</span>
      <button disabled={pending} className="rounded-full border border-border px-3 py-1 hover:border-brand disabled:opacity-50">
        {pending ? "Refreshing…" : "Refresh shop now"}
      </button>
      {at && <span>Shop refreshed at {at}.</span>}
    </form>
  );
}
