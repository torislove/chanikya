import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useAppState, speakText } from "../context/AppStateContext";
import { BuddhiSparkIcon } from "./SanskritIcons";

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
  } = useAppState();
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
    rec.lang = lang === "hi" ? "hi-IN" : lang === "ar" ? "ar-AE" : "en-US";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        askBuddhi(transcript, { speak: true });
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <aside
      aria-label="Buddhi Conversational AI"
      className="flex h-full w-full sm:w-[390px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-chrome)] shadow-[var(--shadow-soft)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <BuddhiSparkIcon className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            Buddhi · बुद्धि AI
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) window.speechSynthesis?.cancel();
            }}
            title={autoSpeak ? "Auto-Speak Talk-Back ON" : "Auto-Speak Muted"}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
              autoSpeak
                ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
            }`}
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{autoSpeak ? "Talk-Back ON" : "Muted"}</span>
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

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {buddhiMessages.length === 0 && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3 text-xs">
            <p className="font-semibold text-[var(--ink-primary)]">
              Ask me anything across Businesses, Study, Jobs, or X-Ray — I read live backend facts and talk back.
            </p>
            <div className="space-y-1.5">
              {[
                "Find dentists in Bengaluru with verified contact",
                "Explain linear algebra and find free OpenStax books",
                "Show student internships or CNC roles",
                "Inspect koramangala.example",
              ].map((sample) => (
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
                : "mr-2 border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-primary)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              <span>{msg.role === "user" ? "You" : `Buddhi · ${msg.model || "grounded"}`}</span>
              {msg.role === "assistant" && (
                <button
                  type="button"
                  onClick={() => speakText(msg.content, lang)}
                  className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline cursor-pointer"
                >
                  <Volume2 className="h-3 w-3" /> Speak
                </button>
              )}
            </div>
            <p className="leading-relaxed text-xs">{msg.content}</p>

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
            Thinking across Artha, Gurukul, Kārya &amp; X-Ray…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          const next = input;
          setInput("");
          askBuddhi(next);
        }}
        className="border-t border-[var(--border-subtle)] p-3 flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={startVoice}
          title="Speak to Buddhi (Hands-Free Talk-Back)"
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
          placeholder="Ask follow-up in Business or Study…"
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
