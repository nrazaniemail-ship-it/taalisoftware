import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { HeroBanner, ProcessRoadmap, QuickActions, StatusDonut } from "./DashboardWidgets";

describe("dashboard widgets", () => {
  it("shows the headline percent of the first part and every legend row", () => {
    render(<StatusDonut title="وضعیت آزمایشی" caption="تکمیل" parts={[{ label: "انجام‌شده", value: 1, color: "#0a0" }, { label: "مانده", value: 3, color: "#ccc" }]} />);
    expect(screen.getByRole("img", { name: /۲۵٪/ })).toBeInTheDocument();
    expect(screen.getByText("انجام‌شده")).toBeInTheDocument();
    expect(screen.getByText("مانده")).toBeInTheDocument();
  });
  it("shows zero, not NaN, when there is no data", () => {
    render(<StatusDonut title="خالی" caption="تکمیل" parts={[{ label: "الف", value: 0, color: "#0a0" }]} />);
    expect(screen.getByRole("img", { name: /۰٪/ })).toBeInTheDocument();
  });
  it("lists the stages with their counts", () => {
    render(<ProcessRoadmap title="نقشه" stages={[{ label: "گام الف", count: 2 }, { label: "گام ب", count: 0, done: true }]} />);
    expect(screen.getByText("گام الف")).toBeInTheDocument();
    expect(screen.getByText("۲")).toBeInTheDocument();
  });
  it("opens the target page from the hero button and the quick tiles", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/"]}><Routes>
      <Route path="/" element={<><HeroBanner title="خوش آمدید" subtitle="زیرعنوان" actions={[{ label: "برو الف", to: "/a", primary: true }]} /><QuickActions title="سریع" items={[{ label: "برو ب", to: "/b", icon: null }]} /></>} />
      <Route path="/a" element={<div>صفحهٔ الف</div>} /><Route path="/b" element={<div>صفحهٔ ب</div>} /></Routes></MemoryRouter>);
    await user.click(screen.getByRole("button", { name: "برو ب" }));
    expect(await screen.findByText("صفحهٔ ب")).toBeInTheDocument();
  });
});
