import { describe, expect, it } from "vitest";
import { progressOf, stepStates, STEP_TITLES } from "./projectSteps";

describe("projectSteps", () => {
  it("has the eight steps of the excellence path", () => { expect(STEP_TITLES).toHaveLength(8); });
  it("derives the first and last step from the project's status", () => {
    expect(stepStates("draft")[0]).toBe("wait");
    expect(stepStates("submitted")[0]).toBe("process");
    expect(stepStates("assessment_in_progress")[0]).toBe("finish");
    expect(stepStates("assessment_in_progress")[1]).toBe("process");
    expect(progressOf(stepStates("draft"))).toBe(0);
    expect(progressOf(stepStates("completed"))).toBe(100);
  });
  it("lets the middle steps run in parallel and counts only finished ones", () => {
    const s = stepStates("assessment_in_progress", { "2": "finish", "3": "process", "4": "finish" });
    expect(s[2]).toBe("finish"); expect(s[3]).toBe("process"); expect(s[4]).toBe("finish");
    expect(progressOf(s)).toBe(38);
    expect(stepStates("draft", { "2": "finish" })[2]).toBe("wait");
  });
});
