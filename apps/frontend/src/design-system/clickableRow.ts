import type { HTMLAttributes, KeyboardEvent } from "react";

/**
 * Props for a table row that opens a record: reachable with Tab, announced with a label,
 * and activated with Enter or Space. Keys pressed on controls inside the row (buttons, links)
 * are left to those controls.
 */
export function clickableRow(label: string, open: () => void): HTMLAttributes<HTMLElement> {
  return {
    tabIndex: 0,
    "aria-label": label,
    style: { cursor: "pointer" },
    onClick: open,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); }
    },
  };
}
