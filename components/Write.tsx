"use client";
import { useEffect, useMemo, useState } from "react";
import { compose, composeFollowUp, type Tone } from "@/lib/compose";
import { founderEmail } from "@/lib/data";
import { mask } from "@/lib/email";
import { checkClaims, facts, type Claim } from "@/lib/truth-check";
import type { Match } from "@/lib/types";
import type { Ctx } from "./App";
import { Avatar, Btn, Chip, ConfidenceBadge, Ring, host } from "./ui";

export const FOLLOW_UP_DAYS = 4;

export default function WriteView({ ctx, matches }: { ctx: Ctx; matches: Match[] }) {
  const pipeline = matches.filter((m) => ctx.outreach[m.person.id]);
  const m = matches.find((x) => x.person.id === ctx.selected) ?? pipeline[0] ?? matches[0];
  const queue = [...pipeline, ...matches.filter((x) => !ctx.outreach[x.person.id]).slice(0, 8)];
  if (!m) return null;
  return (
    <div className="grid min-h-screen lg:grid-cols-[260px_1fr]">
      <aside className="scroll-thin hidden max-h-screen overflow-auto border-r border-line p-4 lg:sticky lg:top-0 lg:block">
        <div className="px-2 font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase">Queue</div>
        <ul className="mt-2 space-y-1">
          {queue.map((x) => (
            <li key={x.person.id}>
              <button onClick={() => ctx.select(x.person.id)} className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left ${x.person.id === m.person.id ? "bg-card shadow-[0_0_0_1px_var(--color-line)]" : "hover:bg-card/60"}`}>
                <Ring value={x.score} size={30} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{x.person.name}</span>
                  <span className="block truncate text-[11px] text-muted">
                    {x.person.startup.name}
                    {ctx.outreach[x.person.id] && ` · ${ctx.outreach[x.person.id].status}`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <Composer key={m.person.id} m={m} ctx={ctx} />
    </div>
  );
}

function Composer({ m, ctx }: { m: Match; ctx: Ctx }) {
  const me = ctx.profile!;
  const saved = ctx.outreach[m.person.id];
  const [tone, setTone] = useState<Tone>("crisp");
  const [hookIdx, setHookIdx] = useState(0);
  const draft = useMemo(() => compose(me, m, tone, hookIdx), [me, m, tone, hookIdx]);
  const [subject, setSubject] = useState(saved?.subject ?? draft.subject);
  const [body, setBody] = useState(saved?.body ?? draft.body);
  const [showSources, setShowSources] = useState(true);
  const [testTo, setTestTo] = useState(me.email);
  const [copied, setCopied] = useState(false);
  const em = founderEmail(m.person);
  const f = useMemo(() => facts(me, m.person), [me, m.person]);
  const claims = useMemo(() => checkClaims(body, f), [body, f]);
  const bad = claims.filter((c) => c.src === "unverified");
  const words = body.split(/\s+/).filter(Boolean).length;

  const regenerate = (t: Tone, h: number) => {
    const d = compose(me, m, t, h);
    setTone(t);
    setHookIdx(h);
    setSubject(d.subject);
    setBody(d.body);
  };
  useEffect(() => {
    if (!saved?.body) {
      setSubject(draft.subject);
      setBody(draft.body);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const followUpDue = saved?.status === "sent" && Date.now() - (saved.history.at(-1)?.at ?? 0) > FOLLOW_UP_DAYS * 864e5;
  const testBody = `[Overlap test send. In real mode this goes to ${em ? mask(em.email) : "the founder"}.]\n\n${body}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(testTo)}&su=${encodeURIComponent(`[Test] ${subject}`)}&body=${encodeURIComponent(testBody)}`;
  const mailto = `mailto:${encodeURIComponent(testTo)}?subject=${encodeURIComponent(`[Test] ${subject}`)}&body=${encodeURIComponent(testBody)}`;
  const markSent = () => ctx.setStatus(m.person.id, "sent", { subject, body });

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8 md:px-10">
      <div className="font-mono text-[11px] tracking-[0.18em] text-you uppercase">Step 03 · Write</div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <Avatar name={m.person.name} size={44} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl leading-none">{m.person.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {m.person.role} · {m.person.startup.name}
          </p>
        </div>
        <Btn kind="ghost" onClick={() => ctx.go("people", m.person.id)}>
          ← Profile
        </Btn>
      </div>

      {followUpDue && (
        <div className="mt-5 flex items-center justify-between rounded-2xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm">
          <span>No reply after {FOLLOW_UP_DAYS}+ days. A short, polite bump usually beats a new email.</span>
          <Btn kind="outline" onClick={() => {
            const fu = composeFollowUp(me, m);
            setSubject(`Re: ${subject}`);
            setBody(fu.body);
          }}>Draft follow-up</Btn>
        </div>
      )}

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <div className="rounded-3xl border border-line bg-card">
          <div className="space-y-2 border-b border-line px-5 py-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-14 text-muted">To</span>
              <input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="your@email.com" className="min-w-0 flex-1 bg-transparent font-mono text-[13px] outline-none" />
              <Chip tone="ok">test → you</Chip>
            </div>
            {em && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="w-14">Real</span>
                <span className="font-mono line-through decoration-bad/60">{mask(em.email)}</span>
                <ConfidenceBadge c={em.confidence} />
                <span>{em.how}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="w-14 text-muted">Subject</span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className="min-w-0 flex-1 bg-transparent font-medium outline-none" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-2.5">
            {(["crisp", "warm", "bold"] as Tone[]).map((t) => (
              <Chip key={t} active={tone === t} onClick={() => regenerate(t, hookIdx)}>
                {t[0].toUpperCase() + t.slice(1)}
              </Chip>
            ))}
            <span className="mx-1 h-4 w-px bg-line" />
            {draft.hooks.length > 1 ? (
              <button onClick={() => regenerate(tone, hookIdx + 1)} className="text-xs text-muted hover:text-ink">
                ↻ Lead with another overlap <span className="text-faint">({(hookIdx % draft.hooks.length) + 1}/{draft.hooks.length})</span>
              </button>
            ) : (
              <span className="text-xs text-faint">One overlap found</span>
            )}
            {draft.hook && <Chip tone={draft.hook.personal ? "both" : "them"}>Hook: {draft.hook.label}</Chip>}
            <span className={`ml-auto font-mono text-xs ${words > 140 ? "text-bad" : words > 120 ? "text-warn" : "text-muted"}`}>{words} words</span>
          </div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={16} className="block w-full resize-y bg-transparent px-5 py-4 text-[14.5px] leading-relaxed outline-none" />
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-4">
            <Btn href={testTo ? gmail : undefined} onClick={markSent} disabled={!testTo} title="Opens Gmail with this draft addressed to you. Click Send there.">
              Send test via Gmail ↗
            </Btn>
            <Btn kind="outline" href={testTo ? mailto : undefined} onClick={markSent}>
              Mail app
            </Btn>
            <Btn kind="outline" onClick={() => (navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`), setCopied(true), setTimeout(() => setCopied(false), 1500))}>
              {copied ? "Copied ✓" : "Copy"}
            </Btn>
            <Btn kind="ghost" onClick={() => ctx.setStatus(m.person.id, "drafted", { subject, body })}>
              Save draft
            </Btn>
            {saved && <span className="ml-auto font-mono text-[11px] text-faint">status: {saved.status}</span>}
          </div>
        </div>

        <div className="space-y-4">
          <div className={`rounded-3xl border p-5 ${bad.length ? "border-bad/30 bg-bad/5" : "border-ok/30 bg-ok/5"}`}>
            <div className="flex items-center justify-between">
              <div className="font-mono text-[10.5px] tracking-[0.14em] uppercase">{bad.length ? <span className="text-bad">Truth check · {bad.length} unsourced</span> : <span className="text-ok">Truth check · passed</span>}</div>
              <button onClick={() => setShowSources(!showSources)} className="text-xs text-muted hover:text-ink">
                {showSources ? "Hide" : "Show"} sources
              </button>
            </div>
            <p className="mt-2 text-sm">
              {bad.length
                ? `${bad.map((c) => `"${c.text}"`).join(", ")} ${bad.length > 1 ? "don't" : "doesn't"} appear in your CV or ${m.person.name.split(" ")[0]}'s public profile. Fix or remove ${bad.length > 1 ? "them" : "it"} before sending.`
                : `All ${claims.length} names and numbers trace back to your CV or ${m.person.name.split(" ")[0]}'s public sources.`}
            </p>
            {showSources && (
              <>
                <Highlighted text={body} claims={claims} />
                <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted">
                  <span><span className="mark-you px-1">you</span> your CV/answers</span>
                  <span><span className="mark-them px-1">them</span> their public profile</span>
                  <span><span className="mark-bad px-1">?</span> no source</span>
                </div>
              </>
            )}
          </div>
          <div className="rounded-3xl border border-line bg-card p-5">
            <div className="font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase">Claim ledger</div>
            <ul className="scroll-thin mt-2 max-h-72 space-y-1.5 overflow-auto pr-1 text-[13px]">
              {dedupe(claims).map((c) => (
                <li key={c.text + c.start} className="flex items-start gap-2">
                  <span className={c.src === "you" ? "text-you" : c.src === "them" ? "text-them" : "text-bad"}>{c.src === "unverified" ? "✕" : "✓"}</span>
                  <span className="min-w-0 flex-1">
                    <b className="font-medium">{c.text}</b> <span className="text-muted">· {c.where ?? "not found in any source"}</span>
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noreferrer" className="ml-1 font-mono text-[10.5px] text-them hover:underline">
                        {host(c.url)} ↗
                      </a>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

const dedupe = (c: Claim[]) => c.filter((x, i) => c.findIndex((y) => y.text.toLowerCase() === x.text.toLowerCase()) === i);

function Highlighted({ text, claims }: { text: string; claims: Claim[] }) {
  const parts: React.ReactNode[] = [];
  let i = 0;
  for (const c of [...claims].sort((a, b) => a.start - b.start)) {
    if (c.start < i) continue;
    parts.push(text.slice(i, c.start));
    parts.push(
      <mark key={c.start} title={c.where ?? "No source found"} className={`rounded-sm px-0.5 text-inherit ${c.src === "you" ? "mark-you" : c.src === "them" ? "mark-them" : "mark-bad"}`}>
        {text.slice(c.start, c.end)}
      </mark>,
    );
    i = c.end;
  }
  parts.push(text.slice(i));
  return <div className="mt-4 rounded-2xl bg-card p-4 text-[13.5px] leading-relaxed whitespace-pre-wrap shadow-[0_0_0_1px_var(--color-line)]">{parts}</div>;
}
