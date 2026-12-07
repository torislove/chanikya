import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, ExternalLink, MapPin } from "lucide-react";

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

interface PinDropMapProps {
  lat: number | null;
  lon: number | null;
  defaultCenter: [number, number];
  defaultZoom?: number;
  readOnly?: boolean;
  label?: string;
  heightClass?: string;
  onChange?: (coords: { lat: number; lon: number }) => void;
}

export function PinDropMap({
  lat,
  lon,
  defaultCenter,
  defaultZoom = 5,
  readOnly = false,
  label,
  heightClass = "h-64",
  onChange,
}: PinDropMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoErr, setGeoErr] = useState<string | null>(null);

  const hasPin = typeof lat === "number" && typeof lon === "number" && Number.isFinite(lat) && Number.isFinite(lon);

  const placeMarker = (map: maplibregl.Map, nextLon: number, nextLat: number) => {
    if (!markerRef.current) {
      const el = document.createElement("div");
      el.style.width = "22px";
      el.style.height = "22px";
      el.style.borderRadius = "9999px";
      el.style.background = "linear-gradient(135deg, #F6D878 0%, #D4A333 55%, #8E630F 100%)";
      el.style.border = "3px solid #ffffff";
      el.style.boxShadow = "0 4px 12px rgba(0,0,0,0.4)";
      el.style.cursor = readOnly ? "default" : "grab";
      const marker = new maplibregl.Marker({ element: el, draggable: !readOnly })
        .setLngLat([nextLon, nextLat])
        .addTo(map);
      if (!readOnly) {
        marker.on("dragend", () => {
          const p = marker.getLngLat();
          onChange?.({ lat: Number(p.lat.toFixed(6)), lon: Number(p.lng.toFixed(6)) });
        });
      }
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([nextLon, nextLat]);
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: OSM_STYLE,
        center: hasPin ? [lon!, lat!] : defaultCenter,
        zoom: hasPin ? 14 : defaultZoom,
        attributionControl: false,
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

      if (hasPin) {
        placeMarker(map, lon!, lat!);
      }

      if (!readOnly) {
        map.on("click", (e) => {
          const nextLat = Number(e.lngLat.lat.toFixed(6));
          const nextLon = Number(e.lngLat.lng.toFixed(6));
          placeMarker(map, nextLon, nextLat);
          onChange?.({ lat: nextLat, lon: nextLon });
        });
      }
      mapRef.current = map;
    } catch {
      // Fallback gracefully if WebGL is disabled
    }
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center when country changes and no pin is dropped yet
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hasPin) {
      placeMarker(map, lon!, lat!);
      map.easeTo({ center: [lon!, lat!], zoom: Math.max(map.getZoom(), 13), duration: 450 });
    } else {
      map.easeTo({ center: defaultCenter, zoom: defaultZoom, duration: 500 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lon, defaultCenter[0], defaultCenter[1]]);

  const useMyGps = () => {
    if (!navigator.geolocation) {
      setGeoErr("Browser geolocation unavailable. Click directly on the map to drop your pin.");
      return;
    }
    setLocating(true);
    setGeoErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLon = Number(pos.coords.longitude.toFixed(6));
        onChange?.({ lat: nextLat, lon: nextLon });
        setLocating(false);
      },
      () => {
        setGeoErr("Could not read GPS permission. Click directly on the map to drop your exact pin.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const directionsUrl = hasPin
    ? `https://www.openstreetmap.org/directions?to=${lat}%2C${lon}`
    : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <MapPin className="w-3.5 h-3.5 text-gold" />
          <span>{label || (readOnly ? "Exact Business Location" : "Drop Exact Location Pin (Click map or use GPS)")}</span>
        </div>
        <div className="flex items-center gap-2">
          {!readOnly && (
            <button
              type="button"
              onClick={useMyGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-gold/40 bg-gold/10 text-gold hover:bg-gold/20 transition cursor-pointer disabled:opacity-50"
            >
              <Crosshair className="w-3.5 h-3.5" />
              {locating ? "Locating…" : "Use My Exact GPS"}
            </button>
          )}
          {directionsUrl && (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border border-border bg-surface text-ink hover:border-gold/50 transition"
            >
              Get Directions <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-border bg-surface-2`}>
        <div ref={containerRef} className="w-full h-full" />
        {!readOnly && !hasPin && (
          <div className="pointer-events-none absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-bg/90 border border-gold/30 text-[11px] font-medium text-ink shadow">
            Click anywhere on the map to pin your exact shop, office, or factory entrance
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-dim">
        {hasPin ? (
          <span className="font-mono text-ink">
            Pinned Coordinates: {lat!.toFixed(5)}, {lon!.toFixed(5)} {readOnly ? "" : "(drag pin to refine)"}
          </span>
        ) : (
          <span>Optional manual coordinates or map click — exact pin boosts Near Me local ranking.</span>
        )}
        {geoErr && <span className="text-amber-500">{geoErr}</span>}
      </div>
    </div>
  );
}
