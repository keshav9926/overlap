// Founder-email patterns, shared by the Email Lab route and scripts/find-emails.ts.

type Parts = { f: string; l: string };
const P: Record<string, (p: Parts) => string> = {
  "{first}": ({ f }) => f,
  "{first}.{last}": ({ f, l }) => `${f}.${l}`,
  "{first}{last}": ({ f, l }) => f + l,
  "{f}{last}": ({ f, l }) => f[0] + l,
  "{f}.{last}": ({ f, l }) => `${f[0]}.${l}`,
  "{first}_{last}": ({ f, l }) => `${f}_${l}`,
  "{first}{l}": ({ f, l }) => f + l[0],
  "{last}": ({ l }) => l,
};
// Prior when a domain shows no evidence: founders at Indian startups most often use first@.
export const PRIOR = ["{first}", "{first}.{last}", "{first}{last}", "{f}{last}", "{f}.{last}"];

export const GENERIC = new Set(
  "hello hi info contact contactus support help care careers career jobs hiring hr people talent team sales press media pr marketing privacy grievance grievances legal compliance dpo admin office partnerships partner founders investors ir security billing accounts finance noreply no-reply donotreply feedback community business enquiry enquiries queries query service customercare customer.care customersupport ops operations newsletter events abuse webmaster".split(" "),
);

const ROLE_WORDS = new Set(
  "officer nodal grievance data protection desk cell apply resume resumes recruit recruiting recruitment talent jobs job hiring hr people partner partners partnership investor investors media press legal compliance refund refunds payment payments merchant merchants escalation escalations support care help info hello contact sales marketing growth team admin office ops research labs dev developers api tech engineering design product success customer customers service services student students campus intern interns internship careers career connect reach write mail email enquire bd alliances vendor vendors procurement accounts finance billing invoice invoices tax hr-team wellness clinic clinical doctor doctors lab reports report".split(" "),
);

function parts(name: string): Parts | null {
  const toks = name
    .normalize("NFKD")
    .replace(/[^\p{L}\s-]/gu, "")
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1 && !["dr", "mr", "ms", "prof"].includes(t));
  if (!toks.length) return null;
  return { f: toks[0], l: toks.length > 1 ? toks[toks.length - 1] : toks[0] };
}

export function apply(pattern: string, name: string, domain: string): string | null {
  const p = parts(name);
  const fn = P[pattern];
  return p && fn ? `${fn(p)}@${domain}` : null;
}

export function candidates(name: string, domain: string, preferred?: string | null): { email: string; pattern: string }[] {
  const order = preferred ? [preferred, ...PRIOR.filter((x) => x !== preferred)] : PRIOR;
  return order.flatMap((pattern) => {
    const email = apply(pattern, name, domain);
    return email ? [{ email, pattern }] : [];
  });
}

/** Given a real address and the real name behind it, which pattern produced it? */
export function patternOf(local: string, name: string): string | null {
  const lc = local.toLowerCase();
  for (const pattern of Object.keys(P)) if (apply(pattern, name, "x")?.split("@")[0] === lc) return pattern;
  return null;
}

/** Pattern guess from a bare local part with no known name (weaker evidence). */
export function guessPattern(local: string): string | null {
  const lc = local.toLowerCase();
  if (GENERIC.has(lc) || /\d/.test(lc) || lc.split(/[._-]/).some((w) => GENERIC.has(w) || ROLE_WORDS.has(w))) return null;
  if (/^[a-z]{2,}\.[a-z]{2,}$/.test(lc)) return "{first}.{last}";
  if (/^[a-z]{2,}_[a-z]{2,}$/.test(lc)) return "{first}_{last}";
  if (/^[a-z]\.[a-z]{2,}$/.test(lc)) return "{f}.{last}";
  // Single words (sanjana@ vs helpline@) are ambiguous without a known name, so they are not counted.
  return null;
}

export function emailsAt(text: string, domain: string): string[] {
  const d = domain.replace(/^www\./, "").replace(/\./g, "\\.");
  const re = new RegExp(`[A-Za-z0-9._%+-]+@(?:[a-z0-9-]+\\.)?${d}\\b`, "gi");
  return [...new Set((text.match(re) ?? []).map((e) => e.toLowerCase().replace(/^(%20|u003[ec]|x3[ec])+/, "")))];
}

/** Mask each part of the local part but keep its shape: harshil.mathur@x -> h•••••.m•••••@x. */
export function mask(email: string): string {
  const [local, domain] = email.split("@");
  if (local.includes("•")) return email;
  return `${local.replace(/[a-z0-9]+/gi, (w) => w[0] + "•".repeat(Math.max(2, Math.min(w.length - 1, 5))))}@${domain}`;
}

export function mxProvider(hosts: string[]): string {
  const h = hosts.join(" ").toLowerCase();
  if (/google|googlemail/.test(h)) return "Google Workspace";
  if (/outlook|microsoft/.test(h)) return "Microsoft 365";
  if (/zoho/.test(h)) return "Zoho Mail";
  if (/amazonaws|awsapps/.test(h)) return "Amazon WorkMail/SES";
  if (/mimecast|proofpoint|pphosted|barracuda/.test(h)) return "Security gateway";
  return hosts.length ? "Other" : "None";
}

// ---- Shared network bits (Node only) ----

const UA = "OverlapResearchBot/0.1 (student assignment; respects robots.txt)";

async function get(url: string, ms = 5000): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(ms), redirect: "follow" });
    if (!r.ok) return null;
    return (await r.text()).slice(0, 600_000);
  } catch {
    return null;
  }
}

async function allowedPaths(origin: string): Promise<(path: string) => boolean> {
  const robots = (await get(`${origin}/robots.txt`, 3000)) ?? "";
  const dis: string[] = [];
  let applies = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const [k, ...rest] = line.split(":");
    const v = rest.join(":").trim();
    if (/^user-agent$/i.test(k)) applies = v === "*";
    else if (applies && /^disallow$/i.test(k) && v) dis.push(v);
  }
  return (path) => !dis.some((d) => path.startsWith(d));
}

export const CRAWL_PATHS = ["/", "/contact", "/contact-us", "/about", "/about-us", "/careers", "/privacy", "/privacy-policy", "/terms", "/grievance"];

/** Fetch a handful of a company's own public pages (robots.txt honoured) and collect addresses at its domain. */
export async function crawlDomain(domain: string): Promise<{ emails: string[]; pages: Record<string, string[]> }> {
  const origin = `https://${domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}`;
  const ok = await allowedPaths(origin);
  const pages: Record<string, string[]> = {};
  await Promise.all(
    CRAWL_PATHS.filter(ok).map(async (path) => {
      const html = await get(origin + path);
      if (!html) return;
      const found = emailsAt(html.replace(/&#64;|\[at\]|\(at\)/gi, "@"), domain.replace(/^www\./, ""));
      if (found.length) pages[origin + path] = found;
    }),
  );
  return { emails: [...new Set(Object.values(pages).flat())], pages };
}
