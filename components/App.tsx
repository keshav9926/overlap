"use client";
import { useEffect, useMemo, useState } from "react";
import { STARTUPS } from "@/lib/data";
import { rank } from "@/lib/match";
import { usePersisted } from "@/lib/store";
import type { Outreach, Profile, Status } from "@/lib/types";
import { Logo } from "./ui";
import YouView from "./You";
import PeopleView from "./People";
import WriteView from "./Write";
import TrackView from "./Track";
import DataView from "./Data";

export type View = "you" | "people" | "write" | "track" | "data";
const VIEWS: { id: View; n: string; label: string; hint: string }[] = [
  { id: "you", n: "01", label: "You", hint: "CV + a few answers" },
  { id: "people", n: "02", label: "People", hint: "Ranked founders" },
  { id: "write", n: "03", label: "Write", hint: "Review, edit, send" },
  { id: "track", n: "04", label: "Track", hint: "Who, when, what next" },
];

export type Ctx = {
  profile: Profile | null;
  setProfile: (p: Profile | null) => void;
  outreach: Record<string, Outreach>;
  setStatus: (id: string, status: Status, patch?: Partial<Outreach>) => void;
  patchOutreach: (id: string, patch: Partial<Outreach>) => void;
  go: (v: View, personId?: string | null) => void;
  selected: string | null;
  select: (id: string | null) => void;
};

export default function App() {
  const [profile, setProfile, ready] = usePersisted<Profile | null>("overlap.profile", null);
  const [outreach, setOutreach] = usePersisted<Record<string, Outreach>>("overlap.outreach", {});
  const [view, setView] = useState<View>("you");
  const [selected, select] = useState<string | null>(null);

  useEffect(() => {
    const h = location.hash.slice(1) as View;
    if (["you", "people", "write", "track", "data"].includes(h)) setView(h);
  }, []);
  const go = (v: View, personId?: string | null) => {
    if (personId !== undefined) select(personId);
    setView(v);
    history.replaceState(null, "", `#${v}`);
    window.scrollTo({ top: 0 });
  };

  const setStatus = (id: string, status: Status, patch: Partial<Outreach> = {}) =>
    setOutreach((o) => {
      const prev = o[id] ?? { status: "shortlisted", history: [] };
      return { ...o, [id]: { ...prev, ...patch, status, history: [...prev.history, { status, at: Date.now() }] } };
    });
  const patchOutreach = (id: string, patch: Partial<Outreach>) =>
    setOutreach((o) => ({ ...o, [id]: { ...(o[id] ?? { status: "shortlisted", history: [{ status: "shortlisted", at: Date.now() }] }), ...patch } }));

  const matches = useMemo(() => (profile ? rank(profile, STARTUPS) : []), [profile]);
  const ctx: Ctx = { profile, setProfile, outreach, setStatus, patchOutreach, go, selected, select };
  const counts = Object.values(outreach);
  const sent = counts.filter((o) => ["sent", "replied", "call", "closed"].includes(o.status)).length;

  const done: Record<View, boolean> = { you: !!profile, people: counts.length > 0, write: sent > 0, track: counts.some((o) => ["replied", "call"].includes(o.status)), data: false };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line px-5 py-6 md:flex">
        <button onClick={() => go("you")} className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-[26px] leading-none">Overlap</span>
        </button>
        <p className="mt-2 text-xs leading-relaxed text-muted">Cold emails that start from common ground.</p>

        <nav className="mt-8 flex flex-col gap-1">
          {VIEWS.map((v) => {
            const active = view === v.id;
            const locked = v.id !== "you" && !profile;
            return (
              <button key={v.id} disabled={locked} onClick={() => go(v.id)} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition disabled:opacity-35 ${active ? "bg-card shadow-[0_1px_0_var(--color-line),0_0_0_1px_var(--color-line)]" : "hover:bg-card/60"}`}>
                <span className={`font-mono text-[11px] ${active ? "text-you" : "text-faint"}`}>{done[v.id] && !active ? "✓" : v.n}</span>
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{v.label}</span>
                  <span className="text-[11px] text-muted">{v.hint}</span>
                </span>
              </button>
            );
          })}
          <div className="my-3 border-t border-line" />
          <button onClick={() => go("data")} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${view === "data" ? "bg-card shadow-[0_0_0_1px_var(--color-line)]" : "hover:bg-card/60"}`}>
            <span className="font-mono text-[11px] text-faint">DB</span>
            <span className="flex flex-col">
              <span className="text-sm font-medium">Data & emails</span>
              <span className="text-[11px] text-muted">{STARTUPS.length} startups · method · lab</span>
            </span>
          </button>
        </nav>

        <div className="mt-auto space-y-3">
          {sent > 0 && (
            <div className="rounded-xl border border-line bg-card p-3 text-xs">
              <div className="font-mono text-[10px] tracking-widest text-faint uppercase">Pipeline</div>
              <div className="mt-1">
                <b className="font-mono">{sent}</b> sent · <b className="font-mono">{counts.filter((o) => ["replied", "call"].includes(o.status)).length}</b> replied
              </div>
            </div>
          )}
          <div className="rounded-xl bg-ink px-3 py-2.5 text-[11px] leading-relaxed text-paper/80">
            <span className="mr-1.5 inline-block size-1.5 rounded-full bg-[#7ee2a8] align-middle" />
            <b className="text-paper">Test mode.</b> Sends go to your own inbox. No founder is ever emailed.
          </div>
          <p className="text-[10.5px] text-faint">Your CV is parsed in this browser and never uploaded.</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3 md:hidden">
          <Logo size={22} />
          <span className="font-display text-xl">Overlap</span>
          <div className="ml-auto flex gap-1 text-xs">
            {[...VIEWS, { id: "data" as View, label: "Data" }].map((v) => (
              <button key={v.id} disabled={v.id !== "you" && v.id !== "data" && !profile} onClick={() => go(v.id)} className={`rounded-full px-2 py-1 ${view === v.id ? "bg-ink text-paper" : "text-muted"}`}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
        {!ready ? null : view === "you" || !profile ? (
          view === "data" ? <DataView /> : <YouView ctx={ctx} />
        ) : view === "people" ? (
          <PeopleView ctx={ctx} matches={matches} />
        ) : view === "write" ? (
          <WriteView ctx={ctx} matches={matches} />
        ) : view === "track" ? (
          <TrackView ctx={ctx} matches={matches} />
        ) : (
          <DataView />
        )}
      </main>
    </div>
  );
}
