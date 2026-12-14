import { afterEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
  unstable_cache: (fn: unknown) => fn,
}));
vi.mock("./checks", () => ({ runChecksSummary: vi.fn() }));

const { invalidateChecksSummary } = await import("./checksSummaryCache");

afterEach(() => {
  revalidateTag.mockReset();
  vi.restoreAllMocks();
});

describe("invalidateChecksSummary", () => {
  it("expires the admin-checks tag immediately, not stale-while-revalidate", () => {
    invalidateChecksSummary();
    expect(revalidateTag).toHaveBeenCalledWith("admin-checks", { expire: 0 });
  });

  it("never throws — outside a request scope it logs a structured warning", () => {
    revalidateTag.mockImplementation(() => {
      throw new Error("Invariant: static generation store missing");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => invalidateChecksSummary()).not.toThrow();
    expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toEqual({
      level: "warn",
      event: "admin_checks_invalidate_failed",
      error: "Invariant: static generation store missing",
    });
  });
});
