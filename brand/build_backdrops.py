"""Generate 6 museum-grade atmospheric SVG heritage canvases in brand/backdrops/
and sync all /brand assets into apps/web/public/brand/.

Run:
    uv run python brand/build_backdrops.py
"""

from __future__ import annotations

import math
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / "backdrops"
PUBLIC_BRAND = HERE.parent / "apps" / "web" / "public" / "brand"


def _stars_field() -> str:
    stars: list[str] = []
    # Deterministic golden-angle celestial constellation distribution
    for i in range(68):
        angle = i * 2.399963
        rad = 140.0 + (i * 9.5) % 580.0
        x = 720.0 + rad * math.cos(angle) * 1.25
        y = 320.0 + rad * math.sin(angle) * 0.68
        if 20 <= x <= 1420 and 20 <= y <= 540:
            r = 0.9 if i % 3 else 1.7
            op = 0.25 if i % 4 else 0.55
            stars.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#FCE79C" opacity="{op}" />')
    return "\n    ".join(stars)


def _wrap_canvas(slug: str, defs: str, layers: str) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
  <defs>
    <filter id="bg_{slug}_grain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.68" numOctaves="3" seed="{len(slug) * 13}" result="noise" />
      <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0.045 0" />
    </filter>
    {defs}
  </defs>
  {layers}
  <rect width="1440" height="900" filter="url(#bg_{slug}_grain)" />
</svg>
"""


def build_all() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (PUBLIC_BRAND / "backdrops").mkdir(parents=True, exist_ok=True)
    (PUBLIC_BRAND / "medallions").mkdir(parents=True, exist_ok=True)

    if (HERE / "chanikya-emblem.svg").is_file():
        shutil.copy2(HERE / "chanikya-emblem.svg", PUBLIC_BRAND / "chanikya-emblem.svg")

    stars = _stars_field()

    # 1. Tapoloka — Midnight Himalayan Observatory & Celestial Astrolabe
    tapoloka = _wrap_canvas(
        "tapoloka",
        """
    <radialGradient id="tap_sky" cx="50%" cy="24%" r="74%">
      <stop offset="0%" stop-color="#152352" />
      <stop offset="48%" stop-color="#09112B" />
      <stop offset="100%" stop-color="#040714" />
    </radialGradient>
    <radialGradient id="tap_moon" cx="50%" cy="32%" r="36%">
      <stop offset="0%" stop-color="#FCE79C" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#FCE79C" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="tap_ridge1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0D193D" stop-opacity="0.88" />
      <stop offset="100%" stop-color="#040814" />
    </linearGradient>
    <linearGradient id="tap_ridge2" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#070E24" stop-opacity="0.96" />
      <stop offset="100%" stop-color="#03050F" />
    </linearGradient>""",
        f"""
  <rect width="1440" height="900" fill="url(#tap_sky)" />
  <rect width="1440" height="900" fill="url(#tap_moon)" />
  {stars}
  <g fill="none" stroke="#DFB64B" stroke-opacity="0.14">
    <circle cx="720" cy="360" r="280" stroke-width="1.2" stroke-dasharray="6 8" />
    <circle cx="720" cy="360" r="420" stroke-width="0.9" />
  </g>
  <path d="M0,690 L190,610 L360,655 L560,575 L740,635 L940,565 L1140,630 L1320,585 L1440,640 L1440,900 L0,900 Z" fill="url(#tap_ridge1)" />
  <path d="M0,765 L240,715 L440,745 L660,690 L860,742 L1090,695 L1290,735 L1440,705 L1440,900 L0,900 Z" fill="url(#tap_ridge2)" />
  <path d="M120,900 L120,705 Q175,650 230,705 L230,900 M1210,900 L1210,700 Q1265,642 1320,700 L1320,900" fill="#040712" stroke="#DFB64B" stroke-opacity="0.18" stroke-width="1.2" />""",
    )

    # 2. Pataliputra — Carved Royal Sandstone Colonnade & Caravan Horizon
    pataliputra = _wrap_canvas(
        "pataliputra",
        """
    <radialGradient id="pat_sky" cx="50%" cy="22%" r="76%">
      <stop offset="0%" stop-color="#3D2512" />
      <stop offset="52%" stop-color="#201309" />
      <stop offset="100%" stop-color="#110904" />
    </radialGradient>
    <radialGradient id="pat_lamp" cx="50%" cy="68%" r="48%">
      <stop offset="0%" stop-color="#F6D678" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#DFB64B" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="pat_stone" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#2B1A0D" />
      <stop offset="100%" stop-color="#0E0703" />
    </linearGradient>""",
        """
  <rect width="1440" height="900" fill="url(#pat_sky)" />
  <rect width="1440" height="900" fill="url(#pat_lamp)" />
  <path d="M0,690 Q360,640 720,680 Q1080,635 1440,685 L1440,900 L0,900 Z" fill="#170C05" />
  <g fill="url(#pat_stone)" stroke="#DFB64B" stroke-opacity="0.20" stroke-width="1.2">
    <path d="M48,900 L48,260 Q145,170 242,260 L242,900 L204,900 L204,310 Q145,250 86,310 L86,900 Z" />
    <path d="M1198,900 L1198,260 Q1295,170 1392,260 L1392,900 L1354,900 L1354,310 Q1295,250 1236,310 L1236,900 Z" />
    <path d="M242,780 Q480,685 720,780 Q960,685 1198,780 L1198,900 L242,900 Z" opacity="0.72" />
  </g>""",
    )

    # 3. Nalanda — Warm Tālapatra Heritage Parchment & Illuminated Borders
    nalanda = _wrap_canvas(
        "nalanda",
        """
    <radialGradient id="nal_paper" cx="50%" cy="46%" r="66%">
      <stop offset="0%" stop-color="#FBF4E4" />
      <stop offset="68%" stop-color="#F2E4C8" />
      <stop offset="100%" stop-color="#E3CEA6" />
    </radialGradient>
    <pattern id="nal_rules" width="1440" height="58" patternUnits="userSpaceOnUse">
      <line x1="0" y1="57" x2="1440" y2="57" stroke="#985E12" stroke-opacity="0.09" stroke-width="1" />
    </pattern>""",
        """
  <rect width="1440" height="900" fill="url(#nal_paper)" />
  <rect width="1440" height="900" fill="url(#nal_rules)" />
  <g fill="none" stroke="#8C5310" stroke-opacity="0.22" stroke-width="1.5">
    <rect x="28" y="28" width="1384" height="844" rx="18" />
    <rect x="40" y="40" width="1360" height="820" rx="12" stroke-dasharray="10 6" />
    <circle cx="40" cy="40" r="34" />
    <circle cx="1400" cy="40" r="34" />
    <circle cx="40" cy="860" r="34" />
    <circle cx="1400" cy="860" r="34" />
  </g>
  <path d="M0,840 L260,840 L310,790 L380,790 L430,840 L1010,840 L1060,790 L1130,790 L1180,840 L1440,840 L1440,900 L0,900 Z" fill="#B88438" opacity="0.10" />""",
    )

    # 4. Karmakshetra — Deep Emerald Stepwell Courtyard & Bronze Charter Arches
    karmakshetra = _wrap_canvas(
        "karmakshetra",
        """
    <radialGradient id="kar_sky" cx="50%" cy="28%" r="74%">
      <stop offset="0%" stop-color="#0E3B2B" />
      <stop offset="56%" stop-color="#061D15" />
      <stop offset="100%" stop-color="#030D09" />
    </radialGradient>
    <linearGradient id="kar_stone" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0B291E" />
      <stop offset="100%" stop-color="#030C08" />
    </linearGradient>""",
        """
  <rect width="1440" height="900" fill="url(#kar_sky)" />
  <g fill="url(#kar_stone)" stroke="#DFB64B" stroke-opacity="0.16" stroke-width="1.2">
    <polygon points="0,900 0,580 180,640 340,700 500,760 0,900" opacity="0.7" />
    <polygon points="1440,900 1440,580 1260,640 1100,700 940,760 1440,900" opacity="0.7" />
    <path d="M80,900 L80,290 Q165,205 250,290 L250,900 Z" opacity="0.55" />
    <path d="M1190,900 L1190,290 Q1275,205 1360,290 L1360,900 Z" opacity="0.55" />
  </g>
  <rect x="0" y="795" width="1440" height="105" fill="#04110B" opacity="0.88" />""",
    )

    # 5. Vikramaditya — Regal Nocturnal Temple Mandapa Pillars
    vikramaditya = _wrap_canvas(
        "vikramaditya",
        """
    <radialGradient id="vik_sky" cx="50%" cy="25%" r="76%">
      <stop offset="0%" stop-color="#361859" />
      <stop offset="54%" stop-color="#190B2B" />
      <stop offset="100%" stop-color="#0B0414" />
    </radialGradient>
    <radialGradient id="vik_glow" cx="50%" cy="42%" r="44%">
      <stop offset="0%" stop-color="#FCE79C" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#A855F7" stop-opacity="0" />
    </radialGradient>""",
        """
  <rect width="1440" height="900" fill="url(#vik_sky)" />
  <rect width="1440" height="900" fill="url(#vik_glow)" />
  <g fill="#12071F" stroke="#FCE79C" stroke-opacity="0.18" stroke-width="1.2">
    <path d="M60,900 L60,180 Q720,-40 1380,180 L1380,900 L1305,900 L1305,245 Q720,55 135,245 L135,900 Z" />
    <rect x="195" y="250" width="54" height="650" opacity="0.72" />
    <rect x="1191" y="250" width="54" height="650" opacity="0.72" />
  </g>""",
    )

    # 6. Vajra — Armored Basalt Citadel & Cyan Ward Horizon
    vajra = _wrap_canvas(
        "vajra",
        """
    <radialGradient id="vaj_sky" cx="50%" cy="28%" r="76%">
      <stop offset="0%" stop-color="#133345" />
      <stop offset="52%" stop-color="#091924" />
      <stop offset="100%" stop-color="#040B10" />
    </radialGradient>
    <linearGradient id="vaj_fort" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0E2533" />
      <stop offset="100%" stop-color="#03090E" />
    </linearGradient>""",
        """
  <rect width="1440" height="900" fill="url(#vaj_sky)" />
  <path d="M0,700 L160,655 L280,680 L460,630 L720,665 L980,630 L1160,680 L1280,655 L1440,700 L1440,900 L0,900 Z" fill="url(#vaj_fort)" stroke="#52CBE8" stroke-opacity="0.22" stroke-width="1.3" />
  <g fill="#050F16" stroke="#DFB64B" stroke-opacity="0.16" stroke-width="1.1">
    <polygon points="0,900 0,480 180,550 180,900" />
    <polygon points="1440,900 1440,480 1260,550 1260,900" />
  </g>""",
    )

    mapping = {
        "tapoloka": tapoloka,
        "pataliputra": pataliputra,
        "nalanda": nalanda,
        "karmakshetra": karmakshetra,
        "vikramaditya": vikramaditya,
        "vajra": vajra,
    }
    for name, content in mapping.items():
        path = OUT_DIR / f"{name}.svg"
        path.write_text(content, encoding="utf-8")
        shutil.copy2(path, PUBLIC_BRAND / "backdrops" / path.name)
        print(f"Generated realistic backdrop {path.name} (+ synced to public/)")


if __name__ == "__main__":
    build_all()
