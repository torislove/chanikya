import { Mic, MicOff, Search } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAppState } from "../context/AppStateContext";
import { getStrings } from "../i18n/translations";
import type { SearchScope } from "../types";
import {
  ArthaCompassIcon,
  BuddhiSparkIcon,
  DhyanaLotusIcon,
  GurukulBookIcon,
  KaryaBowIcon,
  KavachaShieldIcon,
  ShowcaseCrestIcon,
} from "./SanskritIcons";

interface ModeBarAboveSearchProps {
  query: string;
  onQueryChange: (val: string) => void;
  onSubmit: (queryText: string, scope: SearchScope) => void;
}

export function ModeBarAboveSearch({ query, onQueryChange, onSubmit }: ModeBarAboveSearchProps) {
  const { searchScope, setSearchScope, setMode, navigate, lang, setBuddhiOpen, askBuddhi } = useAppState();
  const t = getStrings(lang);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const pills: Array<{
    id: SearchScope;
    label: string;
    sanskrit: string;
    desc: string;
    icon: ReactNode;
  }> = [
    { id: "dhyana", label: t.modes.dhyana, sanskrit: "ध्यान", desc: "Pure calm focus · search only", icon: <DhyanaLotusIcon className="h-4 w-4" /> },
    { id: "artha", label: t.modes.artha, sanskrit: "अर्थ", desc: "Businesses, suppliers, markets & map", icon: <ArthaCompassIcon className="h-4 w-4" /> },
    { id: "gurukul", label: t.modes.gurukul, sanskrit: "गुरुकुल", desc: "Free papers, textbooks & Kosha vault", icon: <GurukulBookIcon className="h-4 w-4" /> },
    { id: "karya", label: t.modes.karya, sanskrit: "कार्य", desc: "3-lane fee-free jobs & Patra CV", icon: <KaryaBowIcon className="h-4 w-4" /> },
    { id: "showcase", label: t.modes.showcase, sanskrit: "प्रतिष्ठा", desc: "Verified pros & 3-min enrollment", icon: <ShowcaseCrestIcon className="h-4 w-4" /> },
    { id: "kavacha", label: t.modes.kavacha, sanskrit: "कवच", desc: "Family & tracker shield", icon: <KavachaShieldIcon className="h-4 w-4" /> },
    { id: "buddhi", label: t.modes.buddhi, sanskrit: "बुद्धि", desc: "Multi-turn AI + Auto Voice Talk-Back", icon: <BuddhiSparkIcon className="h-4 w-4" /> },
  ];

  const handleSelectMode = (id: SearchScope) => {
    setSearchScope(id);
    if (id === "dhyana") setMode("dhyana");
    else if (id === "gurukul") setMode("study");
    else if (id === "artha" || id === "karya" || id === "showcase") setMode("work");
    else if (id === "buddhi") setBuddhiOpen(true);
    else if (id === "kavacha") navigate("/blocking");
  };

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
    <div className="w-full space-y-3">
      {/* Custom Sanskrit SVG Mode Bar Right Above the Search Bar */}
      <div role="tablist" aria-label="Chanikya intelligent modes" className="flex flex-wrap items-center justify-center gap-2">
        {pills.map((pill) => {
          const active = searchScope === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={`${pill.sanskrit} — ${pill.desc}`}
              onClick={() => handleSelectMode(pill.id)}
              className={`group flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                active
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)] shadow-sm"
                  : "border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span className={active ? "text-[var(--accent)]" : "text-[var(--ink-muted)] group-hover:text-[var(--accent)]"}>
                {pill.icon}
              </span>
              <span>{pill.label}</span>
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
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-[var(--shadow-soft)] focus-within:border-[var(--border-gold)]">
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
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition ${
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
            className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            {t.searchButton}
          </button>
        </div>
      </form>

      <p className="text-center text-[11px] text-[var(--ink-muted)]">{t.autoHint}</p>
      {voiceNote && <p className="text-center text-[11px] text-[var(--warn)]">{voiceNote}</p>}
    </div>
  );
}
