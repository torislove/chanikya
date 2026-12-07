import { useState } from "react";
import { Check, LayoutTemplate, Palette, Save, Sparkles, Type, X } from "lucide-react";
import { api } from "../../api/client";
import type { BusinessSiteProfile, WebsiteTemplateKey } from "../../types";
import {
  ACCENT_THEMES,
  FONT_PRESETS,
  type FontPresetKey,
  SHOWCASE_STYLES,
  type ShowcaseStyleKey,
  WEBSITE_TEMPLATES,
} from "./templateConfigs";
import { CustomDomainCard } from "./CustomDomainCard";

interface WebsiteStudioBarProps {
  profile: BusinessSiteProfile;
  canManage: boolean;
  onUpdated: (next: BusinessSiteProfile) => void;
  onClose: () => void;
}

const SECTION_KEYS = [
  { key: "show_trust_qr", label: "Trust Meter & Counter QR" },
  { key: "show_map", label: "OSM Location Map" },
  { key: "show_gallery", label: "50-Photo Gallery" },
  { key: "show_proofs", label: "Verified Proofs Wall" },
  { key: "show_store", label: "Online Store & Catalog" },
  { key: "show_sabha", label: "Chanikya Sabha Posts" },
] as const;

export function WebsiteStudioBar({ profile, canManage, onUpdated, onClose }: WebsiteStudioBarProps) {
  const initialCfg = (profile.studio_config || {}) as Record<string, unknown>;
  const [templateKey, setTemplateKey] = useState<WebsiteTemplateKey>(profile.template_key || "modern_classic");
  const [accent, setAccent] = useState<"gold" | "emerald" | "slate" | "monochrome">(profile.brand_accent || "gold");
  const [fontPreset, setFontPreset] = useState<FontPresetKey>((initialCfg.font_preset as FontPresetKey) || "signature");
  const [showcaseStyle, setShowcaseStyle] = useState<ShowcaseStyleKey>((initialCfg.showcase_style as ShowcaseStyleKey) || "lookbook");
  const [ctaLabel, setCtaLabel] = useState(profile.primary_cta_label || "");
  const [tagline, setTagline] = useState(profile.tagline || "");
  const [announcement, setAnnouncement] = useState(String(initialCfg.announcement_banner || ""));
  const [sections, setSections] = useState<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    for (const s of SECTION_KEYS) {
      out[s.key] = initialCfg[s.key] !== false;
    }
    return out;
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSave = async () => {
    const nextStudioConfig = {
      ...initialCfg,
      ...sections,
      font_preset: fontPreset,
      showcase_style: showcaseStyle,
      announcement_banner: announcement.trim() || undefined,
    };
    if (!canManage) {
      onUpdated({
        ...profile,
        template_key: templateKey,
        brand_accent: accent,
        primary_cta_label: ctaLabel.trim() || null,
        tagline: tagline.trim() || null,
        studio_config: nextStudioConfig,
      });
      setMsg("Live preview applied! Create or manage your own listing to publish permanently.");
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await api.updateSiteStudio(profile.slug, {
        template_key: templateKey,
        brand_accent: accent,
        primary_cta_label: ctaLabel.trim() || null,
        tagline: tagline.trim() || null,
        studio_config: nextStudioConfig,
      });
      onUpdated(res.profile);
      setMsg(res.detail);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save studio changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border-2 border-gold/60 bg-surface p-5 space-y-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-gold" />
          <h2 className="font-heading text-sm font-bold text-ink">
            Chanikya Website Studio — 1-Click Category Templates &amp; Live Customizer
          </h2>
        </div>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-ink-dim cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 1. 6 Category-Tailored Templates */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-gold uppercase tracking-wider">
          <LayoutTemplate className="w-3.5 h-3.5" /> Choose Industry Website Template
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {WEBSITE_TEMPLATES.map((tpl) => {
            const active = templateKey === tpl.key;
            return (
              <button
                key={tpl.key}
                type="button"
                onClick={() => {
                  setTemplateKey(tpl.key);
                  if (!ctaLabel.trim()) setCtaLabel(tpl.defaultCta);
                }}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active ? "border-gold bg-gold/10 shadow-sm" : "border-border bg-surface-2 hover:border-gold/40"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-ink">{tpl.name}</span>
                  {active && <Check className="w-3.5 h-3.5 text-gold shrink-0" />}
                </div>
                <div className="text-[11px] text-ink-dim mt-0.5 leading-snug">{tpl.bestFor}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Brand Accent + Headline + Announcement */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="flex items-center gap-1 text-xs font-medium text-ink-dim mb-1.5">
            <Palette className="w-3.5 h-3.5 text-gold" /> Brand Accent
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ACCENT_THEMES) as Array<keyof typeof ACCENT_THEMES>).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setAccent(k)}
                className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                  accent === k ? "border-gold bg-gold/15 text-gold font-semibold" : "border-border bg-surface-2 text-ink-dim"
                }`}
              >
                {ACCENT_THEMES[k].label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Primary Action Button Label</label>
          <input
            value={ctaLabel}
            onChange={(e) => setCtaLabel(e.target.value)}
            placeholder="e.g. Book Clinic Appointment / Request Bulk RFQ"
            className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-dim mb-1">Top Announcement Strip (Optional)</label>
          <input
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            placeholder="e.g. Open Sunday 10 AM · Free Bulk Samples Available"
            className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs text-ink"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-ink-dim mb-1">Website Tagline</label>
        <input
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Your sharp one-line value proposition…"
          className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs text-ink"
        />
      </div>

      {/* 3. Brand Typography Studio & Default Store Container Style */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gold uppercase tracking-wider">
            <Type className="w-3.5 h-3.5" /> Website Font Style
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FONT_PRESETS.map((fp) => (
              <button
                key={fp.key}
                type="button"
                onClick={() => setFontPreset(fp.key)}
                title={fp.bestFor}
                className={`px-3 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                  fontPreset === fp.key ? "border-gold bg-gold/15 text-ink" : "border-border bg-surface-2 text-ink-dim"
                }`}
              >
                <div className="text-xs font-bold">{fp.name}</div>
                <div className="text-[10px] opacity-80">{fp.sample}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gold uppercase tracking-wider">
            <LayoutTemplate className="w-3.5 h-3.5" /> Default Product Showcase Container
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SHOWCASE_STYLES.map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setShowcaseStyle(st.key)}
                title={st.summary}
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                  showcaseStyle === st.key ? "border-gold bg-gold text-black" : "border-border bg-surface-2 text-ink-dim"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Section Visibility Toggles */}
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-ink-dim">Visible Website Sections</div>
        <div className="flex flex-wrap gap-2">
          {SECTION_KEYS.map((s) => (
            <label
              key={s.key}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface-2 text-xs text-ink cursor-pointer"
            >
              <input
                type="checkbox"
                checked={sections[s.key] !== false}
                onChange={(e) => setSections((prev) => ({ ...prev, [s.key]: e.target.checked }))}
                className="accent-amber-500"
              />
              {s.label}
            </label>
          ))}
        </div>
      </div>

      {/* 4. Custom Domain Search, Pro Email & Cloudflare for SaaS Connect */}
      <CustomDomainCard
        profile={profile}
        canManage={canManage}
        onUpdated={(patch) => onUpdated({ ...profile, ...patch })}
      />

      {msg && <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{msg}</div>}
      {err && <div className="text-xs font-medium text-red-500">{err}</div>}

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full border border-border text-xs font-semibold text-ink-dim cursor-pointer"
        >
          Close
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gold text-black text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Publishing…" : canManage ? "Publish Live Website Design" : "Apply Live Template Preview"}
        </button>
      </div>
    </section>
  );
}
