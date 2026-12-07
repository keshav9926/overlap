export type Edu = { school: string; degree?: string | null };

export type Founder = {
  id: string;
  name: string;
  role: string;
  education: Edu[];
  pastCompanies: string[];
  hometown?: string | null;
  highlights: string[];
  linkedin?: string | null;
  sources: string[];
};

export type Startup = {
  id: string;
  name: string;
  domain: string;
  website: string;
  city: string;
  founded: number | null;
  stage: string;
  sectors: string[];
  tags: string[];
  oneLiner: string;
  whyMe: string;
  careersUrl: string | null;
  githubOrg: string | null;
  sources: string[];
  notes: string | null;
  founders: Founder[];
};

export type Confidence = "public" | "high" | "medium" | "low";

export type Evidence = { kind: "website" | "github" | "prior" | "mx" | "gravatar"; detail: string; url?: string };

export type DomainEmail = {
  domain: string;
  mx: { ok: boolean; provider: string; hosts: string[] };
  pattern: string | null;
  evidence: Evidence[];
  confidence: Confidence;
  founders: Record<string, { email: string; confidence: Confidence; how: string; gravatar?: boolean }>;
};

export type Person = Founder & { startup: Startup };

export type Bullet = { text: string; section: string; project?: string };

export type Profile = {
  name: string;
  email: string;
  headline: string;
  school: string;
  degree: string;
  gradYear: string;
  hometown: string;
  companies: string[];
  skills: string[];
  projects: string[];
  extras: string[];
  interests: string[];
  roles: string[];
  bullets: Bullet[];
  links: string[];
  prefs: { stages: string[]; cities: string[] };
};

export type ReasonType = "school" | "schoolFamily" | "hometown" | "company" | "extra" | "project" | "sector" | "skill" | "role" | "pref";

export type Reason = {
  type: ReasonType;
  label: string;
  yours: string;
  theirs: string;
  weight: number;
  personal: boolean;
  source?: string;
};

export type Match = { person: Person; score: number; raw: number; reasons: Reason[] };

export type Status = "shortlisted" | "drafted" | "sent" | "replied" | "call" | "closed";

export type Outreach = {
  status: Status;
  subject?: string;
  body?: string;
  notes?: string;
  history: { status: Status; at: number }[];
};
