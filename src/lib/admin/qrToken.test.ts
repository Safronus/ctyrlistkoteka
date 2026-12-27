import { describe, expect, it } from "vitest";
import { genQrToken } from "./qrToken";

const ALPHABET = /^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]+$/;

describe("genQrToken", () => {
  it("returns the requested length from the unambiguous alphabet", () => {
    for (const len of [6, 8]) {
      const t = genQrToken(len);
      expect(t).toHaveLength(len);
      expect(t).toMatch(ALPHABET);
    }
  });

  it("skips bytes that would bias the modulo (>= 228)", () => {
    const batches = [
      Uint8Array.from([255, 228, 0, 1]),
      Uint8Array.from([227, 56, 57, 240]),
    ];
    let call = 0;
    const token = genQrToken(4, () => batches[call++]!);
    // 0 → "A", 1 → "B", 227 % 57 = 56 → "9"; 255 and 228 are dropped.
    expect(token).toBe("AB99");
    expect(call).toBe(2);
  });
});
