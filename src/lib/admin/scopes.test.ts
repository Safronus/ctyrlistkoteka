import { describe, expect, it } from "vitest";
import { compareScopeNames } from "./scopes";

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
