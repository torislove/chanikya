import { Building2, Factory, MapPin, UserCheck } from "lucide-react";
import type { CategoryItem } from "../../types";
import { COUNTRY_CONFIGS, type CountryConfig } from "./countryConfigs";
import { PinDropMap } from "./PinDropMap";

export interface Step1CoreState {
  archetype: "business" | "freelancer_pro" | "branch";
  tradeName: string;
  legalName: string;
  bilingualName: string;
  customSlug: string;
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
  secondaryPhone: string;
  email: string;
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
  secondaryPhone: "",
  email: "",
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

      {/* Names & Free URL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">
            {state.archetype === "freelancer_pro" ? "Practitioner / Brand Name *" : "Trade / Business Name *"}
          </label>
          <input
            value={state.tradeName}
            onChange={(e) => onChange({ tradeName: e.target.value })}
            placeholder={
              state.archetype === "freelancer_pro"
                ? "e.g. Arjun Mehta, Chartered Accountant"
                : "e.g. Deccan Precision CNC Works"
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Legal / Registered Name (Optional)</label>
          <input
            value={state.legalName}
            onChange={(e) => onChange({ legalName: e.target.value })}
            placeholder="e.g. Deccan Precision Industries Pvt Ltd"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Free Hosted Website URL *</label>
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
              placeholder="e.g. ISO 9001 5-Axis CNC Machining · Direct Factory Dispatch"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
        )}
      </div>

      {/* 5-Country Exact Location Block */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-gold uppercase tracking-wider">
          <MapPin className="w-3.5 h-3.5" /> Exact Location &amp; Service Coverage
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Country *</label>
            <select
              value={state.country}
              onChange={(e) =>
                onChange({ country: e.target.value, stateRegion: "", lat: null, lon: null })
              }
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
                placeholder="SG, DE, CA, JP…"
                className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink uppercase"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">{countryConfig.stateLabel}</label>
            {countryConfig.states.length > 0 ? (
              <select
                value={state.stateRegion}
                onChange={(e) => onChange({ stateRegion: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
              >
                <option value="">Select {countryConfig.stateLabel}…</option>
                {countryConfig.states.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            ) : (
              <input
                value={state.stateRegion}
                onChange={(e) => onChange({ stateRegion: e.target.value })}
                placeholder="State / Province"
                className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">City *</label>
            <input
              value={state.city}
              onChange={(e) => onChange({ city: e.target.value })}
              placeholder={countryConfig.cityPlaceholder}
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Suburb / Area / District</label>
            <input
              value={state.suburb}
              onChange={(e) => onChange({ suburb: e.target.value })}
              placeholder="e.g. Indiranagar, Bhosari MIDC, JLT…"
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
            <label className="block text-xs font-medium text-ink-dim mb-1">Full Street Address / Building / Plot</label>
            <input
              value={state.addressLine}
              onChange={(e) => onChange({ addressLine: e.target.value })}
              placeholder="Plot / Shop / Suite No., Building, Street Road"
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Nearby Landmark</label>
            <input
              value={state.landmark}
              onChange={(e) => onChange({ landmark: e.target.value })}
              placeholder="e.g. Opp. Metro Gate 2"
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-border text-sm text-ink"
            />
          </div>
        </div>

        <PinDropMap
          lat={state.lat}
          lon={state.lon}
          defaultCenter={countryConfig.mapCenter}
          defaultZoom={countryConfig.mapZoom}
          onChange={({ lat, lon }) => onChange({ lat, lon })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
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
              <label className="block text-xs font-medium text-ink-dim mb-1">Local Service Radius (km)</label>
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
          <label className="block text-xs font-medium text-ink-dim mb-1">Category (Search 86+ or type custom) *</label>
          <input
            value={state.categoryQuery}
            onChange={(e) => onChange({ categoryQuery: e.target.value, selectedCategory: "" })}
            placeholder="e.g. CNC Machining, Dentist, Kirana, CA, Solar…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onChange({ selectedCategory: cat.name, categoryQuery: cat.name })}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] border cursor-pointer ${
                    state.selectedCategory === cat.name
                      ? "border-gold bg-gold/15 text-gold font-semibold"
                      : "border-border text-ink-dim hover:text-ink"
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
            placeholder="What you make, supply, or specialize in, key capabilities, MOQ, or service areas…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
      </div>

      {/* Direct Contact Channels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Primary Phone ({countryConfig.dialCode}) *</label>
          <input
            value={state.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder={countryConfig.phonePlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
          <label className="inline-flex items-center gap-2 text-xs text-ink-dim mt-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.whatsappActive}
              onChange={(e) => onChange({ whatsappActive: e.target.checked })}
              className="accent-emerald-500"
            />
            Active on WhatsApp (enables direct 1-click buyer chat)
          </label>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Secondary / Landline Phone (Optional)</label>
          <input
            value={state.secondaryPhone}
            onChange={(e) => onChange({ secondaryPhone: e.target.value })}
            placeholder="Optional alternate phone"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Public Business Email</label>
          <input
            type="email"
            value={state.email}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder="sales@yourbusiness.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Existing Website URL (Optional)</label>
          <input
            value={state.externalWebsite}
            onChange={(e) => onChange({ externalWebsite: e.target.value })}
            placeholder="Leave blank to use your Free Chanikya Website & Store"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
      </div>
    </div>
  );
}
