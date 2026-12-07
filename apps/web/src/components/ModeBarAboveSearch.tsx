import { useEffect, useId, useRef, useState } from "react";
import {
  Briefcase,
  Building2,
  Clock,
  Crosshair,
  MapPin,
  Mic,
  MicOff,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { SuggestItem } from "../types";

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  onSubmit: (q: string) => void;
  allowSuggestion?: (item: SuggestItem) => boolean;
  placeholder?: string;
  autoFocus?: boolean;
}

function renderBoldMatch(text: string, query: string) {
  const clean = query.trim();
  if (!clean) return text;
  const idx = text.toLowerCase().indexOf(clean.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <strong className="font-semibold text-[var(--ink-primary)]">{text.slice(idx, idx + clean.length)}</strong>
      {text.slice(idx + clean.length)}
    </>
  );
}

function SuggestionIcon({ kind }: { kind: SuggestItem["kind"] }) {
  if (kind === "correction") return <Sparkles className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />;
  if (kind === "site") return <Store className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />;
  if (kind === "product") return <ShoppingBag className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />;
  if (kind === "business") return <Building2 className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />;
  if (kind === "location") return <MapPin className="h-4 w-4 text-[var(--ok)] shrink-0" />;
  if (kind === "group") return <Users className="h-4 w-4 text-[var(--brand-gold)] shrink-0" />;
  if (kind === "job") return <Briefcase className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />;
  if (kind === "recent") return <Clock className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />;
  return <Tag className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />;
}

export function ModeBarAboveSearch({
  query,
  onQueryChange,
  onSubmit,
  allowSuggestion,
  placeholder = "Search businesses, professionals, products, cities, groups, or jobs…",
  autoFocus = false,
}: Props) {
  const {
    country,
    navigate,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    userLocation,
    locating,
    locateMe,
    clearLocation,
  } = useAppState();

  const [listening, setListening] = useState(false);
  const [open, setOpen] = useState(false);
  const [response, setResponse] = useState<{ query: string; country: string; items: SuggestItem[] }>();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = query.trim();
  const hasRecents = !trimmed && recentSearches.length > 0;
  const suggestions: SuggestItem[] = hasRecents
    ? recentSearches.map((text) => ({ text, kind: "recent", subtitle: "Recent search" }))
    : response?.query === trimmed && response.country === country ? response.items.filter((item) => !allowSuggestion || allowSuggestion(item)) : [];
  const [activeIdx, setActiveIdx] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    if (!open || hasRecents) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.suggest({ q: trimmed, country: country !== "ALL" ? country : undefined, limit: 9 }, controller.signal)
        .then(({ suggestions: items }) => {
          if (!controller.signal.aborted) {
            setResponse({ query: trimmed, country, items });
            setActiveIdx(-1);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setResponse(undefined);
        });
    }, 85);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmed, open, country, hasRecents]);

  const chooseItem = (item: SuggestItem) => {
    setOpen(false);
    addRecentSearch(item.text);
    onQueryChange(item.text);
    if (item.route) {
      navigate(item.route);
      return;
    }
    onSubmit(item.text);
  };

  const executeSearch = (text: string) => {
    const trimmed = text.trim();
    setOpen(false);
    if (trimmed) addRecentSearch(trimmed);
    onSubmit(trimmed);
  };

  const triggerVoice = () => {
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
        onQueryChange(transcript);
        executeSearch(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const showDropdown = open && suggestions.length > 0;
  const activeId = showDropdown && suggestions[activeIdx] ? listId + "-" + activeIdx : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  return (
    <div ref={boxRef} className="relative w-full max-w-2xl mx-auto"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setOpen(false);
          setActiveIdx(-1);
        }
      }}
    >
      <form role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (showDropdown && activeIdx >= 0 && suggestions[activeIdx]) {
            chooseItem(suggestions[activeIdx]);
            return;
          }
          executeSearch(query);
        }}
        className={`flex min-h-[var(--search-height)] items-center gap-1 sm:gap-2 border bg-[var(--bg-input)] px-3 sm:px-5 transition ${
          showDropdown
            ? "rounded-t-[var(--search-radius)] rounded-b-none border-[var(--border-gold)] border-b-[var(--border-subtle)] shadow-[var(--shadow-soft)]"
            : "rounded-full border-[var(--border-strong)] shadow-[var(--shadow-soft)] hover:border-[var(--border-gold)] focus-within:border-[var(--border-gold)]"
        }`}
      >
        <Search className="h-5 w-5 shrink-0 text-[var(--brand-gold)]" />
        <input
          ref={inputRef}
          name="q"
          enterKeyHint="search"
          value={query}
          autoFocus={autoFocus}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setActiveIdx(-1);
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              setActiveIdx(-1);
              return;
            }
            if (!showDropdown) {
              if (e.key === "ArrowDown") setOpen(true);
              return;
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIdx((i) => (i + 1) % suggestions.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          aria-label="Search Chanikya"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listId : undefined}
          aria-activedescendant={activeId}
          className="flex-1 min-w-0 bg-transparent text-[15px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />

        {!query && (
          <kbd
            aria-hidden="true"
            className="hidden md:inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-muted)] shrink-0"
          >
            /
          </kbd>
        )}

        {query && (
          <button
            type="button"
            onClick={() => {
              setActiveIdx(-1);
              onQueryChange("");
              inputRef.current?.focus();
              setOpen(true);
            }}
            aria-label="Clear search"
            className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <span className="h-5 w-px bg-[var(--border-subtle)] shrink-0" />

        <button
          type="button"
          onClick={() => (userLocation ? clearLocation() : locateMe())}
          aria-pressed={Boolean(userLocation)}
          title={userLocation ? "Clear Near Me location" : "Search businesses near my location"}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition cursor-pointer shrink-0 ${
            userLocation
              ? "bg-[var(--ok-soft)] text-[var(--ok)]"
              : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          }`}
        >
          <Crosshair className={`h-4 w-4 ${locating ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">{userLocation ? "Near you" : "Near me"}</span>
        </button>

        <button
          type="button"
          onClick={triggerVoice}
          title="Search by voice"
          aria-label="Voice search"
          className={`rounded-full p-2 transition cursor-pointer ${
            listening
              ? "bg-[var(--bad-soft)] text-[var(--bad)]"
              : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
      </form>

      {/* Connected Google-Grade Live Autocomplete Dropdown */}
      {showDropdown && (
        <div
          className="absolute left-0 right-0 z-40 overflow-hidden rounded-b-[var(--search-radius)] border border-t-0 border-[var(--border-gold)] bg-[var(--bg-input)] shadow-[var(--shadow-soft)] text-left"
        >
          <div className="max-h-[min(24rem,50vh)] overflow-y-auto py-2" role="listbox" id={listId} aria-label="Search suggestions">
            {suggestions.map((item, idx) => {
              const highlighted = idx === activeIdx;
              return (
                <div
                  key={`${item.kind}-${item.text}`}
                  id={listId + "-" + idx}
                  role="option"
                  aria-selected={highlighted}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => chooseItem(item)}
                  className={`flex items-center justify-between gap-3 px-5 py-2.5 text-sm cursor-pointer transition ${
                    highlighted ? "bg-[var(--bg-hover)]" : "hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SuggestionIcon kind={item.kind} />
                    <div className="min-w-0">
                      <div className="truncate text-[var(--ink-secondary)]">
                        {item.kind === "correction" ? (
                          <span className="font-semibold text-[var(--ink-primary)]">{item.text}</span>
                        ) : (
                          renderBoldMatch(item.text, query)
                        )}
                      </div>
                      {item.subtitle && (
                        <div className="truncate text-[11px] text-[var(--ink-muted)]">{item.subtitle}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.kind !== "recent" && (
                      <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold capitalize text-[var(--gold-ink)] bg-[var(--accent-soft)]">
                        {item.kind === "correction" ? "Did you mean" : item.kind === "site" ? "Website" : item.kind}
                      </span>
                    )}
                    {highlighted && (
                      <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">↵</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!query.trim() && recentSearches.length > 0 && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-2 text-[11px] text-[var(--ink-muted)]">
              {suggestions[activeIdx]?.kind === "recent" ? (
                <button type="button" onClick={() => {
                  removeRecentSearch(suggestions[activeIdx].text);
                  setActiveIdx(-1);
                  inputRef.current?.focus();
                }} className="hover:underline">
                  Remove {suggestions[activeIdx].text}
                </button>
              ) : <span>Saved on this device</span>}
              <button
                type="button"
                onClick={() => {
                  clearRecentSearches();
                  setResponse(undefined);
                  setActiveIdx(-1);
                  inputRef.current?.focus();
                }}
                className="hover:text-[var(--ink-primary)] hover:underline cursor-pointer"
              >
                Clear recent
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
