import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { SelfxUiProvider } from "@selfx/ui";
import SettingsPage from "./page";
import {
  getLoginPageSettings,
  getPlatformMediaUploadSettings,
  getPlatformVirtualTryOnSettings,
  updateLoginPageSettings,
  updatePlatformMediaUploadSettings,
  updatePlatformVirtualTryOnSettings,
  type LoginPageSettings,
  type PlatformMediaUploadSettings,
} from "@/lib/platform-settings";
import { SafeApiError } from "@/lib/api";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authenticated", accessToken: "fixture-token" }),
}));
vi.mock("@/lib/platform-settings", () => ({
  getLoginPageSettings: vi.fn(),
  getPlatformMediaUploadSettings: vi.fn(),
  getPlatformVirtualTryOnSettings: vi.fn(),
  updateLoginPageSettings: vi.fn(),
  updatePlatformMediaUploadSettings: vi.fn(),
  updatePlatformVirtualTryOnSettings: vi.fn(),
}));
const login: LoginPageSettings = {
  eyebrow: "SelfX",
  headline: "Virtual Try-On",
  body: "Existing body",
  mediaType: "VIDEO",
  mediaUrl: "/fixture.mp4",
  mediaPosterUrl: "/fixture.webp",
  mediaMuted: true,
  cards: [
    { title: "Commerce", description: "Commerce description" },
    { title: "Kiosk", description: "Kiosk description" },
  ],
  bullets: ["First", "Second"],
};
const media: PlatformMediaUploadSettings = {
  captureImageMaxMb: 10,
  captureImageMaxBytes: 10485760,
  presentationImageMaxMb: 15,
  presentationImageMaxBytes: 15728640,
  presentationVideoMaxMb: 80,
  presentationVideoMaxBytes: 83886080,
  imageHardMaxBytes: 52428800,
  videoHardMaxBytes: 157286400,
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.mocked(getPlatformVirtualTryOnSettings).mockResolvedValue({
    garmentPreviewEnabled: true,
    defaultCurrency: "INR",
    liveTryOnSessionDurationSeconds: 30,
  });
  vi.mocked(getPlatformMediaUploadSettings).mockResolvedValue(media);
  vi.mocked(getLoginPageSettings).mockResolvedValue(login);
  vi.mocked(updatePlatformVirtualTryOnSettings).mockImplementation(
    async (_token, input) => ({
      garmentPreviewEnabled: true,
      defaultCurrency: "INR",
      liveTryOnSessionDurationSeconds: 30,
      ...input,
    }),
  );
  vi.mocked(updatePlatformMediaUploadSettings).mockImplementation(
    async (_token, input) => ({ ...media, ...input }),
  );
  vi.mocked(updateLoginPageSettings).mockImplementation(
    async (_token, input) => ({ ...login, ...input }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function open() {
  render(
    <SelfxUiProvider>
      <SettingsPage />
    </SelfxUiProvider>,
  );
  await screen.findByRole("switch", { name: "Captured Garment Preview" });
}
async function openLogin() {
  await open();
  fireEvent.click(screen.getByRole("tab", { name: "Login Page" }));
  await screen.findByLabelText("Headline");
}
async function choose(label: string, name: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
}
it("separates platform and login controls while retaining login drafts across tabs", async () => {
  await open();
  expect(screen.queryByLabelText("Headline")).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "Login Page" }));
  const headline = await screen.findByLabelText("Headline");
  fireEvent.change(headline, { target: { value: "Unsaved headline" } });
  expect(
    screen.queryByRole("switch", { name: "Captured Garment Preview" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "Platform Settings" }));
  fireEvent.click(screen.getByRole("tab", { name: "Login Page" }));
  expect((screen.getByLabelText("Headline") as HTMLInputElement).value).toBe(
    "Unsaved headline",
  );
  expect(updateLoginPageSettings).not.toHaveBeenCalled();
});
it("preserves immediate preview and currency update payloads", async () => {
  await open();
  fireEvent.click(
    screen.getByRole("switch", { name: "Captured Garment Preview" }),
  );
  await waitFor(() =>
    expect(updatePlatformVirtualTryOnSettings).toHaveBeenCalledWith(
      "fixture-token",
      { garmentPreviewEnabled: false },
    ),
  );
  await screen.findByText("Platform settings saved.");
  await choose("Select default currency", "$ USD");
  await waitFor(() =>
    expect(updatePlatformVirtualTryOnSettings).toHaveBeenCalledWith(
      "fixture-token",
      { defaultCurrency: "USD" },
    ),
  );
});
it("preserves all three upload limits when one limit changes", async () => {
  await open();
  await choose("Select live capture images limit", "25 MB");
  await waitFor(() =>
    expect(updatePlatformMediaUploadSettings).toHaveBeenCalledWith(
      "fixture-token",
      {
        captureImageMaxMb: 25,
        presentationImageMaxMb: 15,
        presentationVideoMaxMb: 80,
      },
    ),
  );
});
it("keeps login edits as a draft until explicitly saved with the existing full payload", async () => {
  await openLogin();
  fireEvent.change(screen.getByLabelText("Headline"), {
    target: { value: "Updated headline" },
  });
  expect(updateLoginPageSettings).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save Login Page" }));
  await waitFor(() =>
    expect(updateLoginPageSettings).toHaveBeenCalledWith("fixture-token", {
      ...login,
      headline: "Updated headline",
    }),
  );
});
it("labels feature-card title and description fields without dropping the other card", async () => {
  await openLogin();
  fireEvent.change(screen.getByLabelText("Feature card 1 title"), {
    target: { value: "New Commerce" },
  });
  fireEvent.change(screen.getByLabelText("Feature card 1 description"), {
    target: { value: "Updated description" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save Login Page" }));
  await waitFor(() =>
    expect(updateLoginPageSettings).toHaveBeenCalledWith("fixture-token", {
      ...login,
      cards: [
        { title: "New Commerce", description: "Updated description" },
        login.cards[1],
      ],
    }),
  );
});
it("locks draft, immediate controls and Refresh while a save is pending", async () => {
  let finish!: (value: LoginPageSettings) => void;
  vi.mocked(updateLoginPageSettings).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await openLogin();
  fireEvent.click(screen.getByRole("button", { name: "Save Login Page" }));
  expect(
    (screen.getByLabelText("Headline") as HTMLInputElement).matches(
      ":disabled",
    ),
  ).toBe(true);
  fireEvent.click(screen.getByRole("tab", { name: "Platform Settings" }));
  expect(
    (
      screen.getByRole("combobox", {
        name: "Select default currency",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(
    (
      screen.getByRole("combobox", {
        name: "Select live capture images limit",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(
    (screen.getByRole("button", { name: "Refresh" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(screen.getByRole("status").textContent).toContain("Saving settings");
  finish(login);
  await screen.findByText("Login page saved.");
  fireEvent.click(screen.getByRole("tab", { name: "Login Page" }));
  expect(
    (screen.getByLabelText("Headline") as HTMLInputElement).matches(
      ":disabled",
    ),
  ).toBe(false);
});
it("announces a load failure and recovers through Refresh without writing settings", async () => {
  vi.mocked(getLoginPageSettings).mockRejectedValueOnce(
    new SafeApiError(
      "SETTINGS_UNAVAILABLE",
      "Settings are temporarily unavailable.",
    ),
  );
  render(
    <SelfxUiProvider>
      <SettingsPage />
    </SelfxUiProvider>,
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Settings are temporarily unavailable.",
  );
  expect(
    screen.getByRole("heading", { name: "Settings unavailable" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await screen.findByRole("switch", { name: "Captured Garment Preview" });
  expect(updateLoginPageSettings).not.toHaveBeenCalled();
  expect(
    screen
      .getByRole("heading", { name: "General Settings" })
      .closest("[data-selfx-admin-ui]"),
  ).toBeTruthy();
});
it("retains a failed login draft for an explicit retry", async () => {
  vi.mocked(updateLoginPageSettings).mockRejectedValueOnce(
    new SafeApiError("SETTINGS_CONFLICT", "Please try saving again."),
  );
  await openLogin();
  fireEvent.change(screen.getByLabelText("Headline"), {
    target: { value: "Retained draft" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save Login Page" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Please try saving again.",
  );
  expect((screen.getByLabelText("Headline") as HTMLInputElement).value).toBe(
    "Retained draft",
  );
  fireEvent.click(screen.getByRole("button", { name: "Save Login Page" }));
  expect((await screen.findByRole("status")).textContent).toContain(
    "Login page saved.",
  );
  expect(updateLoginPageSettings).toHaveBeenLastCalledWith("fixture-token", {
    ...login,
    headline: "Retained draft",
  });
});
