export const KIND_STYLE: Record<string, { label: string; color: string }> = {
  business: { label: "Business", color: "#e5bc54" },
  city: { label: "City Hub", color: "#8fb6c9" },
  category: { label: "Trade Sector", color: "#d9b47a" },
  registry: { label: "Registry Proof", color: "#34c791" },
  study_source: { label: "Open Library", color: "#6ab4ff" },
  concept: { label: "Study Concept", color: "#b4a3e3" },
  pillar: { label: "Knowledge Pillar", color: "#9ec2b2" },
  job: { label: "Fee-Free Role", color: "#46cf9b" },
  lane: { label: "Career Lane", color: "#eab349" },
  showcase: { label: "Showcase Guild", color: "#c4a3ff" },
  skill: { label: "Skill", color: "#7bb9ff" },
};

export function kindColor(kind: string): string {
  return KIND_STYLE[kind]?.color || "#ece4d1";
}

export function kindLabel(kind: string): string {
  return KIND_STYLE[kind]?.label || kind;
}
