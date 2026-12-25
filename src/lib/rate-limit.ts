const buckets = new Map<string, { count: number; reset: number }>();
export function allowRequest(key: string, max = 45, windowMs = 60_000) {
  const now = Date.now(); const current = buckets.get(key);
  if (!current || current.reset <= now) { buckets.set(key, { count: 1, reset: now + windowMs }); return true; }
  if (current.count >= max) return false;
  current.count++; return true;
}
export function requestKey(request: Request) { return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"; }