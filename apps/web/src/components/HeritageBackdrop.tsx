import { useState } from "react";
import { useAppState } from "../context/AppStateContext";
import type { SearchScope } from "../types";

const MODE_AURA: Record<SearchScope, string> = {
  dhyana: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(201,164,92,0.06), rgba(11,10,8,0.62) 72%, #060504 100%)",
  artha: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(227,197,132,0.10), rgba(14,10,6,0.72) 72%, #080503 100%)",
  gurukul: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(240,207,133,0.09), rgba(12,9,7,0.74) 72%, #070504 100%)",
  karya: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(143,181,163,0.08), rgba(5,13,10,0.60) 72%, #030907 100%)",
  showcase: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(180,163,227,0.11), rgba(11,7,18,0.78) 72%, #06040b 100%)",
  kavacha: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(143,182,201,0.10), rgba(5,10,14,0.78) 72%, #03070a 100%)",
  buddhi: "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(255,242,190,0.12), rgba(12,9,5,0.72) 72%, #060503 100%)",
};

function resolveActiveKey(route: string, scope: SearchScope, buddhiOpen: boolean): SearchScope {
  if (buddhiOpen) return "buddhi";
  const path = route.split("?")[0] || "/";
  if (path === "/study") return "gurukul";
  if (path === "/jobs") return "karya";
  if (path === "/showcase" || path.startsWith("/u/")) return "showcase";
  if (path === "/blocking") return "kavacha";
  if (path === "/search" || path === "/news" || path === "/add") return "artha";
  if (path === "/explore") return "dhyana";
  return scope;
}

/**
 * Displays each mode's unique photorealistic carved stone Torana artwork
 * (/brand/backdrops/<mode>.jpg) with clean cosmic obsidian fallback for modes
 * awaiting fresh unique scene generation (zero flat cartoon boxes or color duplicates).
 */
export function HeritageBackdrop() {
  const { resolvedTheme, compactMode, searchScope, activeTab, buddhiOpen } = useAppState();
  const [missingPhotos, setMissingPhotos] = useState<Record<string, boolean>>({});
  const isParchment = resolvedTheme === "parchment";
  const path = activeTab.route.split("?")[0] || "/";
  const forceDarkCosmos = path === "/explore";
  const key = resolveActiveKey(activeTab.route, searchScope, buddhiOpen);
  const hasPhoto = !missingPhotos[key];

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
      {hasPhoto && (
        <img
          key={key}
          src={`/brand/backdrops/${key}.jpg`}
          alt=""
          onError={() => setMissingPhotos((prev) => ({ ...prev, [key]: true }))}
          className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 motion-reduce:transition-none"
          style={{
            opacity: compactMode ? 0.35 : isParchment && !forceDarkCosmos ? 0.08 : 0.94,
          }}
        />
      )}

      {/* Atmospheric Center Contrast Vignette */}
      <div
        className="absolute inset-0 transition-all duration-500"
        style={{
          background:
            isParchment && !forceDarkCosmos
              ? "radial-gradient(ellipse 70% 72% at 50% 50%, rgba(241,235,223,0.92) 40%, rgba(241,235,223,0.78) 100%)"
              : hasPhoto
                ? "radial-gradient(ellipse 56% 62% at 50% 50%, rgba(11,10,8,0.46) 18%, rgba(11,10,8,0.16) 68%, rgba(6,5,4,0.42) 100%)"
                : MODE_AURA[key],
        }}
      />
    </div>
  );
}
