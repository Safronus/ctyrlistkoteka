import { promises as fs } from "node:fs";
import path from "node:path";
import { ADMIN_ROOTS } from "./paths";
import { ensureDir } from "./atomic";
import { invalidateChecksSummary } from "./checksSummaryCache";

const AUDIT_LOG_PATH = path.join(ADMIN_ROOTS.secure, "admin-audit.log");

export type AuditAction =
  | "auth.register"
  | "auth.login"
  | "auth.logout"
  | "auth.failed"
  | "file.upload"
  | "file.delete"
  | "file.replace"
  | "file.rename"
  | "file.restore"
  | "file.download"
  | "json.update"
  | "sync.start"
  | "sync.finish"
  | "sync.fail"
  | "pm2.restart"
  | "vote.delete"
  | "vote.reset_all"
  | "qr.revoke"
  | "qr.scans_reset"
  | "qr.scans_paused"
  | "casqb.create"
  | "casqb.update"
  | "casqb.retire"
  | "casqb.restore"
  | "casqb.scans_reset"
  | "casqb.delete"
  | "collage.run"
  | "settings.update";

export interface AuditEntry {
  action: AuditAction;
  /** Remote IP from x-forwarded-for / connection. Falls back to
   *  "unknown" — we still want the row even if the request came in
   *  via a misconfigured proxy. */
  ip: string;
  /** Credential label (passkey nickname) when authenticated, undefined
   *  for failed-auth rows. Single-user app, so this doubles as the
   *  identity field. */
  credentialLabel?: string;
  /** Free-form details — keep names ASCII, no PII beyond filenames
   *  and counts. Examples: { path: "data/finds/originals/123.heic",
   *  bytes: 4520123 }. */
  details?: Record<string, unknown>;
}

/** Audit actions that change nothing the consistency checks read. Every
 *  other action is a mutation (files, JSON, settings, notes…) and drops the
 *  cached checks summary — a denylist, so a newly added mutation action
 *  invalidates by default instead of silently serving a stale card. */
const NON_MUTATING_ACTIONS: ReadonlySet<AuditAction> = new Set([
  "auth.register",
  "auth.login",
  "auth.logout",
  "auth.failed",
  "file.download",
]);

/** Append-only JSONL log of every admin mutation + auth event. The log
 *  lives outside the public document roots so even a misconfigured
 *  Nginx alias can't expose it. Best-effort — append failure logs to
 *  console but never throws upstream, so a disk-full audit failure
 *  doesn't take down the action that triggered it. */
export async function appendAudit(entry: AuditEntry): Promise<void> {
  // Every admin mutation is audited, which makes this the one choke point
  // that sees them all. Never throws (see invalidateChecksSummary).
  if (!NON_MUTATING_ACTIONS.has(entry.action)) invalidateChecksSummary();
  try {
    await ensureDir(path.dirname(AUDIT_LOG_PATH));
    const line =
      JSON.stringify({
        ts: new Date().toISOString(),
        ...entry,
      }) + "\n";
    await fs.appendFile(AUDIT_LOG_PATH, line, { encoding: "utf8" });
  } catch (err) {
    console.warn("[admin] audit log append failed", err);
  }
}

/** Tail the most recent N audit entries for the in-app activity view.
 *  Reads the whole file into memory — fine while the log stays under
 *  ~10 MB; rotate/truncate later if it grows. */
export async function readRecentAudit(
  limit = 50,
): Promise<Array<AuditEntry & { ts: string }>> {
  try {
    const text = await fs.readFile(AUDIT_LOG_PATH, "utf8");
    const lines = text.split("\n").filter((l) => l.trim().length > 0);
    const tail = lines.slice(-limit).reverse();
    return tail
      .map((l) => {
        try {
          return JSON.parse(l) as AuditEntry & { ts: string };
        } catch {
          return null;
        }
      })
      .filter((x): x is AuditEntry & { ts: string } => x !== null);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}
