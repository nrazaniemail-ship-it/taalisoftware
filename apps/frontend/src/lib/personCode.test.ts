import { describe, expect, it } from "vitest";
import { centerPrefix, clubPrefix, nextCode, reissueCode } from "./personCode";

describe("role-based codes", () => {
  it("picks the prefix from the highest duty", () => {
    expect(centerPrefix(["assessor", "lead_assessor"], "assessor")).toBe("LA");
    expect(centerPrefix(["assessor"], "assessor")).toBe("AS");
    expect(centerPrefix(["nejat_expert", "center_head"], "center_staff")).toBe("HD");
    expect(centerPrefix(["excellence_officer"], "excellence_officer")).toBe("EO");
    expect(centerPrefix([], "center_staff")).toBe("ST");
    expect(clubPrefix("m")).toBe("CH");
    expect(clubPrefix("h")).toBe("LA");
    expect(clubPrefix("e")).toBe("AS");
    expect(clubPrefix("z")).toBe("DC");
  });
  it("numbers per prefix and never repeats a code", () => {
    expect(nextCode("AS", [])).toBe("AS-001");
    expect(nextCode("AS", ["AS-001", "AS-004", "LA-009"])).toBe("AS-005");
    expect(nextCode("LA", ["AS-004", "LA-009"])).toBe("LA-010");
  });
  it("keeps the code while the role stays and re-issues it on a role change", () => {
    expect(reissueCode("AS-003", "AS", ["AS-003"])).toBe("AS-003");
    expect(reissueCode("AS-003", "LA", ["AS-003", "LA-001"])).toBe("LA-002");
    expect(reissueCode(undefined, "ST", [])).toBe("ST-001");
  });
});
