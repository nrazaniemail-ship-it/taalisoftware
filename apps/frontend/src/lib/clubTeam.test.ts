import { beforeEach, describe, expect, it } from "vitest";
import * as E from "./legacyEval";
import { projectLead, projectTeam } from "./legacyProjEv360";
import * as store from "./legacyPeople";
import { clubPrefix } from "./personCode";

const person = (n: string) => store.listPeople().find((x) => x.n === n)!;

describe("club project team editing and the juror role", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("replaces the derived team with the chosen lead and assessors and validates roles", () => {
    store.createFirstHead("سرارزیاب الف", "a@example.test", "1567");
    store.savePerson({ n: "ارزیاب ب", r: "e", em: "b@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "ارزیاب ج", r: "e", em: "c@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "داور د", r: "d", em: "d@example.test", de: 0, ee: 0 });
    store.savePerson({ n: "سرارزیاب ف", r: "h", em: "f@example.test", de: 0, ee: 0 });
    const a = person("سرارزیاب الف"), b = person("ارزیاب ب"), c = person("ارزیاب ج"), d = person("داور د"), f = person("سرارزیاب ف");
    const id = E.createEvaluation({ name: "آزمون", by: "" });
    expect(E.setEvalTeam(id, b.id, [c.id])).not.toBe("");
    expect(E.setEvalTeam(id, a.id, [])).not.toBe("");
    expect(E.setEvalTeam(id, a.id, [d.id])).not.toBe("");
    expect(E.setEvalTeam(id, a.id, [a.id])).not.toBe("");
    expect(E.setEvalTeam(id, a.id, [b.id, c.id])).toBe("");
    const p = E.getEvaluation(id)!;
    expect(projectLead(p)?.id).toBe(a.id);
    expect(projectTeam(p).map((x) => x.id)).toEqual([a.id, b.id, c.id]);
    expect(E.setEvalTeam(id, f.id, [c.id])).toBe("");
    expect(projectTeam(E.getEvaluation(id)!).map((x) => x.id)).toEqual([f.id, c.id]);
  });
  it("labels and codes the juror role", () => {
    store.createFirstHead("سرارزیاب الف", "a@example.test", "1567");
    store.savePerson({ n: "داور د", r: "d", em: "d@example.test", de: 0, ee: 0 });
    expect(store.ROLE_LABEL.d).toBe("داور");
    expect(clubPrefix("d")).toBe("DJ");
    expect(person("داور د").code?.startsWith("DJ-")).toBe(true);
  });
});
