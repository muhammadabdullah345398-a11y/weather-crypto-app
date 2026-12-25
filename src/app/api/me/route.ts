import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { allowRequest, requestKey } from "@/lib/rate-limit";
import { favoriteCities, watchlistCoins, watchlists } from "@/lib/db/schema";

export const runtime = "nodejs";

const city = z.object({
  name: z.string().trim().min(1).max(128),
  country: z.string().max(100).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const id = z.string().min(1).max(80);
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("favorite-add"), city }),
  z.object({ action: z.literal("favorite-remove"), id: z.coerce.number().int().positive() }),
  z.object({ action: z.literal("watchlist-create"), name: z.string().trim().min(1).max(80) }),
  z.object({ action: z.literal("coin-add"), watchlistId: id, coinId: id, symbol: z.string().trim().min(1).max(16) }),
  z.object({ action: z.literal("coin-remove"), id: z.coerce.number().int().positive() }),
]);

async function userId(request: Request) {
  return (await getAuth().api.getSession({ headers: request.headers }))?.user?.id;
}

export async function GET(request: Request) {
  const uid = await userId(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });

  const db = getDb();
  const [cities, lists] = await Promise.all([
    db.select().from(favoriteCities).where(eq(favoriteCities.userId, uid)),
    db.select().from(watchlists).where(eq(watchlists.userId, uid)),
  ]);
  const listIds = lists.map((list) => list.id);
  const coins = listIds.length ? await db.select().from(watchlistCoins).where(inArray(watchlistCoins.watchlistId, listIds)) : [];
  return Response.json({
    cities,
    watchlists: lists.map((list) => ({ ...list, coins: coins.filter((coin) => coin.watchlistId === list.id) })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
  if (origin && origin !== expectedOrigin) return Response.json({ error: "Invalid request origin" }, { status: 403 });
  if (!allowRequest("private:" + requestKey(request), 30, 60_000)) return Response.json({ error: "Too many requests" }, { status: 429 });

  const uid = await userId(request);
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request", details: parsed.error.flatten() }, { status: 400 });

  const data = parsed.data;
  const db = getDb();
  try {
    if (data.action === "favorite-add") {
      const [row] = await db.insert(favoriteCities).values({
        userId: uid,
        ...data.city,
        latitude: String(data.city.latitude),
        longitude: String(data.city.longitude),
      }).$returningId();
      return Response.json({ id: row.id }, { status: 201 });
    }
    if (data.action === "favorite-remove") {
      await db.delete(favoriteCities).where(and(eq(favoriteCities.id, data.id), eq(favoriteCities.userId, uid)));
      return Response.json({ ok: true });
    }
    if (data.action === "watchlist-create") {
      const watchlistId = crypto.randomUUID();
      await db.insert(watchlists).values({ id: watchlistId, userId: uid, name: data.name });
      return Response.json({ id: watchlistId }, { status: 201 });
    }
    if (data.action === "coin-add") {
      const [owned] = await db.select({ id: watchlists.id }).from(watchlists)
        .where(and(eq(watchlists.id, data.watchlistId), eq(watchlists.userId, uid))).limit(1);
      if (!owned) return Response.json({ error: "Watchlist not found" }, { status: 404 });
      await db.insert(watchlistCoins).values({ watchlistId: data.watchlistId, coinId: data.coinId, symbol: data.symbol.toUpperCase() })
        .onDuplicateKeyUpdate({ set: { symbol: data.symbol.toUpperCase() } });
      return Response.json({ ok: true }, { status: 201 });
    }

    const [owned] = await db.select({ owner: watchlists.userId }).from(watchlistCoins)
      .innerJoin(watchlists, eq(watchlistCoins.watchlistId, watchlists.id))
      .where(and(eq(watchlistCoins.id, data.id), eq(watchlists.userId, uid))).limit(1);
    if (!owned) return Response.json({ error: "Coin not found" }, { status: 404 });
    await db.delete(watchlistCoins).where(eq(watchlistCoins.id, data.id));
    return Response.json({ ok: true });
  } catch {
    console.error(JSON.stringify({ level: "error", event: "private_data_write_failed", message: "Database operation failed" }));
    return Response.json({ error: "Request could not be completed" }, { status: 500 });
  }
}
