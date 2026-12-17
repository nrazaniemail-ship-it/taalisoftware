import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router";
import Projects from "./Projects";

describe("Project Launcher", () => {
  it("renders available project cards", () => {
    const { container } = render(<MemoryRouter><Projects /></MemoryRouter>);
    expect(screen.getByText("پروژه‌های در دسترس")).toBeInTheDocument();
    expect(screen.getByText("ارزیابی تعالی سازمانی ۱۴۰۵")).toBeInTheDocument();
    expect(container.querySelectorAll(".ant-col-xl-6")).toHaveLength(4);
  });
  it("exposes project progress accessibly", () => {
    render(<MemoryRouter><Projects /></MemoryRouter>);
    const progressBars = screen.getAllByRole("progressbar");
    expect(progressBars).toHaveLength(4);
    expect(progressBars[0]).toHaveAccessibleName("پیشرفت پروژه ارزیابی تعالی سازمانی ۱۴۰۵");
    expect(progressBars.map(bar => bar.getAttribute("aria-valuenow"))).toEqual(["68", "42", "100", "0"]);
  });
  it("navigates to the main project record", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    await user.click(screen.getAllByRole("button", { name: /مشاهده پرونده/ })[0]);
    expect(screen.getByText("پرونده اصلی ارزیابی تعالی")).toBeInTheDocument();
  });
  it("keeps project creation disabled until the API is available", () => {
    render(<MemoryRouter><Projects /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /ایجاد پروژه جدید/ })).toBeDisabled();
  });
});
