import { render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router";
import Projects from "./Projects";

describe("Project Launcher", () => {
  it("renders available project cards", () => {
    const { container } = render(<MemoryRouter><Projects /></MemoryRouter>);
    expect(screen.getByText("پروژه‌های در دسترس")).toBeInTheDocument();
    expect(screen.getByText("ارزیابی تعالی سازمانی ۱۴۰۵")).toBeInTheDocument();
    expect(container.querySelectorAll(".ant-col-xl-6")).toHaveLength(4);
  });

  it("exposes project progress accessibly", () => {
    render(<MemoryRouter><Projects /></MemoryRouter>);
    const progressBars = screen.getAllByRole("progressbar");
    expect(progressBars).toHaveLength(4);
    expect(progressBars[0]).toHaveAccessibleName("پیشرفت پروژه ارزیابی تعالی سازمانی ۱۴۰۵");
    expect(progressBars.map(bar => bar.getAttribute("aria-valuenow"))).toEqual(["68", "42", "100", "0"]);
  });

  it("navigates to the main project record", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    await user.click(screen.getAllByRole("button", { name: /مشاهده پرونده/ })[0]);
    expect(screen.getByText("پرونده اصلی ارزیابی تعالی")).toBeInTheDocument();
  });

  it("opens project creation because the preview form is available", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    await user.click(screen.getByRole("button", { name: /ایجاد پروژه جدید/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("ایجاد پروژه ارزیابی تعالی");
  });

  it("opens the edit form for an existing project", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    await user.click(screen.getAllByRole("button", { name: "ویرایش" })[0]);
    expect(screen.getByRole("dialog")).toHaveTextContent("ویرایش پروژه ارزیابی تعالی");
    expect(screen.getByLabelText("عنوان پروژه")).toHaveValue("ارزیابی تعالی سازمانی ۱۴۰۵");
  });

  it("moves a project card up and down in the preview list", async () => {
    const user = userEvent.setup();
    const { container } = render(<MemoryRouter><Projects /></MemoryRouter>);
    const cards = () => Array.from(container.querySelectorAll(".project-card"));
    const firstName = cards()[0].querySelector("h5")?.textContent;
    const secondName = cards()[1].querySelector("h5")?.textContent;
    await user.click(screen.getByRole("button", { name: `انتقال پروژه ${secondName} به بالا` }));
    expect(cards()[0].querySelector("h5")).toHaveTextContent(secondName ?? "");
    await user.click(screen.getByRole("button", { name: `انتقال پروژه ${secondName} به پایین` }));
    expect(cards()[0].querySelector("h5")).toHaveTextContent(firstName ?? "");
  });

  it("supports touch-style pointer dragging between project cards", () => {
    const { container } = render(<MemoryRouter><Projects /></MemoryRouter>);
    const cards = () => Array.from(container.querySelectorAll(".project-card"));
    const firstName = cards()[0].querySelector("h5")?.textContent;
    const secondName = cards()[1].querySelector("h5")?.textContent;
    const handle = within(cards()[0] as HTMLElement).getByRole("button", { name: `گرفتن پروژه ${firstName} برای جابه‌جایی` });
    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(cards()[1], { pointerId: 1, pointerType: "touch" });
    expect(cards()[1].querySelector("h5")).toHaveTextContent(firstName ?? "");
    expect(cards()[0].querySelector("h5")).toHaveTextContent(secondName ?? "");
  });

  it("deletes a project only after confirmation", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    const firstProject = screen.getByText("ارزیابی تعالی سازمانی ۱۴۰۵");
    const card = firstProject.closest(".project-card");
    expect(card).not.toBeNull();
    await user.click(within(card as HTMLElement).getByRole("button", { name: "حذف" }));
    expect(screen.getByText("آیا از حذف این پروژه از فهرست پیش‌نمایش مطمئن هستید؟")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /^حذف$/ }).at(-1) as HTMLElement);
    expect(screen.queryByText("ارزیابی تعالی سازمانی ۱۴۰۵")).not.toBeInTheDocument();
  });
});
