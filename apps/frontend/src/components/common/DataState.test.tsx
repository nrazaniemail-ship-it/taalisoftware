import { render } from "@testing-library/react";
import { fireEvent, screen } from "@testing-library/dom";
import { describe, expect, it, vi } from "vitest";
import DataState from "./DataState";

describe("DataState", () => {
  it("shows a loading message", () => {
    render(<DataState status="loading" />);
    expect(screen.getByRole("status")).toHaveTextContent("در حال بارگذاری اطلاعات");
  });

  it("shows the empty state", () => {
    render(<DataState status="empty" emptyDescription="موردی پیدا نشد" />);
    expect(screen.getByText("موردی پیدا نشد")).toBeInTheDocument();
  });

  it("shows an error and invokes retry", () => {
    const onRetry = vi.fn();
    render(<DataState status="error" errorMessage="خطای آزمایشی" onRetry={onRetry} />);
    expect(screen.getByText("خطای آزمایشی")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تلاش مجدد" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("renders successful content", () => {
    render(<DataState status="success"><span>محتوای موفق</span></DataState>);
    expect(screen.getByText("محتوای موفق")).toBeInTheDocument();
  });
});
