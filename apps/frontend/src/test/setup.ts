import * as jestDomMatchers from "@testing-library/jest-dom/matchers";
import { expect } from "vitest";

expect.extend(jestDomMatchers);
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// the sample backend keeps its old built-in demo organizations only under test
(globalThis as { __NEJAT_OLD_SEED__?: boolean }).__NEJAT_OLD_SEED__ = true;

afterEach(() => cleanup());

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

class ResizeObserverMock implements ResizeObserver {
  constructor(callback: ResizeObserverCallback) { void callback; }
  observe(target: Element, options?: ResizeObserverOptions) { void target; void options; }
  unobserve(target: Element) { void target; }
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;
HTMLElement.prototype.scrollIntoView = () => undefined;
