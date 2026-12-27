import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import ActiveStatusTag from "./ActiveStatusTag";

describe("ActiveStatusTag", () => {
  it("labels active and inactive states with text", () => {
    const { rerender } = render(<ActiveStatusTag status="active" />);
    expect(screen.getByText("فعال")).toBeInTheDocument();
    rerender(<ActiveStatusTag status="archived" />);
    expect(screen.getByText("غیرفعال")).toBeInTheDocument();
  });
});
