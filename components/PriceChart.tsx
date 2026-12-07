"use client";

import { useEffect, useRef } from "react";
import { createChart, type IChartApi, type ISeriesApi } from "lightweight-charts";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export default function PriceChart({ candles }: { candles: Candle[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: 320,
      layout: { background: { color: "#fbf7ef" }, textColor: "#6b6055" },
      grid: { vertLines: { color: "#e8e0d0" }, horzLines: { color: "#e8e0d0" } },
      rightPriceScale: { borderColor: "#d6cdb8" },
      timeScale: { borderColor: "#d6cdb8" },
    });
    const series = chart.addCandlestickSeries({
      upColor: "#0f3d2e",
      downColor: "#dc2626",
      borderVisible: false,
      wickUpColor: "#0f3d2e",
      wickDownColor: "#dc2626",
    });
    chartRef.current = chart;
    seriesRef.current = series;
    const onResize = () => chart.applyOptions({ width: containerRef.current?.clientWidth ?? 600 });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!seriesRef.current) return;
    seriesRef.current.setData(
      candles.map((c) => ({ time: c.time as never, open: c.open, high: c.high, low: c.low, close: c.close }))
    );
    chartRef.current?.timeScale().fitContent();
  }, [candles]);

  if (candles.length === 0) {
    return <p className="py-12 text-center text-sm text-taupe">Not enough candle data yet.</p>;
  }
  return <div ref={containerRef} className="w-full" />;
}
