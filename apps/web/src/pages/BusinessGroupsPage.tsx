import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, MapPin, MessageCircle, Plus, Send, UserPlus, Users, Video, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { useTranslation } from "react-i18next";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { getSubscriberId } from "../components/site/templateConfigs";
import { AddToCircleModal } from "../components/sabha/CirclesPanel";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import { PodsPanel } from "../components/sabha/PodsPanel";
import type { BusinessGroup, BusinessSiteProfile, ChanikyaCircle, GroupMember, GroupThread } from "../types";

export function BusinessGroupsPage({ initialSlug }: { initialSlug?: string }) {
  const { country, navigate } = useAppState();
  const { t } = useTranslation();
  const [groups, setGroups] = useState<BusinessGroup[]>([]);
  const [sites, setSites] = useState<BusinessSiteProfile[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug || null);
  const [activeGroup, setActiveGroup] = useState<{
    group: BusinessGroup;
    members: GroupMember[];
    threads: GroupThread[];
  } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedProfileSlug, setSelectedProfileSlug] = useState("");
  const subscriberId = useMemo(() => getSubscriberId(), []);
  const [circles, setCircles] = useState<ChanikyaCircle[]>([]);
  const [circleTarget, setCircleTarget] = useState<{ slug: string; name: string } | null>(null);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);
  const [tabMode, setTabMode] = useState<"groups" | "pods">("pods");

  useEffect(() => {
    api.listCircles(subscriberId).then((res) => setCircles(res.circles)).catch(() => undefined);
  }, [subscriberId]);

  useEffect(() => {
    setSelectedSlug(initialSlug || null);
  }, [initialSlug]);

  const loadGroups = useCallback(() => {
    api
      .listGroups({ country: country !== "ALL" ? country : undefined })
      .then((res) => setGroups(res.groups))
      .catch(() => undefined);
  }, [country]);

  const loadDetail = useCallback((slug: string) => {
    api
      .getGroup(slug)
      .then(setActiveGroup)
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Group not found."));
  }, []);

  useEffect(() => {
    loadGroups();
    api
      .listSites()
      .then((res) => {
        setSites(res.sites);
        if (res.sites[0]) setSelectedProfileSlug((prev) => prev || res.sites[0].slug);
      })
      .catch(() => undefined);
  }, [loadGroups]);

  useEffect(() => {
    if (selectedSlug) loadDetail(selectedSlug);
    else setActiveGroup(null);
  }, [selectedSlug, loadDetail]);

  const handleCreateGroup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.createGroup({
        name: String(fd.get("name") || "").trim(),
        industry: String(fd.get("industry") || "").trim(),
        city: String(fd.get("city") || "").trim(),
        country: String(fd.get("country") || "IN").trim().toUpperCase(),
        description: String(fd.get("description") || "").trim(),
        founder_profile_slug: String(fd.get("founder_profile_slug") || selectedProfileSlug),
      });
      setShowCreate(false);
      setStatusMsg(res.detail);
      loadGroups();
      navigate(`/groups/${res.group.slug}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create group.");
    }
  };

  const handleJoin = async () => {
    if (!selectedSlug || !selectedProfileSlug) return;
    setErrorMsg(null);
    try {
      const res = await api.joinGroup(selectedSlug, selectedProfileSlug);
      setStatusMsg(res.detail);
      loadDetail(selectedSlug);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not join group.");
    }
  };

  const handlePostThread = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedSlug) return;
    setErrorMsg(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.createGroupThread(selectedSlug, {
        profile_slug: String(fd.get("profile_slug") || selectedProfileSlug),
        thread_type: String(fd.get("thread_type") || "sourcing_rfq"),
        title: String(fd.get("title") || "").trim(),
        body: String(fd.get("body") || "").trim(),
      });
      setStatusMsg(res.detail);
      e.currentTarget.reset();
      loadDetail(selectedSlug);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not post thread.");
    }
  };

  if (selectedSlug && activeGroup) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 space-y-5">
        <button type="button" onClick={() => navigate("/groups")} className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer">
          <ArrowLeft className="h-3.5 w-3.5" /> All Community Groups
        </button>

        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[var(--brand-gold)]">
                {activeGroup.group.industry} · {activeGroup.group.city}, {formatCountry(activeGroup.group.country)}
              </div>
              <h1 className="mt-1 font-heading text-2xl font-bold">{activeGroup.group.name}</h1>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{activeGroup.group.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  api.createRtcRoom({
                    title: `${activeGroup.group.name} · Live Community Meetup`,
                    host_name: "Community Member",
                    call_mode: "video",
                  }).then((room) => setActiveCall({ roomId: room.room_id, title: room.title })).catch(() => undefined);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-gold)] cursor-pointer"
              >
                <Video className="h-3.5 w-3.5" /> Group Video Call
              </button>
              <select
                value={selectedProfileSlug}
                onChange={(e) => setSelectedProfileSlug(e.target.value)}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
              >
                {sites.map((s) => (
                  <option key={s.slug} value={s.slug}>{s.trade_name}</option>
                ))}
              </select>
              <button type="button" onClick={handleJoin} className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
                Join Group
              </button>
            </div>
          </div>
        </section>

        {statusMsg && <div className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs text-[var(--ok)]">{statusMsg}</div>}
        {errorMsg && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{errorMsg}</div>}

        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          {/* B2B Sourcing & Discussion Threads */}
          <div className="space-y-4">
            <form onSubmit={handlePostThread} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
              <div className="font-heading text-sm font-bold">Post B2B Request, Announcement, or Referral</div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <select name="profile_slug" defaultValue={selectedProfileSlug} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                  {sites.map((s) => <option key={s.slug} value={s.slug}>{s.trade_name}</option>)}
                </select>
                <select name="thread_type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                  <option value="sourcing_rfq">B2B Sourcing / RFQ</option>
                  <option value="announcement">Industry Announcement</option>
                  <option value="referral">Trusted Supplier Referral</option>
                  <option value="discussion">Business Discussion</option>
                </select>
              </div>
              <input name="title" required minLength={3} placeholder="Thread title…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <textarea name="body" required minLength={10} rows={2} placeholder="Share specifications, quantities, city, or partnership details…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
                <Send className="h-3.5 w-3.5" /> Post to Group
              </button>
            </form>

            {activeGroup.threads.map((t) => {
              const waDigits = (t.whatsapp || "").replace(/[^0-9]/g, "");
              return (
                <article key={t.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button type="button" onClick={() => navigate(`/b/${t.profile_slug}`)} className="font-semibold hover:underline cursor-pointer">
                      {t.trade_name}
                    </button>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--brand-gold)]">
                      {t.thread_type.replaceAll("_", " ")}
                    </span>
                  </div>
                  <h3 className="font-heading text-sm font-bold">{t.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">{t.body}</p>
                  {waDigits && (
                    <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ok)] hover:underline">
                      <MessageCircle className="h-3.5 w-3.5" /> Reply on WhatsApp
                    </a>
                  )}
                </article>
              );
            })}
          </div>

          {/* Verified Member Roster */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 h-fit">
            <div className="font-heading text-sm font-bold">Verified Members ({activeGroup.members.length})</div>
            <div className="space-y-2.5">
              {activeGroup.members.map((m) => (
                <div
                  key={m.slug}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--border-gold)]"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/b/${m.slug}`)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold truncate">{m.trade_name}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">{m.category} · {m.city}</div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      title={`Add ${m.trade_name} to Circle`}
                      onClick={() => setCircleTarget({ slug: m.slug, name: m.trade_name })}
                      className="rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--brand-gold)] cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={`Video call ${m.trade_name}`}
                      onClick={() => {
                        api.createRtcRoom({
                          title: `${m.trade_name} · Community Call`,
                          host_name: "Community Member",
                          profile_slug: m.slug,
                          call_mode: "video",
                        }).then((room) => setActiveCall({ roomId: room.room_id, title: room.title })).catch(() => undefined);
                      }}
                      className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] p-1.5 text-[var(--brand-gold)] cursor-pointer"
                    >
                      <Video className="h-3.5 w-3.5" />
                    </button>
                    <VerificationBadge level={m.verification_level} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
        {circleTarget && (
          <AddToCircleModal
            subscriberId={subscriberId}
            targetSlug={circleTarget.slug}
            targetName={circleTarget.name}
            circles={circles}
            onAdded={(msg) => {
              setStatusMsg(msg);
              api.listCircles(subscriberId).then((res) => setCircles(res.circles)).catch(() => undefined);
            }}
            onClose={() => setCircleTarget(null)}
          />
        )}
        {activeCall && (
          <VideoCallModal
            roomId={activeCall.roomId}
            title={activeCall.title}
            displayName="Community Member"
            onClose={() => setActiveCall(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Users className="h-4 w-4" /> City &amp; Industry Business Communities
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">{t("groups_hero_title")}</h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Connect with genuine businesses and professionals in your city or industry for B2B sourcing, referrals, and collaboration.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--border-gold)] bg-[var(--bg-panel)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTabMode("pods")}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${tabMode === "pods" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-secondary)]"}`}
            >
              Peer Micro-Pods (5-15)
            </button>
            <button
              type="button"
              onClick={() => setTabMode("groups")}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${tabMode === "groups" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-secondary)]"}`}
            >
              Trade Guilds ({groups.length})
            </button>
          </div>
          {tabMode === "groups" && (
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
            >
              {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showCreate ? "Close" : "Start a Community Group"}
            </button>
          )}
        </div>
      </div>

      {tabMode === "pods" ? (
        <>
          <PodsPanel
            onNavigate={navigate}
            onStartVideo={(title) => {
              api.createRtcRoom({ title, host_name: "Pod Peer", call_mode: "video" })
                .then((room) => setActiveCall({ roomId: room.room_id, title: room.title }))
                .catch(() => undefined);
            }}
          />
          {activeCall && (
            <VideoCallModal
              roomId={activeCall.roomId}
              title={activeCall.title}
              displayName="Pod Peer"
              onClose={() => setActiveCall(null)}
            />
          )}
        </>
      ) : (
        <>

      {showCreate && (
        <form onSubmit={handleCreateGroup} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="font-heading text-sm font-bold">Create a New Business or Professional Community</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input name="name" required minLength={3} placeholder="Group Name (e.g. Bengaluru Founders & Clinics)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="industry" required placeholder="Industry (e.g. Manufacturing, Healthcare, Legal)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="city" required placeholder="City" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="country" required maxLength={2} defaultValue={country === "ALL" ? "IN" : country} placeholder="Country (IN, US, AE)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
            <select name="founder_profile_slug" defaultValue={selectedProfileSlug} className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
              {sites.map((s) => <option key={s.slug} value={s.slug}>Founder: {s.trade_name}</option>)}
            </select>
          </div>
          <textarea name="description" required minLength={10} rows={2} placeholder="What businesses or professionals belong here, and how members collaborate…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          {errorMsg && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{errorMsg}</div>}
          <button type="submit" className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
            Create Group
          </button>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {groups.map((g) => (
          <article
            key={g.slug}
            onClick={() => navigate(`/groups/${g.slug}`)}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 hover:border-[var(--border-gold)] transition cursor-pointer"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--brand-gold)]">{g.industry}</span>
                <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                  <MapPin className="h-3 w-3" /> {g.city}, {formatCountry(g.country)}
                </span>
              </div>
              <h2 className="font-heading text-base font-bold">{g.name}</h2>
              <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{g.description}</p>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-muted)]">
              <span>{g.member_count || 0} members · {g.thread_count || 0} threads</span>
              <span className="font-semibold text-[var(--brand-gold)]">Open Group →</span>
            </div>
          </article>
        ))}
      </div>
        </>
      )}
    </div>
  );
}
