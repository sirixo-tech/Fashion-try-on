import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { selfxApi } from "@/lib/api";
import FunnyImageLabPage from "./page";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "test-token" }),
}));
vi.mock("@/lib/api", () => ({ selfxApi: vi.fn() }));

afterEach(cleanup);

it("shows published custom presets in their category dropdown", async () => {
  vi.mocked(selfxApi).mockResolvedValue({ data: [
    { category: "FUNNY", code: "HARRY_POTTER", name: "Harry Potter" },
    { category: "BACKGROUND", code: "CUSTOM_SCENE", name: "Custom scene" },
  ] });
  render(<FunnyImageLabPage />);

  fireEvent.click(await screen.findByRole("combobox", { name: "Funny image" }));
  expect(await screen.findByRole("option", { name: "Harry Potter" })).toBeTruthy();
  expect(screen.queryByRole("option", { name: "Custom scene" })).toBeNull();
});
