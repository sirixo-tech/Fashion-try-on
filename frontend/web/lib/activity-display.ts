const sensitiveKey =
  /password|passphrase|secret|token|authorization|cookie|credential|cipher|hash|private.?key|api.?key|card.?number|cvv|iban|phone|address|image|photo|base64|(^|_)pan($|_)/i;
const sensitiveValue =
  /Bearer\s+|data:|https?:\/\/|-----BEGIN|(?:password|secret|token|api.?key)\s*[:=]/i;
export function safeActivityMetadata(
  value: unknown,
  depth = 0,
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || depth > 4)
    return {};
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value).slice(0, 50)) {
    if (
      sensitiveKey.test(key) ||
      ["__proto__", "constructor", "prototype"].includes(key)
    )
      continue;
    if (typeof entry === "string") {
      if (!sensitiveValue.test(entry))
        result[key] = entry.replace(/\p{Cc}/gu, " ").slice(0, 300);
    } else if (
      entry === null ||
      typeof entry === "number" ||
      typeof entry === "boolean"
    )
      result[key] = entry;
    else if (Array.isArray(entry))
      result[key] = entry
        .slice(0, 50)
        .map((item) =>
          typeof item === "object"
            ? safeActivityMetadata(item, depth + 1)
            : typeof item === "string" && !sensitiveValue.test(item)
              ? item.slice(0, 300)
              : typeof item === "number" || typeof item === "boolean"
                ? item
                : null,
        )
        .filter((item) => item !== null);
    else result[key] = safeActivityMetadata(entry, depth + 1);
  }
  return result;
}
export function activityValue(value: unknown): string {
  if (value === null || value === undefined || value === "")
    return "Not recorded";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return typeof value === "object"
    ? JSON.stringify(value, null, 2)
    : String(value);
}
export function activityFieldLabel(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
}
