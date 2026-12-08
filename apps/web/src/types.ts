export type SearchScope = "all" | "business" | "sites" | "feed" | "groups" | "jobs" | "showcase";
export type ThemeId = "light" | "dark";
export type JobLane = "student" | "trades" | "pro";
export type ShieldPreset = "off" | "family" | "strict";
export type SearchMode = "auto" | "b2c" | "b2b";

export interface UserLocation {
  lat: number;
  lon: number;
  label?: string;
}

export interface BrowserTab {
  id: string;
  title: string;
  route: string;
  lastActiveAt: number;
}

export interface SuggestItem {
  text: string;
  kind: "correction" | "business" | "site" | "product" | "category" | "location" | "group" | "job" | "showcase" | "recent";
  subtitle?: string;
  route?: string;
}

export interface SuggestResponse {
  query: string;
  corrected_query: string;
  was_corrected: boolean;
  suggestions: SuggestItem[];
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
  photo_url?: string | null;
  rating?: number | null;
  reviews_count?: number | null;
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
  corrected_query?: string | null;
  was_corrected?: boolean;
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
  affiliated_profiles?: Array<{
    handle: string;
    display_name: string;
    headline?: string | null;
    profile_type: string;
    verification_level: string;
    help_signal?: HelpSignal;
    help_topic?: string | null;
    city?: string | null;
    country?: string;
  }>;
  nearby_suppliers?: BusinessCard[];
}

export type HelpSignal = "none" | "need_backup" | "can_help" | "available_sprint";

export interface SabhaPod {
  id: string;
  slug: string;
  name: string;
  craft_focus: string;
  timezone_band: string;
  max_members: number;
  member_count: number;
  joined: boolean;
  peers: Array<{
    handle: string;
    role: string;
    display_name: string;
    help_signal: HelpSignal;
    help_topic?: string | null;
    city?: string | null;
    country?: string | null;
  }>;
}

export interface OpenBounty {
  id: string;
  title: string;
  org_name: string;
  country: string;
  city?: string | null;
  bounty_type: "sprint" | "vendor_rfp" | "audit" | "prototype";
  required_skills: string[];
  budget_band?: string | null;
  summary: string;
  contact_handle?: string | null;
  status: string;
  placement: string;
  application_count?: number;
  matched_pros?: Array<{
    handle: string;
    display_name: string;
    verification_level: string;
    help_signal: HelpSignal;
  }>;
  created_at?: string | null;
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

export interface PulseData {
  businesses: number;
  countries: number;
  reachable_pct: number;
  fresh_pct: number;
  top_cities: Array<{ city: string; count: number }>;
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
  category_tag?: string | null;
  live_url?: string | null;
  pitch_summary?: string | null;
  cover_url?: string | null;
  upvotes?: number;
  help_signal?: HelpSignal;
  help_topic?: string | null;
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
  category_tag?: string | null;
  live_url?: string | null;
  pitch_summary?: string | null;
  cover_url?: string | null;
  upvotes?: number;
  help_signal?: HelpSignal;
  help_topic?: string | null;
  pods?: Array<{ slug: string; name: string; craft_focus: string; timezone_band: string; member_count: number }>;
  links: Array<{ kind: string; url: string; label?: string | null }>;
  media: Array<{ kind: string; url: string; width?: number; height?: number; bytes: number }>;
  pending_media: number;
  case_studies: Array<{ title: string; client_label?: string; outcome?: string; metric?: string }>;
  domains: Array<{ domain: string; method: string; verified_at?: string | null }>;
  proofs: Array<{ proof_class: string; outcome: string; checked_at?: string | null }>;
}

export interface BusinessSiteProfile {
  id: string;
  slug: string;
  trade_name: string;
  legal_name?: string | null;
  business_type: string;
  category: string;
  tagline?: string | null;
  about?: string | null;
  year_established?: number | null;
  team_size?: string | null;
  country: string;
  city: string;
  suburb?: string | null;
  postcode?: string | null;
  address_line?: string | null;
  service_radius_km?: number | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  external_website?: string | null;
  registry_authority?: string | null;
  registry_id?: string | null;
  operating_hours?: Record<string, string>;
  payment_methods?: string[];
  entity_archetype?: "business" | "freelancer_pro" | "branch";
  state_region?: string | null;
  landmark?: string | null;
  lat?: number | null;
  lon?: number | null;
  service_mode?: "walk_in" | "local_radius" | "nationwide" | "global_remote";
  secondary_phone?: string | null;
  bilingual_name?: string | null;
  extended_details?: Record<string, unknown>;
  country_verification?: Record<string, unknown>;
  social_links?: Record<string, string>;
  business_id?: string | null;
  logo_url?: string | null;
  cover_photo_url?: string | null;
  phone_verified?: boolean;
  email_verified?: boolean;
  photo_count?: number;
  proof_count?: number;
  template_key?: WebsiteTemplateKey;
  brand_accent?: "gold" | "emerald" | "slate" | "monochrome";
  primary_cta_label?: string | null;
  studio_config?: Record<string, unknown>;
  follower_count?: number;
  custom_domain?: string | null;
  custom_domain_status?: "none" | "pending_dns" | "ssl_provisioning" | "active";
  custom_domain_verification_token?: string | null;
  custom_domain_connected_at?: string | null;
  genuineness_accepted: boolean;
  genuineness_accepted_at?: string;
  genuineness_statement?: string;
  verification_level: string;
  item_count?: number;
  post_count?: number;
}

export type PhotoCategory =
  | "logo"
  | "cover"
  | "storefront_exterior"
  | "interior_workspace"
  | "products_catalog"
  | "factory_equipment"
  | "completed_work"
  | "team"
  | "certificates_awards";

export interface BusinessPhoto {
  id: string;
  profile_id: string;
  category: PhotoCategory;
  caption?: string | null;
  image_url: string;
  mime_type?: string;
  file_size_bytes?: number;
  sort_order?: number;
  is_cover: boolean;
  created_at?: string;
}

export interface PhotoQuota {
  count: number;
  max_allowed: number;
  remaining: number;
}

export type BusinessProofType =
  | "business_registration" | "tax_gst_vat_trn" | "trade_license"
  | "labour_licence" | "shop_establishment_act" | "factory_industrial_licence" | "drug_clinical_licence"
  | "quality_certification" | "professional_council_id" | "storefront_signboard_photo"
  | "commercial_premises_proof" | "export_chamber_membership" | "award_press_recognition"
  | "brochure_catalog_pdf" | "other_commercial_proof";

export interface BusinessProof {
  id: string;
  profile_id: string;
  proof_type: BusinessProofType;
  title: string;
  issuing_authority?: string | null;
  reference_number?: string | null;
  file_url?: string | null;
  mime_type?: string | null;
  is_public_on_site: boolean;
  verification_status: "submitted" | "verified" | "needs_update";
  notes?: string | null;
  created_at?: string;
}

export interface StoreInquiry {
  id: string;
  buyer_name: string;
  buyer_contact: string;
  quantity: number;
  inquiry_type: "order" | "b2b_quote" | "general";
  message: string;
  status?: "new" | "contacted" | "quoted" | "won";
  created_at: string;
  item_title: string | null;
  item_price?: number | null;
  item_currency?: string | null;
}

export interface StoreItem {
  id: string;
  profile_id?: string;
  profile_slug?: string;
  trade_name?: string;
  city?: string;
  country?: string;
  whatsapp?: string | null;
  title: string;
  description?: string | null;
  category?: string | null;
  price_amount?: number | null;
  currency: string;
  unit: string;
  moq: number;
  trade_mode: "b2c" | "b2b" | "both";
  in_stock: boolean;
  image_url?: string | null;
  gallery_urls?: string[];
  sku_code?: string | null;
  delivery_time?: string | null;
  warranty_note?: string | null;
  highlights?: string[];
  created_at?: string;
}

export type WebsiteTemplateKey =
  | "clinic_health"
  | "industrial_b2b"
  | "retail_shop"
  | "pro_studio"
  | "trades_service"
  | "modern_classic";

export interface LinkedProductSnapshot {
  id: string;
  title: string;
  price_amount?: number | null;
  currency: string;
  unit: string;
  moq: number;
  trade_mode: "b2c" | "b2b" | "both";
  image_url?: string | null;
  delivery_time?: string | null;
}

export interface SabhaComment {
  id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  profile_slug: string;
  trade_name: string;
}

export interface BusinessPost {
  id: string;
  profile_slug: string;
  trade_name: string;
  business_type?: string;
  category?: string;
  verification_level?: string;
  whatsapp?: string | null;
  phone?: string | null;
  external_website?: string | null;
  post_type: "company_news" | "b2b_trade" | "b2c_offer";
  title: string;
  subtitle?: string | null;
  body: string;
  city?: string | null;
  country: string;
  tags?: string[];
  price_hint?: string | null;
  moq_hint?: string | null;
  photo_url?: string | null;
  cover_image_url?: string | null;
  media_urls?: string[];
  summary_bullets?: string[];
  author_name?: string | null;
  reading_time_min?: number;
  cta_label?: string | null;
  video_url?: string | null;
  promo_badge?: string | null;
  linked_item_id?: string | null;
  linked_item?: LinkedProductSnapshot | null;
  external_url?: string | null;
  article_kind?: string | null;
  event_date?: string | null;
  event_venue?: string | null;
  is_varta_paid?: boolean;
  article_slug?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string[];
  og_image_url?: string | null;
  canonical_url?: string | null;
  expires_at?: string | null;
  days_left?: number | null;
  expired?: boolean;
  renewed_count?: number;
  meta_tags?: {
    title?: string | null;
    description?: string | null;
    keywords?: string[];
    og_image?: string | null;
    canonical_url?: string | null;
    slug?: string;
  };
  category_name?: string | null;
  shared_by_label?: string | null;
  like_count?: number;
  share_count?: number;
  follower_count?: number;
  phone_verified?: boolean;
  email_verified?: boolean;
  created_at: string;
}

export interface BusinessGroup {
  id?: string;
  slug: string;
  name: string;
  industry: string;
  city: string;
  country: string;
  description: string;
  member_count?: number;
  thread_count?: number;
  created_at?: string;
}

export interface GroupMember {
  slug: string;
  trade_name: string;
  business_type: string;
  category: string;
  city: string;
  country: string;
  verification_level: string;
  whatsapp?: string | null;
  role: string;
  joined_at: string;
}

export interface GroupThread {
  id: string;
  thread_type: "sourcing_rfq" | "announcement" | "referral" | "discussion";
  title: string;
  body: string;
  profile_slug: string;
  trade_name: string;
  city: string;
  country: string;
  whatsapp?: string | null;
  verification_level?: string;
  created_at: string;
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

export type VaultFolder = "All" | "Suppliers" | "Quotes" | "Indie Makers" | "Hiring";

export interface VaultData {
  businesses: BusinessCard[];
  bookmarks: Array<{ id: string; title: string; route: string; folder?: string; savedAt: string }>;
  folders?: Record<string, Exclude<VaultFolder, "All">>;
  notes?: Record<string, string>;
}

export interface OmniParsedQuery {
  raw: string;
  effective_query?: string;
  corrected_query?: string | null;
  was_corrected?: boolean;
  clean_query?: string | null;
  country?: string | null;
  city?: string | null;
  suburb?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  host?: string | null;
  near_me?: boolean;
  intents: string[];
}

export interface OmniResponse {
  parsed: OmniParsedQuery;
  engine: string;
  businesses: { total: number; cards: BusinessCard[] };
  jobs: { total: number; items: JobItem[] };
  showcase: ShowcaseSummary[];
  sites?: BusinessSiteProfile[];
  store_items?: StoreItem[];
  posts?: BusinessPost[];
  groups?: BusinessGroup[];
  xray?: XRayResult | null;
}

export interface LinkedBusinessSummary {
  slug: string;
  trade_name: string;
  category: string;
  city: string;
  country: string;
  logo_url?: string | null;
  template_key?: WebsiteTemplateKey | null;
  verification_level?: string;
  sabha_membership_status?: "pending" | "approved" | "rejected";
  membership_applied_at?: string | null;
  membership_review_note?: string | null;
}

export interface ChanikyaAccount {
  id: string;
  display_name: string;
  role_type: "buyer" | "business" | "professional" | "startup" | "investor";
  channel: "phone" | "email" | "google";
  contact_target: string;
  email?: string | null;
  avatar_url?: string | null;
  interests: string[];
  created_at?: string;
}

export interface CircleMember {
  slug: string;
  trade_name: string;
  category: string;
  city: string;
  country: string;
  entity_archetype?: string;
  logo_url?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  phone_verified?: boolean;
  verification_level?: string;
  note?: string | null;
}

export interface ChanikyaCircle {
  id: string;
  name: string;
  circle_kind: "suppliers" | "buyers" | "peers" | "advisors" | "custom";
  description?: string | null;
  member_count: number;
  members: CircleMember[];
}

export interface BusinessStory {
  id: string;
  story_kind: "promo" | "product" | "video" | "update";
  headline: string;
  caption?: string | null;
  media_url?: string | null;
  video_url?: string | null;
  cta_route?: string | null;
  profile_slug: string;
  trade_name: string;
  city: string;
  country: string;
  category: string;
  logo_url?: string | null;
  whatsapp?: string | null;
  phone_verified?: boolean;
  expires_at: string;
  created_at: string;
}

export interface DomainCheckCandidate {
  domain: string;
  likely_available: boolean;
  status_label: string;
  hosting_cost: string;
  register_url: string;
  email_url: string;
}

export interface DomainCheckResponse {
  query: string;
  country: string;
  chanikya_cname_target: string;
  partner_disclosure: string;
  microsoft_365_url: string;
  results: DomainCheckCandidate[];
}

export interface OsmAddress {
  lat: number;
  lon: number;
  address_line: string;
  suburb: string;
  city: string;
  state_region: string;
  postcode: string;
  country: string;
  landmark: string;
  display_name: string;
  source: string;
}

export interface GlanceItem {
  title: string;
  subtitle?: string;
  details: string[];
  url?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface AllCategoryItem {
  id: string; name: string; sector: string; query: string;
  lane?: "b2c" | "b2b" | "pro"; is_umbrella?: boolean;
  parent_umbrella_id?: string | null; parent_umbrella_name?: string | null;
  sub_umbrella_name?: string | null; aliases: string[]; subcategories?: string[];
}

export interface UmbrellaCatalogItem {
  id: string; key: string; name: string; sector: string;
  lane: "b2c" | "b2b" | "pro"; query: string; subcategories: string[];
}

export interface AllCategoriesResponse {
  country: string; count: number; umbrella_count?: number;
  umbrellas?: UmbrellaCatalogItem[]; categories: AllCategoryItem[];
}

export interface DownloadAsset {
  id: string; slug: string; title: string; platform: string; version: string;
  summary: string; file_url?: string | null; external_url?: string | null;
  file_size_label: string; sha256_checksum?: string | null;
  is_featured: boolean; download_count: number; updated_at?: string | null;
}

export interface ContactInquiryResponse {
  id: string; ticket_code: string; status: string; created_at: string; detail: string;
}
