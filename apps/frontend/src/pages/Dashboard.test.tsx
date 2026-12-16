import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { projects } from "../data/mock";
import Dashboard, { ProjectMobileSummary, ProjectProgress, ProjectProgressCell } from "./Dashboard";

describe("Dashboard", () => {
  it("exposes recent-project progress bars with project names and values", () => {
    render(
      <>
        {projects.map((project) => (
          <ProjectProgress key={project.id} value={project.progress} projectName={project.name} />
        ))}
      </>,
    );
    const progressBars = screen.getAllByRole("progressbar");
    expect(progressBars).toHaveLength(4);
    expect(progressBars[0]).toHaveAccessibleName("پیشرفت پروژه ارزیابی تعالی سازمانی ۱۴۰۵");
    expect(progressBars.map((bar) => bar.getAttribute("aria-valuenow"))).toEqual(["68", "42", "100", "0"]);
    expect(progressBars.every((bar) => bar.getAttribute("aria-valuemin") === "0" && bar.getAttribute("aria-valuemax") === "100")).toBe(true);
  });

  it("shows progress and status summaries for projects on mobile", () => {
    render(
      <>
        {projects.map((project) => (
          <ProjectMobileSummary key={project.id} progress={project.progress} status={project.status} />
        ))}
      </>,
    );
    expect(screen.getByRole("group", { name: "پیشرفت 68 درصد، وضعیت در حال اجرا" })).toBeInTheDocument();
    expect(screen.getByText("پیشرفت: 68٪")).toBeInTheDocument();
    expect(screen.getByText("وضعیت: در انتظار ارزیابی")).toBeInTheDocument();
    expect(screen.getByText("پیشرفت: 0٪")).toBeInTheDocument();
  });

  it("renders each project progress percentage only once", () => {
    render(
      <>
        {projects.map((project) => (
          <ProjectProgressCell key={project.id} value={project.progress} projectName={project.name} />
        ))}
      </>,
    );
    expect(document.querySelectorAll(".ant-progress-text")).toHaveLength(0);
    const progressCells = Array.from(document.querySelectorAll(".progress-cell"));
    expect(progressCells).toHaveLength(4);
    expect(progressCells.map((cell) => cell.textContent?.trim())).toEqual(["68٪", "42٪", "100٪", "0٪"]);
  });

  it("keeps the recent-project table readable at the mobile breakpoint", () => {
    render(<Dashboard />);
    expect(screen.getByRole("columnheader", { name: "نام پروژه" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "سازمان" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "پیشرفت" })).not.toBeInTheDocument();
  });
});
