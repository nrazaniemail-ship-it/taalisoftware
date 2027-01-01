import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import PersonName from "./PersonName";

describe("PersonName", () => {
  it("shows rank 0 as a superscript for an assessor without earlier cycles", () => {
    const { container } = render(<PersonName userId="u-x" name="مریم کاظمی" />);
    expect(screen.getByText("مریم کاظمی")).toBeInTheDocument();
    const sup = container.querySelector("sup.rank-sup");
    expect(sup).not.toBeNull();
    expect(sup?.textContent).toBe("۰");
  });
  it("shows no superscript for people who are not assessors", () => {
    const { container } = render(<PersonName userId="u-x" name="مسئول تعالی" rankable={false} />);
    expect(container.querySelector("sup")).toBeNull();
    expect(screen.getByText("مسئول تعالی")).toBeInTheDocument();
  });
});
