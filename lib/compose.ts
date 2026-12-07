import { bestBullet, bulletsForTag, tagLabel } from "./match.ts";
export { tagLabel };
import { degreeShort } from "./parse-cv.ts";
import type { Match, Profile, Reason } from "./types.ts";

// Emails are assembled from sourced segments, never free-generated, so every claim is
// traceable: "you" = the user's CV/answers, "them" = the founder's public sources.

export type Src = "you" | "them" | "both" | "template";
export type Seg = { text: string; src: Src; note?: string; url?: string };
export type Tone = "crisp" | "warm" | "bold";
export type Draft = { subject: string; segs: Seg[]; body: string; words: number; hook: Reason | null; hooks: Reason[] };

const t = (text: string): Seg => ({ text, src: "template" });
const you = (text: string, note = "Your CV"): Seg => ({ text, src: "you", note });
const them = (text: string, note: string, url?: string): Seg => ({ text, src: "them", note, url });
const both = (text: string, note: string, url?: string): Seg => ({ text, src: "both", note, url });
const BR = t("\n\n");

const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const firstName = (name: string) => name.replace(/^(dr|prof|mr|ms)\.?\s+/i, "").split(" ")[0];

/** Trim a CV bullet into one readable clause (max ~30 words) without changing its words. */
export function trimBullet(text: string): string {
  let s = text.replace(/^[A-Z][\w ]{2,20}:\s+/, "").split(/;\s| — /)[0].trim();
  const words = s.split(" ");
  if (words.length > 30) {
    const cut = words.slice(0, 30).join(" ");
    s = cut.slice(0, Math.max(cut.lastIndexOf(","), cut.lastIndexOf(" and "), 60)).replace(/,?\s*(and)?$/, "");
  }
  return s.replace(/[.,;:]+$/, "") + ".";
}

function roleArea(profile: Profile, m: Match): string {
  const ai = m.person.startup.sectors.includes("AI/ML") && profile.roles.includes("AI/ML Engineering");
  const r = ai ? "AI engineering" : profile.roles[0] ?? "engineering";
  return r.replace("AI/ML Engineering", "AI engineering").replace("Software Engineering", "software engineering").replace(/^[A-Z][a-z]/, (x) => x.toLowerCase());
}

function hookLine(p: Profile, m: Match, h: Reason | null, deg: string): Seg[] {
  const src = m.person.sources[0];
  const meAt = [t(`I'm a ${deg ? "" : "student "}`), ...(deg ? [you(deg, "Your CV · Education"), t(" student at ")] : [t("at ")]), you(p.school, "Your CV · Education"), ...(p.gradYear ? [t(" (class of "), you(p.gradYear, "Your CV · Education"), t(")")] : [])];
  switch (h?.type) {
    case "school":
      return [t(`I'm a ${deg ? "" : "student "}`), ...(deg ? [you(deg, "Your CV · Education"), t(" student at ")] : [t("at ")]), both(h.yours, "Your CV + their education", src), t(", your alma mater"), ...(p.gradYear ? [t(" (class of "), you(p.gradYear, "Your CV · Education"), t(")")] : []), t(".")];
    case "schoolFamily":
      return [...meAt, t(", and saw you're an "), them(h.theirs, "Their education", src), t(" alum, so this comes from a fellow "), both(h.label.replace(" network", ""), "Both of you", src), t(" student.")];
    case "hometown":
      return [t("We're both from "), both(h.label.replace("Both from ", ""), "Your answer + their bio", src), t(". "), ...meAt, t(".")];
    case "company":
      return [t("We've both been at "), both(h.theirs, "Your CV + their past roles", src), t(". "), ...meAt.map((s, i) => (i === 0 ? t("I'm now a ") : s)), t(".")];
    case "extra":
      return [...meAt, t(", and like you, I'm into "), both(h.yours.toLowerCase(), `You: CV · Them: "${h.theirs}"`, src), t(".")];
    default:
      return [...meAt, t(".")];
  }
}

export function compose(profile: Profile, m: Match, tone: Tone = "crisp", hookIndex = 0): Draft {
  const s = m.person.startup;
  const hooks = m.reasons.filter((r) => r.personal || r.type === "project");
  const hook = hooks.length ? hooks[hookIndex % hooks.length] : null;
  const deg = degreeShort(profile.degree);
  const area = roleArea(profile, m);

  const bullet = bestBullet(profile, s);
  const matchedTags = s.tags.filter((tag) => bulletsForTag(tag, profile.bullets).length).slice(0, 2);
  const tags = (matchedTags.length ? matchedTags : s.tags.slice(0, 2)).filter(Boolean);
  const tagText = tags.map(tagLabel).join(" and ");

  const segs: Seg[] = [t("Hi "), them(firstName(m.person.name), "Founder name", m.person.sources[0]), t(","), BR];
  segs.push(...hookLine(profile, m, hook, deg));
  segs.push(BR);

  if (bullet) {
    const lead = bullet.project ? [t(tone === "bold" ? "Most recently, for " : "Recently, for "), you(bullet.project, "Your CV · Projects"), t(", I ")] : [t("Recently, I ")];
    segs.push(...lead, you(lowerFirst(trimBullet(bullet.text)), `Your CV: "${bullet.text.slice(0, 140)}${bullet.text.length > 140 ? "…" : ""}"`));
    segs.push(t(" "));
  }
  const whyThem: Record<Tone, Seg[]> = {
    crisp: [them(s.name, "Startup"), t("'s work on "), them(tagText, "Startup tags", s.sources[0]), t(" is exactly where I want to go deeper.")],
    warm: [t("That's why "), them(s.name, "Startup"), t(" stood out to me: your work on "), them(tagText, "Startup tags", s.sources[0]), t(" is the kind of problem I'd love to learn from your team on.")],
    bold: [t("I'd like to help "), them(s.name, "Startup"), t(" move faster on "), them(tagText, "Startup tags", s.sources[0]), t(".")],
  };
  if (tagText) segs.push(...whyThem[tone]);
  segs.push(BR);

  const ask: Record<Tone, string> = {
    crisp: `Would you be open to a 15-minute call about ${article(area)} ${area} internship at `,
    warm: `If there's room for an intern on the ${area} side, I'd love 15 minutes to learn how the team at `,
    bold: `Could I send you a one-page plan for what I'd ship in my first month as ${article(area)} ${area} intern at `,
  };
  segs.push(t(ask[tone]), them(s.name, "Startup"), t(tone === "warm" ? " works?" : "?"), BR);

  const sign = tone === "warm" ? "Best," : tone === "bold" ? "Cheers," : "Thanks,";
  segs.push(t(sign + "\n"), you(profile.name || "Your name", "Your CV"));
  const link = profile.links.find((l) => /github|portfolio|vercel|\.dev|\.me/i.test(l)) ?? profile.links[0];
  if (link) segs.push(t("\n"), you(link.replace(/^https?:\/\//, "").replace(/\/$/, ""), "Your CV · Links"));

  const body = segs.map((x) => x.text).join("");
  const words = body.split(/\s+/).filter(Boolean).length;

  const proj = bullet?.project;
  const subject: Record<string, string> = {
    school: `Fellow ${hook?.yours}: ${area} at ${s.name}?`,
    schoolFamily: `${profile.school} student → ${s.name}`,
    hometown: `${hook?.label.replace("Both from ", "")} → ${s.name}: ${area} intern`,
    company: `Ex-${hook?.theirs} → ${s.name}`,
    extra: `${hook?.yours} + ${tagLabel(tags[0] ?? "software")} → ${s.name}`,
    project: proj ? `Built ${proj}; would love to build at ${s.name}` : `${tagLabel(tags[0] ?? "")} builder → ${s.name}`,
  };
  return { subject: subject[hook?.type ?? ""] ?? `${deg || "Student"} at ${profile.school} → ${s.name}`, segs, body, words, hook, hooks };
}

export function composeFollowUp(profile: Profile, m: Match): { subject: string; body: string } {
  const proj = bestBullet(profile, m.person.startup)?.project;
  return {
    subject: `Re: following up`,
    body: `Hi ${firstName(m.person.name)},\n\nBumping this in case it got buried.${proj ? ` Happy to send a short demo of ${proj} if that's easier than a call.` : ""}\n\nThanks,\n${profile.name}`,
  };
}
