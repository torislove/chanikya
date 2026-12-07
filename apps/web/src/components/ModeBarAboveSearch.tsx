import { Mic, MicOff, Search } from "lucide-react";
import { useState } from "react";
import { useAppState } from "../context/AppStateContext";
import { getStrings } from "../i18n/translations";
import type { SearchScope } from "../types";
import { MedallionIcon } from "./MedallionIcon";

interface ModeBarAboveSearchProps {
  query: string;
  onQueryChange: (val: string) => void;
  onSubmit: (queryText: string, scope: SearchScope) => void;
}

export function ModeBarAboveSearch({ query, onQueryChange, onSubmit }: ModeBarAboveSearchProps) {
  const { searchScope, selectSacredScope, lang, askBuddhi } = useAppState();
  const t = getStrings(lang);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const pills: Array<{
    id: SearchScope;
    label: string;
    sanskrit: string;
    sub: string;
    desc: string;
  }> = [
    { id: "dhyana", label: t.modes.dhyana, sanskrit: "ध्यान", sub: "Focus", desc: "Undivided attention · Search only" },
    { id: "artha", label: t.modes.artha, sanskrit: "अर्थ", sub: "Commerce", desc: "Businesses, suppliers & registries" },
    { id: "gurukul", label: t.modes.gurukul, sanskrit: "गुरुकुल", sub: "Study", desc: "Open papers, books & Kosha vault" },
    { id: "karya", label: t.modes.karya, sanskrit: "कार्य", sub: "Jobs & Patra", desc: "3-lane fee-free roles & CV" },
    { id: "showcase", label: t.modes.showcase, sanskrit: "प्रतिष्ठा", sub: "Guilds", desc: "Verified proof-of-work profiles" },
    { id: "kavacha", label: t.modes.kavacha, sanskrit: "कवच", sub: "Shield", desc: "Family protection & tracker block" },
    { id: "buddhi", label: t.modes.buddhi, sanskrit: "बुद्धि", sub: "Vāk AI", desc: "Conversational AI, Forms & Voice" },
  ];

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote("Voice microphone is ready when your browser supports Web Speech or Vāk Whisper sidecar.");
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    setVoiceNote(null);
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
        onQueryChange(transcript);
        askBuddhi(transcript, { speak: true });
      }
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceNote("Could not access microphone. Check browser mic permissions.");
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="w-full space-y-3.5">
      {/* Symmetrical Equal-Height Sacred Medallion Dock (inline SVGs, zero image failures) */}
      <div
        role="tablist"
        aria-label="Chanikya Sacred Medallion Dock"
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2"
      >
        {pills.map((pill) => {
          const active = searchScope === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={`${pill.sanskrit} — ${pill.desc}`}
              onClick={() => selectSacredScope(pill.id)}
              className={`group flex min-h-[56px] items-center gap-2.5 rounded border px-2.5 py-2 text-left transition cursor-pointer ${
                active
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <MedallionIcon scope={pill.id} size={28} active={active} />
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-semibold truncate">{pill.label}</div>
                <div className="text-[10px] font-editorial-serif italic text-[var(--ink-muted)] truncate">
                  {pill.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Single Fearless Search Bar + Voice Mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(query, searchScope);
        }}
        className="w-full"
      >
        <div className="flex items-center gap-2 rounded border border-[var(--border-gold)] bg-[var(--bg-panel)] p-1.5 shadow-[var(--shadow-soft)] focus-within:ring-1 focus-within:ring-[var(--accent)]">
          <Search className="ml-2.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label="Global intelligent search"
            className="flex-1 bg-transparent px-2 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={toggleVoice}
            title="Vāk Voice Search — speak in any language"
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs font-medium cursor-pointer transition ${
              listening
                ? "border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--accent)]"
            }`}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{listening ? "Listening…" : t.talkLabel}</span>
          </button>
          <button
            type="submit"
            className="rounded bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer hover:opacity-95"
          >
            {t.searchButton}
          </button>
        </div>
      </form>

      <p className="text-center font-editorial-serif italic text-xs text-[var(--ink-muted)]">{t.autoHint}</p>
      {voiceNote && <p className="text-center text-[11px] text-[var(--warn)]">{voiceNote}</p>}
    </div>
  );
}
