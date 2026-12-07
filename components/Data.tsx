"use client";
import { useMemo, useState } from "react";
import { EMAILS, STARTUPS, founderEmail } from "@/lib/data";
import { candidates, mask, mxProvider } from "@/lib/email";
import { tagLabel } from "@/lib/compose";
import type { Confidence } from "@/lib/types";
import { Btn, Chip, ConfidenceBadge, Section, host } from "./ui";

type Lab = {
  domain: string;
  mx: { ok: boolean; provider: string; hosts: string[] };
  pages: { url: string; emails: string[] }[];
  pattern: string | null;
  votes: Record<string, number>;
  confidence: Confidence;
  candidates: { email: string; pattern: string }[];
  error?: string;
  browserOnly?: boolean;
};

// Static hosting has no server route: fall back to what a browser can do (DNS-over-HTTPS + known patterns).
async function browserLab(name: string, domain: string): Promise<Lab> {
  const d = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  const j = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=MX`).then((r) => r.json()).catch(() => ({}));
  const hosts: string[] = ((j.Answer ?? []) as { type: number; data: string }[])
    .filter((a) => a.type === 15)
    .map((a) => a.data.split(" "))
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map((a) => a[1].replace(/\.$/, ""));
  const known = Object.values(EMAILS).find((e) => e?.domain === d);
  const pattern = known?.pattern ?? null;
  return { domain: d, mx: { ok: hosts.length > 0, provider: mxProvider(hosts), hosts: hosts.slice(0, 3) }, pages: [], votes: {}, pattern, confidence: !hosts.length ? "low" : known?.confidence === "high" ? "high" : "medium", candidates: candidates(name, d, pattern).slice(0, 5), browserOnly: true };
}

const COSTS: [string, string, string, string][] = [
  ["This pipeline (DIY)", "MX + own-site pages + public GitHub commits + Gravatar", "$0", "Free APIs; GitHub 5,000 req/hr with a token"],
  ["DIY + verifier (recommended)", "DIY pattern, then verify 1–3 guesses with MillionVerifier / Reoon", "≈ $1–5", "$0.45–1.78 per 1k checks; only pays for good/bad results"],
  ["DIY + own SMTP probe", "RCPT TO probe from a VPS with port 25 open (OVH)", "≈ $0 + $4.54/mo", "Catch-all domains stay 'unknown'; risks IP reputation"],
  ["Hunter.io", "Finder, Growth plan", "$14.90–24.50", "Misses are free"],
  ["Findymail", "Finder, verified results only", "$19.80", "Includes verification"],
  ["Apollo.io", "Basic plan credits", "$19.60–26.00", "Secondary-source pricing"],
  ["Snov.io", "Finder, Starter → Pro S", "$19.80–39.00", ""],
];

export default function DataView() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const people = STARTUPS.flatMap((s) => s.founders.map((f) => ({ ...f, startup: s })));
  const conf = people.map((p) => founderEmail(p)?.confidence ?? "low");
  const count = (c: Confidence) => conf.filter((x) => x === c).length;
  const mxOk = Object.values(EMAILS).filter((d) => d?.mx?.ok).length;
  const providers = Object.values(EMAILS).reduce<Record<string, number>>((a, d) => (d ? ((a[d.mx.provider] = (a[d.mx.provider] ?? 0) + 1), a) : a), {});
  const withGithub = Object.values(EMAILS).filter((d) => d?.evidence.some((e) => e.kind === "github")).length;
  const withSite = Object.values(EMAILS).filter((d) => d?.evidence.some((e) => e.kind === "website")).length;
  const sectors = STARTUPS.flatMap((s) => s.sectors).reduce<Record<string, number>>((a, x) => ((a[x] = (a[x] ?? 0) + 1), a), {});
  const rows = useMemo(() => STARTUPS.filter((s) => !q || `${s.name} ${s.city} ${s.sectors.join(" ")} ${s.tags.join(" ")} ${s.founders.map((f) => f.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())), [q]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 md:px-10">
      <div className="font-mono text-[11px] tracking-[0.18em] text-you uppercase">Data & emails</div>
      <h1 className="mt-2 font-display text-5xl leading-none">
        {STARTUPS.length} startups I'd want to work at, <em className="text-both">{people.length} founders</em>
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Hand-picked, not scraped: AI infrastructure, open-source devtools, health and bio, fintech, space. Every founder fact links to the public page it came from. Where sources disagree, the field is left
        empty and the disagreement is noted. Nothing is guessed.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Startups", STARTUPS.length],
          ["Founders", people.length],
          ["Domains with MX", `${mxOk}/${STARTUPS.length}`],
          ["Email: public / high", `${count("public")} / ${count("high")}`],
          ["Email: medium / low", `${count("medium")} / ${count("low")}`],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-2xl border border-line bg-card px-4 py-3">
            <div className="text-[11px] text-muted">{k}</div>
            <div className="font-display text-3xl leading-tight">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {Object.entries(sectors)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => (
            <Chip key={k}>
              {k} <span className="font-mono opacity-60">{v}</span>
            </Chip>
          ))}
      </div>

      <h2 className="mt-12 font-display text-3xl">How founder emails are found</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-5">
        {[
          ["MX lookup", `Does the domain take mail, and who hosts it? ${mxOk}/${STARTUPS.length} do. ${Object.entries(providers).map(([k, v]) => `${k} ${v}`).join(" · ")}.`],
          ["Own website", `Contact, careers and privacy pages, robots.txt honoured. Indian sites must name a Grievance Officer (SPDI Rules 2011, r.5(9)), which often shows the name@ pattern. Evidence on ${withSite} domains.`],
          ["Public commits", `Commit author name + email in the startup's public GitHub org give the pattern exactly. Evidence on ${withGithub} domains.`],
          ["Infer + rank", "Votes for {first}, {first}.{last}, {f}{last}… With no evidence, use the most common founder pattern: {first}@."],
          ["Verify", "Gravatar (SHA-256) as a free existence signal. In production: one verifier call per founder. SMTP probes need port 25, which Vercel and most ISPs block."],
        ].map(([h, p], i) => (
          <li key={h} className="rounded-2xl border border-line bg-card p-4">
            <div className="font-mono text-[11px] text-you">0{i + 1}</div>
            <div className="mt-1 text-sm font-semibold">{h}</div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{p}</p>
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <EmailLab />
        <Section title="Cost per 1,000 founders" kicker="Priced 7 Dec 2026">
          <table className="w-full text-left text-[12.5px]">
            <tbody>
              {COSTS.map(([a, b, c, d], i) => (
                <tr key={a} className={`border-t border-line align-top ${i === 1 ? "bg-both/5" : ""}`}>
                  <td className="py-2 pr-2 font-medium">{a}</td>
                  <td className="py-2 pr-2 text-muted">{b}</td>
                  <td className="py-2 pr-2 font-mono whitespace-nowrap">{c}</td>
                  <td className="hidden py-2 text-[11px] text-faint sm:table-cell">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted">Patterns are cached per domain, so every founder after the first at a startup costs only the verification call.</p>
        </Section>
      </div>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl">The database</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name, sector, tag, city…" className="w-72 rounded-full border border-line bg-card px-4 py-2 text-sm outline-none focus:border-ink/40" />
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-card">
        {rows.map((s) => {
          const d = EMAILS[s.id];
          const isOpen = open === s.id;
          return (
            <div key={s.id} className="border-b border-line last:border-0">
              <button onClick={() => setOpen(isOpen ? null : s.id)} className="grid w-full grid-cols-[1.3fr_1fr_1fr_auto] items-center gap-3 px-4 py-3 text-left text-sm hover:bg-paper/60">
                <span>
                  <b className="font-semibold">{s.name}</b> <span className="font-mono text-[11px] text-faint">{s.domain}</span>
                  <span className="block truncate text-xs text-muted">{s.oneLiner}</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {s.sectors.slice(0, 2).map((x) => (
                    <Chip key={x}>{x}</Chip>
                  ))}
                </span>
                <span className="text-xs text-muted">
                  {s.city} · {s.stage}
                  <span className="block">{s.founders.map((f) => f.name.split(" ")[0]).join(", ")}</span>
                </span>
                <span className="flex items-center gap-2">
                  {d && <span className="hidden font-mono text-[11px] text-muted md:inline">{d.pattern}@</span>}
                  {d && <ConfidenceBadge c={d.confidence} />}
                </span>
              </button>
              {isOpen && (
                <div className="grid gap-4 bg-paper/50 px-4 py-4 text-sm md:grid-cols-2">
                  <div>
                    <p className="text-[13px] text-muted italic">“{s.whyMe}”</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {s.tags.map((t) => (
                        <Chip key={t}>{tagLabel(t)}</Chip>
                      ))}
                    </div>
                    {s.notes && <p className="mt-2 text-xs text-warn">Note: {s.notes}</p>}
                    <div className="mt-2 flex flex-wrap gap-x-3">
                      {s.sources.map((u) => (
                        <a key={u} href={u} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-them hover:underline">
                          {host(u)} ↗
                        </a>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    {s.founders.map((f) => {
                      const e = founderEmail({ ...f, startup: s });
                      return (
                        <div key={f.id} className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{f.name}</span>
                          <span className="text-xs text-muted">{f.role}</span>
                          {e && <span className="font-mono text-[11px]">{mask(e.email)}</span>}
                          {e && <ConfidenceBadge c={e.confidence} />}
                        </div>
                      );
                    })}
                    {d && (
                      <ul className="mt-2 space-y-1 text-[11.5px] text-muted">
                        {d.evidence.slice(0, 5).map((ev, i) => (
                          <li key={i}>
                            <span className="font-mono text-faint">{ev.kind}</span> · {ev.detail}
                            {ev.url && (
                              <a href={ev.url} target="_blank" rel="noreferrer" className="ml-1 text-them hover:underline">
                                ↗
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-faint">Addresses are masked on purpose. This tool helps one person write a few careful emails; it isn't a contact list.</p>
    </div>
  );
}

function EmailLab() {
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Lab | null>(null);
  const run = async () => {
    setBusy(true);
    setRes(null);
    try {
      const r = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/email-lab`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, domain }) }).catch(() => null);
      const ct = r?.headers.get("content-type") ?? "";
      setRes(r && (r.ok || r.status === 400) && ct.includes("json") ? await r.json() : await browserLab(name, domain));
    } catch {
      setRes({ error: "Network error" } as Lab);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Email Lab" kicker="Try the method on any domain, live">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
        className="flex flex-wrap gap-2"
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Founder name" className="min-w-0 flex-1 rounded-full border border-line bg-paper/50 px-3 py-2 text-sm outline-none" />
        <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="domain.com" className="w-36 rounded-full border border-line bg-paper/50 px-3 py-2 font-mono text-sm outline-none" />
        <Btn disabled={busy || !name || !domain}>{busy ? "Checking…" : "Run"}</Btn>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted">
        Try:
        {[
          ["Pranay Prateek", "signoz.io"],
          ["Tanmai Gopal", "hasura.io"],
          ["Harshil Mathur", "razorpay.com"],
        ].map(([n, d]) => (
          <button key={d} type="button" onClick={() => (setName(n), setDomain(d))} className="underline decoration-line hover:text-ink">
            {n} @ {d}
          </button>
        ))}
      </div>
      {res?.error && <p className="mt-3 text-sm text-bad">{res.error}</p>}
      {res && !res.error && (
        <div className="rise mt-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={res.mx.ok ? "ok" : "bad"}>{res.mx.ok ? `MX ✓ ${res.mx.provider}` : "No MX: domain can't receive mail"}</Chip>
            {res.pattern ? <Chip tone="them">Pattern seen: {res.pattern}@</Chip> : <Chip>No public pattern; using prior</Chip>}
            <ConfidenceBadge c={res.confidence} />
          </div>
          {res.pages.length > 0 && (
            <ul className="space-y-1 text-xs text-muted">
              {res.pages.map((p) => (
                <li key={p.url}>
                  <span className="font-mono">{new URL(p.url).pathname}</span> → {p.emails.join(", ")}
                </li>
              ))}
            </ul>
          )}
          <ol className="space-y-1">
            {res.candidates.map((c, i) => (
              <li key={c.email} className="flex items-center gap-3 rounded-lg bg-paper px-3 py-1.5">
                <span className="font-mono text-[11px] text-faint">{i + 1}</span>
                <span className="font-mono text-[13px]">{mask(c.email)}</span>
                <span className="ml-auto font-mono text-[11px] text-muted">{c.pattern}</span>
              </li>
            ))}
          </ol>
          {res.browserOnly && <p className="text-[11px] text-warn">Static demo: MX checked live from your browser; pattern taken from the database when the domain is in it. The own-site crawl runs in the server build (npm run dev).</p>}
          <p className="text-[11px] text-faint">Candidates are masked. Real use: verify #1 with a verifier API before sending, never blast all five.</p>
        </div>
      )}
    </Section>
  );
}
