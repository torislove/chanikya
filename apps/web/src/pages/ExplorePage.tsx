import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Box, Network, Search } from "lucide-react";
import { api } from "../api/client";
import { MetricsLedger } from "../components/MetricsLedger";
import { ExploreInspector } from "../components/explore/ExploreInspector";
import { GraphCanvas2D } from "../components/explore/GraphCanvas2D";
import { kindColor, kindLabel } from "../components/explore/exploreColors";
import { useAppState } from "../context/AppStateContext";
import type { ExploreDomain, ExploreGraphResponse, ExploreNode } from "../types";

// Strict lazy import keeps Three.js WebGL off the base JS bundle & RAM budget until 3D Cosmos is opened
const Cosmos3DView = lazy(() =>
  import("../components/explore/Cosmos3DView").then((m) => ({ default: m.Cosmos3DView })),
);

const DOMAINS: Array<{ id: ExploreDomain; label: string; sanskrit: string }> = [
  { id: "unified", label: "Unified Cosmos", sanskrit: "समग्र" },
  { id: "artha", label: "Artha · Commerce", sanskrit: "अर्थ" },
  { id: "gurukul", label: "Gurukul · Study", sanskrit: "गुरुकुल" },
  { id: "karya", label: "Kārya · Jobs & Guilds", sanskrit: "कार्य" },
];

function parseQuery(): { domain: ExploreDomain; sel: string | null } {
  const hash = window.location.hash;
  const qIdx = hash.indexOf("?");
  if (qIdx === -1) return { domain: "unified", sel: null };
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const d = params.get("domain");
  const domain: ExploreDomain = d === "artha" || d === "gurukul" || d === "karya" ? d : "unified";
  return { domain, sel: params.get("sel") };
}

export function ExplorePage() {
  const { country, navigate } = useAppState();
  const initial = parseQuery();
  const [domain, setDomain] = useState<ExploreDomain>(initial.domain);
  const [selectedId, setSelectedId] = useState<string | null>(initial.sel);
  const [viewTab, setViewTab] = useState<"2d" | "3d">("2d");
  const [graph, setGraph] = useState<ExploreGraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enabledKinds, setEnabledKinds] = useState<Set<string>>(new Set());
  const [filterText, setFilterText] = useState("");

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .exploreGraph({ domain, country: country !== "ALL" ? country : undefined, limit: 140 })
      .then((res) => {
        setGraph(res);
        setEnabledKinds(new Set(Object.keys(res.kind_counts)));
        if (selectedId && !res.nodes.some((n) => n.id === selectedId)) {
          setSelectedId(res.nodes[0]?.id || null);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load explore graph."))
      .finally(() => setLoading(false));
  }, [country, domain]);

  const updateSelection = (id: string | null) => {
    setSelectedId(id);
    const params = new URLSearchParams();
    params.set("domain", domain);
    if (id) params.set("sel", id);
    navigate(`/explore?${params.toString()}`);
  };

  const handleDomainSwitch = (next: ExploreDomain) => {
    setDomain(next);
    setSelectedId(null);
    navigate(`/explore?domain=${next}`);
  };

  const nodesById = useMemo(() => {
    const map = new Map<string, ExploreNode>();
    for (const n of graph?.nodes || []) map.set(n.id, n);
    return map;
  }, [graph]);

  const selectedEntity = selectedId ? nodesById.get(selectedId) || null : null;

  const toggleKind = (kind: string, shiftKey: boolean) => {
    const allKinds = Object.keys(graph?.kind_counts || {});
    if (shiftKey) {
      setEnabledKinds(new Set([kind]));
      return;
    }
    setEnabledKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) {
        if (next.size > 1) next.delete(kind);
      } else {
        next.add(kind);
      }
      if (next.size === 0) return new Set(allKinds);
      return next;
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Viśvarūpa-Inspired Archival Header Band + Masked Backdrop Art Plate */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]/80 px-5 py-5">
        <div
          aria-hidden="true"
          className="masked-art-plate pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-cover bg-center opacity-50"
          style={{ backgroundImage: 'url("/brand/backdrops/tapoloka.svg")' }}
        />

        <div className="relative z-10 max-w-4xl space-y-3">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">
            <span>● Viśva-Canvas · Verified Graph</span>
            <span className="font-deva text-xs tracking-normal text-[var(--ink-secondary)]">
              विश्वरूप ज्ञान-वाणिज्य मानचित्र
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <div>
              <h1 className="font-display-serif text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
                Living Knowledge &amp; Commerce Constellation
              </h1>
              <p className="mt-1 font-editorial-serif italic text-xs text-[var(--ink-secondary)]">
                Pre-computed 60fps relational map · Click any node to isolate its verifiable registry &amp; citation proof · Shift-click kinds to solo
              </p>
            </div>
          </div>

          {graph && (
            <MetricsLedger
              cells={[
                { label: "Entities", value: graph.metrics.total_nodes, highlight: true },
                { label: "Cited Links", value: graph.metrics.total_edges, highlight: true },
                { label: "Verified Proofs", value: graph.metrics.verified_proofs },
                { label: "Entity Kinds", value: graph.metrics.kinds },
                { label: "Active Domain", value: domain.toUpperCase() },
              ]}
            />
          )}
        </div>
      </section>

      {/* Sticky Sub-Nav: Domain Shards + 2D Map / 3D Cosmos Tabs */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]/95 px-4 py-2 backdrop-blur-md flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          {DOMAINS.map((d) => {
            const active = domain === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => handleDomainSwitch(d.id)}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition ${
                  active
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <span>{d.label}</span>
                <span className="ml-1.5 font-deva text-[10px] opacity-75">{d.sanskrit}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5">
          <button
            type="button"
            onClick={() => setViewTab("2d")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
              viewTab === "2d" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-secondary)]"
            }`}
          >
            <Network className="h-3.5 w-3.5" /> 2D Map
          </button>
          <button
            type="button"
            onClick={() => setViewTab("3d")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
              viewTab === "3d" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-secondary)]"
            }`}
          >
            <Box className="h-3.5 w-3.5" /> 3D Cosmos
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Full-Bleed Canvas + Translucent HUD + Resizable Inspector */}
      <div className="relative flex flex-1 min-h-[480px] overflow-hidden">
        <div className="relative flex-1 min-w-0">
          {/* Top-Left Translucent Search & Kind Filter Rail */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-2 max-w-[240px]">
            <div className="pointer-events-auto relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={`Filter ${graph?.metrics.total_nodes || 0} entities…`}
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 py-1.5 pl-8 pr-2.5 text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] backdrop-blur focus:border-[var(--border-gold)] focus:outline-none"
              />
            </div>

            {graph && (
              <div className="pointer-events-auto flex flex-col gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/88 p-2 backdrop-blur max-h-[340px] overflow-y-auto">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--ink-muted)] px-1">
                  Kinds (Shift-click: solo)
                </div>
                {Object.entries(graph.kind_counts).map(([kind, count]) => {
                  const on = enabledKinds.has(kind);
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={(e) => toggleKind(kind, e.shiftKey)}
                      className={`flex items-center justify-between gap-2 rounded px-1.5 py-1 text-[11px] transition cursor-pointer ${
                        on ? "bg-[var(--bg-elevated)]/85 text-[var(--ink-primary)]" : "opacity-45 text-[var(--ink-muted)]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: kindColor(kind) }} />
                        <span className="truncate">{kindLabel(kind)}</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom-Left Status HUD */}
          {graph && (
            <div
              aria-live="polite"
              className="pointer-events-none absolute bottom-4 left-3 z-10 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/88 px-3 py-1 text-[11px] text-[var(--ink-secondary)] backdrop-blur"
            >
              {graph.metrics.total_nodes} entities · {graph.metrics.total_edges} cited edges · Press + / − / 0
            </div>
          )}

          {loading ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
              Constructing pre-laid-out cosmos shard…
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--bad)]">
              {error}
            </div>
          ) : graph && viewTab === "2d" ? (
            <GraphCanvas2D
              nodes={graph.nodes}
              edges={graph.edges}
              selectedId={selectedId}
              enabledKinds={enabledKinds}
              searchText={filterText}
              onSelectId={updateSelection}
            />
          ) : graph && viewTab === "3d" ? (
            <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">Loading Three.js 3D Cosmos…</div>}>
              <Cosmos3DView
                nodes={graph.nodes}
                edges={graph.edges}
                selectedId={selectedId}
                enabledKinds={enabledKinds}
                onSelectId={updateSelection}
              />
            </Suspense>
          ) : null}
        </div>

        <ExploreInspector
          entity={selectedEntity}
          nodesById={nodesById}
          edges={graph?.edges || []}
          onSelectId={updateSelection}
          onShow3D={() => setViewTab("3d")}
        />
      </div>
    </div>
  );
}
