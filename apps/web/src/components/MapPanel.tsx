import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { BusinessCard } from "../types";

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

interface MapPanelProps {
  cards: BusinessCard[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function MapPanel({ cards, selectedId, onSelect }: MapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapError, setMapError] = useState(false);

  const geoCards = cards.filter((c) => typeof c.lat === "number" && typeof c.lon === "number");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: OSM_STYLE,
        center: [77.5946, 12.9716],
        zoom: 4,
        attributionControl: false,
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
      map.on("error", () => setMapError(true));
      mapRef.current = map;
    } catch {
      setMapError(true);
    }
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (!geoCards.length) return;

    const bounds = new maplibregl.LngLatBounds();
    for (const card of geoCards) {
      const lat = card.lat as number;
      const lon = card.lon as number;
      const el = document.createElement("button");
      el.type = "button";
      el.title = card.name;
      el.style.width = card.id === selectedId ? "16px" : "12px";
      el.style.height = card.id === selectedId ? "16px" : "12px";
      el.style.borderRadius = "9999px";
      el.style.border = "2px solid #060a13";
      el.style.background = card.id === selectedId ? "#34c791" : "#e5bc54";
      el.style.boxShadow = "0 2px 8px rgba(0,0,0,0.45)";
      el.style.cursor = "pointer";
      el.addEventListener("click", () => onSelect(card.id));

      const marker = new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(map);
      markersRef.current.push(marker);
      bounds.extend([lon, lat]);
    }

    if (selectedId) {
      const active = geoCards.find((c) => c.id === selectedId);
      if (active) {
        map.flyTo({ center: [active.lon as number, active.lat as number], zoom: Math.max(map.getZoom(), 11), duration: 450 });
        return;
      }
    }

    if (geoCards.length === 1) {
      map.flyTo({ center: [geoCards[0].lon as number, geoCards[0].lat as number], zoom: 11, duration: 400 });
    } else {
      map.fitBounds(bounds, { padding: 48, maxZoom: 12, duration: 400 });
    }
  }, [geoCards, selectedId, onSelect]);

  return (
    <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)]/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] shadow-sm backdrop-blur">
        {geoCards.length} mapped {geoCards.length === 1 ? "location" : "locations"} · OSM
      </div>
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-panel)]/95 p-6 text-center text-xs text-[var(--ink-muted)]">
          Map tiles offline or blocked. Business coordinates remain listed on each card.
        </div>
      )}
    </div>
  );
}
