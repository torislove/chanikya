import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Sparkles, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useAppState, speakText } from "../context/AppStateContext";
import type { BuddhiActionWidget, SearchScope } from "../types";
import { BuddhiActionWidgetCard } from "./BuddhiActionWidgetCard";

type AssistantTab = "chat" | "forms";

const TABS: Array<{ id: AssistantTab; label: string }> = [
  { id: "chat", label: "Business AI" },
  { id: "forms", label: "Quick Actions" },
];

const SAMPLES: Record<SearchScope, string[]> = {
  all: [
    "Find dentists in Bengaluru with verified contact",
    "List my shop Narmada Ceramics in Indore",
    "Post a job for CNC Machinist in Pune",
  ],
  business: [
    "Find dentists in Bengaluru with verified contact",
    "List my shop Narmada Ceramics in Indore",
    "Inspect koramangala.example",
  ],
  sites: [
    "Create website for Narmada Ceramics in Indore",
    "Find packaging suppliers in Mumbai",
  ],
  feed: [
    "Show B2B wholesale packaging offers in Mumbai",
    "Find dentists in Bengaluru with verified contact",
  ],
  groups: [
    "Find Pune CNC manufacturing groups",
    "Find Dubai India logistics groups",
  ],
  jobs: [
    "Post a job for Electrical Technician in Bengaluru",
    "Show local trade jobs vs remote roles",
  ],
  showcase: [
    "Create my @meera showcase page",
    "Find verified businesses and contractors",
  ],
  ai: [
    "List my shop Narmada Ceramics in Indore",
    "Find dentists in Bengaluru with verified contact",
    "Post a job for Operations Manager in Mumbai",
  ],
};

export function BuddhiDrawer() {
  const {
    buddhiOpen,
    setBuddhiOpen,
    buddhiMessages,
    buddhiBusy,
    autoSpeak,
    setAutoSpeak,
    askBuddhi,
    clearBuddhi,
    navigate,
    searchScope,
  } = useAppState();
  const [tab, setTab] = useState<AssistantTab>("chat");
  const [formKind, setFormKind] = useState<BuddhiActionWidget["type"]>("business_form");
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [buddhiMessages, buddhiBusy]);

  if (!buddhiOpen) return null;

  const startVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    if (listening) {
      setListening(false);
      return;
    }
    setListening(true);
    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setTab("chat");
        askBuddhi(transcript, { speak: true });
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const samples = SAMPLES[searchScope] || SAMPLES.all;

  return (
    <aside
      aria-label="Buddhi AI"
      className="absolute inset-0 z-20 flex h-full w-full sm:relative sm:w-[400px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />
          <span className="font-heading text-sm font-semibold text-[var(--ink-primary)] truncate">Buddhi AI</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => window.speechSynthesis?.cancel()}
            title="Stop speaking"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) window.speechSynthesis?.cancel();
            }}
            title={autoSpeak ? "Voice replies ON" : "Voice replies muted"}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
              autoSpeak
                ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
            }`}
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{autoSpeak ? "Voice ON" : "Muted"}</span>
          </button>
          <button
            type="button"
            onClick={clearBuddhi}
            title="Clear chat"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBuddhiOpen(false)}
            aria-label="Close Business AI"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1.5">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg py-1.5 text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {tab === "forms" && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["business_form", "List Business"],
                  ["job_form", "Post a Job"],
                  ["showcase_form", "Showcase"],
                ] as Array<[BuddhiActionWidget["type"], string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFormKind(id)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-medium cursor-pointer ${
                    formKind === id
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <BuddhiActionWidgetCard
              key={formKind}
              widget={{ type: formKind, title: "Quick Form", data: { country: "IN", city: "Bengaluru" } }}
            />
          </div>
        )}

        {tab === "chat" && (
          <>
            {buddhiMessages.length === 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3 text-xs">
                <p className="font-medium text-[var(--ink-primary)]">
                  Trained strictly on location-based business data, customer listings, and fee-free jobs. Ask in plain English:
                </p>
                <div className="space-y-1.5">
                  {samples.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => askBuddhi(sample)}
                      className="block w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {buddhiMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                  msg.role === "user"
                    ? "ml-6 border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                    : "mr-1 border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-primary)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                  <span className="font-medium">{msg.role === "user" ? "You" : msg.persona_label || "Business AI"}</span>
                  {msg.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() => speakText(msg.content)}
                      className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      <Volume2 className="h-3 w-3" /> Read aloud
                    </button>
                  )}
                </div>
                <p className="leading-relaxed text-xs">{msg.content}</p>

                {msg.visual_cards && msg.visual_cards.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {msg.visual_cards.slice(0, 4).map((vc, idx) => {
                      const waNum = (vc.whatsapp || vc.phone || "").replace(/[^0-9]/g, "");
                      return (
                        <div
                          key={`${vc.route}-${idx}`}
                          className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-2.5 flex gap-2.5 items-start"
                        >
                          {vc.image_url && (
                            <img
                              src={vc.image_url}
                              alt={vc.title}
                              className="w-14 h-14 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => navigate(vc.route)}
                                className="text-xs font-bold text-[var(--ink-primary)] hover:text-[var(--brand-gold)] text-left truncate cursor-pointer"
                              >
                                {vc.title}
                              </button>
                              {vc.price && (
                                <span className="font-mono-tabular text-[11px] font-bold text-[var(--brand-gold)] shrink-0">
                                  {vc.price}
                                </span>
                              )}
                            </div>
                            {vc.subtitle && <div className="text-[10px] text-[var(--ink-muted)] truncate">{vc.subtitle}</div>}
                            {vc.badges && vc.badges.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {vc.badges.map((b) => (
                                  <span key={b} className="rounded-full bg-[var(--ok-soft)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--ok)]">
                                    ✓ {b}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-2 pt-0.5 text-[10px] font-semibold">
                              <button
                                type="button"
                                onClick={() => navigate(vc.route)}
                                className="text-[var(--brand-gold)] hover:underline cursor-pointer"
                              >
                                Open Website &amp; Photos →
                              </button>
                              {waNum && (
                                <a
                                  href={`https://wa.me/${waNum}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[var(--ok)] hover:underline"
                                >
                                  WhatsApp
                                </a>
                              )}
                              {vc.directions_url && (
                                <a
                                  href={vc.directions_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[var(--ink-muted)] hover:underline"
                                >
                                  Directions ↗
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {msg.action_widget && <BuddhiActionWidgetCard widget={msg.action_widget} />}

                {msg.intelligence && msg.intelligence.businesses.cards.length > 0 && (
                  <div className="space-y-1 border-t border-[var(--border-subtle)] pt-2">
                    {msg.intelligence.businesses.cards.slice(0, 2).map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium truncate">{c.name}</span>
                        <span className="font-mono-tabular text-[var(--ok)] shrink-0">{c.primary_contact || c.city}</span>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => navigate(`/omni?q=${encodeURIComponent(msg.intelligence!.parsed.raw)}`)}
                      className="text-[11px] font-semibold text-[var(--ink-primary)] hover:underline cursor-pointer"
                    >
                      View all business results →
                    </button>
                  </div>
                )}

                {msg.followups && msg.followups.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {msg.followups.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => askBuddhi(f)}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {buddhiBusy && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-xs text-[var(--ink-muted)]">
                Searching verified business data…
              </div>
            )}
            <div ref={endRef} />
          </>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          const next = input;
          setInput("");
          setTab("chat");
          askBuddhi(next);
        }}
        className="border-t border-[var(--border-subtle)] p-3 flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={startVoice}
          title="Speak your business question"
          className={`rounded-lg border p-2 cursor-pointer ${
            listening
              ? "border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
              : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about businesses, jobs, or say “list my business”…"
          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--border-gold)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={buddhiBusy}
          className="rounded-lg bg-[var(--accent)] p-2 text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
