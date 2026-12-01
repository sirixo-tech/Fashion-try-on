import { describe, expect, it } from "vitest";

import { formatEan13, isValidEan13 } from "./product-barcode-label";

describe("product barcode label", () => {
  it("formats the internal EAN-13 code in the standard retail grouping", () => {
    expect(formatEan13("0000000000017")).toBe("0 000000 000017");
  });

  it("rejects an EAN-13 value with an invalid check digit", () => {
    expect(isValidEan13("0000000000010")).toBe(false);
  });
});
