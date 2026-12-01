import { selfxApi } from "@/lib/api";
import type { RegionalSettings } from "./regional-settings";

export type TenantOrganization = {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "PENDING_ACTIVATION" | "SUSPENDED" | "ARCHIVED" | string;
  timezone: string;
  regionalDateFormat?: RegionalSettings["dateFormat"];
  regionalTimeFormat?: RegionalSettings["timeFormat"];
  settings: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

type OrganizationListResponse = {
  data: TenantOrganization[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  };
};

export async function listActiveOrganizations(
  accessToken: string,
): Promise<TenantOrganization[]> {
  const response = await selfxApi<OrganizationListResponse>(
    "/api/v1/organizations",
    {
      accessToken,
    },
  );

  return response.data;
}
