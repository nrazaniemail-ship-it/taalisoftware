import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import CenterRules from "./CenterRules";

describe("CenterRules (ضوابط ارزیابی)", () => {
  it("shows the eight steps of the excellence path first", () => {
    render(<CenterRules />);
    expect(screen.getByRole("heading", { name: "ضوابط ارزیابی" })).toBeInTheDocument();
    expect(screen.getByText("دریافت اظهارنامه")).toBeInTheDocument();
    expect(screen.getByText("تعیین نتیجه نهایی ارزیابی")).toBeInTheDocument();
  });

  it("lists declaration levels, the 1000-point weights and the award levels in their tabs", async () => {
    const user = userEvent.setup();
    render(<CenterRules />);
    await user.click(screen.getByRole("tab", { name: "اظهارنامه" }));
    expect(await screen.findByText("سطح تندیس")).toBeInTheDocument();
    expect(screen.getByText("Microsoft Word")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "ارزیابی" }));
    expect(await screen.findByText("ماتریس امتیازدهی برای توانمندسازها")).toBeInTheDocument();
    expect(screen.getByText("ماتریس امتیازدهی برای نتایج")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "سطوح تعالی" }));
    expect(await screen.findByText("تندیس زرین")).toBeInTheDocument();
    expect(screen.getByText("تقدیرنامه ۵ ستاره")).toBeInTheDocument();
  });

  it("states the balance rules and evaluates a sample", async () => {
    const user = userEvent.setup();
    render(<CenterRules />);
    await user.click(screen.getByRole("tab", { name: "شاخص‌های تعادل تعالی" }));
    expect(await screen.findByText(/۲۰٪ امتیاز کل/)).toBeInTheDocument();
    expect(screen.getByText(/سطح پیشنهادی/)).toHaveTextContent("تندیس سیمین");
  });
});
