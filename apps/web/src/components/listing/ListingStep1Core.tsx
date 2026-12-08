import { useState } from "react";
import { Building2, Camera, CheckCircle2, Factory, MapPin, ShieldCheck, Upload, UserCheck } from "lucide-react";
import { api } from "../../api/client";
import type { CategoryItem, OsmAddress } from "../../types";
import { COUNTRY_CONFIGS, type CountryConfig } from "./countryConfigs";
import { PinDropMap } from "./PinDropMap";

export interface Step1CoreState {
  archetype: "business" | "freelancer_pro" | "branch";
  tradeName: string;
  legalName: string;
  bilingualName: string;
  customSlug: string;
  logoFile?: File;
  logoPreview?: string;
  coverFile?: File;
  coverPreview?: string;
  country: string;
  customCountry: string;
  stateRegion: string;
  city: string;
  suburb: string;
  postcode: string;
  addressLine: string;
  landmark: string;
  lat: number | null;
  lon: number | null;
  serviceMode: "walk_in" | "local_radius" | "nationwide" | "global_remote";
  serviceRadiusKm: number;
  categoryQuery: string;
  selectedCategory: string;
  tagline: string;
  about: string;
  phone: string;
  whatsappActive: boolean;
  phoneVerificationToken: string;
  secondaryPhone: string;
  email: string;
  emailVerificationToken: string;
  externalWebsite: string;
}

export const INITIAL_STEP1_STATE: Step1CoreState = {
  archetype: "business",
  tradeName: "",
  legalName: "",
  bilingualName: "",
  customSlug: "",
  country: "IN",
  customCountry: "",
  stateRegion: "",
  city: "",
  suburb: "",
  postcode: "",
  addressLine: "",
  landmark: "",
  lat: null,
  lon: null,
  serviceMode: "local_radius",
  serviceRadiusKm: 25,
  categoryQuery: "",
  selectedCategory: "",
  tagline: "",
  about: "",
  phone: "",
  whatsappActive: true,
  phoneVerificationToken: "",
  secondaryPhone: "",
  email: "",
  emailVerificationToken: "",
  externalWebsite: "",
};

interface ListingStep1CoreProps {
  state: Step1CoreState;
  finalSlug: string;
  countryConfig: CountryConfig;
  categories: CategoryItem[];
  onChange: (patch: Partial<Step1CoreState>) => void;
}

export function ListingStep1Core({
  state,
  finalSlug,
  countryConfig,
  categories,
  onChange,
}: ListingStep1CoreProps) {
  const [otpChannel, setOtpChannel] = useState<"phone" | "email" | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otpMsg, setOtpMsg] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  const effectiveCC = state.country === "WW" ? state.customCountry || "IN" : state.country;

  const requestOtp = async (channel: "phone" | "email") => {
    const target = channel === "phone" ? state.phone.trim() : state.email.trim();
    if (!target) {
      setOtpMsg(`Enter your ${channel === "phone" ? "mobile number" : "business email"} first.`);
      return;
    }
    setOtpBusy(true);
    setOtpMsg(null);
    setOtpPreview(null);
    try {
      const res = await api.sendOtp({ channel, target, country: effectiveCC });
      setOtpChannel(channel);
      setOtpCode("");
      if (res.dev_preview_code) setOtpPreview(res.dev_preview_code);
      setOtpMsg(res.detail);
    } catch (e) {
      setOtpMsg(e instanceof Error ? e.message : "Could not send verification code.");
    } finally {
      setOtpBusy(false);
    }
  };

  const confirmOtp = async () => {
    if (!otpChannel || otpCode.trim().length !== 6) return;
    const target = otpChannel === "phone" ? state.phone.trim() : state.email.trim();
    setOtpBusy(true);
    setOtpMsg(null);
    try {
      const res = await api.confirmOtp({
        channel: otpChannel,
        target,
        code: otpCode.trim(),
        country: effectiveCC,
      });
      if (otpChannel === "phone") {
        onChange({ phoneVerificationToken: res.verification_token });
      } else {
        onChange({ emailVerificationToken: res.verification_token });
      }
      setOtpChannel(null);
      setOtpCode("");
      setOtpPreview(null);
      setOtpMsg(res.detail);
    } catch (e) {
      setOtpMsg(e instanceof Error ? e.message : "Invalid code.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleOsmResolved = (addr: OsmAddress) => {
    const knownCountry = addr.country && COUNTRY_CONFIGS[addr.country] ? addr.country : state.country;
    onChange({
      country: knownCountry,
      stateRegion: addr.state_region || state.stateRegion,
      city: addr.city || state.city,
      suburb: addr.suburb || state.suburb,
      postcode: addr.postcode || state.postcode,
      addressLine: addr.address_line || state.addressLine,
      landmark: addr.landmark || state.landmark,
      lat: addr.lat,
      lon: addr.lon,
    });
  };

  return (
    <div className="space-y-5">
      {/* Archetype Selector */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { id: "business", label: "Business / Shop", sub: "Factory, retail, clinic, agency", icon: Factory },
          { id: "freelancer_pro", label: "Freelancer / Pro", sub: "CA, lawyer, doctor, engineer, pro", icon: UserCheck },
          { id: "branch", label: "Branch / Unit", sub: "Outlet, plant, regional office", icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = state.archetype === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange({ archetype: item.id as Step1CoreState["archetype"] })}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                active ? "border-gold bg-gold/10 shadow-sm" : "border-border bg-surface-2 hover:border-gold/40"
              }`}
            >
              <Icon className={`w-4 h-4 mb-1.5 ${active ? "text-gold" : "text-ink-dim"}`} />
              <div className="text-xs sm:text-sm font-bold text-ink">{item.label}</div>
              <div className="text-[11px] text-ink-dim mt-0.5 hidden sm:block">{item.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Brand Visuals Right in Step 1: Logo + Storefront / Office Cover Photo */}
      <div className="p-4 rounded-2xl border border-gold/30 bg-gold/5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Camera className="w-4 h-4 text-gold" />
            Business Logo &amp; Storefront Cover Photo (Counts toward your 50-Photo Gallery)
          </div>
          <span className="text-[11px] text-gold font-semibold">Auto-syncs to Website &amp; Search</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center gap-3 p-3 rounded-xl border border-border bg-surface cursor-pointer hover:border-gold/50 transition">
            {state.logoPreview ? (
              <img src={state.logoPreview} alt="Logo" className="w-12 h-12 rounded-xl object-cover border border-gold/40 shrink-0" />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4 text-gold" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink">{state.logoFile ? state.logoFile.name : "Upload Business Logo"}</div>
              <div className="text-[11px] text-ink-dim">Square PNG/JPG/WEBP (EXIF stripped)</div>
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onChange({ logoFile: f, logoPreview: URL.createObjectURL(f) });
              }}
              className="hidden"
            />
          </label>

          <label className="flex items-center gap-3 p-3 rounded-xl border border-border bg-surface cursor-pointer hover:border-gold/50 transition">
            {state.coverPreview ? (
              <img src={state.coverPreview} alt="Storefront Cover" className="w-16 h-12 rounded-xl object-cover border border-gold/40 shrink-0" />
            ) : (
              <div className="w-16 h-12 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4 text-gold" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink">{state.coverFile ? state.coverFile.name : "Upload Storefront / Office Cover"}</div>
              <div className="text-[11px] text-ink-dim">Shopfront exterior, clinic, or workspace</div>
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onChange({ coverFile: f, coverPreview: URL.createObjectURL(f) });
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Names & Free URL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">
            {state.archetype === "freelancer_pro" ? "Practitioner / Brand Name *" : "Trade / Business Name *"}
          </label>
          <input
            value={state.tradeName}
            onChange={(e) => onChange({ tradeName: e.target.value })}
            placeholder={state.archetype === "freelancer_pro" ? "e.g. Dr. Ravi Kumar, Dentist" : "e.g. Amaravati Dental & Implant Centre"}
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Legal / Registered Name (Optional)</label>
          <input
            value={state.legalName}
            onChange={(e) => onChange({ legalName: e.target.value })}
            placeholder="e.g. Amaravati Healthcare LLP"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Connected Free Website URL *</label>
          <div className="flex items-center rounded-xl bg-surface-2 border border-border overflow-hidden">
            <span className="px-3 text-xs text-ink-dim bg-surface border-r border-border py-2.5">chanikya /b/</span>
            <input
              value={state.customSlug}
              onChange={(e) => onChange({ customSlug: e.target.value })}
              placeholder={finalSlug}
              className="flex-1 px-3 py-2.5 bg-transparent text-sm text-ink font-mono-tabular outline-none"
            />
          </div>
        </div>
        {countryConfig.bilingualLabel ? (
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">{countryConfig.bilingualLabel}</label>
            <input
              value={state.bilingualName}
              onChange={(e) => onChange({ bilingualName: e.target.value })}
              placeholder={countryConfig.bilingualPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Short Tagline</label>
            <input
              value={state.tagline}
              onChange={(e) => onChange({ tagline: e.target.value })}
              placeholder="e.g. Same-day dispatch · Verified local specialist"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
        )}
      </div>

      {/* Automatic OSM Location & Exact Address Block */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-gold uppercase tracking-wider">
          <MapPin className="w-3.5 h-3.5" /> Automatic OSM Location &amp; Exact Address
        </div>

        <PinDropMap
          lat={state.lat}
          lon={state.lon}
          countryCode={state.country}
          defaultCenter={countryConfig.mapCenter}
          defaultZoom={countryConfig.mapZoom}
          onChange={({ lat, lon }) => onChange({ lat, lon })}
          onAddressResolved={handleOsmResolved}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Country *</label>
            <select
              value={state.country}
              onChange={(e) => onChange({ country: e.target.value, stateRegion: "", lat: null, lon: null })}
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            >
              {Object.values(COUNTRY_CONFIGS).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code} · {c.currency})
                </option>
              ))}
              <option value="WW">Worldwide (Other ISO Country)</option>
            </select>
          </div>
          {state.country === "WW" && (
            <div>
              <label className="block text-xs font-medium text-ink-dim mb-1">2-Letter ISO Country *</label>
              <input
                maxLength={2}
                value={state.customCountry}
                onChange={(e) => onChange({ customCountry: e.target.value.toUpperCase() })}
                placeholder="SG, DE, CA…"
                className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink uppercase"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">{countryConfig.stateLabel}</label>
            <input
              list="chanikya-states-list"
              value={state.stateRegion}
              onChange={(e) => onChange({ stateRegion: e.target.value })}
              placeholder={`Select or type ${countryConfig.stateLabel}`}
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
            <datalist id="chanikya-states-list">
              {countryConfig.states.map((st) => (
                <option key={st} value={st} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">City / Town *</label>
            <input
              value={state.city}
              onChange={(e) => onChange({ city: e.target.value })}
              placeholder={countryConfig.cityPlaceholder}
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Suburb / Area</label>
            <input
              value={state.suburb}
              onChange={(e) => onChange({ suburb: e.target.value })}
              placeholder="e.g. Brodipet, Indiranagar, JLT…"
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">{countryConfig.postalLabel}</label>
            <input
              value={state.postcode}
              onChange={(e) => onChange({ postcode: e.target.value })}
              placeholder={countryConfig.postalPlaceholder}
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-dim mb-1">Full Street Address</label>
            <input
              value={state.addressLine}
              onChange={(e) => onChange({ addressLine: e.target.value })}
              placeholder="Shop / Suite / Plot No., Building, Road"
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Nearby Landmark</label>
            <input
              value={state.landmark}
              onChange={(e) => onChange({ landmark: e.target.value })}
              placeholder="e.g. Near Arundelpet Signal"
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Service Coverage Mode</label>
            <select
              value={state.serviceMode}
              onChange={(e) => onChange({ serviceMode: e.target.value as Step1CoreState["serviceMode"] })}
              className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
            >
              <option value="walk_in">Walk-in / Physical Premises</option>
              <option value="local_radius">Local Delivery / On-Site Radius</option>
              <option value="nationwide">Nationwide Supply &amp; Service</option>
              <option value="global_remote">Global Export / Remote Worldwide</option>
            </select>
          </div>
          {state.serviceMode === "local_radius" && (
            <div>
              <label className="block text-xs font-medium text-ink-dim mb-1">Service Radius (km)</label>
              <input
                type="number"
                min={1}
                max={5000}
                value={state.serviceRadiusKm}
                onChange={(e) => onChange({ serviceRadiusKm: Number(e.target.value || 25) })}
                className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
            </div>
          )}
        </div>
      </div>

      {/* Category & Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">
            Category (Auto-detected from search, or pick/type any) *
          </label>
          <input
            value={state.categoryQuery}
            onChange={(e) => onChange({ categoryQuery: e.target.value, selectedCategory: "" })}
            placeholder="e.g. Dentists, CNC Machining, Spices, CA…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
          {state.categoryQuery.trim().length >= 2 && (
            <div className="mt-1.5 text-[11px] text-emerald-500 font-medium">
              Auto-Category Active: <strong>{state.selectedCategory || state.categoryQuery.trim()}</strong> (saved &amp; indexed automatically)
            </div>
          )}
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onChange({ selectedCategory: cat.name, categoryQuery: cat.name })}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] border cursor-pointer ${
                    state.selectedCategory === cat.name ? "border-gold bg-gold/15 text-gold font-semibold" : "border-border text-ink-dim hover:text-ink"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Owner-Written Summary</label>
          <textarea
            rows={3}
            value={state.about}
            onChange={(e) => onChange({ about: e.target.value })}
            placeholder="What you supply, specialties, MOQ, or service areas…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
      </div>

      {/* Direct Contacts + Real Mobile & Email OTP Verification */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-gold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5" /> Direct Contacts &amp; Instant Mobile / Email OTP Verification
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Primary Mobile ({countryConfig.dialCode}) *</label>
            <div className="flex gap-2">
              <input
                value={state.phone}
                onChange={(e) => onChange({ phone: e.target.value, phoneVerificationToken: "" })}
                placeholder={countryConfig.phonePlaceholder}
                className="flex-1 px-3 py-2 rounded-xl bg-surface border border-border text-sm text-ink"
              />
              {state.phoneVerificationToken ? (
                <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              ) : (
                <button
                  type="button"
                  disabled={otpBusy}
                  onClick={() => void requestOtp("phone")}
                  className="px-3 py-2 rounded-xl border border-gold/50 bg-gold/10 text-gold text-xs font-semibold hover:bg-gold/20 cursor-pointer shrink-0"
                >
                  Verify OTP
                </button>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-ink-dim mt-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={state.whatsappActive}
                onChange={(e) => onChange({ whatsappActive: e.target.checked })}
                className="accent-emerald-500"
              />
              Active on WhatsApp (enables 1-tap direct buyer orders)
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Public Business Email</label>
            <div className="flex gap-2">
              <input
                type="email"
                value={state.email}
                onChange={(e) => onChange({ email: e.target.value, emailVerificationToken: "" })}
                placeholder="care@yourbusiness.com"
                className="flex-1 px-3 py-2 rounded-xl bg-surface border border-border text-sm text-ink"
              />
              {state.emailVerificationToken ? (
                <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              ) : (
                <button
                  type="button"
                  disabled={otpBusy}
                  onClick={() => void requestOtp("email")}
                  className="px-3 py-2 rounded-xl border border-gold/50 bg-gold/10 text-gold text-xs font-semibold hover:bg-gold/20 cursor-pointer shrink-0"
                >
                  Verify OTP
                </button>
              )}
            </div>
          </div>
        </div>

        {otpChannel && (
          <div className="p-3 rounded-xl border border-gold/45 bg-gold/10 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-ink">
              Enter 6-digit {otpChannel === "phone" ? "Mobile" : "Email"} OTP:
            </span>
            <input
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="123456"
              className="w-28 px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono-tabular text-ink tracking-widest"
            />
            <button
              type="button"
              disabled={otpBusy || otpCode.length !== 6}
              onClick={() => void confirmOtp()}
              className="px-3.5 py-1.5 rounded-lg bg-gold text-black text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Confirm OTP
            </button>
            {otpPreview && (
              <span className="text-[11px] font-mono-tabular px-2 py-1 rounded bg-surface border border-border text-gold">
                Dev Preview OTP: <strong>{otpPreview}</strong>
              </span>
            )}
          </div>
        )}
        {otpMsg && <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{otpMsg}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <input
            value={state.secondaryPhone}
            onChange={(e) => onChange({ secondaryPhone: e.target.value })}
            placeholder="Secondary / Landline Phone (Optional)"
            className="px-3.5 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            value={state.externalWebsite}
            onChange={(e) => onChange({ externalWebsite: e.target.value })}
            placeholder="Existing Website URL (Optional — Free Chanikya Site included)"
            className="px-3.5 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
        </div>
      </div>
    </div>
  );
}
