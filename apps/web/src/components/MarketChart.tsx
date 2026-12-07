import { useEffect, useRef } from "react";
import { ColorType, createChart } from "lightweight-charts";
import { useAppState } from "../context/AppStateContext";

interface MarketChartProps {
  symbol: string;
  basePrice: number;
}

export function MarketChart({ symbol, basePrice }: MarketChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useAppState();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isDark = resolvedTheme !== "alabaster";
    const chart = createChart(el, {
      width: el.clientWidth,
      height: 190,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: isDark ? "#9aa7c2" : "#475569",
      },
      grid: {
        vertLines: { color: isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.06)" },
        horzLines: { color: isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.06)" },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false },
    });

    const series = chart.addAreaSeries({
      lineColor: isDark ? "#e5bc54" : "#9a6f10",
      topColor: isDark ? "rgba(229, 188, 84, 0.28)" : "rgba(154, 111, 16, 0.22)",
      bottomColor: "rgba(229, 188, 84, 0.0)",
      lineWidth: 2,
    });

    // Deterministic 30-day intraday curve seeded from symbol + basePrice
    let seed = symbol.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const now = Math.floor(Date.now() / 86400000) * 86400;
    const points = Array.from({ length: 30 }, (_, idx) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const offset = ((seed % 1000) / 1000 - 0.48) * 0.012;
      const val = Number((basePrice * (0.97 + (idx / 30) * 0.03 + offset)).toFixed(2));
      return { time: (now - (29 - idx) * 86400) as unknown as string, value: val };
    });
    points[points.length - 1].value = basePrice;
    series.setData(points);
    chart.timeScale().fitContent();

    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, [symbol, basePrice, resolvedTheme]);

  return <div ref={containerRef} className="w-full" />;
}
