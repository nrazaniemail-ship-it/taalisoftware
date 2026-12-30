import { describe, expect, it } from "vitest";
import { uniqueId } from "./uniqueId";
import { listPeople, savePerson } from "./legacyPeople";

describe("unique ids", () => {
  it("never repeat inside one millisecond, even with the same random draw", () => {
    const ids = new Set(Array.from({ length: 500 }, () => uniqueId("q")));
    expect(ids.size).toBe(500);
  });
  it("gives two people created together different ids", () => {
    savePerson({ n: "الف", r: "e", em: "a1@example.test", de: 0, ee: 0 });
    savePerson({ n: "ب", r: "e", em: "b1@example.test", de: 0, ee: 0 });
    const ids = listPeople().map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
