/**
 * TEMPORARY (2026-12-14): per-phase server render timing for admin pages.
 *
 * Admin navigation takes several seconds per click and we don't know which
 * phase eats the time (directory scans, consistency checks, DB queries…).
 * Each instrumented render writes ONE structured line to stdout (PM2
 * out.log):
 *
 *   {"level":"info","event":"admin_render_timing","route":"/admin",
 *    "totalMs":3120,"phases":{"checks":2950,"audit":12,…}}
 *
 * Only the route label, phase names, millisecond figures and optional
 * numeric counters go into the line — never query values, file names,
 * IDs, notes or GPS (CLAUDE.md §9: no notes/GPS in system logs).
 *
 * Remove this module and its call sites once the slow phases are fixed.
 */

export type TimePhase = <T>(phase: string, work: Promise<T>) => Promise<T>;

export interface RenderTimer {
  /** Records how long `work` takes, measured from this call until it
   *  settles. Call it right where the work starts — phases that run
   *  inside one `Promise.all` overlap, so their sum can exceed totalMs. */
  time: TimePhase;
  /** Narrows the route label once it is known (e.g. after validating a
   *  dynamic segment). Pass only validated values, never raw user input. */
  setRoute: (route: string) => void;
  /** Emits the log line. Safe to call once per render. */
  done: (counters?: Record<string, number>) => void;
}

type Now = () => number;
type Emit = (line: string) => void;

export function startRenderTimer(
  route: string,
  now: Now = () => performance.now(),
  emit: Emit = (line) => console.info(line),
): RenderTimer {
  const start = now();
  let label = route;
  const phases: Record<string, number> = {};
  let emitted = false;

  return {
    time<T>(phase: string, work: Promise<T>): Promise<T> {
      const t = now();
      return work.finally(() => {
        phases[phase] = Math.round(now() - t);
      });
    },
    setRoute(next: string): void {
      label = next;
    },
    done(counters?: Record<string, number>): void {
      if (emitted) return;
      emitted = true;
      emit(
        JSON.stringify({
          level: "info",
          event: "admin_render_timing",
          route: label,
          totalMs: Math.round(now() - start),
          ...(counters ? { counters } : {}),
          phases,
        }),
      );
    },
  };
}
