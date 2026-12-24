import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import LoginCalendar from "./LoginCalendar";

// 24 Dec 2026 is 3 Dey 1405
const login = new Date(2026, 11, 24, 9, 5).toISOString();
const logout = new Date(2026, 11, 24, 17, 30).toISOString();

describe("sign-in calendar", () => {
  it("opens on the month of the latest event and marks days that have events", () => {
    render(<LoginCalendar events={[{ at: logout, kind: "logout" }, { at: login, kind: "login" }]} />);
    expect(screen.getByText("دی ۱۴۰۵")).toBeInTheDocument();
    expect(screen.getByRole("gridcell", { name: "۳ دی، ۲ رویداد" })).toBeInTheDocument();
  });

  it("lists the times of the selected day", async () => {
    const user = userEvent.setup();
    render(<LoginCalendar events={[{ at: logout, kind: "logout" }, { at: login, kind: "login" }]} />);
    await user.click(screen.getByRole("gridcell", { name: "۳ دی، ۲ رویداد" }));
    expect(await screen.findByText(/ورود/)).toBeInTheDocument();
    expect(screen.getByText(/خروج/)).toBeInTheDocument();
  });

  it("moves between months", async () => {
    const user = userEvent.setup();
    render(<LoginCalendar events={[{ at: login, kind: "login" }]} />);
    await user.click(screen.getByRole("button", { name: "ماه بعد" }));
    expect(screen.getByText("بهمن ۱۴۰۵")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ماه قبل" }));
    await user.click(screen.getByRole("button", { name: "ماه قبل" }));
    expect(screen.getByText("آذر ۱۴۰۵")).toBeInTheDocument();
  });
});
