import { useState } from "react";
import { ArrowRight, Box, ExternalLink, Sparkles, X } from "lucide-react";
import { useAppState } from "../../context/AppStateContext";
import type { ExploreEdge, ExploreNode } from "../../types";
import { kindColor, kindLabel } from "./exploreColors";

interface ExploreInspectorProps {
  entity: ExploreNode | null;
  nodesById: Map<string, ExploreNode>;
  edges: ExploreEdge[];
  onSelectId: (id: string | null) => void;
  onShow3D: () => void;
}

export function ExploreInspector({
  entity,
  nodesById,
  edges,
  onSelectId,
  onShow3D,
}: ExploreInspectorProps) {
  const { navigate, askBuddhi } = useAppState();
  const [width, setWidth] = useState(390);
  const [scriptTier, setScriptTier] = useState<"deva" | "iast" | "en">(() => {
    const s = localStorage.getItem("chanikya.scriptTier");
    return s === "deva" || s === "iast" ? s : "en";
  });

  const chooseScript = (tier: "deva" | "iast" | "en") => {
    setScriptTier(tier);
    localStorage.setItem("chanikya.scriptTier", tier);
  };

  if (!entity) return null;

  const incoming = edges.filter((e) => e.target === entity.id);
  const outgoing = edges.filter((e) => e.source === entity.id);
  const totalLinks = incoming.length + outgoing.length;
  const route = typeof entity.meta.route === "string" ? entity.meta.route : null;

  const startResize = (downEvent: React.MouseEvent) => {
    const startX = downEvent.clientX;
    const startW = width;
    const onMove = (e: MouseEvent) => {
      setWidth(Math.max(300, Math.min(620, startW + (startX - e.clientX))));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <aside
      aria-label="Entity Proof Inspector"
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-chrome)]/96 backdrop-blur-xl z-10 max-w-full"
    >
      {/* 8px Drag Grip mimicking Viśvarūpa .inspector-grip */}
      <div
        role="separator"
        aria-orientation="vertical"
        onMouseDown={startResize}
        title="Drag to resize inspector"
        className="absolute inset-y-0 left-0 w-2 -ml-1 cursor-col-resize hover:bg-[var(--accent)]/35 transition"
      />

      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          About · Proof Inspector
        </span>
        <button
          type="button"
          onClick={() => onSelectId(null)}
          className="rounded border border-[var(--border-subtle)] p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          aria-label="Clear selection"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => askBuddhi(`Tell me verifiable facts and connected links about ${entity.label}`)}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent)] cursor-pointer"
          >
            <Sparkles className="h-3 w-3" /> Ask Buddhi
          </button>
          <button
            type="button"
            onClick={onShow3D}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
          >
            <Box className="h-3 w-3" /> Show in 3D
          </button>
          {route && (
            <button
              type="button"
              onClick={() => navigate(route)}
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
            >
              Open Page <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: kindColor(entity.kind) }}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: kindColor(entity.kind) }} />
              {kindLabel(entity.kind)}
            </div>
            <div className="inline-flex rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5 text-[10px]">
              {(
                [
                  ["deva", "देवनागरी"],
                  ["iast", "IAST"],
                  ["en", "English"],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => chooseScript(id)}
                  className={`rounded px-1.5 py-0.5 cursor-pointer ${
                    scriptTier === id ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold" : "text-[var(--ink-muted)]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <h3 className="mt-1 font-display-serif text-3xl font-semibold leading-tight text-[var(--ink-primary)]">
            {entity.label}
          </h3>
          {scriptTier === "deva" && (
            <div className="mt-0.5 font-deva text-xs text-[var(--accent)]">सत्य-मुद्रा प्रमाणित · Verified Corpus</div>
          )}
          {scriptTier === "iast" && (
            <div className="mt-0.5 font-editorial-serif italic text-xs text-[var(--accent)]">Satya-Mudrā · {entity.id}</div>
          )}
          {entity.subtitle && (
            <p className="mt-1 font-editorial-serif italic text-xs text-[var(--ink-secondary)]">
              {entity.subtitle}
            </p>
          )}
        </div>

        <dl className="divide-y divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 text-[11px]">
          <div className="flex justify-between px-3 py-2 gap-2">
            <dt className="text-[var(--ink-muted)]">Reference ID</dt>
            <dd className="font-mono-tabular text-[var(--ink-primary)] truncate">{entity.id}</dd>
          </div>
          <div className="flex justify-between px-3 py-2 gap-2">
            <dt className="text-[var(--ink-muted)]">Verified Proof / Source</dt>
            <dd className="font-mono-tabular text-[var(--ok)] truncate">{entity.citation || "Indexed"}</dd>
          </div>
          <div className="flex justify-between px-3 py-2 gap-2">
            <dt className="text-[var(--ink-muted)]">Connected Links</dt>
            <dd className="font-mono-tabular text-[var(--accent)]">{totalLinks}</dd>
          </div>
          {typeof entity.meta.contact === "string" && entity.meta.contact && (
            <div className="flex justify-between px-3 py-2 gap-2">
              <dt className="text-[var(--ink-muted)]">Primary Contact</dt>
              <dd className="font-mono-tabular text-[var(--ok)]">{entity.meta.contact}</dd>
            </div>
          )}
        </dl>

        {/* Directional 1-Hop Connections */}
        <div className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            Verified Graph Connections ({totalLinks})
          </div>
          <div className="space-y-1.5">
            {outgoing.map((edge) => {
              const target = nodesById.get(edge.target);
              if (!target) return null;
              return (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => onSelectId(target.id)}
                  className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/75 px-2.5 py-2 text-left hover:border-[var(--border-gold)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono-tabular text-[var(--accent)]">{edge.label} →</div>
                    <div className="font-medium text-[var(--ink-primary)] truncate">{target.label}</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                </button>
              );
            })}
            {incoming.map((edge) => {
              const src = nodesById.get(edge.source);
              if (!src) return null;
              return (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => onSelectId(src.id)}
                  className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/75 px-2.5 py-2 text-left hover:border-[var(--border-gold)] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono-tabular text-[var(--info)]">← {edge.label}</div>
                    <div className="font-medium text-[var(--ink-primary)] truncate">{src.label}</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
