// Run the founder-email pipeline over data/startups.json -> data/emails.json.
// Usage:  GITHUB_TOKEN=$(gh auth token) node scripts/find-emails.ts
// The token is read from the environment at run time and never written anywhere.
import { createHash } from "node:crypto";
import { lookupMx } from "../lib/mx.ts";
import { readFileSync, writeFileSync } from "node:fs";
import { apply, candidates, crawlDomain, guessPattern, mask, mxProvider, patternOf, PRIOR } from "../lib/email.ts";
import type { Confidence, DomainEmail, Evidence, Startup } from "../lib/types.ts";

const startups: Startup[] = JSON.parse(readFileSync(new URL("../data/startups.json", import.meta.url), "utf8"));
const token = process.env.GITHUB_TOKEN;
const gh = async (path: string) => {
  const r = await fetch(`https://api.github.com${path}`, { headers: { accept: "application/vnd.github+json", "user-agent": "overlap-email-research", ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  return r?.ok ? r.json() : null;
};
const gravatar = async (email: string) => {
  const hash = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  const r = await fetch(`https://gravatar.com/avatar/${hash}?d=404&s=8`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  return r?.status === 200;
};
const sameName = (a: string, b: string) => {
  const t = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, "").split(/\s+/).filter((x) => x.length > 1);
  const [x, y] = [t(a), t(b)];
  return x.length > 0 && y.length > 0 && x[0] === y[0] && x.at(-1) === y.at(-1);
};

async function run(s: Startup): Promise<DomainEmail> {
  const domain = s.domain;
  const evidence: Evidence[] = [];
  const votes: Record<string, number> = {};
  const exact: Record<string, string> = {};

  const mxHosts = await lookupMx(domain);
  evidence.push({ kind: "mx", detail: mxHosts.length ? `MX → ${mxProvider(mxHosts)} (${mxHosts[0]})` : "No MX record: domain does not receive mail" });

  // 1) The company's own public pages.
  const crawl = await crawlDomain(domain);
  for (const [url, emails] of Object.entries(crawl.pages)) {
    for (const e of emails) {
      const local = e.split("@")[0];
      const f = s.founders.find((x) => patternOf(local, x.name));
      if (f) {
        exact[f.id] = e;
        const p = patternOf(local, f.name)!;
        votes[p] = (votes[p] ?? 0) + 3;
        evidence.push({ kind: "website", detail: `Founder address published on the site (${p})`, url });
      } else {
        const p = guessPattern(local);
        if (p) {
          votes[p] = (votes[p] ?? 0) + 1;
          evidence.push({ kind: "website", detail: `Address ${local[0]}•••@ suggests ${p}`, url });
        }
      }
    }
  }

  // 2) Public commits in the startup's GitHub org: author name + email reveal the pattern exactly.
  if (s.githubOrg) {
    const repos = ((await gh(`/users/${s.githubOrg}/repos?sort=pushed&per_page=10`)) ?? []).filter((r: { fork: boolean }) => !r.fork).slice(0, 4);
    const seen = new Set<string>();
    for (const r of repos) {
      const commits = (await gh(`/repos/${r.full_name}/commits?per_page=100`)) ?? [];
      for (const c of commits) {
        const a = c?.commit?.author;
        if (!a?.email || seen.has(a.email)) continue;
        seen.add(a.email);
        const [local, d] = a.email.toLowerCase().split("@");
        if (d !== domain && !d?.endsWith(`.${domain}`)) continue;
        const p = patternOf(local, a.name ?? "");
        if (!p) continue;
        votes[p] = (votes[p] ?? 0) + 2;
        const f = s.founders.find((x) => sameName(x.name, a.name));
        if (f) exact[f.id] = a.email.toLowerCase();
        evidence.push({ kind: "github", detail: `Commit by ${f ? "a founder" : "a team member"} uses ${p}`, url: `https://github.com/${r.full_name}` });
      }
    }
  }

  const ranked = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  const pattern = ranked[0]?.[0] ?? null;
  const strong = ranked[0] && ranked[0][1] >= 2;
  if (!pattern) evidence.push({ kind: "prior", detail: `No public evidence; using the common founder pattern ${PRIOR[0]}` });
  const domainConf: Confidence = !mxHosts.length ? "low" : pattern && strong ? "high" : "medium";

  // 3) Per founder: exact public address > observed pattern > prior; Gravatar as a bonus signal.
  const founders: DomainEmail["founders"] = {};
  for (const f of s.founders) {
    if (exact[f.id]) {
      founders[f.id] = { email: exact[f.id], confidence: "public", how: "Exact address seen in a public source" };
      continue;
    }
    const cands = candidates(f.name, domain, pattern).slice(0, 3);
    let pick = cands[0];
    let grav = false;
    for (const c of cands) {
      if (await gravatar(c.email)) {
        pick = c;
        grav = true;
        break;
      }
    }
    if (!pick) continue;
    const conf: Confidence = grav && mxHosts.length ? "high" : domainConf;
    const how = grav ? `${pick.pattern} · Gravatar exists for this address` : pattern ? `${pick.pattern} · seen at ${domain}` : `${pick.pattern} · common founder pattern`;
    founders[f.id] = { email: pick.email, confidence: conf, how, gravatar: grav };
  }
  return { domain, mx: { ok: mxHosts.length > 0, provider: mxProvider(mxHosts), hosts: mxHosts.slice(0, 3) }, pattern: pattern ?? PRIOR[0], evidence: evidence.slice(0, 12), confidence: domainConf, founders };
}

const out: Record<string, DomainEmail> = {};
const queue = [...startups];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      const t0 = Date.now();
      out[s.id] = await run(s);
      const r = out[s.id];
      console.log(`${s.name.padEnd(20)} mx=${r.mx.provider.padEnd(16)} pattern=${String(r.pattern).padEnd(16)} ${r.confidence.padEnd(6)} ${Object.values(r.founders).map((f) => f.confidence).join(",")}  ${Date.now() - t0}ms`);
    }
  }),
);
// Store masked addresses only: the repo is public and this is not a contact list.
for (const d of Object.values(out)) for (const f of Object.values(d.founders)) f.email = mask(f.email);
const sorted = Object.fromEntries(startups.map((s) => [s.id, out[s.id]]));
writeFileSync(new URL("../data/emails.json", import.meta.url), JSON.stringify(sorted, null, 1));
const all = Object.values(out).flatMap((d) => Object.values(d.founders));
const by = (c: Confidence) => all.filter((x) => x.confidence === c).length;
console.log(`\n${all.length} founders: public=${by("public")} high=${by("high")} medium=${by("medium")} low=${by("low")}; MX ok on ${Object.values(out).filter((d) => d.mx.ok).length}/${startups.length} domains`);
void apply;
