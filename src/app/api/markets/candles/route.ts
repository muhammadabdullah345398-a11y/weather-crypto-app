import { z } from "zod";
import { cached, fetchWithBackoff } from "@/lib/api-cache";
import { allowRequest, requestKey } from "@/lib/rate-limit";

export const runtime = "nodejs";

const querySchema = z.object({
  symbol: z.string().trim().regex(/^[a-zA-Z0-9]{2,20}$/),
  interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]).default("1h"),
  limit: z.coerce.number().int().min(100).max(1000).default(500),
});

type BinanceKline = [number, string, string, string, string, string];
type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };

export async function GET(request: Request) {
  if (!allowRequest("candles:" + requestKey(request), 90, 60_000)) {
    return Response.json({ error: "Too many chart requests. Please wait a moment." }, { status: 429 });
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    symbol: url.searchParams.get("symbol") ?? "",
    interval: url.searchParams.get("interval") ?? "1h",
    limit: url.searchParams.get("limit") ?? "500",
  });
  if (!parsed.success) return Response.json({ error: "Invalid chart symbol or timeframe." }, { status: 400 });

  const { symbol, interval, limit } = parsed.data;
  const base = symbol.toUpperCase();
  const cacheKey = `candles:${base}:${interval}:${limit}`;

  try {
    const result = await cached(cacheKey, 12_000, async () => {
      let lastError: unknown;
      for (const quote of ["USDT", "USDC"]) {
        const pair = `${base}${quote}`;
        const endpoint = new URL("https://api.binance.com/api/v3/klines");
        endpoint.search = new URLSearchParams({ symbol: pair, interval, limit: String(limit) }).toString();
        try {
          const response = await fetchWithBackoff(endpoint.toString(), { headers: { Accept: "application/json" } });
          const rows = await response.json() as BinanceKline[];
          if (!Array.isArray(rows)) throw new Error("Invalid candle response from market provider");
          const candles: Candle[] = rows.flatMap((row) => {
            if (!Array.isArray(row) || row.length < 6) return [];
            const [openTime, rawOpen, rawHigh, rawLow, rawClose, rawVolume] = row;
            const values = [Number(rawOpen), Number(rawHigh), Number(rawLow), Number(rawClose), Number(rawVolume)];
            if (!Number.isFinite(openTime) || values.some((value) => !Number.isFinite(value))) return [];
            return [{ time: Math.floor(openTime / 1000), open: values[0], high: values[1], low: values[2], close: values[3], volume: values[4] }];
          });
          return { pair, candles };
        } catch (error) {
          lastError = error;
          if (!(error instanceof Error) || !/\b(400|404)\b/.test(error.message)) throw error;
        }
      }
      if (lastError) throw lastError;
      throw new Error("No Binance Spot pair found");
    });

    return Response.json(result, { headers: { "Cache-Control": "public, s-maxage=12, stale-while-revalidate=30" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    const noPair = /\b(400|404)\b/.test(message);
    if (!noPair) console.error(JSON.stringify({ level: "error", event: "candle_provider_failed", symbol: base, interval, message }));
    return Response.json({ error: noPair ? `${base} has no supported Binance Spot pair.` : "Chart data is temporarily unavailable." }, { status: noPair ? 404 : 502 });
  }
}
