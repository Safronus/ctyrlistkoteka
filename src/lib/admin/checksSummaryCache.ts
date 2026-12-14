import { revalidateTag, unstable_cache } from "next/cache";
import {
  ADMIN_CHECKS_CACHE_SECONDS,
  ADMIN_CHECKS_CACHE_TAG,
} from "@/lib/constants";
import { runChecksSummary } from "./checks";

/** Consistency-check summary for the admin overview card, cached so the
 *  overview doesn't run all 15 checks (directory scans included) on every
 *  visit — measured 2–9 s per render on production, during which the single
 *  Node process serves nothing else. `/admin/checks` keeps calling
 *  `runAllChecks()` directly, so the detail page is always live. */
export const getCachedChecksSummary = unstable_cache(
  () => runChecksSummary(),
  ["admin-checks-summary"],
  { revalidate: ADMIN_CHECKS_CACHE_SECONDS, tags: [ADMIN_CHECKS_CACHE_TAG] },
);

/** Expire the cached summary immediately (`expire: 0`, not
 *  stale-while-revalidate), so the overview after an admin change never
 *  shows the pre-change result. Needs a Next.js request scope (server
 *  action / route handler); outside one — or during a render — Next throws,
 *  which is logged and otherwise ignored: the TTL still bounds staleness. */
export function invalidateChecksSummary(): void {
  try {
    revalidateTag(ADMIN_CHECKS_CACHE_TAG, { expire: 0 });
  } catch (err) {
    console.warn(
      JSON.stringify({
        level: "warn",
        event: "admin_checks_invalidate_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
  }
}
