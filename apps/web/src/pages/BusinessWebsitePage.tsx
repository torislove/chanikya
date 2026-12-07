import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { getCountryConfig } from "../components/listing/countryConfigs";
import { PinDropMap } from "../components/listing/PinDropMap";
import { SiteGalleryAndProofs } from "../components/listing/SiteGalleryAndProofs";
import { SiteTrustAndQrCard } from "../components/listing/SiteTrustAndQrCard";
import type {
  BusinessPhoto,
  BusinessPost,
  BusinessProof,
  BusinessSiteProfile,
  PhotoQuota,
  StoreItem,
} from "../types";

export function BusinessWebsitePage({ slug }: { slug: string }) {
  const { navigate } = useAppState();
  const [profile, setProfile] = useState<BusinessSiteProfile | null>(null);
  const [items, setItems] = useState<StoreItem[]>([]);
  const [photos, setPhotos] = useState<BusinessPhoto[]>([]);
  const [photoQuota, setPhotoQuota] = useState<PhotoQuota>({ count: 0, max_allowed: 50, remaining: 50 });
  const [proofs, setProofs] = useState<BusinessProof[]>([]);
  const [posts, setPosts] = useState<BusinessPost[]>([]);
  const [groups, setGroups] = useState<Array<{ slug: string; name: string; industry: string; city: string; country: string; role: string }>>([]);
  const [embedScript, setEmbedScript] = useState("");
  const [inquiriesCount, setInquiriesCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemPhoto, setNewItemPhoto] = useState<File | undefined>(undefined);
  const [inquiryItem, setInquiryItem] = useState<StoreItem | null>(null);
  const [showGeneralInquiry, setShowGeneralInquiry] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const loadSite = useCallback(() => {
    api
      .getSite(slug)
      .then((res) => {
        setProfile(res.profile);
        setItems(res.items);
        setPhotos(res.photos || []);
        setPhotoQuota(res.photo_quota || { count: res.photos?.length || 0, max_allowed: 50, remaining: 50 - (res.photos?.length || 0) });
        setProofs(res.proofs || []);
        setPosts(res.posts);
        setGroups(res.groups);
        setEmbedScript(res.embed_script);
        setInquiriesCount(res.inquiries_count);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Business website not found."));
  }, [slug]);

  useEffect(() => {
    loadSite();
  }, [loadSite]);

  const handleAddItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionMsg(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.addStoreItem(slug, {
        title: String(fd.get("title") || "").trim(),
        description: String(fd.get("description") || "").trim() || null,
        category: String(fd.get("category") || "").trim() || null,
        price_amount: fd.get("price_amount") ? Number(fd.get("price_amount")) : null,
        currency: String(fd.get("currency") || "INR").trim().toUpperCase(),
        unit: String(fd.get("unit") || "unit").trim(),
        moq: Number(fd.get("moq") || 1),
        trade_mode: String(fd.get("trade_mode") || "both"),
        delivery_time: String(fd.get("delivery_time") || "").trim() || null,
        warranty_note: String(fd.get("warranty_note") || "").trim() || null,
      });
      if (newItemPhoto && res.item?.id) {
        await api.uploadStoreItemPhoto(slug, res.item.id, newItemPhoto);
      }
      setActionMsg(res.detail);
      setShowAddItem(false);
      setNewItemPhoto(undefined);
      e.currentTarget.reset();
      loadSite();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Could not add item.");
    }
  };

  const handleQuickItemPhoto = async (itemId: string, file?: File) => {
    if (!file) return;
    setActionMsg(null);
    try {
      const res = await api.uploadStoreItemPhoto(slug, itemId, file);
      setActionMsg(res.detail);
      loadSite();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Could not upload product photo.");
    }
  };

  const handleSendInquiry = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionMsg(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.sendInquiry(slug, {
        item_id: inquiryItem?.id || null,
        buyer_name: String(fd.get("buyer_name") || "").trim(),
        buyer_contact: String(fd.get("buyer_contact") || "").trim(),
        quantity: Number(fd.get("quantity") || 1),
        inquiry_type: String(fd.get("inquiry_type") || "b2b_quote"),
        message: String(fd.get("message") || "").trim(),
      });
      setActionMsg(res.detail);
      setInquiryItem(null);
      setShowGeneralInquiry(false);
      loadSite();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Could not send inquiry.");
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-3">
        <button type="button" onClick={() => navigate("/sites")} className="inline-flex items-center gap-1.5 text-xs text-[var(--brand-gold)] cursor-pointer">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Business Websites
        </button>
        <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-4 text-xs text-[var(--bad)]">{error}</div>
      </div>
    );
  }

  if (!profile) {
    return <div className="mx-auto max-w-4xl px-4 py-10 text-center text-xs text-[var(--ink-muted)]">Loading website…</div>;
  }

  const waDigits = (profile.whatsapp || profile.phone || "").replace(/[^0-9]/g, "");
  const waHref = waDigits ? `https://wa.me/${waDigits}` : null;
  const coverPhoto = photos.find((p) => p.is_cover) || photos[0] || null;
  const countryCfg = getCountryConfig(profile.country);
  const ext = (profile.extended_details || {}) as Record<string, unknown>;
  const countryVer = (profile.country_verification || {}) as Record<string, unknown>;
  const socialLinks = (profile.social_links || {}) as Record<string, string>;
  const certs = Array.isArray(ext.certifications) ? (ext.certifications as string[]) : [];
  const skills = Array.isArray(ext.skills) ? (ext.skills as string[]) : [];
  const portfolio = Array.isArray(ext.portfolio)
    ? (ext.portfolio as Array<{ title: string; outcome?: string; url?: string }>)
    : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <button type="button" onClick={() => navigate("/sites")} className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer">
        <ArrowLeft className="h-3.5 w-3.5" /> All Websites &amp; Stores
      </button>

      {/* Hosted Website Hero */}
      <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] overflow-hidden">
        {coverPhoto && (
          <div className="h-44 sm:h-56 w-full overflow-hidden border-b border-[var(--border-subtle)] bg-black">
            <img src={coverPhoto.image_url} alt={profile.trade_name} className="w-full h-full object-cover" />
          </div>
        )}
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 flex-wrap">
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[var(--brand-gold)]">
                  {(profile.entity_archetype || "business").replaceAll("_", " ")} · {profile.category}
                </span>
                <VerificationBadge level={profile.verification_level} />
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ok)]">
                  <ShieldCheck className="h-3 w-3" /> Genuine Pledge Signed
                </span>
                {profile.phone_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ok)]">
                    <CheckCircle2 className="h-3 w-3" /> Mobile Verified
                  </span>
                )}
                {profile.email_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ok)]">
                    <CheckCircle2 className="h-3 w-3" /> Email Verified
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {profile.logo_url && (
                  <img
                    src={profile.logo_url}
                    alt={`${profile.trade_name} logo`}
                    className="w-12 h-12 rounded-xl object-cover border border-[var(--border-gold)] shrink-0"
                  />
                )}
                <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
                  {profile.trade_name}
                  {profile.bilingual_name && (
                    <span className="block sm:inline sm:ml-3 text-base font-medium text-[var(--brand-gold)]">
                      {profile.bilingual_name}
                    </span>
                  )}
                </h1>
              </div>
              {profile.tagline && <p className="text-sm text-[var(--ink-secondary)]">{profile.tagline}</p>}
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
                  {[profile.address_line, profile.landmark, profile.suburb, profile.city, profile.state_region, profile.postcode, formatCountry(profile.country)]
                    .filter(Boolean)
                    .join(", ")}
                </span>
                {profile.year_established && <span>Est. {profile.year_established}</span>}
                {profile.operating_hours?.schedule && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {profile.operating_hours.schedule}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ok)] px-4 py-2 text-xs font-semibold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Direct
                </a>
              )}
              {profile.phone && (
                <a
                  href={`tel:${profile.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold"
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setInquiryItem(null);
                  setShowGeneralInquiry(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" /> Request Quote
              </button>
            </div>
          </div>

          {profile.about && <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{profile.about}</p>}

          {/* Public Country Verification Pills + Extended Role Specs */}
          {(Object.keys(countryVer).length > 0 || certs.length > 0 || skills.length > 0 || Boolean(ext.moq) || Boolean(ext.parent_company)) && (
            <div className="grid gap-3 md:grid-cols-2 pt-2">
              {(Object.keys(countryVer).length > 0 || certs.length > 0) && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--brand-gold)]">
                    <Award className="h-3.5 w-3.5" /> Commercial Registry &amp; Certifications
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(countryVer).map(([k, v]) => (
                      <span key={k} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--ink-primary)]">
                        {k.replaceAll("_", " ").toUpperCase()}: {String(v)}
                      </span>
                    ))}
                    {certs.map((c) => (
                      <span key={c} className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-gold)]">
                        ✓ {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(Boolean(ext.moq) || Boolean(ext.monthly_capacity) || skills.length > 0 || Boolean(ext.parent_company)) && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1.5 text-xs">
                  <div className="font-bold text-[var(--ink-primary)]">Operational &amp; Capability Profile</div>
                  {typeof ext.moq === "string" && <div><strong>MOQ:</strong> {ext.moq} {typeof ext.lead_time === "string" ? `· Lead time: ${ext.lead_time}` : ""}</div>}
                  {typeof ext.monthly_capacity === "string" && <div><strong>Capacity:</strong> {ext.monthly_capacity}</div>}
                  {typeof ext.starting_rate === "string" && <div><strong>Starting Rate:</strong> {ext.starting_rate} {String(ext.rate_unit || "")} · {String(ext.availability || "")}</div>}
                  {typeof ext.parent_company === "string" && <div><strong>Parent HQ:</strong> {ext.parent_company} ({String(ext.branch_role || "Branch")})</div>}
                  {skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {skills.map((s) => (
                        <span key={s} className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">{s}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {portfolio.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
              <div className="text-xs font-bold text-[var(--ink-primary)]">Proof-of-Work Portfolio</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {portfolio.map((p, i) => (
                  <div key={i} className="text-xs p-2 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
                    <div className="font-semibold text-[var(--ink-primary)]">{p.title}</div>
                    {p.outcome && <div className="text-[11px] text-[var(--ink-muted)]">{p.outcome}</div>}
                    {p.url && (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[var(--brand-gold)] hover:underline">
                        View Project ↗
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-muted)]">
            {profile.email && (
              <a href={`mailto:${profile.email}`} className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)]">
                <Mail className="h-3.5 w-3.5" /> {profile.email}
              </a>
            )}
            {profile.external_website && (
              <a href={profile.external_website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--brand-gold)] hover:underline">
                Official Website <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {Object.entries(socialLinks).map(([net, url]) => (
              <a key={net} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 capitalize hover:text-[var(--brand-gold)]">
                <Globe className="h-3 w-3" /> {net}
              </a>
            ))}
            {profile.payment_methods && profile.payment_methods.length > 0 && (
              <span>Payments: {profile.payment_methods.join(" · ")}</span>
            )}
            <span className="ml-auto font-mono-tabular">{inquiriesCount} direct inquiries</span>
          </div>
        </div>
      </section>

      {actionMsg && (
        <div className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] px-4 py-3 text-xs font-medium text-[var(--ok)]">
          {actionMsg}
        </div>
      )}

      {/* Direct Order / B2B Quote Inquiry Form */}
      {(inquiryItem || showGeneralInquiry) && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold">
              {inquiryItem ? `Order / Quote for: ${inquiryItem.title}` : `Send Direct Inquiry to ${profile.trade_name}`}
            </h2>
            <button type="button" onClick={() => { setInquiryItem(null); setShowGeneralInquiry(false); }} className="text-xs text-[var(--ink-muted)] hover:underline cursor-pointer">
              Cancel
            </button>
          </div>
          <form onSubmit={handleSendInquiry} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <input name="buyer_name" required placeholder="Your Name / Company *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="buyer_contact" required placeholder="Phone, WhatsApp, or Email *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="quantity" type="number" min={1} defaultValue={inquiryItem?.moq || 1} placeholder="Qty" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <select name="inquiry_type" defaultValue={inquiryItem?.trade_mode === "b2c" ? "order" : "b2b_quote"} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                <option value="order">Direct Order (B2C)</option>
                <option value="b2b_quote">B2B Bulk Quote (RFQ)</option>
                <option value="general">General Inquiry</option>
              </select>
            </div>
            <textarea name="message" required minLength={5} rows={2} placeholder="Specify delivery city, requirements, or preferred schedule…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <button type="submit" className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Send Directly (Zero Commission)
            </button>
          </form>
        </section>
      )}

      {/* Organic Trust Meter (0–100%) + Printable Digital Visiting Card & QR */}
      <SiteTrustAndQrCard profile={profile} photos={photos} proofs={proofs} items={items} />

      {/* Exact Location Map Card */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
        <PinDropMap
          lat={profile.lat ?? null}
          lon={profile.lon ?? null}
          defaultCenter={countryCfg.mapCenter}
          defaultZoom={11}
          readOnly
          heightClass="h-56"
          label={`Exact Location — ${[profile.address_line, profile.landmark, profile.city, formatCountry(profile.country)].filter(Boolean).join(", ")}`}
        />
      </section>

      {/* 50-Photo Business Gallery & Business Proofs of Any Kind */}
      <SiteGalleryAndProofs
        slug={profile.slug}
        photos={photos}
        photoQuota={photoQuota}
        proofs={proofs}
        onRefresh={loadSite}
      />

      {/* Online Storefront Catalog */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-heading text-base font-bold">
            <Store className="h-4 w-4 text-[var(--brand-gold)]" /> Online Store &amp; Services ({items.length})
          </div>
          <button
            type="button"
            onClick={() => setShowAddItem(!showAddItem)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product / Service
          </button>
        </div>

        {showAddItem && (
          <form onSubmit={handleAddItem} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input name="title" required placeholder="Product or Service Title *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="category" placeholder="Category (e.g. Bulk Boxes, Consultation)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <select name="trade_mode" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                <option value="both">Both B2B &amp; B2C</option>
                <option value="b2b">B2B Wholesale</option>
                <option value="b2c">B2C Retail / Local</option>
              </select>
              <input name="price_amount" type="number" step="0.01" min={0} placeholder="Price (leave empty for Quote)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="currency" maxLength={3} defaultValue={countryCfg.currency} placeholder="Currency" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
              <div className="grid grid-cols-2 gap-2">
                <input name="unit" defaultValue="unit" placeholder="Unit" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
                <input name="moq" type="number" min={1} defaultValue={1} placeholder="Min Qty" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              </div>
              <input name="delivery_time" placeholder="Delivery / Appointment time (e.g. Same-day)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="warranty_note" placeholder="Warranty / Quality note (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--brand-gold)] cursor-pointer truncate">
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{newItemPhoto ? newItemPhoto.name : "Attach Product Photo"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setNewItemPhoto(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>
            <textarea name="description" rows={2} placeholder="Specifications, delivery time, warranty, or service inclusions…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <button type="submit" className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              Publish Product &amp; Photo to Storefront
            </button>
          </form>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => {
            const itemPriceText =
              item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}/${item.unit}` : "Quote";
            const itemWaHref = waDigits
              ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${profile.trade_name}, I saw "${item.title}" (${itemPriceText}) on your Chanikya Store.`)}`
              : null;
            return (
              <div key={item.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden">
                {item.image_url && (
                  <img src={item.image_url} alt={item.title} className="w-full h-40 object-cover border-b border-[var(--border-subtle)]" loading="lazy" />
                )}
                <div className="p-4 flex flex-col justify-between gap-3 flex-1">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{item.title}</h3>
                      <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--brand-gold)] shrink-0">
                        {item.trade_mode}
                      </span>
                    </div>
                    {item.description && <p className="text-xs text-[var(--ink-secondary)]">{item.description}</p>}
                    {(item.delivery_time || item.warranty_note) && (
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {[item.delivery_time, item.warranty_note].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div>
                      <div className="font-mono-tabular text-sm font-bold text-[var(--ink-primary)]">
                        {item.price_amount != null ? `${item.currency} ${item.price_amount.toLocaleString()}` : "Request Quote"}
                        <span className="text-xs font-normal text-[var(--ink-muted)]"> / {item.unit}</span>
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">MOQ: {item.moq} {item.unit}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label title="Upload product photo (up to 5)" className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--border-gold)] hover:text-[var(--brand-gold)] cursor-pointer">
                        <Camera className="h-3 w-3" /> Photo
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => void handleQuickItemPhoto(item.id, e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                      {itemWaHref && (
                        <a href={itemWaHref} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[var(--ok)] px-3 py-1.5 text-xs font-semibold text-white">
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setInquiryItem(item)}
                        className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                      >
                        {item.trade_mode === "b2b" ? "B2B Quote" : "Order"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Company News & Updates + Groups + External Website Embed */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold">Company News &amp; Offers ({posts.length})</h2>
            <button type="button" onClick={() => navigate("/feed")} className="text-xs font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer">
              Open Social Feed →
            </button>
          </div>
          {posts.length ? (
            <div className="space-y-3">
              {posts.map((p) => (
                <div key={p.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--brand-gold)]">{p.post_type.replaceAll("_", " ")}</span>
                    {p.price_hint && <span className="font-mono-tabular text-xs font-semibold text-[var(--ok)]">{p.price_hint}</span>}
                  </div>
                  <div className="text-sm font-semibold">{p.title}</div>
                  <p className="text-xs text-[var(--ink-secondary)]">{p.body}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">No updates posted yet.</p>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-2.5">
            <div className="flex items-center gap-1.5 font-heading text-sm font-bold">
              <Code2 className="h-4 w-4 text-[var(--brand-gold)]" /> Embed on Your Own Website
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Connect your Chanikya Verified Badge, Online Store &amp; WhatsApp button directly on your existing website:
            </p>
            <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-2.5 font-mono-tabular text-[11px] text-[var(--ink-primary)]">
              {embedScript}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(embedScript).catch(() => undefined);
                setCopiedEmbed(true);
                window.setTimeout(() => setCopiedEmbed(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {copiedEmbed ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedEmbed ? "Copied Snippet" : "Copy Embed Code"}
            </button>
          </section>

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5">
            <div className="flex items-center gap-1.5 font-heading text-sm font-bold">
              <Users className="h-4 w-4 text-[var(--brand-gold)]" /> Community Groups ({groups.length})
            </div>
            {groups.length ? (
              <div className="space-y-2">
                {groups.map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => navigate(`/groups/${g.slug}`)}
                    className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left hover:border-[var(--border-gold)] cursor-pointer"
                  >
                    <div className="text-xs font-semibold">{g.name}</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">{g.industry} · {g.city}</div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">Not in any community group yet.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
