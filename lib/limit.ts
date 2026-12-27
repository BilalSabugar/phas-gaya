// Best effort: each server instance keeps its own count. Set a spend limit on the key as well.
const hits = new Map<string, number[]>();
export function limited(req: Request, kind: string): boolean {
  const ip = kind + (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local");
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}
