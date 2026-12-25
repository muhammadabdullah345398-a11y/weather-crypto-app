import { z } from "zod";
import { cached, fetchWithBackoff } from "@/lib/api-cache";
import { allowRequest, requestKey } from "@/lib/rate-limit";

export const runtime = "nodejs";

const querySchema = z.object({ query: z.string().trim().min(2).max(120) });

export async function GET(request: Request) {
  if (!allowRequest("places:" + requestKey(request), 30, 60_000)) {
    return Response.json({ error: "Too many city searches" }, { status: 429 });
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({ query: url.searchParams.get("query") ?? "" });
  if (!parsed.success) return Response.json({ error: "Enter at least two characters" }, { status: 400 });

  const query = parsed.data.query;
  try {
    const value = await cached("geocoding:" + query.toLocaleLowerCase("en-US"), 24 * 60 * 60_000, async () => {
      const endpoint = new URL("https://geocoding-api.open-meteo.com/v1/search");
      endpoint.search = new URLSearchParams({ name: query, count: "10", language: "en", format: "json" }).toString();
      const response = await fetchWithBackoff(endpoint.toString(), { headers: { Accept: "application/json" } });
      return response.json();
    });

    return Response.json(value, {
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "geocoding_provider_failed",
      message: error instanceof Error ? error.message : "unknown",
    }));
    return Response.json({ error: "City search is temporarily unavailable" }, { status: 502 });
  }
}
