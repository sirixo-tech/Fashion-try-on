import { BrandingService } from "../platform/branding.service.js";
import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { Injectable, Optional } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../database/prisma.service.js";
import { ObjectStorageService } from "../storage/object-storage.js";
import { ApiErrorException } from "../common/api-error.exception.js";
import { publicCommerceUrl } from "../catalog/catalog-url-policy.js";
import { assertImportedProductCategory } from "../catalog/imported-product-category.js";
import { DEMO_PRODUCTS } from "./customer-demo-catalog.js";
import { customerConfig } from "./customer.config.js";

export interface DiscoveryQuery {
  audience?: "ALL" | "MEN" | "WOMEN";
  search?: string;
  storeId?: string;
  limit?: number;
  cursor?: string;
  sort?: "RECOMMENDED" | "NAME_ASC" | "NAME_DESC";
}
interface Cursor {
  seed: string;
  at: number;
  source: "STORE" | "DEMO";
  query: string;
  after: string;
  id: string;
}
interface ProductRow {
  id: string;
  name: string;
  description: string | null;
  audience: string;
  store_id: string;
  store_name: string;
  product_vertical: string;
  vto_enabled: boolean;
  category_active: boolean;
  image_url: string | null;
  image_storage_key: string | null;
  image_updated_at?: Date;
  product_url: string | null;
  price_currency: string | null;
  price_amount_cents: number | null;
  minimum_price: number | null;
  maximum_price: number | null;
  externally_managed: boolean;
  external_prices: {
    count: number;
    valid: number;
    currencies: number;
    currency: string | null;
    minimum: number | null;
    maximum: number | null;
  };
  source_metadata: Prisma.JsonValue | null;
  rank: string;
}
export interface DiscoveryProduct {
  id: string;
  source: "STORE" | "DEMO";
  name: string;
  description: string | null;
  audience: string;
  productVertical: string;
  store: { id: string; name: string; faviconUrl?: string | null } | null;
  image: { url: string | null; version?: string };
  productUrl: string | null;
  tryOnAvailable: boolean;
  price: {
    amountCents: number;
    maximumAmountCents: number;
    currency: string;
  } | null;
}

// Deliberately separate from the tenant-bound kiosk catalog query.
const joins = Prisma.sql`FROM products p
  JOIN organizations o ON o.id = p.organization_id
  JOIN product_categories c ON c.id = p.category_id`;
const visible = Prisma.sql`p.scope = 'STORE' AND p.active = true
  AND o.status = 'ACTIVE' AND c.scope = 'STORE'
  AND c.organization_id = p.organization_id AND c.active = true
  AND p.vto_enabled = true AND p.product_vertical = 'GARMENT'`;
const columns = Prisma.sql`p.id, p.name, p.description, p.audience,
  o.id AS store_id, o.name AS store_name, p.product_vertical,
  p.vto_enabled, c.active AS category_active, p.image_url, p.image_storage_key, p.updated_at AS image_updated_at, p.product_url,
  p.price_amount_cents, p.price_currency,
  (SELECT jsonb_build_object('count', COUNT(*), 'valid', COUNT(amount),
    'currencies', COUNT(DISTINCT currency), 'currency', MIN(currency),
    'minimum', MIN(amount), 'maximum', MAX(amount)) FROM (
      SELECT CASE WHEN xm.metadata_json->>'priceAmountCents' ~ '^[0-9]{1,10}$'
        AND UPPER(xm.metadata_json->>'priceCurrency') ~ '^[A-Z]{3}$'
        THEN (xm.metadata_json->>'priceAmountCents')::bigint ELSE NULL END AS amount,
        UPPER(xm.metadata_json->>'priceCurrency') AS currency
      FROM external_product_mappings xm WHERE xm.product_id = p.id
        AND xm.organization_id = p.organization_id AND xm.external_variant_id IS NOT NULL
        AND xm.status = 'ACTIVE'
    ) prices) AS external_prices,
  EXISTS (SELECT 1 FROM external_product_mappings xm WHERE xm.product_id = p.id
    AND xm.organization_id = p.organization_id AND xm.external_variant_id IS NULL) AS externally_managed,
  (SELECT xm.metadata_json FROM external_product_mappings xm WHERE xm.product_id = p.id
    AND xm.organization_id = p.organization_id AND xm.external_variant_id IS NULL LIMIT 1) AS source_metadata,
  (SELECT MIN(CASE WHEN ps.pricing_mode = 'VARIANT' THEN COALESCE(pv.price_override_amount_cents, p.price_amount_cents) ELSE p.price_amount_cents END)
    FROM product_variants pv JOIN product_stock_settings ps ON ps.product_id = pv.product_id AND ps.organization_id = pv.organization_id
    WHERE pv.product_id = p.id AND pv.organization_id = p.organization_id AND pv.active = true) AS minimum_price,
  (SELECT MAX(CASE WHEN ps.pricing_mode = 'VARIANT' THEN COALESCE(pv.price_override_amount_cents, p.price_amount_cents) ELSE p.price_amount_cents END)
    FROM product_variants pv JOIN product_stock_settings ps ON ps.product_id = pv.product_id AND ps.organization_id = pv.organization_id
    WHERE pv.product_id = p.id AND pv.organization_id = p.organization_id AND pv.active = true) AS maximum_price`;

@Injectable()
export class CustomerDiscoveryService {
  private readonly cursorKey = customerConfig().secret || randomBytes(32);
  constructor(
    private readonly db: PrismaService,
    private readonly storage: ObjectStorageService,
    @Optional() private readonly branding?: BrandingService,
  ) {}

  async list(input: DiscoveryQuery) {
    const audience = input.audience ?? "ALL",
      search = input.search?.trim().toLowerCase() ?? "";
    const limit = input.limit ?? 20,
      sort = input.sort ?? "RECOMMENDED";
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !["ALL", "MEN", "WOMEN"].includes(audience) ||
      search.length > 120 ||
      !["RECOMMENDED", "NAME_ASC", "NAME_DESC"].includes(sort)
    )
      throw invalidCursor();
    if (input.storeId) await this.store(input.storeId);
    const query = JSON.stringify([
      audience,
      search,
      input.storeId ?? null,
      sort,
    ]);
    let state: Cursor;
    if (input.cursor) {
      const [payload, signature] = input.cursor.split(".");
      const expected = this.signature(payload ?? "");
      if (
        !signature ||
        Buffer.byteLength(signature) !== Buffer.byteLength(expected) ||
        !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
      )
        throw invalidCursor();
      state = readCursor(payload!, query);
      if (input.storeId && state.source !== "STORE") throw invalidCursor();
    } else {
      const eligible = input.storeId
        ? []
        : await this.eligibleRows([], Prisma.sql`p.id::text`, false, 1);
      state = {
        seed: randomBytes(16).toString("hex"),
        at: Date.now(),
        source: input.storeId || eligible.length ? "STORE" : "DEMO",
        query,
        after: "",
        id: "",
      };
    }
    if (state.source === "DEMO") {
      const ranked = DEMO_PRODUCTS.filter(
        (p) =>
          (audience === "ALL" || p.category === audience) &&
          p.name.toLowerCase().includes(search),
      )
        .map((p) => ({
          product: sample(p),
          rank:
            sort === "RECOMMENDED"
              ? createHash("md5")
                  .update(p.id + state.seed)
                  .digest("hex")
              : p.name.toLowerCase(),
        }))
        .sort(
          (a, b) =>
            (sort === "NAME_DESC" ? -1 : 1) *
            (a.rank < b.rank
              ? -1
              : a.rank > b.rank
                ? 1
                : a.product.id.localeCompare(b.product.id)),
        )
        .filter(
          (p) =>
            !state.after ||
            (sort === "NAME_DESC"
              ? p.rank < state.after ||
                (p.rank === state.after && p.product.id < state.id)
              : p.rank > state.after ||
                (p.rank === state.after && p.product.id > state.id)),
        );
      const page = ranked.slice(0, limit),
        last = page.at(-1);
      return {
        source: state.source,
        data: page.map((p) => p.product),
        nextCursor:
          ranked.length > limit && last
            ? this.cursor({ ...state, after: last.rank, id: last.product.id })
            : null,
      };
    }
    const rank =
      sort === "RECOMMENDED"
        ? Prisma.sql`md5(p.id::text || ${state.seed})`
        : Prisma.sql`lower(p.name) COLLATE "C"`;
    const filters = [
      Prisma.sql`p.created_at <= ${new Date(state.at)}`,
      Prisma.sql`p.updated_at <= ${new Date(state.at)}`,
    ];
    if (input.storeId) filters.push(Prisma.sql`o.id = ${input.storeId}::uuid`);
    if (audience !== "ALL")
      filters.push(
        Prisma.sql`UPPER(TRIM(p.audience)) IN (${audience}, 'UNISEX', 'ALL')`,
      );
    if (search) filters.push(Prisma.sql`strpos(lower(p.name), ${search}) > 0`);
    if (state.after)
      filters.push(
        sort === "NAME_DESC"
          ? Prisma.sql`(${rank}, p.id::text) < (${state.after}, ${state.id})`
          : Prisma.sql`(${rank}, p.id::text) > (${state.after}, ${state.id})`,
      );
    const rows = await this.eligibleRows(
      filters,
      rank,
      sort === "NAME_DESC",
      limit + 1,
    );
    const page = rows.slice(0, limit),
      last = page.at(-1);
    return {
      source: state.source,
      data: page.map((row) => this.project(row)),
      nextCursor:
        rows.length > limit && last
          ? this.cursor({ ...state, after: last.rank, id: last.id })
          : null,
    };
  }

  private async eligibleRows(
    filters: Prisma.Sql[],
    rank: Prisma.Sql,
    descending: boolean,
    take: number,
  ) {
    const result: ProductRow[] = [];
    const direction = descending ? Prisma.sql`DESC` : Prisma.sql`ASC`;
    let after: ProductRow | undefined;
    const batchSize = Math.max(50, take);
    while (result.length < take) {
      const conditions = [visible, ...filters];
      if (after)
        conditions.push(
          descending
            ? Prisma.sql`(${rank}, p.id::text) < (${after.rank}, ${after.id})`
            : Prisma.sql`(${rank}, p.id::text) > (${after.rank}, ${after.id})`,
        );
      const rows = await this.db.$queryRaw<
        ProductRow[]
      >`SELECT ${columns}, ${rank} AS rank ${joins}
        WHERE ${Prisma.join(conditions, " AND ")} ORDER BY ${rank} ${direction}, p.id ${direction} LIMIT ${batchSize}`;
      for (const row of rows) {
        if (this.project(row).tryOnAvailable) result.push(row);
        if (result.length === take) break;
      }
      if (rows.length < batchSize) break;
      after = rows.at(-1);
    }
    return result;
  }

  private signature(payload: string) {
    return createHmac("sha256", this.cursorKey)
      .update("customer-discovery-v1:" + payload)
      .digest("base64url");
  }
  private cursor(state: Cursor) {
    const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
    return payload + "." + this.signature(payload);
  }

  async product(id: string): Promise<DiscoveryProduct> {
    const demo = DEMO_PRODUCTS.find((p) => p.id === id);
    if (demo) return sample(demo);
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      )
    )
      throw unavailable();
    const [row] = await this.db.$queryRaw<
      ProductRow[]
    >`SELECT ${columns} ${joins} WHERE ${visible} AND p.id = ${id}::uuid LIMIT 1`;
    if (!row) throw unavailable();
    const product = this.project(row);
    if (!product.tryOnAvailable) throw unavailable();
    if (product.store && this.branding) {
      const brand = await this.branding.read(product.store.id);
      product.store.faviconUrl = brand.faviconUrl;
    }
    return product;
  }

  async productsByIds(
    ids: string[],
    transaction?: Prisma.TransactionClient,
  ): Promise<DiscoveryProduct[]> {
    const valid = ids.filter((id) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      ),
    );
    if (!valid.length) return [];
    const lock = transaction ? Prisma.sql`FOR SHARE OF p, c, o` : Prisma.empty;
    const rows = await (transaction ?? this.db).$queryRaw<
      ProductRow[]
    >`SELECT ${columns} ${joins}
      WHERE ${visible} AND p.id IN (${Prisma.join(valid.map((id) => Prisma.sql`${id}::uuid`))}) ${lock}`;
    return rows
      .map((row) => this.project(row))
      .filter((product) => product.tryOnAvailable);
  }

  async visibleProductIdentities(
    storeId: string,
    ids: string[],
    transaction?: Prisma.TransactionClient,
  ) {
    const products = await this.productsByIds(ids, transaction);
    return products
      .filter((product) => product.store?.id === storeId)
      .map((product) => ({ id: product.id, name: product.name }));
  }

  async store(id: string) {
    const row = await this.db.organization.findFirst({
      where: { id, status: "ACTIVE" },
      select: { id: true, name: true },
    });
    if (!row) throw unavailable();
    if (this.branding) {
      const brand = await this.branding.read(id);
      return {
        ...row,
        logoUrl: brand.logoUrl,
        platformLogoUrl: brand.platformLogoUrl,
        logoVersion: brand.version,
      };
    }
    const draft = await this.db.storefrontHomepageDraft.findUnique({
      where: { storeId: id },
      select: { heroSettings: true },
    });
    const settings = draft?.heroSettings as Record<string, unknown> | null;
    const key =
      typeof settings?.logoStorageKey === "string"
        ? settings.logoStorageKey
        : null;
    let logoUrl: string | null = null;
    if (key?.startsWith(`storefront/stores/${id}/`) && !key.includes("..")) {
      const owned = await this.db.storefrontHomepageAsset.findFirst({
        where: { storeId: id, storageKey: key },
        select: { id: true },
      });
      if (owned)
        logoUrl = this.storage.createReadUrl({ key, expiresInSeconds: 900 });
    } else if (!key) logoUrl = safeUrl(settings?.logoUrl);
    return { ...row, logoUrl };
  }

  private project(row: ProductRow): DiscoveryProduct {
    const external =
      row.externally_managed && row.external_prices.count > 0
        ? row.external_prices
        : null;
    const validExternal =
      external &&
      external.count === external.valid &&
      external.currencies === 1;
    const min = external
      ? validExternal
        ? external.minimum
        : null
      : row.externally_managed
        ? row.price_amount_cents
        : (row.minimum_price ?? row.price_amount_cents);
    const max = external
      ? validExternal
        ? external.maximum
        : null
      : row.externally_managed
        ? row.price_amount_cents
        : (row.maximum_price ?? row.price_amount_cents);
    const currency = external
      ? external.currency
      : row.price_currency?.toUpperCase();
    const price =
      min != null &&
      max != null &&
      min >= 0 &&
      max >= min &&
      /^[A-Z]{3}$/.test(currency ?? "")
        ? { amountCents: min, maximumAmountCents: max, currency: currency! }
        : null;
    const key = row.image_storage_key;
    const imageUrl =
      key?.startsWith(`catalog/stores/${row.store_id}/`) && !key.includes("..")
        ? this.storage.createReadUrl({ key, expiresInSeconds: 900 })
        : safeUrl(row.image_url);
    let tryOnAvailable =
      row.vto_enabled &&
      row.category_active &&
      row.product_vertical === "GARMENT" &&
      !!imageUrl;
    if (tryOnAvailable && row.externally_managed) {
      try {
        assertImportedProductCategory(row.source_metadata);
      } catch (error) {
        if (!(error instanceof ApiErrorException)) throw error;
        tryOnAvailable = false;
      }
    }
    return {
      id: row.id,
      source: "STORE",
      name: row.name,
      description: row.description?.trim() || null,
      audience: normalizedAudience(row.audience),
      productVertical: row.product_vertical,
      store: { id: row.store_id, name: row.store_name },
      image: {
        url: imageUrl,
        version: createHash("sha256")
          .update(
            row.image_storage_key ??
              `${row.image_url ?? ""}|${row.image_updated_at?.toISOString() ?? ""}`,
          )
          .digest("hex")
          .slice(0, 24),
      },
      productUrl: safeUrl(row.product_url),
      price,
      tryOnAvailable,
    };
  }
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = publicCommerceUrl(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
function normalizedAudience(value: string) {
  const clean = value.trim().toUpperCase();
  return clean === "ALL"
    ? "UNISEX"
    : ["MEN", "WOMEN", "UNISEX", "KIDS"].includes(clean)
      ? clean
      : "UNKNOWN";
}
function sample(p: (typeof DEMO_PRODUCTS)[number]): DiscoveryProduct {
  return {
    id: p.id,
    source: "DEMO",
    name: p.name,
    description: null,
    audience: p.category,
    productVertical: "GARMENT",
    store: null,
    image: { url: null },
    productUrl: null,
    price: null,
    tryOnAvailable: true,
  };
}
function readCursor(value: string, query: string): Cursor {
  try {
    if (value.length > 2048) throw invalidCursor();
    const state = JSON.parse(
      Buffer.from(value, "base64url").toString(),
    ) as Cursor;
    if (
      !state ||
      state.query !== query ||
      !/^[a-f0-9]{32}$/.test(state.seed) ||
      !["STORE", "DEMO"].includes(state.source) ||
      !Number.isSafeInteger(state.at) ||
      state.at > Date.now() + 1000 ||
      Date.now() - state.at > 30 * 60_000 ||
      typeof state.after !== "string" ||
      state.after.length > 180 ||
      typeof state.id !== "string" ||
      state.id.length > 64
    )
      throw invalidCursor();
    return state;
  } catch {
    throw invalidCursor();
  }
}
function invalidCursor() {
  return new ApiErrorException(
    400,
    "CUSTOMER_DISCOVERY_CURSOR_INVALID",
    "Refresh the catalog and try again.",
  );
}
function unavailable() {
  return new ApiErrorException(
    404,
    "CUSTOMER_PRODUCT_NOT_FOUND",
    "This product or Store is no longer available.",
  );
}
