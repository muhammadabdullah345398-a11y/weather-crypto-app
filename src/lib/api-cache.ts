type CacheEntry = { expires: number; value: unknown };
const cache = new Map<string, CacheEntry>();
const pending = new Map<string, Promise<unknown>>();
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key); if (hit && hit.expires > Date.now()) return hit.value as T;
  const existing = pending.get(key); if (existing) return existing as Promise<T>;
  const promise = load().then((value) => { cache.set(key, { expires: Date.now() + ttlMs, value }); if (cache.size > 250) cache.delete(cache.keys().next().value!); return value; }).finally(() => pending.delete(key));
  pending.set(key, promise); return promise;
}
export async function fetchWithBackoff(url: string, init?: RequestInit) {
  let last: Response | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(9000), next: { revalidate: 0 } });
    if (response.ok) return response;
    last = response;
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 2) break;
    await new Promise((resolve) => setTimeout(resolve, 250 * (2 ** attempt)));
  }
  throw new Error("External data provider returned " + (last?.status ?? "an error"));
}