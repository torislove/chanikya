import type { BusinessCard } from "../types";

function extractCategoryFromQuery(rawQuery: string): string {
  const cleaned = rawQuery
    .replace(/\b(?:in|at|near|around|for)\s+.*$/i, "")
    .replace(/\bnear\s+me\b/i, "")
    .trim();
  if (!cleaned || cleaned.length < 2) return "";
  return cleaned
    .split(/\s+/)
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export function inferArchetypeFromContext(
  explicit?: "business" | "freelancer_pro" | "branch",
  card?: Pick<BusinessCard, "kind" | "name" | "category_id"> | null,
  query?: string,
): "business" | "freelancer_pro" | "branch" {
  if (explicit) return explicit;
  if (card?.kind === "practitioner") return "freelancer_pro";
  if (card?.kind === "branch") return "branch";
  const hay = `${card?.name || ""} ${card?.category_id || ""} ${query || ""}`.toLowerCase();
  if (/^(?:dr\.?\s|adv\.?\s)/.test(hay) || /\b(freelancer|consultant|practitioner|dentist|doctors?|orthodontist)\b/.test(hay)) {
    return card?.name && /\b(clinic|hospital|centre|center|labs?|care|solutions|enterprises|traders)\b/i.test(card.name)
      ? "business"
      : card?.kind === "practitioner"
        ? "freelancer_pro"
        : "business";
  }
  return "business";
}

export function inferBusinessModelFromCategory(categoryText: string): string {
  const low = (categoryText || "").toLowerCase();
  if (/\b(wholesale|wholesaler|distributor|supplier|dealer|mandi|stockist)\b/.test(low)) return "wholesaler_b2b";
  if (/\b(manufactur|factory|mill|cnc|fabrication|plant|industrial)\b/.test(low)) return "manufacturer";
  if (/\b(export|import|freight|cargo)\b/.test(low)) return "exporter_importer";
  if (/\b(contractor|builder|plumber|electrician|carpenter|painter|solar)\b/.test(low)) return "contractor";
  if (/\b(shop|store|showroom|mart|bakery|jewel|boutique|pharmacy|supermarket)\b/.test(low)) return "retail_b2c";
  return "service_provider";
}

export function buildOnboardingUrl(opts: {
  card?: BusinessCard | null;
  name?: string;
  query?: string;
  umbrella?: string | null;
  category?: string | null;
  sub?: string | null;
  city?: string | null;
  country?: string | null;
  archetype?: "business" | "freelancer_pro" | "branch";
}): string {
  const qp = new URLSearchParams();
  const card = opts.card;
  const name = (opts.name || card?.name || "").trim();
  const city = (opts.city || card?.city || "").trim();
  const country = (opts.country || card?.country || "").trim().toUpperCase();
  const rawCategory =
    (opts.sub || opts.category || card?.category_id || "").replace(/-/g, " ").trim() ||
    extractCategoryFromQuery(opts.query || "");
  const archetype = inferArchetypeFromContext(opts.archetype, card, opts.query);

  if (card?.id && !card.id.startsWith("live-")) qp.set("claim", card.id);
  if (name) qp.set("name", name);
  if (city) qp.set("city", city);
  if (country && country.length === 2 && country !== "ALL") qp.set("country", country);
  if (opts.umbrella && opts.umbrella.trim()) qp.set("umbrella", opts.umbrella.trim());
  if (rawCategory) qp.set("category", rawCategory);
  if (opts.sub && opts.sub.trim()) qp.set("sub", opts.sub.trim());
  if (opts.query && opts.query.trim()) qp.set("q", opts.query.trim());
  if (card?.suburb) qp.set("suburb", card.suburb);
  if (card?.description_owner) qp.set("address", card.description_owner.slice(0, 180));
  if (card?.primary_contact && (card.primary_contact_type === "phone" || card.primary_contact_type === "whatsapp")) {
    qp.set("phone", card.primary_contact);
  } else if (card?.primary_contact && card.primary_contact_type === "email") {
    qp.set("email", card.primary_contact);
  }
  if (card?.website && card.website.startsWith("http")) qp.set("website", card.website);
  if (card?.lat != null && card?.lon != null) {
    qp.set("lat", String(card.lat));
    qp.set("lon", String(card.lon));
  }
  if (archetype !== "business") qp.set("archetype", archetype);

  return `/add?${qp.toString()}`;
}
