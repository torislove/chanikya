import { useId } from "react";
import type { SearchScope } from "../types";

const ASTROLABE_MAJOR =
  "M468.0,256.0L484.0,256.0 M460.8,310.9L476.2,315.0 M439.6,362.0L453.5,370.0 M405.9,405.9L417.2,417.2 M362.0,439.6L370.0,453.5 M310.9,460.8L315.0,476.2 M256.0,468.0L256.0,484.0 M201.1,460.8L197.0,476.2 M150.0,439.6L142.0,453.5 M106.1,405.9L94.8,417.2 M72.4,362.0L58.5,370.0 M51.2,310.9L35.8,315.0 M44.0,256.0L28.0,256.0 M51.2,201.1L35.8,197.0 M72.4,150.0L58.5,142.0 M106.1,106.1L94.8,94.8 M150.0,72.4L142.0,58.5 M201.1,51.2L197.0,35.8 M256.0,44.0L256.0,28.0 M310.9,51.2L315.0,35.8 M362.0,72.4L370.0,58.5 M405.9,106.1L417.2,94.8 M439.6,150.0L453.5,142.0 M460.8,201.1L476.2,197.0";

const ASTROLABE_MINOR =
  "M472.2,274.9L483.1,275.9 M469.7,293.7L480.5,295.6 M459.9,330.2L470.2,334.0 M452.7,347.7L462.6,352.4 M433.8,380.5L442.8,386.8 M422.2,395.5L430.7,402.6 M395.5,422.2L402.6,430.7 M380.5,433.8L386.8,442.8 M347.7,452.7L352.4,462.6 M330.2,459.9L334.0,470.2 M293.7,469.7L295.6,480.5 M274.9,472.2L275.9,483.1 M237.1,472.2L236.1,483.1 M218.3,469.7L216.4,480.5 M181.8,459.9L178.0,470.2 M164.3,452.7L159.6,462.6 M131.5,433.8L125.2,442.8 M116.5,422.2L109.4,430.7 M89.8,395.5L81.3,402.6 M78.2,380.5L69.2,386.8 M59.3,347.7L49.4,352.4 M52.1,330.2L41.8,334.0 M42.3,293.7L31.5,295.6 M39.8,274.9L28.9,275.9 M39.8,237.1L28.9,236.1 M42.3,218.3L31.5,216.4 M52.1,181.8L41.8,178.0 M59.3,164.3L49.4,159.6 M78.2,131.5L69.2,125.2 M89.8,116.5L81.3,109.4 M116.5,89.8L109.4,81.3 M131.5,78.2L125.2,69.2 M164.3,59.3L159.6,49.4 M181.8,52.1L178.0,41.8 M218.3,42.3L216.4,31.5 M237.1,39.8L236.1,28.9 M274.9,39.8L275.9,28.9 M293.7,42.3L295.6,31.5 M330.2,52.1L334.0,41.8 M347.7,59.3L352.4,49.4 M380.5,78.2L386.8,69.2 M395.5,89.8L402.6,81.3 M422.2,116.5L430.7,109.4 M433.8,131.5L442.8,125.2 M452.7,164.3L462.6,159.6 M459.9,181.8L470.2,178.0 M469.7,218.3L480.5,216.4 M472.2,237.1L483.1,236.1";

const DHYANA_OUTER =
  "M309.3,238.7 Q370.2,202.8 422.0,256.0 Q370.2,309.2 309.3,273.3 Z M305.9,281.4 Q374.4,299.1 373.4,373.4 Q299.1,374.4 281.4,305.9 Z M273.3,309.3 Q309.2,370.2 256.0,422.0 Q202.8,370.2 238.7,309.3 Z M230.6,305.9 Q212.9,374.4 138.6,373.4 Q137.6,299.1 206.1,281.4 Z M202.7,273.3 Q141.8,309.2 90.0,256.0 Q141.8,202.8 202.7,238.7 Z M206.1,230.6 Q137.6,212.9 138.6,138.6 Q212.9,137.6 230.6,206.1 Z M238.7,202.7 Q202.8,141.8 256.0,90.0 Q309.2,141.8 273.3,202.7 Z M281.4,206.1 Q299.1,137.6 373.4,138.6 Q374.4,212.9 305.9,230.6 Z";

const DHYANA_INNER =
  "M300.0,257.9 Q353.8,250.0 372.4,304.2 Q320.9,329.4 288.4,285.7 Z M285.7,288.4 Q329.4,320.9 304.2,372.4 Q250.0,353.8 257.9,300.0 Z M254.1,300.0 Q262.0,353.8 207.8,372.4 Q182.6,320.9 226.3,288.4 Z M223.6,285.7 Q191.1,329.4 139.6,304.2 Q158.2,250.0 212.0,257.9 Z M212.0,254.1 Q158.2,262.0 139.6,207.8 Q191.1,182.6 223.6,226.3 Z M226.3,223.6 Q182.6,191.1 207.8,139.6 Q262.0,158.2 254.1,212.0 Z M257.9,212.0 Q250.0,158.2 304.2,139.6 Q329.4,191.1 285.7,223.6 Z M288.4,226.3 Q320.9,182.6 372.4,207.8 Q353.8,262.0 300.0,254.1 Z";

const VINA_W1 =
  "M92.0,256.0 L98.8,256.9 L105.7,259.4 L112.5,263.2 L119.3,267.7 L126.2,272.1 L133.0,275.9 L139.8,278.2 L146.7,278.5 L153.5,276.4 L160.3,271.8 L167.2,264.9 L174.0,256.0 L180.8,245.9 L187.7,235.4 L194.5,225.4 L201.3,217.0 L208.2,211.0 L215.0,208.0 L221.8,208.4 L228.7,212.5 L235.5,219.9 L242.3,230.2 L249.2,242.6 L256.0,256.0 L262.8,269.4 L269.7,281.8 L276.5,292.1 L283.3,299.5 L290.2,303.6 L297.0,304.0 L303.8,301.0 L310.7,295.0 L317.5,286.6 L324.3,276.6 L331.2,266.1 L338.0,256.0 L344.8,247.1 L351.7,240.2 L358.5,235.6 L365.3,233.5 L372.2,233.8 L379.0,236.1 L385.8,239.9 L392.7,244.3 L399.5,248.8 L406.3,252.6 L413.2,255.1 L420.0,256.0";
const VINA_W2 =
  "M92.0,256.0 L98.8,254.4 L105.7,251.9 L112.5,249.0 L119.3,246.2 L126.2,244.0 L133.0,242.9 L139.8,243.3 L146.7,245.3 L153.5,249.1 L160.3,254.3 L167.2,260.7 L174.0,267.7 L180.8,274.7 L187.7,280.9 L194.5,285.8 L201.3,288.8 L208.2,289.5 L215.0,287.6 L221.8,283.2 L228.7,276.6 L235.5,268.3 L242.3,258.8 L249.2,248.9 L256.0,239.5 L262.8,231.2 L269.7,224.8 L276.5,220.8 L283.3,219.4 L290.2,220.7 L297.0,224.4 L303.8,230.2 L310.7,237.5 L317.5,245.6 L324.3,253.8 L331.2,261.3 L338.0,267.7 L344.8,272.4 L351.7,275.1 L358.5,275.9 L365.3,274.9 L372.2,272.5 L379.0,269.1 L385.8,265.2 L392.7,261.5 L399.5,258.4 L406.3,256.4 L413.2,255.5 L420.0,256.0";
const VINA_W3 =
  "M92.0,256.0 L98.8,257.4 L105.7,258.7 L112.5,259.3 L119.3,258.6 L126.2,256.6 L133.0,253.4 L139.8,249.7 L146.7,246.2 L153.5,243.8 L160.3,243.3 L167.2,245.0 L174.0,248.9 L180.8,254.7 L187.7,261.4 L194.5,267.9 L201.3,273.0 L208.2,275.7 L215.0,275.3 L221.8,271.8 L228.7,265.6 L235.5,257.7 L242.3,249.3 L249.2,241.7 L256.0,236.4 L262.8,234.1 L269.7,235.3 L276.5,239.6 L283.3,246.4 L290.2,254.4 L297.0,262.3 L303.8,268.8 L310.7,273.0 L317.5,274.2 L324.3,272.6 L331.2,268.6 L338.0,263.1 L344.8,257.1 L351.7,251.9 L358.5,248.1 L365.3,246.2 L372.2,246.3 L379.0,248.0 L385.8,250.6 L392.7,253.4 L399.5,255.7 L406.3,256.9 L413.2,256.9 L420.0,256.0";

const BG_STOPS: Record<SearchScope, [string, string, string]> = {
  dhyana: ["#141B3D", "#080B1C", "#04050E"],
  artha: ["#3A2614", "#1E1309", "#100904"],
  gurukul: ["#3E2B18", "#22160B", "#120B05"],
  karya: ["#0D3326", "#061C15", "#030E0A"],
  showcase: ["#2D1547", "#170A26", "#0B0414"],
  kavacha: ["#112E3B", "#08171F", "#040B10"],
  buddhi: ["#2B210B", "#140F05", "#090703"],
};

interface MedallionIconProps {
  scope: SearchScope;
  size?: number;
  active?: boolean;
  className?: string;
}

/**
 * Exact inline mathematical React SVG Sacred Medallions (72-tick astrolabe dials,
 * dual 8-petal lotus, Mauryan sunburst & octagonal coin, Tālapatra + Diya,
 * Vedic bow + wax-sealed charter, twin interlocking Śreṇī hexagons, layered Vajra,
 * and triple Sarasvatī Vīṇā harmonic sine waves). Zero external image requests.
 */
export function MedallionIcon({ scope, size = 28, active = false, className = "" }: MedallionIconProps) {
  const uid = useId().replace(/:/g, "");
  const [c0, c1, c2] = BG_STOPS[scope] || BG_STOPS.dhyana;

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full transition-transform duration-200 ${
        active ? "scale-105 ring-1 ring-[#FCE79C]/80 shadow-[0_0_12px_rgba(223,182,75,0.4)]" : ""
      } ${className}`}
    >
      <svg viewBox="0 0 512 512" width={size} height={size} aria-hidden="true" className="block h-full w-full">
        <defs>
          <radialGradient id={`${uid}_bg`} cx="50%" cy="46%" r="56%">
            <stop offset="0%" stopColor={c0} />
            <stop offset="65%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </radialGradient>
          <linearGradient id={`${uid}_gB`} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#FFF9DC" />
            <stop offset="28%" stopColor="#FCE79C" />
            <stop offset="60%" stopColor="#DFB64B" />
            <stop offset="85%" stopColor="#B98924" />
            <stop offset="100%" stopColor="#7D560E" />
          </linearGradient>
          <linearGradient id={`${uid}_gL`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF9DC" />
            <stop offset="50%" stopColor="#FCE79C" />
            <stop offset="100%" stopColor="#DFB64B" />
          </linearGradient>
          <linearGradient id={`${uid}_gD`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#B98924" />
            <stop offset="100%" stopColor="#7D560E" />
          </linearGradient>
        </defs>

        <circle cx="256" cy="256" r="244" fill={`url(#${uid}_bg)`} stroke={`url(#${uid}_gB)`} strokeWidth="9" />
        <circle cx="256" cy="256" r="232" fill="none" stroke={`url(#${uid}_gD)`} strokeWidth="2.2" />
        <path d={ASTROLABE_MAJOR} stroke={`url(#${uid}_gL)`} strokeWidth="3.4" strokeLinecap="round" />
        <path d={ASTROLABE_MINOR} stroke={`url(#${uid}_gB)`} strokeWidth="1.6" strokeLinecap="round" opacity="0.82" />
        <circle cx="256" cy="256" r="208" fill="none" stroke={`url(#${uid}_gB)`} strokeWidth="2.5" />

        {scope === "dhyana" && (
          <g>
            <circle cx="256" cy="256" r="186" fill="none" stroke={`url(#${uid}_gD)`} strokeWidth="2.5" strokeDasharray="10 8" />
            <circle cx="256" cy="70" r="6" fill={`url(#${uid}_gL)`} />
            <circle cx="256" cy="442" r="6" fill={`url(#${uid}_gL)`} />
            <circle cx="70" cy="256" r="6" fill={`url(#${uid}_gL)`} />
            <circle cx="442" cy="256" r="6" fill={`url(#${uid}_gL)`} />
            <path d={DHYANA_OUTER} fill={`url(#${uid}_gD)`} stroke="#050814" strokeWidth="4" strokeLinejoin="round" />
            <path d={DHYANA_INNER} fill={`url(#${uid}_gL)`} stroke="#050814" strokeWidth="4" strokeLinejoin="round" />
            <circle cx="256" cy="256" r="56" fill="#080B1C" stroke={`url(#${uid}_gB)`} strokeWidth="6" />
            <circle cx="256" cy="256" r="36" fill="none" stroke={`url(#${uid}_gL)`} strokeWidth="3" />
            <circle cx="256" cy="256" r="16" fill={`url(#${uid}_gL)`} />
          </g>
        )}

        {scope === "artha" && (
          <g>
            <polygon points="256.0,84.0 281.3,195.0 377.6,134.4 317.0,230.7 428.0,256.0 317.0,281.3 377.6,377.6 281.3,317.0 256.0,428.0 230.7,317.0 134.4,377.6 195.0,281.3 84.0,256.0 195.0,230.7 134.4,134.4 230.7,195.0" fill={`url(#${uid}_gL)`} stroke="#160D05" strokeWidth="4" strokeLinejoin="round" />
            <polygon points="370.6,303.5 303.5,370.6 208.5,370.6 141.4,303.5 141.4,208.5 208.5,141.4 303.5,141.4 370.6,208.5" fill={`url(#${uid}_gB)`} stroke="#160D05" strokeWidth="5" strokeLinejoin="round" />
            <polygon points="353.9,296.6 296.6,353.9 215.4,353.9 158.1,296.6 158.1,215.4 215.4,158.1 296.6,158.1 353.9,215.4" fill="#23160A" stroke={`url(#${uid}_gL)`} strokeWidth="3" />
            <circle cx="256" cy="256" r="54" fill="none" stroke={`url(#${uid}_gL)`} strokeWidth="4" />
            <circle cx="256" cy="256" r="22" fill={`url(#${uid}_gL)`} />
            <path d="M256,178 L256,202 M256,310 L256,334 M178,256 L202,256 M310,256 L334,256 M201,201 L218,218 M294,294 L311,311 M311,201 L294,218 M218,294 L201,311" stroke={`url(#${uid}_gL)`} strokeWidth="6" strokeLinecap="round" />
          </g>
        )}

        {scope === "gurukul" && (
          <g>
            <path d="M256,88 C280,122 284,152 256,172 C228,152 232,122 256,88 Z" fill={`url(#${uid}_gL)`} stroke="#170E06" strokeWidth="4" />
            <path d="M256,118 C266,136 268,152 256,162 C244,152 246,136 256,118 Z" fill="#FFF9DC" />
            <path d="M188,176 Q256,192 324,176 Q306,214 256,214 Q206,214 188,176 Z" fill={`url(#${uid}_gB)`} stroke="#170E06" strokeWidth="4" />
            <rect x="234" y="214" width="44" height="14" rx="4" fill={`url(#${uid}_gD)`} stroke="#170E06" strokeWidth="3" />
            <rect x="94" y="254" width="324" height="114" rx="18" fill={`url(#${uid}_gD)`} stroke="#170E06" strokeWidth="4.5" />
            <rect x="102" y="244" width="308" height="110" rx="16" fill={`url(#${uid}_gB)`} stroke="#170E06" strokeWidth="4.5" />
            <rect x="110" y="234" width="292" height="106" rx="14" fill={`url(#${uid}_gL)`} stroke="#170E06" strokeWidth="4.5" />
            <circle cx="176" cy="287" r="10" fill="#1E1309" />
            <circle cx="336" cy="287" r="10" fill="#1E1309" />
            <line x1="256" y1="228" x2="256" y2="372" stroke="#1E1309" strokeWidth="7" strokeLinecap="round" />
            <path d="M202,268 L242,268 M202,287 L242,287 M202,306 L242,306 M270,268 L310,268 M270,287 L310,287 M270,306 L310,306" stroke="#5C3D08" strokeWidth="5" strokeLinecap="round" />
          </g>
        )}

        {scope === "karya" && (
          <g>
            <path d="M158,92 C110,148 110,364 158,420" fill="none" stroke={`url(#${uid}_gL)`} strokeWidth="14" strokeLinecap="round" />
            <path d="M158,92 C110,148 110,364 158,420" fill="none" stroke="#04120D" strokeWidth="4" strokeLinecap="round" />
            <line x1="158" y1="92" x2="158" y2="420" stroke={`url(#${uid}_gB)`} strokeWidth="4" />
            <line x1="118" y1="256" x2="412" y2="256" stroke={`url(#${uid}_gL)`} strokeWidth="9" strokeLinecap="round" />
            <polygon points="424,256 384,234 394,256 384,278" fill={`url(#${uid}_gL)`} stroke="#04120D" strokeWidth="3" />
            <polygon points="118,256 144,238 136,256 144,274" fill={`url(#${uid}_gB)`} />
            <rect x="186" y="138" width="168" height="236" rx="10" fill={`url(#${uid}_gB)`} stroke="#04120D" strokeWidth="5" />
            <rect x="172" y="126" width="196" height="24" rx="12" fill={`url(#${uid}_gL)`} stroke="#04120D" strokeWidth="4.5" />
            <rect x="172" y="362" width="196" height="24" rx="12" fill={`url(#${uid}_gL)`} stroke="#04120D" strokeWidth="4.5" />
            <path d="M212,178 L328,178 M212,204 L328,204 M212,230 L294,230" stroke="#061C15" strokeWidth="6" strokeLinecap="round" />
            <circle cx="312" cy="312" r="36" fill={`url(#${uid}_gL)`} stroke="#04120D" strokeWidth="5" />
            <circle cx="312" cy="312" r="24" fill="#061C15" stroke={`url(#${uid}_gB)`} strokeWidth="3" />
            <polyline points="301,312 309,320 325,303" fill="none" stroke={`url(#${uid}_gL)`} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {scope === "showcase" && (
          <g>
            <polygon points="256.0,88.0 401.5,172.0 401.5,340.0 256.0,424.0 110.5,340.0 110.5,172.0" fill={`url(#${uid}_gD)`} stroke="#11071C" strokeWidth="5" strokeLinejoin="round" />
            <polygon points="256.0,114.0 379.0,185.0 379.0,327.0 256.0,398.0 133.0,327.0 133.0,185.0" fill="none" stroke={`url(#${uid}_gL)`} strokeWidth="5" strokeLinejoin="round" />
            <polygon points="327.0,133.0 398.0,256.0 327.0,379.0 185.0,379.0 114.0,256.0 185.0,133.0" fill="none" stroke={`url(#${uid}_gB)`} strokeWidth="5" strokeLinejoin="round" />
            <circle cx="256" cy="256" r="76" fill="#170A26" stroke={`url(#${uid}_gL)`} strokeWidth="6" />
            <polygon points="256,196 306,256 256,316 206,256" fill={`url(#${uid}_gL)`} stroke="#11071C" strokeWidth="4" />
            <circle cx="256" cy="256" r="20" fill="#170A26" />
            <circle cx="256" cy="256" r="9" fill={`url(#${uid}_gL)`} />
          </g>
        )}

        {scope === "kavacha" && (
          <g>
            <path d="M256,82 L392,134 L392,262 C392,346 334,404 256,434 C178,404 120,346 120,262 L120,134 Z" fill={`url(#${uid}_gD)`} stroke="#050F14" strokeWidth="5" strokeLinejoin="round" />
            <path d="M256,104 L370,148 L370,260 C370,332 320,382 256,408 C192,382 142,332 142,260 L142,148 Z" fill="#0A1E28" stroke={`url(#${uid}_gL)`} strokeWidth="5" strokeLinejoin="round" />
            <polygon points="256,136 286,214 256,236 226,214" fill={`url(#${uid}_gL)`} stroke="#050F14" strokeWidth="3.5" />
            <polygon points="256,376 286,298 256,276 226,298" fill={`url(#${uid}_gB)`} stroke="#050F14" strokeWidth="3.5" />
            <polygon points="168,256 224,232 240,256 224,280" fill={`url(#${uid}_gB)`} stroke="#050F14" strokeWidth="3.5" />
            <polygon points="344,256 288,232 272,256 288,280" fill={`url(#${uid}_gL)`} stroke="#050F14" strokeWidth="3.5" />
            <polygon points="256,226 286,256 256,286 226,256" fill={`url(#${uid}_gL)`} stroke="#050F14" strokeWidth="4" />
            <circle cx="256" cy="256" r="10" fill="#08171F" />
          </g>
        )}

        {scope === "buddhi" && (
          <g>
            <polygon points="256.0,98.0 273.6,213.5 367.7,144.3 298.5,238.4 414.0,256.0 298.5,273.6 367.7,367.7 273.6,298.5 256.0,414.0 238.4,298.5 144.3,367.7 213.5,273.6 98.0,256.0 213.5,238.4 144.3,144.3 238.4,213.5" fill={`url(#${uid}_gD)`} stroke="#0A0803" strokeWidth="4" strokeLinejoin="round" opacity="0.88" />
            <g fill="none" strokeLinecap="round">
              <path d={VINA_W1} stroke={`url(#${uid}_gL)`} strokeWidth="7.5" />
              <path d={VINA_W2} stroke={`url(#${uid}_gB)`} strokeWidth="5" />
              <path d={VINA_W3} stroke="#FFF9DC" strokeWidth="3" opacity="0.92" />
            </g>
            <circle cx="256" cy="256" r="24" fill="#140F05" stroke={`url(#${uid}_gL)`} strokeWidth="5" />
            <circle cx="256" cy="256" r="10" fill="#FFF9DC" />
          </g>
        )}
      </svg>
    </span>
  );
}
