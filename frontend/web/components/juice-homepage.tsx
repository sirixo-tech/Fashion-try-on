"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { Input } from "@selfx/ui";
import type { StorefrontHomepageDraft } from "@/lib/storefront-homepage";
import { StorefrontBrowsePage, StorefrontFooter, StorefrontMenu, StorefrontProductPage, type StorefrontSharedProps } from "./storefront-shared";
import { storefrontHome, aboutPageHref, contactPageHref, collectionHref, productHref } from "@/lib/storefront-content";
import { StorefrontAboutPageView } from "./storefront-about-page";
import { StorefrontContactPageView } from "./storefront-contact-page";
import { HomepageSection, HomepageSections, homepageAnnouncement, homepageCollections, homepageProducts, isSampleCollection, sampleHomepageBestSellers } from "./storefront-homepage-sections";
import styles from "./juice-homepage.module.css";

const asset = "/storefront/juice";
const campaigns = [
  { label: "The portrait", caption: "The collection", alt: "Monochrome portrait beside a softly patterned textile" },
  { label: "Monsoon muse", caption: "Kanjivaram", alt: "Woman in a floral saree holding an embroidered umbrella in the rain" },
  { label: "Festive traditions", caption: "Brocade", alt: "Woman in a purple and gold saree holding a brass lamp at a carved temple doorway" },
  { label: "Heirloom luxury", caption: "Zari silk", alt: "Woman in a cream and red saree against a dark teal carved panel" },
  { label: "The monsoon edit", caption: "The story", alt: "Woman in a blue and gold saree against a carved wooden backdrop" },
  { label: "The monsoon edit", caption: "The story", alt: "Woman in a pink and gold saree with her pallu spread wide" },
  { label: "Timeless festivities", caption: "Silk", alt: "Woman in a maroon and gold saree before a carved stone arch" },
  { label: "Lunar luxe", caption: "Brocade", alt: "Woman in a cream and rust gold saree framed by a dark arch" },
  { label: "The craft", caption: "The details", alt: "Weavers working at handlooms with red, cream and multicoloured threads" },
  { label: "The bridal edit", caption: "Silk", alt: "Bride in a deep red and gold saree in a dark arched alcove" },
  { label: "The festive edit", caption: "Woven textiles", alt: "Woman in a checked woven saree beneath a pale blue sky" },
] as const;

type CampaignIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

const categoryOptions = [
  { name: "Sarees", match: /\bsarees?\b|\bsaris?\b/i },
  { name: "Dresses", match: /\bdress(?:es)?\b|\bgowns?\b/i },
  { name: "Kurtas & sets", match: /\bkurtas?\b|\bkurtis?\b|\banarkalis?\b|\bsets?\b/i },
  { name: "Shirts & jackets", match: /\bshirts?\b|\bjackets?\b|\bblazers?\b/i },
  { name: "Jewellery", match: /\bjewell?ery\b|\bnecklaces?\b|\bearrings?\b|\bbangles?\b/i },
];
const fabricOptions = ["Silk", "Cotton", "Linen", "Chanderi", "Organza", "Khadi", "Brocade", "Wool", "Denim"]
  .map((name) => ({ name, match: new RegExp(`\\b${name}\\b`, "i") }));
const colorOptions = ["Black", "White", "Cream", "Red", "Maroon", "Pink", "Orange", "Yellow", "Green", "Emerald", "Teal", "Blue", "Purple", "Gold", "Brown"]
  .map((name) => ({ name, match: new RegExp(`\\b${name}\\b`, "i") }));
const occasionOptions = [
  { name: "Wedding", match: /\bwedding\b|\bbridal\b/i, image: 9 as const },
  { name: "Festive", match: /\bfestive\b|\bfestival\b/i, image: 6 as const },
  { name: "Everyday", match: /\beveryday\b|\bcasual\b/i, image: 10 as const },
];

function CampaignImage({ index, src, className }: { index: CampaignIndex; src: string; className?: string }) {
  return <Image src={src} alt={campaigns[index].alt} width={1800} height={1800}
    unoptimized priority={index === 0} className={className}
    sizes={index === 0 || index === 1 || index === 8 ? "100vw" : "(max-width: 500px) 100vw, 50vw"} />;
}

export function JuiceHomepage({
  draft,
  content,
  browse,
  product,
  about,
  contact,
  contactStore,
  contactEmail,
  contactPhone,
}: StorefrontSharedProps & {
  draft: StorefrontHomepageDraft;
  contactEmail?: string | null;
  contactPhone?: string | null;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<{ name: string; match: RegExp } | null>(null);
  const [sort, setSort] = useState("default");
  const [heroSlide, setHeroSlide] = useState(0);
  const heroSlides = [0, 1, 2] as const;
  const settings = draft.heroSettings;
  const brand = draft.storeName;
  const logoUrl = draft.storeBrandingLogoUrl !== undefined
    ? draft.storeBrandingLogoUrl ?? "/brand/selfx-logo.png"
    : settings.logoUrl;
  const products = homepageProducts(draft);
  const collections = homepageCollections(content, draft.themeId);
  const announcement = homepageAnnouncement(draft);
  const matchingCategories = categoryOptions.filter((option) => products.some((product) => option.match.test(product.name)));
  const categories = [...matchingCategories, ...categoryOptions.filter((option) => !matchingCategories.includes(option))].slice(0, 5);
  const matchingFabrics = fabricOptions.filter((option) => products.some((product) => option.match.test(product.name)));
  const fabrics = [...matchingFabrics, ...fabricOptions.filter((option) => !matchingFabrics.includes(option))].slice(0, 4);
  const colors = colorOptions.filter((option) => products.some((product) => option.match.test(product.name)));
  const bestSellers = sampleHomepageBestSellers(draft.themeId);
  const filteredProducts = products.filter((product) =>
    (!filter || filter.match.test(product.name)) && product.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  ).sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "price-asc" || sort === "price-desc") {
      if (a.priceAmountCents === null) return b.priceAmountCents === null ? 0 : 1;
      if (b.priceAmountCents === null) return -1;
      const difference = a.priceAmountCents - b.priceAmountCents;
      return sort === "price-asc" ? difference : -difference;
    }
    return 0;
  });
  const showStory = true;
  const headlineWords = settings.headlineFirst.trim().split(/\s+/);
  // Keep the existing ten image slots and the separate editorial image contract.
  const imageUrl = (index: number) => (index === 4
    ? draft.bannerImageUrl
    : settings.carouselImageUrls[index > 4 ? index - 1 : index]) || `${asset}/campaign-${index}.webp`;
  const fonts = settings.juiceFontPair;
  const innerPage = Boolean(browse || product || about || contact);
  const sharedNavigation = Boolean(content);
  const themeStyle = {
    "--sf-background": settings.juiceBackgroundColor || "#230D29",
    "--sf-ink": settings.juiceAccentColor || "#F8F5E9",
    "--sf-accent": settings.juiceAccentColor || "#F8F5E9",
    "--sf-heading": "var(--font-serif)",
    "--sf-radius": "18px",
    "--ground": settings.juiceBackgroundColor || "#230D29",
    "--ink": settings.juiceAccentColor || "#F8F5E9",
    "--wordmark": settings.juiceSoftColor || "#D2C9CE",
    "--font-serif": fonts === "MANROPE_INTER" ? '"Inter", Arial, sans-serif'
      : fonts === "INTER_MANROPE" || fonts === "FIGTREE_MANROPE" ? '"Manrope", Arial, sans-serif'
        : '"Juice Instrument Serif", Georgia, serif',
    "--font-mono": fonts === "MANROPE_INTER" ? '"Manrope", Arial, sans-serif'
      : fonts === "INTER_MANROPE" ? '"Inter", Arial, sans-serif'
        : fonts === "FIGTREE_MANROPE" ? '"Figtree", Arial, sans-serif'
          : '"Juice Roboto Mono", monospace',
  } as CSSProperties;

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add(styles["is-visible"]!);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    root.querySelectorAll("[data-juice-reveal]").forEach((node) => observer.observe(node));
    root.classList.add(styles["js-motion"]!);
    const frame = window.requestAnimationFrame(() => root.classList.add(styles["is-loaded"]!));
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      root.classList.remove(styles["js-motion"]!);
    };
  }, [draft.storeId]);

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
    searchTriggerRef.current?.focus();
  }

  function chooseFilter(option: { name: string; match: RegExp }) {
    setQuery("");
    setFilter(products.some((product) => option.match.test(product.name)) ? option : null);
  }

  return (
    <div ref={rootRef} className={styles.theme} style={themeStyle}>
      <a className={styles["skip-link"]} href={about ? "#storefront-about" : contact ? "#storefront-contact" : product ? "#storefront-product-title" : browse ? "#storefront-browse" : "#storefront-products"}>{about || contact || product ? "Skip to page content" : "Skip to products"}</a>
      {announcement && <div className={styles["announcement"]}>{announcement}</div>}
      <header className={innerPage ? styles["browse-header"] : styles.hero} id="storefront-top">
        {!innerPage && <div className={styles["hero-media"]} aria-roledescription="carousel" aria-label="Featured collection images"><CampaignImage index={heroSlides[heroSlide]!} src={imageUrl(heroSlides[heroSlide]!)} /></div>}
        <nav className={styles.nav} aria-label="Primary">
          <a href={innerPage ? storefrontHome : "#storefront-top"} className={`${styles["nav-brand"]} ${styles["mono-label"]}`}>
            {logoUrl ? <Image className={styles.logo} src={logoUrl} alt={brand} width={180} height={48} unoptimized /> : brand}
          </a>
          {sharedNavigation && content ? <div className={styles["shared-nav"]}><StorefrontMenu content={content} />{!innerPage && <button ref={searchTriggerRef} type="button" aria-expanded={searchOpen} aria-controls="juice-product-search" className={`${styles["nav-link"]} ${styles["mono-label"]}`} onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}>Search</button>}</div> : <>
          <ul className={styles["nav-links"]}>
            <li><a href="#storefront-products" className={`${styles["nav-link"]} ${styles["mono-label"]}`}>Shop</a></li>
            {showStory && <li><a href="#storefront-edit" className={`${styles["nav-link"]} ${styles["mono-label"]}`}>The story</a></li>}
            {content?.aboutPage?.visible && <li><a href={aboutPageHref(content.aboutPage)} className={`${styles["nav-link"]} ${styles["mono-label"]}`}>About us</a></li>}
            {content?.contactPage?.visible && <li><a href={contactPageHref(content.contactPage)} className={`${styles["nav-link"]} ${styles["mono-label"]}`}>Contact us</a></li>}
            {content?.footer.enabled !== false && <li><a href="#storefront-contact" className={`${styles["nav-link"]} ${styles["mono-label"]}`}>Contact</a></li>}
            <li><button ref={searchTriggerRef} type="button" aria-expanded={searchOpen} aria-controls="juice-product-search"
              className={`${styles["nav-link"]} ${styles["mono-label"]}`} onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}>Search</button></li>
          </ul>
          </>}
        </nav>
        {!innerPage && <>
        <div className={styles["hero-emblem"]} aria-hidden="true">
          <svg viewBox="0 0 80 105" fill="none" xmlns="http://www.w3.org/2000/svg">
            <ellipse className={styles["emblem-oval"]} cx="40" cy="52.5" rx="37.5" ry="50" stroke="currentColor" />
            <ellipse className={styles["emblem-oval"]} cx="40" cy="52.5" rx="33.5" ry="46" stroke="currentColor" strokeWidth="0.75" />
            <g className={styles["emblem-figure"]} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="41" cy="30" r="4.5" /><circle cx="35.5" cy="28.5" r="2.2" />
              <path d="M44 38 C49 36 53 31 54 25 M54 25 C55 24 56.5 24.5 56 26 M39 35 C37 42 36 49 35 56 M44 38 C45 45 47 52 49 58 M35 56 C27 60 22 68 24 75 C26 81 36 82 47 80 C55 78 58 72 54 66 C51 61 44 60 36 62 M37 42 C41 48 45 55 51 63 M32 68 C39 69 47 68 53 65 M27 74 C35 76 45 75 53 72" />
            </g>
          </svg>
        </div>
        <div className={styles["hero-headline-wrap"]}>
          <h1 className={styles["hero-headline"]}>
            <span className={styles["line-mask"]}><span className={`${styles["line-inner"]} ${styles["line-1"]}`}><em>{headlineWords.slice(0, 2).join(" ")}</em>{headlineWords.length > 2 && ` ${headlineWords.slice(2).join(" ")}`}</span></span>
            <span className={styles["line-mask"]}><span className={`${styles["line-inner"]} ${styles["line-2"]}`}>{settings.headlineSecond}</span></span>
          </h1>
          <a className={styles["hero-cta"]} href="#storefront-products">{settings.ctaText || "Shop the collection"} <span aria-hidden="true">→</span></a>
        </div>
        <div className={styles["hero-controls"]} role="group" aria-label="Hero slides">
          <button className={styles["hero-prev"]} type="button" aria-label="Previous hero slide" onClick={() => setHeroSlide((index) => (index + heroSlides.length - 1) % heroSlides.length)}>←</button>
          <span className={styles["hero-count"]}>{String(heroSlide + 1).padStart(2, "0")} / {String(heroSlides.length).padStart(2, "0")}</span>
          <button className={styles["hero-next"]} type="button" aria-label="Next hero slide" onClick={() => setHeroSlide((index) => (index + 1) % heroSlides.length)}>→</button>
        </div>
        </>}
      </header>

      <main>
        {about && content ? <StorefrontAboutPageView page={about} content={content} brand={brand} contactEmail={contactEmail} contactPhone={contactPhone} theme="juice" /> : contact ? <StorefrontContactPageView page={contact} store={contactStore ?? null} brand={brand} /> : product && content ? <StorefrontProductPage product={product} content={content} /> : browse && content ? <StorefrontBrowsePage key={browse.title} browse={browse} content={content} /> : <>
        <HomepageSections>
        <HomepageSection id="new-arrivals">
        <section className={styles.products} id="storefront-products" aria-labelledby="juice-products-title">
          <div className={styles["products-heading"]}>
            <h2 id="juice-products-title">{draft.featuredProductIds.length ? "Featured pieces" : "New arrivals"}</h2>
            <span className={styles["mono-label"]} aria-live="polite">{products[0]?.id.startsWith("sample-") ? "Sample products · " : ""}{String(filteredProducts.length).padStart(2, "0")} pieces</span>
          </div>
          <div className={styles["product-controls"]}>
            <div className={styles["filter-options"]} role="group" aria-label="Filter products">
              <button type="button" aria-pressed={!filter} onClick={() => setFilter(null)}>All pieces</button>
              {[...matchingCategories, ...matchingFabrics, ...colors].map((option) => <button key={option.name} type="button" aria-pressed={filter?.name === option.name} onClick={() => chooseFilter(option)}>{option.name}</button>)}
            </div>
            <label className={styles["sort-control"]} htmlFor="juice-sort">Sort by
              <select id="juice-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="default">{draft.featuredProductIds.length ? "Featured" : "Newest"}</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>
          <div id="juice-product-search" role="search" hidden={!searchOpen} className={styles["product-search"]}>
            <label htmlFor="juice-query" className={styles["mono-label"]}>Search Store products</label>
            <div>
              <Input ref={searchRef} id="juice-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Escape") closeSearch(); }} placeholder="Search the collection" />
              <button type="button" onClick={() => setQuery("")}>Clear search</button>
            </div>
          </div>
          {filteredProducts.length ? <div className={styles["product-grid"]}>
            {filteredProducts.map((product) => {
              const href = content?.products.some((item) => item.id === product.id) ? productHref(product.id) : undefined;
              const card = <>
                <div className={styles["product-image"]}>
                  {product.imageUrl ? <Image src={product.imageUrl} alt={product.name} fill unoptimized sizes="(max-width: 500px) 50vw, (max-width: 800px) 50vw, 33vw" />
                    : <span className={styles["mono-label"]}>Image coming soon</span>}
                </div>
                <div className={styles["product-details"]}>
                  <h3>{product.name}</h3>
                  <p>{product.priceAmountCents !== null && product.priceCurrency
                    ? new Intl.NumberFormat(undefined, { style: "currency", currency: product.priceCurrency }).format(product.priceAmountCents / 100)
                    : "Price unavailable"}</p>
                </div>
              </>;
              return href ? <a className={styles["product-card"]} href={href} key={product.id}>{card}</a>
                : <article className={styles["product-card"]} key={product.id}>{card}</article>;
            })}
          </div> : <p className={styles.empty} role="status">{products.length ? query ? "No products match your search." : "No products match your selection." : "Products added to this Store will appear here."}</p>}
        </section>
        </HomepageSection>

        <HomepageSection id="category">
        {categories.length > 0 && <section className={styles["browse-section"]} id="storefront-categories" aria-labelledby="juice-categories-title">
          <div className={styles["browse-heading"]}><h2 id="juice-categories-title">Shop by category</h2><a href="#storefront-products" onClick={() => setFilter(null)}>All pieces →</a></div>
          <div className={styles["browse-grid"]}>
            {categories.map((option, index) => {
              const product = products.find((item) => option.match.test(item.name) && item.imageUrl);
              const campaignIndex = ([1, 2, 3, 6, 7] as const)[index]!;
              const image = settings.carouselImageUrls[campaignIndex > 4 ? campaignIndex - 1 : campaignIndex] || product?.imageUrl || imageUrl(campaignIndex);
              return <a key={option.name} href="#storefront-products" className={styles["browse-card"]} onClick={() => chooseFilter(option)}>
                <div className={styles["browse-image"]}><Image src={image} alt="" fill unoptimized sizes="(max-width: 600px) 45vw, 22vw" /></div>
                <span>{option.name} <span aria-hidden="true">→</span></span>
              </a>;
            })}
          </div>
        </section>}
        </HomepageSection>

        <HomepageSection id="fabric">
        {(fabrics.length > 0 || colors.length > 0) && <section className={styles["browse-section"]} id="storefront-materials" aria-labelledby="juice-materials-title">
          <div className={styles["browse-heading"]}><h2 id="juice-materials-title">Shop by fabric & color</h2></div>
          {fabrics.length > 0 && <div className={styles["browse-grid"]}>
            {fabrics.map((option) => {
              const product = products.find((item) => option.match.test(item.name) && item.imageUrl);
              const image = settings.carouselImageUrls[7] || product?.imageUrl || imageUrl(8);
              return <a key={option.name} href="#storefront-products" className={styles["browse-card"]} onClick={() => chooseFilter(option)}>
                <div className={styles["browse-image"]}><Image src={image} alt="" fill unoptimized sizes="(max-width: 600px) 45vw, 22vw" /></div>
                <span>{option.name} <span aria-hidden="true">→</span></span>
              </a>;
            })}
          </div>}
          {colors.length > 0 && <div className={styles["color-options"]} role="group" aria-label="Shop by color">
            {colors.map((option) => <a key={option.name} href="#storefront-products" onClick={() => chooseFilter(option)}>{option.name} <span aria-hidden="true">→</span></a>)}
          </div>}
        </section>}
        </HomepageSection>

        <HomepageSection id="featured-collections">
        {collections.length > 0 && <section className={styles["browse-section"]} aria-labelledby="juice-collections-title">
          <div className={styles["browse-heading"]}><h2 id="juice-collections-title">Shop by collection</h2>{isSampleCollection(collections[0]!) && <span className={styles["mono-label"]}>Sample collections</span>}<a href={content?.collections.some((collection) => collection.visible) ? `${storefrontHome}?collections=all` : "#storefront-products"}>All collections →</a></div>
          <div className={styles["browse-grid"]}>
            {collections.map((collection) => <a key={collection.id} className={styles["browse-card"]} href={isSampleCollection(collection) ? "#storefront-products" : collectionHref(collection)}>
              {collection.imageUrl && <div className={styles["browse-image"]}><Image src={collection.imageUrl} alt="" fill unoptimized sizes="(max-width: 600px) 45vw, 22vw" /></div>}
              <span>{collection.title} <span aria-hidden="true">→</span></span>
            </a>)}
          </div>
        </section>}
        </HomepageSection>

        <HomepageSection id="best-sellers">
        <section className={styles.products} aria-labelledby="juice-bestsellers-title">
          <div className={styles["products-heading"]}><h2 id="juice-bestsellers-title">Best sellers</h2><span className={styles["mono-label"]}>Sample selection</span></div>
          <div className={styles["product-grid"]}>{bestSellers.map((product) => <article className={styles["product-card"]} key={product.id}>
            <div className={styles["product-image"]}><Image src={product.imageUrl!} alt={product.name} fill unoptimized sizes="(max-width: 500px) 50vw, 25vw" /></div>
            <div className={styles["product-details"]}><h3>{product.name}</h3><p>{new Intl.NumberFormat(undefined, { style: "currency", currency: "INR" }).format(product.priceAmountCents / 100)}</p></div>
          </article>)}</div>
        </section>
        </HomepageSection>

        <HomepageSection id="occasion">
        <section className={styles["browse-section"]} aria-labelledby="juice-occasion-title">
          <div className={styles["browse-heading"]}><h2 id="juice-occasion-title">Shop by occasion</h2></div>
          <div className={styles["browse-grid"]}>{occasionOptions.map((option) => <a key={option.name} href="#storefront-products" className={styles["browse-card"]} onClick={() => chooseFilter(option)}>
            <div className={styles["browse-image"]}><Image src={imageUrl(option.image)} alt="" fill unoptimized sizes="(max-width: 600px) 45vw, 30vw" /></div>
            <span>{option.name}<span aria-hidden="true">→</span></span>
          </a>)}</div>
        </section>
        </HomepageSection>

        <HomepageSection id="trust">
        <section className={styles["browse-section"]} aria-labelledby="juice-trust-title">
          <div className={styles["browse-heading"]}><h2 id="juice-trust-title">The Store experience</h2></div>
          <div className={styles["trust-grid"]}>
            <div><h3>Considered selection</h3><p>Discover pieces chosen for the current collection.</p></div>
            <div><h3>Explore every detail</h3><p>Find the textures, colors and styles that speak to you.</p></div>
            <div><h3>Here to help</h3><p>Get in touch with the Store for product questions.</p></div>
          </div>
        </section>
        </HomepageSection>

        <HomepageSection id="story">
        {showStory && <section className={styles["editorial-section"]} id="storefront-edit" aria-labelledby="juice-story-title">
          <div className={styles["editorial-image"]}><CampaignImage index={4} src={imageUrl(4)} /></div>
          <div className={styles["editorial-copy"]}>
            <p className={styles["mono-label"]}>{draft.heroEyebrow || "Behind the edit"}</p>
            <h2 id="juice-story-title">{draft.bannerTitle || "The story behind the collection"}</h2>
            <p>{draft.bannerDescription || "Discover the craft, details and stories behind the pieces in this collection."}</p>
            {draft.heroTitle && <h3>{draft.heroTitle}</h3>}
            {draft.heroDescription && <p>{draft.heroDescription}</p>}
            <a href={content?.aboutPage?.visible ? aboutPageHref(content.aboutPage) : "#storefront-products"}>Our story →</a>
          </div>
        </section>}
        </HomepageSection>
        </HomepageSections>
        </>}
      </main>

      {(!content || content.footer.enabled) &&       <footer className={styles.footer} id="storefront-contact">
        {content ? <><StorefrontFooter content={content} brand={brand} contactEmail={contactEmail} contactPhone={contactPhone} />        <div className={styles["footer-wordmark-wrap"]} aria-hidden="true">
          <svg className={styles["footer-wordmark-svg"]} viewBox="0 0 1410 170" preserveAspectRatio="xMidYMid meet">
            <text x="0" y="142" textLength="1410" lengthAdjust="spacingAndGlyphs" fill="var(--wordmark)" fontFamily="var(--font-mono)" fontWeight="400" fontSize="148">{brand.toLocaleLowerCase()}</text>
          </svg>
        </div>
</> : <>

        <div className={styles["footer-columns"]}>
          <div>
            <h2 className={styles["footer-head"]}>{brand}</h2>
            <ul className={styles["footer-list"]}>
              <li><a href="#storefront-products" className={styles["footer-link"]}>The collection</a></li>
              {showStory && <li><a href="#storefront-edit" className={styles["footer-link"]}>The story</a></li>}
              <li><a href="#storefront-top" className={styles["footer-link"]}>Back to top ↑</a></li>
            </ul>
          </div>
          <div>
            <h2 className={styles["footer-head"]}>Contact</h2>
            <ul className={styles["footer-list"]}>
              {contactEmail && <li><a href={`mailto:${contactEmail}`} className={styles["footer-link"]}>{contactEmail}</a></li>}
              {contactPhone && <li><a href={`tel:${contactPhone}`} className={styles["footer-link"]}>{contactPhone}</a></li>}
              {!contactEmail && !contactPhone && <li className={styles["footer-item"]}>Contact details coming soon</li>}
            </ul>
          </div>
          <div>
            <h2 className={styles["footer-head"]}>The latest edit</h2>
            <p className={styles["footer-item"]}>{products.length} pieces to discover</p>
            <a href="#storefront-products" className={styles["footer-link"]}>Explore products ↗</a>
          </div>
          <div className={styles["footer-col-newsletter"]}>
            <p className={styles["newsletter-heading"]}><em>Find your next piece</em><br />in the collection.</p>
            <a href="#storefront-products" className={styles["collection-link"]}>Explore {brand}<span aria-hidden="true">→</span></a>
          </div>
        </div>
        <div className={styles["footer-wordmark-wrap"]} aria-hidden="true">
          <svg className={styles["footer-wordmark-svg"]} viewBox="0 0 1410 170" preserveAspectRatio="xMidYMid meet">
            <text x="0" y="142" textLength="1410" lengthAdjust="spacingAndGlyphs" fill="var(--wordmark)" fontFamily="var(--font-mono)" fontWeight="400" fontSize="148">{brand.toLocaleLowerCase()}</text>
          </svg>
        </div>
        <div className={styles["footer-copyright"]}><span>© {new Date().getFullYear()} {brand}</span><span>The online collection</span></div>
              </>}
      </footer>}
    </div>
  );
}
