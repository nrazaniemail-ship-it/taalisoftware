import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import Organizations from "./Organizations";
const renderOrganizations = () => render(<MemoryRouter><Organizations /></MemoryRouter>);
describe("Organizations", () => {
  it("renders the organization list", () => {
    renderOrganizations();
    expect(screen.getByText("شرکت توسعه فناوری نجات")).toBeInTheDocument();
    expect(screen.getByText("گروه صنعتی پارس")).toBeInTheDocument();
  });
  it("preserves native keyboard-selectable table row semantics", () => {
    renderOrganizations();
    const row = screen.getByRole("row", { name: "مشاهده جزئیات شرکت توسعه فناوری نجات" });
    expect(row).toHaveAttribute("tabindex", "0");
    expect(row).not.toHaveAttribute("role", "link");
  });
  it("filters by name and announces the result count", async () => {
    const user = userEvent.setup(); renderOrganizations();
    await user.type(screen.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" }), "پارس");
    expect(screen.getByText("گروه صنعتی پارس")).toBeInTheDocument();
    expect(screen.queryByText("شرکت توسعه فناوری نجات")).not.toBeInTheDocument();
    expect(screen.getByText("(1 مورد)").closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
  });
  it("normalizes Arabic Yeh and Kaf for Persian search", async () => {
    const user = userEvent.setup(); renderOrganizations();
    await user.type(screen.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" }), "فناوري");
    expect(screen.getByText("شرکت توسعه فناوری نجات")).toBeInTheDocument();
  });
  it("hides secondary columns at the mobile breakpoint", () => {
    renderOrganizations();
    expect(screen.getByRole("columnheader", { name: "شناسه" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "نام سازمان" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "حوزه فعالیت" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "اندازه سازمان" })).not.toBeInTheDocument();
  });
  it("recovers from an empty search and restores focus", async () => {
    const user = userEvent.setup(); renderOrganizations();
    const search = screen.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" });
    await user.type(search, "ناموجود");
    expect(screen.getByText("سازمانی با این مشخصات پیدا نشد.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "پاک کردن جست‌وجو" }));
    expect(screen.getByText("شرکت توسعه فناوری نجات")).toBeInTheDocument();
    expect(screen.getByText("گروه صنعتی پارس")).toBeInTheDocument();
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
  });
});
