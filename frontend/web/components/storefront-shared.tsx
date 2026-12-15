"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { ChevronDown, Menu } from "lucide-react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import type { HomepageFeaturedProduct } from "@/lib/storefront-homepage";
import {
  categoryHref,
  collectionHref,
  menuItemHref,
  productHref,
  storefrontHome,
  type StorefrontCollection,
  type StorefrontContent,
  type StorefrontMenu,
  type StorefrontAboutPage,
  type StorefrontContactPage,
  aboutPageHref,
  contactPageHref,
} from "@/lib/storefront-content";
import type { AdminStoreDetail } from "@/lib/stores";
import styles from "./storefront-shared.module.css";

export type StorefrontBrowse = {
  title: string;
  description: string;
  imageUrl?: string;
  products: HomepageFeaturedProduct[];
  collectionsOnly?: boolean;
  categorySlug?: string;
  allProducts?: boolean;
};
export type StorefrontSharedProps = {
  content?: StorefrontContent;
  browse?: StorefrontBrowse;
  product?: HomepageFeaturedProduct;
  about?: StorefrontAboutPage;
  contact?: StorefrontContactPage;
  contactStore?: AdminStoreDetail | null;
};

function formatProductPrice(amount: number | null, currency: string | null) {
  if (amount === null || !currency) return "Price unavailable";
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
}

export function StorefrontProductPage({
  product,
  content,
}: {
  product: HomepageFeaturedProduct;
  content: StorefrontContent;
}) {
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const images = [
    ...(product.imageUrl ? [{ url: product.imageUrl, label: product.name }] : []),
    ...(product.colorImages ?? []).flatMap((image) => image.url ? [{ url: image.url, label: `${product.name} in ${image.color}` }] : []),
  ];
  const [activeImage, setActiveImage] = useState(0);
  const variants = product.variants ?? [];
  const colors = product.colors ?? [];
  const sizes = product.sizes ?? [];
  const matchingVariants = variants.filter((variant) =>
    (!selectedColor || variant.color === selectedColor) &&
    (!selectedSize || variant.size === selectedSize),
  );
  const selectedVariant = selectedColor || selectedSize
    ? matchingVariants.find((variant) => variant.stockQuantity > 0) ?? matchingVariants[0]
    : undefined;
  const displayPrice = selectedVariant?.priceOverrideAmountCents ?? product.priceAmountCents;
  const colorImage = (product.colorImages ?? []).find((image) => image.color === selectedColor && image.url);
  const associatedCollection = content.collections.find((collection) => collection.visible && collection.productIds.includes(product.id));
  const returnHref = associatedCollection
    ? collectionHref(associatedCollection)
    : product.categorySlug ? categoryHref(product.categorySlug) : `${storefrontHome}?products=all`;
  const relatedProducts = content.products.filter((item) => item.id !== product.id && item.categorySlug === product.categorySlug).slice(0, 4);
  const availability = product.inStock === null || product.inStock === undefined
    ? "Availability details are not set for this product."
    : selectedColor || selectedSize
      ? matchingVariants.some((variant) => variant.stockQuantity > 0) ? "Available" : "Currently unavailable"
      : product.inStock ? "Available" : variants.length ? "Currently unavailable" : "Availability details are not set for this product.";

  return (
    <div className={styles.productDetail}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <a href={storefrontHome}>Home</a><span aria-hidden="true">/</span>
        <a href={returnHref}>{associatedCollection?.title ?? product.categoryName ?? "Collection"}</a>
        <span aria-hidden="true">/</span><span aria-current="page">{product.name}</span>
      </nav>
      <div className={styles.productDetailGrid}>
        <div className={styles.productGallery}>
          <div className={styles.productHeroImage}>
            {colorImage?.url || images[activeImage]?.url ? (
              <Image src={colorImage?.url ?? images[activeImage]!.url} alt={colorImage?.url ? `${product.name} in ${selectedColor}` : images[activeImage]!.label} fill priority unoptimized sizes="(max-width:800px) 100vw, 55vw" />
            ) : <span>Product image coming soon</span>}
          </div>
          {images.length > 1 && <div className={styles.productThumbnails} aria-label="Product images">
            {images.map((image, index) => <button key={`${image.url}-${index}`} type="button" aria-label={`Show image ${index + 1}`} aria-pressed={colorImage ? image.url === colorImage.url : activeImage === index} onClick={() => { setActiveImage(index); setSelectedColor(""); }}>
              <Image src={image.url} alt="" fill unoptimized sizes="80px" />
            </button>)}
          </div>}
        </div>
        <section className={styles.productSummary} aria-labelledby="storefront-product-title">
          {product.categoryName && <p className={styles.productEyebrow}>{product.categoryName}</p>}
          <h1 id="storefront-product-title">{product.name}</h1>
          <p className={styles.detailPrice}>{formatProductPrice(displayPrice, product.priceCurrency)}</p>
          {product.description ? <p className={styles.productDescription}>{product.description}</p> : <p className={styles.productDescription}>Product details will be available soon.</p>}
          {colors.length > 0 && <fieldset className={styles.optionGroup}>
            <legend>Color{selectedColor ? ` · ${selectedColor}` : ""}</legend>
            <div className={styles.optionChoices}>{colors.map((color) => <button key={color} type="button" aria-pressed={selectedColor === color} onClick={() => { setSelectedColor(color); setActiveImage(0); if (selectedSize && !variants.some((variant) => variant.color === color && variant.size === selectedSize)) setSelectedSize(""); }}>{color}</button>)}</div>
          </fieldset>}
          {sizes.length > 0 && <fieldset className={styles.optionGroup}>
            <legend>Size{selectedSize ? ` · ${selectedSize}` : ""}</legend>
            <div className={styles.optionChoices}>{sizes.map((size) => <button key={size} type="button" aria-pressed={selectedSize === size} onClick={() => { setSelectedSize(size); if (selectedColor && !variants.some((variant) => variant.color === selectedColor && variant.size === size)) setSelectedColor(""); }}>{size}</button>)}</div>
          </fieldset>}
          <p className={styles.availability} role="status">{availability}</p>
          {product.vtoEnabled && <p className={styles.tryOnNote}>This product is enabled for SelfX Virtual Try-On.</p>}
          {product.productUrl && /^https?:\/\//i.test(product.productUrl) && <a className={styles.productExternalLink} href={product.productUrl} target="_blank" rel="noopener noreferrer">Visit the Store product page ↗</a>}
          <a className={styles.returnLink} href={returnHref}>← Back to {associatedCollection?.title ?? product.categoryName ?? "all products"}</a>
        </section>
      </div>
      {relatedProducts.length > 0 && <section className={styles.relatedProducts} aria-labelledby="related-products-title">
        <h2 id="related-products-title">You may also like</h2>
        <div>{relatedProducts.map((item) => <a key={item.id} href={productHref(item.id)}>
          <span className={styles.relatedImage}>{item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill unoptimized sizes="(max-width:700px) 45vw, 20vw" /> : <span>Image coming soon</span>}</span>
          <strong>{item.name}</strong><span>{formatProductPrice(item.priceAmountCents, item.priceCurrency)}</span>
        </a>)}</div>
      </section>}
    </div>
  );
}

function MenuLinks({
  menu,
  content,
}: {
  menu?: StorefrontMenu;
  content: StorefrontContent;
}) {
  const params = useSearchParams();
  const current = params.toString();
  const link = (item: NonNullable<typeof menu>["items"][number]) => {
    const href = menuItemHref(item, content);
    if (!href) return null;
    return (
      <a
        href={href}
        aria-current={
          href === `${storefrontHome}${current ? `?${current}` : ""}`
            ? "page"
            : undefined
        }
        target={item.type === "external" ? "_blank" : undefined}
        rel={item.type === "external" ? "noopener noreferrer" : undefined}
      >
        {item.label}
        {item.type === "external" ? " ↗" : ""}
      </a>
    );
  };
  return (
    <ul className={styles.links}>
      {menu ? (
        menu.items
          .filter((item) => !item.parentId)
          .map((item) => {
            const children = menu.items.filter(
              (child) =>
                child.parentId === item.id && menuItemHref(child, content),
            );
            if (!menuItemHref(item, content)) return null;
            return (
              <li key={item.id}>
                {children.length ? (
                  <details className={styles.dropdown}>
                    <summary>
                      {item.label}
                      <ChevronDown aria-hidden="true" size={14} />
                    </summary>
                    <ul>
                      <li>{link(item)}</li>
                      {children.map((child) => (
                        <li key={child.id}>{link(child)}</li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  link(item)
                )}
              </li>
            );
          })
      ) : (
        <>
          <li>
            <a href={storefrontHome}>Home</a>
          </li>
          <li>
            <a href={`${storefrontHome}?collections=all`}>Collections</a>
          </li>
          {content.aboutPage?.visible && <li><a href={aboutPageHref(content.aboutPage)}>About us</a></li>}
          {content.contactPage?.visible && <li><a href={contactPageHref(content.contactPage)}>Contact us</a></li>}
        </>
      )}
    </ul>
  );
}

export function StorefrontMenu({
  content,
  footer = false,
}: {
  content: StorefrontContent;
  footer?: boolean;
}) {
  const menu = content.menus.find(
    (item) =>
      item.id === (footer ? content.footerMenuId : content.headerMenuId),
  );
  if (footer)
    return (
      <nav
        className={`${styles.menu} ${styles.footerMenu}`}
        aria-label="Footer navigation"
      >
        <h2>{menu?.title || "Explore"}</h2>
        <MenuLinks content={content} menu={menu} />
      </nav>
    );
  return (
    <div className={styles.menu}>
      <nav className={styles.desktop} aria-label="Primary Store navigation">
        <MenuLinks content={content} menu={menu} />
      </nav>
      <details className={styles.mobile}>
        <summary>
          Menu <Menu aria-hidden="true" size={16} />
        </summary>
        <nav aria-label="Mobile Store navigation">
          <MenuLinks content={content} menu={menu} />
        </nav>
      </details>
    </div>
  );
}

export function StorefrontFooter({
  content,
  brand,
  contactEmail,
  contactPhone,
}: {
  content: StorefrontContent;
  brand: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
}) {
  if (!content.footer.enabled) return null;
  const footer = content.footer;
  return (
    <div className={styles.footer}>
      <div className={styles.footerGrid}>
        <div>
          <h2 className={styles.brand}>{brand}</h2>
          {footer.about && <p className={styles.about}>{footer.about}</p>}
        </div>
        <StorefrontMenu content={content} footer />
        {((footer.showEmail && contactEmail) ||
          (footer.showPhone && contactPhone)) && (
          <div>
            <h2>Contact</h2>
            <ul>
              {footer.showEmail && contactEmail && (
                <li>
                  <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
                </li>
              )}
              {footer.showPhone && contactPhone && (
                <li>
                  <a href={`tel:${contactPhone}`}>{contactPhone}</a>
                </li>
              )}
            </ul>
          </div>
        )}
        {footer.socialLinks.length > 0 && (
          <nav aria-label="Social links">
            <h2>Follow us</h2>
            <ul>
              {footer.socialLinks.map((link, index) => (
                <li key={index}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <div className={styles.newsletter}>
        <div>
          <h2>Stories from the store</h2>
          <p>New collections, thoughtful edits and updates. Newsletter signup is coming soon.</p>
        </div>
        <div className={styles.newsletterForm}>
          <label htmlFor="storefront-newsletter-email">Email address</label>
          <input id="storefront-newsletter-email" type="email" placeholder="Your email address" disabled />
          <button type="button" disabled>Subscribe</button>
        </div>
      </div>
      <div className={styles.copyright}>
        {footer.copyright || `© ${new Date().getFullYear()} ${brand}`}
      </div>
    </div>
  );
}

export function StorefrontCollections({
  content,
  collections: providedCollections,
  sampleHref = "#storefront-products",
  title = "Collections",
}: {
  content?: StorefrontContent;
  collections?: StorefrontCollection[];
  sampleHref?: string;
  title?: string;
}) {
  const collections = providedCollections ?? content?.collections.filter(
    (collection) => collection.visible,
  ) ?? [];
  if (!collections.length) return null;
  return (
    <section
      className={styles.collections}
      aria-labelledby="store-collections-heading"
    >
      <div className={styles.heading}>
        <h2 id="store-collections-heading">{title}</h2>
        {collections[0]?.id.startsWith("sample-") && <span className={styles.sampleLabel}>Sample collections</span>}
        <a href={content?.collections.some((collection) => collection.visible) ? `${storefrontHome}?collections=all` : sampleHref}>View all collections →</a>
      </div>
      <div className={styles.collectionGrid}>
        {collections.map((collection) => (
          <a
            className={styles.collectionCard}
            key={collection.id}
            href={collection.id.startsWith("sample-") ? sampleHref : collectionHref(collection)}
          >
            {collection.imageUrl && (
              <div className={styles.collectionMedia}>
                <Image
                  src={collection.imageUrl}
                  alt={collection.title}
                  fill
                  unoptimized
                  sizes="(max-width:700px) 50vw, 25vw"
                />
              </div>
            )}
            <h3>{collection.title}</h3>
            <span>Explore collection →</span>
          </a>
        ))}
      </div>
    </section>
  );
}

export function StorefrontBrowsePage({
  browse,
  content,
}: {
  browse: StorefrontBrowse;
  content: StorefrontContent;
}) {
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState("featured");
  const [visibleCount, setVisibleCount] = useState(24);
  const categoryOptions = [...new Map(browse.products.flatMap((product) =>
    product.categorySlug && product.categoryName
      ? [[product.categorySlug, product.categoryName] as const]
      : [],
  ))];
  const shopCategories = [...new Map(content.products.flatMap((product) =>
    product.categorySlug && product.categoryName
      ? [[product.categorySlug, product.categoryName] as const]
      : [],
  ))];
  const colorOptions = [...new Set(browse.products.flatMap((product) => product.colors ?? []))];
  const sizeOptions = [...new Set(browse.products.flatMap((product) => product.sizes ?? []))];
  const hasStockData = browse.products.some((product) => product.inStock !== null && product.inStock !== undefined);
  const priceCurrencies = [...new Set(browse.products.flatMap((product) =>
    product.priceAmountCents !== null && product.priceCurrency
      ? [product.priceCurrency]
      : [],
  ))];
  const hasComparablePrice = priceCurrencies.length === 1;
  const minCents = minPrice.trim() ? Math.round(Number(minPrice) * 100) : null;
  const maxCents = maxPrice.trim() ? Math.round(Number(maxPrice) * 100) : null;
  const products = browse.products.filter((product) => {
    if (!product.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) return false;
    if (categories.length && !categories.includes(product.categorySlug ?? "")) return false;
    if (colors.length && !colors.some((color) => product.colors?.includes(color))) return false;
    if (sizes.length && !sizes.some((size) => product.sizes?.includes(size))) return false;
    if (inStockOnly && product.inStock !== true) return false;
    if (minCents !== null && (!Number.isFinite(minCents) || product.priceAmountCents === null || product.priceAmountCents < minCents)) return false;
    if (maxCents !== null && (!Number.isFinite(maxCents) || product.priceAmountCents === null || product.priceAmountCents > maxCents)) return false;
    return true;
  });
  if (sort === "newest") products.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  if (sort === "price-ascending") products.sort((a, b) => (a.priceCurrency ?? "").localeCompare(b.priceCurrency ?? "") || (a.priceAmountCents ?? Number.MAX_SAFE_INTEGER) - (b.priceAmountCents ?? Number.MAX_SAFE_INTEGER));
  if (sort === "price-descending") products.sort((a, b) => (a.priceCurrency ?? "").localeCompare(b.priceCurrency ?? "") || (b.priceAmountCents ?? -1) - (a.priceAmountCents ?? -1));
  const activeFilters = [
    ...(query ? [{ label: `Search: ${query}`, remove: () => setQuery("") }] : []),
    ...categories.map((slug) => ({ label: categoryOptions.find(([value]) => value === slug)?.[1] ?? slug, remove: () => setCategories((current) => current.filter((value) => value !== slug)) })),
    ...colors.map((color) => ({ label: color, remove: () => setColors((current) => current.filter((value) => value !== color)) })),
    ...sizes.map((size) => ({ label: size, remove: () => setSizes((current) => current.filter((value) => value !== size)) })),
    ...(minPrice ? [{ label: `From ${minPrice}`, remove: () => setMinPrice("") }] : []),
    ...(maxPrice ? [{ label: `Up to ${maxPrice}`, remove: () => setMaxPrice("") }] : []),
    ...(inStockOnly ? [{ label: "In stock", remove: () => setInStockOnly(false) }] : []),
  ];
  const clearFilters = () => {
    setCategories([]);
    setColors([]);
    setSizes([]);
    setMinPrice("");
    setMaxPrice("");
    setInStockOnly(false);
    setQuery("");
    setSort("featured");
    setVisibleCount(24);
  };
  const toggle = (current: string[], setCurrent: Dispatch<SetStateAction<string[]>>, value: string) => {
    setCurrent((values) => values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  };
  return (
    <div className={styles.browse} id="storefront-browse">
      <header className={styles.browseHeader}>
        <div>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <a href={storefrontHome}>Home</a><span aria-hidden="true">/</span><span aria-current="page">{browse.title}</span>
          </nav>
          <h1>{browse.title}</h1>
          {browse.description && <p>{browse.description}</p>}
          {shopCategories.length > 0 && <nav className={styles.categoryNav} aria-label="Shop by category">
            <a href={`${storefrontHome}?products=all`} aria-current={browse.allProducts ? "page" : undefined}>All products</a>
            {shopCategories.map(([slug, label]) => <a key={slug} href={categoryHref(slug)} aria-current={browse.categorySlug === slug ? "page" : undefined}>{label}</a>)}
          </nav>}
        </div>
        {browse.imageUrl && (
          <div className={styles.cover}>
            <Image
              src={browse.imageUrl}
              alt={browse.title}
              fill
              priority
              unoptimized
              sizes="(max-width:700px) 100vw, 40vw"
            />
          </div>
        )}
      </header>
      {browse.collectionsOnly ? (
        content.collections.some((collection) => collection.visible) ? (
          <StorefrontCollections content={content} />
        ) : (
          <p className={styles.empty} role="status">
            No collections are available yet.
          </p>
        )
      ) : (
        <>
          <div className={styles.toolbar}>
            <label className={styles.search} htmlFor="collection-search">
              <span>Search products</span>
              <input
                id="collection-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search the collection"
              />
            </label>
            <div className={styles.toolbarActions}>
              <span aria-live="polite">{products.length} {products.length === 1 ? "piece" : "pieces"}</span>
              <label htmlFor="collection-sort">Sort by</label>
              <select id="collection-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                {hasComparablePrice && <>
                  <option value="price-ascending">Price: low to high</option>
                  <option value="price-descending">Price: high to low</option>
                </>}
              </select>
            </div>
          </div>
          {(categoryOptions.length > 0 || colorOptions.length > 0 || sizeOptions.length > 0 || hasStockData || hasComparablePrice) && (
            <details className={styles.filterPanel}>
              <summary>Filter products</summary>
              <div className={styles.filterGroups}>
                {categoryOptions.length > 0 && <fieldset><legend>Category</legend>{categoryOptions.map(([slug, label]) => <label key={slug}><input type="checkbox" checked={categories.includes(slug)} onChange={() => toggle(categories, setCategories, slug)} />{label}</label>)}</fieldset>}
                {colorOptions.length > 0 && <fieldset><legend>Color</legend>{colorOptions.map((color) => <label key={color}><input type="checkbox" checked={colors.includes(color)} onChange={() => toggle(colors, setColors, color)} />{color}</label>)}</fieldset>}
                {sizeOptions.length > 0 && <fieldset><legend>Size</legend>{sizeOptions.map((size) => <label key={size}><input type="checkbox" checked={sizes.includes(size)} onChange={() => toggle(sizes, setSizes, size)} />{size}</label>)}</fieldset>}
                {hasComparablePrice && <fieldset><legend>Price ({priceCurrencies[0]})</legend><label htmlFor="collection-min-price">Minimum price</label><input id="collection-min-price" type="number" min="0" step="0.01" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} /><label htmlFor="collection-max-price">Maximum price</label><input id="collection-max-price" type="number" min="0" step="0.01" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} /></fieldset>}
                {hasStockData && <fieldset><legend>Availability</legend><label><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} />In stock</label></fieldset>}
              </div>
            </details>
          )}
          {activeFilters.length > 0 && <div className={styles.activeFilters} aria-label="Active filters">{activeFilters.map((filter, index) => <button type="button" key={`${filter.label}-${index}`} onClick={filter.remove}>{filter.label}<span aria-hidden="true"> ×</span></button>)}<button type="button" onClick={clearFilters}>Clear all</button></div>}
          {products.length ? (
            <div className={styles.productGrid}>
              {products.slice(0, visibleCount).map((product) => (
                <a key={product.id} href={productHref(product.id)} className={styles.productCard}>
                  <div className={styles.productMedia}>
                    {product.imageUrl ? (
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        fill
                        unoptimized
                        sizes="(max-width:700px) 50vw, 25vw"
                      />
                    ) : (
                      <span>Image coming soon</span>
                    )}
                  </div>
                  <div className={styles.productInfo}>
                    <h2>{product.name}</h2>
                    <p>
                      {product.priceAmountCents !== null &&
                      product.priceCurrency
                        ? new Intl.NumberFormat(undefined, {
                            style: "currency",
                            currency: product.priceCurrency,
                          }).format(product.priceAmountCents / 100)
                        : "Price unavailable"}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className={styles.empty} role="status">
              {browse.products.length
                ? "No products match your search or filters."
                : "No products are available here yet."}
            </p>
          )}
          {products.length > visibleCount && <button className={styles.loadMore} type="button" onClick={() => setVisibleCount((count) => count + 24)}>Load more</button>}
        </>
      )}
    </div>
  );
}
