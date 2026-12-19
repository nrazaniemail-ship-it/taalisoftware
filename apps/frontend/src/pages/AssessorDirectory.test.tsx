import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssessorDirectory } from "./Projects";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const people = [
  { id: "p1", userId: "u1", directoryCode: "AS-1", fullName: "سارا احمدی", email: "s@x.test", directoryType: "assessor", specialties: ["راهبرد"], qualificationStatus: "qualified", isActive: true, roles: ["assessor", "lead_assessor"] },
  { id: "p2", userId: "u2", directoryCode: "AS-2", fullName: "علی رضایی", email: "a@x.test", directoryType: "assessor", specialties: [], qualificationStatus: "pending", isActive: false, roles: ["assessor"] },
];

describe("AssessorDirectory (real API)", () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockImplementation((path: string) => Promise.resolve(path.startsWith("/center/projects")
      ? [{ status: "completed", team: [{ userId: "u1" }] }, { status: "draft", team: [{ userId: "u1" }] }]
      : people));
  });

  it("lists assessors from the directory API with project counts", async () => {
    render(<AssessorDirectory />);
    expect(await screen.findByText("سارا احمدی")).toBeInTheDocument();
    expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    expect(screen.getByText("2 (تکمیل‌شده: 1)")).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/center/directory?type=assessor", "token");
  });
});
