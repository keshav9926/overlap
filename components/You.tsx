"use client";
import { useRef, useState } from "react";
import demo from "@/data/demo-cv.json";
import { STARTUPS } from "@/lib/data";
import { parseCV, ROLE_OPTIONS, SECTOR_OPTIONS, STAGE_OPTIONS, EXTRAS } from "@/lib/parse-cv";
import { readPdf } from "@/lib/pdf";
import type { Profile } from "@/lib/types";
import type { Ctx } from "./App";
import { Btn, Chip, Logo, Section } from "./ui";

type ListKey = "companies" | "projects" | "skills" | "extras";

export default function YouView({ ctx }: { ctx: Ctx }) {
  const { profile, setProfile } = ctx;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = async (file: File) => {
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return setErr("Please upload a PDF.");
    setBusy(true);
    setErr("");
    try {
      const { text, links } = await readPdf(file);
      if (text.trim().length < 200) throw new Error("This PDF has almost no selectable text (is it a scan?). Try exporting your CV as a text PDF.");
      setProfile(parseCV(text, links));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not read this PDF.");
    } finally {
      setBusy(false);
    }
  };

  if (!profile)
    return (
      <div className="mx-auto max-w-5xl px-6 py-14 md:px-12 md:py-20">
        <div className="rise font-mono text-[11px] tracking-[0.18em] text-you uppercase">For students reaching out to Indian startups</div>
        <h1 className="rise mt-4 max-w-3xl font-display text-[56px] leading-[0.98] tracking-tight md:text-[76px]" style={{ animationDelay: "60ms" }}>
          Cold emails that start from <em className="text-both">common ground.</em>
        </h1>
        <p className="rise mt-6 max-w-xl text-[17px] leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
          Drop in your CV. Overlap reads it in your browser, ranks {STARTUPS.reduce((n, s) => n + s.founders.length, 0) || "the"} founders across {STARTUPS.length || "our"} Indian startups by what you
          genuinely share, and drafts short emails where <b className="text-ink">every claim links back to a source</b>.
        </p>

        <div
          className={`rise mt-10 grid gap-4 md:grid-cols-[1.4fr_1fr]`}
          style={{ animationDelay: "180ms" }}
        >
          <button
            onClick={() => input.current?.click()}
            onDragOver={(e) => (e.preventDefault(), setDrag(true))}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files[0];
              if (f) load(f);
            }}
            className={`group flex min-h-48 flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition ${drag ? "border-both bg-both/5" : "border-line bg-card hover:border-ink/30"}`}
          >
            <Logo size={46} />
            <div className="mt-4 text-lg font-medium">{busy ? "Reading your CV…" : "Drop your CV (PDF) here"}</div>
            <div className="mt-1 text-sm text-muted">or click to choose a file · parsed locally with pdf.js</div>
            <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
          </button>
          <div className="flex flex-col justify-between rounded-3xl border border-line bg-card p-6">
            <div>
              <div className="font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase">Just looking?</div>
              <p className="mt-2 text-sm leading-relaxed text-muted">Load a real sample: the CV of the person who built this (IIT Jodhpur, AI systems). Phone number removed.</p>
            </div>
            <div className="mt-4">
              <Btn onClick={() => setProfile(parseCV(demo.text, demo.links))}>Try the demo profile →</Btn>
            </div>
          </div>
        </div>
        {err && <p className="mt-4 text-sm text-bad">{err}</p>}

        <ol className="mt-16 grid gap-6 md:grid-cols-4">
          {[
            ["Read", "Facts come straight from your CV: school, work, projects, skills, interests. Fix anything in one click."],
            ["Rank", "Every founder gets a score made only of reasons you can read: same campus, shared work, same stack."],
            ["Write", "Short drafts built from what you actually share. A Truth Check flags any claim with no source."],
            ["Track", "Sent, replied, call booked. Follow-ups surface on day 4 so nothing goes cold."],
          ].map(([h, p], i) => (
            <li key={h} className="rise" style={{ animationDelay: `${260 + i * 60}ms` }}>
              <div className="font-mono text-[11px] text-you">0{i + 1}</div>
              <div className="mt-1 font-display text-2xl">{h}</div>
              <p className="mt-1 text-sm leading-relaxed text-muted">{p}</p>
            </li>
          ))}
        </ol>
      </div>
    );

  const set = (patch: Partial<Profile>) => setProfile({ ...profile, ...patch });
  const toggle = (key: "roles" | "interests" | "extras", v: string) => set({ [key]: profile[key].includes(v) ? profile[key].filter((x) => x !== v) : [...profile[key], v] });
  const togglePref = (key: "stages", v: string) => set({ prefs: { ...profile.prefs, [key]: profile.prefs[key].includes(v) ? profile.prefs[key].filter((x) => x !== v) : [...profile.prefs[key], v] } });

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] tracking-[0.18em] text-you uppercase">Step 01 · You</div>
          <h1 className="mt-2 font-display text-5xl leading-none">What we read</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">Everything below came from your CV, nothing invented. Remove what's wrong, add what's missing. Emails can only use facts on this page.</p>
        </div>
        <div className="flex gap-2">
          <Btn kind="ghost" onClick={() => confirmReset(() => setProfile(null))}>Start over</Btn>
          <Btn onClick={() => ctx.go("people")}>See my people →</Btn>
        </div>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-5">
          <Section title="Basics" kicker="From your CV">
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["name", "Name"],
                  ["email", "Email (test sends go here)"],
                  ["school", "College"],
                  ["degree", "Degree"],
                  ["gradYear", "Graduating"],
                  ["headline", "Headline"],
                ] as const
              ).map(([k, label], i) => (
                <label key={k} className="rise block" style={{ animationDelay: `${i * 50}ms` }}>
                  <span className="text-[11px] text-muted">{label}</span>
                  <input value={profile[k]} onChange={(e) => set({ [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-paper/50 px-3 py-2 text-sm outline-none focus:border-ink/40" />
                </label>
              ))}
            </div>
          </Section>
          {(
            [
              ["companies", "Where you've worked"],
              ["projects", "What you've built"],
              ["skills", "Skills"],
            ] as [ListKey, string][]
          ).map(([k, title]) => (
            <ChipList key={k} title={title} items={profile[k]} onChange={(items) => set({ [k]: items })} />
          ))}
          <Section title={`${profile.bullets.length} lines we can quote`} kicker="Proof for your emails">
            <p className="mb-3 text-xs text-muted">Drafts quote these lines from your CV word for word, so the claims in them are already yours.</p>
            <ul className="scroll-thin max-h-56 space-y-2 overflow-auto pr-2 text-[13px] leading-relaxed">
              {profile.bullets.map((b, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-you" />
                  <span>
                    {b.project && <b className="font-medium">{b.project}: </b>}
                    {b.text}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <div className="space-y-5">
          <Section title="A few answers" kicker="What a CV can't tell us">
            <label className="block">
              <span className="text-[13px] font-medium">Where did you grow up?</span>
              <input placeholder="City, State (e.g. Jaipur, Rajasthan)" value={profile.hometown} onChange={(e) => set({ hometown: e.target.value })} className="mt-1.5 w-full rounded-lg border border-line bg-paper/50 px-3 py-2 text-sm outline-none focus:border-ink/40" />
              <span className="mt-1 block text-[11px] text-muted">Hometown is one of the warmest openers. Used only if a founder's public bio shares it.</span>
            </label>
            <Picker label="Roles you want" options={ROLE_OPTIONS} value={profile.roles} onToggle={(v) => toggle("roles", v)} />
            <Picker label="Sectors that excite you" options={SECTOR_OPTIONS} value={profile.interests} onToggle={(v) => toggle("interests", v)} />
            <Picker label="Outside work" options={[...new Set([...EXTRAS.map((e) => e.label), ...profile.extras])]} value={profile.extras} onToggle={(v) => toggle("extras", v)} />
            <Picker label="Startup stage (optional)" options={STAGE_OPTIONS} value={profile.prefs.stages} onToggle={(v) => togglePref("stages", v)} />
            <label className="mt-4 block">
              <span className="text-[13px] font-medium">Cities you'd move to (optional)</span>
              <input placeholder="Bengaluru, Mumbai, Remote" value={profile.prefs.cities.join(", ")} onChange={(e) => set({ prefs: { ...profile.prefs, cities: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) } })} className="mt-1.5 w-full rounded-lg border border-line bg-paper/50 px-3 py-2 text-sm outline-none focus:border-ink/40" />
            </label>
          </Section>
          <div className="rounded-2xl bg-ink p-5 text-paper">
            <div className="font-display text-2xl">Ready.</div>
            <p className="mt-1 text-sm text-paper/70">
              We'll rank {STARTUPS.reduce((n, s) => n + s.founders.length, 0)} founders by what you share with each one.
            </p>
            <button onClick={() => ctx.go("people")} className="mt-4 rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink">
              See my people →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function confirmReset(fn: () => void) {
  // Inline confirm keeps it dependency-free; a profile reset is easy to redo.
  if (typeof window !== "undefined" && window.confirm("Clear your profile from this browser?")) fn();
}

function ChipList({ title, items, onChange }: { title: string; items: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 24);
  return (
    <Section title={title} kicker={`${items.length} found`}>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((x, i) => (
          <span key={x} className="rise" style={{ animationDelay: `${Math.min(i, 20) * 25}ms` }}>
            <Chip tone="you" onRemove={() => onChange(items.filter((y) => y !== x))}>
              {x}
            </Chip>
          </span>
        ))}
        {items.length > 24 && (
          <button onClick={() => setAll(!all)} className="text-xs text-muted underline">
            {all ? "less" : `+${items.length - 24} more`}
          </button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim() && !items.includes(draft.trim())) onChange([...items, draft.trim()]);
            setDraft("");
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="+ add" className="w-24 rounded-full border border-dashed border-line bg-transparent px-2.5 py-0.5 text-xs outline-none focus:w-40 focus:border-ink/40" />
        </form>
      </div>
    </Section>
  );
}

function Picker({ label, options, value, onToggle }: { label: string; options: string[]; value: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="mt-4">
      <div className="text-[13px] font-medium">{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Chip key={o} active={value.includes(o)} onClick={() => onToggle(o)}>
            {o}
          </Chip>
        ))}
      </div>
    </div>
  );
}
