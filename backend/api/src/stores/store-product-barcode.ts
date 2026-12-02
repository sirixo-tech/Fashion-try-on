import { Prisma } from "@prisma/client";

import { createEan13 } from "./ean13.js";

const nativeProductBarcodeBodyLength = 12;
const nativeProductBarcodeItemLength = 5;
const selfxBarcodeMarker = "2";

export async function allocateStoreProductBarcode(
  client: Pick<Prisma.TransactionClient, "$queryRaw">,
  storeId: string,
): Promise<string> {
  const rows = await client.$queryRaw<
    Array<{ barcode_prefix: string; barcode_product_sequence: number }>
  >`
    UPDATE organizations
    SET
      barcode_prefix = COALESCE(
        barcode_prefix,
        LPAD(nextval('selfx_store_barcode_prefix_sequence')::TEXT, 6, '0')
      ),
      barcode_product_sequence = barcode_product_sequence + 1
    WHERE id = ${storeId}::uuid
      AND barcode_product_sequence < 99999
    RETURNING barcode_prefix, barcode_product_sequence
  `;
  const barcodePrefix = rows[0]?.barcode_prefix;
  const productSequence = rows[0]?.barcode_product_sequence;
  if (!barcodePrefix || !productSequence) {
    throw new Error("A Store product barcode could not be allocated.");
  }
  const barcodeBody = `${selfxBarcodeMarker}${barcodePrefix}${String(
    productSequence,
  ).padStart(nativeProductBarcodeItemLength, "0")}`;
  if (barcodeBody.length !== nativeProductBarcodeBodyLength) {
    throw new Error("A Store product barcode could not be allocated.");
  }
  return createEan13(barcodeBody);
}
