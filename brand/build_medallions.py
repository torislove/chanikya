"""Generate hyper-realistic, museum-embossed Sacred Medallion SVGs in brand/medallions/
and copy them to apps/web/public/brand/medallions/.

Run:
    uv run python brand/build_medallions.py
"""

from __future__ import annotations

import html
import math
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / "medallions"
PUBLIC_DIR = HERE.parent / "apps" / "web" / "public" / "brand" / "medallions"


def _polar(cx: float, cy: float, r: float, deg: float) -> tuple[float, float]:
    rad = math.radians(deg)
    return cx + r * math.cos(rad), cy + r * math.sin(rad)


def _astrolabe_ticks() -> tuple[str, str]:
    majors: list[str] = []
    minors: list[str] = []
    for i in range(72):
        deg = i * 5
        if i % 3 == 0:
            x1, y1 = _polar(256.0, 256.0, 212.0, deg)
            x2, y2 = _polar(256.0, 256.0, 228.0, deg)
            majors.append(f"M{x1:.1f},{y1:.1f}L{x2:.1f},{y2:.1f}")
        else:
            x1, y1 = _polar(256.0, 256.0, 217.0, deg)
            x2, y2 = _polar(256.0, 256.0, 228.0, deg)
            minors.append(f"M{x1:.1f},{y1:.1f}L{x2:.1f},{y2:.1f}")
    return " ".join(majors), " ".join(minors)


def _poly_pts(pts: list[tuple[float, float]]) -> str:
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def _dhyana_petals() -> tuple[str, str]:
    outer: list[str] = []
    inner: list[str] = []
    for i in range(8):
        a0 = i * 45.0
        b1 = _polar(256.0, 256.0, 56.0, a0 - 18.0)
        b2 = _polar(256.0, 256.0, 56.0, a0 + 18.0)
        c1 = _polar(256.0, 256.0, 126.0, a0 - 25.0)
        c2 = _polar(256.0, 256.0, 126.0, a0 + 25.0)
        tip = _polar(256.0, 256.0, 166.0, a0)
        outer.append(
            f"M{b1[0]:.1f},{b1[1]:.1f} Q{c1[0]:.1f},{c1[1]:.1f} {tip[0]:.1f},{tip[1]:.1f} "
            f"Q{c2[0]:.1f},{c2[1]:.1f} {b2[0]:.1f},{b2[1]:.1f} Z"
        )

        ai = a0 + 22.5
        ib1 = _polar(256.0, 256.0, 44.0, ai - 20.0)
        ib2 = _polar(256.0, 256.0, 44.0, ai + 20.0)
        ic1 = _polar(256.0, 256.0, 98.0, ai - 26.0)
        ic2 = _polar(256.0, 256.0, 98.0, ai + 26.0)
        itip = _polar(256.0, 256.0, 126.0, ai)
        inner.append(
            f"M{ib1[0]:.1f},{ib1[1]:.1f} Q{ic1[0]:.1f},{ic1[1]:.1f} {itip[0]:.1f},{itip[1]:.1f} "
            f"Q{ic2[0]:.1f},{ic2[1]:.1f} {ib2[0]:.1f},{ib2[1]:.1f} Z"
        )
    return " ".join(outer), " ".join(inner)


def _vina_wave(amp: float, freq: float, phase: float = 0.0) -> str:
    cmds: list[str] = []
    steps = 48
    for s in range(steps + 1):
        t = s / steps
        x = 92.0 + t * 328.0
        env = math.sin(math.pi * t)
        y = 256.0 + amp * env * math.sin(2.0 * math.pi * freq * t + phase)
        cmds.append(f"{'M' if s == 0 else 'L'}{x:.1f},{y:.1f}")
    return " ".join(cmds)


def _medallion_svg(
    *,
    slug: str,
    label: str,
    bg_inner: str,
    bg_mid: str,
    bg_outer: str,
    aura_color: str,
    rim_tint: str,
    body_svg: str,
    dial_class: str = "astrolabe-cw",
) -> str:
    majors, minors = _astrolabe_ticks()
    p = f"med_{slug}"
    safe_label = html.escape(label, quote=True)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%" role="img" aria-label="{safe_label}">
  <defs>
    <radialGradient id="{p}_bg" cx="44%" cy="38%" r="62%">
      <stop offset="0%" stop-color="{bg_inner}" />
      <stop offset="60%" stop-color="{bg_mid}" />
      <stop offset="100%" stop-color="{bg_outer}" />
    </radialGradient>
    <radialGradient id="{p}_rimVignette" cx="50%" cy="50%" r="50%">
      <stop offset="70%" stop-color="#000000" stop-opacity="0" />
      <stop offset="94%" stop-color="#000000" stop-opacity="0.48" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.78" />
    </radialGradient>
    <linearGradient id="{p}_goldBurnished" x1="12%" y1="8%" x2="88%" y2="92%">
      <stop offset="0%" stop-color="#FFF9DC" />
      <stop offset="22%" stop-color="#FCE79C" />
      <stop offset="52%" stop-color="#DFB64B" />
      <stop offset="82%" stop-color="#B98924" />
      <stop offset="100%" stop-color="#6B4709" />
    </linearGradient>
    <linearGradient id="{p}_goldLight" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFDF0" />
      <stop offset="35%" stop-color="#FCE79C" />
      <stop offset="100%" stop-color="#DFB64B" />
    </linearGradient>
    <linearGradient id="{p}_goldDeep" x1="0%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="#C8962E" />
      <stop offset="55%" stop-color="#9A6D17" />
      <stop offset="100%" stop-color="#523707" />
    </linearGradient>
    <radialGradient id="{p}_aura" cx="50%" cy="46%" r="48%">
      <stop offset="0%" stop-color="{aura_color}" stop-opacity="0.32" />
      <stop offset="65%" stop-color="{aura_color}" stop-opacity="0.09" />
      <stop offset="100%" stop-color="{aura_color}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="{p}_pearl" cx="35%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="38%" stop-color="#FFF9DC" />
      <stop offset="78%" stop-color="#DFB64B" />
      <stop offset="100%" stop-color="#7D560E" />
    </radialGradient>
    <filter id="{p}_relief" x="-18%" y="-18%" width="136%" height="136%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.65" />
    </filter>
    <filter id="{p}_glow" x="-24%" y="-24%" width="148%" height="148%">
      <feGaussianBlur stdDeviation="3.5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
  <style>
    .astrolabe-cw {{ transform-origin: 256px 256px; animation: rotCW 48s linear infinite; }}
    .astrolabe-ccw {{ transform-origin: 256px 256px; animation: rotCCW 64s linear infinite; }}
    .needle-seek {{ transform-origin: 256px 256px; animation: seek 4.2s ease-in-out infinite; }}
    .flame-pulse {{ transform-origin: 256px 150px; animation: flameBreathe 2.8s ease-in-out infinite; }}
    .wave-glow {{ animation: resonance 3s ease-in-out infinite; }}
    @keyframes rotCW {{ from {{ transform: rotate(0deg); }} to {{ transform: rotate(360deg); }} }}
    @keyframes rotCCW {{ from {{ transform: rotate(360deg); }} to {{ transform: rotate(0deg); }} }}
    @keyframes seek {{ 0%, 100% {{ transform: rotate(-2.5deg); }} 50% {{ transform: rotate(2.5deg); }} }}
    @keyframes flameBreathe {{ 0%, 100% {{ transform: scale(1); }} 50% {{ transform: scale(1.06); }} }}
    @keyframes resonance {{ 0%, 100% {{ opacity: 0.88; }} 50% {{ opacity: 1; }} }}
    @media (prefers-reduced-motion: reduce) {{
      .astrolabe-cw, .astrolabe-ccw, .needle-seek, .flame-pulse, .wave-glow {{ animation: none !important; }}
    }}
  </style>

  <!-- Lacquered Heritage Coin Ground & Beveled Specular Outer Rim -->
  <circle cx="256" cy="256" r="245" fill="url(#{p}_bg)" stroke="url(#{p}_goldDeep)" stroke-width="11" />
  <circle cx="256" cy="256" r="244" fill="url(#{p}_rimVignette)" stroke="url(#{p}_goldBurnished)" stroke-width="5" />
  <circle cx="256" cy="256" r="236" fill="none" stroke="{rim_tint}" stroke-width="1.2" opacity="0.7" />
  <circle cx="256" cy="256" r="231" fill="none" stroke="url(#{p}_goldDeep)" stroke-width="2" />
  <circle cx="256" cy="256" r="196" fill="url(#{p}_aura)" />

  <!-- Subtle guilloché concentric engraving -->
  <circle cx="256" cy="256" r="194" fill="none" stroke="url(#{p}_goldDeep)" stroke-width="0.9" stroke-dasharray="2 6" opacity="0.65" />
  <circle cx="256" cy="256" r="158" fill="none" stroke="url(#{p}_goldDeep)" stroke-width="0.8" opacity="0.42" />

  <!-- Precision Astrolabe 72-Tick Ring -->
  <g class="{dial_class}">
    <path d="{majors}" stroke="url(#{p}_goldLight)" stroke-width="3.2" stroke-linecap="round" />
    <path d="{minors}" stroke="url(#{p}_goldBurnished)" stroke-width="1.6" stroke-linecap="round" opacity="0.84" />
    <circle cx="256" cy="256" r="208" fill="none" stroke="url(#{p}_goldBurnished)" stroke-width="2.4" />
  </g>

  <!-- Embossed Centerpiece Metalwork -->
  <g filter="url(#{p}_relief)">
    {body_svg}
  </g>

  <!-- Top-left realistic curved metallic glass gleam -->
  <path d="M 78 162 A 206 206 0 0 1 346 68" fill="none" stroke="#FFFDF4" stroke-width="2.2" stroke-linecap="round" opacity="0.22" />
</svg>
"""


def build_all() -> None:
    dhyana_outer, dhyana_inner = _dhyana_petals()
    artha_star = _poly_pts(
        [
            _polar(256.0, 256.0, 172.0 if i % 2 == 0 else (112.0 if i % 4 == 2 else 66.0), i * 22.5 - 90.0)
            for i in range(16)
        ]
    )
    artha_oct_out = _poly_pts([_polar(256.0, 256.0, 124.0, i * 45.0 + 22.5) for i in range(8)])
    artha_oct_in = _poly_pts([_polar(256.0, 256.0, 106.0, i * 45.0 + 22.5) for i in range(8)])

    hex_out = _poly_pts([_polar(256.0, 256.0, 168.0, i * 60.0 - 90.0) for i in range(6)])
    hex_mid = _poly_pts([_polar(256.0, 256.0, 142.0, i * 60.0 - 90.0) for i in range(6)])
    hex_rot = _poly_pts([_polar(256.0, 256.0, 142.0, i * 60.0 - 60.0) for i in range(6)])

    buddhi_star = _poly_pts(
        [
            _polar(256.0, 256.0, 158.0 if i % 2 == 0 else (88.0 if i % 4 == 2 else 46.0), i * 22.5 - 90.0)
            for i in range(16)
        ]
    )
    w1 = _vina_wave(52.0, 2.0, 0.0)
    w2 = _vina_wave(-38.0, 2.0, 0.45)
    w3 = _vina_wave(22.0, 3.0, 1.1)

    specs = [
        {
            "slug": "dhyana",
            "label": "Dhyāna Medallion — Tapoloka Cosmic Focus",
            "bg_inner": "#16224D",
            "bg_mid": "#080D21",
            "bg_outer": "#03050F",
            "aura_color": "#FCE79C",
            "rim_tint": "#FFF9DC",
            "body_svg": f"""
    <g class="astrolabe-ccw">
      <circle cx="256" cy="256" r="186" fill="none" stroke="url(#med_dhyana_goldDeep)" stroke-width="2.5" stroke-dasharray="10 8" />
      <circle cx="256" cy="70" r="6.5" fill="url(#med_dhyana_pearl)" />
      <circle cx="256" cy="442" r="6.5" fill="url(#med_dhyana_pearl)" />
      <circle cx="70" cy="256" r="6.5" fill="url(#med_dhyana_pearl)" />
      <circle cx="442" cy="256" r="6.5" fill="url(#med_dhyana_pearl)" />
    </g>
    <path d="{dhyana_outer}" fill="url(#med_dhyana_goldDeep)" stroke="#050814" stroke-width="4" stroke-linejoin="round" />
    <path d="{dhyana_inner}" fill="url(#med_dhyana_goldLight)" stroke="#050814" stroke-width="3.6" stroke-linejoin="round" />
    <circle cx="256" cy="256" r="56" fill="#080B1C" stroke="url(#med_dhyana_goldBurnished)" stroke-width="6.5" />
    <circle cx="256" cy="256" r="37" fill="none" stroke="url(#med_dhyana_goldLight)" stroke-width="3" />
    <circle cx="256" cy="256" r="17" fill="url(#med_dhyana_pearl)" />
            """,
        },
        {
            "slug": "artha",
            "label": "Artha Medallion — Pāṭaliputra Trade & Commerce",
            "bg_inner": "#462E18",
            "bg_mid": "#211409",
            "bg_outer": "#0F0803",
            "aura_color": "#FCE79C",
            "rim_tint": "#FFF9DC",
            "body_svg": f"""
    <g class="needle-seek">
      <polygon points="{artha_star}" fill="url(#med_artha_goldLight)" stroke="#160D05" stroke-width="4" stroke-linejoin="round" />
    </g>
    <polygon points="{artha_oct_out}" fill="url(#med_artha_goldBurnished)" stroke="#160D05" stroke-width="5" stroke-linejoin="round" />
    <polygon points="{artha_oct_in}" fill="#221509" stroke="url(#med_artha_goldLight)" stroke-width="3" />
    <circle cx="256" cy="256" r="54" fill="none" stroke="url(#med_artha_goldLight)" stroke-width="4" />
    <path d="M256,178 L256,204 M256,308 L256,334 M178,256 L204,256 M308,256 L334,256 M201,201 L219,219 M293,293 L311,311 M311,201 L293,219 M219,293 L201,311" stroke="url(#med_artha_goldLight)" stroke-width="6" stroke-linecap="round" />
    <circle cx="256" cy="256" r="23" fill="url(#med_artha_pearl)" stroke="#160D05" stroke-width="2.5" />
            """,
        },
        {
            "slug": "gurukul",
            "label": "Gurukul Medallion — Nālandā Manuscript & Diya",
            "bg_inner": "#47311B",
            "bg_mid": "#24170B",
            "bg_outer": "#110A04",
            "aura_color": "#FFF9DC",
            "rim_tint": "#FCE79C",
            "dial_class": "",
            "body_svg": """
    <g class="flame-pulse" filter="url(#med_gurukul_glow)">
      <path d="M256,84 C282,120 286,154 256,174 C226,154 230,120 256,84 Z" fill="url(#med_gurukul_goldLight)" stroke="#170E06" stroke-width="4" stroke-linejoin="round" />
      <path d="M256,115 C268,135 270,152 256,164 C242,152 244,135 256,115 Z" fill="#FFFFFF" />
    </g>
    <path d="M188,176 Q256,193 324,176 Q306,215 256,215 Q206,215 188,176 Z" fill="url(#med_gurukul_goldBurnished)" stroke="#170E06" stroke-width="4" stroke-linejoin="round" />
    <rect x="234" y="214" width="44" height="14" rx="4" fill="url(#med_gurukul_goldDeep)" stroke="#170E06" stroke-width="3" />
    <rect x="94" y="254" width="324" height="114" rx="18" fill="url(#med_gurukul_goldDeep)" stroke="#170E06" stroke-width="4.5" />
    <rect x="102" y="244" width="308" height="110" rx="16" fill="url(#med_gurukul_goldBurnished)" stroke="#170E06" stroke-width="4.5" />
    <rect x="110" y="234" width="292" height="106" rx="14" fill="url(#med_gurukul_goldLight)" stroke="#170E06" stroke-width="4.5" />
    <circle cx="176" cy="287" r="10.5" fill="#1E1309" stroke="url(#med_gurukul_goldBurnished)" stroke-width="2" />
    <circle cx="336" cy="287" r="10.5" fill="#1E1309" stroke="url(#med_gurukul_goldBurnished)" stroke-width="2" />
    <line x1="256" y1="228" x2="256" y2="372" stroke="#1E1309" stroke-width="7" stroke-linecap="round" />
    <line x1="202" y1="268" x2="242" y2="268" stroke="#5C3D08" stroke-width="5" stroke-linecap="round" />
    <line x1="202" y1="287" x2="242" y2="287" stroke="#5C3D08" stroke-width="5" stroke-linecap="round" />
    <line x1="202" y1="306" x2="242" y2="306" stroke="#5C3D08" stroke-width="5" stroke-linecap="round" />
    <line x1="270" y1="268" x2="310" y2="268" stroke="#5C3D08" stroke-width="5" stroke-linecap="round" />
    <line x1="270" y1="287" x2="310" y2="287" stroke="#5C3D08" stroke-width="5" stroke-linecap="round" />
    <line x1="270" y1="306" x2="310" y2="306" stroke="#5C3D08" stroke-width="5" stroke-linecap="round" />
            """,
        },
        {
            "slug": "karya",
            "label": "Kārya & Patra Medallion — Karmakshetra Bow & Charter",
            "bg_inner": "#0F3D2D",
            "bg_mid": "#061C15",
            "bg_outer": "#020D09",
            "aura_color": "#FCE79C",
            "rim_tint": "#FFF9DC",
            "dial_class": "",
            "body_svg": """
    <path d="M158,92 C110,148 110,364 158,420" fill="none" stroke="url(#med_karya_goldLight)" stroke-width="14" stroke-linecap="round" />
    <path d="M158,92 C110,148 110,364 158,420" fill="none" stroke="#04120D" stroke-width="4" stroke-linecap="round" />
    <line x1="158" y1="92" x2="158" y2="420" stroke="url(#med_karya_goldBurnished)" stroke-width="4" />
    <line x1="118" y1="256" x2="412" y2="256" stroke="url(#med_karya_goldLight)" stroke-width="9" stroke-linecap="round" />
    <polygon points="424,256 384,234 394,256 384,278" fill="url(#med_karya_goldLight)" stroke="#04120D" stroke-width="3" />
    <polygon points="118,256 144,238 136,256 144,274" fill="url(#med_karya_goldBurnished)" />
    <rect x="186" y="138" width="168" height="236" rx="10" fill="url(#med_karya_goldBurnished)" stroke="#04120D" stroke-width="5" />
    <rect x="172" y="126" width="196" height="24" rx="12" fill="url(#med_karya_goldLight)" stroke="#04120D" stroke-width="4.5" />
    <rect x="172" y="362" width="196" height="24" rx="12" fill="url(#med_karya_goldLight)" stroke="#04120D" stroke-width="4.5" />
    <line x1="212" y1="178" x2="328" y2="178" stroke="#061C15" stroke-width="6" stroke-linecap="round" />
    <line x1="212" y1="204" x2="328" y2="204" stroke="#061C15" stroke-width="6" stroke-linecap="round" />
    <line x1="212" y1="230" x2="294" y2="230" stroke="#061C15" stroke-width="6" stroke-linecap="round" />
    <circle cx="312" cy="312" r="36" fill="url(#med_karya_goldLight)" stroke="#04120D" stroke-width="5" />
    <circle cx="312" cy="312" r="24" fill="#061C15" stroke="url(#med_karya_goldBurnished)" stroke-width="3" />
    <polyline points="301,312 309,320 325,303" fill="none" stroke="url(#med_karya_goldLight)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
            """,
        },
        {
            "slug": "showcase",
            "label": "Pratiṣṭhā Showcase Medallion — Vikramāditya Guild Crest",
            "bg_inner": "#361957",
            "bg_mid": "#180A29",
            "bg_outer": "#090312",
            "aura_color": "#FCE79C",
            "rim_tint": "#FFF9DC",
            "dial_class": "",
            "body_svg": f"""
    <polygon points="{hex_out}" fill="url(#med_showcase_goldDeep)" stroke="#11071C" stroke-width="5" stroke-linejoin="round" />
    <polygon points="{hex_mid}" fill="none" stroke="url(#med_showcase_goldLight)" stroke-width="5" stroke-linejoin="round" />
    <polygon points="{hex_rot}" fill="none" stroke="url(#med_showcase_goldBurnished)" stroke-width="5" stroke-linejoin="round" />
    <circle cx="256" cy="256" r="76" fill="#170A26" stroke="url(#med_showcase_goldLight)" stroke-width="6.5" />
    <polygon points="256,196 306,256 256,316 206,256" fill="url(#med_showcase_goldLight)" stroke="#11071C" stroke-width="4" />
    <circle cx="256" cy="256" r="20" fill="#170A26" stroke="url(#med_showcase_goldBurnished)" stroke-width="2" />
    <circle cx="256" cy="256" r="10" fill="url(#med_showcase_pearl)" />
            """,
        },
        {
            "slug": "kavacha",
            "label": "Kavacha Medallion — Vajra Armor Shield",
            "bg_inner": "#133545",
            "bg_mid": "#081822",
            "bg_outer": "#030A0E",
            "aura_color": "#7DD3FC",
            "rim_tint": "#BDF0FF",
            "dial_class": "",
            "body_svg": """
    <path d="M256,82 L392,134 L392,262 C392,346 334,404 256,434 C178,404 120,346 120,262 L120,134 Z" fill="url(#med_kavacha_goldDeep)" stroke="#050F14" stroke-width="5" stroke-linejoin="round" />
    <path d="M256,104 L370,148 L370,260 C370,332 320,382 256,408 C192,382 142,332 142,260 L142,148 Z" fill="#0A1E28" stroke="url(#med_kavacha_goldLight)" stroke-width="5" stroke-linejoin="round" />
    <polygon points="256,136 286,214 256,236 226,214" fill="url(#med_kavacha_goldLight)" stroke="#050F14" stroke-width="3.5" />
    <polygon points="256,376 286,298 256,276 226,298" fill="url(#med_kavacha_goldBurnished)" stroke="#050F14" stroke-width="3.5" />
    <polygon points="168,256 224,232 240,256 224,280" fill="url(#med_kavacha_goldBurnished)" stroke="#050F14" stroke-width="3.5" />
    <polygon points="344,256 288,232 272,256 288,280" fill="url(#med_kavacha_goldLight)" stroke="#050F14" stroke-width="3.5" />
    <polygon points="256,226 286,256 256,286 226,256" fill="url(#med_kavacha_pearl)" stroke="#050F14" stroke-width="4" />
    <circle cx="256" cy="256" r="10" fill="#08171F" />
            """,
        },
        {
            "slug": "buddhi",
            "label": "Buddhi AI Medallion — Celestial Star & Vīṇā Resonance",
            "bg_inner": "#2E230B",
            "bg_mid": "#150F05",
            "bg_outer": "#080602",
            "aura_color": "#FFF9DC",
            "rim_tint": "#FFFFFF",
            "body_svg": f"""
    <polygon points="{buddhi_star}" fill="url(#med_buddhi_goldDeep)" stroke="#0A0803" stroke-width="4" stroke-linejoin="round" opacity="0.92" />
    <g class="wave-glow" filter="url(#med_buddhi_glow)" fill="none" stroke-linecap="round">
      <path d="{w1}" stroke="url(#med_buddhi_goldLight)" stroke-width="7.5" />
      <path d="{w2}" stroke="url(#med_buddhi_goldBurnished)" stroke-width="5" />
      <path d="{w3}" stroke="#FFF9DC" stroke-width="3" opacity="0.95" />
    </g>
    <circle cx="256" cy="256" r="24" fill="#140F05" stroke="url(#med_buddhi_goldLight)" stroke-width="5" />
    <circle cx="256" cy="256" r="11" fill="url(#med_buddhi_pearl)" />
            """,
        },
    ]

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    for spec in specs:
        svg = _medallion_svg(**spec)
        target = OUT_DIR / f"{spec['slug']}.svg"
        target.write_text(svg, encoding="utf-8")
        shutil.copy2(target, PUBLIC_DIR / target.name)
        print(f"Generated realistic embossed {target.name} (+ synced to public/)")


if __name__ == "__main__":
    build_all()
