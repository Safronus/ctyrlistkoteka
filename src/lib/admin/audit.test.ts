import { promises as fs } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invalidateChecksSummary = vi.fn();
vi.mock("./checksSummaryCache", () => ({
  invalidateChecksSummary: () => invalidateChecksSummary(),
}));
vi.mock("./atomic", () => ({ ensureDir: vi.fn(async () => {}) }));

const { appendAudit } = await import("./audit");

beforeEach(() => {
  vi.spyOn(fs, "appendFile").mockResolvedValue();
});
afterEach(() => {
  invalidateChecksSummary.mockReset();
  vi.restoreAllMocks();
});

describe("appendAudit → checks summary invalidation", () => {
  it.each(["file.upload", "file.rename", "json.update", "settings.update"] as const)(
    "drops the cached checks summary on mutation %s",
    async (action) => {
      await appendAudit({ action, ip: "127.0.0.1" });
      expect(invalidateChecksSummary).toHaveBeenCalledTimes(1);
      expect(fs.appendFile).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["auth.login", "auth.logout", "auth.failed", "auth.register", "file.download"] as const)(
    "keeps the cache on non-mutating %s",
    async (action) => {
      await appendAudit({ action, ip: "127.0.0.1" });
      expect(invalidateChecksSummary).not.toHaveBeenCalled();
      expect(fs.appendFile).toHaveBeenCalledTimes(1);
    },
  );
});
