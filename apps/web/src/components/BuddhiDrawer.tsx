import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useAppState, speakText } from "../context/AppStateContext";
import { getThemeMeta } from "../themeRegistry";
import type { BuddhiActionWidget, SearchScope } from "../types";
import { BuddhiActionWidgetCard } from "./BuddhiActionWidgetCard";
import { SacredMedallion } from "./SacredMedallion";

type BuddhiTab = "ai_chat" | "voice" | "inline_form" | "resume_studio";

const STUDIO_TABS: Array<{ id: BuddhiTab; label: string }> = [
  { id: "ai_chat", label: "Buddhi AI" },
  { id: "voice", label: "Vāk Voice" },
  { id: "inline_form", label: "Inline Form" },
  { id: "resume_studio", label: "Patra Resume" },
];

const THEME_SAMPLES: Record<SearchScope, string[]> = {
  dhyana: [
    "Inspect koramangala.example",
    "Find dentists in Bengaluru with verified contact",
    "Build my Patra ATS resume for Python intern",
  ],
  artha: [
    "Find dentists in Bengaluru with verified contact",
    "Add my shop Narmada Ceramics in Indore",
    "Inspect koramangala.example",
  ],
  gurukul: [
    "Explain linear algebra and find free OpenStax books",
    "Save study note to Kosha for computer science",
    "Build my Patra resume for AI Research Intern",
  ],
  karya: [
    "Build my Patra ATS resume as a CNC Machinist in Pune",
    "Show student internships or CNC roles",
    "Post a job for Electrical Technician in Bengaluru",
  ],
  showcase: [
    "Enroll my @meera showcase portfolio",
    "Find verified Showcase contractors",
  ],
  kavacha: [
    "Why does Kavacha refuse PAN and Aadhaar?",
    "Check koramangala.example",
  ],
  buddhi: [
    "Build my Patra ATS resume for React Developer",
    "Find dentists in Bengaluru with verified contact",
    "Add my shop Narmada Ceramics in Indore",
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
    lang,
    navigate,
    searchScope,
    resolvedTheme,
  } = useAppState();
  const [studioTab, setStudioTab] = useState<BuddhiTab>("ai_chat");
  const [formKind, setFormKind] = useState<BuddhiActionWidget["type"]>("business_form");
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const themeMeta = getThemeMeta(resolvedTheme);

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
    rec.lang = lang === "hi" ? "hi-IN" : lang === "ar" ? "ar-AE" : "en-US";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setStudioTab("ai_chat");
        askBuddhi(transcript, { speak: true });
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const samples = THEME_SAMPLES[searchScope] || THEME_SAMPLES.buddhi;

  return (
    <aside
      aria-label="Buddhi Conversational AI"
      className="relative z-20 flex h-full w-full sm:w-[420px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-chrome)]/95 backdrop-blur-xl shadow-[var(--shadow-soft)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <SacredMedallion scope={searchScope} size={28} active />
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent)] truncate">
              Buddhi · {searchScope}
            </div>
            <div className="text-[10px] text-[var(--ink-muted)] truncate">{themeMeta.name}</div>
          </div>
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
            title={autoSpeak ? "Vāk Auto-Speak Talk-Back ON" : "Auto-Speak Muted"}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
              autoSpeak
                ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
            }`}
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{autoSpeak ? "Vāk ON" : "Muted"}</span>
          </button>
          <button
            type="button"
            onClick={clearBuddhi}
            title="Clear conversation"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBuddhiOpen(false)}
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4 Integrated Studio Tabs matching Sacred Medallion UX */}
      <div className="grid grid-cols-4 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-1.5">
        {STUDIO_TABS.map((t) => {
          const active = studioTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setStudioTab(t.id)}
              className={`rounded-lg py-1.5 text-[11px] font-medium transition cursor-pointer ${
                active
                  ? "border border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {studioTab === "voice" && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-center space-y-4">
            <SacredMedallion scope="buddhi" size={88} active={listening} />
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[var(--accent)]">Vāk Hands-Free Voice Studio</div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Speak in 100+ languages under {themeMeta.name}. Responses speak aloud automatically and execute inside Buddhi AI.
              </p>
            </div>
            <button
              type="button"
              onClick={startVoice}
              className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-semibold cursor-pointer transition ${
                listening
                  ? "border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                  : "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? "Listening… Tap to Stop" : "Start Vāk Voice Session"}
            </button>
          </div>
        )}

        {studioTab === "inline_form" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["business_form", "Add Business"],
                  ["job_form", "Post Job"],
                  ["showcase_form", "Showcase @handle"],
                  ["kosha_note", "Kosha Note"],
                ] as Array<[BuddhiActionWidget["type"], string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFormKind(id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                    formKind === id
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <BuddhiActionWidgetCard
              key={formKind}
              widget={{ type: formKind, title: "Direct Submission Form", data: { country: "IN", city: "Bengaluru" } }}
            />
          </div>
        )}

        {studioTab === "resume_studio" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-[11px] text-[var(--ink-secondary)]">
              Build an ATS-friendly resume straight from Chanikya — export standard JSON Resume or print directly to crisp PDF with zero sign-in walls.
            </div>
            <BuddhiActionWidgetCard
              widget={{
                type: "patra_resume",
                title: "Patra ATS Resume Studio",
                data: {
                  name: "Aarav Sharma",
                  label: "Full-Stack / Operations Specialist",
                  city: "Bengaluru",
                  country: "IN",
                  summary: "Focused builder with verified hands-on execution, clear documentation, and reliable client delivery.",
                  skills: ["Problem Solving", "Documentation", "TypeScript", "SQL"],
                },
              }}
            />
          </div>
        )}

        {studioTab === "ai_chat" && (
          <>
            {buddhiMessages.length === 0 && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3 text-xs">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Synced to <span className="text-[var(--accent)]">{themeMeta.name}</span> — ask questions, speak via Vāk voice, open live forms, or generate your Patra ATS Resume.
                </p>
                <div className="space-y-1.5">
                  {samples.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => askBuddhi(sample)}
                      className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2 text-left text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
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
                className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                  msg.role === "user"
                    ? "ml-6 border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                    : "mr-1 border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-primary)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  <span>{msg.role === "user" ? "You" : msg.persona_label || `Buddhi · ${msg.model || "grounded"}`}</span>
                  {msg.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() => speakText(msg.content, lang, searchScope)}
                      className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Volume2 className="h-3 w-3" /> Speak
                    </button>
                  )}
                </div>
                <p className="leading-relaxed text-xs">{msg.content}</p>

                {msg.action_widget && <BuddhiActionWidgetCard widget={msg.action_widget} />}

                {msg.highlights && msg.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {msg.highlights.map((h) => (
                      <span key={h} className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                        {h}
                      </span>
                    ))}
                  </div>
                )}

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
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Open full map &amp; cards →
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
                        className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {buddhiBusy && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-xs text-[var(--ink-muted)]">
                Synthesizing under {themeMeta.name}…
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
          setStudioTab("ai_chat");
          askBuddhi(next);
        }}
        className="border-t border-[var(--border-subtle)] p-3 flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={startVoice}
          title="Speak to Buddhi (Hands-Free Vāk Voice)"
          className={`rounded-xl border p-2 cursor-pointer ${
            listening
              ? "border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--accent)]"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask ${searchScope} or say "build my resume"…`}
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--border-gold)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={buddhiBusy}
          className="rounded-xl bg-[var(--accent)] p-2 text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
