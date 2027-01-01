import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CenterRules from "./CenterRules";

vi.mock("../lib/api", () => ({ apiRequest: () => Promise.resolve([]) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

describe("CenterRules (ضوابط ارزیابی)", () => {
  it("shows the eight steps of the excellence path first", () => {
    render(<CenterRules />);
    expect(screen.getByRole("heading", { name: "ضوابط ارزیابی" })).toBeInTheDocument();
    expect(screen.getByText("دریافت اظهارنامه")).toBeInTheDocument();
    expect(screen.getByText("تعیین نتیجه نهایی ارزیابی")).toBeInTheDocument();
  });

  it("merges «مسیر تعالی شما»: a click on a step opens its guide", async () => {
    const user = userEvent.setup();
    render(<CenterRules />);
    expect(screen.queryByRole("region", { name: /راهنمای گام/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /دریافت اظهارنامه/ }));
    expect(screen.getByRole("region", { name: "راهنمای گام ۱" })).toHaveTextContent("چه کسی انجام می‌دهد");
    await user.click(screen.getByRole("button", { name: /دریافت اظهارنامه/ }));
    expect(screen.queryByRole("region", { name: /راهنمای گام/ })).toBeNull();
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
