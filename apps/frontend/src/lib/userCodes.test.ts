import { describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import * as store from "./legacyPeople";

interface P { id: string; directoryCode: string; roles: string[] }

describe("Center user codes follow the role", () => {
  it("seed users get role prefixes and unique codes", async () => {
    const rows = await demoRequest<P[]>("/center/directory");
    const codes = rows.map((r) => r.directoryCode);
    expect(new Set(codes).size).toBe(codes.length);
    for (const r of rows) {
      if (r.roles.includes("lead_assessor")) expect(r.directoryCode.startsWith("LA-")).toBe(true);
      else if (r.roles.includes("assessor")) expect(r.directoryCode.startsWith("AS-")).toBe(true);
    }
  });
  it("re-issues the code when the role changes", async () => {
    const created = await demoRequest<P>("/center/directory", { method: "POST", body: { fullName: "کاربر کد", email: "code-test@example.test", directoryType: "assessor" } });
    expect(created.directoryCode.startsWith("AS-")).toBe(true);
    const upgraded = await demoRequest<P>(`/center/directory/${created.id}/roles`, { method: "POST", body: { roleCode: "lead_assessor", action: "grant" } });
    expect(upgraded.directoryCode.startsWith("LA-")).toBe(true);
    const all = await demoRequest<P[]>("/center/directory");
    expect(all.filter((r) => r.directoryCode === upgraded.directoryCode)).toHaveLength(1);
  });
});

describe("Club user codes follow the role", () => {
  it("numbers per role and re-issues on a role change", () => {
    localStorage.removeItem("taali2");
    store.createFirstHead("سرارزیاب", "h@example.test", "9999");
    store.savePerson({ n: "الف", r: "e", em: "a@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "ب", r: "e", em: "b@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "ج", r: "z", em: "c@example.test", de: 0, ee: 0 });
    store.ensureCodes();
    const by = (n: string) => store.listPeople().find((x) => x.n === n)!;
    expect(by("سرارزیاب").code).toBe("LA-001");
    expect(by("الف").code).toBe("AS-001");
    expect(by("ب").code).toBe("AS-002");
    expect(by("ج").code).toBe("DC-001");
    store.savePerson({ id: by("ب").id, n: "ب", r: "z", em: "b@example.test", de: 0, ee: 0 });
    expect(by("ب").code).toBe("DC-002");
  });
});
