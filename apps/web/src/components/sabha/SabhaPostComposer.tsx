import React, { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import {
  AtSign,
  Bold,
  Camera,
  Globe,
  Hash,
  Italic,
  List,
  Package,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../../api/client";
import { ListingClaimForm } from "../ListingClaimForm";
import type { BusinessSiteProfile, StoreItem, SuggestItem } from "../../types";

export type ComposerMode = "default" | "photo" | "import_url" | "promo" | "product";

interface SabhaPostComposerProps {
  initialMode?: ComposerMode;
  onPublished: (message: string) => void;
  onCreateSite: () => void;
  onClose: () => void;
}

const DRAFT_KEY = "chanikya.sabha.draft.v1";
const PROMO_PRESETS = ["", "Flash Deal", "Wholesale Offer", "New Arrival", "Demo Live", "Limited Stock"];

const QUICK_POST_TEMPLATES = [
  {
    id: "stock",
    label: "New Stock Arrival",
    postType: "b2c_offer",
    promo: "New Arrival",
    title: "Fresh Stock Ready for Dispatch — Direct Storefront Price",
    price: "₹499 / unit",
    moq: "10 units",
    tags: "new-stock, ready-dispatch, verified",
    body: "Fresh batch inspected and ready for immediate local pickup or courier dispatch. Message on WhatsApp or tap Open Product to order directly with 0% commission.",
  },
  {
    id: "bulk",
    label: "B2B Container Lot",
    postType: "b2b_trade",
    promo: "Wholesale Offer",
    title: "B2B Wholesale Bulk Lot Ready (FCL / Pallet Export Quality)",
    price: "Request Quote",
    moq: "500 units / 1 Pallet",
    tags: "b2b, wholesale, bulk, export",
    body: "Factory-direct pricing with lab/quality certificate attached. Tiered discounts available for 500+, 2,000+, and 20ft container quantities.",
  },
  {
    id: "deal",
    label: "Weekend Store Deal",
    postType: "b2c_offer",
    promo: "Flash Deal",
    title: "Weekend Special Store Offer — Direct Walk-In & Online Savings",
    price: "Flat 15% Off",
    moq: "Walk-in / 1 unit",
    tags: "weekend-deal, local-offer",
    body: "Exclusive weekend pricing across our flagship items and appointments. Book via WhatsApp or start a live video walk-in call directly from our store.",
  },
  {
    id: "video",
    label: "Clinic / Work Update",
    postType: "b2c_offer",
    promo: "New Arrival",
    title: "Fresh Appointments & Smile Care Showcase",
    price: "Direct Booking",
    moq: "Walk-in Welcome",
    tags: "clinic-update, verified-care",
    body: "See our latest dental & specialty care setups, equipment, and transparent consultation hours. Message directly on WhatsApp.",
  },
  {
    id: "service",
    label: "Pro Consultation",
    postType: "b2c_offer",
    promo: "",
    title: "1-on-1 Advisory & Assessment Slots Open This Week",
    price: "₹1,500 / session",
    moq: "1 Appointment",
    tags: "consultation, advisory, verified-pro",
    body: "Transparent fixed-fee consultation available in person or direct phone/WhatsApp.",
  },
  {
    id: "partner",
    label: "Distributors / Sourcing",
    postType: "b2b_trade",
    promo: "Wholesale Offer",
    title: "Seeking Regional Dealers, Distributors & Verified Suppliers",
    price: "Direct Margin",
    moq: "Territory Exclusive",
    tags: "distributors, b2b-partner, expansion",
    body: "We are expanding city distribution partners and sourcing verified OEMs cleanly with zero middlemen.",
  },
];

export function SabhaPostComposer({ initialMode = "default", onPublished, onCreateSite, onClose }: SabhaPostComposerProps) {
  const { t } = useTranslation();
  const [sites, setSites] = useState<Pick<BusinessSiteProfile, "slug" | "trade_name" | "city">[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [storeItems, setStoreItems] = useState<StoreItem[]>([]);
  const [linkedItemId, setLinkedItemId] = useState("");
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [profileRefresh, setProfileRefresh] = useState(0);

  const savedDraft = useMemo(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? (JSON.parse(raw) as { title?: string; bodyHtml?: string; tags?: string; postType?: string }) : {};
    } catch {
      return {};
    }
  }, []);

  const [postType, setPostType] = useState(
    savedDraft.postType === "b2c_offer" || savedDraft.postType === "b2b_trade"
      ? savedDraft.postType
      : initialMode === "promo"
        ? "b2b_trade"
        : "b2c_offer",
  );
  const [title, setTitle] = useState(savedDraft.title || "");
  const [tagsInput, setTagsInput] = useState(savedDraft.tags || "");
  const [priceHint, setPriceHint] = useState("");
  const [moqHint, setMoqHint] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [promoBadge, setPromoBadge] = useState(initialMode === "promo" ? "Wholesale Offer" : "");
  const [alsoStory, setAlsoStory] = useState(true);
  const [externalUrl, setExternalUrl] = useState("");
  const [importSiteInput, setImportSiteInput] = useState("");
  const [importingUrl, setImportingUrl] = useState(false);
  const [importedPhotos, setImportedPhotos] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [showSeo, setShowSeo] = useState(false);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDesc, setSeoDesc] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionHits, setMentionHits] = useState<SuggestItem[]>([]);
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);

  const photoPreviews = useMemo(
    () => photos.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    [photos],
  );
  useEffect(() => () => photoPreviews.forEach((p) => URL.revokeObjectURL(p.url)), [photoPreviews]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false, codeBlock: false }),
      Placeholder.configure({
        placeholder: "Write specifications, stock readiness, delivery window, or use @business / #tag…",
      }),
    ],
    content: savedDraft.bodyHtml || "",
    editorProps: {
      attributes: {
        class: "min-h-[92px] max-h-56 overflow-y-auto px-3 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none",
      },
    },
    onUpdate: ({ editor: ed }) => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, bodyHtml: ed.getHTML(), tags: tagsInput, postType }));
      } catch {
        // ignore storage quota errors
      }
    },
  });

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, bodyHtml: editor?.getHTML() || "", tags: tagsInput, postType }));
    } catch {
      // ignore storage quota errors
    }
  }, [title, tagsInput, postType, editor]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingProfiles(true);
    api.listPublishingProfiles(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setSites(res.sites);
        if (res.sites[0] && !selectedSlug) setSelectedSlug(res.sites[0].slug);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFormError("Could not load your verified listings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingProfiles(false);
      });
    return () => controller.abort();
  }, [profileRefresh, selectedSlug]);

  useEffect(() => {
    if (!selectedSlug) {
      setStoreItems([]);
      return;
    }
    const controller = new AbortController();
    api.getSite(selectedSlug, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setStoreItems(res.items || []);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [selectedSlug]);

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.suggest({ q: mentionQuery || "cnc", limit: 5 }, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) setMentionHits(res.suggestions.filter((s) => s.kind === "business" || s.kind === "site"));
        })
        .catch(() => undefined);
    }, 90);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [mentionQuery]);

  const insertMention = (name: string) => {
    editor?.chain().focus().insertContent(`@${name} `).run();
    setMentionQuery(null);
  };

  const handlePublish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (publishingRef.current) return;
    const bodyText = (editor?.getText() || "").trim();
    if (bodyText.length < 10) {
      setFormError("Please write at least 10 characters in the post details.");
      return;
    }

    publishingRef.current = true;
    setPublishing(true);
    setFormError(null);

    const tags = tagsInput
      .split(",")
      .map((s) => s.replace(/^#/, "").trim())
      .filter(Boolean);

    try {
      const uploadedPhotos: string[] = [...importedPhotos];
      for (const file of photos.slice(0, Math.max(0, 3 - uploadedPhotos.length))) {
        const up = await api.uploadSabhaPhoto(selectedSlug, file);
        uploadedPhotos.push(up.photo_url);
      }

      const fd = new FormData(e.currentTarget);
      const finalMedia = uploadedPhotos.slice(0, 3);
      const res = await api.createPost({
        profile_slug: selectedSlug,
        post_type: postType === "b2b_trade" ? "b2b_trade" : "b2c_offer",
        title: title.trim(),
        body: bodyText,
        city: cityInput.trim() || null,
        price_hint: priceHint.trim() || null,
        moq_hint: moqHint.trim() || null,
        photo_url: finalMedia[0] || null,
        media_urls: finalMedia,
        promo_badge: promoBadge.trim() || null,
        linked_item_id: linkedItemId || null,
        external_url: externalUrl.trim() || null,
        tags,
        article_slug: customSlug.trim() || undefined,
        seo_title: seoTitle.trim() || undefined,
        seo_description: seoDesc.trim() || undefined,
        seo_keywords: tags,
        genuineness_confirmed: fd.get("genuineness_confirmed") === "on",
      });

      if (alsoStory) {
        const storyKind = promoBadge ? "promo" : linkedItemId ? "product" : "update";
        await api.createStory({
          profile_slug: selectedSlug,
          story_kind: storyKind,
          headline: title.trim().slice(0, 120),
          caption: promoBadge ? `${promoBadge} ${priceHint}`.trim() : undefined,
          media_url: finalMedia[0],
        }).catch(() => undefined);
      }

      localStorage.removeItem(DRAFT_KEY);
      setTitle("");
      setTagsInput("");
      setPriceHint("");
      setMoqHint("");
      setCityInput("");
      setLinkedItemId("");
      setExternalUrl("");
      setImportSiteInput("");
      setImportedPhotos([]);
      setPhotos([]);
      setPromoBadge("");
      setSeoTitle("");
      setSeoDesc("");
      setCustomSlug("");
      editor?.commands.clearContent();
      onPublished(res.detail);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not publish post.");
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  const handleImportExternalUrl = async () => {
    const raw = importSiteInput.trim();
    if (!raw) return;
    setImportingUrl(true);
    setFormError(null);
    try {
      const imp = await api.importExternalUrl(raw);
      if (imp.title) setTitle(imp.title);
      if (imp.description) editor?.commands.setContent(`<p>${imp.description}</p>`);
      if (imp.price_hint) setPriceHint(imp.price_hint);
      if (imp.external_url) setExternalUrl(imp.external_url);
      if (imp.photo_urls?.length) setImportedPhotos(imp.photo_urls.slice(0, 3));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not import product details from that URL.");
    } finally {
      setImportingUrl(false);
    }
  };

  const totalPhotoCount = importedPhotos.length + photos.length;

  return (
    <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--brand-gold)]" />
          <h2 className="font-heading text-sm font-bold text-[var(--ink-primary)]">
            Share Free Offer, Product or 3 Photos (Your Site or Free Chanikya Site)
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onCreateSite} className="text-xs font-semibold text-[var(--gold-ink)] hover:underline cursor-pointer">
            Need a Free Site first? Create →
          </button>
          <button type="button" onClick={onClose} aria-label="Close composer" className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loadingProfiles && <p role="status" className="text-xs text-[var(--ink-muted)]">Loading your verified listings…</p>}
      {!loadingProfiles && sites.length === 0 && !formError && (
        <p role="status" className="text-xs text-[var(--ink-muted)]">
          Sign in with your verified mobile/email or enter your listing claim secret below to publish posts &amp; reels.
        </p>
      )}

      <ListingClaimForm onClaimed={() => setProfileRefresh((v) => v + 1)} />

      <form onSubmit={handlePublish} className={sites.length ? "space-y-3" : "hidden"}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[var(--gold-ink)] me-1">1-Click Templates:</span>
          {QUICK_POST_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setPostType(tpl.postType);
                setPromoBadge(tpl.promo);
                setTitle(tpl.title);
                if (tpl.price) setPriceHint(tpl.price);
                setMoqHint(tpl.moq);
                setTagsInput(tpl.tags);
                editor?.commands.setContent(`<p>${tpl.body}</p>`);
              }}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--gold-ink)] cursor-pointer transition"
            >
              + {tpl.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <select
            name="profile_slug"
            aria-label="Posting as"
            required
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          >
            {sites.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.trade_name} ({s.city})
              </option>
            ))}
          </select>
          <select
            name="post_type"
            aria-label="Post type"
            value={postType}
            onChange={(e) => setPostType(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          >
            <option value="b2c_offer">B2C Storefront Deal / Product (100% Free)</option>
            <option value="b2b_trade">B2B Trade / Wholesale / RFQ (100% Free)</option>
          </select>

          {/* Direct Product Importer from Their Own External Website */}
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-2.5">
            <Globe className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
            <input
              value={importSiteInput}
              onChange={(e) => setImportSiteInput(e.target.value)}
              placeholder="Paste product or page link from YOUR OWN website (https://yourstore.com/product)…"
              className="flex-1 min-w-[200px] bg-transparent text-xs focus:outline-none"
            />
            <button
              type="button"
              disabled={importingUrl || !importSiteInput.trim()}
              onClick={handleImportExternalUrl}
              className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer"
            >
              {importingUrl ? "Importing…" : t("sabha_btn_import_url", "Import from Your Own Website")}
            </button>
          </div>

          <input
            name="title"
            required
            minLength={3}
            maxLength={180}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Headline (e.g. Ready Stock: Stainless Steel Valves or Dental Package)"
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-medium"
          />

          <input
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="Optional: Link button back to your own website (https://…)"
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />

          {storeItems.length > 0 && (
            <div className="sm:col-span-2 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
              <Package className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
              <select
                aria-label="Tag live store product"
                value={linkedItemId}
                onChange={(e) => setLinkedItemId(e.target.value)}
                className="flex-1 bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none"
              >
                <option value="">Optional: Tag a live Store Product / Service SKU…</option>
                {storeItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title} ({it.price_amount != null ? `${it.currency} ${it.price_amount}` : "RFQ"} · MOQ {it.moq})
                  </option>
                ))}
              </select>
            </div>
          )}

          <input
            name="price_hint"
            value={priceHint}
            onChange={(e) => setPriceHint(e.target.value)}
            placeholder="Price (optional, e.g. ₹240 / unit)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-mono-tabular"
          />
          <input
            name="moq_hint"
            value={moqHint}
            onChange={(e) => setMoqHint(e.target.value)}
            placeholder="MOQ / Availability (e.g. 100 pcs or Walk-in)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-mono-tabular"
          />
          <input
            name="city"
            maxLength={80}
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="Target City (optional)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
          <input
            name="tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Tags comma-separated (cnc, export, pune)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
        </div>

        {/* Rich Tiptap Business Post Editor */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] focus-within:border-[var(--border-gold)] transition">
          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBold().run()}
              aria-label="Bold text"
              className={`rounded-lg p-1.5 cursor-pointer ${editor?.isActive("bold") ? "bg-[var(--accent-soft)] text-[var(--gold-ink)]" : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"}`}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              aria-label="Italic text"
              className={`rounded-lg p-1.5 cursor-pointer ${editor?.isActive("italic") ? "bg-[var(--accent-soft)] text-[var(--gold-ink)]" : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"}`}
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              aria-label="Bullet list"
              className={`rounded-lg p-1.5 cursor-pointer ${editor?.isActive("bulletList") ? "bg-[var(--accent-soft)] text-[var(--gold-ink)]" : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"}`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />
            <button
              type="button"
              onClick={() => setMentionQuery((q) => (q === null ? "" : null))}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
            >
              <AtSign className="h-3 w-3 text-[var(--brand-gold)]" /> Mention Business
            </button>
            <button
              type="button"
              onClick={() => setTagsInput((t) => (t ? `${t}, verified-supplier` : "verified-supplier"))}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
            >
              <Hash className="h-3 w-3 text-[var(--brand-gold)]" /> Add Tag
            </button>
          </div>

          {mentionQuery !== null && (
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-2">
              <input
                value={mentionQuery}
                onChange={(e) => setMentionQuery(e.target.value)}
                placeholder="Type a business or professional name to mention…"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
              />
              {mentionHits.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {mentionHits.map((m) => (
                    <button
                      key={`${m.kind}-${m.text}`}
                      type="button"
                      onClick={() => insertMention(m.text)}
                      className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gold-ink)] cursor-pointer"
                    >
                      @{m.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <EditorContent editor={editor} />
        </div>

        {/* Promo Badge Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] mr-1">
            <Tag className="h-3 w-3 text-[var(--brand-gold)]" /> Promo badge:
          </span>
          {PROMO_PRESETS.map((preset) => (
            <button
              key={preset || "none"}
              type="button"
              onClick={() => setPromoBadge(preset)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                promoBadge === preset
                  ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              {preset || "Standard"}
            </button>
          ))}
        </div>

        {/* Rich Media Uploads (Max 3 Compressed Photos, No Videos) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--gold-ink)] cursor-pointer">
            <Camera className="h-3.5 w-3.5" />
            <span>
              {totalPhotoCount > 0 ? `${totalPhotoCount} / 3 Photo(s) Ready (Crisp WebP)` : "Add Photos (Up to 3 Photos)"}
            </span>
            <input
              type="file"
              multiple
              disabled={totalPhotoCount >= 3}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const avail = Math.max(0, 3 - importedPhotos.length);
                setPhotos((prev) => [...prev, ...Array.from(e.target.files || [])].slice(0, avail));
              }}
              className="hidden"
            />
          </label>
          <span className="text-[11px] text-[var(--ink-muted)]">
            Compressed cleanly to crisp WebP on server — 100% free, zero quality loss.
          </span>
          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={alsoStory}
              onChange={(e) => setAlsoStory(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Also highlight in Stories
          </label>
        </div>

        {(importedPhotos.length > 0 || photoPreviews.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {importedPhotos.map((u, idx) => (
              <div key={u} className="relative h-20 w-24 overflow-hidden rounded-xl border border-[var(--border-gold)]">
                <img src={u} alt={`Imported ${idx + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label={`Remove imported ${idx + 1}`}
                  onClick={() => setImportedPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute right-1 top-1 rounded-full bg-black/75 p-0.5 text-white cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
            {photoPreviews.map((p, idx) => (
              <div key={p.url} className="relative h-20 w-24 overflow-hidden rounded-xl border border-[var(--border-gold)]">
                <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute right-1 top-1 rounded-full bg-black/75 p-0.5 text-white cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowSeo((v) => !v)}
            className="text-[11px] font-semibold text-[var(--gold-ink)] hover:underline cursor-pointer"
          >
            {showSeo ? "▾ Hide Google & Search Meta Tags (Auto-generated by default)" : "▸ Optional: Customize Google Search Slug & Meta Tags"}
          </button>
          {showSeo && (
            <div className="grid gap-2 sm:grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} maxLength={120} placeholder="Custom Google Title (optional)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5" />
              <input value={customSlug} onChange={(e) => setCustomSlug(e.target.value)} maxLength={100} placeholder="Custom /sabha/slug (optional)" className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 font-mono" />
              <input value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} maxLength={240} placeholder="Custom Search Description (optional)" className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5" />
            </div>
          )}
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-3 text-xs cursor-pointer">
          <input type="checkbox" name="genuineness_confirmed" required className="mt-0.5 accent-[var(--accent)]" />
          <span>
            <strong>Genuineness Confirmation:</strong> I confirm this offer or product post is genuine and truthful.
          </span>
        </label>

        <button type="submit" disabled={publishing} className="min-h-10 rounded-full bg-[var(--accent)] px-6 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer">
          {publishing ? "Publishing Free…" : t("sabha_btn_post_free", "Publish Free in Sabha")}
        </button>
      </form>

      {formError && <div role="alert" className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
    </section>
  );
}
