import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_CHECKS_MAX_AGE_MS } from "@/lib/constants";
import {
  createRecomputer,
  isSummaryStale,
  parseStoredSummary,
  readStoredSummary,
  type StoredChecksSummary,
} from "./checksSummaryCache";

const SUMMARY = {
  totalIssues: 3,
  failedChecks: 1,
  totalChecks: 15,
  exifIssues: 0,
  gpsIssues: 2,
};
const STORED: StoredChecksSummary = {
  computedAt: "2026-12-27T10:00:00.000Z",
  summary: SUMMARY,
};

describe("parseStoredSummary", () => {
  it("accepts a well-formed result", () => {
    expect(parseStoredSummary(STORED)).toEqual(STORED);
  });

  it("rejects anything malformed", () => {
    for (const bad of [
      null,
      "x",
      { ...STORED, computedAt: "včera" },
      { ...STORED, summary: { ...SUMMARY, totalIssues: -1 } },
      { ...STORED, summary: { ...SUMMARY, gpsIssues: 1.5 } },
      { ...STORED, summary: { ...SUMMARY, exifIssues: "0" } },
      { computedAt: STORED.computedAt },
    ]) {
      expect(parseStoredSummary(bad)).toBeNull();
    }
  });
});

describe("readStoredSummary", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "checks-summary-"));
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("returns null when nothing was computed yet", async () => {
    expect(await readStoredSummary(path.join(dir, "missing.json"))).toBeNull();
  });

  it("returns null for a corrupt file instead of throwing", async () => {
    const file = path.join(dir, "s.json");
    await fs.writeFile(file, "{not json");
    expect(await readStoredSummary(file)).toBeNull();
  });

  it("reads what the script writes", async () => {
    const file = path.join(dir, "s.json");
    await fs.writeFile(file, JSON.stringify(STORED));
    expect(await readStoredSummary(file)).toEqual(STORED);
  });
});

describe("isSummaryStale", () => {
  const at = Date.parse(STORED.computedAt);
  it("is fresh within the max age and stale after it", () => {
    expect(isSummaryStale(STORED, at + ADMIN_CHECKS_MAX_AGE_MS)).toBe(false);
    expect(isSummaryStale(STORED, at + ADMIN_CHECKS_MAX_AGE_MS + 1)).toBe(true);
  });
});

describe("createRecomputer", () => {
  function deferredRuns() {
    const pending: Array<(code: number | null) => void> = [];
    const run = vi.fn(
      () => new Promise<number | null>((resolve) => pending.push(resolve)),
    );
    return { run, finish: async (code: number | null = 0) => {
      pending.shift()?.(code);
      await new Promise((r) => setTimeout(r, 0));
    } };
  }

  it("runs once per request when idle", async () => {
    const { run, finish } = deferredRuns();
    const r = createRecomputer(run, vi.fn());
    r.request();
    expect(r.isRunning()).toBe(true);
    await finish();
    expect(r.isRunning()).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("folds a burst during a run into exactly one follow-up", async () => {
    const { run, finish } = deferredRuns();
    const r = createRecomputer(run, vi.fn());
    r.request();
    r.request();
    r.request();
    r.request();
    await finish();
    expect(run).toHaveBeenCalledTimes(2);
    await finish();
    expect(run).toHaveBeenCalledTimes(2);
    expect(r.isRunning()).toBe(false);
  });

  it("logs a failed run and stays usable", async () => {
    const log = vi.fn();
    const run = vi
      .fn<() => Promise<number | null>>()
      .mockRejectedValueOnce(new Error("spawn ENOENT"))
      .mockResolvedValueOnce(1);
    const r = createRecomputer(run, log);
    r.request();
    await new Promise((res) => setTimeout(res, 0));
    expect(log).toHaveBeenCalledWith("admin_checks_recompute_failed", {
      error: "spawn ENOENT",
    });
    r.request();
    await new Promise((res) => setTimeout(res, 0));
    expect(log).toHaveBeenCalledWith("admin_checks_recompute_failed", { exitCode: 1 });
    expect(r.isRunning()).toBe(false);
  });
});
