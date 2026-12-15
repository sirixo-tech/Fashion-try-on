"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Layers3, Mail, Menu, Pause, Play, Search, Tag, X } from "lucide-react";
import type {
  HomepageFeaturedProduct,
  StorefrontHomepageDraft,
} from "@/lib/storefront-homepage";
import { StorefrontBrowsePage, StorefrontCollections, StorefrontFooter, StorefrontMenu, StorefrontProductPage, type StorefrontSharedProps } from "./storefront-shared";
import { storefrontHome, aboutPageHref, contactPageHref, productHref } from "@/lib/storefront-content";
import { StorefrontAboutPageView } from "./storefront-about-page";
import { StorefrontContactPageView } from "./storefront-contact-page";
import { HomepageSection, HomepageSections, homepageAnnouncement, homepageCollections, homepageProducts, sampleHomepageBestSellers } from "./storefront-homepage-sections";
import styles from "./vastra-homepage.module.css";

const asset = "/storefront/vastra";

type ProductFilter = {
  name: string;
  match: RegExp;
  image: string;
};

function money(product: HomepageFeaturedProduct) {
  if (product.priceAmountCents === null || !product.priceCurrency) return null;
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: product.priceCurrency,
  }).format(product.priceAmountCents / 100);
}

function ProductCard({ product, href }: { product: HomepageFeaturedProduct; href?: string }) {
  const card = <>
    <div className={styles.productMedia}>
      {product.imageUrl ? <Image src={product.imageUrl} alt={product.name} fill unoptimized sizes="(max-width: 600px) 45vw, (max-width: 1000px) 30vw, 19vw" /> : <span>Image coming soon</span>}
    </div>
    <div className={styles.productCopy}><h3>{product.name}</h3><p>{money(product) ?? "Price unavailable"}</p></div>
  </>;
  return href ? <a className={styles.product} href={href}>{card}</a> : <article className={styles.product}>{card}</article>;
}

export function VastraHomepage({
  draft,
  content,
  browse,
  product,
  about,
  contact,
  contactStore,
  contactEmail,
  contactPhone,
  variant = "heritage",
}: StorefrontSharedProps & {
  draft: StorefrontHomepageDraft;
  contactEmail?: string | null;
  contactPhone?: string | null;
  variant?: "heritage" | "teal" | "vastraa";
}) {
  const teal = variant === "teal";
  const vastraa = variant === "vastraa";
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProductFilter | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const brand = draft.storeName;
  const logoUrl = draft.storeBrandingLogoUrl !== undefined
    ? draft.storeBrandingLogoUrl ?? "/brand/selfx-logo.png"
    : draft.heroSettings.logoUrl;
  const announcement = homepageAnnouncement(draft);
  const products = homepageProducts(draft);
  const bestSellers = sampleHomepageBestSellers(draft.themeId);
  const collections = homepageCollections(content, draft.themeId);
  const images = draft.heroSettings.vastraImageUrls ?? [];
  const vastraaImages = draft.heroSettings.vastraaImageUrls ?? [];
  const heritageImages = vastraa
    ? [0, 1, 2].map((index) => vastraaImages[index] || ["/storefront/vastraa/00.jpg", "/storefront/vastraa/12.jpg", "/storefront/vastraa/25.jpg"][index]!)
    : [images[0] || `${asset}/hero-heritage.png`, images[1] || `${asset}/saree.png`, images[2] || `${asset}/menswear.png`];
  const slides = draft.heroSettings.tealSlides?.length ? draft.heroSettings.tealSlides : [
    { eyebrow: draft.heroSettings.badgeText, headline: `${draft.heroSettings.headlineFirst} ${draft.heroSettings.headlineSecond}`, description: draft.heroDescription, imageUrl: "", mobileImageUrl: "", primaryLabel: draft.heroSettings.ctaText, primaryTarget: "products", secondaryLabel: "Shop by category", secondaryTarget: "categories" },
    { eyebrow: "The new edit", headline: "Discover the latest pieces.", description: "A fresh look at the Store collection.", imageUrl: "", mobileImageUrl: "", primaryLabel: "Explore new arrivals", primaryTarget: "products", secondaryLabel: "", secondaryTarget: "story" },
  ];
  const carouselCount = teal ? slides.length : heritageImages.length;
  const slideIndex = activeSlide % slides.length;
  const slide = slides[slideIndex]!;
  const slideImage = slide.imageUrl || `/storefront/vastra-teal/${slideIndex % 2 === 0 ? "hero-teal" : "hero-atelier"}.png`;
  useEffect(() => {
    if ((!teal && !vastraa) || carouselCount < 2 || paused || about || contact || browse || product) return;
    const timer = window.setInterval(() => setActiveSlide((index) => (index + 1) % carouselCount), 6500);
    return () => window.clearInterval(timer);
  }, [teal, vastraa, carouselCount, paused, about, contact, browse, product]);
  useEffect(() => {
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);
  const editorialImage = vastraa
    ? draft.bannerImageUrl || "/storefront/vastraa/30.jpg"
    : teal
    ? draft.bannerImageUrl || "/storefront/vastra-teal/editorial-textile.png"
    : images[7] || `${asset}/editorial.png`;
  const categoryOptions: ProductFilter[] = vastraa ? [
    { name: "Women’s wear", match: /\b(saree|sari|kurta|kurti|dress|anarkali|ethnic)\b/i, image: "/storefront/vastraa/01.jpg" },
    { name: "Men’s wear", match: /\b(men|sherwani|jacket)\b/i, image: "/storefront/vastraa/02.jpg" },
    { name: "Kids’ wear", match: /\b(kids?|child|girl|boy)\b/i, image: "/storefront/vastraa/03.jpg" },
    { name: "Sarees", match: /\b(saree|sari)\b/i, image: "/storefront/vastraa/04.jpg" },
    { name: "Ethnic wear", match: /\b(anarkali|ethnic|festive)\b/i, image: "/storefront/vastraa/05.jpg" },
    { name: "Fabrics & textiles", match: /\b(silk|cotton|linen|fabric|textile|handloom)\b/i, image: "/storefront/vastraa/06.jpg" },
  ] : [
    { name: "Sarees", match: /\bsaree\b|\bsari\b/i, image: images[1] || `${asset}/saree.png` },
    { name: "Kurtas & sets", match: /\bkurta\b|\bkurti\b|\bset\b|\banarkali\b/i, image: images[4] || `${asset}/lookbook.png` },
    { name: "Ready to wear", match: /\bdress\b|\bshirt\b|\bjacket\b|\bblouse\b|\blehenga\b/i, image: images[2] || `${asset}/menswear.png` },
    { name: "Fabrics & textiles", match: /\bsilk\b|\bcotton\b|\blinen\b|\bchanderi\b|\borganza\b|\bhandloom\b/i, image: images[3] || `${asset}/fabric.png` },
  ];
  const categories = categoryOptions;
  const fabricOptions: ProductFilter[] = vastraa ? [
    { name: "Silk", match: /\bsilk\b/i, image: "/storefront/vastraa/18.jpg" },
    { name: "Cotton", match: /\bcotton\b/i, image: "/storefront/vastraa/19.jpg" },
    { name: "Linen", match: /\blinen\b/i, image: "/storefront/vastraa/20.jpg" },
    { name: "Georgette", match: /\bgeorgette\b/i, image: "/storefront/vastraa/21.jpg" },
    { name: "Organza", match: /\borganza\b/i, image: "/storefront/vastraa/22.jpg" },
    { name: "Chanderi", match: /\bchanderi\b/i, image: "/storefront/vastraa/23.jpg" },
    { name: "Handloom", match: /\bhandloom\b/i, image: "/storefront/vastraa/24.jpg" },
  ] : [
    { name: "Silk", match: /\bsilk\b/i, image: images[3] || `${asset}/fabric.png` },
    { name: "Cotton", match: /\bcotton\b/i, image: images[5] || `${asset}/weave.png` },
    { name: "Linen", match: /\blinen\b/i, image: images[3] || `${asset}/fabric.png` },
    { name: "Chanderi", match: /\bchanderi\b/i, image: images[5] || `${asset}/weave.png` },
    { name: "Organza", match: /\borganza\b/i, image: images[3] || `${asset}/fabric.png` },
    { name: "Handloom", match: /\bhandloom\b/i, image: images[5] || `${asset}/weave.png` },
  ];
  const matchingFabrics = fabricOptions.filter((fabric) => products.some((product) => fabric.match.test(product.name)));
  const fabrics = [...matchingFabrics, ...fabricOptions.filter((fabric) => !matchingFabrics.includes(fabric))].slice(0, vastraa ? 7 : 4);
  const occasions: ProductFilter[] = vastraa ? [
    { name: "Wedding", match: /\bwedding\b|\bbridal\b/i, image: "/storefront/vastraa/25.jpg" },
    { name: "Festive celebrations", match: /\bfestive\b|\bfestival\b/i, image: "/storefront/vastraa/26.jpg" },
    { name: "Everyday elegance", match: /\beveryday\b|\bcasual\b/i, image: "/storefront/vastraa/27.jpg" },
    { name: "Casual wear", match: /\bcasual\b|\beveryday\b/i, image: "/storefront/vastraa/28.jpg" },
    { name: "Traditional wear", match: /\btraditional\b|\bheritage\b/i, image: "/storefront/vastraa/29.jpg" },
  ] : [
    { name: "Wedding", match: /\bwedding\b|\bbridal\b/i, image: images[1] || `${asset}/saree.png` },
    { name: "Festive", match: /\bfestive\b|\bfestival\b/i, image: images[4] || `${asset}/lookbook.png` },
    { name: "Everyday", match: /\beveryday\b|\bcasual\b/i, image: images[2] || `${asset}/menswear.png` },
    { name: "Celebration", match: /\bcelebration\b|\bparty\b/i, image: images[6] || `${asset}/lookbook-menswear.png` },
  ];
  const visibleProducts = products.filter(
    (product) =>
      (!filter || filter.match.test(product.name)) &&
      product.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const innerPage = Boolean(browse || product || about || contact);
  const sharedNavigation = Boolean(content);
  const themeStyle = {
    "--sf-background": vastraa ? draft.heroSettings.vastraaBackgroundColor || "#FAF7F0" : teal ? draft.heroSettings.tealBackgroundColor || "#FAF7F0" : draft.heroSettings.vastraBackgroundColor || "#FAF8F3",
    "--sf-ink": "#382a22",
    "--sf-accent": "var(--wine)",
    "--sf-radius": teal ? "12px" : "8px",
    "--paper": vastraa ? draft.heroSettings.vastraaBackgroundColor || "#FAF7F0" : teal ? draft.heroSettings.tealBackgroundColor || "#FAF7F0" : draft.heroSettings.vastraBackgroundColor || "#FAF8F3",
    "--cream": vastraa ? draft.heroSettings.vastraaSoftColor || "#E8DFD2" : teal ? draft.heroSettings.tealSoftColor || "#E8DFD2" : draft.heroSettings.vastraSoftColor || "#E8DFD2",
    "--wine": vastraa ? draft.heroSettings.vastraaAccentColor || "#641C2C" : teal ? draft.heroSettings.tealAccentColor || "#0B4D4B" : draft.heroSettings.vastraAccentColor || "#641C2C",
    "--gold": "#B99A61",
    "--sf-heading": vastraa ? '"Vastraa Cormorant", Georgia, serif' : "var(--serif)",
    "--serif": vastraa ? '"Vastraa Cormorant", Georgia, serif' : undefined,
    fontFamily: vastraa ? '"Vastraa Arimo", Arial, sans-serif' : undefined,
  } as CSSProperties;
  const clearFilter = () => setFilter(null);
  const chooseFilter = (option: ProductFilter) => {
    setQuery("");
    setFilter(products.some((product) => option.match.test(product.name)) ? option : null);
  };
  const navigation = [
    { label: "Home", href: "#top" },
    { label: "New in", href: "#new-arrivals" },
    ...(categories.length ? [{ label: "Categories", href: "#categories" }] : []),
    ...(fabrics.length ? [{ label: "Textiles", href: "#fabrics" }] : []),
    ...(content?.aboutPage?.visible ? [{ label: "About us", href: aboutPageHref(content.aboutPage) }] : [{ label: "Our story", href: "#story" }]),
    ...(content?.contactPage?.visible ? [{ label: "Contact us", href: contactPageHref(content.contactPage) }] : []),
  ];
  const slideTarget = (target: string) => target === "categories" && categories.length === 0 || target === "fabrics" && fabrics.length === 0
    ? null
    : ({ products: "#new-arrivals", categories: "#categories", fabrics: "#fabrics", story: "#story" } as Record<string, string>)[target] ?? null;

  return (
    <div className={styles.theme} data-variant={variant} id="top" style={themeStyle}>
      <a className={styles.skip} href={about ? "#storefront-about" : contact ? "#storefront-contact" : product ? "#storefront-product-title" : browse ? "#storefront-browse" : "#new-arrivals"}>{about || contact || product ? "Skip to page content" : "Skip to products"}</a>
      {announcement && <div className={styles.announcement}>{announcement}</div>}
      <header className={styles.header}>
        <a className={styles.brand} href={innerPage ? storefrontHome : "#top"} aria-label={`${brand}, home`}>
          {logoUrl ? (
            <Image src={logoUrl} alt={brand} width={170} height={54} unoptimized className={styles.logo} />
          ) : (
            <span>{brand}</span>
          )}
        </a>
        {sharedNavigation && content ? <StorefrontMenu content={content} /> : <>
        <nav className={styles.desktopNav} aria-label="Main navigation">
          {navigation.map((item) => (
            <a key={item.href} href={item.href} onClick={item.href === "#new-arrivals" ? clearFilter : undefined}>{item.label}</a>
          ))}
        </nav>
        </>}
        {!innerPage && <div className={styles.headerActions}>
          <button
            className={styles.iconButton}
            type="button"
            aria-label={searchOpen ? "Close product search" : "Search products"}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((open) => !open);
              setQuery("");
              clearFilter();
            }}
          >
            {searchOpen ? <X aria-hidden="true" size={20} /> : <Search aria-hidden="true" size={20} />}
          </button>
          {!sharedNavigation && <details className={styles.mobileMenu}>
            <summary aria-label="Open navigation"><Menu aria-hidden="true" size={22} /></summary>
            <nav aria-label="Mobile navigation">
              {navigation.map((item) => (
                <a key={item.href} href={item.href} onClick={item.href === "#new-arrivals" ? clearFilter : undefined}>{item.label}</a>
              ))}
            </nav>
          </details>}
        </div>}
      </header>
      {searchOpen && (
        <div className={styles.searchPanel}>
          <label htmlFor="vastra-search">Search homepage products</label>
          <input
            id="vastra-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by product name"
            autoFocus
          />
          <a href="#new-arrivals">See results <ArrowRight aria-hidden="true" size={16} /></a>
        </div>
      )}

      <main>
        {about && content ? <StorefrontAboutPageView page={about} content={content} brand={brand} contactEmail={contactEmail} contactPhone={contactPhone} theme={variant === "teal" ? "vastra-teal" : variant === "vastraa" ? "vastraa" : "vastra"} /> : contact ? <StorefrontContactPageView page={contact} store={contactStore ?? null} brand={brand} /> : product && content ? <StorefrontProductPage product={product} content={content} /> : browse && content ? <StorefrontBrowsePage key={browse.title} browse={browse} content={content} /> : <>
        <section className={styles.hero} aria-labelledby="vastra-hero-title" aria-roledescription="carousel" data-mobile-image={Boolean(teal && slide.mobileImageUrl)} onFocusCapture={teal || vastraa ? () => setPaused(true) : undefined}>
          <Image src={teal ? slideImage : heritageImages[activeSlide % heritageImages.length]!} alt="" fill priority unoptimized={teal ? Boolean(slide.imageUrl) : vastraa ? Boolean(vastraaImages[activeSlide % heritageImages.length]) : Boolean(images[activeSlide % heritageImages.length])} sizes="100vw" className={styles.heroImage} />
          {teal && slide.mobileImageUrl && <Image src={slide.mobileImageUrl} alt="" fill unoptimized sizes="(max-width: 700px) 100vw, 1px" className={styles.heroMobileImage} />}
          <div className={styles.heroShade} />
          <div className={styles.heroContent} aria-live={teal || vastraa ? paused ? "polite" : "off" : undefined}>
            <p className={styles.eyebrow}>{teal ? slide.eyebrow : draft.heroSettings.badgeText || "The heritage collection"}<span aria-hidden="true" /></p>
            <h1 id="vastra-hero-title">{teal ? slide.headline : <><span>{draft.heroSettings.headlineFirst}</span><em>{draft.heroSettings.headlineSecond}</em></>}</h1>
            {(teal ? slide.description : draft.heroDescription) && <p className={styles.heroDescription}>{teal ? slide.description : draft.heroDescription}</p>}
            <div className={styles.heroActions}>
              {teal ? (
                <>
                  <a className={styles.heroCta} href={slideTarget(slide.primaryTarget) || "#new-arrivals"} onClick={clearFilter}>{slideTarget(slide.primaryTarget) ? slide.primaryLabel : "Explore the collection"}<ArrowRight aria-hidden="true" size={16} /></a>
                  {slide.secondaryLabel && slideTarget(slide.secondaryTarget) && <a className={styles.heroSecondary} href={slideTarget(slide.secondaryTarget)!} onClick={clearFilter}>{slide.secondaryLabel}</a>}
                </>
              ) : (
                <>
                  <a className={styles.heroCta} href="#new-arrivals" onClick={clearFilter}>{draft.heroSettings.ctaText || "Explore the collection"}<ArrowRight aria-hidden="true" size={16} /></a>
                  {categories.length > 0 && <a className={styles.heroSecondary} href="#categories">Shop by category</a>}
                </>
              )}
            </div>
          </div>
          {(teal && slides.length > 1 || vastraa && carouselCount > 1) && <>
            <div className={styles.slideArrows}>
              <button type="button" aria-label="Previous hero slide" onClick={() => { setPaused(true); setActiveSlide((index) => (index + carouselCount - 1) % carouselCount); }}><ArrowLeft aria-hidden="true" size={18} /></button>
              <button type="button" aria-label="Next hero slide" onClick={() => { setPaused(true); setActiveSlide((index) => (index + 1) % carouselCount); }}><ArrowRight aria-hidden="true" size={18} /></button>
            </div>
            <div className={styles.slideDots} role="group" aria-label="Hero slides">
              {Array.from({ length: carouselCount }, (_, index) => <button key={index} type="button" aria-label={`Show hero slide ${index + 1}`} aria-current={(activeSlide % carouselCount) === index ? "true" : undefined} onClick={() => { setPaused(true); setActiveSlide(index); }} />)}
              <button type="button" aria-label={paused ? "Play hero slides" : "Pause hero slides"} onClick={() => setPaused((value) => !value)}>{paused ? <Play aria-hidden="true" size={15} /> : <Pause aria-hidden="true" size={15} />}</button>
            </div>
          </>}
          {!teal && !vastraa && <div className={styles.slideArrows}>
            <button type="button" aria-label="Previous hero slide" onClick={() => setActiveSlide((index) => (index + heritageImages.length - 1) % heritageImages.length)}><ArrowLeft aria-hidden="true" size={18} /></button>
            <button type="button" aria-label="Next hero slide" onClick={() => setActiveSlide((index) => (index + 1) % heritageImages.length)}><ArrowRight aria-hidden="true" size={18} /></button>
          </div>}
        </section>

        <HomepageSections>
        <HomepageSection id="trust">
        <div className={styles.assuranceBand} aria-label="Store information">
          <div><Layers3 aria-hidden="true" size={19} /><span><strong>Curated selection</strong><small>Explore the latest pieces</small></span></div>
          <div><Tag aria-hidden="true" size={19} /><span><strong>Discover the details</strong><small>Styles and prices at a glance</small></span></div>
          <div><Mail aria-hidden="true" size={19} /><span><strong>Questions?</strong><small>Contact the Store directly</small></span></div>
        </div>
        </HomepageSection>

        <HomepageSection id="category">
        {categories.length > 0 && (
          <section className={styles.section} id="categories" aria-labelledby="vastra-categories-title">
            <div className={styles.sectionHeading}>
              <h2 id="vastra-categories-title">Shop by Category</h2>
              <span className={styles.headingRule} aria-hidden="true" />
              <a href="#new-arrivals" onClick={clearFilter}>View all products <ArrowRight aria-hidden="true" size={15} /></a>
            </div>
            <div className={styles.categoryGrid}>
              {categories.map((category) => (
                <a
                  className={styles.category}
                  href="#new-arrivals"
                  key={category.name}
                  onClick={() => chooseFilter(category)}
                >
                  <div className={styles.categoryMedia}>
                    <Image src={category.image} alt="" fill unoptimized={!category.image.startsWith(asset)} sizes="(max-width: 700px) 45vw, 22vw" />
                  </div>
                  <span>{category.name}<ArrowRight aria-hidden="true" size={14} /></span>
                </a>
              ))}
            </div>
          </section>
        )}
        </HomepageSection>

        <HomepageSection id="new-arrivals">
        <section className={styles.section} id="new-arrivals" aria-labelledby="vastra-arrivals-title">
          <div className={styles.sectionHeading}>
            <h2 id="vastra-arrivals-title">{draft.featuredProductIds.length ? "Selected Pieces" : "New Arrivals"}</h2>
            <span className={styles.headingRule} aria-hidden="true" />
            <span className={styles.productCount}>{products[0]?.id.startsWith("sample-") ? "Sample products · " : ""}{String(visibleProducts.length).padStart(2, "0")} pieces</span>
          </div>
          {teal && categories.length > 0 && (
            <div className={styles.productTabs} role="group" aria-label="Filter products">
              <button type="button" aria-pressed={!filter} onClick={() => { setQuery(""); clearFilter(); }}>All</button>
              {categories.filter((category) => products.some((product) => category.match.test(product.name))).map((category) => <button key={category.name} type="button" aria-pressed={filter?.name === category.name} onClick={() => chooseFilter(category)}>{category.name}</button>)}
            </div>
          )}
          {filter && !teal && <button className={styles.clearFilter} type="button" onClick={clearFilter}>Showing {filter.name} · Show all</button>}
          {visibleProducts.length ? (
            <div className={styles.productGrid}>
              {visibleProducts.map((product) => <ProductCard product={product} href={content?.products.some((item) => item.id === product.id) ? productHref(product.id) : undefined} key={product.id} />)}
            </div>
          ) : (
            <p className={styles.empty}>{query || filter ? "No products match this selection." : "Products added to this Store will appear here."}</p>
          )}
        </section>
        </HomepageSection>

        <HomepageSection id="best-sellers">
        <section className={styles.section} aria-labelledby="vastra-bestsellers-title">
          <div className={styles.sectionHeading}>
            <h2 id="vastra-bestsellers-title">Best Sellers</h2>
            <span className={styles.headingRule} aria-hidden="true" />
            <span className={styles.productCount}>Sample selection</span>
          </div>
          <div className={styles.productGrid}>{bestSellers.map((product) => <ProductCard product={product} key={product.id} />)}</div>
        </section>
        </HomepageSection>

        <HomepageSection id="story">
        <section className={styles.editorial} aria-labelledby="vastra-editorial-title">
          <div className={styles.editorialMedia}>
            <Image src={editorialImage} alt="" fill unoptimized={teal || vastraa ? Boolean(draft.bannerImageUrl) : Boolean(images[7])} sizes="(max-width: 800px) 100vw, 52vw" />
          </div>
          <div className={styles.editorialCopy}>
            <p className={styles.kicker}>The signature edit</p>
            <h2 id="vastra-editorial-title">{draft.bannerTitle || "Tradition, reimagined."}</h2>
            <p>{draft.bannerDescription || "Explore the details, textures and silhouettes that make a piece your own."}</p>
            <a href="#new-arrivals" onClick={clearFilter}>Explore the collection <ArrowRight aria-hidden="true" size={16} /></a>
          </div>
        </section>
        </HomepageSection>

        <HomepageSection id="fabric">
        {fabrics.length > 0 && (
          <section className={styles.section} id="fabrics" aria-labelledby="vastra-fabrics-title">
            <div className={styles.sectionHeading}>
              <h2 id="vastra-fabrics-title">Explore by Fabric</h2>
              <span className={styles.headingRule} aria-hidden="true" />
            </div>
            <div className={styles.fabricGrid}>
              {fabrics.map((fabric) => (
                <a className={styles.fabric} href="#new-arrivals" key={fabric.name} onClick={() => chooseFilter(fabric)}>
                  <span className={styles.fabricMedia}><Image src={fabric.image} alt="" fill unoptimized={!fabric.image.startsWith(asset)} sizes="(max-width: 600px) 45vw, 17vw" /></span>
                  <span>{fabric.name}</span>
                </a>
              ))}
            </div>
          </section>
        )}
        </HomepageSection>

        <HomepageSection id="occasion">
        {occasions.length > 0 && (
          <section className={styles.section} aria-labelledby="vastra-occasions-title">
            <div className={styles.sectionHeading}>
              <h2 id="vastra-occasions-title">Shop by Occasion</h2>
              <span className={styles.headingRule} aria-hidden="true" />
            </div>
            <div className={styles.occasionGrid}>
              {occasions.map((occasion) => (
                <a className={styles.occasion} href="#new-arrivals" key={occasion.name} onClick={() => chooseFilter(occasion)}>
                  <Image src={occasion.image} alt="" fill unoptimized={!occasion.image.startsWith(asset)} sizes="(max-width: 700px) 45vw, 24vw" />
                  <span>{occasion.name}<ArrowRight aria-hidden="true" size={16} /></span>
                </a>
              ))}
            </div>
          </section>
        )}
        </HomepageSection>

        {!vastraa && <HomepageSection id="story">
        <section className={styles.story} id="story" aria-labelledby="vastra-story-title">
          <div className={styles.storyMedia}>
            <Image src={images[5] || `${asset}/weave.png`} alt="" fill unoptimized={Boolean(images[5])} sizes="(max-width: 800px) 100vw, 52vw" />
          </div>
          <div className={styles.storyCopy}>
            <p className={styles.kicker}>A closer look</p>
            <h2 id="vastra-story-title">Details worth discovering.</h2>
            <p>Look closer at the fabric, the finish and the way each piece comes together. Explore the Store&apos;s current collection to find what speaks to you.</p>
            <a href="#new-arrivals" onClick={clearFilter}>Discover the pieces <ArrowRight aria-hidden="true" size={16} /></a>
          </div>
        </section>
        </HomepageSection>}

        <HomepageSection id="story">
        <section className={styles.section} aria-labelledby="vastra-lookbook-title">
          <div className={styles.sectionHeading}>
            <h2 id="vastra-lookbook-title">The Lookbook</h2>
            <span className={styles.headingRule} aria-hidden="true" />
          </div>
          <div className={styles.lookbookGrid}>
            <div><Image src={vastraa ? "/storefront/vastraa/02.jpg" : images[4] || `${asset}/lookbook.png`} alt="A contemporary Indian fashion look" fill unoptimized={vastraa || Boolean(images[4])} sizes="(max-width: 700px) 60vw, 48vw" /></div>
            <div><Image src={vastraa ? "/storefront/vastraa/17.jpg" : images[6] || `${asset}/lookbook-menswear.png`} alt="An Indian menswear look" fill unoptimized={vastraa || Boolean(images[6])} sizes="(max-width: 700px) 40vw, 28vw" /></div>
          </div>
        </section>
        </HomepageSection>
        <HomepageSection id="featured-collections">
        <StorefrontCollections content={content} collections={collections} sampleHref="#new-arrivals" title="Featured collections" />
        </HomepageSection>
        </HomepageSections>
        </>}
      </main>

      {(!content || content.footer.enabled) &&       <footer className={styles.footer}>
        {content ? <><StorefrontFooter content={content} brand={brand} contactEmail={contactEmail} contactPhone={contactPhone} /></> : <>

        <div className={styles.footerInner}>
          <div className={styles.footerBrand}><span>{brand}</span><p>Explore the current collection from this Store.</p></div>
          <nav aria-label="Footer navigation">
            <strong>Explore</strong>
            <a href="#new-arrivals" onClick={clearFilter}>New arrivals</a>
            {categories.length > 0 && <a href="#categories">Categories</a>}
            {fabrics.length > 0 && <a href="#fabrics">Textiles</a>}
          </nav>
          <nav aria-label="Store information">
            <strong>Information</strong>
            <a href="#story">Our story</a>
            <a href="#top">Back to top</a>
          </nav>
          {(contactEmail || contactPhone) && (
            <div className={styles.footerContact}>
              <strong>Contact</strong>
              {contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}
              {contactPhone && <a href={`tel:${contactPhone}`}>{contactPhone}</a>}
            </div>
          )}
        </div>
        <div className={styles.footerBottom}><span>© {new Date().getFullYear()} {brand}</span><span>Garments & textiles</span></div>
              </>}
      </footer>}
    </div>
  );
}
