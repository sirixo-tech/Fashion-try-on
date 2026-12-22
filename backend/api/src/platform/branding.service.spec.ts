import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";
import { BrandingService } from "./branding.service.js";
function subject() {
  const db = {
    platformSetting: {
      findUnique: vi.fn(async () => ({
        value: { logoKey: "branding/platform/default.webp" },
      })),
    },
    organization: {
      findFirst: vi.fn(async () => ({
        settings: {
          branding: { logoKey: "branding/stores/store-a/logo.webp" },
        },
      })),
    },
    storefrontHomepageDraft: { findUnique: vi.fn(async () => null) },
  };
  const storage = {
    createReadUrl: vi.fn(
      ({ key }: { key: string }) => "https://assets.example.test/" + key,
    ),
  };
  return {
    db,
    storage,
    service: new BrandingService(db as never, storage as never),
  };
}
describe("Runtime branding", () => {
  it("uses only the Store-owned logo and otherwise falls back to platform", async () => {
    const { db, service } = subject();
    expect((await service.read("store-a")).logoUrl).toContain(
      "branding/stores/store-a/",
    );
    db.organization.findFirst.mockResolvedValueOnce({
      settings: {
        branding: { logoKey: "branding/stores/store-b/private.webp" },
      },
    });
    expect((await service.read("store-a")).logoUrl).toContain("/platform/");
  });
  it("allows bundled fallback when no uploaded platform logo exists", async () => {
    const { db, service } = subject();
    db.platformSetting.findUnique.mockResolvedValueOnce({
      value: { logoKey: null },
    } as never);
    expect((await service.read()).logoUrl).toBeNull();
  });
  it("resolves a Store favicon, platform fallback, and rejects another Store's key", async () => {
    const { db, service } = subject();
    db.platformSetting.findUnique.mockResolvedValue({
      value: { logoKey: "branding/platform/default.webp", faviconKey: "branding/platform/favicon.png" },
    } as never);
    db.organization.findFirst.mockResolvedValueOnce({
      settings: { branding: { logoKey: null, faviconKey: "branding/stores/store-a/favicon.ico" } },
    } as never);
    expect((await service.read("store-a")).faviconUrl).toContain("branding/stores/store-a/favicon.ico");
    db.organization.findFirst.mockResolvedValueOnce({
      settings: { branding: { logoKey: null, faviconKey: "branding/stores/store-b/private.ico" } },
    } as never);
    expect((await service.read("store-a")).faviconUrl).toContain("branding/platform/favicon.png");
  });
  it("accepts valid PNG and ICO favicons and rejects corrupt files", async () => {
    const { service } = subject();
    const png = await sharp({ create: { width: 32, height: 32, channels: 4, background: "#ff7119" } }).png().toBuffer();
    expect((await sharp(await service.normalizeFavicon(png, "image/png")).metadata()).format).toBe("png");
    const ico = Buffer.alloc(22);
    ico.writeUInt16LE(1, 2);
    ico.writeUInt16LE(1, 4);
    ico.writeUInt32LE(1, 14);
    ico.writeUInt32LE(22, 18);
    await expect(service.normalizeFavicon(Buffer.concat([ico, Buffer.from([0])]), "image/x-icon")).resolves.toBeInstanceOf(Buffer);
    await expect(service.normalizeFavicon(png, "image/x-icon")).rejects.toMatchObject({ status: 400 });
    await expect(service.normalizeFavicon(Buffer.from("bad"), "image/png")).rejects.toMatchObject({ status: 400 });
  });
  it("normalizes valid logos and rejects corrupt, oversized and mismatched image uploads", async () => {
    const { service } = subject();
    const png = await sharp({
      create: { width: 40, height: 20, channels: 4, background: "#ff7119" },
    })
      .png()
      .toBuffer();
    expect(
      (await sharp(await service.normalize(png, "image/png")).metadata())
        .format,
    ).toBe("webp");
    await expect(service.normalize(png, "image/jpeg")).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      service.normalize(Buffer.from("not-an-image"), "image/png"),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.normalize(Buffer.alloc(2 * 1024 * 1024 + 1), "image/png"),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("removes a new uploaded object when current Store authority is revoked before persistence", async () => {
    const { db, storage, service } = subject();
    const execute = vi.fn(),
      audit = vi.fn();
    Object.assign(db, {
      $transaction: async (work: (tx: unknown) => Promise<void>) =>
        work({
          $queryRaw: async () => [
            {
              settings: {
                branding: { logoKey: "branding/stores/store-a/old.webp" },
              },
            },
          ],
          $executeRaw: execute,
          auditLog: { create: audit },
        }),
    });
    const put = vi.fn(async (_input: unknown) => {}),
      remove = vi.fn(async (_key: string) => {});
    Object.assign(storage, { putObject: put, deleteObject: remove });
    const bytes = await sharp({
      create: { width: 8, height: 8, channels: 4, background: "#fff" },
    })
      .png()
      .toBuffer();
    await expect(
      service.save({
        storeId: "store-a",
        actorId: "actor",
        bytes,
        mime: "image/png",
        authorize: async () => {
          throw new Error("Access revoked");
        },
      }),
    ).rejects.toThrow("Access revoked");
    expect(execute).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith(
      (put.mock.calls[0]![0] as { key: string }).key,
    );
  });
});
