import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { StoreLaunchButton } from "./store-launch-button";
import { selfxApi } from "@/lib/api";
vi.mock("@/lib/api", () => ({ selfxApi: vi.fn() }));
vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", user: { id: "actor" } }),
}));
const props = {
  accessToken: "synthetic",
  storeId: "store-a",
  kind: "PRODUCT" as const,
  resourceId: "product-a",
  name: "Linen shirt",
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(selfxApi).mockResolvedValue({ announced: false });
});
afterEach(cleanup);
it("requires a concrete confirmation and does not announce on render, edit or cancel", async () => {
  render(<StoreLaunchButton {...props} />);
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Announce launch",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  expect(selfxApi).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Announce launch" }));
  expect(screen.getByRole("dialog").textContent).toContain(
    "Announce Linen shirt?",
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(selfxApi).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Announce launch" }));
  fireEvent.click(screen.getByRole("button", { name: "Notify followers" }));
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Launch announced",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true),
  );
  expect(selfxApi).toHaveBeenLastCalledWith(
    "/admin/stores/store-a/customer-launches",
    {
      accessToken: "synthetic",
      method: "POST",
      body: JSON.stringify({ kind: "PRODUCT", resourceId: "product-a" }),
    },
  );
});
it("does not allow unsaved or inactive resources to announce", async () => {
  render(<StoreLaunchButton {...props} disabled />);
  await screen.findByRole("button", { name: "Announce launch" });
  expect(
    screen
      .getByRole("button", { name: "Announce launch" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Announce launch" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(selfxApi).toHaveBeenCalledTimes(1);
});
it("keeps failed confirmation retryable with the same resource identity", async () => {
  vi.mocked(selfxApi)
    .mockResolvedValueOnce({ announced: false })
    .mockRejectedValueOnce(new Error("Temporary failure"))
    .mockResolvedValueOnce({ announced: true });
  render(<StoreLaunchButton {...props} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Announce launch" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Notify followers" }));
  await screen.findByText("Temporary failure");
  fireEvent.click(screen.getByRole("button", { name: "Notify followers" }));
  await screen.findByRole("button", { name: "Launch announced" });
  expect(vi.mocked(selfxApi).mock.calls[1]).toEqual(
    vi.mocked(selfxApi).mock.calls[2],
  );
});
it("ignores a completed action from a previous Store context", async () => {
  let complete!: (value: unknown) => void;
  vi.mocked(selfxApi).mockImplementation(async (_path, init) =>
    init?.method === "POST"
      ? new Promise((resolve) => {
          complete = resolve;
        })
      : { announced: false },
  );
  const view = render(<StoreLaunchButton {...props} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Announce launch" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Notify followers" }));
  await waitFor(() => expect(complete).toBeDefined());
  view.rerender(
    <StoreLaunchButton {...props} storeId="store-b" resourceId="product-b" />,
  );
  await screen.findByRole("button", { name: "Announce launch" });
  complete({ announced: true });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Launch announced" }),
    ).toBeNull(),
  );
});
