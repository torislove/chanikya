import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  QrCode,
  Rocket,
  ShieldAlert,
  Sparkles,
  Store,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { inferBusinessModelFromCategory } from "../utils/onboardingPrefill";
import type { CategoryItem } from "../types";
import { getCountryConfig } from "../components/listing/countryConfigs";
import {
  INITIAL_STEP1_STATE,
  ListingStep1Core,
  type Step1CoreState,
} from "../components/listing/ListingStep1Core";
import {
  INITIAL_STEP2_STATE,
  ListingStep2Role,
  type Step2RoleState,
} from "../components/listing/ListingStep2Role";
import { ListingStep3Verify, type Step3State } from "../components/listing/ListingStep3Verify";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 46);
}

const STEPS = [
  { num: 1, title: "Identity & Exact Location Pin" },
  { num: 2, title: "Role & Operations Details" },
  { num: 3, title: "Proofs, 50 Photos, Store & Publish" },
] as const;

export function AddBusinessPage() {
  const { t } = useTranslation();
  const { navigate } = useAppState();
  const routeParams = useMemo(() => {
    const idx = window.location.hash.indexOf("?");
    return idx === -1 ? new URLSearchParams() : new URLSearchParams(window.location.hash.slice(idx + 1));
  }, []);

  const claimBusinessId = routeParams.get("claim") || routeParams.get("business_id");
  const prefillName = routeParams.get("name") || "";
  const prefillCity = routeParams.get("city") || "";
  const prefillCountry = (routeParams.get("country") || "").toUpperCase();
  const prefillUmbrella = routeParams.get("umbrella") || "";
  const prefillCategory = routeParams.get("category") || "";
  const prefillSub = routeParams.get("sub") || "";
  const prefillQuery = routeParams.get("q") || "";
  const prefillSuburb = routeParams.get("suburb") || "";
  const prefillAddress = routeParams.get("address") || "";
  const prefillPhone = routeParams.get("phone") || "";
  const prefillEmail = routeParams.get("email") || "";
  const prefillWebsite = routeParams.get("website") || "";
  const prefillTemplate = routeParams.get("template") || "";
  const prefillLat = routeParams.get("lat") ? Number(routeParams.get("lat")) : null;
  const prefillLon = routeParams.get("lon") ? Number(routeParams.get("lon")) : null;
  const prefillArchetype = useMemo(() => {
    const raw = routeParams.get("archetype");
    return raw === "freelancer_pro" || raw === "branch" ? raw : ("business" as const);
  }, [routeParams]);

  const initialCategoryText =
    prefillSub ||
    prefillCategory ||
    prefillQuery
      .replace(/\b(?:in|at|near|around|for)\s+.*$/i, "")
      .trim();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [step1, setStep1] = useState<Step1CoreState>({
    ...INITIAL_STEP1_STATE,
    archetype: prefillArchetype,
    tradeName: prefillName,
    ...(prefillCountry.length === 2 ? { country: ["IN", "US", "GB", "AU", "AE"].includes(prefillCountry) ? prefillCountry : "WW", customCountry: ["IN", "US", "GB", "AU", "AE"].includes(prefillCountry) ? "" : prefillCountry } : {}),
    ...(prefillCity ? { city: prefillCity } : {}),
    ...(prefillSuburb ? { suburb: prefillSuburb } : {}),
    ...(prefillAddress ? { addressLine: prefillAddress } : {}),
    ...(prefillPhone ? { phone: prefillPhone } : {}),
    ...(prefillEmail ? { email: prefillEmail } : {}),
    ...(prefillWebsite ? { externalWebsite: prefillWebsite } : {}),
    ...(prefillLat != null && Number.isFinite(prefillLat) ? { lat: prefillLat } : {}),
    ...(prefillLon != null && Number.isFinite(prefillLon) ? { lon: prefillLon } : {}),
    ...(prefillUmbrella ? { umbrellaId: prefillUmbrella } : {}),
    ...(initialCategoryText ? { categoryQuery: initialCategoryText, selectedCategory: initialCategoryText } : {}),
  });
  const [step2, setStep2] = useState<Step2RoleState>({
    ...INITIAL_STEP2_STATE,
    business_type: inferBusinessModelFromCategory(initialCategoryText),
  });
  const [step3, setStep3] = useState<Step3State>({
    country_verification: {},
    photos: [],
    proofs: [],
    store_items: [],
    social_links: {},
    genuineness_accepted: false,
  });

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<{
    slug: string;
    website_route: string;
    embed_script: string;
    photosUploaded: number;
    proofsUploaded: number;
    itemsUploaded: number;
  } | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const effectiveCountry =
    step1.country === "WW" ? step1.customCountry.trim().toUpperCase() || "SG" : step1.country;
  const countryConfig = useMemo(() => getCountryConfig(step1.country), [step1.country]);
  const finalSlug = useMemo(
    () => slugify(step1.customSlug || step1.tradeName || "my-business"),
    [step1.customSlug, step1.tradeName],
  );

  useEffect(() => {
    api
      .allCategories({ q: step1.categoryQuery || undefined, country: effectiveCountry })
      .then((res) =>
        setCategories(
          (res.categories || []).slice(0, 12).map((c) => ({
            id: c.id,
            name: c.name,
            sector: c.sector,
            businesses: 0,
            aliases: c.aliases,
            naics: [],
          })),
        ),
      )
      .catch(() =>
        api
          .categories({ q: step1.categoryQuery || undefined })
          .then((res) => setCategories(res.categories.slice(0, 12)))
          .catch(() => undefined),
      );
  }, [step1.categoryQuery, effectiveCountry]);

  useEffect(() => {
    if (!initialCategoryText) return;
    api
      .resolveCategory(initialCategoryText, effectiveCountry)
      .then((res) => {
        if (res.category_id) {
          setStep1((prev) => ({
            ...prev,
            selectedCategory: prev.selectedCategory || initialCategoryText,
          }));
        }
      })
      .catch(() => undefined);
  }, []);

  const validateStep1 = (): string | null => {
    if (step1.tradeName.trim().length < 2) return "Please enter your business or practitioner name.";
    if (finalSlug.length < 3) return "Website URL slug must be at least 3 characters.";
    if (effectiveCountry.length !== 2) return "Please select a valid 2-letter ISO country code.";
    if (step1.city.trim().length < 2) return "Please enter your city or suburb.";
    if (!step1.phone.trim() && !step1.email.trim()) return "Please provide at least one direct contact (phone or email).";
    return null;
  };

  const goNext = () => {
    setError(null);
    if (step === 1) {
      const msg = validateStep1();
      if (msg) {
        setError(msg);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePublish = async () => {
    setError(null);
    const s1Err = validateStep1();
    if (s1Err) {
      setStep(1);
      setError(s1Err);
      return;
    }
    if (!step3.genuineness_accepted) {
      setError("Please check the Mandatory Genuineness Declaration before publishing.");
      return;
    }

    const filledReg = Object.entries(step3.country_verification).find(
      ([k, v]) => k !== "languages" && k !== "gst_registered" && v && v.trim().length > 0,
    );

    if (
      step1.archetype === "freelancer_pro" &&
      step3.proofs.length === 0 &&
      !step2.council_license_id.trim() &&
      step2.portfolio.length === 0 &&
      !filledReg
    ) {
      setError(
        "Individuals & practitioners must attach at least one proof of work (certificate, work link, portfolio project, or practice license ID) before publishing.",
      );
      return;
    }

    setSubmitting(true);
    setStatusNote("Publishing your verified profile & instant free website…");

    const businessType = step1.archetype === "freelancer_pro" ? "freelancer" : step2.business_type;
    const extendedDetails: Record<string, unknown> =
      step1.archetype === "freelancer_pro"
        ? {
            pro_headline: step2.pro_headline || undefined,
            years_experience: step2.years_experience ? Number(step2.years_experience) : undefined,
            availability: step2.availability,
            work_mode: step2.work_mode,
            starting_rate: step2.starting_rate || undefined,
            rate_unit: step2.rate_unit,
            skills: step2.skills,
            council_license_id: step2.council_license_id || undefined,
            portfolio: step2.portfolio,
          }
        : step1.archetype === "branch"
          ? {
              parent_company: step2.parent_company || undefined,
              parent_website: step2.parent_website || undefined,
              branch_code: step2.branch_code || undefined,
              branch_role: step2.branch_role,
              manager_name: step2.manager_name || undefined,
              manager_contact: step2.manager_contact || undefined,
            }
          : {
              business_model: step2.business_type,
              moq: step2.moq || undefined,
              monthly_capacity: step2.monthly_capacity || undefined,
              lead_time: step2.lead_time || undefined,
              certifications: step2.certifications,
              amenities: step2.amenities,
              emergency_24x7: step2.emergency_24x7,
            };

    const hasProofAttachments = step3.proofs.length > 0;

    try {
      const created = await api.createSite({
        slug: finalSlug,
        trade_name: step1.tradeName.trim(),
        legal_name: step1.legalName.trim() || null,
        business_type: businessType,
        category: step1.selectedCategory || step1.categoryQuery.trim() || "General Business",
        tagline:
          step1.tagline.trim() || (step1.archetype === "freelancer_pro" ? step2.pro_headline.trim() || null : null),
        about: step1.about.trim() || null,
        year_established: step2.year_established ? Number(step2.year_established) : null,
        team_size: step1.archetype === "freelancer_pro" ? "Solo Practitioner" : step2.team_size,
        country: effectiveCountry,
        city: step1.city.trim(),
        suburb: step1.suburb.trim() || null,
        postcode: step1.postcode.trim() || null,
        address_line: step1.addressLine.trim() || null,
        service_radius_km: step1.serviceRadiusKm,
        phone: step1.phone.trim() || null,
        whatsapp: step1.whatsappActive && step1.phone.trim() ? step1.phone.trim() : null,
        email: step1.email.trim() || null,
        external_website: step1.externalWebsite.trim() || null,
        registry_authority: filledReg ? countryConfig.primaryRegistryAuthority : null,
        registry_id: filledReg ? filledReg[1].trim() : null,
        operating_hours: step2.hours_summary ? { schedule: step2.hours_summary } : {},
        payment_methods: step2.payment_methods,
        entity_archetype: step1.archetype,
        state_region: step1.stateRegion.trim() || null,
        landmark: step1.landmark.trim() || null,
        lat: step1.lat,
        lon: step1.lon,
        service_mode: step1.serviceMode,
        secondary_phone: step1.secondaryPhone.trim() || null,
        bilingual_name: step1.bilingualName.trim() || null,
        extended_details: extendedDetails,
        country_verification: Object.fromEntries(
          Object.entries(step3.country_verification).filter(([, v]) => v && v.trim()),
        ),
        social_links: Object.fromEntries(
          Object.entries(step3.social_links).filter(([, v]) => v && v.trim()),
        ),
        business_id: claimBusinessId || null,
        template_key: prefillTemplate || null,
        phone_verification_token: step1.phoneVerificationToken || null,
        email_verification_token: step1.emailVerificationToken || null,
        has_pending_work_proofs: hasProofAttachments,
        genuineness_accepted: true,
      });

      const slug = created.site.slug;
      let photosUploaded = 0;
      let proofsUploaded = 0;
      let itemsUploaded = 0;

      if (step1.logoFile) {
        setStatusNote("Uploading business logo…");
        await api.uploadSitePhoto(slug, { file: step1.logoFile, category: "logo", caption: `${step1.tradeName} Logo` });
        photosUploaded += 1;
      }
      if (step1.coverFile) {
        setStatusNote("Uploading storefront cover banner…");
        await api.uploadSitePhoto(slug, {
          file: step1.coverFile,
          category: "storefront_exterior",
          caption: `${step1.tradeName} Storefront`,
          is_cover: true,
        });
        photosUploaded += 1;
      }

      if (step3.photos.length > 0) {
        setStatusNote(`Uploading ${step3.photos.length} business photos (up to 50 allowed)…`);
        for (const ph of step3.photos) {
          await api.uploadSitePhoto(slug, {
            file: ph.file,
            image_url: ph.image_url,
            category: ph.category,
            caption: ph.caption || undefined,
            is_cover: !step1.coverFile && ph.is_cover,
          });
          photosUploaded += 1;
        }
      }

      if (step3.proofs.length > 0) {
        setStatusNote(`Attaching ${step3.proofs.length} commercial business proofs…`);
        for (const pr of step3.proofs) {
          await api.uploadSiteProof(slug, {
            proof_type: pr.proof_type,
            title: pr.title,
            issuing_authority: pr.issuing_authority || undefined,
            reference_number: pr.reference_number || undefined,
            external_url: pr.external_url || undefined,
            is_public_on_site: pr.is_public_on_site,
            file: pr.file,
          });
          proofsUploaded += 1;
        }
      }

      if (step3.store_items.length > 0) {
        setStatusNote(`Publishing ${step3.store_items.length} storefront products with photos…`);
        for (const it of step3.store_items) {
          const added = await api.addStoreItem(slug, {
            title: it.title,
            price_amount: it.price_amount ? Number(it.price_amount) : null,
            currency: it.currency || countryConfig.currency,
            unit: it.unit || "unit",
            moq: Number(it.moq || 1),
            trade_mode: it.trade_mode,
            delivery_time: it.delivery_time || null,
            warranty_note: it.warranty_note || null,
          });
          if (it.photoFile && added.item?.id) {
            await api.uploadStoreItemPhoto(slug, added.item.id, it.photoFile);
          }
          itemsUploaded += 1;
        }
      }

      if (claimBusinessId) {
        await api
          .submitBusiness({
            kind:
              step1.archetype === "freelancer_pro"
                ? "individual_pro"
                : step1.archetype === "branch"
                  ? "branch"
                  : "organization",
            business_id: claimBusinessId,
            name: step1.tradeName.trim(),
            country: effectiveCountry,
            city: step1.city.trim(),
            suburb: step1.suburb.trim() || null,
            category_name: step1.selectedCategory || step1.categoryQuery.trim() || "General Business",
            summary: step1.about.trim() || step1.tagline.trim() || step1.tradeName.trim(),
            contact_type: step1.phone.trim() ? "phone" : "email",
            contact_value: step1.phone.trim() || step1.email.trim(),
            attestation: true,
          })
          .catch(() => undefined);
      }

      setPublished({
        slug,
        website_route: created.website_route,
        embed_script: created.embed_script,
        photosUploaded,
        proofsUploaded,
        itemsUploaded,
      });
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not publish listing. Please check your inputs.");
    } finally {
      setSubmitting(false);
      setStatusNote(null);
    }
  };

  if (published) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
        <div className="rounded-3xl border-2 border-gold/50 bg-surface p-7 space-y-5 shadow-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4" />
            Published Live under Mandatory Genuineness Declaration
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink">
            {step1.tradeName} is now live on Chanikya!
          </h1>
          <p className="text-sm text-ink-dim">
            Your hosted Business Website, exact location pin, online storefront ({published.itemsUploaded} items), photo gallery ({published.photosUploaded}/50 photos — add up to 50 anytime!), and commercial proofs ({published.proofsUploaded}) are live.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate(`/b/${published.slug}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gold text-black text-sm font-bold hover:opacity-90 cursor-pointer"
            >
              <Store className="w-4 h-4" /> Open Storefront &amp; Add Photos <ExternalLink className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/feed?compose=1")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-border bg-bg text-ink text-sm font-semibold hover:border-gold/50 cursor-pointer"
            >
              Post Launch Offer in Sabha
            </button>
            <button
              type="button"
              onClick={() => navigate("/showcase")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-border bg-bg text-ink text-sm font-semibold hover:border-gold/50 cursor-pointer"
            >
              <Rocket className="w-4 h-4 text-gold" /> Pitch on Launchpad
            </button>
          </div>

          <div className="rounded-2xl border border-gold/40 bg-gold/5 p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-gold">
              First 10 Customers Free — 4-Step Growth Checklist
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-ink-dim">
              <li className="flex items-center gap-1.5"><QrCode className="w-3.5 h-3.5 text-gold shrink-0" /> Print Counter QR Standee from your Website</li>
              <li className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-gold shrink-0" /> Pick a Showcase Style + Font in Website Studio</li>
              <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-gold shrink-0" /> Post 1 product or 10-sec template in Chanikya Sabha</li>
              <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-gold shrink-0" /> Add 3 trusted suppliers or buyers to your Circle</li>
            </ul>
          </div>

          <div className="p-4 rounded-2xl border border-border bg-surface-2 space-y-2">
            <div className="text-xs font-semibold text-ink">Embed your Chanikya Verified Badge &amp; Store on any website:</div>
            <pre className="overflow-x-auto text-[11px] font-mono-tabular text-gold p-2 rounded-lg bg-bg border border-border">
              {published.embed_script}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(published.embed_script).catch(() => undefined);
                setCopiedEmbed(true);
                window.setTimeout(() => setCopiedEmbed(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold hover:underline cursor-pointer"
            >
              {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedEmbed ? "Copied embed script" : "Copy 1-line embed snippet"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-gold/40 bg-gold/10 text-gold text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          Free Forever · All Countries · 1-Click Website &amp; Photos
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink">
          {t("onboarding_title", "Create Your Free Business Website & Listing")}
        </h1>
        <p className="text-sm text-ink-dim">
          {t(
            "onboarding_explain",
            "Start from what you searched — categories auto-fill, up to 50 photos upload compressed, and Admin verifies legal & website records across all countries.",
          )}
        </p>

        {/* 1-Click Beginner Sample Loaders */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="font-semibold text-ink-dim">Try Beginner Example:</span>
          {[
            {
              label: "Dental Hospital",
              patch1: {
                archetype: "business" as const,
                tradeName: "Guntur Smile & Implant Hospital",
                city: "Guntur",
                suburb: "Brodipet",
                categoryQuery: "Dental Hospitals",
                selectedCategory: "Dentists",
                tagline: "Root Canal, Dental Implants & Family Smile Care",
                phone: "+91 863 224 5500",
                externalWebsite: "https://example.com",
              },
              patch2: { business_type: "service_provider", council_license_id: "" },
            },
            {
              label: "Specialist Doctor (With Proof)",
              patch1: {
                archetype: "freelancer_pro" as const,
                tradeName: "Dr. Kavya Rao (MDS)",
                city: "Guntur",
                suburb: "Arundelpet",
                categoryQuery: "Orthodontists",
                selectedCategory: "Orthodontists",
                tagline: "Clear Aligners & Braces Specialist · 9 Years Exp",
                phone: "+91 98490 12399",
                externalWebsite: "https://example.com",
              },
              patch2: { business_type: "freelancer", council_license_id: "DCI-AP-99881", pro_headline: "MDS Orthodontist & Smile Specialist" },
            },
            {
              label: "Paint / Hardware Store",
              patch1: {
                archetype: "business" as const,
                tradeName: "JC Paints & Coatings",
                city: "Chilakaluripet",
                suburb: "Main Road",
                categoryQuery: "Paint Shops",
                selectedCategory: "Hardware & Paint Dealers",
                tagline: "Interior Emulsions, Industrial Coatings & Waterproofing",
                phone: "+91 98480 44556",
              },
              patch2: { business_type: "retail_b2c", council_license_id: "" },
            },
          ].map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setStep1((prev) => ({ ...prev, ...ex.patch1 }));
                setStep2((prev) => ({ ...prev, ...ex.patch2 }));
              }}
              className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 font-semibold text-gold hover:bg-gold/20 cursor-pointer"
            >
              + {ex.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 space-y-2.5">
        <div className="text-xs font-bold text-gold uppercase tracking-wider">30-Second Express Starter — Pick Your Goal First:</div>
        <div className="grid gap-2 sm:grid-cols-4">
          {[
            { label: "Local Shop / Brand", archetype: "business" as const, cat: "Retail & Kirana", mode: "local_radius" as const, tag: "Quality products directly from our local store with zero middlemen." },
            { label: "B2B Factory / Exporter", archetype: "business" as const, cat: "CNC Machining", mode: "nationwide" as const, tag: "Factory-direct wholesale & export lots with transparent MOQ & lead time." },
            { label: "Clinic / Pro Practice", archetype: "freelancer_pro" as const, cat: "Dentists", mode: "walk_in" as const, tag: "Trusted specialist care & transparent fixed-fee appointments." },
            { label: "Indie Studio / Agency", archetype: "freelancer_pro" as const, cat: "Software & IT", mode: "global_remote" as const, tag: "Custom apps, design & consulting — book a live HD video call." },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                setStep1((prev) => ({
                  ...prev,
                  archetype: preset.archetype,
                  serviceMode: preset.mode,
                  selectedCategory: preset.cat,
                  categoryQuery: preset.cat,
                  tagline: prev.tagline || preset.tag,
                }))
              }
              className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-left text-xs font-semibold text-ink hover:border-gold cursor-pointer transition"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-gold/35 bg-gold/5 text-xs text-ink-dim">
        <ShieldAlert className="w-4 h-4 text-gold shrink-0 mt-0.5" />
        <span>
          <strong className="text-ink">Strict Privacy Guard:</strong> Never enter PAN, Aadhaar, SSN, TFN, Emirates ID, passport, driving licence, or personal bank/card details. They are automatically refused by our API and database triggers. Only public commercial registration numbers (GSTIN, EIN, CRN, ABN, Trade License) are accepted.
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step || (s.num === 2 && !validateStep1())) setStep(s.num);
              }}
              className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition cursor-pointer ${
                active
                  ? "border-gold bg-gold/10 text-ink shadow-sm"
                  : done
                    ? "border-emerald-500/40 bg-emerald-500/5 text-ink"
                    : "border-border bg-surface text-ink-dim"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  active ? "bg-gold text-black" : done ? "bg-emerald-600 text-white" : "bg-surface-2 text-ink-dim"
                }`}
              >
                {done ? "✓" : s.num}
              </span>
              <span className="text-xs font-semibold leading-tight">{s.title}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl border border-red-500/40 bg-red-500/10 text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="p-5 sm:p-6 rounded-3xl border border-border bg-surface space-y-6">
        {step === 1 && (
          <ListingStep1Core
            state={step1}
            finalSlug={finalSlug}
            countryConfig={countryConfig}
            categories={categories}
            onChange={(patch) => setStep1((prev) => ({ ...prev, ...patch }))}
          />
        )}

        {step === 2 && (
          <ListingStep2Role
            archetype={step1.archetype}
            countryConfig={countryConfig}
            state={step2}
            onChange={(patch) => setStep2((prev) => ({ ...prev, ...patch }))}
          />
        )}

        {step === 3 && (
          <ListingStep3Verify
            archetype={step1.archetype}
            countryConfig={countryConfig}
            state={step3}
            onChange={(patch) => setStep3((prev) => ({ ...prev, ...patch }))}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-border bg-bg text-ink text-xs font-semibold hover:border-gold/50 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          ) : (
            <span className="text-xs text-ink-dim">Step 1 of 3 · Core Identity &amp; Exact Location</span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-gold text-black text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              Continue to Step {step + 1} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gold text-black text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? statusNote || "Publishing…" : "Publish Live Website, Photos & Proofs"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
