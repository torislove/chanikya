"""Build a self-contained brand preview.

The workspace preview server serves the registered HTML file but not sibling
assets, so <img src="x.svg"> returns 404 and the panel looks empty. This script
inlines both SVGs into one HTML file instead.

    py -3 brand/build_preview.py

Re-run after editing either SVG.
"""

from __future__ import annotations

import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
EMBLEM = HERE / "chanikya-emblem.svg"
LOADER = HERE / "chanikya-loader.svg"
OUTPUT = HERE / "preview.html"

# The emblem's root carries width/height of 100% and a role; strip sizing so CSS wins.
ROOT_ATTRS = re.compile(r'\s(width|height)="100%"')


def inline(path: Path, css_class: str, label: str) -> str:
    svg = path.read_text(encoding="utf-8")
    svg = ROOT_ATTRS.sub("", svg, count=1)
    # Give each inlined SVG a class so CSS can size it, and keep it accessible.
    svg = svg.replace("<svg ", f'<svg class="{css_class}" ', 1)
    if 'aria-label=' not in svg.split(">", 1)[0]:
        svg = svg.replace("<svg ", f'<svg aria-label="{label}" ', 1)
    return svg


def build() -> str:
    emblem = inline(EMBLEM, "ck-emblem", "Chanikya emblem")
    loader = inline(LOADER, "ck-loader", "Chanikya loader")
    return TEMPLATE.replace("<!--EMBLEM-->", emblem).replace("<!--LOADER-->", loader)


TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Chanikya — emblem and loader</title>
<style>
  :root {
    --navy-0: #030b1a;
    --navy-1: #06142e;
    --gold: #dfb64b;
    --ink: #e9eef8;
    --muted: #93a1bd;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    color: var(--ink);
    font-family: Inter, "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
    background:
      radial-gradient(1200px 700px at 20% -10%, rgba(223, 182, 75, 0.10), transparent 60%),
      radial-gradient(900px 600px at 100% 0%, rgba(14, 38, 84, 0.8), transparent 55%),
      linear-gradient(180deg, var(--navy-1), var(--navy-0));
  }
  header { display: flex; align-items: baseline; gap: 12px; padding: 26px 32px 0; flex-wrap: wrap; }
  header h1 { margin: 0; font-size: 14px; letter-spacing: 0.34em; font-weight: 600; color: var(--gold); }
  header p { margin: 0; font-size: 12px; letter-spacing: 0.06em; color: var(--muted); }
  main {
    display: grid;
    grid-template-columns: minmax(240px, 340px) minmax(260px, 1fr);
    gap: 40px;
    align-items: center;
    padding: 28px 32px 40px;
    max-width: 1040px;
  }
  figure { margin: 0; text-align: center; }
  .ck-emblem {
    width: 100%;
    max-width: 320px;
    height: auto;
    display: block;
    margin: 0 auto;
    filter: drop-shadow(0 22px 44px rgba(0, 0, 0, 0.55));
  }
  figcaption { margin-top: 12px; font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted); }
  .panel {
    border: 1px solid rgba(223, 182, 75, 0.18);
    border-radius: 18px;
    background: linear-gradient(180deg, rgba(6, 20, 46, 0.92), rgba(3, 11, 26, 0.92));
    padding: 24px;
  }
  .panel h2 { margin: 0 0 18px; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--gold); font-weight: 600; }
  .sizes { display: flex; align-items: flex-end; gap: 26px; margin-bottom: 22px; }
  .sizes figure { text-align: center; }
  .sizes .ck-loader { display: block; margin: 0 auto; }
  .s16 .ck-loader { width: 16px; height: 16px; }
  .s32 .ck-loader { width: 32px; height: 32px; }
  .s64 .ck-loader { width: 64px; height: 64px; }
  .sizes figcaption { margin-top: 6px; }
  .loading-row { display: flex; align-items: center; gap: 14px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 16px; }
  .loading-row .ck-loader { width: 28px; height: 28px; flex: none; }
  .loading-row span { font-size: 13px; color: var(--muted); }
  .note { margin: 16px 0 0; font-size: 12px; line-height: 1.6; color: var(--muted); }
  .note b { color: var(--gold); font-weight: 600; }
  @media (max-width: 720px) {
    main { grid-template-columns: 1fr; gap: 28px; padding: 20px; }
    header { padding: 18px 20px 0; }
  }
</style>
</head>
<body>
  <header>
    <h1>CHANIKYA</h1>
    <p>Zen-only browser &middot; emblem &amp; loader</p>
  </header>

  <main>
    <figure>
      <!--EMBLEM-->
      <figcaption>Launcher emblem &middot; animated</figcaption>
    </figure>

    <section class="panel">
      <h2>Loader</h2>
      <div class="sizes">
        <figure class="s16"><!--LOADER--><figcaption>16</figcaption></figure>
        <figure class="s32"><!--LOADER--><figcaption>32</figcaption></figure>
        <figure class="s64"><!--LOADER--><figcaption>64</figcaption></figure>
      </div>
      <div class="loading-row">
        <!--LOADER-->
        <span>Resolving open materials&hellip;</span>
      </div>
      <p class="note">
        <b>Zen mode:</b> the loader is the only movement on screen while results
        resolve. Both assets stop animating under <code>prefers-reduced-motion</code>.
      </p>
    </section>
  </main>
</body>
</html>
"""


if __name__ == "__main__":
    OUTPUT.write_text(build(), encoding="utf-8")
    print(f"wrote {OUTPUT.relative_to(HERE.parent)} ({OUTPUT.stat().st_size} bytes)")
