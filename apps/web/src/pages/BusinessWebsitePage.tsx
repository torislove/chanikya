import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { api } from "../api/client";
import { pitchesApi } from "../api/pitchesAndPrefill";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { getCountryConfig } from "../components/listing/countryConfigs";
import { PinDropMap } from "../components/listing/PinDropMap";
import { SiteGalleryAndProofs } from "../components/listing/SiteGalleryAndProofs";
import { StoreInquiryInbox } from "../components/StoreInquiryInbox";
import { SiteTrustAndQrCard } from "../components/listing/SiteTrustAndQrCard";
import { ProductShareModal } from "../components/site/ProductShareModal";
import { SiteStorefrontSection } from "../components/site/SiteStorefrontSection";
import { ACCENT_THEMES, getSubscriberId, getTemplateMeta } from "../components/site/templateConfigs";
import { WebsiteStudioBar } from "../components/site/WebsiteStudioBar";
import { AddToCircleModal } from "../components/sabha/CirclesPanel";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import type {
  BusinessPhoto,
  BusinessPost,
  BusinessProof,
  BusinessSiteProfile,
  ChanikyaCircle,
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
  const [canManage, setCanManage] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [inquiriesCount, setInquiriesCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [showStudio, setShowStudio] = useState(false);
  const [shareItem, setShareItem] = useState<StoreItem | null>(null);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [inquiryItem, setInquiryItem] = useState<StoreItem | null>(null);
  const [showGeneralInquiry, setShowGeneralInquiry] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [circles, setCircles] = useState<ChanikyaCircle[]>([]);
  const [showAddToCircle, setShowAddToCircle] = useState(false);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);

  const subscriberId = useMemo(() => getSubscriberId(), []);
  const highlightedItemId = useMemo(() => {
    const idx = window.location.hash.indexOf("?");
    if (idx === -1) return null;
    return new URLSearchParams(window.location.hash.slice(idx + 1)).get("item");
  }, []);

  const loadSite = useCallback((signal?: AbortSignal) => {
    api
      .getSite(slug, signal)
      .then((res) => {
        if (signal?.aborted) return;
        setCanManage(res.can_manage);
        setProfile(res.profile);
        setFollowerCount(res.profile.follower_count || 0);
        setItems(res.items);
        setPhotos(res.photos || []);
        setPhotoQuota(res.photo_quota || { count: res.photos?.length || 0, max_allowed: 50, remaining: 50 - (res.photos?.length || 0) });
        setProofs(res.proofs || []);
        setPosts(res.posts);
        setGroups(res.groups);
        setEmbedScript(res.embed_script);
        setInquiriesCount(res.inquiries_count);
      })
      .catch((err) => {
        if (!signal?.aborted) setError(err instanceof Error ? err.message : "Business website not found.");
      });
  }, [slug]);

  useEffect(() => {
    const controller = new AbortController();
    loadSite(controller.signal);
    void pitchesApi.trackSiteAction(slug, "view");
    api
      .getSabhaSubscriptions(subscriberId)
      .then((s) => setFollowing(s.followed_slugs.includes(slug.toLowerCase())))
      .catch(() => undefined);
    api.listCircles(subscriberId).then((res) => setCircles(res.circles)).catch(() => undefined);
    return () => controller.abort();
  }, [loadSite, slug, subscriberId]);

  const handleToggleFollow = async () => {
    try {
      const res = await api.toggleFollowBusiness(slug, subscriberId);
      setFollowing(res.following);
      setFollowerCount(res.follower_count);
      if (res.detail) setActionMsg(res.detail);
    } catch {
      // ignore
    }
  };

  const handleAddItem = async (fd: FormData, photo?: File) => {
    setActionMsg(null);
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
      if (photo && res.item?.id) {
        await api.uploadStoreItemPhoto(slug, res.item.id, photo);
      }
      setActionMsg(res.detail);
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
  const templateMeta = getTemplateMeta(profile.template_key);
  const accentTheme = ACCENT_THEMES[profile.brand_accent || "gold"] || ACCENT_THEMES.gold;
  const studioCfg = (profile.studio_config || {}) as Record<string, unknown>;
  const announcementBanner = typeof studioCfg.announcement_banner === "string" ? studioCfg.announcement_banner : "";
  const fontPreset = typeof studioCfg.font_preset === "string" ? studioCfg.font_preset : "signature";
  const primaryCta = profile.primary_cta_label || templateMeta.defaultCta;
  const ext = (profile.extended_details || {}) as Record<string, unknown>;
  const countryVer = (profile.country_verification || {}) as Record<string, unknown>;
  const socialLinks = (profile.social_links || {}) as Record<string, string>;
  const certs = Array.isArray(ext.certifications) ? (ext.certifications as string[]) : [];
  const skills = Array.isArray(ext.skills) ? (ext.skills as string[]) : [];
  const portfolio = Array.isArray(ext.portfolio)
    ? (ext.portfolio as Array<{ title: string; outcome?: string; url?: string }>)
    : [];

  return (
    <div className={`mx-auto max-w-5xl px-4 py-6 space-y-6 font-studio-${fontPreset}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => navigate("/sites")} className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer">
          <ArrowLeft className="h-3.5 w-3.5" /> All Websites &amp; Stores
        </button>
        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${accentTheme.badgeClass}`}>
            {templateMeta.name} Template
          </span>
          <button
            type="button"
            onClick={() => setShowStudio((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-gold)] hover:opacity-90 cursor-pointer"
          >
            <Palette className="h-3.5 w-3.5" /> {showStudio ? "Close Studio" : "Customize Website Studio"}
          </button>
        </div>
      </div>

      {showStudio && (
        <WebsiteStudioBar
          profile={profile}
          canManage={canManage}
          onUpdated={(next) => {
            setProfile(next);
            setActionMsg(canManage ? "Live website template & studio design published!" : "Template preview applied!");
          }}
          onClose={() => setShowStudio(false)}
        />
      )}

      {announcementBanner && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-center text-xs font-semibold text-[var(--ink-primary)]">
          {announcementBanner}
        </div>
      )}

      {/* Hosted Website Hero */}
      <section className={`rounded-2xl border ${accentTheme.borderClass} bg-[var(--bg-panel)] overflow-hidden`}>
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
              <button
                type="button"
                onClick={() => void handleToggleFollow()}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition cursor-pointer ${
                  following
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-gold)]"
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${following ? "fill-current" : ""}`} />
                {following ? "Following" : "Follow"} · {followerCount}
              </button>
              <button
                type="button"
                onClick={() => setShowAddToCircle(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> + Circle
              </button>
              <button
                type="button"
                onClick={() => {
                  api.createRtcRoom({
                    title: `${profile.trade_name} · Live Video Call`,
                    host_name: "Visitor",
                    profile_slug: profile.slug,
                    call_mode: "video",
                  }).then((room) => setActiveCall({ roomId: room.room_id, title: room.title })).catch(() => undefined);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--brand-gold)] cursor-pointer"
              >
                <Video className="h-3.5 w-3.5" /> Video Call
              </button>
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void pitchesApi.trackSiteAction(slug, "whatsapp");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ok)] px-4 py-2 text-xs font-semibold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Direct
                </a>
              )}
              {profile.phone && (
                <a
                  href={`tel:${profile.phone}`}
                  onClick={() => {
                    void pitchesApi.trackSiteAction(slug, "call");
                  }}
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
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${accentTheme.buttonClass}`}
              >
                <Send className="h-3.5 w-3.5" /> {primaryCta}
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
            {profile.custom_domain && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[var(--brand-gold)] font-semibold">
                <Globe className="h-3.5 w-3.5" /> {profile.custom_domain}
                {profile.custom_domain_status === "active" && " (SSL Verified)"}
              </span>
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

      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-[var(--brand-gold)]">Owner Live Metrics:</span>
            <span>
              <strong>{Number((profile as BusinessSiteProfile & { views_count?: number }).views_count || 0)}</strong> Views
            </span>
            <span>
              <strong>{Number((profile as BusinessSiteProfile & { call_clicks?: number }).call_clicks || 0)}</strong> Call Clicks
            </span>
            <span>
              <strong>{Number((profile as BusinessSiteProfile & { whatsapp_clicks?: number }).whatsapp_clicks || 0)}</strong> WhatsApp Clicks
            </span>
            <span>
              <strong>{inquiriesCount}</strong> Direct Enquiries
            </span>
          </div>
          <button
            type="button"
            aria-expanded={inboxOpen}
            onClick={() => setInboxOpen(!inboxOpen)}
            className="rounded-full border border-[var(--border-strong)] px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            {inboxOpen ? "Hide enquiry inbox" : "Open enquiry inbox"}
          </button>
        </div>
      )}
      {canManage && inboxOpen && <StoreInquiryInbox slug={slug} />}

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
      {studioCfg.show_trust_qr !== false && (
        <SiteTrustAndQrCard profile={profile} photos={photos} proofs={proofs} items={items} />
      )}

      {/* Exact Location Map Card */}
      {studioCfg.show_map !== false && (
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
      )}

      {/* 50-Photo Business Gallery & Business Proofs of Any Kind */}
      {(studioCfg.show_gallery !== false || studioCfg.show_proofs !== false) && (
        <SiteGalleryAndProofs
          slug={profile.slug}
          photos={photos}
          photoQuota={photoQuota}
          proofs={proofs}
          onRefresh={loadSite}
        />
      )}

      {/* Category-Tailored B2B & B2C Online Storefront with 1-Click Product Sharing */}
      {studioCfg.show_store !== false && (
        <SiteStorefrontSection
          profile={profile}
          items={items}
          heading={templateMeta.catalogHeading}
          currency={countryCfg.currency}
          waDigits={waDigits}
          highlightedItemId={highlightedItemId}
          onAddItem={handleAddItem}
          onUploadItemPhoto={handleQuickItemPhoto}
          onInquire={(item) => setInquiryItem(item)}
          onShareItem={(item) => setShareItem(item)}
        />
      )}

      {shareItem && (
        <ProductShareModal
          profile={profile}
          item={shareItem}
          canManage={canManage}
          onClose={() => setShareItem(null)}
          onGoCreateSite={() => {
            setShareItem(null);
            navigate("/add");
          }}
          onSharedToSabha={() => {
            setActionMsg(`Shared "${shareItem.title}" to Chanikya Sabha!`);
            loadSite();
          }}
        />
      )}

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

      {showAddToCircle && (
        <AddToCircleModal
          subscriberId={subscriberId}
          targetSlug={profile.slug}
          targetName={profile.trade_name}
          circles={circles}
          onAdded={(msg) => {
            setActionMsg(msg);
            api.listCircles(subscriberId).then((res) => setCircles(res.circles)).catch(() => undefined);
          }}
          onClose={() => setShowAddToCircle(false)}
        />
      )}

      {activeCall && (
        <VideoCallModal
          roomId={activeCall.roomId}
          title={activeCall.title}
          displayName="Visitor"
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
