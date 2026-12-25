import { z } from "zod";
import { cached, fetchWithBackoff } from "@/lib/api-cache";
import { allowRequest, requestKey } from "@/lib/rate-limit";
export const runtime = "nodejs";
const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  days: z.coerce.number().int().min(1).max(14).default(5),
  hourly: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});
export async function GET(request: Request) {
  if (!allowRequest("weather:" + requestKey(request))) return Response.json({ error: "Too many requests" }, { status: 429 });
  const url = new URL(request.url); const parsed = querySchema.safeParse({ lat: url.searchParams.get("lat"), lon: url.searchParams.get("lon"), days: url.searchParams.get("days") ?? undefined, hourly: url.searchParams.get("hourly") ?? undefined });
  if (!parsed.success) return Response.json({ error: "Invalid coordinates" }, { status: 400 });
  const { lat, lon, days, hourly } = parsed.data;
  try {
    const value = await cached("weather:" + lat.toFixed(3) + ":" + lon.toFixed(3) + ":" + days + ":" + hourly, 60_000, async () => {
      const params = new URLSearchParams({
        latitude: String(lat), longitude: String(lon),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_speed_10m_max",
        timezone: "auto", forecast_days: String(days),
      });
      if (hourly) params.set("hourly", "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m");
      const endpoint = new URL("https://api.open-meteo.com/v1/forecast"); endpoint.search = params.toString();
      const response = await fetchWithBackoff(endpoint.toString(), { headers: { Accept: "application/json" } });
      return response.json();
    });
    return Response.json(value, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { console.error(JSON.stringify({ level: "error", event: "weather_provider_failed", message: error instanceof Error ? error.message : "unknown" })); return Response.json({ error: "Weather data is temporarily unavailable" }, { status: 502 }); }
}
