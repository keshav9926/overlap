import { lookupMx } from "@/lib/mx";
import { candidates, crawlDomain, GENERIC, guessPattern, mask, mxProvider, patternOf } from "@/lib/email";

// Email Lab: run the founder-email method live on any company domain.
// MX lookup + the company's own public pages (robots.txt honoured) -> pattern -> ranked candidates.
const HOST = /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*\.[a-z]{2,24}$/; // hostnames only, no IPs/localhost

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 80);
  const domain = String(body.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!name || !HOST.test(domain)) return Response.json({ error: "Give a full name and a company domain like sarvam.ai" }, { status: 400 });

  const [mxHosts, crawl] = await Promise.all([
    lookupMx(domain),
    crawlDomain(domain),
  ]);
  const votes: Record<string, number> = {};
  let exact: string | null = null;
  for (const e of crawl.emails) {
    const own = patternOf(e.split("@")[0], name); // this person's own address is on the site
    if (own) (exact = e), (votes[own] = (votes[own] ?? 0) + 3);
    const p = own ? null : guessPattern(e.split("@")[0]);
    if (p) votes[p] = (votes[p] ?? 0) + 1;
  }
  const pattern = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const showable = (e: string) => (GENERIC.has(e.split("@")[0]) ? e : mask(e)); // personal addresses stay masked
  return Response.json({
    domain,
    mx: { ok: mxHosts.length > 0, provider: mxProvider(mxHosts), hosts: mxHosts.slice(0, 3) },
    pages: Object.entries(crawl.pages).map(([url, emails]) => ({ url, emails: emails.map(showable) })),
    votes,
    pattern,
    confidence: exact ? "public" : !mxHosts.length ? "low" : pattern ? "high" : "medium",
    exact: exact ? mask(exact) : null,
    candidates: candidates(name, domain, pattern).slice(0, 5),
  });
}
