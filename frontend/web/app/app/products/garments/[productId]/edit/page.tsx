import { redirect } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  redirect(`/app/online-store/products/garments/${encodeURIComponent(productId)}/edit`);
}
