import type { ThemeId } from "./types";

export interface EditorialThemeMeta {
  id: ThemeId;
  name: string;
  symbol: string;
  era: string;
  swatch: string;
  note: string;
}

export const HERITAGE_THEME_REGISTRY: EditorialThemeMeta[] = [
  {
    id: "parchment",
    name: "☼ Parchment",
    symbol: "☼",
    era: "Manuscript Daylight",
    swatch: "#f1ebdf",
    note: "Warm Nālandā hand-made manuscript paper with burnished gilt accents",
  },
  {
    id: "ink",
    name: "☾ Cosmic Ink",
    symbol: "☾",
    era: "Obsidian Constellation",
    swatch: "#0b0a08",
    note: "Deep archival obsidian (#0b0a08) with glowing #c9a45c gilt hairlines",
  },
];

export const VALID_THEME_IDS: ThemeId[] = ["parchment", "ink"];

export function getThemeMeta(themeId: ThemeId): EditorialThemeMeta {
  return HERITAGE_THEME_REGISTRY.find((t) => t.id === themeId) || HERITAGE_THEME_REGISTRY[0];
}
