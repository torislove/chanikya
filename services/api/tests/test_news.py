"""Tests for the Phase 3 news pipeline."""

from __future__ import annotations

from api.news import classify, dedupe, parse_feed, sector_for

RSS = b"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Markets</title>
  <item>
    <title>Sensex closes higher as bank stocks rally</title>
    <link>https://example.test/a</link>
    <pubDate>Sun, 07 Dec 2026 09:00:00 +0000</pubDate>
    <description><![CDATA[<p>Markets rose.</p>]]></description>
  </item>
  <item>
    <title>Cricket score sparks celebrations</title>
    <link>https://example.test/b</link>
    <pubDate>Sun, 07 Dec 2026 08:00:00 +0000</pubDate>
  </item>
  <item>
    <title>Sensex closes higher as bank stocks rally</title>
    <link>https://example.test/c</link>
  </item>
</channel></rss>"""

ATOM = b"""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>Tariff hike hits steel manufacturers</title>
    <link href="https://example.test/atom-1" rel="alternate" />
    <published>2026-12-07T10:30:00Z</published>
  </entry>
</feed>"""


def test_parse_rss_drops_off_topic() -> None:
    items = parse_feed(RSS, "Test Feed", "IN")
    headlines = [item.headline for item in items]
    assert not any("Cricket" in headline for headline in headlines)
    # Both business items survive parsing; dedupe is a separate pass.
    assert len(items) == 2


def test_parse_atom() -> None:
    items = parse_feed(ATOM, "Atom Feed", "IN")
    assert len(items) == 1
    assert items[0].published_at.isoformat() == "2026-12-07T10:30:00+00:00"
    assert items[0].headline.startswith("Tariff hike")


def test_classify_rejects_noise() -> None:
    assert classify("Sensex jumps 500 points") is True
    assert classify("Bollywood movie breaks record") is False
    assert classify("Lottery winner buys factory") is False


def test_sector_tagging() -> None:
    assert sector_for("Bank stocks rally after RBI policy")[0] == "finance"
    assert sector_for("Shipping rates rise as port congestion grows")[0] == "logistics"
    assert sector_for("A quiet afternoon") == (None, 0.0)


def test_sector_confidence_is_bounded() -> None:
    _, confidence = sector_for("Bank stocks rally after RBI policy and interest rate news")
    assert 0.5 <= confidence <= 0.9


def test_dedupe_by_url_and_title() -> None:
    items = parse_feed(RSS, "Test Feed", "IN")
    # The same headline under two URLs is one story; repeating the list changes nothing.
    assert len(dedupe(items)) == 1
    assert len(dedupe(items + items)) == 1
