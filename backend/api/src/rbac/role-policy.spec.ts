import { describe, expect, it } from "vitest";
import { isStoreAdmin } from "./role-policy.js";

describe("Store Admin classification", () => {
  it.each(["ORGANIZATION_OWNER", "ORGANIZATION_ADMIN", "STORE_OWNER"])(
    "does not infer Admin authority from the historic %s label",
    (role) => expect(isStoreAdmin({ role, roleAssignments: [] })).toBe(false),
  );
  it("recognizes an active canonical Admin assignment regardless of the historic label", () => {
    expect(
      isStoreAdmin({
        role: "STORE_STAFF",
        roleAssignments: [
          { role: { systemCode: "store-admin", isActive: true } },
        ],
      }),
    ).toBe(true);
  });
  it.each([
    { systemCode: "staff", isActive: true },
    { systemCode: "store-admin", isActive: false },
    { systemCode: "store-admin" },
  ])(
    "does not give a historic owner Admin access through $systemCode with active=$isActive",
    (role) => {
      expect(
        isStoreAdmin({
          role: "ORGANIZATION_OWNER",
          roleAssignments: [{ role }],
        }),
      ).toBe(false);
    },
  );
});
