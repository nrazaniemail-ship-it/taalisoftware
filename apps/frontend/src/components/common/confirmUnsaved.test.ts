import { describe, expect, it, vi } from "vitest";
import { closeOrConfirm } from "./confirmUnsaved";

describe("closeOrConfirm", () => {
  it("closes immediately when the form is untouched", () => {
    const close = vi.fn();
    closeOrConfirm({ isFieldsTouched: () => false }, close);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("does not close at once when the user typed something", () => {
    const close = vi.fn();
    closeOrConfirm({ isFieldsTouched: () => true }, close);
    expect(close).not.toHaveBeenCalled();
  });
});
