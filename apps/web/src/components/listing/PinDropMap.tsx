import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, ExternalLink, MapPin, Search } from "lucide-react";
import { api } from "../../api/client";
import type { OsmAddress } from "../../types";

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
  countryCode?: string;
  readOnly?: boolean;
  label?: string;
  heightClass?: string;
  onChange?: (coords: { lat: number; lon: number }) => void;
  onAddressResolved?: (addr: OsmAddress) => void;
}

export function PinDropMap({
  lat,
  lon,
  defaultCenter,
  defaultZoom = 5,
  countryCode,
  readOnly = false,
  label,
  heightClass = "h-64",
  onChange,
  onAddressResolved,
}: PinDropMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onAddressRef = useRef(onAddressResolved);
  onAddressRef.current = onAddressResolved;

  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<OsmAddress[]>([]);

  const hasPin = typeof lat === "number" && typeof lon === "number" && Number.isFinite(lat) && Number.isFinite(lon);

  const reverseLookup = async (nextLat: number, nextLon: number) => {
    if (readOnly || !onAddressRef.current) return;
    setResolving(true);
    setGeoErr(null);
    try {
      const addr = await api.osmReverse(nextLat, nextLon);
      onAddressRef.current(addr);
      setGeoNote(
        `Auto-filled via OpenStreetMap: ${[addr.suburb, addr.city, addr.postcode].filter(Boolean).join(", ") || addr.display_name.slice(0, 60)}`,
      );
    } catch {
      setGeoNote("Pin saved. You can fine-tune your address fields above.");
    } finally {
      setResolving(false);
    }
  };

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
          const nLat = Number(p.lat.toFixed(6));
          const nLon = Number(p.lng.toFixed(6));
          onChange?.({ lat: nLat, lon: nLon });
          void reverseLookup(nLat, nLon);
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
          void reverseLookup(nextLat, nextLon);
        });
      }
      mapRef.current = map;
    } catch {
      // Fallback gracefully if WebGL is unavailable
    }
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hasPin) {
      placeMarker(map, lon!, lat!);
      map.easeTo({ center: [lon!, lat!], zoom: Math.max(map.getZoom(), 14), duration: 450 });
    } else {
      map.easeTo({ center: defaultCenter, zoom: defaultZoom, duration: 500 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lon, defaultCenter[0], defaultCenter[1]]);

  const useMyGps = () => {
    if (!navigator.geolocation) {
      setGeoErr("Browser geolocation unavailable. Search your address or click directly on the map.");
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
        void reverseLookup(nextLat, nextLon);
      },
      () => {
        setGeoErr("Could not read GPS permission. Use OSM search or click directly on the map.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleOsmSearch = async () => {
    if (searchText.trim().length < 2) return;
    setResolving(true);
    setGeoErr(null);
    try {
      const res = await api.osmSearch(searchText.trim(), countryCode && countryCode !== "WW" ? countryCode : undefined);
      setSearchResults(res.results);
      if (res.results.length === 0) {
        setGeoErr("No OpenStreetMap matches found. Try adding your city name.");
      }
    } catch (e) {
      setGeoErr(e instanceof Error ? e.message : "OSM address search unavailable.");
    } finally {
      setResolving(false);
    }
  };

  const pickSearchResult = (addr: OsmAddress) => {
    setSearchResults([]);
    setSearchText("");
    onChange?.({ lat: addr.lat, lon: addr.lon });
    onAddressRef.current?.(addr);
    setGeoNote(`Snapped & auto-filled from OpenStreetMap: ${addr.display_name.slice(0, 75)}`);
  };

  const directionsUrl = hasPin ? `https://www.openstreetmap.org/directions?to=${lat}%2C${lon}` : null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <MapPin className="w-3.5 h-3.5 text-gold" />
          <span>{label || (readOnly ? "Exact Business Location" : "Automatic OSM Location & Pin Drop")}</span>
        </div>
        <div className="flex items-center gap-2">
          {!readOnly && (
            <button
              type="button"
              onClick={useMyGps}
              disabled={locating || resolving}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-gold/40 bg-gold/10 text-gold hover:bg-gold/20 transition cursor-pointer disabled:opacity-50"
            >
              <Crosshair className="w-3.5 h-3.5" />
              {locating ? "Locating GPS…" : resolving ? "Reading OSM Address…" : "Auto-Fill via My GPS"}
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

      {!readOnly && (
        <div className="relative">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-ink-dim absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleOsmSearch();
                  }
                }}
                placeholder="Type your street, area, or landmark to auto-fill address via OSM (e.g. Brodipet, Guntur)…"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleOsmSearch()}
              disabled={resolving}
              className="px-3.5 py-2 rounded-xl border border-gold/45 bg-gold/10 text-gold text-xs font-semibold hover:bg-gold/20 cursor-pointer shrink-0"
            >
              Find on OSM
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="absolute z-20 left-0 right-0 mt-1 rounded-xl border border-gold/40 bg-surface shadow-xl overflow-hidden">
              {searchResults.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => pickSearchResult(r)}
                  className="block w-full text-left px-3.5 py-2.5 text-xs text-ink hover:bg-gold/10 border-b border-border last:border-b-0 cursor-pointer"
                >
                  <div className="font-semibold truncate">{r.display_name}</div>
                  <div className="text-[10px] text-ink-dim">
                    {[r.suburb, r.city, r.state_region, r.postcode].filter(Boolean).join(" · ")}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-border bg-surface-2`}>
        <div ref={containerRef} className="w-full h-full" />
        {!readOnly && !hasPin && (
          <div className="pointer-events-none absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-bg/90 border border-gold/30 text-[11px] font-medium text-ink shadow">
            Click anywhere on the map or tap Auto-Fill via My GPS to auto-populate your OSM address
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-dim">
        {hasPin ? (
          <span className="font-mono text-ink">
            Pinned: {lat!.toFixed(5)}, {lon!.toFixed(5)} {readOnly ? "" : "(drag pin to auto-update address)"}
          </span>
        ) : (
          <span>Exact OSM pin &amp; auto-address dramatically boost Near Me local ranking.</span>
        )}
        {geoNote && <span className="text-emerald-600 dark:text-emerald-400 font-medium">{geoNote}</span>}
        {geoErr && <span className="text-amber-500">{geoErr}</span>}
      </div>
    </div>
  );
}
