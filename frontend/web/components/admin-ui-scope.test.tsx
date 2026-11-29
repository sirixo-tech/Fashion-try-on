import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AdminUiScope, Dialog, DialogContent, DialogTitle } from "@selfx/ui";

afterEach(cleanup);

it("keeps admin styling with a dialog portalled outside the page", () => {
  const { container } = render(
    <AdminUiScope>
      <Dialog open>
        <DialogContent>
          <DialogTitle>Scoped edit</DialogTitle>
        </DialogContent>
      </Dialog>
    </AdminUiScope>,
  );
  const dialog = screen.getByRole("dialog");
  expect(container.contains(dialog)).toBe(false);
  expect(dialog.hasAttribute("data-selfx-admin-ui")).toBe(true);
  expect(
    document
      .querySelector("[data-slot=dialog-overlay]")
      ?.hasAttribute("data-selfx-admin-ui"),
  ).toBe(true);
});

it("leaves an unscoped public dialog outside the admin theme", () => {
  render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>Public dialog</DialogTitle>
      </DialogContent>
    </Dialog>,
  );
  expect(screen.getByRole("dialog").hasAttribute("data-selfx-admin-ui")).toBe(
    false,
  );
  expect(document.querySelector("[data-selfx-admin-ui]")).toBeNull();
  expect(screen.getByRole("dialog").hasAttribute("data-dialog-size")).toBe(false);
});
