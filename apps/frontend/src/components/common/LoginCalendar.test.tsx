import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import LoginCalendar, { type CalendarEdit, type LoginEvent } from "./LoginCalendar";

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;
const show = (events: LoginEvent[], edits: CalendarEdit[] = []) => render(
  <MemoryRouter><Routes><Route path="*" element={<><LoginCalendar events={events} edits={edits} /><Where /></>} /></Routes></MemoryRouter>,
);

// 24 Dec 2026 is 3 Dey 1405
const login = new Date(2026, 11, 24, 9, 5).toISOString();
const logout = new Date(2026, 11, 24, 17, 30).toISOString();

describe("sign-in calendar", () => {
  it("opens on the month of the latest event and marks days that have events", () => {
    show([{ at: logout, kind: "logout" }, { at: login, kind: "login" }]);
    expect(screen.getByText("دی ۱۴۰۵")).toBeInTheDocument();
    expect(screen.getByRole("gridcell", { name: "۳ دی، ۲ رویداد" })).toBeInTheDocument();
  });

  it("lists the times of the selected day", async () => {
    const user = userEvent.setup();
    show([{ at: logout, kind: "logout" }, { at: login, kind: "login" }]);
    await user.click(screen.getByRole("gridcell", { name: "۳ دی، ۲ رویداد" }));
    expect(await screen.findByText(/ورود/)).toBeInTheDocument();
    expect(screen.getByText(/خروج/)).toBeInTheDocument();
  });

  it("moves between months", async () => {
    const user = userEvent.setup();
    show([{ at: login, kind: "login" }]);
    await user.click(screen.getByRole("button", { name: "ماه بعد" }));
    expect(screen.getByText("بهمن ۱۴۰۵")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ماه قبل" }));
    await user.click(screen.getByRole("button", { name: "ماه قبل" }));
    expect(screen.getByText("آذر ۱۴۰۵")).toBeInTheDocument();
  });

  it("marks a day with an edit and opens the edited project's steps from it", async () => {
    const user = userEvent.setup();
    const edit = new Date(2026, 11, 24, 10, 0).toISOString();
    show([{ at: login, kind: "login" }], [
      { at: edit, title: "پروژهٔ الف", href: "/projects/p1", chip: { label: "گام ۲: ارزیابی انفرادی", href: "/projects/p1/steps/2" }, text: "وضعیت گام را ویرایش کرد." },
      { at: edit, title: "پروژهٔ الف", href: "/projects/p1", chip: { label: "گام ۹: ارزشیابی", href: "/projects/p1/steps/9" } },
    ]);
    const cell = screen.getByRole("gridcell", { name: "۳ دی، ۱ رویداد، ویرایش" });
    expect(cell).toHaveTextContent("ویرایش");
    await user.click(cell);
    expect(await screen.findByText("ویرایش‌های این روز")).toBeInTheDocument();
    expect(screen.getAllByText("پروژهٔ الف")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "گام ۹: ارزشیابی" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/projects/p1/steps/9");
  });
});
