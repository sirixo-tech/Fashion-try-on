"use client";

import { useEffect } from "react";
import Image from "next/image";
import {
  collectionHref,
  contactPageHref,
  defaultStorefrontAboutPage,
  storefrontHome,
  type StorefrontAboutPage,
  type StorefrontContent,
} from "@/lib/storefront-content";
import styles from "./storefront-about-page.module.css";

const themeImages = {
  juice: {
    hero: "/storefront/juice/campaign-8.webp",
    story: "/storefront/juice/campaign-9.webp",
    craftsmanship: "/storefront/juice/campaign-8.webp",
    founder: "/storefront/juice/campaign-8.webp",
  },
  vastra: {
    hero: "/storefront/vastra/weave.png",
    story: "/storefront/vastra/editorial.png",
    craftsmanship: "/storefront/vastra/fabric.png",
    founder: "/storefront/vastra/weave.png",
  },
  "vastra-teal": {
    hero: "/storefront/vastra-teal/editorial-textile.png",
    story: "/storefront/vastra-teal/hero-teal.png",
    craftsmanship: "/storefront/vastra-teal/editorial-textile.png",
    founder: "/storefront/vastra-teal/editorial-textile.png",
  },
  atelier: {
    hero: "/storefront/atelier/craft-detail.webp",
    story: "/storefront/atelier/textile-study.webp",
    craftsmanship: "/storefront/atelier/craft-detail.webp",
    founder: "/storefront/atelier/craft-detail.webp",
  },
  vastraa: {
    hero: "/storefront/vastraa/30.jpg",
    story: "/storefront/vastraa/24.jpg",
    craftsmanship: "/storefront/vastraa/30.jpg",
    founder: "/storefront/vastraa/00.jpg",
  },
} as const;

export function StorefrontAboutPageView({
  page,
  content,
  brand,
  contactEmail,
  contactPhone,
  theme,
}: {
  page: StorefrontAboutPage;
  content: StorefrontContent;
  brand: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  theme: keyof typeof themeImages;
}) {
  const images = themeImages[theme];
  const heroImage = page.imageUrl || images.hero;
  useEffect(() => {
    const previousTitle = document.title;
    document.title = page.seoTitle.trim() || `${page.title} · ${brand}`;
    const entries = [
      ["name", "description", page.seoDescription.trim() || page.introduction],
      ["property", "og:title", document.title],
      [
        "property",
        "og:description",
        page.seoDescription.trim() || page.introduction,
      ],
      ["property", "og:image", heroImage],
    ];
    const restore = entries.map(([attribute, key, value]) => {
      const existing = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`,
      );
      const element = existing || document.createElement("meta");
      const old = element.getAttribute("content");
      element.setAttribute(attribute!, key!);
      element.content = value || "";
      if (!existing) document.head.appendChild(element);
      return () => {
        if (!existing) element.remove();
        else if (old === null) element.removeAttribute("content");
        else element.content = old;
      };
    });
    return () => {
      document.title = previousTitle;
      restore.forEach((cleanup) => cleanup());
    };
  }, [
    page.seoTitle,
    page.seoDescription,
    page.title,
    page.introduction,
    heroImage,
    brand,
  ]);
  return (
    <article id="storefront-about" className={styles.page}>
      <a className={styles.back} href={storefrontHome}>
        ← Store home
      </a>
      <header className={styles.introduction}>
        <div>
          <p className={styles.eyebrow}>{brand}</p>
          {page.introduction === defaultStorefrontAboutPage().introduction && (
            <span className={styles.sample}>
              Sample page · Personalize this story
            </span>
          )}
          <h1>{page.title}</h1>
          {page.introduction.trim() && (
            <p className={styles.lead}>{page.introduction}</p>
          )}
        </div>
        <div className={styles.banner}>
          <Image
            src={heroImage}
            alt={page.title}
            fill
            unoptimized
            priority
            sizes="(max-width:700px) 100vw, 50vw"
          />
        </div>
      </header>
      {page.sections
        .filter((section) => section.visible)
        .map((section) => {
          const sectionImage =
            section.imageUrl ||
            (section.id === "story" ||
            section.id === "craftsmanship" ||
            section.id === "founder"
              ? images[section.id]
              : "");
          const cards = section.cards.filter(
            (card) => card.title.trim() || card.body.trim(),
          );
          const buttons = section.buttons.flatMap((button) => {
            const collection = content.collections.find(
              (item) => item.id === button.target && item.visible,
            );
            const href =
              button.type === "collections"
                ? `${storefrontHome}?collections=all`
                : button.type === "collection"
                  ? collection
                    ? collectionHref(collection)
                    : null
                  : content.contactPage?.visible
                    ? contactPageHref(content.contactPage)
                    : contactEmail
                      ? `mailto:${contactEmail}`
                      : contactPhone
                        ? `tel:${contactPhone}`
                        : null;
            return href && button.label.trim() ? [{ ...button, href }] : [];
          });
          const hasBody = section.body.trim();
          const hasContent =
            section.id === "values"
              ? cards.length > 0
              : section.id === "cta"
                ? hasBody || buttons.length > 0
                : hasBody ||
                  sectionImage ||
                  (section.id === "founder" && section.personName.trim());
          if (!hasContent) return null;
          return (
            <section
              key={section.id}
              className={`${styles.section} ${section.id === "cta" ? styles.cta : ""}`}
              aria-labelledby={`about-${section.id}`}
            >
              {section.id === "values" ? (
                <>
                  <h2 id={`about-${section.id}`}>
                    {section.heading || "Our values"}
                  </h2>
                  {hasBody && <p className={styles.body}>{section.body}</p>}
                  <div className={styles.values}>
                    {cards.map((card, index) => (
                      <div key={index} className={styles.value}>
                        {card.title.trim() && <h3>{card.title}</h3>}
                        {card.body.trim() && <p>{card.body}</p>}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div
                  className={`${styles.feature} ${!sectionImage ? styles.noImage : ""} ${section.id === "founder" ? styles.founder : ""}`}
                >
                  {sectionImage && (
                    <div className={styles.sectionImage}>
                      <Image
                        src={sectionImage}
                        alt={
                          section.imageUrl
                            ? section.personName ||
                              section.heading ||
                              "Store story"
                            : section.id === "founder"
                              ? "Textile craft detail"
                              : section.heading || "Store story"
                        }
                        fill
                        unoptimized
                        sizes="(max-width:700px) 100vw, 45vw"
                      />
                    </div>
                  )}
                  <div>
                    <h2 id={`about-${section.id}`}>
                      {section.heading ||
                        (
                          {
                            story: "Our story",
                            craftsmanship: "Our craftsmanship",
                            founder: "Our team",
                            cta: "Explore our Store",
                          } as const
                        )[section.id]}
                    </h2>
                    {section.id === "founder" && section.personName.trim() && (
                      <h3 className={styles.person}>{section.personName}</h3>
                    )}
                    {section.id === "founder" && section.personRole.trim() && (
                      <p className={styles.role}>{section.personRole}</p>
                    )}
                    {hasBody && <p className={styles.body}>{section.body}</p>}
                    {section.id === "cta" && buttons.length > 0 && (
                      <div className={styles.actions}>
                        {buttons.map((button, index) => (
                          <a key={index} href={button.href}>
                            {button.label}
                            <span aria-hidden="true"> →</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          );
        })}
    </article>
  );
}
