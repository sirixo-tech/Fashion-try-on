import { describe, expect, it } from "vitest";

import { createEan13, isValidEan13 } from "./ean13.js";

describe("EAN-13 product barcodes", () => {
  it("derives the correct check digit from a 12-digit product body", () => {
    expect(createEan13("000000000001")).toBe("0000000000017");
  });

  it("rejects an EAN-13 value with an incorrect check digit", () => {
    expect(isValidEan13("0000000000010")).toBe(false);
  });
});
