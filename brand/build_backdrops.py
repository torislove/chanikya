"""Generate 7 bespoke carved-stone Torana archway heritage canvases in brand/backdrops/
and sync them into apps/web/public/brand/backdrops/ for offline/Tauri reliability.

Inspired directly by Viśvarūpa's carved ancient stone Torana columns + celestial orbit void.
"""

from __future__ import annotations

import math
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / "backdrops"
PUBLIC_DIR = HERE.parent / "apps" / "web" / "public" / "brand" / "backdrops"


def _stars_and_comets(accent: str) -> str:
    items: list[str] = []
    for i in range(92):
        angle = i * 2.399963
        rad = 120.0 + (i * 11.7) % 620.0
        x = 720.0 + rad * math.cos(angle) * 1.18
        y = 430.0 + rad * math.sin(angle) * 0.62
        if 150 <= x <= 1290 and 90 <= y <= 840:
            r = 0.8 if i % 3 else 1.65
            op = 0.25 if i % 4 else 0.62
            col = accent if i % 2 else "#FFF9DC"
            items.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{col}" opacity="{op}" />')

    # Sweeping cosmic parabolic comet arcs on left & right mirroring Viśvarūpa home
    items.append(
        f'<path d="M 190 380 Q 520 110 1050 280" fill="none" stroke="{accent}" stroke-opacity="0.22" stroke-width="1.2" />'
    )
    items.append(
        '<path d="M 1250 385 Q 920 115 390 285" fill="none" stroke="#FFF9DC" stroke-opacity="0.20" stroke-width="1.2" />'
    )
    items.append('<circle cx="218" cy="364" r="3.2" fill="#FFF9DC" opacity="0.82" />')
    items.append('<circle cx="1222" cy="368" r="3.2" fill="#FFF9DC" opacity="0.82" />')
    return "\n    ".join(items)


def _carved_torana_frame(stone_dark: str, stone_mid: str, gold_edge: str, accent: str) -> str:
    """Rich multi-tiered carved ancient stone Torana archway with fluted pillars, brackets & rosettes."""
    rosettes: list[str] = []
    for cx in (190, 310, 440, 580, 720, 860, 1000, 1130, 1250):
        rosettes.append(
            f'<g transform="translate({cx}, 56)" opacity="0.68">'
            f'<circle r="16" fill="{stone_dark}" stroke="{gold_edge}" stroke-width="1.1" />'
            f'<circle r="9" fill="none" stroke="{gold_edge}" stroke-width="0.9" stroke-dasharray="3 3" />'
            f'<circle r="3" fill="{gold_edge}" />'
            f"</g>"
        )
    cusps = " ".join(
        f"M {x} 92 Q {x + 50} 152 {x + 100} 92"
        for x in range(170, 1180, 100)
    )
    pillar_ribs = "\n    ".join(
        f'<rect x="{px}" y="128" width="14" height="772" fill="{stone_mid}" stroke="{gold_edge}" stroke-opacity="0.24" stroke-width="0.9" />'
        for px in (24, 46, 68, 92, 1334, 1358, 1380, 1402)
    )
    pillar_bands = "\n    ".join(
        f'<rect x="14" y="{py}" width="114" height="18" rx="3" fill="{stone_dark}" stroke="{gold_edge}" stroke-opacity="0.34" stroke-width="1.1" />'
        f'<rect x="1312" y="{py}" width="114" height="18" rx="3" fill="{stone_dark}" stroke="{gold_edge}" stroke-opacity="0.34" stroke-width="1.1" />'
        for py in (148, 285, 430, 575, 720, 845)
    )
    return f"""
  <!-- Carved Overhead Lintel Cornice & Lotus Medallion Frieze -->
  <path d="M 0 0 L 1440 0 L 1440 132 L 1300 132 Q 1245 102 1190 102 L 250 102 Q 195 102 140 132 L 0 132 Z" fill="{stone_dark}" stroke="{gold_edge}" stroke-opacity="0.38" stroke-width="1.5" />
  <rect x="0" y="18" width="1440" height="72" fill="{stone_mid}" opacity="0.58" />
  <path d="{cusps}" fill="{stone_dark}" stroke="{gold_edge}" stroke-opacity="0.42" stroke-width="1.4" />
  {''.join(rosettes)}

  <!-- Left & Right Sculpted Fluted Stone Pillars & Brackets -->
  <rect x="0" y="90" width="136" height="810" fill="{stone_dark}" stroke="{gold_edge}" stroke-opacity="0.30" stroke-width="1.3" />
  <rect x="1304" y="90" width="136" height="810" fill="{stone_dark}" stroke="{gold_edge}" stroke-opacity="0.30" stroke-width="1.3" />
  {pillar_ribs}
  {pillar_bands}

  <!-- Carved Corner Stepped Temple Brackets -->
  <path d="M 136 102 L 272 102 Q 212 162 170 232 L 136 286 Z" fill="{stone_mid}" stroke="{gold_edge}" stroke-opacity="0.40" stroke-width="1.3" />
  <path d="M 1304 102 L 1168 102 Q 1228 162 1270 232 L 1304 286 Z" fill="{stone_mid}" stroke="{gold_edge}" stroke-opacity="0.40" stroke-width="1.3" />
  <circle cx="720" cy="184" r="36" fill="none" stroke="{accent}" stroke-opacity="0.28" stroke-width="1.2" />
  <polygon points="720,150 750,202 690,202" fill="none" stroke="{accent}" stroke-opacity="0.22" stroke-width="1" />
  <polygon points="720,218 750,166 690,166" fill="none" stroke="{accent}" stroke-opacity="0.22" stroke-width="1" />"""


def _render_backdrop(
    *,
    slug: str,
    sky_core: str,
    sky_mid: str,
    sky_edge: str,
    stone_dark: str,
    stone_mid: str,
    gold_edge: str,
    accent: str,
    aura_hex: str,
    motif_svg: str = "",
) -> str:
    cosmos = _stars_and_comets(accent)
    torana = _carved_torana_frame(stone_dark, stone_mid, gold_edge, accent)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="tor_{slug}_sky" cx="50%" cy="46%" r="64%">
      <stop offset="0%" stop-color="{sky_core}" />
      <stop offset="56%" stop-color="{sky_mid}" />
      <stop offset="100%" stop-color="{sky_edge}" />
    </radialGradient>
    <radialGradient id="tor_{slug}_aura" cx="50%" cy="44%" r="42%">
      <stop offset="0%" stop-color="{aura_hex}" stop-opacity="0.14" />
      <stop offset="100%" stop-color="{aura_hex}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="tor_{slug}_edgefade" cx="50%" cy="50%" r="54%">
      <stop offset="58%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.72" />
    </radialGradient>
    <filter id="tor_{slug}_grain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" seed="{len(slug) * 19}" result="n" />
      <feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.30  0 0 0 0.04 0" />
    </filter>
  </defs>

  <rect width="1440" height="900" fill="url(#tor_{slug}_sky)" />
  <rect width="1440" height="900" fill="url(#tor_{slug}_aura)" />
  {cosmos}

  <!-- Faint Central Celestial Orbital Sphere -->
  <g fill="none" stroke="{gold_edge}" stroke-opacity="0.13">
    <circle cx="720" cy="445" r="245" stroke-width="1.2" />
    <circle cx="720" cy="445" r="345" stroke-width="1" stroke-dasharray="6 8" />
    <ellipse cx="720" cy="445" rx="345" ry="128" transform="rotate(-24 720 445)" stroke-width="1" />
    <ellipse cx="720" cy="445" rx="345" ry="128" transform="rotate(24 720 445)" stroke-width="1" />
  </g>
  {motif_svg}
  {torana}
  <rect width="1440" height="900" fill="url(#tor_{slug}_edgefade)" />
  <rect width="1440" height="900" filter="url(#tor_{slug}_grain)" />
</svg>
"""


SPECS = [
    {
        "slug": "dhyana",
        "sky_core": "#121526",
        "sky_mid": "#0b0a08",
        "sky_edge": "#060504",
        "stone_dark": "#15110b",
        "stone_mid": "#261d12",
        "gold_edge": "#c9a45c",
        "accent": "#e3c584",
        "aura_hex": "#c9a45c",
        "motif_svg": '<circle cx="720" cy="445" r="155" fill="none" stroke="#c9a45c" stroke-opacity="0.16" stroke-dasharray="3 7" />',
    },
    {
        "slug": "artha",
        "sky_core": "#23170d",
        "sky_mid": "#110c07",
        "sky_edge": "#080503",
        "stone_dark": "#1d130a",
        "stone_mid": "#342212",
        "gold_edge": "#dfb64b",
        "accent": "#fce79c",
        "aura_hex": "#dfb64b",
        "motif_svg": '<path d="M 240 690 Q 720 510 1200 690" fill="none" stroke="#dfb64b" stroke-opacity="0.16" stroke-dasharray="8 8" />',
    },
    {
        "slug": "gurukul",
        "sky_core": "#21190f",
        "sky_mid": "#110d08",
        "sky_edge": "#090704",
        "stone_dark": "#1b140c",
        "stone_mid": "#312314",
        "gold_edge": "#e3c584",
        "accent": "#fff9dc",
        "aura_hex": "#f6d678",
        "motif_svg": '<rect x="260" y="160" width="920" height="580" rx="12" fill="none" stroke="#e3c584" stroke-opacity="0.10" stroke-dasharray="5 9" />',
    },
    {
        "slug": "karya",
        "sky_core": "#0b241b",
        "sky_mid": "#08140f",
        "sky_edge": "#040a07",
        "stone_dark": "#0a1712",
        "stone_mid": "#142e24",
        "gold_edge": "#c9a45c",
        "accent": "#8fb5a3",
        "aura_hex": "#34c791",
        "motif_svg": '<polygon points="720,190 960,445 720,700 480,445" fill="none" stroke="#8fb5a3" stroke-opacity="0.15" />',
    },
    {
        "slug": "showcase",
        "sky_core": "#221236",
        "sky_mid": "#100918",
        "sky_edge": "#07040b",
        "stone_dark": "#170c24",
        "stone_mid": "#2b1642",
        "gold_edge": "#e3c584",
        "accent": "#b4a3e3",
        "aura_hex": "#a78bfa",
        "motif_svg": '<polygon points="720,210 924,327 924,562 720,680 516,562 516,327" fill="none" stroke="#b4a3e3" stroke-opacity="0.16" />',
    },
    {
        "slug": "kavacha",
        "sky_core": "#0d222e",
        "sky_mid": "#081218",
        "sky_edge": "#04090c",
        "stone_dark": "#0a161d",
        "stone_mid": "#132936",
        "gold_edge": "#c9a45c",
        "accent": "#8fb6c9",
        "aura_hex": "#52cbe8",
        "motif_svg": '<path d="M 720 190 L 940 275 L 940 465 C 940 605 840 685 720 725 C 600 685 500 605 500 465 L 500 275 Z" fill="none" stroke="#8fb6c9" stroke-opacity="0.16" />',
    },
    {
        "slug": "buddhi",
        "sky_core": "#1b160b",
        "sky_mid": "#0d0b07",
        "sky_edge": "#060503",
        "stone_dark": "#161108",
        "stone_mid": "#29200e",
        "gold_edge": "#fff9dc",
        "accent": "#fce79c",
        "aura_hex": "#fff9dc",
        "motif_svg": '<path d="M 280 445 C 440 315 580 575 720 445 C 860 315 1000 575 1160 445" fill="none" stroke="#fce79c" stroke-opacity="0.18" stroke-width="1.8" />',
    },
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    for spec in SPECS:
        svg = _render_backdrop(**spec)
        target = OUT_DIR / f"{spec['slug']}.svg"
        target.write_text(svg, encoding="utf-8")
        shutil.copy2(target, PUBLIC_DIR / target.name)
        if spec["slug"] == "dhyana":
            # Also alias tapoloka.svg cleanly
            shutil.copy2(target, OUT_DIR / "tapoloka.svg")
            shutil.copy2(target, PUBLIC_DIR / "tapoloka.svg")
        print(f"Generated carved Torana backdrop {target.name}")


if __name__ == "__main__":
    main()
