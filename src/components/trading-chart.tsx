"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { BarChart3, CandlestickChart, Expand, RotateCcw, Search } from "lucide-react";
import { binanceTickerKey } from "@/lib/use-binance-tickers";

export type ChartCoin = {
  id: string;
  name: string;
  symbol: string;
  image: string;
  current_price: number;
  price_change_percentage_24h: number;
};

type Interval = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";
type ChartMode = "candles" | "line";
type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
type CandleResponse = { pair: string; candles: Candle[] };
type KlineMessage = { k?: { t?: number; o?: string; h?: string; l?: string; c?: string; v?: string } };
type ChartStatus = "connecting" | "live" | "reconnecting" | "unavailable";

const intervals: Interval[] = ["1m", "5m", "15m", "1h", "4h", "1d"];
const intervalLabels: Record<Interval, string> = { "1m": "1m", "5m": "5m", "15m": "15m", "1h": "1H", "4h": "4H", "1d": "1D" };

async function loadCandles(symbol: string, interval: Interval): Promise<CandleResponse> {
  const response = await fetch(`/api/markets/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=500`);
  const body = await response.json().catch(() => ({})) as CandleResponse & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Could not load chart data.");
  return body;
}

export function TradingChart({ coins, selected, favoriteIds = [], onSelect }: { coins: ChartCoin[]; selected: ChartCoin; favoriteIds?: string[]; onSelect: (coin: ChartCoin) => void }) {
  const [interval, setInterval] = useState<Interval>("1h");
  const [mode, setMode] = useState<ChartMode>("candles");
  const [showVolume, setShowVolume] = useState(true);
  const [watchSearch, setWatchSearch] = useState("");
  const [watchScope, setWatchScope] = useState<"all" | "saved">("all");
  const [streamStatus, setStreamStatus] = useState<ChartStatus>("connecting");
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineRef = useRef<ISeriesApi<"Line"> | null>(null);
  const volumeRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const candleRowsRef = useRef<Candle[]>([]);
  const queryKeySymbol = binanceTickerKey(selected.symbol);
  const candles = useQuery({
    queryKey: ["candles", queryKeySymbol, interval],
    queryFn: () => loadCandles(queryKeySymbol, interval),
    staleTime: 10_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const filteredCoins = useMemo(() => {
    const query = watchSearch.trim().toLowerCase();
    const saved = new Set(favoriteIds);
    return coins.filter((coin) => (watchScope !== "saved" || saved.has(coin.id)) && (!query || coin.name.toLowerCase().includes(query) || coin.symbol.toLowerCase().includes(query)));
  }, [coins, favoriteIds, watchSearch, watchScope]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    let chart: IChartApi | null = null;
    let disposed = false;

    void import("lightweight-charts").then((library) => {
      if (disposed || !containerRef.current) return;
      chart = library.createChart(containerRef.current, {
        autoSize: true,
        layout: { background: { color: "#0b1113" }, textColor: "#81918d", fontFamily: "Inter, system-ui, sans-serif", fontSize: 11 },
        grid: { vertLines: { color: "#162124" }, horzLines: { color: "#162124" } },
        crosshair: { mode: library.CrosshairMode.Normal, vertLine: { color: "#52655f", width: 1, style: library.LineStyle.Dashed }, horzLine: { color: "#52655f", width: 1, style: library.LineStyle.Dashed } },
        rightPriceScale: { borderColor: "#253236", scaleMargins: { top: 0.1, bottom: 0.23 } },
        timeScale: { borderColor: "#253236", timeVisible: true, secondsVisible: false, rightOffset: 5 },
        handleScroll: { mouseWheel: true, pressedMouseMove: true },
        handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
      });
      const candle = chart.addSeries(library.CandlestickSeries, {
        upColor: "#65cba9", downColor: "#e57872", borderUpColor: "#65cba9", borderDownColor: "#e57872",
        wickUpColor: "#65cba9", wickDownColor: "#e57872", priceLineVisible: true,
      });
      const line = chart.addSeries(library.LineSeries, { color: "#6bd5bd", lineWidth: 2, priceLineVisible: true, lastValueVisible: true, visible: false });
      const volume = chart.addSeries(library.HistogramSeries, {
        priceScaleId: "volume", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false,
      });
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, borderVisible: false });
      chartRef.current = chart;
      candleRef.current = candle;
      lineRef.current = line;
      volumeRef.current = volume;
      if (candleRowsRef.current.length) {
        const rows = candleRowsRef.current;
        candle.setData(rows.map((row) => ({ time: row.time as UTCTimestamp, open: row.open, high: row.high, low: row.low, close: row.close })));
        line.setData(rows.map((row) => ({ time: row.time as UTCTimestamp, value: row.close })));
        volume.setData(rows.map((row) => ({ time: row.time as UTCTimestamp, value: row.volume, color: row.close >= row.open ? "#65cba966" : "#e5787266" })));
        chart.timeScale().fitContent();
      }
    }).catch(() => setStreamStatus("unavailable"));

    return () => {
      disposed = true;
      chart?.remove();
      if (chartRef.current === chart) {
        chartRef.current = null;
        candleRef.current = null;
        lineRef.current = null;
        volumeRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const rows = candles.data?.candles;
    if (!rows?.length) return;
    candleRowsRef.current = rows;
    if (!candleRef.current || !lineRef.current || !volumeRef.current) return;
    const candleData = rows.map((row) => ({ time: row.time as UTCTimestamp, open: row.open, high: row.high, low: row.low, close: row.close }));
    candleRef.current.setData(candleData);
    lineRef.current.setData(rows.map((row) => ({ time: row.time as UTCTimestamp, value: row.close })));
    volumeRef.current.setData(rows.map((row) => ({ time: row.time as UTCTimestamp, value: row.volume, color: row.close >= row.open ? "#65cba966" : "#e5787266" })));
    chartRef.current?.timeScale().fitContent();
  }, [candles.data]);

  useEffect(() => {
    candleRef.current?.applyOptions({ visible: mode === "candles" });
    lineRef.current?.applyOptions({ visible: mode === "line" });
    volumeRef.current?.applyOptions({ visible: showVolume });
  }, [mode, showVolume]);

  useEffect(() => {
    const pair = candles.data?.pair;
    if (!pair) return;
    let active = true;
    let retryTimer: number | undefined;
    let retry = 0;
    let streamIndex = 0;
    let socket: WebSocket | undefined;
    const hosts = ["wss://stream.binance.com:443/ws/", "wss://data-stream.binance.vision/ws/"];

    const connect = () => {
      if (!active) return;
      setStreamStatus(retry ? "reconnecting" : "connecting");
      try {
        socket = new WebSocket(`${hosts[streamIndex]}${pair.toLowerCase()}@kline_${interval}`);
        socket.onopen = () => { if (active) { retry = 0; setStreamStatus("live"); } };
        socket.onmessage = (event) => {
          if (!active) return;
          try {
            const data = JSON.parse(String(event.data)) as KlineMessage;
            const kline = data.k;
            if (!kline || typeof kline.t !== "number") return;
            const open = Number(kline.o), high = Number(kline.h), low = Number(kline.l), close = Number(kline.c), volume = Number(kline.v);
            if (![open, high, low, close, volume].every(Number.isFinite)) return;
            const time = Math.floor(kline.t / 1000) as UTCTimestamp;
            candleRef.current?.update({ time, open, high, low, close });
            lineRef.current?.update({ time, value: close });
            volumeRef.current?.update({ time, value: volume, color: close >= open ? "#65cba966" : "#e5787266" });
          } catch {
            // Keep the last valid candle when a provider frame is malformed.
          }
        };
        socket.onerror = () => socket?.close();
        socket.onclose = () => {
          if (!active) return;
          setStreamStatus("reconnecting");
          const delays = [1000, 2000, 5000, 10_000, 30_000];
          retryTimer = window.setTimeout(() => {
            retry += 1;
            streamIndex = (streamIndex + 1) % hosts.length;
            connect();
          }, delays[Math.min(retry, delays.length - 1)]);
        };
      } catch {
        setStreamStatus("reconnecting");
        retryTimer = window.setTimeout(connect, 3000);
      }
    };

    connect();
    return () => {
      active = false;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [candles.data?.pair, candles.error, interval]);

  const change = selected.price_change_percentage_24h ?? 0;
  const visibleStreamStatus: ChartStatus = candles.error ? "unavailable" : candles.data?.pair ? streamStatus : "connecting";
  return <section className="trading-terminal card" aria-label="Interactive cryptocurrency chart">
    <div className="terminal-market-head">
      <div className="terminal-identity">
        <span className="terminal-coin-icon" style={{ backgroundImage: `url(${selected.image})` }}/>
        <div><div className="terminal-coin-title">{selected.name} <span>{selected.symbol.toUpperCase()} / USD</span></div><div className="terminal-quote">{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: selected.current_price < 1 ? 6 : 2 }).format(selected.current_price)} <b className={change >= 0 ? "positive" : "negative"}>{change >= 0 ? "+" : ""}{change.toFixed(2)}%</b></div></div>
      </div>
      <span className={`terminal-live ${visibleStreamStatus}`}><i/>{visibleStreamStatus === "live" ? "LIVE · BINANCE" : visibleStreamStatus === "reconnecting" ? "RECONNECTING" : visibleStreamStatus === "unavailable" ? "PAIR UNAVAILABLE" : "CONNECTING"}</span>
    </div>
    <div className="terminal-workspace">
      <div className="terminal-chart-area">
        <div className="terminal-toolbar">
          <div className="interval-buttons" aria-label="Chart timeframe">{intervals.map((item) => <button key={item} type="button" aria-pressed={interval === item} className={interval === item ? "active" : ""} onClick={() => setInterval(item)}>{intervalLabels[item]}</button>)}</div>
          <div className="chart-actions">
            <button type="button" title="Candlesticks" aria-label="Candlestick chart" aria-pressed={mode === "candles"} className={mode === "candles" ? "active" : ""} onClick={() => setMode("candles")}><CandlestickChart size={15}/></button>
            <button type="button" title="Line chart" aria-label="Line chart" aria-pressed={mode === "line"} className={mode === "line" ? "active" : ""} onClick={() => setMode("line")}><BarChart3 size={15}/></button>
            <button type="button" title={showVolume ? "Hide volume" : "Show volume"} aria-pressed={showVolume} className={showVolume ? "active" : ""} onClick={() => setShowVolume((visible) => !visible)}>VOL</button>
            <button type="button" title="Fit chart" aria-label="Fit chart to data" onClick={() => chartRef.current?.timeScale().fitContent()}><RotateCcw size={14}/></button>
            <button type="button" title="Fullscreen" aria-label="Fullscreen chart" onClick={() => { const target = containerRef.current?.closest(".trading-terminal"); if (target?.requestFullscreen) void target.requestFullscreen(); }}><Expand size={14}/></button>
          </div>
        </div>
        <div className="terminal-chart" ref={containerRef} />
        <div className="chart-attribution">TradingView Lightweight Charts™ · Copyright (с) 2025 TradingView, Inc. · <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">TradingView</a> · Binance Spot data</div>
        {candles.isLoading && <div className="chart-overlay">Loading Binance candles…</div>}
        {candles.error && <div className="chart-overlay chart-error"><b>Chart unavailable</b><span>{candles.error.message}</span><button type="button" onClick={() => void candles.refetch()}>Retry</button></div>}
      </div>
      <aside className="terminal-watchlist" aria-label="Market watch">
        <div className="terminal-watch-head"><b>Market watch</b><span>{filteredCoins.length} shown</span></div>
        <label className="terminal-watch-search"><Search size={13}/><input aria-label="Filter market watch" placeholder="Find a coin" value={watchSearch} onChange={(event) => setWatchSearch(event.target.value)}/></label>
        <div className="terminal-watch-tabs"><button type="button" className={watchScope === "all" ? "active" : ""} aria-pressed={watchScope === "all"} onClick={() => setWatchScope("all")}>All</button><button type="button" className={watchScope === "saved" ? "active" : ""} aria-pressed={watchScope === "saved"} disabled={favoriteIds.length === 0} onClick={() => setWatchScope("saved")}>Saved · {favoriteIds.length}</button></div>
        <div className="terminal-watch-cols"><span>ASSET</span><span>LAST PRICE</span></div>
        <div className="terminal-watch-list">{filteredCoins.map((coin) => {
          const selectedRow = coin.id === selected.id;
          const coinChange = coin.price_change_percentage_24h ?? 0;
          return <button className={`terminal-watch-row ${selectedRow ? "selected" : ""}`} type="button" key={coin.id} aria-pressed={selectedRow} onClick={() => onSelect(coin)}>
            <span className="terminal-watch-asset"><i style={{ backgroundImage: `url(${coin.image})` }}/><span><b>{coin.symbol.toUpperCase()}</b><small>{coin.name}</small></span></span>
            <span className="terminal-watch-price"><b>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: coin.current_price < 1 ? 5 : 2 }).format(coin.current_price)}</b><small className={coinChange >= 0 ? "positive" : "negative"}>{coinChange >= 0 ? "+" : ""}{coinChange.toFixed(2)}%</small></span>
          </button>;
        })}</div>
        <p className="terminal-watch-note">Select a symbol to open its Binance Spot chart. Some listed coins do not have an active pair.</p>
      </aside>
    </div>
  </section>;
}
