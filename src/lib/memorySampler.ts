import { MEMORY_SAMPLE_INTERVAL_MS } from "@/lib/constants";

/**
 * TEMPORARY diagnostic (30.12.2026): PM2 restarts the site whenever it
 * passes `max_memory_restart` (1 GB) — several times a day since November,
 * 21× on 23.12.2026. This logs one line per interval with the process's
 * memory split, so the climb can be attributed:
 *
 * - heapUsed/heapTotal growing → something in JS keeps growing (a cache or
 *   map in the app or in Next);
 * - rss growing while the heap stays flat → native memory (sharp/libvips,
 *   Buffers — see `external`/`arrayBuffers` — or allocator fragmentation).
 *
 * Numbers only, in MB; nothing request-related. Started from
 * src/instrumentation.ts (production Node runtime only).
 */

const MB = 1024 * 1024;

export interface MemorySnapshot {
  rss: number;
  heapTotal: number;
  heapUsed: number;
  external: number;
  arrayBuffers: number;
}

/** The structured log line for one sample. Pure, for tests. */
export function formatMemorySample(
  mem: MemorySnapshot,
  uptimeSeconds: number,
): string {
  const mb = (bytes: number) => Math.round(bytes / MB);
  return JSON.stringify({
    level: "info",
    event: "process_memory",
    uptimeMin: Math.round(uptimeSeconds / 60),
    rssMb: mb(mem.rss),
    heapUsedMb: mb(mem.heapUsed),
    heapTotalMb: mb(mem.heapTotal),
    externalMb: mb(mem.external),
    arrayBuffersMb: mb(mem.arrayBuffers),
  });
}

let started = false;

/** Starts sampling once per process; the timer never keeps it alive. */
export function startMemorySampler(): void {
  if (started) return;
  started = true;
  const sample = () =>
    console.info(formatMemorySample(process.memoryUsage(), process.uptime()));
  sample();
  setInterval(sample, MEMORY_SAMPLE_INTERVAL_MS).unref();
}
