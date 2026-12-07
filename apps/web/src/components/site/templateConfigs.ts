import type { WebsiteTemplateKey } from "../../types";

export interface WebsiteTemplateMeta {
  key: WebsiteTemplateKey;
  name: string;
  shortLabel: string;
  bestFor: string;
  defaultCta: string;
  catalogHeading: string;
  heroBadge: string;
  accentNote: string;
}

export const WEBSITE_TEMPLATES: WebsiteTemplateMeta[] = [
  {
    key: "clinic_health",
    name: "Clinic & Healthcare",
    shortLabel: "Clinic / Health",
    bestFor: "Dentists, Doctors, Diagnostics, Pharmacies & Wellness",
    defaultCta: "Book Clinic Appointment",
    catalogHeading: "Treatments, Packages & Diagnostics",
    heroBadge: "Clinical Trust Layout",
    accentNote: "Highlights council registration, transparent fees, hours & 1-tap booking.",
  },
  {
    key: "industrial_b2b",
    name: "Industrial, Factory & Exporter",
    shortLabel: "B2B Factory",
    bestFor: "CNC, Manufacturing, Exporters, Spices, Packaging & Wholesale",
    defaultCta: "Request Factory B2B RFQ",
    catalogHeading: "B2B Wholesale & Factory Catalog",
    heroBadge: "Factory & Bulk RFQ Layout",
    accentNote: "Leads with MOQ, monthly capacity, ISO/FSSAI proofs & bulk quote calculator.",
  },
  {
    key: "retail_shop",
    name: "Local Shop, Food & Boutique",
    shortLabel: "Retail Store",
    bestFor: "Kirana, Bakery, Restaurants, Hardware, Electronics & Jewellery",
    defaultCta: "Order Direct on WhatsApp",
    catalogHeading: "Shop Products & Same-Day Offers",
    heroBadge: "Visual Storefront Layout",
    accentNote: "Photo-forward storefront cards with instant WhatsApp ordering & counter QR.",
  },
  {
    key: "pro_studio",
    name: "Professional & Freelancer Studio",
    shortLabel: "Pro Portfolio",
    bestFor: "Chartered Accountants, Lawyers, Architects, Engineers & Consultants",
    defaultCta: "Book Consultation",
    catalogHeading: "Advisory Services & Retainers",
    heroBadge: "Executive Practice Layout",
    accentNote: "Highlights credentials, starting consultation rates, skills & case studies.",
  },
  {
    key: "trades_service",
    name: "Trades, EPC & Home Services",
    shortLabel: "Trades & Services",
    bestFor: "Solar EPC, Plumbers, Electricians, Contractors, Logistics & Repair",
    defaultCta: "Request On-Site Estimate",
    catalogHeading: "Service Packages & Estimates",
    heroBadge: "On-Site Service Layout",
    accentNote: "Leads with service radius, 24×7 availability & completed project photos.",
  },
  {
    key: "modern_classic",
    name: "Modern Classic (All-Purpose)",
    shortLabel: "Classic",
    bestFor: "Any Multi-Vertical Business Worldwide",
    defaultCta: "Request Direct Quote",
    catalogHeading: "Online Store & Services",
    heroBadge: "Universal Business Layout",
    accentNote: "Balanced showcase across catalog, 50-photo gallery, proofs & Sabha news.",
  },
];

export const ACCENT_THEMES: Record<
  "gold" | "emerald" | "slate" | "monochrome",
  { label: string; borderClass: string; badgeClass: string; buttonClass: string }
> = {
  gold: {
    label: "Chanikya Gold",
    borderClass: "border-[var(--border-gold)]",
    badgeClass: "bg-[var(--accent-soft)] text-[var(--brand-gold)]",
    buttonClass: "bg-[var(--accent)] text-[var(--accent-ink)]",
  },
  emerald: {
    label: "Emerald Commerce",
    borderClass: "border-emerald-500/50",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    buttonClass: "bg-emerald-600 text-white",
  },
  slate: {
    label: "Royal Slate",
    borderClass: "border-sky-500/45",
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    buttonClass: "bg-sky-600 text-white",
  },
  monochrome: {
    label: "Classic Noir",
    borderClass: "border-[var(--border-strong)]",
    badgeClass: "bg-[var(--bg-elevated)] text-[var(--ink-primary)]",
    buttonClass: "bg-[var(--ink-primary)] text-[var(--bg-canvas)]",
  },
};

export function getTemplateMeta(key?: string | null): WebsiteTemplateMeta {
  return WEBSITE_TEMPLATES.find((t) => t.key === key) || WEBSITE_TEMPLATES[5];
}

export function getSubscriberId(): string {
  const storageKey = "chanikya.sabha.subscriber_id";
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing && existing.length >= 8) return existing;
    const created = `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(storageKey, created);
    return created;
  } catch {
    return "sub-guest-session";
  }
}
