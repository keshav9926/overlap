"use client";
import { useEffect, useMemo, useState } from "react";
import { founderEmail } from "@/lib/data";
import { mask } from "@/lib/email";
import { tagLabel } from "@/lib/compose";
import type { Match, Reason } from "@/lib/types";
import type { Ctx } from "./App";
import { Avatar, Btn, Chip, ConfidenceBadge, Ring, Section, Venn, host } from "./ui";

const HOOKS: { id: string; label: string; test: (r: Reason[]) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "alumni", label: "Alumni", test: (r) => r.some((x) => x.type === "school" || x.type === "schoolFamily") },
  { id: "work", label: "Shared work", test: (r) => r.some((x) => x.type === "project") },
  { id: "personal", label: "Personal", test: (r) => r.some((x) => x.type === "hometown" || x.type === "extra" || x.type === "company") },
  { id: "tech", label: "Technical founders", test: (r) => r.some((x) => x.type === "role" && x.label === "Technical founder") },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const reasonTone = (r: Reason) => (r.personal ? "both" : r.type === "project" ? "them" : "neutral") as "both" | "them" | "neutral";

export default function PeopleView({ ctx, matches }: { ctx: Ctx; matches: Match[] }) {
  const [hook, setHook] = useState("all");
  const [sector, setSector] = useState("All");
  const [q, setQ] = useState("");
  const sectors = useMemo(() => ["All", ...new Set(matches.flatMap((m) => m.person.startup.sectors))], [matches]);
  const list = useMemo(() => {
    const hk = HOOKS.find((h) => h.id === hook)!;
    const ql = q.toLowerCase();
    return matches.filter((m) => hk.test(m.reasons) && (sector === "All" || m.person.startup.sectors.includes(sector)) && (!ql || `${m.person.name} ${m.person.startup.name} ${m.person.role} ${m.person.startup.tags.join(" ")}`.toLowerCase().includes(ql)));
  }, [matches, hook, sector, q]);
  const current = list.find((m) => m.person.id === ctx.selected) ?? list[0];

  // j/k to move through the list, e to write.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      const i = list.findIndex((m) => m.person.id === current?.person.id);
      if (e.key === "j" && list[i + 1]) ctx.select(list[i + 1].person.id);
      if (e.key === "k" && list[i - 1]) ctx.select(list[i - 1].person.id);
      if (e.key === "e" && current) ctx.go("write", current.person.id);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [list, current, ctx]);

  return (
    <div className="px-6 py-8 md:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] tracking-[0.18em] text-you uppercase">Step 02 · People</div>
          <h1 className="mt-2 font-display text-5xl leading-none">
            {matches.length} founders, <em className="text-both">ranked for you</em>
          </h1>
          <p className="mt-2 text-sm text-muted">Scores add up only reasons you can read and check. Press <kbd className="rounded border border-line bg-card px-1 font-mono text-[11px]">j</kbd>/<kbd className="rounded border border-line bg-card px-1 font-mono text-[11px]">k</kbd> to move, <kbd className="rounded border border-line bg-card px-1 font-mono text-[11px]">e</kbd> to write.</p>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, startup, tag…" className="w-64 rounded-full border border-line bg-card px-4 py-2 text-sm outline-none focus:border-ink/40" />
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        {HOOKS.map((h) => (
          <Chip key={h.id} active={hook === h.id} onClick={() => setHook(h.id)}>
            {h.label} <span className="font-mono opacity-60">{matches.filter((m) => h.test(m.reasons)).length}</span>
          </Chip>
        ))}
        <span className="mx-2 h-4 w-px bg-line" />
        <select value={sector} onChange={(e) => setSector(e.target.value)} className="rounded-full border border-line bg-card px-3 py-1 text-xs outline-none">
          {sectors.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(340px,0.9fr)_1.3fr]">
        <ol className="scroll-thin flex max-h-[calc(100vh-220px)] flex-col gap-1.5 overflow-auto pr-1 lg:sticky lg:top-4">
          {list.map((m, i) => {
            const active = m.person.id === current?.person.id;
            const st = ctx.outreach[m.person.id]?.status;
            return (
              <li key={m.person.id} className="rise" style={{ animationDelay: `${Math.min(i, 14) * 30}ms` }}>
                <button onClick={() => ctx.select(m.person.id)} className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-ink/30 bg-card shadow-sm" : "border-transparent hover:border-line hover:bg-card/70"}`}>
                  <span className="mt-2.5 w-5 text-right font-mono text-[11px] text-faint">{matches.indexOf(m) + 1}</span>
                  <Ring value={m.score} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">{m.person.name}</span>
                      {st && <span className="rounded-full bg-ink px-1.5 font-mono text-[9.5px] tracking-wider text-paper uppercase">{st}</span>}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {m.person.role} · <b className="font-medium text-ink/80">{m.person.startup.name}</b> · {m.person.startup.city}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {m.reasons.slice(0, 2).map((r) => (
                        <Chip key={r.label} tone={reasonTone(r)}>
                          {r.label}
                        </Chip>
                      ))}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {!list.length && <li className="p-6 text-sm text-muted">No founders match these filters.</li>}
        </ol>

        {current && <ProfileCard key={current.person.id} m={current} ctx={ctx} />}
      </div>
    </div>
  );
}

function ProfileCard({ m, ctx }: { m: Match; ctx: Ctx }) {
  const p = m.person;
  const s = p.startup;
  const me = ctx.profile!;
  const em = founderEmail(p);
  const shortlisted = !!ctx.outreach[p.id];

  const shared = m.reasons.filter((r) => r.personal || r.type === "project").map((r) => (r.type === "project" ? cap(r.label.replace("You've built with ", "")) : r.label.replace(/^Both (from |at )?/, "").replace(", both of you", "")));
  const venn = {
    you: [me.school, ...me.projects.slice(0, 2), ...me.extras.slice(0, 2)].filter((x) => x && !shared.some((y) => y.includes(x))),
    both: [...new Set(shared)],
    them: [...p.education.map((e) => e.school), ...p.pastCompanies.slice(0, 2), ...p.highlights.slice(0, 1)].filter((x) => x && !shared.some((y) => y.includes(x))),
  };
  const max = Math.max(...m.reasons.map((r) => r.weight), 1);

  return (
    <div className="space-y-4">
      <div className="rise rounded-3xl border border-line bg-card p-6">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={p.name} size={56} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[34px] leading-none">{p.name}</h2>
            <p className="mt-1.5 text-sm text-muted">
              {p.role} at{" "}
              <a href={s.website} target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                {s.name}
              </a>
              {" · "}
              {s.city}
              {s.founded ? ` · est. ${s.founded}` : ""} · {s.stage}
            </p>
          </div>
          <div className="flex gap-2">
            <Btn kind="outline" onClick={() => (shortlisted ? null : ctx.setStatus(p.id, "shortlisted"))}>
              {shortlisted ? "✓ In pipeline" : "+ Shortlist"}
            </Btn>
            <Btn onClick={() => ctx.go("write", p.id)}>Write email →</Btn>
          </div>
        </div>
        <div className="mt-6">
          <Venn {...venn} />
        </div>
      </div>

      <Section title="Why this person" kicker={`Match ${m.score} / 100`}>
        <ul className="space-y-2.5">
          {m.reasons.map((r) => (
            <li key={r.label + r.type} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              <div className="flex items-center gap-2 text-sm">
                <Chip tone={reasonTone(r)}>{r.label}</Chip>
                {r.source && (
                  <a href={r.source} target="_blank" rel="noreferrer" className="font-mono text-[10.5px] text-faint hover:text-ink">
                    source ↗
                  </a>
                )}
              </div>
              <span className="font-mono text-xs text-muted">+{r.weight}</span>
              <div className="col-span-2 h-1 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full" style={{ width: `${(r.weight / max) * 100}%`, background: r.personal ? "var(--color-both)" : "var(--color-them)" }} />
              </div>
              {r.yours && r.type !== "sector" && <div className="col-span-2 line-clamp-2 text-xs text-muted">You: {r.yours}</div>}
            </li>
          ))}
          {!m.reasons.length && <li className="text-sm text-muted">Nothing in common found. Probably not the right person to email cold.</li>}
        </ul>
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Background" kicker="Public sources">
          <dl className="space-y-3 text-sm">
            {p.education.length > 0 && (
              <div>
                <dt className="text-[11px] text-muted">Education</dt>
                {p.education.map((e) => (
                  <dd key={e.school}>
                    {e.school}
                    {e.degree && <span className="text-muted"> · {e.degree}</span>}
                  </dd>
                ))}
              </div>
            )}
            {p.pastCompanies.length > 0 && (
              <div>
                <dt className="text-[11px] text-muted">Before {s.name}</dt>
                <dd>{p.pastCompanies.join(" · ")}</dd>
              </div>
            )}
            {p.highlights.length > 0 && (
              <div>
                <dt className="text-[11px] text-muted">Highlights</dt>
                {p.highlights.map((h) => (
                  <dd key={h}>· {h}</dd>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
              {[...new Set([...p.sources, ...(p.linkedin ? [p.linkedin] : [])])].map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-them hover:underline">
                  {host(u)} ↗
                </a>
              ))}
            </div>
          </dl>
        </Section>
        <Section title={s.name} kicker="The startup">
          <p className="text-sm leading-relaxed">{s.oneLiner}</p>
          <div className="mt-3 flex flex-wrap gap-1">
            {s.tags.map((t) => (
              <Chip key={t}>{tagLabel(t)}</Chip>
            ))}
          </div>
          {s.whyMe && (
            <blockquote className="mt-4 border-l-2 border-you pl-3 text-[13px] text-muted italic">
              <span className="not-italic font-mono text-[10px] tracking-widest text-you uppercase">Curator's note · </span>
              {s.whyMe}
            </blockquote>
          )}
          {em && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-paper px-3 py-2">
              <span className="font-mono text-xs">{mask(em.email)}</span>
              <ConfidenceBadge c={em.confidence} />
              <span className="text-[11px] text-muted">{em.how}</span>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
