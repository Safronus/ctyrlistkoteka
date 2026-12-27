/**
 * Computes the admin overview's consistency-check summary and stores it in
 * `data/.admin/checks-summary.json` (atomic write). Spawned by the web
 * process (`src/lib/admin/checksSummaryCache.ts`) so the 2–4 s of checks
 * never run on the site's event loop; also runnable by hand:
 *
 *   pnpm checks-summary
 *
 * Prints nothing on success. On failure writes ONE line to stderr — the
 * error message only, never offender rows (they can carry notes or GPS).
 */
import "dotenv/config";
import path from "node:path";
import { atomicWrite, ensureDir } from "@/lib/admin/atomic";
import { runChecksSummary } from "@/lib/admin/checks";
import {
  CHECKS_SUMMARY_FILE,
  type StoredChecksSummary,
} from "@/lib/admin/checksSummaryCache";
import { prisma } from "@/lib/db";

async function main(): Promise<void> {
  const summary = await runChecksSummary();
  const stored: StoredChecksSummary = {
    computedAt: new Date().toISOString(),
    summary,
  };
  await ensureDir(path.dirname(CHECKS_SUMMARY_FILE));
  await atomicWrite(CHECKS_SUMMARY_FILE, JSON.stringify(stored));
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(
      `${JSON.stringify({ level: "error", event: "admin_checks_summary_failed", error: message.replace(/\s+/g, " ").slice(0, 500) })}\n`,
    );
    await prisma.$disconnect().catch(() => undefined);
    process.exitCode = 1;
  });
