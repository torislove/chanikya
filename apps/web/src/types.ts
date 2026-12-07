export type BrowserMode = "dhyana" | "work" | "study" | "private";
export type SearchScope = "dhyana" | "artha" | "gurukul" | "karya" | "showcase" | "kavacha" | "buddhi";
export type ThemeId = "parchment" | "ink";
export type ThemePreference = "system" | ThemeId;
export type JobLane = "student" | "trades" | "pro";
export type ShieldPreset = "off" | "family" | "strict";
export type TabLayout = "horizontal" | "vertical";
export type SearchMode = "auto" | "b2c" | "b2b";

export interface BrowserTab {
  id: string;
  title: string;
  route: string;
  pinned?: boolean;
  hibernated?: boolean;
  lastActiveAt: number;
}

export interface BusinessCard {
  id: string;
  name: string;
  name_local?: string | null;
  kind: "business" | "practitioner" | "branch" | string;
  category_id?: string | null;
  country: string;
  city?: string | null;
  suburb?: string | null;
  postcode?: string | null;
  lat?: number | null;
  lon?: number | null;
  verification_level: string;
  primary_contact_type?: string | null;
  primary_contact?: string | null;
  primary_contact_trust?: string | null;
  website?: string | null;
  domain_root?: string | null;
  description_owner?: string | null;
  registry_authority?: string | null;
  registry_identifier?: string | null;
  registry_status?: string | null;
  registry_checked_at?: string | null;
  freshness_days?: number | null;
  distance_m?: number | null;
  live?: boolean;
  source: string;
}

export interface SearchResponse {
  query?: string | null;
  mode: string;
  engine: string;
  total: number;
  count: number;
  cards: BusinessCard[];
}

export interface BusinessDetail {
  card: BusinessCard;
  contacts: Array<{
    type: string;
    value: string;
    display_value?: string | null;
    trust: string;
    source: string;
    is_primary: boolean;
    last_verified_at?: string | null;
  }>;
  registries: Array<{
    authority: string;
    identifier: string;
    identifier_class?: string | null;
    status: string;
    source?: string | null;
    checked_at?: string | null;
    lookup_url?: string | null;
  }>;
  hours?: Record<string, string> | null;
  hours_verified_at?: string | null;
}

export interface XRayResult {
  host: string;
  found: boolean;
  business?: BusinessCard | null;
  contacts: Array<{ type: string; value: string; trust: string; source?: string }>;
  registries: Array<{ authority: string; identifier: string; status: string; checked_at?: string | null }>;
  showcase?: {
    handle: string;
    profile_type: string;
    display_name: string;
    headline?: string | null;
    country: string;
    city?: string | null;
    verification_level: string;
    availability: string;
    domain: string;
  } | null;
  news: NewsItem[];
}

export interface PillarItem {
  id: string;
  name: string;
  description: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  sector: string;
  aliases: string[];
  businesses: number;
  naics: string[];
}

export interface MarketsSnapshot {
  as_of: string;
  simulated: boolean;
  tickers: Record<string, number>;
  previous_close: Record<string, number>;
}

export interface NewsItem {
  id: string;
  headline: string;
  source_name: string;
  canonical_url: string;
  published_at?: string | null;
  country_tag?: string | null;
  sector_tag?: string | null;
}

export interface PulseData {
  businesses: number;
  countries: number;
  reachable_pct: number;
  fresh_pct: number;
  top_cities: Array<{ city: string; count: number }>;
}

export interface GurukulSource {
  id: string;
  label: string;
  licence: string;
  detail: string;
  default: boolean;
}

export interface GurukulItem {
  source: string;
  source_label: string;
  licence: string;
  title: string;
  url: string;
  authors?: string | null;
  year?: number | null;
  kind: string;
  summary?: string | null;
  open_access: boolean;
  extra: Record<string, string>;
}

export interface JobItem {
  id: string;
  title: string;
  employer_name: string;
  category_id?: string | null;
  description: string;
  country: string;
  city?: string | null;
  postcode?: string | null;
  is_remote: boolean;
  job_type: string;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  experience_min?: number | null;
  apply_channel: string;
  apply_value?: string | null;
  verification_state: string;
  expires_at?: string | null;
  created_at?: string | null;
  summary: string;
  expired: boolean;
  lane?: JobLane;
}

export interface ShowcaseSummary {
  handle: string;
  profile_type: string;
  display_name: string;
  headline?: string | null;
  country: string;
  city?: string | null;
  verification_level: string;
  skills: string[];
  availability: string;
  whatsapp_enabled: boolean;
}

export interface ShowcaseProfile {
  id: string;
  handle: string;
  profile_type: string;
  display_name: string;
  headline?: string | null;
  bio?: string | null;
  country: string;
  city?: string | null;
  verification_level: string;
  registry_id_masked?: string | null;
  skills: string[];
  availability: string;
  whatsapp_enabled: boolean;
  primary_phone?: string | null;
  public_email?: string | null;
  placement: string;
  links: Array<{ kind: string; url: string; label?: string | null }>;
  media: Array<{ kind: string; url: string; width?: number; height?: number; bytes: number }>;
  pending_media: number;
  case_studies: Array<{ title: string; client_label?: string; outcome?: string; metric?: string }>;
  domains: Array<{ domain: string; method: string; verified_at?: string | null }>;
  proofs: Array<{ proof_class: string; outcome: string; checked_at?: string | null }>;
}

export interface BlockingStatus {
  preset: ShieldPreset;
  presets: string[];
  categories: Array<{ category: string; label: string; domains: number; active: boolean }>;
  bundled_domains: number;
  adult_domains: number;
  coverage: string;
  list_policy: string;
  dns_sinkhole: { shipped: boolean; detail: string };
  fail_open: boolean;
}

export interface VaultData {
  businesses: BusinessCard[];
  papers: GurukulItem[];
  bookmarks: Array<{ id: string; title: string; route: string; savedAt: string }>;
}

export interface OmniParsedQuery {
  raw: string;
  clean_query?: string | null;
  country?: string | null;
  city?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  host?: string | null;
  intents: string[];
}

export interface OmniResponse {
  parsed: OmniParsedQuery;
  engine: string;
  businesses: { total: number; cards: BusinessCard[] };
  jobs: { total: number; items: JobItem[] };
  showcase: ShowcaseSummary[];
  xray?: XRayResult | null;
  news: NewsItem[];
  study?: {
    query: string;
    count: number;
    items: GurukulItem[];
  } | null;
}

export interface PatraResumeDraft {
  name: string;
  label: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  summary: string;
  skills: string[];
  experience: Array<{ company: string; role: string; period: string; summary: string }>;
  education: Array<{ institution: string; studyType: string; area: string; period: string }>;
}

export interface BuddhiActionWidget {
  type: "patra_resume" | "business_form" | "job_form" | "showcase_form" | "kosha_note";
  title: string;
  data: Record<string, unknown>;
}

export interface BuddhiResponse {
  summary: string;
  speech_text: string;
  highlights: string[];
  followups: string[];
  model: string;
  active_mode?: SearchScope | string;
  persona_label?: string;
  action_widget?: BuddhiActionWidget | null;
  turns?: number;
  intelligence: OmniResponse;
}

export interface BuddhiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  highlights?: string[];
  followups?: string[];
  intelligence?: OmniResponse;
  model?: string;
  active_mode?: string;
  persona_label?: string;
  action_widget?: BuddhiActionWidget | null;
}

export interface KoshaNote {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface GlanceItem {
  title: string;
  subtitle?: string;
  details: string[];
  url?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export type ExploreDomain = "unified" | "artha" | "gurukul" | "karya";

export interface ExploreNode {
  id: string;
  label: string;
  kind: string;
  subtitle: string;
  group: number;
  rank: number;
  citation: string;
  x: number;
  y: number;
  z: number;
  meta: Record<string, unknown>;
}

export interface ExploreEdge {
  id: string;
  source: string;
  target: string;
  kind: string;
  label: string;
  citation: string;
  review: boolean;
}

export interface ExploreGraphResponse {
  domain: ExploreDomain;
  nodes: ExploreNode[];
  edges: ExploreEdge[];
  kind_counts: Record<string, number>;
  edge_kind_counts: Record<string, number>;
  metrics: {
    total_nodes: number;
    total_edges: number;
    verified_proofs: number;
    cities: number;
    kinds: number;
  };
}
