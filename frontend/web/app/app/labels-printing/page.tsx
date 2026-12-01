"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PrinterIcon,
  SaveIcon,
} from "lucide-react";
import {
  AdminUiScope,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  PageContainer,
  PageHeader,
  PageSection,
  SelectMenu,
  Switch,
  Textarea,
} from "@selfx/ui";

import {
  ProductBarcodeLabel,
  printProductBarcodeLabel,
} from "@/components/product-barcode-label";
import { getCurrentMerchantStore } from "@/lib/current-store";
import { useSession } from "@/lib/session";
import {
  getStoreProductLabelSettings,
  updateStoreProductLabelSettings,
  type ProductLabelBlockId,
  type StoreProduct,
  type StoreProductLabelBlock,
  type StoreProductLabelSettings,
} from "@/lib/stores";

const blockNames: Record<ProductLabelBlockId, string> = {
  STORE_NAME: "Store name",
  PRODUCT_NAME: "Product name",
  PRICE: "Price",
  BARCODE: "Barcode",
  BARCODE_NUMBER: "Barcode number",
  CUSTOM_TEXT: "Custom text",
};

export default function LabelsPrintingPage() {
  const session = useSession();
  const token = useRef(session.accessToken);
  token.current = session.accessToken;
  const [store, setStore] = useState<{ id: string; name: string } | null>(null);
  const [saved, setSaved] = useState<StoreProductLabelSettings | null>(null);
  const [draft, setDraft] = useState<StoreProductLabelSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const actor = session.user?.id;

  useEffect(() => {
    let active = true;
    const accessToken = token.current;
    if (!accessToken) return;
    setError("");
    void (async () => {
      const currentStore = await getCurrentMerchantStore(accessToken);
      if (!currentStore) throw new Error("Store access required.");
      const settings = await getStoreProductLabelSettings(
        accessToken,
        currentStore.id,
      );
      if (!active) return;
      setStore({ id: currentStore.id, name: currentStore.name });
      setSaved(settings);
      setDraft(settings);
    })().catch((caught: Error) => {
      if (active) setError(caught.message);
    });
    return () => {
      active = false;
    };
  }, [actor, retry]);

  const previewProduct = useMemo(
    () => sampleProduct(draft?.barcodePrefix),
    [draft?.barcodePrefix],
  );

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || !store || !session.accessToken || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await updateStoreProductLabelSettings(
        session.accessToken,
        store.id,
        {
          labelSize: draft.labelSize,
          showDivider: draft.showDivider,
          customText: draft.customText,
          blocks: draft.blocks,
        },
      );
      setSaved(result);
      setDraft(result);
      setMessage("Label settings saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save label settings.",
      );
    } finally {
      setBusy(false);
    }
  }

  function updateBlock(
    id: ProductLabelBlockId,
    change: Partial<StoreProductLabelBlock>,
  ) {
    if (!draft) return;
    setDraft({
      ...draft,
      blocks: draft.blocks.map((block) =>
        block.id === id ? { ...block, ...change } : block,
      ),
    });
    setMessage("");
  }

  function moveBlock(index: number, direction: -1 | 1) {
    if (!draft) return;
    const target = index + direction;
    if (target < 0 || target >= draft.blocks.length) return;
    const blocks = [...draft.blocks];
    [blocks[index], blocks[target]] = [blocks[target]!, blocks[index]!];
    setDraft({ ...draft, blocks });
    setMessage("");
  }

  return (
    <AdminUiScope>
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Store Settings"
          title="Labels & Printing"
          description="Choose what appears on Store product labels and preview the printed result."
        />
        {error ? (
          <p role="alert">
            {error}{" "}
            {!draft ? (
              <Button
                variant="outline"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry
              </Button>
            ) : null}
          </p>
        ) : null}
        {!draft && !error ? <p role="status">Loading label settings…</p> : null}
        {draft && store ? (
          <form onSubmit={save}>
            <PageSection>
              <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
                <div className="space-y-5">
                  <Card>
                    <CardHeader>
                      <CardTitle>Paper & appearance</CardTitle>
                      <CardDescription>
                        Settings apply to product labels opened from the
                        catalog.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="label-size">Label size</Label>
                        <SelectMenu
                          id="label-size"
                          ariaLabel="Label size"
                          value={draft.labelSize}
                          disabled={busy}
                          options={[
                            { value: "50X60", label: "50 × 60 mm" },
                            { value: "40X30", label: "40 × 30 mm" },
                          ]}
                          onChange={(value) =>
                            setDraft({
                              ...draft,
                              labelSize:
                                value as StoreProductLabelSettings["labelSize"],
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Protected Store code</Label>
                        <p className="rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm tabular-nums">
                          {draft.barcodePrefix ?? "Allocated automatically"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          SelfX protects this code so printed labels remain
                          valid.
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:col-span-2">
                        <div>
                          <Label htmlFor="label-divider">
                            Divider above barcode
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Adds a visual separator before the barcode.
                          </p>
                        </div>
                        <Switch
                          id="label-divider"
                          checked={draft.showDivider}
                          disabled={busy}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, showDivider: checked })
                          }
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Label layout</CardTitle>
                      <CardDescription>
                        Show, hide, style, and reorder the supported label
                        fields.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {draft.blocks.map((block, index) => (
                        <div
                          key={block.id}
                          className="rounded-lg border bg-background p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-medium">
                                {blockNames[block.id]}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Position {index + 1} of {draft.blocks.length}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={
                                  "Move " + blockNames[block.id] + " up"
                                }
                                disabled={busy || index === 0}
                                onClick={() => moveBlock(index, -1)}
                              >
                                <ArrowUpIcon aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={
                                  "Move " + blockNames[block.id] + " down"
                                }
                                disabled={
                                  busy || index === draft.blocks.length - 1
                                }
                                onClick={() => moveBlock(index, 1)}
                              >
                                <ArrowDownIcon aria-hidden="true" />
                              </Button>
                              <Switch
                                aria-label={"Show " + blockNames[block.id]}
                                checked={block.visible}
                                disabled={busy}
                                onCheckedChange={(checked) =>
                                  updateBlock(block.id, { visible: checked })
                                }
                              />
                            </div>
                          </div>
                          {block.visible &&
                          block.id !== "BARCODE" &&
                          block.id !== "BARCODE_NUMBER" ? (
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                              <SelectMenu
                                ariaLabel={blockNames[block.id] + " alignment"}
                                value={block.align}
                                disabled={busy}
                                options={[
                                  { value: "LEFT", label: "Left" },
                                  { value: "CENTER", label: "Center" },
                                  { value: "RIGHT", label: "Right" },
                                ]}
                                onChange={(value) =>
                                  updateBlock(block.id, {
                                    align:
                                      value as StoreProductLabelBlock["align"],
                                  })
                                }
                              />
                              <SelectMenu
                                ariaLabel={blockNames[block.id] + " emphasis"}
                                value={block.emphasis}
                                disabled={busy}
                                options={[
                                  { value: "NORMAL", label: "Normal" },
                                  { value: "BOLD", label: "Bold" },
                                  { value: "LARGE", label: "Large" },
                                ]}
                                onChange={(value) =>
                                  updateBlock(block.id, {
                                    emphasis:
                                      value as StoreProductLabelBlock["emphasis"],
                                  })
                                }
                              />
                            </div>
                          ) : null}
                          {block.id === "CUSTOM_TEXT" && block.visible ? (
                            <div className="mt-4 space-y-2">
                              <Label htmlFor="label-custom-text">
                                Custom text
                              </Label>
                              <Textarea
                                id="label-custom-text"
                                maxLength={160}
                                value={draft.customText ?? ""}
                                onChange={(event) =>
                                  setDraft({
                                    ...draft,
                                    customText: event.target.value || null,
                                  })
                                }
                              />
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>

                <Card className="xl:sticky xl:top-6">
                  <CardHeader>
                    <CardTitle>Live preview</CardTitle>
                    <CardDescription>
                      Sample product using the current Store layout.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex min-h-80 items-start justify-center rounded-lg bg-muted/50 p-5">
                      <ProductBarcodeLabel
                        storeName={store.name}
                        product={previewProduct}
                        settings={draft}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-4 w-full"
                      onClick={() => {
                        if (
                          !printProductBarcodeLabel({
                            storeName: store.name,
                            product: previewProduct,
                            settings: draft,
                          })
                        ) {
                          setError(
                            "Your browser blocked the print window. Allow pop-ups and try again.",
                          );
                        }
                      }}
                    >
                      <PrinterIcon aria-hidden="true" />
                      Print test label
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  disabled={
                    busy || JSON.stringify(draft) === JSON.stringify(saved)
                  }
                >
                  <SaveIcon aria-hidden="true" />
                  {busy ? "Saving…" : "Save changes"}
                </Button>
                {message ? <p role="status">{message}</p> : null}
              </div>
            </PageSection>
          </form>
        ) : null}
      </PageContainer>
    </AdminUiScope>
  );
}

function sampleProduct(barcodePrefix: string | null | undefined): StoreProduct {
  const body = "2" + (barcodePrefix ?? "100123") + "00001";
  const total = [...body].reduce(
    (sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  const barcode = body + ((10 - (total % 10)) % 10);
  return {
    catalogSource: "SELFX",
    barcode,
    id: "label-preview",
    name: "Sample Garment",
    slug: "sample-garment",
    description: null,
    audience: "all",
    categoryId: "label-preview",
    categoryName: "Garments",
    categorySlug: "garments",
    active: true,
    vtoEnabled: true,
    priceAmountCents: 189900,
    priceCurrency: "INR",
    productUrl: null,
    productVertical: "GARMENT",
    jewelleryType: null,
    garmentIntent: "TOP",
    garmentCategory: "TOPS",
    garmentPhotoType: "AUTO",
    image: {
      url: null,
      storageKey: null,
      contentType: null,
      width: null,
      height: null,
    },
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  };
}
