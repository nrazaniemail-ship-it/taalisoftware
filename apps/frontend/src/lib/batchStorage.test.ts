import { describe, expect, it } from "vitest";
import { startBatch } from "./batchStorage";

describe("batchStorage", () => {
  it("holds writes to the batched keys in memory until flush and restores storage afterwards", () => {
    localStorage.setItem("other", "a");
    const batch = startBatch(["k"]);
    localStorage.setItem("k", "1");
    localStorage.setItem("k", "2");
    localStorage.setItem("other", "b");
    expect(localStorage.getItem("k")).toBe("2"); // reads see the held value
    expect(localStorage.getItem("other")).toBe("b"); // other keys are written straight away
    batch.flush();
    batch.stop();
    expect(localStorage.getItem("k")).toBe("2");
    localStorage.setItem("k", "3");
    expect(localStorage.getItem("k")).toBe("3"); // plain behaviour is back
    localStorage.removeItem("k"); localStorage.removeItem("other");
  });
  it("writes held values when the batch stops without a flush", () => {
    const batch = startBatch(["k2"]);
    localStorage.setItem("k2", "x");
    batch.stop();
    expect(localStorage.getItem("k2")).toBe("x");
    localStorage.removeItem("k2");
  });
});
