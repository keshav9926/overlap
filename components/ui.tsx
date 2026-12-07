"use client";
import type { ReactNode } from "react";
import type { Confidence } from "@/lib/types";

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 40 28" aria-hidden>
      <circle cx="14" cy="14" r="11" fill="var(--color-you)" opacity="0.85" style={{ mixBlendMode: "multiply" }} />
      <circle cx="26" cy="14" r="11" fill="var(--color-them)" opacity="0.85" style={{ mixBlendMode: "multiply" }} />
    </svg>
  );
}

export function Chip({ children, tone = "neutral", onRemove, onClick, active, title }: { children: ReactNode; tone?: "neutral" | "you" | "them" | "both" | "ok" | "warn" | "bad"; onRemove?: () => void; onClick?: () => void; active?: boolean; title?: string }) {
  const tones: Record<string, string> = {
    neutral: active ? "bg-ink text-paper border-ink" : "bg-card text-ink border-line hover:border-faint",
    you: "bg-you/10 text-you border-you/25",
    them: "bg-them/10 text-them border-them/25",
    both: "bg-both/10 text-both border-both/25",
    ok: "bg-ok/10 text-ok border-ok/25",
    warn: "bg-warn/10 text-warn border-warn/25",
    bad: "bg-bad/10 text-bad border-bad/25",
  };
  const Tag = onClick ? "button" : "span";
  return (
    <Tag title={title} onClick={onClick} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs leading-5 whitespace-nowrap transition ${tones[tone]} ${onClick ? "cursor-pointer" : ""}`}>
      {children}
      {onRemove && (
        <button onClick={(e) => (e.stopPropagation(), onRemove())} className="-mr-1 ml-0.5 rounded-full px-1 text-faint hover:text-bad" aria-label="Remove">
          ×
        </button>
      )}
    </Tag>
  );
}

export function Ring({ value, size = 40 }: { value: number; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const color = value >= 70 ? "var(--color-both)" : value >= 45 ? "var(--color-them)" : "var(--color-faint)";
  return (
    <svg width={size} height={size} className="shrink-0" aria-label={`Match ${value}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth="3" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dasharray .6s" }} />
      <text x="50%" y="52%" dominantBaseline="middle" textAnchor="middle" className="fill-ink font-mono" fontSize={size * 0.3}>
        {value}
      </text>
    </svg>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name.split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const hue = [...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 360;
  return (
    <div className="grid shrink-0 place-items-center rounded-full font-medium text-white" style={{ width: size, height: size, fontSize: size * 0.36, background: `oklch(0.55 0.12 ${hue})` }}>
      {initials}
    </div>
  );
}

const CONF: Record<Confidence, { label: string; tone: "ok" | "them" | "warn" | "neutral"; tip: string }> = {
  public: { label: "Public", tone: "ok", tip: "This exact address appears in a public source" },
  high: { label: "High", tone: "them", tip: "Pattern observed at this domain + domain accepts mail" },
  medium: { label: "Medium", tone: "warn", tip: "Common founder pattern + domain accepts mail" },
  low: { label: "Low", tone: "neutral", tip: "Unverified guess" },
};
export function ConfidenceBadge({ c }: { c: Confidence }) {
  const x = CONF[c];
  return (
    <Chip tone={x.tone} title={x.tip}>
      ● {x.label}
    </Chip>
  );
}

export function Venn({ you, both, them }: { you: string[]; both: string[]; them: string[] }) {
  const col = (items: string[], cls: string) => (
    <ul className={`flex flex-col gap-1 text-[11.5px] leading-tight ${cls}`}>
      {items.slice(0, 5).map((x, i) => (
        <li key={x + i} className="rise truncate" style={{ animationDelay: `${300 + i * 70}ms` }} title={x}>
          {x}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="relative mx-auto aspect-[2/1] w-full max-w-[520px]">
      <svg viewBox="0 0 520 260" className="absolute inset-0 h-full w-full">
        <circle className="bloom" cx="185" cy="130" r="118" fill="var(--color-you)" fillOpacity="0.09" stroke="var(--color-you)" strokeOpacity="0.5" />
        <circle className="bloom" style={{ animationDelay: "120ms" }} cx="335" cy="130" r="118" fill="var(--color-them)" fillOpacity="0.09" stroke="var(--color-them)" strokeOpacity="0.5" />
        <text x="110" y="34" className="fill-you font-mono" fontSize="11" letterSpacing="1.5">YOU</text>
        <text x="380" y="34" className="fill-them font-mono" fontSize="11" letterSpacing="1.5">THEM</text>
        <text x="260" y="34" textAnchor="middle" className="fill-both font-mono" fontSize="11" letterSpacing="1.5">OVERLAP</text>
      </svg>
      <div className="absolute top-[22%] left-[6%] w-[26%]">{col(you, "text-ink/80")}</div>
      <div className="absolute top-[22%] left-[38%] w-[24%] text-center font-medium">{col(both.length ? both : ["(nothing yet)"], "text-both items-center")}</div>
      <div className="absolute top-[22%] right-[5%] w-[26%] text-right">{col(them, "text-ink/80 items-end")}</div>
    </div>
  );
}

export function Section({ title, kicker, children, right }: { title: string; kicker?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <div>
          {kicker && <div className="font-mono text-[10.5px] tracking-[0.14em] text-faint uppercase">{kicker}</div>}
          <h3 className="text-[15px] font-semibold">{title}</h3>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Btn({ children, onClick, href, kind = "primary", disabled, title }: { children: ReactNode; onClick?: () => void; href?: string; kind?: "primary" | "ghost" | "outline"; disabled?: boolean; title?: string }) {
  const cls = {
    primary: "bg-ink text-paper hover:bg-ink/85",
    outline: "border border-line bg-card hover:border-ink/40",
    ghost: "text-muted hover:text-ink",
  }[kind];
  const base = `inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-40 ${cls}`;
  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" onClick={onClick} className={base} title={title}>
        {children}
      </a>
    );
  return (
    <button onClick={onClick} disabled={disabled} className={base} title={title}>
      {children}
    </button>
  );
}

export const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
