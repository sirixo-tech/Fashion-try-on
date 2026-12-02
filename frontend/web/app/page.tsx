import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function HomePage() {
  redirect(
    process.env.SELFX_LANDING_PAGE_ENABLED === "true"
      ? "/landing/index.html"
      : "/login",
  );
}
