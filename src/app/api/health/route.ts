import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await getDb().execute(sql`select 1`); return Response.json({ status: "ok", database: "ok", timestamp: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } }); }
  catch { console.error(JSON.stringify({ level: "error", event: "health_check_failed", message: "Database connection failed" })); return Response.json({ status: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}