import { expect, it } from "vitest";
import { safeActivityMetadata, activityValue } from "./activity-display";
it("redacts unexpected nested credentials, images and signed links defensively", () => {
  const result = safeActivityMetadata({
    before: {
      status: "ACTIVE",
      password: "secret",
      apiKey: "hidden",
      photo: "data:image/png;base64,x",
    },
    after: { status: "DISABLED" },
    token: "never",
    nested: { link: "https://example.test/image?signature=secret" },
  });
  expect(JSON.stringify(result)).not.toMatch(
    /secret|hidden|base64|signature=|never/,
  );
  expect(result).toMatchObject({
    before: { status: "ACTIVE" },
    after: { status: "DISABLED" },
  });
});
it("does not fabricate missing values", () => {
  expect(activityValue(null)).toBe("Not recorded");
  expect(activityValue(false)).toBe("No");
  expect(activityValue(0)).toBe("0");
});
