import { resolveMx } from "node:dns/promises";

/** MX hosts by priority. Native DNS first; DNS-over-HTTPS fallback for networks that block port 53. Server-only. */
export async function lookupMx(domain: string): Promise<string[]> {
  try {
    const r = await resolveMx(domain);
    if (r.length) return r.sort((a, b) => a.priority - b.priority).map((x) => x.exchange);
  } catch {}
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(5000) });
    const j = (await r.json()) as { Answer?: { type: number; data: string }[] };
    return (j.Answer ?? [])
      .filter((a) => a.type === 15)
      .map((a) => a.data.split(" "))
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map((a) => a[1].replace(/\.$/, ""));
  } catch {
    return [];
  }
}
