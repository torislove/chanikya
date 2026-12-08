export type StartupStage = "idea" | "mvp" | "revenue" | "seed" | "series_a";
export type InvestorType = "angel" | "syndicate" | "vc_fund" | "incubator" | "family_office";

export interface StartupPitch {
  handle: string;
  display_name: string;
  headline?: string | null;
  city?: string | null;
  country: string;
  category_tag: string;
  live_url?: string | null;
  cover_image_url?: string | null;
  upvotes: number;
  startup_stage?: StartupStage | null;
  raising_amount_label?: string | null;
  traction_summary?: string | null;
  problem_statement?: string | null;
  pitch_deck_url?: string | null;
  demo_video_url?: string | null;
  is_pitch_paid: boolean;
  created_at?: string | null;
}

export interface AngelInvestor {
  id: string;
  slug: string;
  investor_name: string;
  investor_type: InvestorType;
  firm_or_fund?: string | null;
  city: string;
  country: string;
  ticket_min_inr: number;
  ticket_max_inr: number;
  preferred_sectors: string[];
  preferred_stages: string[];
  thesis_summary: string;
  linkedin_or_fund_url?: string | null;
  verification_status: "pending" | "verified" | "needs_update";
  created_at?: string;
}

export interface PrefillMatchItem {
  business_id?: string | null;
  name: string;
  category: string;
  city: string;
  country: string;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
  lat?: number | null;
  lon?: number | null;
  source: "directory_index" | "live_scraper";
}
