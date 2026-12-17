import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { compareScopeNames, estimateDirBytes, sampleIndices } from "./scopes";

describe("compareScopeNames", () => {
  it("sorts leading find IDs numerically, not lexicographically", () => {
    const names = ["100+A.jpeg", "2+A.jpeg", "10+A.jpeg", "1+A.jpeg"];
    expect([...names].sort(compareScopeNames)).toEqual([
      "1+A.jpeg",
      "2+A.jpeg",
      "10+A.jpeg",
      "100+A.jpeg",
    ]);
  });

  it("matches the previous per-call localeCompare order exactly", () => {
    const names = [
      "16330+ZLÍN_JSVAHY001+NORMAL.jpeg",
      "16330a_DAR.jpeg",
      "1633+ŘÍČANY_POLE002+NORMAL.jpeg",
      "16330+zlín_jsvahy001+normal.jpeg",
      "200+CHOTĚBOŘ_LES001+ANO.jpeg",
      "20+ČESKÝ KRUMLOV_PARK003.jpeg",
      "20+CESKY KRUMLOV_PARK003.jpeg",
    ];
    const previous = [...names].sort((a, b) =>
      a.localeCompare(b, "cs", { numeric: true, sensitivity: "base" }),
    );
    expect([...names].sort(compareScopeNames)).toEqual(previous);
  });
});

describe("sampleIndices", () => {
  it("returns every index when k >= n", () => {
    expect(sampleIndices(3, 5)).toEqual([0, 1, 2]);
  });

  it("returns k distinct in-range indices", () => {
    let seed = 1;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const picked = sampleIndices(1000, 200, rand);
    expect(picked).toHaveLength(200);
    expect(new Set(picked).size).toBe(200);
    expect(picked.every((i) => i >= 0 && i < 1000)).toBe(true);
  });
});

describe("estimateDirBytes", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "scope-bytes-"));
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("is exact when the directory fits in the sample", async () => {
    await fs.writeFile(path.join(dir, "1+A.jpeg"), Buffer.alloc(100));
    await fs.writeFile(path.join(dir, "2+A.jpeg"), Buffer.alloc(300));
    await fs.writeFile(path.join(dir, ".DS_Store"), Buffer.alloc(5000));
    await fs.mkdir(path.join(dir, "sub"));
    expect(await estimateDirBytes(dir, 10)).toBe(400);
  });

  it("scales the sample average by the entry count", async () => {
    for (let i = 0; i < 50; i++) {
      await fs.writeFile(path.join(dir, `${i}+A.jpeg`), Buffer.alloc(1000));
    }
    expect(await estimateDirBytes(dir, 7)).toBe(50_000);
  });

  it("returns 0 for a missing or empty directory", async () => {
    expect(await estimateDirBytes(path.join(dir, "nope"))).toBe(0);
    expect(await estimateDirBytes(dir)).toBe(0);
  });
});
