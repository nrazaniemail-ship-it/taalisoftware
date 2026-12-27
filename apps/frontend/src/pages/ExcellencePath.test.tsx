import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ExcellencePath from "./ExcellencePath";
import { STEP_TITLES } from "../lib/projectSteps";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

describe("ExcellencePath", () => {
  beforeEach(() => { apiRequest.mockReset(); apiRequest.mockResolvedValue([]); });

  it("shows the eight steps of the assessment process in order", async () => {
    render(<ExcellencePath />);
    expect(await screen.findByRole("heading", { name: "مسیر تعالی شما" })).toBeInTheDocument();
    expect(STEP_TITLES).toHaveLength(8);
    for (const title of STEP_TITLES) expect(screen.getByText(title)).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/center/projects", "token");
  });

  it("shows an error when the projects cannot be loaded", async () => {
    apiRequest.mockRejectedValue(new Error("خطای سرور"));
    render(<ExcellencePath />);
    expect(await screen.findByText("خطای سرور")).toBeInTheDocument();
  });
});
