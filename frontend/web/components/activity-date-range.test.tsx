import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { AdminUiScope } from "@selfx/ui";
import { ActivityDateRange } from "./activity-date-range";

beforeEach(() => vi.stubGlobal("PointerEvent", MouseEvent));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("uses styled month/year menus and keeps navigation provisional", async () => {
  const onChange = vi.fn();
  render(
    <AdminUiScope>
      <ActivityDateRange
        fromDate="2026-11-01"
        throughDate="2026-11-29"
        onChange={onChange}
      />
    </AdminUiScope>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Date range" }));
  const month = await screen.findByRole("combobox", {
    name: "Choose the Month",
  });
  expect(month.tagName).toBe("BUTTON");
  fireEvent.click(month);
  expect(
    (await screen.findByRole("listbox")).closest("[data-selfx-admin-ui]"),
  ).toBeTruthy();
  const january = screen.getByRole("option", { name: "Jan" });
  fireEvent.pointerDown(january, { button: 0, pointerType: "mouse" });
  fireEvent.click(january);
  await screen.findByRole("grid", { name: "January 2026" });
  fireEvent.click(screen.getByRole("combobox", { name: "Choose the Year" }));
  const year = await screen.findByRole("option", { name: "2024" });
  fireEvent.pointerDown(year, { button: 0, pointerType: "mouse" });
  fireEvent.click(year);
  await screen.findByRole("grid", { name: "January 2024" });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("combobox", { name: "Choose the Year" }));
  await screen.findByRole("listbox");
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(screen.getByRole("dialog")).toBeTruthy();
});
it("keeps preset selection provisional until Apply and commits inclusive UTC days", async () => {
  const onChange = vi.fn();
  render(<ActivityDateRange fromDate="" throughDate="" onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Date range" }));
  fireEvent.click(await screen.findByRole("button", { name: "Last 7 days" }));
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Apply range" }));
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  expect(onChange).toHaveBeenCalledWith({
    fromDate: new Date(today.getTime() - 6 * 86400000)
      .toISOString()
      .slice(0, 10),
    throughDate: today.toISOString().slice(0, 10),
  });
});
it("allows clearing a range without committing until Apply", async () => {
  const onChange = vi.fn();
  render(
    <ActivityDateRange
      fromDate="2026-11-01"
      throughDate="2026-11-29"
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Date range" }));
  fireEvent.click(await screen.findByRole("button", { name: "Clear range" }));
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Apply range" }));
  expect(onChange).toHaveBeenCalledWith({ fromDate: "", throughDate: "" });
});
