import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DataPagination } from "@selfx/ui";

afterEach(cleanup);

it("shows the item range and jumps to a numbered page", () => {
  const onPageChange = vi.fn();
  render(
    <DataPagination
      page={1}
      totalPages={4}
      totalItems={54}
      pageSize={15}
      itemLabel="presets"
      onPageChange={onPageChange}
    />,
  );

  expect(screen.getByText("Showing 1 to 15 of 54 presets")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
  expect(onPageChange).toHaveBeenCalledWith(3);
});

it("keeps cursor pagination sequential when the total is unknown", () => {
  const onPageChange = vi.fn();
  render(<DataPagination page={2} hasNextPage={false} onPageChange={onPageChange} />);

  expect(screen.getByText("Page 2")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(onPageChange).toHaveBeenCalledWith(1);
});
