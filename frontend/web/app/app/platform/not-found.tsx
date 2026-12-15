import Image from "next/image";
import Link from "next/link";
import {
  ArrowRightIcon,
  HeartIcon,
  HouseIcon,
  ShirtIcon,
  ShoppingBagIcon,
} from "lucide-react";

import { SelfxBrandLogo } from "@/components/selfx-brand-logo";
import styles from "./not-found.module.css";

export default function PlatformNotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <section className={styles.copy} aria-labelledby="not-found-title">
          <SelfxBrandLogo priority className={styles.logo} />
          <div className={styles.errorCode} aria-label="Error 404">
            404
            <span aria-hidden="true" className={styles.sparkles}>
              ✦
            </span>
          </div>
          <h1 id="not-found-title">Oops! We couldn’t find that page.</h1>
          <p>
            The page you’re looking for may have moved, been removed, or the
            link might be incorrect.
          </p>
          <p className={styles.exploreCopy}>
            Meanwhile, keep exploring the <strong>SelfX Try-On</strong> experience.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primaryAction} href="/app/dashboard">
              <HouseIcon aria-hidden="true" />
              Go to Home
            </Link>
            <Link
              className={styles.secondaryAction}
              href="/app/try-on-lab/garments"
            >
              <ShirtIcon aria-hidden="true" />
              Explore Try-On
              <ArrowRightIcon aria-hidden="true" className={styles.actionArrow} />
            </Link>
          </div>
        </section>

        <section className={styles.artwork} aria-label="Saree and dress try-on">
          <div className={styles.artworkGlow} aria-hidden="true" />
          <div className={styles.productCard + " " + styles.leftCard}>
            <Image
              src="/not-found/anarkali-dress.webp"
              alt="Anarkali dress"
              fill
              sizes="(max-width: 768px) 30vw, 14rem"
            />
          </div>
          <div className={styles.productCard + " " + styles.rightCard}>
            <Image
              src="/not-found/emerald-wrap-dress.webp"
              alt="Emerald women’s wrap dress"
              fill
              sizes="(max-width: 768px) 30vw, 14rem"
            />
          </div>
          <div className={styles.heroCard}>
            <Image
              src="/not-found/teal-saree.webp"
              alt="Woman wearing a teal saree"
              fill
              priority
              sizes="(max-width: 768px) 54vw, 24rem"
            />
            <span className={styles.bagBadge} aria-hidden="true">
              <ShoppingBagIcon />
            </span>
            <span className={styles.tryOnBadge}>
              <ShirtIcon aria-hidden="true" />
              Saree Try-On
            </span>
            <span className={styles.favoriteBadge} aria-hidden="true">
              <HeartIcon />
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
