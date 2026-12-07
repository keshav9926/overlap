import startupsRaw from "@/data/startups.json";
import emailsRaw from "@/data/emails.json";
import { candidates, mask } from "./email";
import type { Confidence, DomainEmail, Person, Startup } from "./types";

export const STARTUPS = startupsRaw as unknown as Startup[];
export const EMAILS = emailsRaw as unknown as Record<string, DomainEmail>;

export function founderEmail(p: Person): { email: string; confidence: Confidence; how: string } | null {
  const d = EMAILS[p.startup.id];
  const known = d?.founders?.[p.id];
  if (known) return known;
  const c = candidates(p.name, p.startup.domain, d?.pattern)[0];
  return c ? { email: mask(c.email), confidence: d?.mx?.ok ? "medium" : "low", how: d ? `Pattern ${c.pattern}` : "Prior pattern, unverified" } : null;
}
