import type { Person, Profile } from "./types.ts";

// Truth Check: every proper noun and number in the draft must trace to the user's CV/answers
// or the founder's public profile. Anything else is flagged before the user hits send.
// ponytail: substring lookup, no NLP; misses paraphrased claims, catches invented names/numbers.

export type Fact = { label: string; text: string; url?: string; org?: boolean };
export type Claim = { text: string; start: number; end: number; src: "you" | "them" | "unverified"; where?: string; url?: string };

const STARTERS = new Set(
  "hi hello hey dear i i'm i've i'd i'll we we're we've you your you're thanks thank best cheers regards would could can if what that that's this these those recently most most recently also and but so since because as at in on for with my our their his her it its the a an happy excited looking glad hope bumping fellow sincerely warmly ps p.s. re let saw love keen".split(" "),
);

export function facts(profile: Profile, person: Person): { you: Fact[]; them: Fact[] } {
  const s = person.startup;
  const you: Fact[] = [
    { label: "Your CV · Name", text: profile.name },
    { label: "Your CV · Education", text: `${profile.school} ${profile.degree} ${profile.gradYear}`, org: true },
    { label: "Your answers · Hometown", text: profile.hometown, org: true },
    { label: "Your CV · Companies", text: profile.companies.join(" · "), org: true },
    { label: "Your CV · Projects", text: profile.projects.join(" · "), org: true },
    { label: "Your CV · Skills", text: profile.skills.join(" · ") },
    { label: "Your CV · Interests", text: [...profile.extras, ...profile.interests, ...profile.roles].join(" · ") },
    { label: "Your CV · Links", text: profile.links.join(" ") },
    ...profile.bullets.map((b) => ({ label: `Your CV${b.project ? ` · ${b.project}` : ""}`, text: b.text })),
  ];
  const src = person.sources[0];
  const them: Fact[] = [
    { label: "Founder · Name & role", text: `${person.name} ${person.role}`, url: src },
    { label: "Founder · Education", text: person.education.map((e) => `${e.school} ${e.degree ?? ""}`).join(" · "), url: src, org: true },
    { label: "Founder · Past companies", text: person.pastCompanies.join(" · "), url: src, org: true },
    { label: "Founder · Highlights", text: person.highlights.join(" · "), url: src },
    { label: "Founder · Hometown", text: person.hometown ?? "", url: src, org: true },
    { label: "Startup · Name & city", text: `${s.name} · ${s.city}`, url: s.sources[0], org: true },
    { label: "Startup · Profile", text: `${s.oneLiner} ${s.stage} ${s.founded ?? ""}`, url: s.sources[0] },
    { label: "Startup · Focus", text: [...s.tags, ...s.sectors].join(" · "), url: s.sources[0] },
  ];
  return { you, them };
}

// Whole-word match, so "6" doesn't match "64" and "AI" doesn't match "maintain".
const find = (needle: string, pool: Fact[]) => {
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, "iu");
  return pool.find((f) => f.text && re.test(f.text));
};

export function checkClaims(text: string, f: { you: Fact[]; them: Fact[] }): Claim[] {
  const claims: Claim[] = [];
  // Proper-noun runs (incl. acronyms, dotted/hyphenated names) and numbers with units.
  const re = /\b(?:[A-Z][\w.+#&'-]*(?:\s+(?:of\s+)?[A-Z][\w.+#&'-]*)*)|\b\d[\d,.]*\s?(?:%|x|×|k|ms|s|\+)?/g;
  for (const m of text.matchAll(re)) {
    let raw = m[0].trim().replace(/[.,'’]+$/, "").replace(/'s$/, "");
    if (!raw) continue;
    const start = m.index ?? 0;
    const lower = raw.toLowerCase();
    if (STARTERS.has(lower)) continue;
    // Drop a leading sentence-starter word from a run ("Recently First Impression").
    const firstWord = lower.split(/\s+/)[0];
    let offset = 0;
    if (raw.includes(" ") && STARTERS.has(firstWord)) {
      offset = raw.indexOf(" ") + 1;
      raw = raw.slice(offset);
    }
    if (/^\d{1,2}$/.test(raw) && /^\s?-?minute/.test(text.slice(start + raw.length, start + raw.length + 8))) continue; // "15-minute"
    // "at/from/with X" is an affiliation claim: X must be a school, employer, project or place, not just a word in a bullet.
    const org = /\b(at|from|with|joined|for)\s+(an?\s+|the\s+)?$/i.test(text.slice(Math.max(0, start + offset - 14), start + offset));
    const pool = (xs: Fact[]) => (org ? xs.filter((x) => x.org) : xs);
    // "I ... at X" is a claim about the sender, so only the sender's facts can back it.
    const sentence = text.slice(Math.max(text.lastIndexOf(".", start), text.lastIndexOf("\n", start), 0), start);
    const aboutMe = org && /\b(I|I'm|I've|my)\b/.test(sentence) && !/\byou(r)?\b/i.test(sentence);
    const y = find(raw, pool(f.you));
    const th = aboutMe ? undefined : find(raw, pool(f.them));
    const hit = y ? { src: "you" as const, where: y.label, url: y.url } : th ? { src: "them" as const, where: th.label, url: th.url } : null;
    if (hit) claims.push({ text: raw, start: start + offset, end: start + offset + raw.length, ...hit });
    else if (/^\d/.test(raw) || /[A-Z]/.test(raw)) {
      // Multi-word run not found as a whole: check word by word so only the invented part is flagged.
      const words = raw.split(/\s+/);
      if (words.length > 1 && words.every((w) => find(w, f.you) || find(w, f.them) || STARTERS.has(w.toLowerCase()))) continue;
      claims.push({ text: raw, start: start + offset, end: start + offset + raw.length, src: "unverified" });
    }
  }
  return claims;
}
