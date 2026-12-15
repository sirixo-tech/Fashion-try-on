"use client";

import { useEffect } from "react";
import { Mail, MapPin, MessageCircle, Phone, Clock3 } from "lucide-react";
import {
  storefrontHome,
  defaultStorefrontContactPage,
  type StorefrontContactPage,
} from "@/lib/storefront-content";
import type { AdminStoreDetail } from "@/lib/stores";
import { sampleContact } from "@/lib/storefront-page-samples";
import styles from "./storefront-contact-page.module.css";

export function StorefrontContactPageView({
  page,
  store,
  brand,
}: {
  page: StorefrontContactPage;
  store: AdminStoreDetail | null;
  brand: string;
}) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = page.seoTitle.trim() || `${page.title} · ${brand}`;
    const description = page.seoDescription.trim() || page.introduction.trim();
    const entries = [
      ["name", "description", description],
      ["property", "og:title", document.title],
      ["property", "og:description", description],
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
    brand,
  ]);

  const address = [
    store?.address,
    store?.city,
    store?.stateRegion,
    store?.postalCode,
    store?.country,
  ]
    .filter(Boolean)
    .join(", ");
  const details = [
    store?.contactEmail
      ? {
          label: "Email",
          value: store.contactEmail,
          href: `mailto:${store.contactEmail}`,
          icon: Mail,
        }
      : {
          label: "Email · Sample",
          value: sampleContact.email,
          href: "",
          icon: Mail,
        },
    store?.contactPhone
      ? {
          label: "Phone",
          value: store.contactPhone,
          href: `tel:${store.contactPhone}`,
          icon: Phone,
        }
      : {
          label: "Phone · Sample",
          value: sampleContact.phone,
          href: "",
          icon: Phone,
        },
    address
      ? {
          label: "Visit",
          value: address,
          href:
            page.directionsUrl === sampleContact.directionsUrl
              ? ""
              : page.directionsUrl,
          icon: MapPin,
        }
      : {
          label: "Visit · Sample",
          value: sampleContact.address,
          href: "",
          icon: MapPin,
        },
    page.openingHours.trim()
      ? {
          label: "Opening hours",
          value: page.openingHours,
          href: "",
          icon: Clock3,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);
  const whatsapp = page.whatsappNumber.replace(/\D/g, "");
  const sampleWhatsapp = page.whatsappNumber === sampleContact.whatsappNumber;

  return (
    <article id="storefront-contact" className={styles.page}>
      <a className={styles.back} href={storefrontHome}>
        ← Store home
      </a>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{brand}</p>
        {(page.introduction === defaultStorefrontContactPage().introduction ||
          !store?.contactEmail ||
          !store?.contactPhone ||
          !address ||
          sampleWhatsapp) && (
          <span className={styles.sample}>
            Sample details · Replace before sharing
          </span>
        )}
        <h1>{page.title}</h1>
        {page.introduction.trim() && (
          <p className={styles.lead}>{page.introduction}</p>
        )}
      </header>
      {details.length > 0 && (
        <section className={styles.grid} aria-label="Store contact details">
          {details.map(({ label, value, href, icon: Icon }) => (
            <div className={styles.card} key={label}>
              <Icon size={22} aria-hidden="true" />
              <h2>{label}</h2>
              {href ? (
                <a
                  href={href}
                  target={label === "Visit" ? "_blank" : undefined}
                  rel={label === "Visit" ? "noopener noreferrer" : undefined}
                >
                  {value}
                  <span aria-hidden="true"> ↗</span>
                </a>
              ) : (
                <p>{value}</p>
              )}
            </div>
          ))}
        </section>
      )}
      {whatsapp &&
        (sampleWhatsapp ? (
          <button className={styles.whatsapp} type="button" disabled>
            <MessageCircle size={18} aria-hidden="true" /> WhatsApp support ·
            Sample number
          </button>
        ) : (
          <a
            className={styles.whatsapp}
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={18} aria-hidden="true" /> Chat on WhatsApp{" "}
            <span aria-hidden="true">↗</span>
          </a>
        ))}
    </article>
  );
}
