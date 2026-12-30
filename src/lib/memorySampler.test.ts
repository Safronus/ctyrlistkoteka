import { describe, expect, it } from "vitest";
import { formatMemorySample } from "./memorySampler";

describe("formatMemorySample", () => {
  it("logs rounded MB figures and uptime in minutes, nothing else", () => {
    const MB = 1024 * 1024;
    const line = formatMemorySample(
      {
        rss: 652.4 * MB,
        heapTotal: 300 * MB,
        heapUsed: 250.6 * MB,
        external: 40 * MB,
        arrayBuffers: 12 * MB,
      },
      9000,
    );
    expect(JSON.parse(line)).toEqual({
      level: "info",
      event: "process_memory",
      uptimeMin: 150,
      rssMb: 652,
      heapUsedMb: 251,
      heapTotalMb: 300,
      externalMb: 40,
      arrayBuffersMb: 12,
    });
  });
});
