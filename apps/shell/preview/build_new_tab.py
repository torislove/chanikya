"""Build the Chanikya new-tab shell mock as one self-contained HTML file.

The workspace preview server serves only the registered HTML file, so every
asset (the emblem) is inlined here rather than referenced by URL.

    py -3 apps/shell/preview/build_new_tab.py

Re-run after editing the emblem or this template.
"""

from __future__ import annotations

import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
EMBLEM = ROOT / "brand" / "chanikya-emblem.svg"
OUTPUT = HERE / "new-tab.html"

ROOT_ATTRS = re.compile(r'\s(width|height)="100%"')

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chanikya — New Tab</title>
<style>
  :root {
    --navy-0: #030b1a;
    --navy-1: #06142e;
    --navy-2: #0b1f42;
    --line: rgba(223, 182, 75, 0.16);
    --line-soft: rgba(255, 255, 255, 0.07);
    --gold: #dfb64b;
    --gold-bright: #f6d678;
    --ink: #e9eef8;
    --muted: #8e9cba;
    --green: #4ec9a0;
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    color: var(--ink);
    font-family: Inter, "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
    background:
      radial-gradient(1100px 620px at 18% -12%, rgba(223, 182, 75, 0.10), transparent 62%),
      radial-gradient(900px 620px at 100% 0%, rgba(11, 31, 66, 0.85), transparent 58%),
      linear-gradient(180deg, var(--navy-1), var(--navy-0));
    min-height: 100vh;
  }

  /* ---- window chrome ---- */
  .chrome {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--line-soft);
    background: rgba(3, 11, 26, 0.55);
  }
  .lights { display: flex; gap: 6px; }
  .lights i {
    width: 10px; height: 10px; border-radius: 50%;
    background: rgba(255, 255, 255, 0.13); display: block;
  }
  .tab {
    display: flex; align-items: center; gap: 8px;
    padding: 6px 12px 6px 9px;
    border-radius: 9px 9px 0 0;
    background: rgba(223, 182, 75, 0.08);
    border: 1px solid var(--line);
    border-bottom-color: transparent;
    font-size: 12px; color: var(--ink);
    max-width: 210px;
  }
  .tab .ck-mark { width: 15px; height: 15px; flex: none; }
  .tab span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tab .x { margin-left: auto; color: var(--muted); font-size: 14px; line-height: 1; }

  .omnibox {
    flex: 1;
    display: flex; align-items: center; gap: 10px;
    min-width: 120px;
    padding: 7px 12px;
    border-radius: 999px;
    border: 1px solid var(--line-soft);
    background: rgba(255, 255, 255, 0.035);
    font-size: 12.5px;
    color: var(--muted);
  }
  .omnibox .url { color: var(--ink); opacity: 0.85; }
  .zen {
    display: flex; align-items: center; gap: 6px;
    font-size: 11px; letter-spacing: 0.06em;
    color: var(--green);
    white-space: nowrap;
  }
  .zen .dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--green); box-shadow: 0 0 8px rgba(78, 201, 160, 0.8);
  }

  /* ---- new tab body ---- */
  main {
    max-width: 900px;
    margin: 0 auto;
    padding: 46px 28px 40px;
  }
  .hero { text-align: center; margin-bottom: 26px; }
  .hero .ck-mark {
    width: 96px; height: 96px;
    filter: drop-shadow(0 14px 30px rgba(0, 0, 0, 0.55));
  }
  .hero h1 {
    margin: 14px 0 4px;
    font-size: 13px;
    letter-spacing: 0.42em;
    font-weight: 600;
    color: var(--gold);
    text-transform: uppercase;
  }
  .hero p { margin: 0; font-size: 12px; color: var(--muted); letter-spacing: 0.04em; }

  .searchbar {
    display: flex; align-items: center; gap: 12px;
    padding: 13px 18px;
    border-radius: 14px;
    border: 1px solid var(--line);
    background: rgba(6, 20, 46, 0.85);
    box-shadow: 0 18px 44px rgba(0, 0, 0, 0.35);
  }
  .searchbar svg.gl { width: 17px; height: 17px; flex: none; opacity: 0.75; }
  .searchbar .q { font-size: 14px; color: var(--muted); flex: 1; }
  .searchbar kbd {
    font: inherit; font-size: 10.5px; color: var(--muted);
    border: 1px solid var(--line-soft); border-radius: 5px;
    padding: 2px 6px;
  }

  .modes { display: flex; gap: 8px; justify-content: center; margin: 14px 0 34px; flex-wrap: wrap; }
  .chip {
    font-size: 11.5px; letter-spacing: 0.05em;
    padding: 6px 13px; border-radius: 999px;
    border: 1px solid var(--line-soft);
    color: var(--muted);
  }
  .chip.on {
    color: #1a1200;
    background: linear-gradient(180deg, var(--gold-bright), var(--gold));
    border-color: transparent;
    font-weight: 600;
  }

  .grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 18px; }
  .panel {
    border: 1px solid var(--line-soft);
    border-radius: 14px;
    background: rgba(6, 20, 46, 0.6);
    padding: 16px 18px;
  }
  .panel h2 {
    margin: 0 0 12px;
    font-size: 10.5px; letter-spacing: 0.2em; text-transform: uppercase;
    color: var(--gold); font-weight: 600;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .tag {
    font-size: 9px; letter-spacing: 0.08em;
    color: var(--muted); border: 1px solid var(--line-soft);
    border-radius: 4px; padding: 2px 5px; text-transform: none;
  }

  .tickers { display: grid; grid-template-columns: 1fr 1fr; gap: 9px 16px; }
  .ticker { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .ticker .name { font-size: 11.5px; color: var(--muted); }
  .ticker .val { font-size: 12px; font-variant-numeric: tabular-nums; }
  .up { color: var(--green); }
  .down { color: #e2705f; }

  .news { list-style: none; margin: 0; padding: 0; display: grid; gap: 11px; }
  .news li { display: grid; gap: 3px; padding-bottom: 11px; border-bottom: 1px solid var(--line-soft); }
  .news li:last-child { border-bottom: 0; padding-bottom: 0; }
  .news .h { font-size: 12.5px; line-height: 1.45; }
  .news .m { font-size: 10.5px; color: var(--muted); letter-spacing: 0.03em; }

  .stats { display: flex; gap: 22px; margin-top: 2px; }
  .stat .n { font-size: 19px; font-variant-numeric: tabular-nums; color: var(--gold-bright); }
  .stat .l { font-size: 10px; letter-spacing: 0.09em; text-transform: uppercase; color: var(--muted); }

  footer {
    margin-top: 26px; text-align: center;
    font-size: 10.5px; letter-spacing: 0.1em; color: var(--muted); text-transform: uppercase;
  }

  @media (max-width: 720px) {
    .grid { grid-template-columns: 1fr; }
    main { padding: 30px 18px; }
    .hero .ck-mark { width: 74px; height: 74px; }
  }
</style>
</head>
<body>

  <div class="chrome">
    <div class="lights"><i></i><i></i><i></i></div>
    <div class="tab">
      <!--MARK-->
      <span>New Tab</span>
      <span class="x">&times;</span>
    </div>
    <div class="omnibox">
      <span class="url">chanikya://new-tab</span>
    </div>
    <div class="zen"><span class="dot"></span>ZEN &middot; 0 TRACKERS</div>
  </div>

  <main>
    <section class="hero">
      <!--MARK-->
      <h1>Chanikya</h1>
      <p>Business &amp; research, without the noise</p>
    </section>

    <div class="searchbar">
      <svg class="gl" viewBox="0 0 24 24" fill="none" stroke="#dfb64b" stroke-width="1.8">
        <circle cx="11" cy="11" r="7" />
        <line x1="16.2" y1="16.2" x2="21" y2="21" stroke-linecap="round" />
      </svg>
      <span class="q">Search businesses, papers, textbooks, materials&hellip;</span>
      <kbd>/</kbd>
    </div>

    <div class="modes">
      <span class="chip on">Auto</span>
      <span class="chip">B2C Local</span>
      <span class="chip">B2B Commercial</span>
      <span class="chip">Study</span>
    </div>

    <div class="grid">
      <section class="panel">
        <h2>Markets <span class="tag">SAMPLE DATA</span></h2>
        <div class="tickers">
          <div class="ticker"><span class="name">NIFTY 50</span><span class="val up">24 862.15</span></div>
          <div class="ticker"><span class="name">SENSEX</span><span class="val up">81 441.90</span></div>
          <div class="ticker"><span class="name">S&amp;P 500</span><span class="val down">6 038.40</span></div>
          <div class="ticker"><span class="name">NASDAQ</span><span class="val up">19 812.05</span></div>
          <div class="ticker"><span class="name">FTSE 100</span><span class="val down">8 312.60</span></div>
          <div class="ticker"><span class="name">ASX 200</span><span class="val up">8 454.30</span></div>
          <div class="ticker"><span class="name">DFMGI</span><span class="val up">5 184.70</span></div>
          <div class="ticker"><span class="name">USD/INR</span><span class="val down">84.18</span></div>
        </div>
      </section>

      <section class="panel">
        <h2>Index pulse</h2>
        <div class="stats">
          <div class="stat"><div class="n">15</div><div class="l">Businesses</div></div>
          <div class="stat"><div class="n">9</div><div class="l">Countries</div></div>
          <div class="stat"><div class="n">100%</div><div class="l">Reachable</div></div>
        </div>
      </section>

      <section class="panel" style="grid-column: 1 / -1;">
        <h2>Business news <span class="tag">METADATA ONLY</span></h2>
        <ul class="news">
          <li>
            <span class="h">Bank stocks lead gains as policy rate held steady</span>
            <span class="m">Finance &middot; IN &middot; 12 min ago</span>
          </li>
          <li>
            <span class="h">Port congestion lifts freight rates on west coast routes</span>
            <span class="m">Logistics &middot; IN &middot; 41 min ago</span>
          </li>
          <li>
            <span class="h">Steel manufacturers flag tariff impact on Q3 margins</span>
            <span class="m">Manufacturing &middot; US &middot; 1 hr ago</span>
          </li>
        </ul>
      </section>
    </div>

    <footer>Free forever &middot; No ads &middot; No trackers &middot; No algorithmic feed</footer>
  </main>

</body>
</html>
"""


def build() -> str:
    svg = EMBLEM.read_text(encoding="utf-8")
    svg = ROOT_ATTRS.sub("", svg, count=1)
    svg = svg.replace("<svg ", '<svg class="ck-mark" aria-hidden="true" ', 1)
    return PAGE.replace("<!--MARK-->", svg)


if __name__ == "__main__":
    OUTPUT.write_text(build(), encoding="utf-8")
    print(f"wrote {OUTPUT} ({OUTPUT.stat().st_size} bytes)")
