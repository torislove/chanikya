import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** 15 Business Pillar SVGs + 3 Job Lane SVGs + 4 Student Tool SVGs */
export function PillarSvg({ id, className = "h-4 w-4" }: { id: string; className?: string }) {
  const p: IconProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", className };

  switch (id) {
    case "food":
      return <svg {...p}><path d="M5 11h14v2a7 7 0 0 1-14 0v-2Z" /><path d="M8 6c0 1.2 1 1.8 1 3M12 5c0 1.2 1 1.8 1 3M16 6c0 1.2 1 1.8 1 3" /></svg>;
    case "health":
      return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
    case "retail":
      return <svg {...p}><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
    case "home-services":
      return <svg {...p}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5 5a1.5 1.5 0 0 0 2.1 2.1l5-5a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.1-2.1 2.2-2.2Z" /></svg>;
    case "automotive":
      return <svg {...p}><path d="M5 14l2-5h10l2 5v4H5v-4Z" /><circle cx="7.5" cy="15.5" r="1" /><circle cx="16.5" cy="15.5" r="1" /></svg>;
    case "manufacturing":
      return <svg {...p}><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
    case "logistics":
      return <svg {...p}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></svg>;
    case "real-estate":
      return <svg {...p}><path d="M4 20V9l8-5 8 5v11H4Z" /><path d="M9 20v-6h6v6" /></svg>;
    case "finance":
      return <svg {...p}><path d="M4 19h16M6 16v-5M10 16V8M14 16v-4M18 16V6" /></svg>;
    case "professional":
      return <svg {...p}><path d="M12 4v16M6 8h12M6 8l-2 5h4l-2-5ZM18 8l-2 5h4l-2-5Z" /></svg>;
    case "it":
      return <svg {...p}><path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12" /></svg>;
    case "creative":
      return <svg {...p}><path d="m12 19 7-7 2 2-7 7-3 .8.8-2.8Z" /><path d="m5 15 8-8 3 3-8 8" /></svg>;
    case "education":
      return <svg {...p}><path d="m2 9 10-5 10 5-10 5-10-5Z" /><path d="M6 11.5v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" /></svg>;
    case "personal-care":
      return <svg {...p}><path d="M12 3c3 3.5 4.5 6.5 4.5 9.5a4.5 4.5 0 1 1-9 0C7.5 9.5 9 6.5 12 3Z" /></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="8" /><path d="M8 12.5 10.8 15 16 9.5" /></svg>;
  }
}

/** 3 Job Lane SVGs: student | trades | pro */
export function JobLaneSvg({ lane, className = "h-4 w-4" }: { lane: "student" | "trades" | "pro"; className?: string }) {
  const p: IconProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", className };
  if (lane === "student") {
    return <svg {...p}><path d="m2 9 10-5 10 5-10 5-10-5Z" /><path d="M6 11.5v4.5c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" /><path d="M21 10v5" /></svg>;
  }
  if (lane === "trades") {
    return <svg {...p}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5 5a1.5 1.5 0 0 0 2.1 2.1l5-5a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.1-2.1 2.2-2.2Z" /></svg>;
  }
  return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M3 12h18" /></svg>;
}

/** Student Tools: Kosha Notes & Patra ATS Resume */
export function KoshaVaultSvg({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 6.5 12 3l8 3.5v11L12 21l-8-3.5v-11Z" />
      <path d="M12 10.5 20 6.5M12 10.5 4 6.5M12 10.5V21" />
    </svg>
  );
}

export function PatraScrollSvg({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M7 4h9a3 3 0 0 1 3 3v12a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" />
      <path d="M8 9h7M8 13h7M8 17h4" />
    </svg>
  );
}
