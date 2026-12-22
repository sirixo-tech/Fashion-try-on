import { describe, it, expect, vi } from "vitest";
import {
  BrandingController,
  PublicBrandingController,
} from "./branding.controller.js";
function subject() {
  const branding = {
    read: vi.fn(async () => ({ logoUrl: null })),
    save: vi.fn(async (_input: unknown) => ({ logoUrl: null })),
  };
  const auth = {
    requireAccessUser: vi.fn(async () => ({
      id: "actor",
      authSessionId: "session",
    })),
  };
  const platform = { isSuperadmin: vi.fn(async () => true) };
  const impersonation = { resolveStoreContext: vi.fn(async () => ({})) };
  const rbac = { requireStoreResourcePermission: vi.fn(async () => ({})) };
  const file = vi.fn(async () => ({
    fieldname: "favicon",
    mimetype: "image/png",
    file: { truncated: false },
    toBuffer: async () => Buffer.from("png"),
  }));
  const req = { headers: { authorization: "Bearer token" }, file };
  return {
    branding,
    auth,
    platform,
    impersonation,
    rbac,
    file,
    req,
    controller: new BrandingController(
      branding as never,
      auth as never,
      platform as never,
      impersonation as never,
      rbac as never,
    ),
  };
}
describe("Branding permission boundaries", () => {
  it("only Superadmin can change platform defaults, before reading any upload", async () => {
    const t = subject();
    t.platform.isSuperadmin.mockResolvedValue(false);
    await expect(t.controller.upload(t.req as never, {})).rejects.toMatchObject(
      { status: 403 },
    );
    await expect(t.controller.remove(t.req as never, {})).rejects.toMatchObject(
      { status: 403 },
    );
    await expect(t.controller.uploadFavicon(t.req as never, {})).rejects.toMatchObject({ status: 403 });
    expect(t.file).not.toHaveBeenCalled();
    expect(t.branding.save).not.toHaveBeenCalled();
  });
  it("uploads a Store favicon with Store permission and favicon scope", async () => {
    const t = subject();
    await t.controller.uploadFavicon(t.req as never, { storeId: "store-a" });
    expect(t.branding.save).toHaveBeenCalledWith(expect.objectContaining({ storeId: "store-a", kind: "favicon", mime: "image/png" }));
    await t.controller.removeFavicon(t.req as never, { storeId: "store-a" });
    expect(t.branding.save).toHaveBeenLastCalledWith(expect.objectContaining({ storeId: "store-a", kind: "favicon" }));
  });
  it("checks current Store scope and write permission, including a second check at save", async () => {
    const t = subject();
    await t.controller.upload(t.req as never, { storeId: "store-a" });
    expect(t.impersonation.resolveStoreContext).toHaveBeenCalledWith(
      "actor",
      "store-a",
      "session",
    );
    expect(t.rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
      "actor",
      "store-a",
      "stores.update",
      "session",
    );
    const input = t.branding.save.mock.calls[0]![0] as unknown as {
      actorId: string;
      authorize: () => Promise<unknown>;
    };
    expect(input.actorId).toBe("actor");
    await input.authorize();
    expect(t.rbac.requireStoreResourcePermission).toHaveBeenCalledTimes(2);
  });
  it("rejects a foreign Store permission failure before upload or deletion", async () => {
    const t = subject();
    t.rbac.requireStoreResourcePermission.mockRejectedValue(
      new Error("denied"),
    );
    await expect(
      t.controller.upload(t.req as never, { storeId: "foreign" }),
    ).rejects.toThrow("denied");
    await expect(
      t.controller.remove(t.req as never, { storeId: "foreign" }),
    ).rejects.toThrow("denied");
    expect(t.file).not.toHaveBeenCalled();
    expect(t.branding.save).not.toHaveBeenCalled();
  });
  it("public reads expose only the resolved branding contract", async () => {
    const t = subject();
    const controller = new PublicBrandingController(t.branding as never);
    expect(await controller.read({ storeId: "store-a" })).toEqual({
      logoUrl: null,
    });
    expect(t.branding.read).toHaveBeenCalledWith("store-a");
  });
});
