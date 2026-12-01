import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";

import styles from "./styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return null;
};

export const meta = () => [
  { title: "SelfX Virtual Try-On | Shopify" },
  {
    name: "description",
    content: "Open SelfX from Shopify to manage virtual try-on for your store.",
  },
];

export default function ShopifyEntryPage() {
  return (
    <main className={styles.index}>
      <div className={styles.content}>
        <header>
          <p className={styles.eyebrow}>SelfX for Shopify</p>
          <h1 className={styles.heading}>SelfX Virtual Try-On</h1>
          <p className={styles.text}>
            Offer AI-powered virtual try-on for clothing and jewellery using
            products from your Shopify catalog.
          </p>
        </header>
        <section className={styles.instructions} aria-labelledby="open-selfx">
          <h2 id="open-selfx">Open SelfX from Shopify</h2>
          <ol>
            <li>Sign in to Shopify Admin and select your store.</li>
            <li>Open Apps and select SelfX Virtual Try-On.</li>
            <li>
              If prompted, sign in to SelfX and approve the Store connection.
            </li>
          </ol>
          <p>
            Shopify identifies your shop automatically when you open the app.
          </p>
        </section>
        <div className={styles.actions}>
          <a className={styles.button} href="https://admin.shopify.com">
            Open Shopify Admin
          </a>
          <a href="https://selfxweb-production.up.railway.app/support">
            Contact SelfX support
          </a>
        </div>
        <p className={styles.text}>
          New to SelfX? Start installation through Shopify. Contact support if
          you need help finding the app.
        </p>
        <footer className={styles.footer}>
          <a href="https://selfxweb-production.up.railway.app/privacy">
            Privacy
          </a>
          <a href="https://selfxweb-production.up.railway.app/terms">Terms</a>
        </footer>
      </div>
    </main>
  );
}
