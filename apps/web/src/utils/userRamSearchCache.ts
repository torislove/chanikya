import type { BusinessCard, OmniResponse } from "../types";

interface CachedEntry {
  omni: OmniResponse;
  liveCards: BusinessCard[];
  ts: number;
}

const RAM_CACHE = new Map<string, CachedEntry>();
const MAX_RAM_ENTRIES = 60;
const TTL_MS = 30 * 60 * 1000;
const SESSION_PREFIX = "chanikya_ram_v1:";

export function cacheKey(q: string, country: string, exact: boolean): string {
  return `${q.trim().toLowerCase()}::${(country || "ALL").toUpperCase()}::${exact ? "1" : "0"}`;
}

export function readUserRamCache(key: string): { omni: OmniResponse; liveCards: BusinessCard[] } | null {
  const inRam = RAM_CACHE.get(key);
  if (inRam && Date.now() - inRam.ts < TTL_MS) {
    // Refresh LRU order in user's browser RAM
    RAM_CACHE.delete(key);
    RAM_CACHE.set(key, inRam);
    return { omni: inRam.omni, liveCards: inRam.liveCards };
  }
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry;
    if (Date.now() - parsed.ts >= TTL_MS) {
      window.sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
      return null;
    }
    RAM_CACHE.set(key, parsed);
    return { omni: parsed.omni, liveCards: parsed.liveCards };
  } catch {
    return null;
  }
}

export function writeUserRamCache(key: string, omni: OmniResponse, liveCards: BusinessCard[]): void {
  const entry: CachedEntry = { omni, liveCards, ts: Date.now() };
  if (RAM_CACHE.has(key)) RAM_CACHE.delete(key);
  RAM_CACHE.set(key, entry);
  if (RAM_CACHE.size > MAX_RAM_ENTRIES) {
    const oldest = RAM_CACHE.keys().next().value;
    if (oldest) RAM_CACHE.delete(oldest);
  }
  try {
    window.sessionStorage.setItem(`${SESSION_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // ignore sessionStorage quota exceeded; user browser RAM Map remains active
  }
}

const CATEGORY_HINT_WORDS = new Set([
  "dentist", "dentists", "dental", "hospital", "hospitals", "clinic", "clinics",
  "doctor", "doctors", "physician", "physicians", "shop", "shops", "store", "stores",
  "dealer", "dealers", "supplier", "suppliers", "manufacturer", "manufacturers",
  "photographer", "photographers", "studios", "service", "services",
  "restaurant", "restaurants", "hotel", "hotels", "pharmacy", "pharmacies", "salon", "salons",
  "plumber", "plumbers", "electrician", "electricians", "lawyer", "lawyers", "jobs",
]);

const CATEGORY_PREFIX_IGNORE = new Set([
  "best", "top", "good", "famous", "near", "nearby", "super", "multi", "multispeciality",
  "all", "find", "cheap", "affordable", "24", "open",
]);

export function classifySearchIntent(
  rawQ: string,
  parsedCategoryName?: string | null,
  parsedCity?: string | null,
): {
  isSpecificBusiness: boolean;
  nameTokens: string[];
} {
  let stripped = rawQ
    .toLowerCase()
    .replace(/\b(?:in|at|near|around)\s+.*$/i, "")
    .trim();
  if (parsedCity) {
    const escapedCity = parsedCity.toLowerCase().trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (escapedCity) {
      stripped = stripped.replace(new RegExp(`\\b${escapedCity}\\b`, "gi"), "").trim();
    }
  }
  const tokens = stripped.split(/\s+/).filter((w) => w.length >= 2);
  if (tokens.length === 0) return { isSpecificBusiness: false, nameTokens: [] };

  const endsWithTradeWord = CATEGORY_HINT_WORDS.has(tokens[tokens.length - 1]);
  const pureCategoryMatch = Boolean(
    parsedCategoryName && parsedCategoryName.toLowerCase().replace(/[^a-z]/g, "") === stripped.replace(/[^a-z]/g, ""),
  );
  const firstWordIsBrand = !CATEGORY_HINT_WORDS.has(tokens[0]) && !CATEGORY_PREFIX_IGNORE.has(tokens[0]);
  const namedMultiWordPractice = tokens.length >= 3 && firstWordIsBrand && !pureCategoryMatch;
  const isSpecificBusiness = namedMultiWordPractice || (!endsWithTradeWord && !pureCategoryMatch);
  return { isSpecificBusiness, nameTokens: tokens };
}
