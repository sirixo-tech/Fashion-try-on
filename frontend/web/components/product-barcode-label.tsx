import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  Button,
} from "@selfx/ui";
import { PrinterIcon } from "lucide-react";

import type {
  StoreProduct,
  StoreProductLabelBlock,
  StoreProductLabelSettings,
} from "@/lib/stores";

const quietZoneModules = 10;
const ean13LeftPatterns = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
] as const;
const ean13RightPatterns = [
  "1110010",
  "1100110",
  "1101100",
  "1000010",
  "1011100",
  "1001110",
  "1010000",
  "1000100",
  "1001000",
  "1110100",
] as const;
const ean13ParityPatterns = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
] as const;
const ean13Pattern = /^\d{13}$/;

export function isValidEan13(value: string): boolean {
  if (!ean13Pattern.test(value)) return false;
  const total = [...value.slice(0, 12)].reduce(
    (sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return Number(value[12]) === (10 - (total % 10)) % 10;
}

export function formatEan13(value: string): string {
  return isValidEan13(value)
    ? `${value[0]} ${value.slice(1, 7)} ${value.slice(7)}`
    : value;
}

type BarcodeBar = { x: number; height: number; width: number };

function ean13Bars(value: string): { bars: BarcodeBar[]; width: number } {
  if (!isValidEan13(value)) {
    throw new Error("A valid EAN-13 value is required.");
  }

  let x = quietZoneModules;
  const bars: BarcodeBar[] = [];
  const append = (pattern: string, guard = false) => {
    for (const barcodeModule of pattern) {
      if (barcodeModule === "1") bars.push({ x, width: 1, height: guard ? 52 : 44 });
      x += 1;
    }
  };

  append("101", true);
  const parity = ean13ParityPatterns[Number(value[0])];
  if (!parity) throw new Error("EAN-13 parity pattern is unavailable.");
  for (const [index, digit] of [...value.slice(1, 7)].entries()) {
    const leftPattern = ean13LeftPatterns[Number(digit)];
    if (!leftPattern) throw new Error("EAN-13 left pattern is unavailable.");
    append(
      parity[index] === "L"
        ? leftPattern
        : [...leftPattern]
            .reverse()
            .map((module) => (module === "0" ? "1" : "0"))
            .join(""),
    );
  }
  append("01010", true);
  for (const digit of value.slice(7)) {
    const rightPattern = ean13RightPatterns[Number(digit)];
    if (!rightPattern) throw new Error("EAN-13 right pattern is unavailable.");
    append(rightPattern);
  }
  append("101", true);

  return { bars, width: x + quietZoneModules };
}

export function BarcodeSvg({ value }: { value: string }) {
  const { bars, width } = ean13Bars(value);
  return (
    <svg
      aria-label={`Product EAN-13 barcode ${formatEan13(value)}`}
      role="img"
      viewBox={`0 0 ${width} 54`}
      className="h-20 w-full"
      preserveAspectRatio="xMidYMid meet"
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width={width} height="54" fill="white" />
      {bars.map((bar) => (
        <rect
          key={`${bar.x}-${bar.width}`}
          x={bar.x}
          y="0"
          width={bar.width}
          height={bar.height}
          fill="black"
        />
      ))}
    </svg>
  );
}

function barcodeSvgMarkup(value: string): string {
  const { bars, width } = ean13Bars(value);
  const rects = bars
    .map(
      (bar) =>
        `<rect x="${bar.x}" y="0" width="${bar.width}" height="${bar.height}"/>`,
    )
    .join("");
  return `<svg role="img" aria-label="Product EAN-13 barcode ${escapeHtml(formatEan13(value))}" viewBox="0 0 ${width} 54" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="54" fill="white"/>${rects}</svg>`;
}

export function ProductBarcodeLabel({
  storeName,
  product,
  settings,
}: {
  storeName: string;
  product: StoreProduct;
  settings?: StoreProductLabelSettings | null;
}) {
  if (!product.barcode) return null;
  const labelSettings = resolvedLabelSettings(settings);
  const compact = labelSettings.labelSize === "40X30";
  return (
    <section
      className={[
        "border border-dashed border-muted-foreground/40 bg-white text-black shadow-sm",
        compact ? "p-2" : "p-3",
        labelSettings.labelSize === "40X30" ? "w-[40mm]" : "w-[50mm]",
      ].join(" ")}
    >
      {labelSettings.blocks.map((block) =>
        block.visible ? (
          <LabelBlock
            key={block.id}
            block={block}
            storeName={storeName}
            product={product}
            customText={labelSettings.customText}
            showDivider={labelSettings.showDivider}
            compact={compact}
          />
        ) : null,
      )}
    </section>
  );
}

function resolvedLabelSettings(
  settings: StoreProductLabelSettings | null | undefined,
): Omit<StoreProductLabelSettings, "barcodePrefix"> {
  return (
    settings ?? {
      labelSize: "50X60",
      showDivider: false,
      customText: null,
      blocks: [
        { id: "STORE_NAME", visible: true, align: "LEFT", emphasis: "BOLD" },
        {
          id: "PRODUCT_NAME",
          visible: true,
          align: "LEFT",
          emphasis: "BOLD",
        },
        { id: "PRICE", visible: true, align: "LEFT", emphasis: "LARGE" },
        { id: "BARCODE", visible: true, align: "CENTER", emphasis: "NORMAL" },
        {
          id: "BARCODE_NUMBER",
          visible: true,
          align: "CENTER",
          emphasis: "NORMAL",
        },
        {
          id: "CUSTOM_TEXT",
          visible: false,
          align: "LEFT",
          emphasis: "NORMAL",
        },
      ],
    }
  );
}

function LabelBlock({
  block,
  storeName,
  product,
  customText,
  showDivider,
  compact,
}: {
  block: StoreProductLabelBlock;
  storeName: string;
  product: StoreProduct;
  customText: string | null;
  showDivider: boolean;
  compact: boolean;
}) {
  const className = [
    block.id === "STORE_NAME"
      ? compact
        ? "truncate text-[9px] uppercase leading-tight"
        : "truncate text-[10px] uppercase leading-normal"
      : block.id === "PRODUCT_NAME"
        ? compact
          ? "line-clamp-2 text-xs leading-tight"
          : "line-clamp-2 text-[13px] leading-snug"
        : block.id === "PRICE"
          ? compact
            ? "mt-2 tabular-nums"
            : "mt-3 tabular-nums"
          : "mt-1 text-[9px]",
    block.align === "CENTER"
      ? "text-center"
      : block.align === "RIGHT"
        ? "text-right"
        : "text-left",
    block.emphasis === "BOLD" || block.emphasis === "LARGE" ? "font-bold" : "",
    block.emphasis === "LARGE" ? "text-base" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (block.id === "BARCODE") {
    return (
      <div className={compact ? "mt-2" : "mt-3"}>
        {showDivider ? <hr className="mb-2 border-black" /> : null}
        <BarcodeSvg value={product.barcode!} />
      </div>
    );
  }
  if (block.id === "BARCODE_NUMBER") {
    return (
      <p
        className={[
          compact ? "mt-0.5" : "mt-1",
          "whitespace-nowrap text-center font-mono text-[10px] tracking-[0.12em] tabular-nums",
        ].join(" ")}
      >
        {formatEan13(product.barcode!)}
      </p>
    );
  }
  if (block.id === "CUSTOM_TEXT") {
    return customText ? <p className={className}>{customText}</p> : null;
  }
  return (
    <p className={className}>
      {block.id === "STORE_NAME"
        ? storeName
        : block.id === "PRODUCT_NAME"
          ? product.name
          : formatPrice(product)}
    </p>
  );
}

function printLabelBlocks(
  storeName: string,
  product: StoreProduct,
  settings: Omit<StoreProductLabelSettings, "barcodePrefix">,
  compact: boolean,
): string {
  return settings.blocks
    .filter((block) => block.visible)
    .map((block) => {
      const align = block.align.toLowerCase();
      const weight =
        block.emphasis === "BOLD" || block.emphasis === "LARGE" ? 700 : 400;
      const size =
        block.emphasis === "LARGE"
          ? "13pt"
          : block.id === "STORE_NAME"
            ? compact
              ? "7pt"
              : "7.5pt"
            : block.id === "PRODUCT_NAME" && !compact
              ? "9.5pt"
            : "9pt";
      const style = `text-align:${align};font-weight:${weight};font-size:${size};margin-top:${compact ? ".5mm" : "1mm"};line-height:${compact ? "1.1" : "1.2"}`;
      if (block.id === "BARCODE") {
        return `${settings.showDivider ? "<hr>" : ""}<div class="barcode">${barcodeSvgMarkup(product.barcode!)}</div>`;
      }
      if (block.id === "BARCODE_NUMBER") {
        return `<div class="block code" style="${style};margin-top:${compact ? ".5mm" : "1mm"}">${escapeHtml(formatEan13(product.barcode!))}</div>`;
      }
      if (block.id === "CUSTOM_TEXT") {
        return settings.customText
          ? `<div class="block" style="${style}">${escapeHtml(settings.customText)}</div>`
          : "";
      }
      const value =
        block.id === "STORE_NAME"
          ? storeName
          : block.id === "PRODUCT_NAME"
            ? product.name
            : formatPrice(product);
      return `<div class="block" style="${style}">${escapeHtml(value)}</div>`;
    })
    .join("");
}

export function printProductBarcodeLabel({
  storeName,
  product,
  settings,
}: {
  storeName: string;
  product: StoreProduct;
  settings?: StoreProductLabelSettings | null;
}): boolean {
  if (!product.barcode) return false;
  const labelSettings = resolvedLabelSettings(settings);
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  printWindow.opener = null;
  const compact = labelSettings.labelSize === "40X30";
  const printStyles = `
    @page { margin: 0; size: auto; }
    * { box-sizing: border-box; }
    html, body { width: 100%; min-height: 100%; margin: 0; }
    body {
      display: grid;
      min-height: 100vh;
      place-items: center;
      font-family: Arial, sans-serif;
    }
    .label {
      width: ${compact ? "40mm" : "50mm"};
      min-height: ${compact ? "30mm" : "60mm"};
      padding: ${compact ? "2mm" : "3mm"};
      color: #000;
    }
    .block {
      margin: ${compact ? ".5mm" : "1mm"} 0 0;
      line-height: ${compact ? "1.1" : "1.2"};
      overflow-wrap: anywhere;
    }
    .barcode { margin-top: ${compact ? "1mm" : "2mm"}; }
    .barcode svg {
      display: block;
      width: 100%;
      height: ${compact ? "10mm" : "17mm"};
    }
    .code {
      font-family: monospace;
      font-size: 8pt;
      letter-spacing: 1px;
      white-space: nowrap;
    }
    hr {
      border: 0;
      border-top: .25mm solid #000;
      margin: 1mm 0;
    }
  `;
  printWindow.document.write(
    `<!doctype html><html><head><title>Product label</title><style>${printStyles}</style></head><body><main class="label">${printLabelBlocks(storeName, product, labelSettings, compact)}</main><script>window.addEventListener('load', () => { window.print(); });</script></body></html>`,
  );
  printWindow.document.close();
  return true;
}

export function ProductBarcodeLabelDialog({
  product,
  storeName,
  settings,
  onClose,
}: {
  product: StoreProduct | null;
  storeName: string;
  settings?: StoreProductLabelSettings | null;
  onClose: () => void;
}) {
  const [printError, setPrintError] = useState<string | null>(null);
  useEffect(() => setPrintError(null), [product?.id]);
  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="compact">
        <DialogHeader>
          <DialogTitle>Print product label</DialogTitle>
          <DialogDescription>
            This label uses a SelfX internal EAN-13 code. It is not a GS1-issued
            retail identifier.
          </DialogDescription>
        </DialogHeader>
        {product?.barcode ? (
          <DialogPanel>
            <div className="flex justify-center py-2">
              <ProductBarcodeLabel
                storeName={storeName}
                product={product}
                settings={settings}
              />
            </div>
            {printError ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {printError}
              </p>
            ) : null}
          </DialogPanel>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (
                !product ||
                !printProductBarcodeLabel({ storeName, product, settings })
              ) {
                setPrintError(
                  "Your browser blocked the print window. Allow pop-ups and try again.",
                );
              }
            }}
          >
            <PrinterIcon aria-hidden="true" />
            Print label
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function formatPrice(product: StoreProduct): string {
  if (product.priceAmountCents === null || !product.priceCurrency)
    return "Price unavailable";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: product.priceCurrency,
  }).format(product.priceAmountCents / 100);
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>'"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        character
      ]!,
  );
}
