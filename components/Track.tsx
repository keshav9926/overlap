"use client";
import { useState } from "react";
import type { Match, Outreach, Status } from "@/lib/types";
import type { Ctx } from "./App";
import { Avatar, Btn } from "./ui";
import { FOLLOW_UP_DAYS } from "./Write";

const COLS: { id: Status; label: string; hint: string }[] = [
  { id: "shortlisted", label: "Shortlisted", hint: "Worth a note" },
  { id: "drafted", label: "Drafted", hint: "Ready to send" },
  { id: "sent", label: "Sent", hint: "Waiting" },
  { id: "replied", label: "Replied", hint: "Respond within a day" },
  { id: "call", label: "Call booked", hint: "Prep the story" },
  { id: "closed", label: "Closed", hint: "Offer, no, or parked" },
];

const ago = (t: number) => {
  const d = Math.floor((Date.now() - t) / 864e5);
  if (d > 0) return `${d}d ago`;
  const h = Math.floor((Date.now() - t) / 36e5);
  return h > 0 ? `${h}h ago` : "just now";
};

export default function TrackView({ ctx, matches }: { ctx: Ctx; matches: Match[] }) {
  const byId = new Map(matches.map((m) => [m.person.id, m]));
  const rows = Object.entries(ctx.outreach).filter(([id]) => byId.has(id));
  const lastAt = (o: Outreach) => o.history.at(-1)?.at ?? 0;
  const due = (o: Outreach) => o.status === "sent" && Date.now() - lastAt(o) > FOLLOW_UP_DAYS * 864e5;
  const sent = rows.filter(([, o]) => ["sent", "replied", "call", "closed"].includes(o.status)).length;
  const replied = rows.filter(([, o]) => ["replied", "call"].includes(o.status) || (o.status === "closed" && o.history.some((h) => h.status === "replied"))).length;

  const exportCsv = () => {
    const esc = (s: string) => `"${(s ?? "").replace(/"/g, '""')}"`;
    const lines = [["name", "role", "startup", "status", "last_update", "subject", "notes"].join(",")];
    for (const [id, o] of rows) {
      const m = byId.get(id)!;
      lines.push([m.person.name, m.person.role, m.person.startup.name, o.status, new Date(lastAt(o)).toISOString(), o.subject ?? "", o.notes ?? ""].map(esc).join(","));
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = "overlap-outreach.csv";
    a.click();
  };

  return (
    <div className="px-6 py-8 md:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] tracking-[0.18em] text-you uppercase">Step 04 · Track</div>
          <h1 className="mt-2 font-display text-5xl leading-none">Who, when, what next</h1>
        </div>
        <div className="flex gap-2">
          <Btn kind="outline" onClick={exportCsv} disabled={!rows.length}>
            Export CSV
          </Btn>
          <Btn onClick={() => ctx.go("people")}>Find more people</Btn>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["In pipeline", rows.length],
          ["Sent", sent],
          ["Reply rate", sent ? `${Math.round((replied / sent) * 100)}%` : "—"],
          ["Follow-ups due", rows.filter(([, o]) => due(o)).length],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-2xl border border-line bg-card px-4 py-3">
            <div className="text-[11px] text-muted">{k}</div>
            <div className="font-display text-4xl leading-tight">{v}</div>
          </div>
        ))}
      </div>

      {!rows.length ? (
        <div className="mt-10 rounded-3xl border border-dashed border-line p-12 text-center text-muted">
          Nothing here yet. Shortlist someone in <button className="underline" onClick={() => ctx.go("people")}>People</button> or send a test email from <button className="underline" onClick={() => ctx.go("write")}>Write</button>.
        </div>
      ) : (
        <div className="scroll-thin mt-6 grid auto-cols-[minmax(230px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-4">
          {COLS.map((c) => {
            const items = rows.filter(([, o]) => o.status === c.id).sort((a, b) => lastAt(b[1]) - lastAt(a[1]));
            return (
              <div key={c.id} className="flex min-h-64 flex-col rounded-2xl bg-ink/[0.03] p-2.5">
                <div className="flex items-baseline justify-between px-1.5 pb-2">
                  <span className="text-[13px] font-semibold">{c.label}</span>
                  <span className="font-mono text-[11px] text-faint">{items.length}</span>
                </div>
                <div className="px-1.5 pb-2 text-[11px] text-muted">{c.hint}</div>
                <div className="flex flex-col gap-2">
                  {items.map(([id, o]) => (
                    <Card key={id} m={byId.get(id)!} o={o} due={due(o)} ctx={ctx} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Card({ m, o, due, ctx }: { m: Match; o: Outreach; due: boolean; ctx: Ctx }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`rise rounded-xl border bg-card p-3 text-sm ${due ? "border-warn/50" : "border-line"}`}>
      <div className="flex items-center gap-2">
        <Avatar name={m.person.name} size={26} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{m.person.name}</div>
          <div className="truncate text-[11px] text-muted">{m.person.startup.name}</div>
        </div>
      </div>
      {due && <div className="mt-2 rounded-md bg-warn/10 px-2 py-1 text-[11px] text-warn">Follow-up due · sent {ago(o.history.at(-1)!.at)}</div>}
      {o.subject && <div className="mt-2 line-clamp-1 text-[12px] text-muted">“{o.subject}”</div>}
      <div className="mt-2 flex items-center gap-1.5">
        <select value={o.status} onChange={(e) => ctx.setStatus(m.person.id, e.target.value as Status)} className="flex-1 rounded-md border border-line bg-paper px-1.5 py-1 text-[12px] outline-none">
          {COLS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <button onClick={() => ctx.go("write", m.person.id)} className="rounded-md border border-line px-2 py-1 text-[12px] hover:border-ink/40">
          {due ? "Bump" : "Open"}
        </button>
        <button onClick={() => setOpen(!open)} className="rounded-md px-1.5 py-1 text-[12px] text-muted hover:text-ink" title="Notes">
          ✎
        </button>
      </div>
      {open && <textarea autoFocus value={o.notes ?? ""} onChange={(e) => ctx.patchOutreach(m.person.id, { notes: e.target.value })} placeholder="Notes: what they said, next step…" rows={3} className="mt-2 w-full rounded-md border border-line bg-paper p-2 text-[12px] outline-none" />}
      <div className="mt-2 font-mono text-[10px] text-faint">updated {ago(o.history.at(-1)?.at ?? Date.now())}</div>
    </div>
  );
}
