import { useEffect, useState } from "react";
import { Radio, Sparkles, Users, Video } from "lucide-react";
import { api } from "../../api/client";
import type { HelpSignal, SabhaPod } from "../../types";

const SIGNAL_META: Record<HelpSignal, { label: string; badgeClass: string }> = {
  none: { label: "Quiet Focus", badgeClass: "border-[var(--border-subtle)] text-[var(--ink-muted)]" },
  need_backup: { label: "Need Backup", badgeClass: "border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  can_help: { label: "Can Help Peers", badgeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  available_sprint: { label: "Available for Sprint", badgeClass: "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]" },
};

export function PodsPanel({
  onNavigate,
  onStartVideo,
}: {
  onNavigate: (route: string) => void;
  onStartVideo: (title: string) => void;
}) {
  const [pods, setPods] = useState<SabhaPod[]>([]);
  const [myHandle, setMyHandle] = useState("chanikya-erp");
  const [mySignal, setMySignal] = useState<HelpSignal>("can_help");
  const [myTopic, setMyTopic] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const loadPods = () => {
    api.listPods(myHandle || undefined).then((res) => setPods(res.pods)).catch(() => undefined);
  };

  useEffect(() => {
    loadPods();
  }, [myHandle]);

  const submitSignal = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    try {
      const res = await api.updateHelpSignal(myHandle.trim().toLowerCase(), mySignal, myTopic.trim() || undefined);
      setStatus(`Live signal updated for @${res.handle}: ${SIGNAL_META[res.help_signal].label}`);
      loadPods();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not update live signal.");
    }
  };

  return (
    <div className="space-y-5">
      {/* Live "Need Backup / Can Help / Sprint" Switch */}
      <form
        onSubmit={submitSignal}
        className="liquid-glass-pill rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--gold-ink)]">
            <Radio className="h-4 w-4 animate-gold-pulse" />
            <span>No Professional Is Alone · Live Peer Signal Switch</span>
          </div>
          <span className="text-[11px] text-[var(--ink-muted)]">Visible immediately inside 5–15 person pods &amp; Launchpad</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            value={myHandle}
            onChange={(e) => setMyHandle(e.target.value)}
            placeholder="Your showcase @handle"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
          <select
            value={mySignal}
            onChange={(e) => setMySignal(e.target.value as HelpSignal)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          >
            <option value="available_sprint">Available for Sprint</option>
            <option value="can_help">Can Help Peers</option>
            <option value="need_backup">Need Backup (Stuck)</option>
            <option value="none">Quiet Focus (Hide Signal)</option>
          </select>
          <input
            value={myTopic}
            onChange={(e) => setMyTopic(e.target.value)}
            placeholder="Blocker or offer (e.g. Docker TLS / GST review)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            Broadcast Signal
          </button>
        </div>
        {status && <div className="text-xs font-medium text-[var(--ok)]">{status}</div>}
      </form>

      {/* Matched 5-15 Peer Pods Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {pods.map((pod) => (
          <section
            key={pod.id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 hover:border-[var(--border-gold)] transition"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--gold-ink)]">
                    <Sparkles className="h-3 w-3" /> {pod.member_count}/{pod.max_members} Peers · {pod.timezone_band}
                  </div>
                  <h3 className="font-heading text-sm font-bold text-[var(--ink-primary)] mt-0.5">{pod.name}</h3>
                  <p className="text-[11px] text-[var(--ink-muted)]">{pod.craft_focus}</p>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                {pod.peers.map((peer) => {
                  const meta = SIGNAL_META[peer.help_signal] || SIGNAL_META.none;
                  return (
                    <div
                      key={peer.handle}
                      onClick={() => onNavigate(`/u/${peer.handle}`)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-3 py-2 cursor-pointer hover:border-[var(--border-gold)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">{peer.display_name}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>
                      {peer.help_topic && (
                        <p className="mt-1 text-[11px] text-[var(--ink-secondary)] line-clamp-2">{peer.help_topic}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => onStartVideo(`${pod.name} · Pod Peer Huddle`)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1.5 text-[11px] font-bold text-[var(--gold-ink)] cursor-pointer"
              >
                <Video className="h-3 w-3" /> Video Huddle
              </button>
              <button
                type="button"
                onClick={() => {
                  api.joinPod(pod.slug, myHandle.trim().toLowerCase())
                    .then(() => {
                      setStatus(`Joined ${pod.name}`);
                      loadPods();
                    })
                    .catch((err) => setStatus(err instanceof Error ? err.message : "Could not join pod"));
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                <Users className="h-3 w-3" /> {pod.joined ? "In Pod" : "Join Pod"}
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
