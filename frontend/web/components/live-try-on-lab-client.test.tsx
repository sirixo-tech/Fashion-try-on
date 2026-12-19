import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { SelfxUiProvider } from "@selfx/ui";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getLiveTryOnLabSettings } from "@/lib/try-on-lab-api";
import { LiveTryOnLabClient } from "./live-try-on-lab-client";

vi.mock("@/lib/session", () => ({
  useSession: () => ({ accessToken: "fixture-token" }),
}));
vi.mock("@/lib/try-on-lab-api", () => ({
  getLiveTryOnLabSettings: vi.fn(),
  createLiveTryOnLabSession: vi.fn(),
}));

function cameraStream(deviceId: string) {
  const track = {
    readyState: "live",
    stop: vi.fn(),
    getSettings: () => ({ deviceId }),
    addEventListener: vi.fn(),
  };
  return {
    track,
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: vi.fn(() => "blob:garment"),
      revokeObjectURL: vi.fn(),
    }),
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.mocked(getLiveTryOnLabSettings).mockResolvedValue({
    sessionDurationSeconds: 30,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("opens the camera on entry and switches the local preview before generation", async () => {
  const first = cameraStream("camera-1");
  const second = cameraStream("camera-2");
  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) =>
    constraints.video &&
    typeof constraints.video === "object" &&
    constraints.video.deviceId
      ? second.stream
      : first.stream,
  );
  const wideVideo = {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    aspectRatio: { ideal: 16 / 9 },
    resizeMode: "none",
  };
  vi.stubGlobal(
    "navigator",
    Object.assign(Object.create(navigator), {
      mediaDevices: {
        getUserMedia,
        enumerateDevices: vi.fn(async () => [
          { kind: "videoinput", deviceId: "camera-1", label: "Front camera" },
          { kind: "videoinput", deviceId: "camera-2", label: "USB camera" },
        ]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    }),
  );

  render(
    <SelfxUiProvider>
      <LiveTryOnLabClient />
    </SelfxUiProvider>,
  );

  await waitFor(() => expect(getUserMedia).toHaveBeenCalledOnce());
  expect(getUserMedia).toHaveBeenCalledWith({
    video: wideVideo,
    audio: false,
  });
  const preview = screen.getByLabelText(
    "Local camera preview",
  ) as HTMLVideoElement;
  await waitFor(() => expect(preview.srcObject).toBe(first.stream));
  expect(
    screen
      .getByRole("button", { name: "Generate Try-On" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Download session" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("combobox", { name: "Camera" })
      .closest("[data-slot='card-header']"),
  ).not.toBeNull();
  expect(preview.parentElement).toBe(
    screen.getByLabelText("Processed live try-on video").parentElement,
  );
  expect(preview.className).toContain("object-contain");

  fireEvent.click(screen.getByRole("combobox", { name: "Camera" }));
  const option = await screen.findByRole("option", { name: "USB camera" });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
  await waitFor(() => expect(preview.srcObject).toBe(second.stream));
  expect(getUserMedia).toHaveBeenLastCalledWith({
    video: { deviceId: { exact: "camera-2" }, ...wideVideo },
    audio: false,
  });
  expect(first.track.stop).toHaveBeenCalledOnce();

  const garmentInput = screen.getByLabelText("Choose garment image");
  const inputClick = vi.spyOn(garmentInput, "click");
  fireEvent.click(screen.getByRole("button", { name: "Upload garment image" }));
  expect(inputClick).toHaveBeenCalledOnce();
  fireEvent.change(garmentInput, {
    target: {
      files: [new File(["garment"], "dress.png", { type: "image/png" })],
    },
  });
  await waitFor(() =>
    expect(
      screen
        .getByRole("button", { name: "Generate Try-On" })
        .hasAttribute("disabled"),
    ).toBe(false),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Replace garment image" }),
  );
  expect(inputClick).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("button", { name: "Replace garment" })).toBeNull();
  fireEvent.drop(
    screen.getByRole("button", { name: "Replace garment image" }),
    {
      dataTransfer: {
        files: [new File(["new garment"], "jacket.png", { type: "image/png" })],
      },
    },
  );
  expect(await screen.findByText("jacket.png")).toBeTruthy();
  expect(
    screen
      .getByRole("button", { name: "Restart camera" })
      .hasAttribute("disabled"),
  ).toBe(false);
  expect(second.track.stop).not.toHaveBeenCalled();
});
