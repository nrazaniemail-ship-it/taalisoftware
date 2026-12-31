import { describe, expect, it } from "vitest";
import { ARCHIVE_STEP, PROJECT_STEP_TITLES, progressOf, stepPercent, stepStates, STEP_TITLES } from "./projectSteps";

describe("projectSteps", () => {
  it("has the nine steps of the excellence path, the ninth being the 360° evaluation", () => { expect(STEP_TITLES).toHaveLength(9); expect(STEP_TITLES[8]).toBe("ارزشیابی ۳۶۰ درجه"); });
  it("adds a tenth project step, «اسناد و آرشیو», which opens with the assessment and follows its own state", () => {
    expect(PROJECT_STEP_TITLES).toHaveLength(10); expect(PROJECT_STEP_TITLES[ARCHIVE_STEP]).toBe("اسناد و آرشیو");
    expect(stepStates("assessment_in_progress", undefined, "wait", "process")[ARCHIVE_STEP]).toBe("process");
    expect(stepStates("draft", undefined, "wait", "finish")[ARCHIVE_STEP]).toBe("wait");
    expect(stepStates("completed")[ARCHIVE_STEP]).toBe("wait");
  });
  it("derives the first and last step from the project's status", () => {
    expect(stepStates("draft")[0]).toBe("wait");
    expect(stepStates("submitted")[0]).toBe("process");
    expect(stepStates("assessment_in_progress")[0]).toBe("finish");
    expect(stepStates("assessment_in_progress")[1]).toBe("process");
    expect(progressOf(stepStates("draft"))).toBe(0);
    expect(progressOf(stepStates("completed", undefined, "finish", "finish"))).toBe(100);
    expect(stepStates("completed")[8]).toBe("wait");
    expect(stepStates("assessment_in_progress", undefined, "process")[8]).toBe("process");
    expect(stepStates("draft", undefined, "finish")[8]).toBe("wait");
  });
  it("lets the middle steps run in parallel and counts only finished ones", () => {
    const s = stepStates("assessment_in_progress", { "2": "finish", "3": "process", "4": "finish" });
    expect(s[2]).toBe("finish"); expect(s[3]).toBe("process"); expect(s[4]).toBe("finish");
    expect(progressOf(s)).toBe(30);
    expect(stepStates("draft", { "2": "finish" })[2]).toBe("wait");
  });
  it("computes the progress of a step card", () => {
    expect(stepPercent("finish")).toBe(100); expect(stepPercent("wait")).toBe(0); expect(stepPercent("process")).toBe(50);
    expect(stepPercent("process", 3, 4)).toBe(75); expect(stepPercent("process", 4, 4)).toBe(99);
  });
});
