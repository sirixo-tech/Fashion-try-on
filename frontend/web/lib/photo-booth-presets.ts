import { selfxApi } from "./api";

export type PhotoBoothCategory = "FUNNY" | "BACKGROUND" | "FRAME";
export type PhotoBoothPresetStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type PhotoBoothFrameConfig = {
  innerWidth: number;
  innerColor: string;
  outerWidth: number;
  outerColor: string;
  bottomExtra: number;
};
export type PhotoBoothPreset = {
  id: string;
  category: PhotoBoothCategory;
  code: string;
  name: string;
  description: string | null;
  instructions: string | null;
  frameConfig: PhotoBoothFrameConfig | null;
  thumbnailUrl: string;
  status: PhotoBoothPresetStatus;
  isDefault: boolean;
  sortOrder: number;
  version: number;
  createdAt: string;
  updatedAt: string;
};

const root = "/api/v1/admin/photo-booth-presets";

export function listPhotoBoothPresets(accessToken: string) {
  return selfxApi<{ data: PhotoBoothPreset[] }>(root, {
    accessToken,
    cache: "no-store",
  });
}

export function savePhotoBoothPreset(
  accessToken: string,
  input: {
    id?: string;
    category: PhotoBoothCategory;
    code: string;
    name: string;
    description: string;
    instructions: string;
    frameConfig: PhotoBoothFrameConfig | null;
    sortOrder: number;
    thumbnail?: File;
  },
) {
  const body = new FormData();
  body.set("preset", JSON.stringify({
    category: input.category,
    code: input.code,
    name: input.name,
    description: input.description,
    instructions: input.instructions,
    frameConfig: input.frameConfig,
    sortOrder: input.sortOrder,
  }));
  if (input.thumbnail) body.set("thumbnail", input.thumbnail);
  return selfxApi<PhotoBoothPreset>(input.id ? `${root}/${input.id}` : root, {
    method: input.id ? "PATCH" : "POST",
    accessToken,
    body,
  });
}

export function setPhotoBoothPresetStatus(
  accessToken: string,
  preset: PhotoBoothPreset,
  status: PhotoBoothPresetStatus,
) {
  return selfxApi<PhotoBoothPreset>(`${root}/${preset.id}/status`, {
    method: "PATCH",
    accessToken,
    body: JSON.stringify({ status, version: preset.version }),
  });
}

export function deletePhotoBoothPreset(accessToken: string, preset: PhotoBoothPreset) {
  return selfxApi<{ deleted: boolean }>(`${root}/${preset.id}`, {
    method: "DELETE",
    accessToken,
    body: JSON.stringify({ version: preset.version }),
  });
}
