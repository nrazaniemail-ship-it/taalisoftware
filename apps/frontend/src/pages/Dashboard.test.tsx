import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const data: Record<string, unknown> = {
  "/center/organizations": [{ id: "o1", status: "active" }, { id: "o2", status: "active" }, { id: "o3", status: "inactive" }],
  "/center/projects": [
    { id: "p1", code: "PRJ-1", title: "پروژه الف", status: "draft", organizationName: "سازمان الف", team: [] },
    { id: "p2", code: "PRJ-2", title: "پروژه لغوشده", status: "cancelled", organizationName: "سازمان ب", team: [] },
    { id: "p3", code: "PRJ-3", title: "پروژه تمام‌شده", status: "completed", organizationName: "سازمان ج", team: [] },
  ],
  "/center/submissions": [
    { id: "s1", kind: "statement", title: "اظهارنامه ۱۴۰۵", status: "pending", organizationName: "سازمان الف", projectTitle: "پروژه الف", submittedAt: "2026-12-19T08:00:00Z" },
    { id: "s2", kind: "statement", title: "قدیمی", status: "accepted", organizationName: "سازمان الف", projectTitle: "پروژه الف", submittedAt: "2026-12-01T08:00:00Z" },
  ],
};
const renderDashboard = () => render(<MemoryRouter><Dashboard /></MemoryRouter>);

describe("Dashboard (real API)", () => {
  beforeEach(() => { apiRequest.mockReset(); apiRequest.mockImplementation((path: string) => Promise.resolve(data[path])); });

  it("computes the metrics from API data", async () => {
    renderDashboard();
    expect(await screen.findByText("پروژه الف")).toBeInTheDocument();
    const metric = (title: string) => screen.getByText(title).closest(".metric-card") as HTMLElement;
    expect(metric("سازمان‌های ثبت‌شده")).toHaveTextContent("۲");
    expect(metric("پروژه‌های جاری")).toHaveTextContent("۱");
    expect(metric("اسناد در انتظار بررسی")).toHaveTextContent("۱");
    expect(metric("اسناد پذیرفته‌شده")).toHaveTextContent("۱");
  });

  it("shows the finished-projects box and opens the level chart page from it", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/"]}><Routes><Route path="/" element={<Dashboard />} /><Route path="/completed" element={<div>صفحه سطوح</div>} /></Routes></MemoryRouter>);
    await screen.findByText("پروژه الف");
    const box = screen.getByText("پروژه‌های ارزیابی تکمیل‌شده").closest(".metric-card") as HTMLElement;
    expect(box).toHaveTextContent("۱");
    await user.click(box);
    expect(await screen.findByText("صفحه سطوح")).toBeInTheDocument();
  });

  it("hides cancelled projects and lists the latest submissions", async () => {
    renderDashboard();
    expect(await screen.findByText("اظهارنامه: اظهارنامه ۱۴۰۵")).toBeInTheDocument();
    expect(screen.queryByText("پروژه لغوشده")).not.toBeInTheDocument();
  });

  it("shows an error when the API fails", async () => {
    apiRequest.mockImplementation(() => Promise.reject(new Error("دسترسی ندارید")));
    renderDashboard();
    expect(await screen.findByText("دسترسی ندارید")).toBeInTheDocument();
  });

  it("keeps the project table readable at the mobile breakpoint", async () => {
    renderDashboard();
    await screen.findByText("پروژه الف");
    expect(screen.getByRole("columnheader", { name: "نام پروژه" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "سازمان" })).not.toBeInTheDocument();
  });
});
