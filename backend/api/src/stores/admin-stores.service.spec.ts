import { HttpStatus } from "@nestjs/common";
import {
  ExternalProductMappingStatus,
  IntegrationCredentialStatus,
  IntegrationStatus,
  KioskAssignmentScope,
  KioskDeviceStatus,
  OrganizationStatus,
  Prisma,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import { ApiErrorException } from "../common/api-error.exception.js";
import { PLATFORM_PERMISSIONS } from "../platform/platform-permissions.js";
import { AdminStoresController } from "./admin-stores.controller.js";
import {
  AdminStoresService,
  STORE_ERROR_CODES,
} from "./admin-stores.service.js";
import { AdminStoreStatus } from "./dto/admin-store.dto.js";
import { STORE_IMPERSONATION_ERROR_CODES } from "./store-impersonation.service.js";

describe("STORE-1 admin Stores", () => {
  it.each([
    [null, "INR"],
    ["GBP", "GBP"],
  ])(
    "resolves a Store currency override of %s to %s for an empty catalog",
    async (catalogCurrency, expectedCurrency) => {
      const prisma = createPrismaMock();
      prisma.organization.findUnique.mockResolvedValue({
        ...organizationRecord(),
        catalogCurrency,
      });
      prisma.$queryRaw
        .mockResolvedValueOnce([{ total: 0 }])
        .mockResolvedValueOnce([]);
      const settings = {
        platformDefaultCurrency: vi.fn().mockResolvedValue("INR"),
      };
      const service = new AdminStoresService(
        prisma as never,
        createKioskMock() as never,
        createRbacMock() as never,
        settings as never,
      );
      expect(await service.listStoreProducts("store-1", {})).toMatchObject({
        defaultCurrency: expectedCurrency,
        data: [],
        pagination: { total: 0 },
      });
    },
  );
  it("creates a product Store as an active internal tenant row with Store profile settings", async () => {
    const prisma = createPrismaMock();
    const rbac = createRbacMock();
    const entitlements = createEntitlementsMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      rbac as never,
      createGarmentPreviewSettingsMock() as never,
      undefined,
      entitlements as never,
    );
    prisma.organization.create.mockResolvedValue(
      organizationRecord({
        name: "SelfX Demo",
        slug: "selfx-demo",
        settings: {
          storeProfile: {
            contactEmail: "ops@example.com",
            city: "Bengaluru",
          },
        },
      }),
    );

    const store = await service.createStore({
      name: "SelfX Demo",
      slug: "selfx-demo",
      contactEmail: "ops@example.com",
      city: "Bengaluru",
      timezone: "Asia/Kolkata",
    });

    expect(prisma.organization.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: "SelfX Demo",
        slug: "selfx-demo",
        status: OrganizationStatus.ACTIVE,
        timezone: "Asia/Kolkata",
        settings: expect.objectContaining({
          storeProfile: expect.objectContaining({
            contactEmail: "ops@example.com",
            city: "Bengaluru",
          }),
        }),
      }),
    });
    expect(store.status).toBe(AdminStoreStatus.ACTIVE);
    expect(store.internalLegacyModel).toBe("ORGANIZATION_AS_STORE");
    expect(rbac.ensureStoreRbacInTransaction).toHaveBeenCalledWith(
      expect.any(Object),
      "store-1",
      true,
    );
    expect(entitlements.ensureTrialCredits).toHaveBeenCalledWith(
      "store-1",
      expect.any(Object),
    );
  });

  it("assigns a unique internal barcode when creating a native Store product", async () => {
    const prisma = createPrismaMock();
    const settings = {
      platformDefaultCurrency: vi.fn().mockResolvedValue("INR"),
    };
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      settings as never,
    );
    prisma.organization.findUnique.mockResolvedValue(organizationRecord());
    prisma.productCategory.findUnique.mockResolvedValue({
      id: "category-1",
      name: "Tops",
      slug: "tops",
    });
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { barcode_prefix: "100123", barcode_product_sequence: 1 },
      ])
      .mockResolvedValueOnce([storeProductRow({ barcode: "2100123000012" })]);

    const product = await service.createStoreProduct("store-1", {
      name: "Demo Product",
      categoryName: "Tops",
      image: { url: "https://example.com/demo-product.webp" },
    });

    expect(product.barcode).toBe("2100123000012");
  });

  it("keeps product label layouts scoped to their Store settings", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({ barcodePrefix: "100123" }),
    );

    const settings = await service.getProductLabelSettings("store-1");

    expect(settings).toMatchObject({
      barcodePrefix: "100123",
      labelSize: "50X60",
    });
    expect(settings.blocks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "STORE_NAME", visible: true }),
        expect.objectContaining({ id: "BARCODE", visible: true }),
      ]),
    );
  });

  it("updates product label settings without removing other Store settings", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    const blocks = [
      { id: "PRODUCT_NAME", visible: true, align: "CENTER", emphasis: "BOLD" },
      { id: "STORE_NAME", visible: false, align: "LEFT", emphasis: "NORMAL" },
      { id: "PRICE", visible: true, align: "RIGHT", emphasis: "LARGE" },
      { id: "BARCODE", visible: true, align: "CENTER", emphasis: "NORMAL" },
      {
        id: "BARCODE_NUMBER",
        visible: true,
        align: "CENTER",
        emphasis: "NORMAL",
      },
      { id: "CUSTOM_TEXT", visible: true, align: "CENTER", emphasis: "NORMAL" },
    ] as const;
    const input = {
      labelSize: "40X30" as const,
      showDivider: true,
      customText: "Thank you",
      blocks: blocks.map((block) => ({ ...block })),
    };
    prisma.organization.findUnique
      .mockResolvedValueOnce(
        organizationRecord({ settings: { storeProfile: { city: "Mysuru" } } }),
      )
      .mockResolvedValueOnce(
        organizationRecord({
          settings: {
            storeProfile: { city: "Mysuru" },
            productLabels: input,
          },
        }),
      );

    const result = await service.updateProductLabelSettings("store-1", input);

    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: "store-1" },
      data: {
        settings: expect.objectContaining({
          storeProfile: { city: "Mysuru" },
          productLabels: input,
        }),
      },
    });
    expect(result).toMatchObject({
      barcodePrefix: "100123",
      labelSize: "40X30",
      showDivider: true,
      customText: "Thank you",
    });
    expect(result.blocks[0]?.id).toBe("PRODUCT_NAME");
  });

  it("keeps native product availability and Try-On eligibility together", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(organizationRecord());
    prisma.$queryRaw
      .mockResolvedValueOnce([storeProductRow()])
      .mockResolvedValueOnce([
        storeProductRow({ active: false, vto_enabled: false }),
      ]);

    await expect(
      service.updateStoreProduct("store-1", "product-1", {
        active: false,
      }),
    ).resolves.toMatchObject({ active: false, vtoEnabled: false });
  });

  it("resolves a native barcode only from the requested Store catalog", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.$queryRaw.mockResolvedValueOnce([
      storeProductRow({ barcode: "0000000000017" }),
    ]);

    await expect(
      service.getStoreProductByBarcode("store-1", "0000000000017"),
    ).resolves.toMatchObject({
      id: "product-1",
      barcode: "0000000000017",
    });
  });

  it("does not reveal a barcode that is absent from the requested Store catalog", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await expectApiCode(
      service.getStoreProductByBarcode("other-store", "0000000000017"),
      STORE_ERROR_CODES.productNotFound,
    );
  });

  it("rejects malformed barcode input before it queries a Store catalog", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );

    await expectApiCode(
      service.getStoreProductByBarcode("store-1", "not-a-barcode"),
      STORE_ERROR_CODES.productBarcodeInvalid,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it("pairs from a Store route through the existing kiosk service using Store-as-tenant assignment", async () => {
    const prisma = createPrismaMock();
    const kiosks = createKioskMock();
    const service = new AdminStoresService(
      prisma as never,
      kiosks as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({
        id: "store-active",
        status: OrganizationStatus.ACTIVE,
      }),
    );
    kiosks.pairKiosk.mockResolvedValue(
      deviceResponse({ organizationId: "store-active" }),
    );

    const response = await service.pairStoreKiosk("actor-1", "store-active", {
      pairingCode: "123456",
      displayName: "Front kiosk",
    });

    expect(kiosks.pairKiosk).toHaveBeenCalledWith(
      "actor-1",
      expect.objectContaining({
        pairingCode: "123456",
        displayName: "Front kiosk",
        assignmentScope: KioskAssignmentScope.ORGANIZATION,
        organizationId: "store-active",
      }),
    );
    expect(response.device.assignment.scope).toBe(
      KioskAssignmentScope.ORGANIZATION,
    );
    expect(response.device.assignment.organizationId).toBe("store-active");
  });

  it("blocks inactive Stores from new kiosk pairing", async () => {
    const prisma = createPrismaMock();
    const kiosks = createKioskMock();
    const service = new AdminStoresService(
      prisma as never,
      kiosks as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({
        id: "store-inactive",
        status: OrganizationStatus.SUSPENDED,
      }),
    );

    await expectApiCode(
      service.pairStoreKiosk("actor-1", "store-inactive", {
        pairingCode: "123456",
        displayName: "Front kiosk",
      }),
      STORE_ERROR_CODES.storeInactive,
    );
    expect(kiosks.pairKiosk).not.toHaveBeenCalled();
  });

  it("archives Stores, revokes integrations, and releases Shopify identity", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({
        id: "store-active",
        status: OrganizationStatus.ACTIVE,
      }),
    );
    prisma.organization.update.mockResolvedValue(
      organizationRecord({
        id: "store-active",
        status: OrganizationStatus.ARCHIVED,
      }),
    );
    prisma.integration.findMany.mockResolvedValue([
      {
        id: "integration-1",
        type: "SHOPIFY",
        status: IntegrationStatus.ACTIVE,
      },
    ]);
    prisma.externalProductMapping.findMany.mockResolvedValue([
      { productId: "imported-product" },
    ]);

    const archived = await service.archiveStore(
      "store-active",
      "platform-admin",
    );

    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: "store-active" },
      data: { status: OrganizationStatus.ARCHIVED },
    });
    expect(archived.status).toBe(AdminStoreStatus.ARCHIVED);
    expect(
      prisma.integrationProviderCredential.deleteMany,
    ).toHaveBeenCalledWith({
      where: { organizationId: "store-active" },
    });
    expect(prisma.integrationOauthState.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: "store-active", consumedAt: null },
    });
    expect(prisma.shopifyLinkSession.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: "store-active", redeemedAt: null },
    });
    expect(prisma.wooCommerceLinkSession.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: "store-active", redeemedAt: null },
    });
    expect(prisma.integrationCredential.updateMany).toHaveBeenCalledWith({
      where: {
        organizationId: "store-active",
        status: IntegrationCredentialStatus.ACTIVE,
      },
      data: {
        status: IntegrationCredentialStatus.REVOKED,
        revokedAt: expect.any(Date),
      },
    });
    expect(prisma.integration.updateMany).toHaveBeenCalledWith({
      where: { organizationId: "store-active" },
      data: {
        status: IntegrationStatus.DISCONNECTED,
        externalAccountId: null,
        externalAccountName: null,
        metadata: Prisma.DbNull,
        disconnectedAt: expect.any(Date),
      },
    });
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["imported-product"] },
        organizationId: "store-active",
      },
      data: { active: false },
    });
    expect(prisma.externalProductMapping.updateMany).toHaveBeenCalledWith({
      where: { integrationId: { in: ["integration-1"] } },
      data: {
        status: ExternalProductMappingStatus.ARCHIVED,
        externalUpdatedAt: null,
      },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "STORE_ARCHIVE_INTEGRATION_DISCONNECTED",
        actorUserId: "platform-admin",
        organizationId: "store-active",
      }),
    });
  });

  it("excludes archived Stores from normal Store lists", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.count.mockResolvedValue(0);
    prisma.organization.findMany.mockResolvedValue([]);

    await service.listStores({});
    await service.listStores({ status: AdminStoreStatus.INACTIVE });
    await service.listStores({ status: "ALL" });

    expect(prisma.organization.count).toHaveBeenNthCalledWith(1, {
      where: { status: { not: OrganizationStatus.ARCHIVED } },
    });
    expect(prisma.organization.count).toHaveBeenNthCalledWith(2, {
      where: {
        status: {
          notIn: [OrganizationStatus.ACTIVE, OrganizationStatus.ARCHIVED],
        },
      },
    });
    expect(prisma.organization.count).toHaveBeenNthCalledWith(3, {
      where: { status: undefined },
    });
  });

  it("reactivates an archived Store without restoring its disconnected integrations", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({ status: OrganizationStatus.ARCHIVED }),
    );
    prisma.organization.update.mockResolvedValue(
      organizationRecord({ status: OrganizationStatus.ACTIVE }),
    );

    const restored = await service.activateStore("store-1");

    expect(restored.status).toBe(AdminStoreStatus.ACTIVE);
    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: "store-1" },
      data: { status: OrganizationStatus.ACTIVE },
    });
    expect(prisma.integration.updateMany).not.toHaveBeenCalled();
  });

  it("rejects nested kiosk reads when the kiosk belongs to another Store", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({ id: "store-a" }),
    );
    prisma.kioskDevice.findUnique.mockResolvedValue(
      deviceRecord({ id: "kiosk-1", organizationId: "store-b" }),
    );

    await expectApiCode(
      service.getStoreKiosk("store-a", "kiosk-1"),
      STORE_ERROR_CODES.kioskStoreMismatch,
    );
  });

  it("moves a kiosk into a Store without deleting device configuration", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({
        id: "store-target",
        status: OrganizationStatus.ACTIVE,
      }),
    );
    prisma.kioskDevice.findUnique.mockResolvedValue(
      deviceRecord({ id: "kiosk-1" }),
    );
    prisma.kioskDevice.update.mockResolvedValue(
      deviceRecord({
        id: "kiosk-1",
        organizationId: "store-target",
        configuration: { version: 7 },
      }),
    );

    const moved = await service.assignKioskToStore(
      "actor-1",
      "store-target",
      "kiosk-1",
    );

    expect(prisma.kioskDevice.update).toHaveBeenCalledWith({
      where: { id: "kiosk-1" },
      data: {
        assignmentScope: KioskAssignmentScope.ORGANIZATION,
        organizationId: "store-target",
        storeId: null,
      },
      include: expect.any(Object),
    });
    expect(moved.latestConfigurationVersion).toBe(7);
  });

  it("deletes only the requested Store product and removes its stored image", async () => {
    const prisma = createPrismaMock();
    const storage = {
      createReadUrl: vi
        .fn()
        .mockReturnValue("https://cdn.example/product.webp"),
      deleteObject: vi.fn().mockResolvedValue(undefined),
    };
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
      storage as never,
    );
    prisma.$queryRaw.mockResolvedValue([
      storeProductRow({
        id: "product-1",
        name: "Demo Product",
        image_storage_key: "stores/store-1/products/product-1.webp",
      }),
    ]);
    prisma.$executeRaw.mockResolvedValue(1);

    const deleted = await service.deleteStoreProduct("store-1", "product-1");

    expect(deleted).toMatchObject({
      id: "product-1",
      name: "Demo Product",
    });
    expect(String(prisma.$executeRaw.mock.calls[0]?.[0])).toContain(
      "AND organization_id = ",
    );
    expect(prisma.$executeRaw.mock.calls[0]).toContain("store-1");
    expect(storage.deleteObject).toHaveBeenCalledWith(
      "stores/store-1/products/product-1.webp",
    );
  });

  it("bulk enables only active imported Store products with an image", async () => {
    const prisma = createPrismaMock();
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({ id: "store-1" }),
    );
    prisma.product.count
      .mockResolvedValueOnce(1_000)
      .mockResolvedValueOnce(940);
    prisma.product.updateMany.mockResolvedValue({ count: 935 });
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );

    const result = await service.setImportedProductsVtoEnabled("store-1", {
      enabled: true,
      productVertical: "GARMENT",
    });

    expect(result).toEqual({
      enabled: true,
      productVertical: "GARMENT",
      matchedImportedProducts: 1_000,
      eligibleProducts: 940,
      updatedProducts: 935,
    });
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        organizationId: "store-1",
        scope: "STORE",
        productVertical: "GARMENT",
        active: true,
        vtoEnabled: { not: true },
        externalMappings: {
          some: {
            organizationId: "store-1",
            externalVariantId: null,
            status: "ACTIVE",
          },
        },
        OR: [{ imageStorageKey: { not: null } }, { imageUrl: { not: null } }],
      }),
      data: { vtoEnabled: true },
    });
  });

  it("bulk disables imported products without matching native or other-Store products", async () => {
    const prisma = createPrismaMock();
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({ id: "store-1" }),
    );
    prisma.product.count.mockResolvedValueOnce(50).mockResolvedValueOnce(50);
    prisma.product.updateMany.mockResolvedValue({ count: 48 });
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );

    await service.setImportedProductsVtoEnabled("store-1", {
      enabled: false,
      productVertical: "JEWELLERY",
    });

    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: {
        scope: "STORE",
        organizationId: "store-1",
        productVertical: "JEWELLERY",
        externalMappings: {
          some: {
            organizationId: "store-1",
            externalVariantId: null,
            status: "ACTIVE",
          },
        },
        vtoEnabled: { not: false },
      },
      data: { vtoEnabled: false },
    });
  });

  it("blocks bulk imported-product changes for an inactive Store", async () => {
    const prisma = createPrismaMock();
    prisma.organization.findUnique.mockResolvedValue(
      organizationRecord({
        id: "store-1",
        status: OrganizationStatus.SUSPENDED,
      }),
    );
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );

    await expectApiCode(
      service.setImportedProductsVtoEnabled("store-1", {
        enabled: true,
        productVertical: "GARMENT",
      }),
      STORE_ERROR_CODES.storeInactive,
    );
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
  });

  it("maps duplicate internal slugs to a Store slug conflict", async () => {
    const prisma = createPrismaMock();
    const service = new AdminStoresService(
      prisma as never,
      createKioskMock() as never,
      createRbacMock() as never,
      createGarmentPreviewSettingsMock() as never,
    );
    prisma.organization.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique failed", {
        code: "P2002",
        clientVersion: "test",
      }),
    );

    await expectApiCode(
      service.createStore({ name: "Duplicate", slug: "duplicate" }),
      STORE_ERROR_CODES.storeSlugConflict,
    );
  });

  it("requires platform Store permissions before creating a Store", async () => {
    const stores = { createStore: vi.fn() };
    const platformAuthorization = {
      requirePermission: vi
        .fn()
        .mockRejectedValue(
          new ApiErrorException(
            HttpStatus.FORBIDDEN,
            "PLATFORM_PERMISSION_DENIED",
            "Platform permission denied.",
          ),
        ),
    };
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "support-user" }),
      } as never,
      platformAuthorization as never,
      stores as never,
      {} as never,
      createRbacMock() as never,
      createImpersonationMock() as never,
    );

    await expectApiCode(
      controller.create(
        { headers: { authorization: "Bearer support" } } as never,
        { name: "Blocked Store", slug: "blocked-store" },
      ),
      "PLATFORM_PERMISSION_DENIED",
    );
    expect(platformAuthorization.requirePermission).toHaveBeenCalledWith(
      "support-user",
      PLATFORM_PERMISSIONS.storesCreate,
    );
    expect(stores.createStore).not.toHaveBeenCalled();
  });

  it("requires platform deactivation authority when archiving through Store update", async () => {
    const stores = { updateStore: vi.fn() };
    const platformAuthorization = {
      requirePermission: vi
        .fn()
        .mockRejectedValue(
          new ApiErrorException(
            HttpStatus.FORBIDDEN,
            "PLATFORM_PERMISSION_DENIED",
            "Platform permission denied.",
          ),
        ),
      hasPermission: vi.fn().mockResolvedValue(false),
    };
    const rbac = createRbacMock();
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "store-user" }),
      } as never,
      platformAuthorization as never,
      stores as never,
      {} as never,
      rbac as never,
      createImpersonationMock() as never,
    );

    await expectApiCode(
      controller.update(
        { headers: { authorization: "Bearer store" } } as never,
        "store-1",
        { status: AdminStoreStatus.ARCHIVED },
      ),
      "PLATFORM_PERMISSION_DENIED",
    );
    expect(platformAuthorization.requirePermission).toHaveBeenCalledWith(
      "store-user",
      PLATFORM_PERMISSIONS.storesDeactivate,
    );
    expect(rbac.requireStorePermission).not.toHaveBeenCalled();
    expect(stores.updateStore).not.toHaveBeenCalled();
  });

  it("checks Store-owned kiosk membership before reading nested configuration", async () => {
    const stores = {
      requireKioskInStore: vi
        .fn()
        .mockRejectedValue(
          new ApiErrorException(
            HttpStatus.NOT_FOUND,
            STORE_ERROR_CODES.kioskStoreMismatch,
            "Kiosk device was not found for this store.",
          ),
        ),
    };
    const configurations = { getAdminConfiguration: vi.fn() };
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "super-user" }),
      } as never,
      {
        requirePermission: vi.fn().mockResolvedValue(undefined),
        hasPermission: vi.fn().mockResolvedValue(true),
      } as never,
      stores as never,
      configurations as never,
      createRbacMock() as never,
      createImpersonationMock() as never,
    );

    await expectApiCode(
      controller.getKioskConfiguration(
        { headers: { authorization: "Bearer super" } } as never,
        "store-a",
        "kiosk-b",
      ),
      STORE_ERROR_CODES.kioskStoreMismatch,
    );
    expect(configurations.getAdminConfiguration).not.toHaveBeenCalled();
  });

  it("allows Store-scoped kiosk configuration through Store RBAC without platform authority", async () => {
    const stores = {
      requireKioskInStore: vi.fn().mockResolvedValue(undefined),
    };
    const configurations = {
      updateAdminConfiguration: vi.fn().mockResolvedValue({ version: 2 }),
    };
    const rbac = createRbacMock();
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "store-user" }),
      } as never,
      {
        requirePermission: vi.fn(),
        hasPermission: vi.fn().mockResolvedValue(false),
      } as never,
      stores as never,
      configurations as never,
      rbac as never,
      createImpersonationMock() as never,
    );

    await expect(
      controller.updateKioskConfiguration(
        { headers: { authorization: "Bearer store" } } as never,
        "store-a",
        "kiosk-a",
        { display: { ctaLabel: "Start" } } as never,
      ),
    ).resolves.toMatchObject({ version: 2 });
    expect(rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
      "store-user",
      "store-a",
      "kiosks.configure",
    );
    expect(stores.requireKioskInStore).toHaveBeenCalledWith(
      "store-a",
      "kiosk-a",
    );
  });

  it("requires Store update permission and refreshes kiosks after a bulk imported-product change", async () => {
    const stores = {
      setImportedProductsVtoEnabled: vi.fn().mockResolvedValue({
        enabled: true,
        productVertical: "GARMENT",
        matchedImportedProducts: 1_000,
        eligibleProducts: 940,
        updatedProducts: 935,
      }),
    };
    const configurations = {
      requestStoreCatalogSync: vi.fn().mockResolvedValue({
        updatedDevices: 4,
      }),
    };
    const rbac = createRbacMock();
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "store-user" }),
      } as never,
      {
        hasPermission: vi.fn().mockResolvedValue(false),
      } as never,
      stores as never,
      configurations as never,
      rbac as never,
      createImpersonationMock() as never,
    );

    await expect(
      controller.setImportedProductVto(
        { headers: { authorization: "Bearer store" } } as never,
        "store-1",
        { enabled: true, productVertical: "GARMENT" },
      ),
    ).resolves.toMatchObject({
      updatedProducts: 935,
      updatedDevices: 4,
    });
    expect(rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
      "store-user",
      "store-1",
      "products.manage",
    );
    expect(configurations.requestStoreCatalogSync).toHaveBeenCalledWith(
      "store-user",
      "store-1",
      "GARMENT",
    );
  });

  it("requires Store viewing permission before resolving a product barcode", async () => {
    const stores = {
      getStoreProductByBarcode: vi
        .fn()
        .mockResolvedValue({ id: "product-1", barcode: "0000000000017" }),
    };
    const rbac = createRbacMock();
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "store-user" }),
      } as never,
      { hasPermission: vi.fn().mockResolvedValue(false) } as never,
      stores as never,
      {} as never,
      rbac as never,
      createImpersonationMock() as never,
    );

    await expect(
      controller.getProductByBarcode(
        { headers: { authorization: "Bearer store" } } as never,
        "store-1",
        "0000000000017",
      ),
    ).resolves.toMatchObject({ id: "product-1" });
    expect(rbac.requireStoreResourcePermission).toHaveBeenCalledWith(
      "store-user",
      "store-1",
      "stores.view",
    );
    expect(stores.getStoreProductByBarcode).toHaveBeenCalledWith(
      "store-1",
      "0000000000017",
    );
  });

  it("does not refresh kiosks when a bulk action changes no products", async () => {
    const configurations = { requestStoreCatalogSync: vi.fn() };
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "platform-user" }),
      } as never,
      {
        hasPermission: vi.fn().mockResolvedValue(true),
      } as never,
      {
        setImportedProductsVtoEnabled: vi.fn().mockResolvedValue({
          enabled: false,
          productVertical: "GARMENT",
          matchedImportedProducts: 20,
          eligibleProducts: 20,
          updatedProducts: 0,
        }),
      } as never,
      configurations as never,
      createRbacMock() as never,
      createImpersonationMock() as never,
    );

    await expect(
      controller.setImportedProductVto(
        { headers: { authorization: "Bearer platform" } } as never,
        "store-1",
        { enabled: false, productVertical: "GARMENT" },
      ),
    ).resolves.toMatchObject({ updatedDevices: 0 });
    expect(configurations.requestStoreCatalogSync).not.toHaveBeenCalled();
  });

  it("blocks Store-scoped platform actions outside the active impersonation target", async () => {
    const stores = {
      getStore: vi.fn(),
    };
    const controller = new AdminStoresController(
      {
        requireAccessUser: vi.fn().mockResolvedValue({ id: "platform-user" }),
      } as never,
      {
        hasPermission: vi.fn().mockResolvedValue(true),
      } as never,
      stores as never,
      {} as never,
      createRbacMock() as never,
      {
        resolveStoreContext: vi
          .fn()
          .mockRejectedValue(
            new ApiErrorException(
              HttpStatus.FORBIDDEN,
              STORE_IMPERSONATION_ERROR_CODES.storeMismatch,
              "This impersonation session can only access its target Store.",
            ),
          ),
      } as never,
    );

    await expectApiCode(
      controller.get(
        { headers: { authorization: "Bearer platform" } } as never,
        "store-2",
      ),
      STORE_IMPERSONATION_ERROR_CODES.storeMismatch,
    );
    expect(stores.getStore).not.toHaveBeenCalled();
  });
});

function createPrismaMock() {
  const tx = {
    $queryRaw: vi.fn(),
    organization: {
      create: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
    integration: {
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn(),
    },
    integrationProviderCredential: { deleteMany: vi.fn() },
    integrationOauthState: { deleteMany: vi.fn() },
    shopifyLinkSession: { deleteMany: vi.fn() },
    shopifyBillingAgreement: { count: vi.fn().mockResolvedValue(0) },
    wooCommerceLinkSession: { deleteMany: vi.fn() },
    integrationCredential: { updateMany: vi.fn() },
    externalProductMapping: {
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn(),
    },
    kioskDevice: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    product: {
      count: vi.fn(),
      updateMany: vi.fn(),
    },
    productCategory: {
      findUnique: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  };
  const prisma = {
    integration: tx.integration,
    integrationProviderCredential: tx.integrationProviderCredential,
    integrationOauthState: tx.integrationOauthState,
    shopifyLinkSession: tx.shopifyLinkSession,
    wooCommerceLinkSession: tx.wooCommerceLinkSession,
    integrationCredential: tx.integrationCredential,
    externalProductMapping: tx.externalProductMapping,
    organization: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    kioskDevice: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      groupBy: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
    },
    product: {
      count: vi.fn(),
      updateMany: vi.fn(),
    },
    productCategory: {
      findUnique: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
    $transaction: vi.fn(async (callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  tx.organization.create = prisma.organization.create;
  tx.organization.findUniqueOrThrow = prisma.organization.findUnique;
  tx.organization.update = prisma.organization.update;
  tx.$queryRaw = prisma.$queryRaw;
  tx.product.updateMany = prisma.product.updateMany;
  tx.kioskDevice.findUnique = prisma.kioskDevice.findUnique;
  tx.kioskDevice.update = prisma.kioskDevice.update;
  tx.auditLog.create = prisma.auditLog.create;
  return prisma;
}

function createKioskMock() {
  return {
    pairKiosk: vi.fn(),
  };
}

function createRbacMock() {
  return {
    ensureStoreRbac: vi.fn(),
    ensureStoreRbacInTransaction: vi.fn(),
    requireStorePermission: vi.fn(),
    requireStoreResourcePermission: vi.fn(),
    effectivePermissions: vi
      .fn()
      .mockResolvedValue({ permissions: ["kiosks.view"] }),
  };
}

function createEntitlementsMock() {
  return {
    ensureTrialCredits: vi.fn().mockResolvedValue(undefined),
  };
}

function createImpersonationMock() {
  return {
    resolveStoreContext: vi.fn().mockResolvedValue({
      actorUserId: "test-user",
      effectiveStoreId: "store-1",
      impersonationSession: null,
    }),
  };
}

function createGarmentPreviewSettingsMock() {
  return {
    storeSettings: vi.fn(),
    storeSettingsFromValue: vi.fn(),
  };
}

function organizationRecord(
  overrides: Partial<ReturnType<typeof organizationRecordBase>> = {},
) {
  return { ...organizationRecordBase(), ...overrides };
}

function organizationRecordBase() {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    id: "store-1",
    name: "Demo Store",
    slug: "demo-store",
    status: OrganizationStatus.ACTIVE as OrganizationStatus,
    timezone: "UTC",
    settings: {},
    barcodePrefix: "100123",
    barcodeProductSequence: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function deviceRecord(
  overrides: Partial<ReturnType<typeof deviceRecordBase>> = {},
) {
  return { ...deviceRecordBase(), ...overrides };
}

function deviceResponse(overrides: { organizationId?: string } = {}) {
  const now = "2026-01-01T00:00:00.000Z";
  const organizationId = overrides.organizationId ?? "store-1";
  return {
    id: "kiosk-1",
    displayName: "Front kiosk",
    status: KioskDeviceStatus.ACTIVE,
    assignment: {
      scope: KioskAssignmentScope.ORGANIZATION,
      organizationId,
      organizationName: "Demo Store",
      storeId: null,
      storeName: null,
    },
    platform: "android",
    appVersion: "1.0.0",
    installationId: "install-1",
    pairedAt: now,
    lastSeenAt: null,
    inactiveAt: null,
    revokedAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    latestConfigurationVersion: 1,
  };
}

function deviceRecordBase() {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    id: "kiosk-1",
    displayName: "Front kiosk",
    status: KioskDeviceStatus.ACTIVE,
    assignmentScope: KioskAssignmentScope.ORGANIZATION,
    organizationId: "store-1",
    storeId: null,
    platform: "android",
    appVersion: "1.0.0",
    installationId: "install-1",
    pairedAt: now,
    lastSeenAt: null,
    inactiveAt: null,
    revokedAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    organization: { id: "store-1", name: "Demo Store" },
    store: null,
    configuration: { version: 1 },
  };
}

function storeProductRow(
  overrides: Partial<ReturnType<typeof storeProductRowBase>> = {},
) {
  return { ...storeProductRowBase(), ...overrides };
}

function storeProductRowBase() {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    barcode: "0000000000017",
    id: "product-1",
    name: "Demo Product",
    slug: "demo-product",
    description: "Demo product",
    audience: "UNISEX",
    category_id: "category-1",
    category_name: "Tops",
    category_slug: "tops",
    active: true,
    vto_enabled: true,
    price_amount_cents: 1000,
    price_currency: "INR",
    product_url: null,
    product_vertical: "GARMENT",
    jewellery_type: null,
    garment_intent: "TOP",
    garment_category: "tops",
    garment_photo_type: "AUTO",
    image_url: null,
    image_storage_key: null as string | null,
    image_content_type: "image/webp",
    image_width: 800,
    image_height: 1200,
    created_at: now,
    updated_at: now,
  };
}

async function expectApiCode(
  promise: Promise<unknown>,
  code: string,
): Promise<void> {
  await expect(promise).rejects.toMatchObject({
    response: expect.objectContaining({
      error: expect.objectContaining({ code }),
    }),
  });
}
