"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { Input } from "@selfx/ui";
import { Layers3, Mail, Search } from "lucide-react";
import type { HomepageFeaturedProduct, StorefrontHomepageDraft } from "@/lib/storefront-homepage";
import { StorefrontBrowsePage, StorefrontCollections, StorefrontFooter, StorefrontMenu, StorefrontProductPage, type StorefrontSharedProps } from "./storefront-shared";
import { storefrontHome, aboutPageHref, contactPageHref, productHref } from "@/lib/storefront-content";
import { StorefrontAboutPageView } from "./storefront-about-page";
import { StorefrontContactPageView } from "./storefront-contact-page";
import { HomepageSection, HomepageSections, homepageAnnouncement, homepageCollections, homepageProducts, sampleHomepageBestSellers } from "./storefront-homepage-sections";
import styles from "./atelier-homepage.module.css";

const campaigns = [
  { file: "hero-studio.webp", alt: "A woman in an ivory linen ensemble studying cloth in a sunlit fashion studio" },
  { file: "textile-study.webp", alt: "Ivory cotton, oatmeal linen and sage silk beside a tailored shirt" },
  { file: "studio-portrait.webp", alt: "A woman wearing an oatmeal linen jacket in a warm daylight atelier" },
  { file: "craft-detail.webp", alt: "A garment maker arranging the cuff of an ivory linen shirt" },
] as const;

const categories = [
  { name: "Sarees", match: /\b(saree|sari)\b/i },
  { name: "Shirts & kurtas", match: /\b(shirt|kurta|kurti)\b/i },
  { name: "Dresses & sets", match: /\b(dress|set|co-ord)\b/i },
  { name: "Jewellery", match: /\b(necklace|earring|ring|bracelet|jewellery|jewelry)\b/i },
];
const fabrics = [
  { name: "Linen", match: /\blinen\b/i, image: "/storefront/atelier/textile-study.webp" },
  { name: "Cotton", match: /\bcotton\b/i, image: "/storefront/atelier/craft-detail.webp" },
  { name: "Silk", match: /\bsilk\b/i, image: "/storefront/atelier/studio-portrait.webp" },
];
const occasions = [
  { name: "Everyday", match: /\beveryday\b|\bcasual\b/i, image: "/storefront/atelier/hero-studio.webp" },
  { name: "Celebration", match: /\bcelebration\b|\bfestive\b/i, image: "/storefront/atelier/studio-portrait.webp" },
];

function ProductCard({ product, href }: { product: HomepageFeaturedProduct; href?: string }) {
  const card = <>
    <div className={styles["product-media"]}>
      {product.imageUrl ? <Image src={product.imageUrl} alt={product.name} fill unoptimized sizes="(max-width: 700px) 50vw, 25vw" />
        : <span className={styles["image-fallback"]}>Image coming soon</span>}
    </div>
    <div className={styles["product-details"]}>
      <h3 className={styles["product-name"]}>{product.name}</h3>
      <p className={styles["product-price"]}>{product.priceAmountCents !== null && product.priceCurrency
        ? new Intl.NumberFormat(undefined, { style: "currency", currency: product.priceCurrency }).format(product.priceAmountCents / 100)
        : "Price unavailable"}</p>
    </div>
  </>;
  return href ? <a className={styles["product-card"]} href={href}>{card}</a> : <article className={styles["product-card"]}>{card}</article>;
}

export function AtelierHomepage({ draft, contactEmail, contactPhone, content, browse, product, about, contact, contactStore }: StorefrontSharedProps & {
  draft: StorefrontHomepageDraft;
  contactEmail?: string | null;
  contactPhone?: string | null;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [heroSlide, setHeroSlide] = useState(0);
  const heroSlides = [0, 1, 2] as const;
  const settings = draft.heroSettings;
  const brand = draft.storeName;
  const logoUrl = draft.storeBrandingLogoUrl !== undefined
    ? draft.storeBrandingLogoUrl ?? "/brand/selfx-logo.png"
    : settings.logoUrl;
  const products = homepageProducts(draft);
  const bestSellers = sampleHomepageBestSellers(draft.themeId);
  const collections = homepageCollections(content, draft.themeId);
  const announcement = homepageAnnouncement(draft);
  const availableCategories = categories;
  const activeCategory = availableCategories.find((group) => group.name === category);
  const visibleProducts = products.filter((product) => (!activeCategory || activeCategory.match.test(product.name)) && product.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const showEditorial = true;
  const fontPair = settings.atelierFontPair;
  const innerPage = Boolean(browse || product || about || contact);
  const sharedNavigation = Boolean(content);
  const themeStyle = {
    "--sf-background": settings.atelierBackgroundColor || "#FFFAF0",
    "--sf-ink": settings.atelierAccentColor || "#252525",
    "--sf-accent": settings.atelierAccentColor || "#252525",
    "--sf-heading": "var(--font-body)",
    "--sf-radius": "14px",
    "--bg-cream": settings.atelierBackgroundColor || "#FFFAF0",
    "--ink": settings.atelierAccentColor || "#252525",
    "--dark-band": settings.atelierAccentColor || "#252525",
    "--dark-shipping": settings.atelierAccentColor || "#252525",
    "--bg-placeholder": settings.atelierSoftColor || "#EFEADF",
    "--font-body": fontPair === "MANROPE_INTER" ? '"Manrope", Arial, sans-serif' : '"Atelier Lato", Arial, sans-serif',
    "--font-label": fontPair === "MANROPE_INTER" ? '"Inter", Arial, sans-serif' : '"Atelier Courier Prime", monospace',
  } as CSSProperties;

  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add(styles["js-motion"]!);
    const frame = window.requestAnimationFrame(() => root.classList.add(styles["is-loaded"]!));
    return () => { window.cancelAnimationFrame(frame); root.classList.remove(styles["js-motion"]!); };
  }, []);

  function campaign(index: 0 | 1 | 2 | 3, className?: string) {
    return <Image src={settings.atelierImageUrls?.[index] || `/storefront/atelier/${campaigns[index].file}`}
      alt={campaigns[index].alt} width={1800} height={1200} priority={index === 0} unoptimized
      className={className} sizes={index === 0 || index === 3 ? "100vw" : "(max-width: 700px) 100vw, 50vw"} />;
  }
  function resetFilters() { setCategory(null); setQuery(""); }
  function chooseCategory(group: { name: string; match: RegExp }) { setCategory(products.some((product) => group.match.test(product.name)) ? group.name : null); setQuery(""); }
  function closeSearch() { setSearchOpen(false); setQuery(""); searchTriggerRef.current?.focus(); }

  return <div ref={rootRef} className={styles.theme} style={themeStyle}>
    <a className={styles["skip-link"]} href={about ? "#storefront-about" : contact ? "#storefront-contact" : product ? "#storefront-product-title" : browse ? "#storefront-browse" : "#atelier-products"}>{about || contact || product ? "Skip to page content" : "Skip to products"}</a>
    {announcement && <div className={styles["shipping-bar"]}>{announcement}</div>}
    <header className={styles["site-nav"]} id="atelier-top">
      <a className={styles.wordmark} href={innerPage ? storefrontHome : "#atelier-top"} aria-label={`${brand} Home`}>
        {logoUrl ? <Image className={styles.logo} src={logoUrl} alt={brand} width={180} height={48} unoptimized /> : brand}
      </a>
      {sharedNavigation && content ? <div className={styles["shared-nav"]}><StorefrontMenu content={content} />{!innerPage && <button ref={searchTriggerRef} type="button" aria-expanded={searchOpen} aria-controls="atelier-search" onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}>Search</button>}</div> : <>
      <nav aria-label="Primary"><ul className={styles["nav-links"]}>
        <li><a href="#atelier-products" onClick={resetFilters}>The collection</a></li>
        {availableCategories.length > 0 && <li><a href="#atelier-categories">Categories</a></li>}
        {showEditorial && <li><a href="#atelier-editorial">The edit</a></li>}
        {content?.aboutPage?.visible && <li><a href={aboutPageHref(content.aboutPage)}>About us</a></li>}
        {content?.contactPage?.visible && <li><a href={contactPageHref(content.contactPage)}>Contact us</a></li>}
        {content?.footer.enabled !== false && <li><a href="#atelier-contact">Contact</a></li>}
        <li><button ref={searchTriggerRef} type="button" aria-expanded={searchOpen} aria-controls="atelier-search"
          onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}>Search</button></li>
      </ul></nav>
      </>}
    </header>

    <main>
      {about && content ? <StorefrontAboutPageView page={about} content={content} brand={brand} contactEmail={contactEmail} contactPhone={contactPhone} theme="atelier" /> : contact ? <StorefrontContactPageView page={contact} store={contactStore ?? null} brand={brand} /> : product && content ? <StorefrontProductPage product={product} content={content} /> : browse && content ? <StorefrontBrowsePage key={browse.title} browse={browse} content={content} /> : <>
      <section className={`${styles.section} ${styles.container}`} aria-label="Studio campaign">
        <div className={`${styles.banner} ${styles["banner-hero"]}`} aria-roledescription="carousel" aria-label="Featured collection images">
          {campaign(heroSlides[heroSlide]!, styles["banner-img"])}<div className={styles["banner-scrim"]} aria-hidden="true" />
          <div className={styles["hero-controls"]} role="group" aria-label="Hero slides">
            <button type="button" aria-label="Previous hero slide" onClick={() => setHeroSlide((index) => (index + heroSlides.length - 1) % heroSlides.length)}>←</button>
            <span>{heroSlide + 1} / {heroSlides.length}</span>
            <button type="button" aria-label="Next hero slide" onClick={() => setHeroSlide((index) => (index + 1) % heroSlides.length)}>→</button>
          </div>
          <div className={styles["banner-copy"]}>
            <h1 className={`${styles["t-display"]} ${styles["hero-heading-mask"]}`}><span className={styles["hero-heading-inner"]}>{settings.headlineFirst}<br />{settings.headlineSecond}</span></h1>
            {draft.heroDescription && <p className={`${styles["t-body"]} ${styles["hero-fade"]}`}>{draft.heroDescription}</p>}
            <a href="#atelier-products" className={`${styles["text-link"]} ${styles["hero-fade"]}`} onClick={resetFilters}>{settings.ctaText || "Explore the collection"}</a>
          </div>
        </div>
      </section>

      <HomepageSections>
      <HomepageSection id="new-arrivals">
      <section className={`${styles["product-section"]} ${styles.container}`} id="atelier-products" aria-labelledby="atelier-products-heading">
        <div className={styles["section-heading-row"]}>
          <h2 id="atelier-products-heading" className={styles["t-section"]}>{draft.featuredProductIds.length ? "Featured pieces" : "New & notable"}</h2>
          <span className={styles["collection-count"]} aria-live="polite">{products[0]?.id.startsWith("sample-") ? "Sample products · " : ""}{visibleProducts.length} pieces</span>
        </div>
        <div id="atelier-search" role="search" hidden={!searchOpen} className={styles["search-panel"]}>
          <label htmlFor="atelier-query">Search Store products</label>
          <div><Input id="atelier-query" ref={searchRef} type="search" value={query} placeholder="Find a piece in this collection"
            onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") closeSearch(); }} />
            <button type="button" onClick={resetFilters}>Clear search</button></div>
        </div>
        {availableCategories.length > 0 && <div className={styles["filter-row"]} role="group" aria-label="Filter products">
          <button type="button" aria-pressed={!category} onClick={resetFilters}>All pieces</button>
          {availableCategories.filter((group) => products.some((product) => group.match.test(product.name))).map((group) => <button type="button" key={group.name} aria-pressed={category === group.name} onClick={() => chooseCategory(group)}>{group.name}</button>)}
        </div>}
        {visibleProducts.length ? <div className={styles["grid-4"]}>{visibleProducts.map((product) => <ProductCard key={product.id} product={product} href={content?.products.some((item) => item.id === product.id) ? productHref(product.id) : undefined} />)}</div>
          : <p className={styles.empty} role="status">{products.length ? "No products match your search." : "Products added to this Store will appear here."}</p>}
      </section>
      </HomepageSection>

      <HomepageSection id="best-sellers">
      <section className={`${styles.section} ${styles.container}`} aria-labelledby="atelier-bestsellers-title">
        <div className={styles["section-heading-row"]}><h2 id="atelier-bestsellers-title" className={styles["t-section"]}>Best sellers</h2><span className={styles["collection-count"]}>Sample selection</span></div>
        <div className={styles["grid-4"]}>{bestSellers.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      </section>
      </HomepageSection>

      <HomepageSection id="fabric">
      <section className={`${styles.section} ${styles.container}`} aria-labelledby="atelier-fabric-title">
        <h2 id="atelier-fabric-title" className={`${styles["t-section"]} ${styles["section-heading"]}`}>Shop by fabric</h2>
        <div className={styles["sample-tiles"]}>{fabrics.map((fabric) => <a key={fabric.name} className={styles["sample-tile"]} href="#atelier-products" onClick={() => { setQuery(products.some((product) => fabric.match.test(product.name)) ? fabric.name : ""); setCategory(null); }}>
          <span className={styles["sample-tile-media"]}><Image src={fabric.image} alt="" fill unoptimized sizes="(max-width: 700px) 45vw, 30vw" /></span>
          <span>{fabric.name} <span aria-hidden="true">→</span></span>
        </a>)}</div>
      </section>
      </HomepageSection>

      <HomepageSection id="occasion">
      <section className={`${styles.section} ${styles.container}`} aria-labelledby="atelier-occasion-title">
        <h2 id="atelier-occasion-title" className={`${styles["t-section"]} ${styles["section-heading"]}`}>Shop by occasion</h2>
        <div className={styles["sample-tiles"]}>{occasions.map((occasion) => <a key={occasion.name} className={styles["sample-tile"]} href="#atelier-products" onClick={() => { setQuery(products.some((product) => occasion.match.test(product.name)) ? occasion.name : ""); setCategory(null); }}>
          <span className={styles["sample-tile-media"]}><Image src={occasion.image} alt="" fill unoptimized sizes="(max-width: 700px) 45vw, 30vw" /></span>
          <span>{occasion.name} <span aria-hidden="true">→</span></span>
        </a>)}</div>
      </section>
      </HomepageSection>

      <HomepageSection id="story">
      <section className={`${styles.section} ${styles.container}`} aria-label="The studio collection">
        <div className={styles["studio-panel"]}>
          <div className={styles["studio-left"]}>
            <h2 className={styles["t-studio"]}>{draft.heroTitle || "An everyday studio edit."}</h2>
            <div className={styles["studio-bottom"]}><p className={styles["t-studio-copy"]}>Discover the latest pieces selected by {brand}.</p>
              <a className={styles["text-link"]} href="#atelier-products" onClick={resetFilters}>Explore products</a></div>
          </div>
          <div className={styles["studio-right"]}>{campaign(1)}</div>
        </div>
      </section>
      </HomepageSection>

      <HomepageSection id="category">
      {availableCategories.length > 0 && <section className={`${styles.section} ${styles.container}`} id="atelier-categories" aria-labelledby="atelier-categories-heading">
        <h2 id="atelier-categories-heading" className={`${styles["t-section"]} ${styles["section-heading"]}`}>Shop by category</h2>
        <div className={styles["grid-2"]}>{availableCategories.map((group, index) => {
          const product = products.find((item) => group.match.test(item.name));
          const image = product?.imageUrl || `/storefront/atelier/${campaigns[index % campaigns.length]!.file}`;
          return <a key={group.name} href="#atelier-products" className={styles["category-card"]} onClick={() => chooseCategory(group)}>
            <div className={styles["category-card-media"]}><Image src={image} alt="" fill unoptimized sizes="50vw" /></div>
            <h3 className={`${styles["t-category"]} ${styles["category-card-title"]}`}>{group.name}</h3>
            <span className={styles["text-link"]}>View collection</span>
          </a>;
        })}</div>
      </section>}
      </HomepageSection>

      <HomepageSection id="story">
      {showEditorial && <section className={`${styles.section} ${styles.container}`} id="atelier-editorial" aria-label="Editorial banner">
        <div className={`${styles.banner} ${styles["banner-boards"]}`}>
          {campaign(3, styles["banner-img"])}<div className={styles["banner-scrim"]} aria-hidden="true" />
          <div className={styles["banner-copy"]}>
            <h2 className={styles["t-display"]}>{draft.bannerTitle || "A closer look at the collection."}</h2>
            <p className={styles["t-body"]}>{draft.bannerDescription || "Discover considered fabrics, expressive silhouettes and the details behind each piece."}</p>
            <a href="#atelier-products" className={styles["text-link"]} onClick={resetFilters}>Explore the edit</a>
          </div>
        </div>
      </section>}
      </HomepageSection>

      <HomepageSection id="story">
      <section className={`${styles.section} ${styles.container}`} aria-label="Studio perspective">
        <div className={styles["split-feature"]}>
          <div className={`${styles["split-media"]} ${styles["split-media-portrait"]}`}>{campaign(2)}</div>
          <div className={styles["split-content"]}>
            <p className={styles["eyebrow"]}>{draft.heroEyebrow || "The studio perspective"}</p>
            <h2 className={styles["t-section"]}>Find your own expression.</h2>
            <p className={styles["t-feature-copy"]}>Explore silhouettes, textures and details in the collection from {brand}. Find the pieces that feel like you.</p>
            <a href="#atelier-products" className={styles["text-link"]} onClick={resetFilters}>Discover the collection</a>
          </div>
        </div>
      </section>
      </HomepageSection>

      <HomepageSection id="trust">
      <section className={`${styles.section} ${styles.container}`} aria-label="Store information">
        <h2 className={styles["t-section"]}>Discover {brand}</h2>
        <div className={styles["why-grid"]}>
          <div><Layers3 className={styles["why-icon"]} aria-hidden="true" /><h3 className={styles["why-title"]}>The Store edit</h3><p className={`${styles["t-body"]} ${styles["why-copy"]}`}>Browse {products.length} pieces in this Store&apos;s current selection.</p></div>
          <div><Search className={styles["why-icon"]} aria-hidden="true" /><h3 className={styles["why-title"]}>Find your next piece</h3><p className={`${styles["t-body"]} ${styles["why-copy"]}`}>Explore the collection by product name or category.</p></div>
          <div><Mail className={styles["why-icon"]} aria-hidden="true" /><h3 className={styles["why-title"]}>Speak with the Store</h3><a className={styles["text-link"]} href="#atelier-contact">View contact details</a></div>
        </div>
      </section>
      </HomepageSection>
      <HomepageSection id="featured-collections">
        <StorefrontCollections content={content} collections={collections} sampleHref="#atelier-products" title="Featured collections" />
      </HomepageSection>
      </HomepageSections>
        </>}
    </main>

      {(!content || content.footer.enabled) &&     <footer className={styles["site-footer"]} id="atelier-contact">
        {content ? <><StorefrontFooter content={content} brand={brand} contactEmail={contactEmail} contactPhone={contactPhone} /></> : <>

      <div className={styles["footer-grid"]}>
        <div className={styles["footer-wide"]}><p className={styles["footer-brand"]}>{brand}</p><p className={styles["footer-stay"]}>The online collection.</p></div>
        <div><h2 className={styles["footer-col-label"]}>Explore</h2><ul className={styles["footer-links"]}><li><a href="#atelier-products" onClick={resetFilters}>The collection</a></li>{availableCategories.length > 0 && <li><a href="#atelier-categories">Categories</a></li>}{showEditorial && <li><a href="#atelier-editorial">The edit</a></li>}</ul></div>
        <div><h2 className={styles["footer-col-label"]}>Contact</h2><ul className={styles["footer-links"]}>
          {contactEmail && <li><a href={`mailto:${contactEmail}`}>{contactEmail}</a></li>}{contactPhone && <li><a href={`tel:${contactPhone}`}>{contactPhone}</a></li>}
          {!contactEmail && !contactPhone && <li>Contact details coming soon</li>}
        </ul></div>
        <div><h2 className={styles["footer-col-label"]}>Back to the studio</h2><ul className={styles["footer-links"]}><li><a href="#atelier-top">Back to top ↑</a></li></ul></div>
      </div>
      <div className={styles["footer-legal"]}><span>© {new Date().getFullYear()} {brand}</span><span>The Store collection</span></div>
            </>}
      </footer>}
  </div>;
}
