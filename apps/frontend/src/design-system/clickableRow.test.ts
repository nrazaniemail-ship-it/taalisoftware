import type { KeyboardEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { clickableRow } from "./clickableRow";

const key = (k: string, same: boolean) => {
  const el = {};
  return { key: k, target: same ? el : {}, currentTarget: el, preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLElement>;
};

describe("clickableRow", () => {
  it("is focusable, labelled and opens on click", () => {
    const open = vi.fn();
    const p = clickableRow("مشاهده", open);
    expect(p.tabIndex).toBe(0);
    expect(p["aria-label"]).toBe("مشاهده");
    p.onClick?.({} as never);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("opens on Enter and Space of the row itself, but not on keys from inner controls", () => {
    const open = vi.fn();
    const p = clickableRow("x", open);
    p.onKeyDown?.(key("Enter", true));
    p.onKeyDown?.(key(" ", true));
    p.onKeyDown?.(key("a", true));
    p.onKeyDown?.(key("Enter", false));
    expect(open).toHaveBeenCalledTimes(2);
  });
});
