import { describe, expect, it } from "vitest";
import { CENTER_DEFAULT, CENTER_LOCKED, CENTER_SECTIONS, CLUB_DEFAULT, CLUB_LOCKED, CLUB_SECTIONS, canOpen, mergeMatrix } from "./accessMatrix";

describe("access table", () => {
  it("starts from the defaults and drops unknown roles and sections", () => {
    const m = mergeMatrix({ assessor: ["/projects", "/nope"], ghost: ["/"] }, CENTER_DEFAULT, CENTER_SECTIONS, CENTER_LOCKED);
    expect(m.assessor).toEqual(["/projects"]);
    expect("ghost" in m).toBe(false);
    expect(m.lead_assessor).toContain("/evaluation");
  });
  it("never lets the Center head lose a section", () => {
    const m = mergeMatrix({ center_head: [] }, CENTER_DEFAULT, CENTER_SECTIONS, CENTER_LOCKED);
    expect(m.center_head).toEqual(CENTER_SECTIONS.map((s) => s.key));
  });
  it("keeps users and settings open for the Club heads", () => {
    const m = mergeMatrix({ m: [], h: [] }, CLUB_DEFAULT, CLUB_SECTIONS, CLUB_LOCKED);
    expect(m.m).toEqual(["/portal/users", "/portal/settings"]);
    expect(m.h).toEqual(["/portal/users", "/portal/settings"]);
  });
  it("opens a section when any of a person's roles may", () => {
    expect(canOpen(CENTER_DEFAULT, ["assessor", "lead_assessor"], "/evaluation")).toBe(true);
    expect(canOpen(CENTER_DEFAULT, ["assessor"], "/evaluation")).toBe(true);
    expect(canOpen(CENTER_DEFAULT, ["nejat_expert"], "/evaluation")).toBe(false);
    expect(canOpen(CLUB_DEFAULT, ["z"], "/portal/legacy/eval")).toBe(false);
  });
});
