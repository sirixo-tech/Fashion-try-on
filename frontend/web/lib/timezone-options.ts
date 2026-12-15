const commonTimezones: Record<string, string> = {
  "Asia/Kolkata": "India · Kolkata",
  "Asia/Dubai": "Gulf · Dubai",
  "Asia/Riyadh": "Gulf · Riyadh",
  "Asia/Qatar": "Gulf · Doha",
  "Asia/Bahrain": "Gulf · Bahrain",
  "Asia/Kuwait": "Gulf · Kuwait",
  "Asia/Muscat": "Gulf · Muscat",
  "Asia/Jerusalem": "Middle East · Jerusalem",
  "Asia/Beirut": "Middle East · Beirut",
  "Asia/Amman": "Middle East · Amman",
  "Asia/Baghdad": "Middle East · Baghdad",
  "Asia/Tehran": "Middle East · Tehran",
  "America/New_York": "USA · Eastern",
  "America/Chicago": "USA · Central",
  "America/Denver": "USA · Mountain",
  "America/Phoenix": "USA · Arizona",
  "America/Los_Angeles": "USA · Pacific",
  "America/Anchorage": "USA · Alaska",
  "Pacific/Honolulu": "USA · Hawaii",
};

const supportedTimezones = (
  Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
).supportedValuesOf?.("timeZone") ?? [];

export const timezoneOptions = [
  ...new Set([...Object.keys(commonTimezones), ...supportedTimezones, "UTC"]),
].map((value) => ({
  value,
  label: commonTimezones[value] ?? value,
}));
