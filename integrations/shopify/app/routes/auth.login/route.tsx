import type { LoaderFunctionArgs } from "react-router";

import { login } from "../../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (new URL(request.url).searchParams.get("shop")) {
    await login(request);
  }
  return null;
};

export const action = loader;
export { default, meta } from "../_index/route";
