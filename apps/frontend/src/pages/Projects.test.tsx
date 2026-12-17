import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import Projects from "./Projects";

describe("Project Launcher", () => {
  it("renders available project cards", () => {
    const { container } = render(<Projects />);
    expect(screen.getByText("پروژه‌های در دسترس")).toBeInTheDocument();
    expect(screen.getByText("ارزیابی تعالی سازمانی ۱۴۰۵")).toBeInTheDocument();
    expect(container.querySelectorAll(".ant-col-xl-6")).toHaveLength(4);
  });

  it("exposes each project progress with an accessible name and numeric value", () => {
    render(<Projects />);
    const progressBars = screen.getAllByRole("progressbar");
    expect(progressBars).toHaveLength(4);
    expect(progressBars[0]).toHaveAccessibleName("پیشرفت پروژه ارزیابی تعالی سازمانی ۱۴۰۵");
    expect(progressBars.map((bar) => bar.getAttribute("aria-valuenow"))).toEqual(["68", "42", "100", "0"]);
    expect(progressBars.every((bar) => bar.getAttribute("aria-valuemin") === "0" && bar.getAttribute("aria-valuemax") === "100")).toBe(true);
  });

  it("provides a unique accessible name for each project action", () => {
    render(<Projects />);
    const actions = screen.getAllByRole("button", { name: /ورود به پروژه/ });
    expect(actions).toHaveLength(4);
    expect(new Set(actions.map((action) => action.getAttribute("aria-label"))).size).toBe(4);
  });

  it("opens a non-persistent project preview", async () => {
    const user = userEvent.setup();
    render(<Projects />);
    await user.click(screen.getAllByRole("button", { name: /ورود به پروژه/ })[0]);
    expect(await screen.findByText(/هنوز فضای عملیاتی یا داده‌ای در Backend ایجاد نمی‌کند/)).toBeInTheDocument();
  });

  it("keeps project creation disabled in the mock preview", () => {
    render(<Projects />);
    expect(screen.getByRole("button", { name: /ایجاد پروژه جدید/ })).toBeDisabled();
  });
});
