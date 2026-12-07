import { useCallback, useEffect, useRef, useState } from "react";
import { LocateFixed, Minus, Plus } from "lucide-react";
import type { ExploreEdge, ExploreNode } from "../../types";
import { kindColor } from "./exploreColors";

interface GraphCanvas2DProps {
  nodes: ExploreNode[];
  edges: ExploreEdge[];
  selectedId: string | null;
  enabledKinds: Set<string>;
  searchText: string;
  onSelectId: (id: string | null) => void;
}

const HIT_CELL = 60;
const LABEL_CELL = 64;

export function GraphCanvas2D({
  nodes,
  edges,
  selectedId,
  enabledKinds,
  searchText,
  onSelectId,
}: GraphCanvas2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Camera transform: world -> screen (sx = wx * k + tx)
  const camRef = useRef({ tx: 0, ty: 0, k: 0.72 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; tx: number; ty: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    tx: 0,
    ty: 0,
    moved: false,
  });
  const textWidthCache = useRef<Map<string, number>>(new Map());

  const fitView = useCallback(() => {
    const el = containerRef.current;
    if (!el || nodes.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      if (!enabledKinds.has(n.kind)) continue;
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    if (!Number.isFinite(minX)) return;
    const w = el.clientWidth || 800;
    const h = el.clientHeight || 540;
    const pad = 76;
    const k = Math.min((w - pad * 2) / Math.max(maxX - minX, 180), (h - pad * 2) / Math.max(maxY - minY, 180), 1.45);
    camRef.current = {
      k,
      tx: w / 2 - ((minX + maxX) / 2) * k,
      ty: h / 2 - ((minY + maxY) / 2) * k,
    };
  }, [enabledKinds, nodes]);

  useEffect(() => {
    fitView();
  }, [fitView]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = container.clientWidth;
    const h = container.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 1024 ? 1.75 : 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const styles = getComputedStyle(document.documentElement);
    const bgCanvas = styles.getPropertyValue("--bg-canvas").trim() || "#060a13";
    const accent = styles.getPropertyValue("--accent").trim() || "#c9a45c";
    const inkPrimary = styles.getPropertyValue("--ink-primary").trim() || "#ece4d1";

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { tx, ty, k } = camRef.current;
    const visibleNodes = new Map<string, ExploreNode>();
    const lowerSearch = searchText.trim().toLowerCase();

    for (const n of nodes) {
      if (!enabledKinds.has(n.kind)) continue;
      if (lowerSearch && !n.label.toLowerCase().includes(lowerSearch) && !n.subtitle.toLowerCase().includes(lowerSearch)) {
        continue;
      }
      visibleNodes.set(n.id, n);
    }

    // Build 1-hop neighborhood for ego-network isolation
    const focusId = selectedId || hoveredId;
    const neighbors = new Set<string>();
    if (focusId && visibleNodes.has(focusId)) {
      neighbors.add(focusId);
      for (const e of edges) {
        if (e.source === focusId && visibleNodes.has(e.target)) neighbors.add(e.target);
        if (e.target === focusId && visibleNodes.has(e.source)) neighbors.add(e.source);
      }
    }

    // Batch edges using Path2D with offscreen culling
    const bgSolid = new Path2D();
    const bgDashed = new Path2D();
    const hiSolid = new Path2D();
    const hiDashed = new Path2D();

    for (const e of edges) {
      const a = visibleNodes.get(e.source);
      const b = visibleNodes.get(e.target);
      if (!a || !b) continue;
      const ax = a.x * k + tx;
      const ay = a.y * k + ty;
      const bx = b.x * k + tx;
      const by = b.y * k + ty;
      if ((ax < -40 && bx < -40) || (ax > w + 40 && bx > w + 40) || (ay < -40 && by < -40) || (ay > h + 40 && by > h + 40)) {
        continue;
      }
      const incident = Boolean(focusId && (e.source === focusId || e.target === focusId));
      const targetPath = incident ? (e.review ? hiDashed : hiSolid) : e.review ? bgDashed : bgSolid;
      targetPath.moveTo(ax, ay);
      targetPath.lineTo(bx, by);
    }

    ctx.lineWidth = 0.85;
    ctx.strokeStyle = "rgba(232, 221, 196, 0.20)";
    ctx.globalAlpha = focusId ? 0.16 : 0.72;
    ctx.setLineDash([]);
    ctx.stroke(bgSolid);

    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "rgba(217, 162, 74, 0.45)";
    ctx.stroke(bgDashed);

    if (focusId) {
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 1.45;
      ctx.setLineDash([]);
      ctx.strokeStyle = accent;
      ctx.stroke(hiSolid);

      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = "#d9a24a";
      ctx.stroke(hiDashed);
    }
    ctx.setLineDash([]);

    // Draw nodes
    const sorted = Array.from(visibleNodes.values()).sort((a, b) => a.rank - b.rank);
    for (const n of sorted) {
      const sx = n.x * k + tx;
      const sy = n.y * k + ty;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

      const isFocus = n.id === focusId;
      const inEgo = !focusId || neighbors.has(n.id);
      const r = Math.max(3.5, Math.min(11, 3 + n.rank * 1.45)) * Math.max(0.75, Math.min(1.25, k));

      ctx.globalAlpha = inEgo ? 0.96 : 0.22;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = kindColor(n.kind);
      ctx.fill();

      if (isFocus) {
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Collision-free labels (64px cell spatial grid, prioritized by rank + selection)
    const labelGrid = new Set<string>();
    const byPriority = [...sorted].sort((a, b) => {
      const aEgo = neighbors.has(a.id) ? 10 : 0;
      const bEgo = neighbors.has(b.id) ? 10 : 0;
      return bEgo + b.rank - (aEgo + a.rank);
    });

    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const n of byPriority) {
      const sx = n.x * k + tx;
      const sy = n.y * k + ty;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
      const isSelected = n.id === selectedId || n.id === hoveredId;
      const inEgo = !focusId || neighbors.has(n.id);
      if (!inEgo && k < 0.85) continue;

      const cellKey = `${Math.floor(sx / LABEL_CELL)}:${Math.floor(sy / LABEL_CELL)}`;
      if (!isSelected && labelGrid.has(cellKey)) continue;
      labelGrid.add(cellKey);

      const text = n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label;
      ctx.font = isSelected ? "600 12.5px Inter, sans-serif" : "500 10.5px Inter, sans-serif";
      if (!textWidthCache.current.has(text)) {
        textWidthCache.current.set(text, ctx.measureText(text).width);
      }

      ctx.globalAlpha = isSelected ? 1 : inEgo ? 0.9 : 0.35;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = bgCanvas;
      ctx.strokeText(text, sx + 9, sy);
      ctx.fillStyle = isSelected ? accent : inkPrimary;
      ctx.fillText(text, sx + 9, sy);
    }

    ctx.restore();
  }, [edges, enabledKinds, hoveredId, nodes, searchText, selectedId]);

  useEffect(() => {
    let raf = requestAnimationFrame(draw);
    const el = containerRef.current;
    const ro = el ? new ResizeObserver(() => { raf = requestAnimationFrame(draw); }) : null;
    if (el && ro) ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [draw]);

  const hitTest = (clientX: number, clientY: number): ExploreNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const { tx, ty, k } = camRef.current;

    // 60px spatial bucket query
    const buckets = new Map<string, ExploreNode[]>();
    for (const n of nodes) {
      if (!enabledKinds.has(n.kind)) continue;
      const sx = n.x * k + tx;
      const sy = n.y * k + ty;
      const key = `${Math.floor(sx / HIT_CELL)}:${Math.floor(sy / HIT_CELL)}`;
      const list = buckets.get(key) || [];
      list.push(n);
      buckets.set(key, list);
    }

    const bx = Math.floor(px / HIT_CELL);
    const by = Math.floor(py / HIT_CELL);
    let best: ExploreNode | null = null;
    let bestDist = 18 * 18;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const n of buckets.get(`${bx + dx}:${by + dy}`) || []) {
          const sx = n.x * k + tx;
          const sy = n.y * k + ty;
          const d2 = (sx - px) ** 2 + (sy - py) ** 2;
          if (d2 < bestDist) {
            bestDist = d2;
            best = n;
          }
        }
      }
    }
    return best;
  };

  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const el = containerRef.current;
    if (!el) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    const prev = camRef.current;
    const nextK = Math.max(0.24, Math.min(3.5, prev.k * factor));
    const ratio = nextK / prev.k;
    camRef.current = {
      k: nextK,
      tx: px - (px - prev.tx) * ratio,
      ty: py - (py - prev.ty) * ratio,
    };
    requestAnimationFrame(draw);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if (e.key === "=" || e.key === "+") zoomAt(1.22);
      else if (e.key === "-") zoomAt(0.82);
      else if (e.key === "0") fitView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          dragRef.current = {
            active: true,
            sx: e.clientX,
            sy: e.clientY,
            tx: camRef.current.tx,
            ty: camRef.current.ty,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (dragRef.current.active) {
            const dx = e.clientX - dragRef.current.sx;
            const dy = e.clientY - dragRef.current.sy;
            if (Math.abs(dx) + Math.abs(dy) > 3) dragRef.current.moved = true;
            camRef.current = { ...camRef.current, tx: dragRef.current.tx + dx, ty: dragRef.current.ty + dy };
            requestAnimationFrame(draw);
            return;
          }
          const hit = hitTest(e.clientX, e.clientY);
          const nextHover = hit?.id || null;
          if (nextHover !== hoveredId) setHoveredId(nextHover);
        }}
        onPointerUp={(e) => {
          const moved = dragRef.current.moved;
          dragRef.current.active = false;
          if (!moved) {
            const hit = hitTest(e.clientX, e.clientY);
            onSelectId(hit ? hit.id : null);
          }
        }}
        onWheel={(e) => {
          e.preventDefault();
          const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
          zoomAt(Math.exp(-e.deltaY * 0.0014), e.clientX - rect.left, e.clientY - rect.top);
        }}
        className={`h-full w-full block ${hoveredId ? "cursor-pointer" : dragRef.current.active ? "cursor-grabbing" : "cursor-grab"}`}
      />

      {/* Viśvarūpa Bottom-Right Zoom Stack (+ / - / Fit 0) */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1 z-10">
        <button type="button" onClick={() => zoomAt(1.25)} title="Zoom in (+)" className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 p-2 text-xs text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer backdrop-blur">
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => zoomAt(0.8)} title="Zoom out (-)" className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 p-2 text-xs text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer backdrop-blur">
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={fitView} title="See whole map (0)" className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 p-2 text-xs text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer backdrop-blur">
          <LocateFixed className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
