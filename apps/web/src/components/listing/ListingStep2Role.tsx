import { useState } from "react";
import { Building2, Factory, Plus, Trash2, UserCheck } from "lucide-react";
import type { CountryConfig } from "./countryConfigs";

export interface PortfolioDraft {
  title: string;
  outcome: string;
  url: string;
}

export interface Step2RoleState {
  // Business / Shop
  business_type: string;
  year_established: string;
  team_size: string;
  hours_summary: string;
  emergency_24x7: boolean;
  moq: string;
  monthly_capacity: string;
  lead_time: string;
  certifications: string[];
  payment_methods: string[];
  amenities: string[];
  // Freelancer / Pro
  pro_headline: string;
  years_experience: string;
  availability: string;
  work_mode: string;
  starting_rate: string;
  rate_unit: string;
  skills: string[];
  council_license_id: string;
  portfolio: PortfolioDraft[];
  // Branch
  parent_company: string;
  parent_website: string;
  branch_code: string;
  branch_role: string;
  manager_name: string;
  manager_contact: string;
}

export const INITIAL_STEP2_STATE: Step2RoleState = {
  business_type: "service_provider",
  year_established: "",
  team_size: "1-5",
  hours_summary: "Mon-Sat 09:30 - 19:30",
  emergency_24x7: false,
  moq: "",
  monthly_capacity: "",
  lead_time: "",
  certifications: [],
  payment_methods: ["Cards", "Bank Transfer"],
  amenities: ["Walk-in Welcome"],
  pro_headline: "",
  years_experience: "",
  availability: "Available Now",
  work_mode: "Hybrid (On-site & Remote)",
  starting_rate: "",
  rate_unit: "per hour",
  skills: [],
  council_license_id: "",
  portfolio: [],
  parent_company: "",
  parent_website: "",
  branch_code: "",
  branch_role: "Retail Outlet / Showroom",
  manager_name: "",
  manager_contact: "",
};

const B2C_AMENITIES = [
  "Walk-in Welcome",
  "Home / Site Delivery",
  "Parking Available",
  "Wheelchair Accessible",
  "Online Booking",
  "Same-Day Dispatch",
];

interface ListingStep2RoleProps {
  archetype: "business" | "freelancer_pro" | "branch";
  countryConfig: CountryConfig;
  state: Step2RoleState;
  onChange: (patch: Partial<Step2RoleState>) => void;
}

export function ListingStep2Role({ archetype, countryConfig, state, onChange }: ListingStep2RoleProps) {
  const [skillInput, setSkillInput] = useState("");
  const [portDraft, setPortDraft] = useState<PortfolioDraft>({ title: "", outcome: "", url: "" });

  const toggleList = (key: "certifications" | "payment_methods" | "amenities", item: string) => {
    const cur = state[key];
    onChange({ [key]: cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item] });
  };

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean || state.skills.length >= 15 || state.skills.includes(clean)) return;
    onChange({ skills: [...state.skills, clean] });
    setSkillInput("");
  };

  const addPortfolio = () => {
    if (!portDraft.title.trim()) return;
    onChange({ portfolio: [...state.portfolio, { ...portDraft, title: portDraft.title.trim() }] });
    setPortDraft({ title: "", outcome: "", url: "" });
  };

  if (archetype === "freelancer_pro") {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-gold">
          <UserCheck className="w-4 h-4" />
          Freelancer / Independent Professional Details ({countryConfig.name} · {countryConfig.currency})
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-dim mb-1">Professional Headline</label>
            <input
              value={state.pro_headline}
              onChange={(e) => onChange({ pro_headline: e.target.value })}
              placeholder="e.g. Chartered Accountant (GST & Cross-Border Structuring) / Senior Industrial Architect"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Years of Experience</label>
            <input
              type="number"
              min={0}
              max={65}
              value={state.years_experience}
              onChange={(e) => onChange({ years_experience: e.target.value })}
              placeholder="e.g. 8"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Availability</label>
            <select
              value={state.availability}
              onChange={(e) => onChange({ availability: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            >
              <option>Available Now</option>
              <option>Accepting Pre-Bookings</option>
              <option>Consulting / Advisory Only</option>
              <option>Retainer Contracts</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Work Mode</label>
            <select
              value={state.work_mode}
              onChange={(e) => onChange({ work_mode: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            >
              <option>On-Site / Local</option>
              <option>Remote Worldwide</option>
              <option>Hybrid (On-site & Remote)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">
              Starting Rate ({countryConfig.currency})
            </label>
            <div className="flex gap-2">
              <input
                value={state.starting_rate}
                onChange={(e) => onChange({ starting_rate: e.target.value })}
                placeholder={`e.g. 2500 ${countryConfig.currency}`}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
              />
              <select
                value={state.rate_unit}
                onChange={(e) => onChange({ rate_unit: e.target.value })}
                className="px-2.5 py-2.5 rounded-xl bg-surface-2 border border-border text-xs text-ink"
              >
                <option value="per hour">/ hour</option>
                <option value="per consultation">/ consult</option>
                <option value="per project">/ project</option>
                <option value="per month">/ month</option>
              </select>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-dim mb-1">
              Public Council / Practice Registration (Optional — Never Personal ID)
            </label>
            <input
              value={state.council_license_id}
              onChange={(e) => onChange({ council_license_id: e.target.value })}
              placeholder="e.g. ICAI Membership #, Bar Council #, RIBA #, AHPRA #, State CPA / RERA #"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
        </div>

        {/* Skills tags */}
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1.5">Core Skills, Tools & Specialties (up to 15)</label>
          <div className="flex gap-2">
            <input
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
              placeholder="Type a skill and press Enter (e.g. GST Audit, SolidWorks, Dental Implants)"
              className="flex-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
            <button
              type="button"
              onClick={addSkill}
              className="px-3.5 py-2 rounded-xl border border-gold/40 bg-gold/10 text-gold text-xs font-semibold hover:bg-gold/20 cursor-pointer"
            >
              Add Skill
            </button>
          </div>
          {state.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {state.skills.map((sk) => (
                <span key={sk} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-gold/10 text-gold border border-gold/25">
                  {sk}
                  <button
                    type="button"
                    onClick={() => onChange({ skills: state.skills.filter((s) => s !== sk) })}
                    className="hover:text-ink cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Proof-of-work portfolio */}
        <div className="p-4 rounded-xl border border-border bg-surface-2/50 space-y-3">
          <div className="text-xs font-semibold text-ink">Proof-of-Work Portfolio Projects (Optional)</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input
              value={portDraft.title}
              onChange={(e) => setPortDraft({ ...portDraft, title: e.target.value })}
              placeholder="Project title"
              className="px-3 py-2 rounded-lg bg-surface border border-border text-xs text-ink"
            />
            <input
              value={portDraft.outcome}
              onChange={(e) => setPortDraft({ ...portDraft, outcome: e.target.value })}
              placeholder="Client / Outcome (e.g. Cut audit cycle 40%)"
              className="px-3 py-2 rounded-lg bg-surface border border-border text-xs text-ink"
            />
            <div className="flex gap-1.5">
              <input
                value={portDraft.url}
                onChange={(e) => setPortDraft({ ...portDraft, url: e.target.value })}
                placeholder="https://case-study-url"
                className="flex-1 px-3 py-2 rounded-lg bg-surface border border-border text-xs text-ink"
              />
              <button
                type="button"
                onClick={addPortfolio}
                className="px-3 py-2 rounded-lg bg-gold text-black text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>
          {state.portfolio.map((p, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface border border-border text-xs">
              <div>
                <span className="font-semibold text-ink">{p.title}</span>
                {p.outcome && <span className="text-ink-dim"> — {p.outcome}</span>}
              </div>
              <button
                type="button"
                onClick={() => onChange({ portfolio: state.portfolio.filter((_, i) => i !== idx) })}
                className="text-ink-dim hover:text-red-500 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (archetype === "branch") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-gold">
          <Building2 className="w-4 h-4" />
          Branch / Regional Office / Plant Details
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Parent Company / HQ Name *</label>
            <input
              value={state.parent_company}
              onChange={(e) => onChange({ parent_company: e.target.value })}
              placeholder="e.g. Deccan Precision Group Pvt Ltd"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Parent HQ Website or Chanikya Slug</label>
            <input
              value={state.parent_website}
              onChange={(e) => onChange({ parent_website: e.target.value })}
              placeholder="e.g. https://parentcompany.com or /b/deccan-precision-cnc"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Branch Code / Unit Label</label>
            <input
              value={state.branch_code}
              onChange={(e) => onChange({ branch_code: e.target.value })}
              placeholder="e.g. Unit-2 Chakan Plant / Indiranagar Branch"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Branch Function / Role</label>
            <select
              value={state.branch_role}
              onChange={(e) => onChange({ branch_role: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            >
              <option>Retail Outlet / Showroom</option>
              <option>Regional Sales Office</option>
              <option>Manufacturing Factory / Plant</option>
              <option>Warehouse / Distribution Hub</option>
              <option>Authorized Service Center</option>
              <option>Clinic / Diagnostic Branch</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Branch Manager / In-Charge Name</label>
            <input
              value={state.manager_name}
              onChange={(e) => onChange({ manager_name: e.target.value })}
              placeholder="Optional public contact person"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-dim mb-1">Branch Direct Phone / Email</label>
            <input
              value={state.manager_contact}
              onChange={(e) => onChange({ manager_contact: e.target.value })}
              placeholder={countryConfig.phonePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-dim mb-1">Branch Operating Hours</label>
            <input
              value={state.hours_summary}
              onChange={(e) => onChange({ hours_summary: e.target.value })}
              placeholder="Mon-Sat 09:00 - 18:30"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
            />
          </div>
        </div>
      </div>
    );
  }

  const isB2B = ["manufacturer", "wholesaler_b2b", "exporter_importer", "contractor"].includes(state.business_type);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-gold">
        <Factory className="w-4 h-4" />
        Business Operations, Capacity & Customer Attributes ({countryConfig.name})
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Business Model</label>
          <select
            value={state.business_type}
            onChange={(e) => onChange({ business_type: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          >
            <option value="retail_b2c">B2C Retail / Local Shop</option>
            <option value="manufacturer">B2B Manufacturer / Factory</option>
            <option value="wholesaler_b2b">Wholesaler / Distributor</option>
            <option value="service_provider">Service Provider / Clinic / Agency</option>
            <option value="exporter_importer">Exporter / Importer</option>
            <option value="contractor">Contractor / EPC / Builder</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Year Established</label>
          <input
            type="number"
            min={1850}
            max={2030}
            value={state.year_established}
            onChange={(e) => onChange({ year_established: e.target.value })}
            placeholder="e.g. 2016"
            className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Team Size</label>
          <select
            value={state.team_size}
            onChange={(e) => onChange({ team_size: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          >
            <option value="1-5">1–5 people</option>
            <option value="6-20">6–20 people</option>
            <option value="21-50">21–50 people</option>
            <option value="51-200">51–200 people</option>
            <option value="200+">200+ enterprise</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-ink-dim mb-1">Operating Hours</label>
          <input
            value={state.hours_summary}
            onChange={(e) => onChange({ hours_summary: e.target.value })}
            placeholder="Mon-Sat 09:30 - 20:00 · Sun Closed"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-ink"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-ink pt-4 cursor-pointer">
          <input
            type="checkbox"
            checked={state.emergency_24x7}
            onChange={(e) => onChange({ emergency_24x7: e.target.checked })}
            className="accent-amber-500"
          />
          24×7 / Emergency Service Available
        </label>
      </div>

      {/* B2B Specs */}
      <div className={`p-4 rounded-xl border space-y-3 ${isB2B ? "border-gold/35 bg-gold/5" : "border-border bg-surface-2/40"}`}>
        <div className="text-xs font-semibold text-ink">
          B2B Commercial Specs {isB2B ? "(Recommended for B2B / Manufacturing)" : "(Optional — fill if you also supply B2B)"}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={state.moq}
            onChange={(e) => onChange({ moq: e.target.value })}
            placeholder="MOQ (e.g. 50 pcs / 1 Ton)"
            className="px-3 py-2 rounded-lg bg-surface border border-border text-xs text-ink"
          />
          <input
            value={state.monthly_capacity}
            onChange={(e) => onChange({ monthly_capacity: e.target.value })}
            placeholder="Monthly Capacity (e.g. 10,000 units)"
            className="px-3 py-2 rounded-lg bg-surface border border-border text-xs text-ink"
          />
          <input
            value={state.lead_time}
            onChange={(e) => onChange({ lead_time: e.target.value })}
            placeholder="Typical Lead Time (e.g. 5–7 days)"
            className="px-3 py-2 rounded-lg bg-surface border border-border text-xs text-ink"
          />
        </div>
        <div>
          <div className="text-[11px] font-medium text-ink-dim mb-1.5">Quality & Compliance Certifications</div>
          <div className="flex flex-wrap gap-1.5">
            {countryConfig.popularCertifications.map((cert) => {
              const active = state.certifications.includes(cert);
              return (
                <button
                  key={cert}
                  type="button"
                  onClick={() => toggleList("certifications", cert)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    active ? "border-gold bg-gold/15 text-gold" : "border-border bg-surface text-ink-dim hover:text-ink"
                  }`}
                >
                  {active ? "✓ " : "+ "}
                  {cert}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Payment methods & amenities */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-medium text-ink-dim mb-1.5">Accepted Payments ({countryConfig.name})</div>
          <div className="flex flex-wrap gap-1.5">
            {countryConfig.paymentMethods.map((pm) => {
              const active = state.payment_methods.includes(pm);
              return (
                <button
                  key={pm}
                  type="button"
                  onClick={() => toggleList("payment_methods", pm)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${
                    active ? "border-gold bg-gold/15 text-gold font-medium" : "border-border bg-surface-2 text-ink-dim"
                  }`}
                >
                  {pm}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-ink-dim mb-1.5">Customer & Site Attributes</div>
          <div className="flex flex-wrap gap-1.5">
            {B2C_AMENITIES.map((am) => {
              const active = state.amenities.includes(am);
              return (
                <button
                  key={am}
                  type="button"
                  onClick={() => toggleList("amenities", am)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${
                    active ? "border-gold bg-gold/15 text-gold font-medium" : "border-border bg-surface-2 text-ink-dim"
                  }`}
                >
                  {am}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
