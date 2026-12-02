import { HttpStatus } from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { ApiErrorException } from "../common/api-error.exception.js";

export const IMPORTED_PRODUCT_NOT_GARMENT = "STOREFRONT_PRODUCT_NOT_GARMENT";

export function assertImportedProductCategory(
  metadata: Prisma.JsonValue | null | undefined,
): void {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return;
  }
  const value = metadata as Record<string, unknown>;
  const source = value.authoritativeSource;
  const categories = [
    value.shopifyCategoryName,
    ...(Array.isArray(value.sourceCategoryNames)
      ? value.sourceCategoryNames
      : []),
  ].filter((item): item is string => typeof item === "string");
  const isKnownNonGarment = categories.some((category) => {
    const clean = category.trim();
    if (!clean) return false;
    if (source === "Shopify" && value.shopifyCategoryName === clean) {
      return !(
        clean.startsWith("Apparel & Accessories > Clothing >") ||
        clean.startsWith("Apparel & Accessories > Jewelry >")
      );
    }
    return (
      source === "WooCommerce" &&
      /electronics|computer|keyboard|gift\s*cards?|food|coffee|drinks?|beverages?|home|furniture|vacuum|beauty|skincare|books?|toys?|pets?|groceries|appliances?/i.test(
        clean,
      )
    );
  });
  if (!isKnownNonGarment) return;
  throw new ApiErrorException(
    HttpStatus.CONFLICT,
    IMPORTED_PRODUCT_NOT_GARMENT,
    "This product category does not look like clothing. Check that the product is a garment before trying it on.",
  );
}
