import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileText,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import type { BusinessPhoto, BusinessProof, BusinessProofType, PhotoCategory, PhotoQuota } from "../../types";
import { PHOTO_CATEGORY_OPTIONS, PROOF_TYPE_OPTIONS } from "./countryConfigs";

interface SiteGalleryAndProofsProps {
  slug: string;
  photos: BusinessPhoto[];
  photoQuota: PhotoQuota;
  proofs: BusinessProof[];
  onRefresh: () => void;
}

export function SiteGalleryAndProofs({
  slug,
  photos,
  photoQuota,
  proofs,
  onRefresh,
}: SiteGalleryAndProofsProps) {
  const [activeCat, setActiveCat] = useState<string>("all");
  const [lightbox, setLightbox] = useState<BusinessPhoto | null>(null);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [showProofUpload, setShowProofUpload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Photo upload form
  const [photoCat, setPhotoCat] = useState<PhotoCategory>("products_catalog");
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoIsCover, setPhotoIsCover] = useState(false);

  // Proof upload form
  const [proofType, setProofType] = useState<BusinessProofType>("quality_certification");
  const [proofTitle, setProofTitle] = useState("");
  const [proofAuthority, setProofAuthority] = useState("");
  const [proofRef, setProofRef] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofPublic, setProofPublic] = useState(true);
  const [proofFile, setProofFile] = useState<File | undefined>(undefined);

  const filteredPhotos = activeCat === "all" ? photos : photos.filter((p) => p.category === activeCat);
  const usedCats = Array.from(new Set(photos.map((p) => p.category)));

  const handleUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const allowed = Math.min(files.length, photoQuota.remaining);
      let uploaded = 0;
      for (let i = 0; i < allowed; i++) {
        await api.uploadSitePhoto(slug, {
          file: files[i],
          category: photoCat,
          caption: photoCaption.trim() || undefined,
          is_cover: photoIsCover && i === 0,
        });
        uploaded += 1;
      }
      setPhotoCaption("");
      setPhotoIsCover(false);
      setMsg(`Uploaded ${uploaded} photo${uploaded === 1 ? "" : "s"} (${photoQuota.count + uploaded}/${photoQuota.max_allowed}).`);
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Photo upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleSetCover = async (photoId: string) => {
    try {
      await api.updateSitePhoto(slug, photoId, { is_cover: true });
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update cover");
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      await api.deleteSitePhoto(slug, photoId);
      onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not remove photo");
    }
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofTitle.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await api.uploadSiteProof(slug, {
        proof_type: proofType,
        title: proofTitle.trim(),
        issuing_authority: proofAuthority.trim() || undefined,
        reference_number: proofRef.trim() || undefined,
        external_url: proofUrl.trim() || undefined,
        is_public_on_site: proofPublic,
        file: proofFile,
      });
      setProofTitle("");
      setProofAuthority("");
      setProofRef("");
      setProofUrl("");
      setProofFile(undefined);
      setShowProofUpload(false);
      setMsg("Business proof attached to this profile.");
      onRefresh();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Proof upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="px-4 py-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {msg}
        </div>
      )}
      {err && (
        <div className="px-4 py-2.5 rounded-xl border border-red-500/35 bg-red-500/10 text-xs font-medium text-red-600 dark:text-red-400">
          {err}
        </div>
      )}

      {/* 50-Photo Business Gallery */}
      <section className="p-5 rounded-2xl border border-border bg-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <Camera className="w-4 h-4 text-gold" />
              Photo Showcase Gallery
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gold/15 text-gold border border-gold/30">
                {photoQuota.count} / {photoQuota.max_allowed} photos
              </span>
            </h2>
            <p className="text-xs text-ink-dim mt-0.5">
              Businesses & professionals can upload and manage up to <strong>{photoQuota.max_allowed} photos</strong> ({photoQuota.remaining} slots remaining).
            </p>
          </div>
          <button
            type="button"
            disabled={photoQuota.remaining <= 0}
            onClick={() => setShowPhotoUpload((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gold text-black text-xs font-semibold hover:opacity-90 transition cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            {showPhotoUpload ? "Close Uploader" : `Add More Photos (${photoQuota.remaining} left)`}
          </button>
        </div>

        {showPhotoUpload && (
          <div className="p-4 rounded-xl border border-gold/35 bg-gold/5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <select
                value={photoCat}
                onChange={(e) => setPhotoCat(e.target.value as PhotoCategory)}
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              >
                {PHOTO_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <input
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="Caption (e.g. CNC 5-Axis Bay / Storefront Entrance)"
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
              <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gold text-black text-xs font-semibold cursor-pointer hover:opacity-90">
                <Upload className="w-3.5 h-3.5" />
                {busy ? "Uploading…" : "Select Photos (JPG/PNG/WEBP)"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={busy || photoQuota.remaining <= 0}
                  onChange={(e) => handleUploadPhotos(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-ink-dim cursor-pointer">
              <input
                type="checkbox"
                checked={photoIsCover}
                onChange={(e) => setPhotoIsCover(e.target.checked)}
                className="accent-amber-500"
              />
              Set first uploaded photo as website Cover Banner
            </label>
          </div>
        )}

        {usedCats.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCat("all")}
              className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                activeCat === "all" ? "border-gold bg-gold/15 text-gold" : "border-border text-ink-dim"
              }`}
            >
              All ({photos.length})
            </button>
            {usedCats.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                  activeCat === cat ? "border-gold bg-gold/15 text-gold" : "border-border text-ink-dim"
                }`}
              >
                {PHOTO_CATEGORY_OPTIONS.find((c) => c.value === cat)?.label || cat}
              </button>
            ))}
          </div>
        )}

        {filteredPhotos.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-border bg-surface-2/30">
            <Camera className="w-7 h-7 text-gold/70 mx-auto mb-2" />
            <p className="text-xs font-medium text-ink">No gallery photos uploaded yet.</p>
            <p className="text-[11px] text-ink-dim mt-0.5">
              Click <strong>Add More Photos</strong> above to upload up to 50 photos of your shopfront, products, workspace, team, or completed work.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filteredPhotos.map((ph) => (
              <div key={ph.id} className="group relative rounded-xl overflow-hidden border border-border bg-surface-2">
                <button
                  type="button"
                  onClick={() => setLightbox(ph)}
                  className="block w-full text-left cursor-pointer"
                >
                  <img
                    src={ph.image_url}
                    alt={ph.caption || ph.category}
                    className="w-full h-36 object-cover group-hover:scale-105 transition duration-300"
                    loading="lazy"
                  />
                </button>
                <div className="p-2 flex items-center justify-between gap-1">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-ink truncate">
                      {ph.caption || PHOTO_CATEGORY_OPTIONS.find((c) => c.value === ph.category)?.label || ph.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!ph.is_cover && (
                      <button
                        type="button"
                        onClick={() => handleSetCover(ph.id)}
                        title="Set as cover"
                        className="p-1 rounded hover:bg-surface text-ink-dim hover:text-gold cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(ph.id)}
                      title="Remove photo"
                      className="p-1 rounded hover:bg-surface text-ink-dim hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {ph.is_cover && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold text-black shadow">
                    ★ Cover
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Business Proofs & Certificates Wall */}
      <section className="p-5 rounded-2xl border border-border bg-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-gold" />
              Verified Business Proofs & Certificates ({proofs.length})
            </h2>
            <p className="text-xs text-ink-dim mt-0.5">
              Commercial registrations, licenses, ISO/quality certificates, storefront signboard proof, or official brochures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowProofUpload((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-gold/45 bg-gold/10 text-gold text-xs font-semibold hover:bg-gold/20 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {showProofUpload ? "Close Proof Form" : "Add Business Proof"}
          </button>
        </div>

        {showProofUpload && (
          <form onSubmit={handleUploadProof} className="p-4 rounded-xl border border-gold/35 bg-gold/5 space-y-3">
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
                required
                value={proofTitle}
                onChange={(e) => setProofTitle(e.target.value)}
                placeholder="Proof title * (e.g. Trade License / FSSAI Certificate)"
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
              <input
                value={proofAuthority}
                onChange={(e) => setProofAuthority(e.target.value)}
                placeholder="Issuing Authority (e.g. GSTN, Companies House, DMCC)"
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
              <input
                value={proofRef}
                onChange={(e) => setProofRef(e.target.value)}
                placeholder="Public Registration / Certificate Number"
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
              <input
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="Or official verification URL (https://…)"
                className="px-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
              <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-border bg-surface text-xs text-ink cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-gold" />
                <span className="truncate">{proofFile ? proofFile.name : "Upload Image or PDF (max 10 MB)"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setProofFile(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-ink-dim cursor-pointer">
                <input
                  type="checkbox"
                  checked={proofPublic}
                  onChange={(e) => setProofPublic(e.target.checked)}
                  className="accent-amber-500"
                />
                Showcase publicly on this Business Website (never include personal IDs or bank details)
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-gold text-black text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? "Attaching…" : "Save Business Proof"}
              </button>
            </div>
          </form>
        )}

        {proofs.length === 0 ? (
          <p className="text-xs text-ink-dim">
            No commercial proofs uploaded yet. Owners can attach trade licenses, GST/VAT/EIN/ABN certificates, ISO quality certs, storefront signboard photos, or company brochures anytime.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {proofs.map((pr) => (
              <div key={pr.id} className="p-3.5 rounded-xl border border-border bg-surface-2/40 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-ink">{pr.title}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        pr.verification_status === "verified"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-gold/15 text-gold"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {pr.verification_status === "verified" ? "Verified" : "Submitted"}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink-dim">
                    {PROOF_TYPE_OPTIONS.find((t) => t.value === pr.proof_type)?.label || pr.proof_type}
                    {pr.issuing_authority ? ` · ${pr.issuing_authority}` : ""}
                  </div>
                  {pr.reference_number && (
                    <div className="text-[11px] font-mono text-ink">Ref: {pr.reference_number}</div>
                  )}
                  {pr.file_url && (
                    <a
                      href={pr.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold hover:underline pt-0.5"
                    >
                      <FileText className="w-3 h-3" /> View Attached Proof <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute -top-10 right-0 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightbox.image_url}
              alt={lightbox.caption || lightbox.category}
              className="w-full max-h-[80vh] object-contain rounded-2xl border border-gold/30 bg-black"
            />
            {lightbox.caption && (
              <div className="mt-2 text-center text-sm text-white/90">{lightbox.caption}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
