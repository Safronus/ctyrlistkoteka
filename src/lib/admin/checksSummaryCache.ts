import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  ADMIN_CHECKS_MAX_AGE_MS,
  ADMIN_CHECKS_RECOMPUTE_TIMEOUT_MS,
} from "@/lib/constants";
import { ADMIN_ROOTS } from "./paths";

/**
 * Consistency-check summary for the admin overview card, computed OUT of
 * the web process.
 *
 * Running all 15 checks takes 2–4 s, largely CPU, and the site is a single
 * Node process: while they ran, every other request waited — even when Next
 * recomputed a stale `unstable_cache` entry "in the background" (measured
 * 25.12.2026: unrelated phases of a parallel render stalled 2.3–2.8 s). So
 * the summary is now produced by `scripts/checks-summary.ts` in a child
 * process (same pattern as the sync runner) and stored as a small JSON
 * file; the overview only reads that file. A recompute is requested after
 * every audited admin change and every sync, and whenever the stored result
 * is older than ADMIN_CHECKS_MAX_AGE_MS (bounds staleness after changes the
 * app never sees, e.g. a plain rsync from the Mac).
 *
 * `/admin/checks` keeps calling `runAllChecks()` directly, so the detail
 * page is always live.
 */

export interface ChecksSummary {
  totalIssues: number;
  failedChecks: number;
  totalChecks: number;
  exifIssues: number;
  gpsIssues: number;
}

export interface StoredChecksSummary {
  /** ISO 8601 time the child finished computing. */
  computedAt: string;
  summary: ChecksSummary;
}

/** Next to the sync runner's state (`data/.admin/`), not a public path. */
export const CHECKS_SUMMARY_FILE = path.join(
  ADMIN_ROOTS.meta,
  "..",
  ".admin",
  "checks-summary.json",
);

const SUMMARY_KEYS = [
  "totalIssues",
  "failedChecks",
  "totalChecks",
  "exifIssues",
  "gpsIssues",
] as const satisfies ReadonlyArray<keyof ChecksSummary>;

/** Validates what came off disk; anything malformed counts as "no result". */
export function parseStoredSummary(raw: unknown): StoredChecksSummary | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { computedAt, summary } = raw as Record<string, unknown>;
  if (typeof computedAt !== "string" || Number.isNaN(Date.parse(computedAt))) {
    return null;
  }
  if (typeof summary !== "object" || summary === null) return null;
  const out = {} as ChecksSummary;
  for (const key of SUMMARY_KEYS) {
    const v = (summary as Record<string, unknown>)[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0) return null;
    out[key] = v;
  }
  return { computedAt, summary: out };
}

export async function readStoredSummary(
  file: string = CHECKS_SUMMARY_FILE,
): Promise<StoredChecksSummary | null> {
  let text: string;
  try {
    // Runtime state outside the project tree — nothing to trace.
    text = await fs.readFile(/*turbopackIgnore: true*/ file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    return parseStoredSummary(JSON.parse(text));
  } catch {
    return null;
  }
}

export function isSummaryStale(
  stored: StoredChecksSummary,
  now: number = Date.now(),
): boolean {
  return now - Date.parse(stored.computedAt) > ADMIN_CHECKS_MAX_AGE_MS;
}

type Log = (event: string, context: Record<string, unknown>) => void;

const warn: Log = (event, context) =>
  console.warn(JSON.stringify({ level: "warn", event, ...context }));

/**
 * Runs at most one recompute at a time. A request that arrives while one is
 * running is folded into a single follow-up run, so a burst of admin
 * changes costs two runs, not N — and the last change is always covered.
 * `run` resolves to the child's exit code. Exported for tests.
 */
export function createRecomputer(
  run: () => Promise<number | null>,
  log: Log = warn,
) {
  let running = false;
  let again = false;

  async function loop(): Promise<void> {
    try {
      do {
        again = false;
        try {
          const code = await run();
          if (code !== 0) log("admin_checks_recompute_failed", { exitCode: code });
        } catch (err) {
          log("admin_checks_recompute_failed", {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      } while (again);
    } finally {
      running = false;
    }
  }

  return {
    request(): void {
      if (running) {
        again = true;
        return;
      }
      running = true;
      void loop();
    },
    isRunning: (): boolean => running,
  };
}

/** Spawns the summary script under the same node binary via the local tsx
 *  CLI (no PATH lookup, so PM2's restricted env can't break it). stdout is
 *  dropped; the script writes one sanitised line to stderr on failure. */
function spawnChecksScript(): Promise<number | null> {
  const tsxBin = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [tsxBin, "scripts/checks-summary.ts"], {
      cwd: process.cwd(),
      env: process.env,
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString("utf8")).slice(-2000);
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), ADMIN_CHECKS_RECOMPUTE_TIMEOUT_MS);
    child.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      if (code !== 0 && stderr.trim()) {
        warn("admin_checks_recompute_stderr", { stderr: stderr.trim() });
      }
      resolve(code);
    });
  });
}

const recomputer = createRecomputer(spawnChecksScript);

/** Ask for a fresh summary. Never throws, never blocks: the overview keeps
 *  showing the previous result until the child has written the new one. */
export function invalidateChecksSummary(): void {
  recomputer.request();
}

/** What the overview card needs: the last stored result (null until the
 *  first run finishes) and whether a recompute is in flight. Kicks one off
 *  when there is no result yet or it has gone stale. */
export async function getChecksSummaryForOverview(): Promise<{
  stored: StoredChecksSummary | null;
  refreshing: boolean;
}> {
  let stored: StoredChecksSummary | null = null;
  try {
    stored = await readStoredSummary();
  } catch (err) {
    warn("admin_checks_summary_read_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  if (!stored || isSummaryStale(stored)) recomputer.request();
  return { stored, refreshing: recomputer.isRunning() };
}
