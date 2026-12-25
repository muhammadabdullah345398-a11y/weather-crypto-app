"use client";

import { useEffect, useState } from "react";

export type LiveTicker = {
  price: number;
  changePercentage24h: number;
  updatedAt: number;
  quoteAsset: "USDT" | "USDC";
};

type CoinSymbol = { symbol: string };
type StreamStatus = "connecting" | "live" | "reconnecting" | "unavailable";
type MiniTicker = { s?: unknown; c?: unknown; o?: unknown; E?: unknown };

const STREAMS = [
  "wss://stream.binance.com:443/ws/!miniTicker@arr",
  "wss://data-stream.binance.vision/ws/!miniTicker@arr",
];

export function binanceTickerKey(symbol: string) {
  return symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function useBinanceTickers(coins: readonly CoinSymbol[]) {
  const symbolsKey = [...new Set(
    coins
      .map((coin) => binanceTickerKey(coin.symbol))
      .filter((symbol) => /^[A-Z0-9]{2,20}$/.test(symbol)),
  )].sort().join(",");
  const [quotes, setQuotes] = useState<Record<string, LiveTicker>>({});
  const [connection, setConnection] = useState<{ symbolsKey: string; status: StreamStatus }>({
    symbolsKey: "",
    status: "connecting",
  });

  useEffect(() => {
    const symbols = new Set(symbolsKey ? symbolsKey.split(",") : []);
    if (!symbols.size) return;

    let active = true;
    let socket: WebSocket | undefined;
    let retryTimer: number | undefined;
    let retryCount = 0;
    let streamIndex = 0;

    const connect = () => {
      if (!active) return;

      try {
        const currentSocket = new WebSocket(STREAMS[streamIndex]);
        socket = currentSocket;

        currentSocket.onopen = () => {
          if (!active) return;
          retryCount = 0;
          setConnection({ symbolsKey, status: "live" });
        };

        currentSocket.onmessage = (event) => {
          if (!active) return;
          try {
            const message: unknown = JSON.parse(String(event.data));
            const rows = Array.isArray(message) ? message : [message];
            const receivedAt = Date.now();

            setQuotes((current) => {
              let next = current;
              for (const row of rows) {
                if (!row || typeof row !== "object") continue;
                const ticker = row as MiniTicker;
                if (typeof ticker.s !== "string") continue;
                const quoteAsset = ticker.s.endsWith("USDT")
                  ? "USDT"
                  : ticker.s.endsWith("USDC")
                    ? "USDC"
                    : undefined;
                if (!quoteAsset) continue;
                const symbol = ticker.s.slice(0, -quoteAsset.length);
                if (!symbols.has(symbol)) continue;

                const price = Number(ticker.c);
                const open = Number(ticker.o);
                if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(open) || open <= 0) continue;
                if (quoteAsset === "USDC" && next[symbol]?.quoteAsset === "USDT") continue;

                if (next === current) next = { ...current };
                next[symbol] = {
                  price: quoteAsset === "USDC" ? price * (next.USDC?.price ?? current.USDC?.price ?? 1) : price,
                  changePercentage24h: ((price - open) / open) * 100,
                  updatedAt: typeof ticker.E === "number" ? ticker.E : receivedAt,
                  quoteAsset,
                };
              }
              return next;
            });
          } catch {
            // Ignore malformed provider frames and keep the last valid quote.
          }
        };

        currentSocket.onerror = () => currentSocket.close();
        currentSocket.onclose = () => {
          if (active) {
            setConnection({ symbolsKey, status: "reconnecting" });
            scheduleReconnect();
          }
        };
      } catch {
        setConnection({ symbolsKey, status: "reconnecting" });
        scheduleReconnect();
      }
    };

    const scheduleReconnect = () => {
      if (!active || retryTimer !== undefined) return;
      const delays = [1000, 2000, 5000, 10000, 30000];
      const delay = delays[Math.min(retryCount, delays.length - 1)];
      retryCount += 1;
      streamIndex = (streamIndex + 1) % STREAMS.length;
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        connect();
      }, delay);
    };

    connect();
    return () => {
      active = false;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [symbolsKey]);

  const status = !symbolsKey
    ? "unavailable"
    : connection.symbolsKey === symbolsKey
      ? connection.status
      : "connecting";

  return { quotes, status };
}
