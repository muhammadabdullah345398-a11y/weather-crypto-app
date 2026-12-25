import { z } from "zod";
import { cached, fetchWithBackoff } from "@/lib/api-cache";
import { allowRequest, requestKey } from "@/lib/rate-limit";

export const runtime = "nodejs";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  perPage: z.coerce.number().int().min(1).max(250).default(12),
  query: z.string().trim().max(80).default(""),
  ids: z.string().trim().max(6000).default(""),
});

type CoinSearchResult = { id?: unknown };
type CoinSearchResponse = { coins?: CoinSearchResult[] };

function providerHeaders() {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
  return headers;
}

async function providerJson<T>(endpoint: URL): Promise<T> {
  const response = await fetchWithBackoff(endpoint.toString(), { headers: providerHeaders() });
  return response.json() as Promise<T>;
}

function marketEndpoint(params: Record<string, string>) {
  const endpoint = new URL("https://api.coingecko.com/api/v3/coins/markets");
  endpoint.search = new URLSearchParams({
    vs_currency: "usd",
    order: "market_cap_desc",
    sparkline: "true",
    price_change_percentage: "24h",
    ...params,
  }).toString();
  return endpoint;
}

export async function GET(request: Request) {
  if (!allowRequest("markets:" + requestKey(request))) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    page: url.searchParams.get("page") ?? "1",
    perPage: url.searchParams.get("perPage") ?? "12",
    query: url.searchParams.get("query") ?? "",
    ids: url.searchParams.get("ids") ?? "",
  });
  if (!parsed.success) return Response.json({ error: "Invalid market query" }, { status: 400 });

  const { page, perPage } = parsed.data;
  const query = parsed.data.query.toLocaleLowerCase("en-US");
  const ids = [...new Set(parsed.data.ids.split(",").map((id) => id.trim()).filter(Boolean))];
  if (ids.length > 100 || ids.some((id) => !/^[a-z0-9-]{1,80}$/i.test(id))) {
    return Response.json({ error: "Invalid coin IDs" }, { status: 400 });
  }
  const cacheKey = ids.length ? `markets:usd:ids:${ids.join(",")}` : `markets:usd:${query ? `search:${query}` : "all"}:page:${page}:size:${perPage}`;

  try {
    const value = await cached(cacheKey, 60_000, async () => {
      if (ids.length) {
        return providerJson<unknown[]>(marketEndpoint({ ids: ids.join(","), per_page: String(ids.length), page: "1" }));
      }
      if (!query) {
        return providerJson<unknown[]>(marketEndpoint({ per_page: String(perPage), page: String(page) }));
      }

      const searchEndpoint = new URL("https://api.coingecko.com/api/v3/search");
      searchEndpoint.searchParams.set("query", parsed.data.query);
      const search = await providerJson<CoinSearchResponse>(searchEndpoint);
      const allIds = [...new Set((search.coins ?? [])
        .map((coin) => coin.id)
        .filter((id): id is string => typeof id === "string" && id.length > 0))];
      const start = (page - 1) * perPage;
      const searchIds = allIds.slice(start, start + perPage);
      if (!searchIds.length) return [];

      return providerJson<unknown[]>(marketEndpoint({ ids: searchIds.join(","), per_page: String(searchIds.length), page: "1" }));
    });

    return Response.json(value, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
    });
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "market_provider_failed",
      message: error instanceof Error ? error.message : "unknown",
    }));
    return Response.json({ error: "Market data is temporarily unavailable" }, { status: 502 });
  }
}
