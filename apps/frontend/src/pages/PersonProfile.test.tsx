import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import PersonProfile from "./PersonProfile";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const line = (id: string, title: string, role: string, status: string) => ({ role, project: { id, code: `C-${id}`, title, status, organizationName: "سازمان الف" } });
const profile = {
  person: { id: "p-1", userId: "u-1", directoryCode: "D-1", fullName: "مریم کاظمی", email: null, phone: null, directoryType: "assessor", specialties: [], experienceYears: 5, qualificationStatus: "qualified", isActive: true, roles: ["assessor"] },
  officerOf: [],
  tasks: [line("a", "پروژه جاری", "سرارزیاب", "assessment_in_progress")],
  history: [line("b", "پروژه تمام‌شده", "ارزیاب", "completed")],
  logins: [{ at: new Date(2026, 11, 24, 9, 0).toISOString(), kind: "login" }],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/directory/u-1"]}>
      <Routes><Route path="/directory/:id" element={<PersonProfile />} /></Routes>
    </MemoryRouter>,
  );
}

describe("person profile", () => {
  beforeEach(() => { apiRequest.mockReset(); apiRequest.mockResolvedValue(profile); });

  it("loads the profile by id and shows the person's name", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "مریم کاظمی" })).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/center/directory/u-1/profile", "token");
  });

  it("shows current tasks with the role in each project", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("tab", { name: /وظایف/ }));
    expect(await screen.findByText("پروژه جاری")).toBeInTheDocument();
    expect(screen.getByText("سرارزیاب")).toBeInTheDocument();
  });

  it("shows finished projects under collaboration history", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("tab", { name: /سابقه همکاری/ }));
    expect(await screen.findByText("پروژه تمام‌شده")).toBeInTheDocument();
  });

  it("shows the sign-in calendar", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("tab", { name: "تاریخچه ورود به برنامه" }));
    expect(await screen.findByText("دی ۱۴۰۵")).toBeInTheDocument();
  });

  it("reports a failed load", async () => {
    apiRequest.mockRejectedValue(new Error("پروفایل یافت نشد."));
    renderPage();
    expect(await screen.findByText("پروفایل یافت نشد.")).toBeInTheDocument();
  });
});
