import { useState } from "react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";

let shouldThrow = true;
function Flaky() {
  const [n] = useState(0);
  if (shouldThrow) throw new Error("boom");
  return <p>محتوای سالم {n}</p>;
}

describe("ErrorBoundary", () => {
  afterEach(() => { shouldThrow = true; vi.restoreAllMocks(); });

  it("shows a recovery screen instead of a blank page and recovers on retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    render(<ErrorBoundary><Flaky /></ErrorBoundary>);
    expect(screen.getByText("مشکلی در نمایش این صفحه پیش آمد")).toBeInTheDocument();
    shouldThrow = false;
    await user.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(screen.getByText(/محتوای سالم/)).toBeInTheDocument();
  });

  it("renders children untouched when nothing fails", () => {
    shouldThrow = false;
    render(<ErrorBoundary><Flaky /></ErrorBoundary>);
    expect(screen.getByText(/محتوای سالم/)).toBeInTheDocument();
  });
});
