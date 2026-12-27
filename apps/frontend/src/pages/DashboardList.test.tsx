import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardList from "./DashboardList";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const data: Record<string, unknown> = {
  "/center/organizations": [
    { id: "o1", code: "ORG-1", displayName: "سازمان قدیمی", status: "active", projectCount: 1, registeredYear: 1403 },
    { id: "o2", code: "ORG-2", displayName: "سازمان تازه", status: "active", projectCount: 0, registeredYear: 1404 },
  ],
  "/center/projects": [
    { id: "p1", code: "PRJ-1", title: "پروژه آماده", status: "draft", organizationName: "سازمان الف", team: [] },
    { id: "p2", code: "PRJ-2", title: "پروژه لغوشده", status: "cancelled", organizationName: "سازمان ب", team: [] },
    { id: "p3", code: "PRJ-3", title: "پروژه تمام‌شده", status: "completed", organizationName: "سازمان ج", team: [] },
    { id: "p4", code: "PRJ-4", title: "پروژه در ارزیابی", status: "assessment_in_progress", organizationName: "سازمان د", team: [] },
  ],
  "/center/submissions": [
    { id: "s1", kind: "statement", title: "الف", status: "pending", organizationName: "سازمان منتظر", projectId: "p1", projectTitle: "پروژه آماده", submittedAt: "2026-12-19T08:00:00Z", submittedByName: "x" },
    { id: "s2", kind: "statement", title: "ب", status: "accepted", organizationName: "سازمان پذیرفته", projectId: "p1", projectTitle: "پروژه آماده", submittedAt: "2026-12-01T08:00:00Z", submittedByName: "x" },
  ],
};
const renderAt = (kind: string) => render(
  <MemoryRouter initialEntries={[`/dash/${kind}`]}><Routes><Route path="/dash/:kind" element={<DashboardList />} /></Routes></MemoryRouter>,
);

describe("DashboardList (real API)", () => {
  beforeEach(() => { apiRequest.mockReset(); apiRequest.mockImplementation((path: string) => Promise.resolve(data[path])); });

  it("lists organizations and narrows them by registration year", async () => {
    const user = userEvent.setup();
    renderAt("organizations");
    expect(await screen.findByText("سازمان قدیمی")).toBeInTheDocument();
    expect(screen.getByText("سازمان تازه")).toBeInTheDocument();
    await user.click(screen.getByText(/^۱۴۰۳/, { selector: ".ant-radio-button-wrapper span" }));
    expect(screen.getByText("سازمان قدیمی")).toBeInTheDocument();
    expect(screen.queryByText("سازمان تازه")).not.toBeInTheDocument();
    await user.click(screen.getByText("همهٔ سال‌ها", { selector: ".ant-radio-button-wrapper span" }));
    expect(screen.getByText("سازمان تازه")).toBeInTheDocument();
  });

  it("shows only running projects", async () => {
    renderAt("projects");
    expect(await screen.findByText("پروژه آماده")).toBeInTheDocument();
    expect(screen.getByText("پروژه در ارزیابی")).toBeInTheDocument();
    expect(screen.queryByText("پروژه لغوشده")).not.toBeInTheDocument();
    expect(screen.queryByText("پروژه تمام‌شده")).not.toBeInTheDocument();
  });

  it("separates pending and accepted documents", async () => {
    const view = renderAt("pending");
    expect(await screen.findByText("سازمان منتظر")).toBeInTheDocument();
    expect(screen.queryByText("سازمان پذیرفته")).not.toBeInTheDocument();
    view.unmount();
    renderAt("accepted");
    expect(await screen.findByText("سازمان پذیرفته")).toBeInTheDocument();
    expect(screen.queryByText("سازمان منتظر")).not.toBeInTheDocument();
  });

  it("shows an error when loading fails", async () => {
    apiRequest.mockImplementation(() => Promise.reject(new Error("خطای سرور")));
    renderAt("projects");
    expect(await screen.findByText("خطای سرور")).toBeInTheDocument();
  });
});
