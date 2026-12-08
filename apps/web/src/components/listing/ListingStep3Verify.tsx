import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  Globe,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
} from "lucide-react";
import type { BusinessProofType, PhotoCategory } from "../../types";
import {
  PHOTO_CATEGORY_OPTIONS,
  PROOF_TYPE_OPTIONS,
  type CountryConfig,
} from "./countryConfigs";

export interface DraftPhoto {
  id: string;
  file?: File;
  previewUrl: string;
  image_url?: string;
  category: PhotoCategory;
  caption: string;
  is_cover: boolean;
}

export interface DraftProof {
  id: string;
  proof_type: BusinessProofType;
  title: string;
  issuing_authority: string;
  reference_number: string;
  notes: string;
  external_url: string;
  is_public_on_site: boolean;
  file?: File;
}

export interface DraftStoreItem {
  title: string;
  price_amount: string;
  currency: string;
  unit: string;
  moq: string;
  trade_mode: "both" | "b2b" | "b2c";
  delivery_time?: string;
  warranty_note?: string;
  photoFile?: File;
  photoPreview?: string;
}

export interface Step3State {
  country_verification: Record<string, string>;
  photos: DraftPhoto[];
  proofs: DraftProof[];
  store_items: DraftStoreItem[];
  social_links: Record<string, string>;
  genuineness_accepted: boolean;
}

interface ListingStep3VerifyProps {
  archetype?: "business" | "freelancer_pro" | "branch";
  countryConfig: CountryConfig;
  state: Step3State;
  onChange: (patch: Partial<Step3State>) => void;
}

export function ListingStep3Verify({ archetype = "business", countryConfig, state, onChange }: ListingStep3VerifyProps) {
  const [photoCategory, setPhotoCategory] = useState<PhotoCategory>("storefront_exterior");
  const [photoCaption, setPhotoCaption] = useState("");
  const [proofType, setProofType] = useState<BusinessProofType>("business_registration");
  const [proofTitle, setProofTitle] = useState("");
  const [proofAuthority, setProofAuthority] = useState("");
  const [proofRef, setProofRef] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofPublic, setProofPublic] = useState(true);
  const [proofFile, setProofFile] = useState<File | undefined>(undefined);

  const [itemDraft, setItemDraft] = useState<DraftStoreItem>({
    title: "",
    price_amount: "",
    currency: countryConfig.currency,
    unit: "unit",
    moq: "1",
    trade_mode: "both",
    delivery_time: "",
    warranty_note: "",
  });

  const attachQuickRegProof = (label: string, proof_type: BusinessProofType, file?: File) => {
    if (!file) return;
    const entry: DraftProof = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      proof_type,
      title: label,
      issuing_authority: countryConfig.primaryRegistryAuthority,
      reference_number: "",
      notes: "",
      external_url: "",
      is_public_on_site: true,
      file,
    };
    onChange({ proofs: [...state.proofs, entry] });
  };

  const handlePhotoFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 50 - state.photos.length);
    const picked = Array.from(files).slice(0, remaining);
    const next: DraftPhoto[] = picked.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
      category: photoCategory,
      caption: photoCaption.trim(),
      is_cover: state.photos.length === 0 && idx === 0,
    }));
    onChange({ photos: [...state.photos, ...next] });
    setPhotoCaption("");
  };

  const addProof = () => {
    if (!proofTitle.trim()) return;
    const entry: DraftProof = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      proof_type: proofType,
      title: proofTitle.trim(),
      issuing_authority: proofAuthority.trim(),
      reference_number: proofRef.trim(),
      notes: "",
      external_url: proofUrl.trim(),
      is_public_on_site: proofPublic,
      file: proofFile,
    };
    onChange({ proofs: [...state.proofs, entry] });
    setProofTitle("");
    setProofAuthority("");
    setProofRef("");
    setProofUrl("");
    setProofFile(undefined);
  };

  const addStoreItem = () => {
    if (!itemDraft.title.trim() || state.store_items.length >= 10) return;
    onChange({
      store_items: [
        ...state.store_items,
        { ...itemDraft, title: itemDraft.title.trim(), currency: itemDraft.currency || countryConfig.currency },
      ],
    });
    setItemDraft({
      title: "",
      price_amount: "",
      currency: countryConfig.currency,
      unit: "unit",
      moq: "1",
      trade_mode: "both",
      delivery_time: "",
      warranty_note: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Country-Specific Public Commercial IDs */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-gold">
            <ShieldCheck className="w-4 h-4" />
            {countryConfig.name} Public Commercial Verification IDs (Optional — Boosts Trust Badge)
          </div>
          <span className="text-[11px] text-ink-dim">Zero personal IDs · Public business numbers only</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {countryConfig.registryFields.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-medium text-ink-dim mb-1">{field.label}</label>
              {field.options ? (
                <select
                  value={state.country_verification[field.key] || ""}
                  onChange={(e) =>
                    onChange({
                      country_verification: { ...state.country_verification, [field.key]: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-sm text-ink"
                >
                  <option value="">Select…</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={state.country_verification[field.key] || ""}
                  onChange={(e) =>
                    onChange({
                      country_verification: { ...state.country_verification, [field.key]: e.target.value },
                    })
                  }
                  placeholder={field.placeholder}
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-sm text-ink"
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gold/45 bg-gold/10 text-gold text-xs font-semibold cursor-pointer hover:bg-gold/20">
            <Upload className="w-3.5 h-3.5" />
            Attach {countryConfig.name} Registration Certificate (Photo / PDF)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) =>
                attachQuickRegProof(
                  `${countryConfig.primaryRegistryAuthority} Registration Certificate`,
                  "business_registration",
                  e.target.files?.[0],
                )
              }
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer hover:bg-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            Upload Labour Licence / Shop Act Proof (Photo / PDF)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) =>
                attachQuickRegProof(
                  `${countryConfig.code === "IN" ? "Labour Licence / Shop & Establishment Act" : "Employer / Premises Labour Permit"}`,
                  "labour_licence",
                  e.target.files?.[0],
                )
              }
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface text-ink text-xs font-semibold cursor-pointer hover:border-gold/50">
            <FileCheck2 className="w-3.5 h-3.5 text-gold" />
            Upload Council / Clinical / Factory Licence
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) =>
                attachQuickRegProof(
                  "Professional Council / Clinical / Factory Statutory Licence",
                  "factory_industrial_licence",
                  e.target.files?.[0],
                )
              }
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface text-ink text-xs font-semibold cursor-pointer hover:border-gold/50">
            <Camera className="w-3.5 h-3.5 text-gold" />
            Upload Storefront Signboard Proof Photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                attachQuickRegProof(
                  "Storefront Exterior Signboard Proof (At Pinned Location)",
                  "storefront_signboard_photo",
                  e.target.files?.[0],
                )
              }
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* 2. Photos Uploader (Up to 50 Photos — Add Now + Anytime Later) */}
      <div className="p-4 rounded-2xl border border-gold/30 bg-gold/5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Camera className="w-4 h-4 text-gold" />
            Business & Work Photos — Add Now or Anytime Later (Up to 50 Photos)
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gold/15 text-gold border border-gold/30">
            {state.photos.length} / 50 photos
          </span>
        </div>
        <p className="text-xs text-ink-dim">
          Upload shopfront exterior, office/factory, products, portfolio work, team, or awards (JPG/PNG/WEBP, max 5 MB each; EXIF GPS stripped automatically). You can always add up to <strong>50 photos</strong> later directly on your Business Website.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <select
            value={photoCategory}
            onChange={(e) => setPhotoCategory(e.target.value as PhotoCategory)}
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          >
            {PHOTO_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <input
            value={photoCaption}
            onChange={(e) => setPhotoCaption(e.target.value)}
            placeholder="Optional photo caption…"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gold text-black text-xs font-semibold cursor-pointer hover:opacity-90 transition">
            <Upload className="w-3.5 h-3.5" />
            Choose Photos ({50 - state.photos.length} left)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={state.photos.length >= 50}
              onChange={(e) => handlePhotoFiles(e.target.files)}
              className="hidden"
            />
          </label>
        </div>

        {state.photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 pt-1">
            {state.photos.map((ph) => (
              <div key={ph.id} className="relative group rounded-xl overflow-hidden border border-border bg-surface">
                <img src={ph.previewUrl} alt={ph.caption || ph.category} className="w-full h-24 object-cover" />
                <div className="p-1.5 text-[10px] text-ink-dim truncate">
                  {ph.is_cover ? "★ Cover · " : ""}
                  {PHOTO_CATEGORY_OPTIONS.find((c) => c.value === ph.category)?.label || ph.category}
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ photos: state.photos.filter((p) => p.id !== ph.id) })}
                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/75 text-white hover:bg-red-600 cursor-pointer"
                  aria-label="Remove photo"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Business Proofs of Any Kind */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <FileCheck2 className="w-4 h-4 text-gold" />
            {archetype === "freelancer_pro"
              ? "Proof of Work & Practice Credentials (Required for Individuals) *"
              : "Business Proofs of Any Kind (Licenses, Certificates, Storefront Signboard, Brochures)"}
          </div>
          <span className="text-[11px] text-ink-dim">{state.proofs.length} attached</span>
        </div>
        {archetype === "freelancer_pro" && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            <strong>Mandatory for Individual Practitioners &amp; Freelancers:</strong> Attach at least one proof of work below (certificate, client portfolio link, practice license ID, or completed-work sample) so Chanikya Admin can verify your credentials.
          </div>
        )}
        <p className="text-xs text-ink-dim">
          Attach any proof (Image or PDF up to 10 MB, or external portfolio/registry URL). Please redact personal IDs or bank account numbers before uploading.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <select
            value={proofType}
            onChange={(e) => setProofType(e.target.value as BusinessProofType)}
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          >
            {PROOF_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <input
            value={proofTitle}
            onChange={(e) => setProofTitle(e.target.value)}
            placeholder="Proof title (e.g. ISO 9001 Certificate / Shopfront Signboard)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            value={proofAuthority}
            onChange={(e) => setProofAuthority(e.target.value)}
            placeholder="Issuing Authority (e.g. GSTN, DED Dubai, ICAI, TUV)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            value={proofRef}
            onChange={(e) => setProofRef(e.target.value)}
            placeholder="Public Certificate / License Ref # (optional)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            value={proofUrl}
            onChange={(e) => setProofUrl(e.target.value)}
            placeholder="Or official verification URL (https://…)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <div className="flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface text-xs text-ink cursor-pointer hover:border-gold/50 truncate">
              <Upload className="w-3.5 h-3.5 text-gold shrink-0" />
              <span className="truncate">{proofFile ? proofFile.name : "Attach PDF / Image"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setProofFile(e.target.files?.[0])}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={addProof}
              className="px-3.5 py-2 rounded-xl bg-gold text-black text-xs font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Proof
            </button>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-ink-dim cursor-pointer">
          <input
            type="checkbox"
            checked={proofPublic}
            onChange={(e) => setProofPublic(e.target.checked)}
            className="accent-amber-500"
          />
          Showcase this certificate/proof publicly on my Business Website (uncheck to keep for verification review only)
        </label>

        {state.proofs.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {state.proofs.map((pr) => (
              <div key={pr.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-border text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-ink">{pr.title}</span>
                  {pr.issuing_authority && <span className="text-ink-dim"> · {pr.issuing_authority}</span>}
                  {pr.file && <span className="text-gold ml-1.5">[{pr.file.name}]</span>}
                  <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-ink-dim">
                    {pr.is_public_on_site ? "Public Badge" : "Verification Only"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ proofs: state.proofs.filter((x) => x.id !== pr.id) })}
                  className="text-ink-dim hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Starter Online Storefront Items WITH Product Photos */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Store className="w-4 h-4 text-gold" />
            Starter Products &amp; Services WITH Photos (Optional — Add More Anytime)
          </div>
          <span className="text-[11px] text-ink-dim">{state.store_items.length} / 10 starter items</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
          <input
            value={itemDraft.title}
            onChange={(e) => setItemDraft({ ...itemDraft, title: e.target.value })}
            placeholder="Product or service name *"
            className="md:col-span-2 px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            type="number"
            min={0}
            value={itemDraft.price_amount}
            onChange={(e) => setItemDraft({ ...itemDraft, price_amount: e.target.value })}
            placeholder={`Price (${countryConfig.currency})`}
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            value={itemDraft.unit}
            onChange={(e) => setItemDraft({ ...itemDraft, unit: e.target.value })}
            placeholder="Unit (pcs/visit/kg)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <select
            value={itemDraft.trade_mode}
            onChange={(e) => setItemDraft({ ...itemDraft, trade_mode: e.target.value as "both" | "b2b" | "b2c" })}
            className="px-2.5 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          >
            <option value="both">B2B + B2C</option>
            <option value="b2b">B2B Bulk</option>
            <option value="b2c">B2C Retail</option>
          </select>
          <label className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-gold/45 bg-gold/10 text-gold text-xs font-semibold cursor-pointer truncate">
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{itemDraft.photoFile ? "Photo Ready" : "Product Photo"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setItemDraft({ ...itemDraft, photoFile: f, photoPreview: URL.createObjectURL(f) });
              }}
              className="hidden"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            value={itemDraft.delivery_time || ""}
            onChange={(e) => setItemDraft({ ...itemDraft, delivery_time: e.target.value })}
            placeholder="Delivery / Appointment time (e.g. Same-day / 3 days)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <input
            value={itemDraft.warranty_note || ""}
            onChange={(e) => setItemDraft({ ...itemDraft, warranty_note: e.target.value })}
            placeholder="Warranty / Quality assurance note (optional)"
            className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
          />
          <button
            type="button"
            onClick={addStoreItem}
            className="px-3 py-2 rounded-xl bg-gold text-black text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Product / Service
          </button>
        </div>
        {state.store_items.map((it, idx) => (
          <div key={idx} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-border text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {it.photoPreview && (
                <img src={it.photoPreview} alt={it.title} className="w-9 h-9 rounded-lg object-cover border border-border shrink-0" />
              )}
              <div className="truncate">
                <strong className="text-ink">{it.title}</strong>
                {it.price_amount && (
                  <span className="text-gold ml-2">
                    {it.currency} {it.price_amount} / {it.unit}
                  </span>
                )}
                {it.delivery_time && <span className="text-ink-dim ml-2">· {it.delivery_time}</span>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ store_items: state.store_items.filter((_, i) => i !== idx) })}
              className="text-ink-dim hover:text-red-500 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* 5. Connected Social Profiles */}
      <div className="p-4 rounded-2xl border border-border bg-surface-2/40 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Globe className="w-4 h-4 text-gold" />
          Connected Social & Portfolio Links (Optional)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {[
            { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/…" },
            { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/…" },
            { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@…" },
            { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/…" },
            { key: "github", label: "GitHub / Portfolio", placeholder: "https://github.com/…" },
          ].map((soc) => (
            <input
              key={soc.key}
              value={state.social_links[soc.key] || ""}
              onChange={(e) =>
                onChange({ social_links: { ...state.social_links, [soc.key]: e.target.value } })
              }
              placeholder={`${soc.label}: ${soc.placeholder}`}
              className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
            />
          ))}
        </div>
      </div>

      {/* 6. Mandatory Genuineness Declaration */}
      <label className="flex items-start gap-3 p-4 rounded-2xl border-2 border-gold/45 bg-gold/10 cursor-pointer">
        <input
          type="checkbox"
          checked={state.genuineness_accepted}
          onChange={(e) => onChange({ genuineness_accepted: e.target.checked })}
          className="mt-1 w-4 h-4 accent-amber-500 shrink-0"
        />
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <CheckCircle2 className="w-4 h-4 text-gold" />
            Mandatory Genuineness Declaration *
          </div>
          <p className="text-xs text-ink-dim leading-relaxed">
            I certify that I own or manage this business/practice, that it is legally active, that all location pins, photos, proofs, contact details, and pricing are genuine, and that I have not entered any personal government ID (PAN, Aadhaar, SSN, TFN, Emirates ID, passport) or bank/card details.
          </p>
        </div>
      </label>
    </div>
  );
}
