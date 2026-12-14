import { describe, expect, it } from "vitest";
import { startRenderTimer } from "./renderTiming";

function fakeClock(...ticks: number[]) {
  let i = 0;
  return () => ticks[Math.min(i++, ticks.length - 1)] ?? 0;
}

describe("startRenderTimer", () => {
  it("logs route, total and per-phase milliseconds as one JSON line", async () => {
    const lines: string[] = [];
    // start=0, phase start=10, phase end=250.4, done=300
    const timer = startRenderTimer(
      "/admin",
      fakeClock(0, 10, 250.4, 300),
      (l) => lines.push(l),
    );
    await expect(timer.time("checks", Promise.resolve(42))).resolves.toBe(42);
    timer.done({ rows: 3 });

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "")).toEqual({
      level: "info",
      event: "admin_render_timing",
      route: "/admin",
      totalMs: 300,
      counters: { rows: 3 },
      phases: { checks: 240 },
    });
  });

  it("records a phase even when its work rejects, and passes the error on", async () => {
    const lines: string[] = [];
    const timer = startRenderTimer(
      "/admin/files/finds",
      fakeClock(0, 5, 20, 30),
      (l) => lines.push(l),
    );
    await expect(
      timer.time("listScope", Promise.reject(new Error("boom"))),
    ).rejects.toThrow("boom");
    timer.done();

    const parsed = JSON.parse(lines[0] ?? "");
    expect(parsed.phases).toEqual({ listScope: 15 });
    expect(parsed).not.toHaveProperty("counters");
  });

  it("uses the route set after start", () => {
    const lines: string[] = [];
    const timer = startRenderTimer("/admin/files/[scope]", fakeClock(0, 9), (l) =>
      lines.push(l),
    );
    timer.setRoute("/admin/files/finds");
    timer.done();
    expect(JSON.parse(lines[0] ?? "").route).toBe("/admin/files/finds");
  });

  it("emits at most once", () => {
    const lines: string[] = [];
    const timer = startRenderTimer("/admin", fakeClock(0, 1, 2), (l) =>
      lines.push(l),
    );
    timer.done();
    timer.done();
    expect(lines).toHaveLength(1);
  });
});
