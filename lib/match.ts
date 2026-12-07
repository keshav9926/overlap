import { EXTRAS, normalizeSchool, schoolFamily } from "./parse-cv.ts";
import type { Bullet, Match, Person, Profile, Reason, Startup } from "./types.ts";

// Explainable ranking: every point a founder earns is a Reason a human can read and check.

const ACRO: Record<string, string> = { mcp: "MCP", rag: "RAG", llms: "LLMs", llm: "LLM", apis: "APIs", api: "API", ai: "AI", gpu: "GPU", "ci/cd": "CI/CD", "ai agents": "AI agents", graphql: "GraphQL", nlp: "NLP", ocr: "OCR", saas: "SaaS", "llm ops": "LLMOps", "llm gateway": "LLM gateways" };
export const tagLabel = (tag: string) => ACRO[tag.toLowerCase()] ?? tag.replace(/\b(ai|llms?|api|apis|gpu|ml)\b/gi, (w) => ACRO[w.toLowerCase()] ?? w.toUpperCase());

// Startup tag -> words that show up in a CV when someone has worked on it.
const TAG_HINTS: Record<string, string[]> = {
  agents: ["agent", "agentic", "react agent", "langgraph", "tool calling", "function calling"],
  "ai agents": ["agent", "agentic", "langgraph"],
  mcp: ["mcp"],
  rag: ["rag", "retrieval", "rerank", "bm25", "chromadb", "vector"],
  llms: ["llm", "language model", "groq", "gpt", "rag"],
  "llm ops": ["langfuse", "llm", "failover", "evaluation"],
  "llm gateway": ["failover", "circuit breaker", "multi-provider"],
  inference: ["inference", "model serving", "failover"],
  observability: ["langfuse", "tracing", "observability", "telemetry", "benchmark"],
  "open source": ["open source", "pr #", "pull request"],
  "developer tools": ["developer tool", "code intelligence", "tree-sitter", "mcp server", "coding agent"],
  "code intelligence": ["code intelligence", "tree-sitter", "call graph"],
  testing: ["pytest", "jest", "tests", "testing", "supertest"],
  "api testing": ["supertest", "openapi", "jest"],
  apis: ["rest api", "openapi", "fastapi", "express"],
  "api platform": ["rest api", "openapi"],
  graphql: ["graphql"],
  python: ["python", "fastapi", "pytest"],
  typescript: ["typescript"],
  go: ["go,", "golang", " go "],
  kubernetes: ["kubernetes", "k8s", "gpu admission webhook", "cncf"],
  "gpu": ["gpu", "cuda"],
  docker: ["docker"],
  "speech": ["speech", "asr", "tts", "voice"],
  "voice ai": ["speech", "voice", "asr"],
  "computer vision": ["vision", "vlm", "image", "opencv"],
  "medical imaging": ["medical imaging", "radiology", "x-ray"],
  "deep learning": ["deep learning", "pytorch", "tensorflow", "cross-encoder", "neural"],
  "machine learning": ["machine learning", "model", "evaluation"],
  security: ["prompt-injection", "xss", "helmet", "rbac", "oauth"],
  authentication: ["oauth", "jwt", "passport"],
  "low-code": ["react spa", "dashboard"],
  "internal tools": ["dashboard", "admin"],
  "data catalog": ["metadata", "index"],
  metadata: ["metadata"],
  search: ["search", "retrieval", "bm25"],
  bioengineering: ["bioengineering"],
  biotech: ["bioengineering"],
  "synthetic biology": ["bioengineering"],
  healthcare: ["bioengineering", "health"],
  diagnostics: ["bioengineering"],
  "real-time": ["sse", "websocket", "streaming"],
  websockets: ["websocket"],
  "ci/cd": ["github actions", "ci/cd"],
  "workflow automation": ["agent", "pipeline", "automation"],
  automation: ["automation", "playwright", "agent"],
  "browser testing": ["playwright", "selenium"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#. ]/g, " ").replace(/\s+/g, " ").trim();
const companyKey = (s: string) => norm(s).replace(/\b(inc|pvt|ltd|private|limited|llp|technologies|technology|labs?|india|corp|corporation)\b/g, "").trim();

/** CV bullets that evidence a given startup tag. */
export function bulletsForTag(tag: string, bullets: Bullet[]): Bullet[] {
  const hints = TAG_HINTS[tag.toLowerCase()] ?? [tag.toLowerCase()];
  return bullets.filter((b) => {
    const t = ` ${b.text.toLowerCase()} `;
    return hints.some((h) => t.includes(h));
  });
}

/** The single CV bullet most relevant to a startup (used as the email's proof line). */
export function bestBullet(profile: Profile, startup: Startup): Bullet | null {
  let best: Bullet | null = null;
  let bestScore = 0;
  for (const b of profile.bullets.filter((x) => x.section !== "achievements")) {
    const s = startup.tags.reduce((n, tag) => n + (bulletsForTag(tag, [b]).length ? 1 : 0), 0) + (/\d/.test(b.text) ? 0.3 : 0);
    if (s > bestScore) [best, bestScore] = [b, s];
  }
  return best ?? profile.bullets.find((x) => x.section !== "achievements") ?? null;
}

export function matchPerson(profile: Profile, person: Person): Match {
  const s = person.startup;
  const reasons: Reason[] = [];
  const src = person.sources[0];

  // School (exact beats family).
  const mine = normalizeSchool(profile.school || "");
  const theirSchools = person.education.map((e) => normalizeSchool(e.school));
  if (mine && theirSchools.includes(mine)) {
    reasons.push({ type: "school", label: `Both ${mine}`, yours: mine, theirs: mine, weight: 30, personal: true, source: src });
  } else {
    const fam = schoolFamily(mine);
    const theirs = fam ? theirSchools.find((t) => schoolFamily(t) === fam) : undefined;
    if (fam && theirs) reasons.push({ type: "schoolFamily", label: `${fam} network`, yours: mine, theirs, weight: 12, personal: true, source: src });
  }

  // Hometown: city beats state.
  if (profile.hometown && person.hometown) {
    const [mc, ms] = profile.hometown.split(",").map((x) => norm(x));
    const [tc, ts] = person.hometown.split(",").map((x) => norm(x));
    if (mc && mc === tc) reasons.push({ type: "hometown", label: `Both from ${person.hometown.split(",")[0]}`, yours: profile.hometown, theirs: person.hometown, weight: 15, personal: true, source: src });
    else if (ms && ts && ms === ts) reasons.push({ type: "hometown", label: `Both from ${person.hometown.split(",")[1].trim()}`, yours: profile.hometown, theirs: person.hometown, weight: 10, personal: true, source: src });
  }

  // Shared employer.
  const theirCos = new Map(person.pastCompanies.map((c) => [companyKey(c), c]));
  for (const c of profile.companies) {
    const hit = theirCos.get(companyKey(c));
    if (hit) {
      reasons.push({ type: "company", label: `Both at ${hit}`, yours: c, theirs: hit, weight: 25, personal: true, source: src });
      break;
    }
  }

  // Shared extracurriculars (chess, CP, open source...).
  const hl = person.highlights.join(" · ");
  for (const e of EXTRAS) {
    if (profile.extras.includes(e.label) && e.re.test(hl)) {
      const theirs = person.highlights.find((h) => e.re.test(h)) ?? e.label;
      reasons.push({ type: "extra", label: `${e.label}, both of you`, yours: e.label, theirs, weight: 8, personal: true, source: src });
    }
  }

  // Work overlap: CV bullets that evidence the startup's tags.
  let proj = 0;
  for (const tag of s.tags) {
    if (proj >= 3) break;
    const b = bulletsForTag(tag, profile.bullets)[0];
    if (b) {
      reasons.push({ type: "project", label: `You've built with ${tagLabel(tag)}`, yours: b.project ? `${b.project}: ${b.text}` : b.text, theirs: `${s.name} works on ${tag}`, weight: 7, personal: false, source: s.sources[0] });
      proj++;
    }
  }

  // Sector interest.
  const sectors = s.sectors.filter((x) => profile.interests.includes(x)).slice(0, 2);
  for (const x of sectors) reasons.push({ type: "sector", label: `You want ${x}`, yours: x, theirs: `${s.name}: ${x}`, weight: 8, personal: false });

  // Skills that appear in the startup's stack.
  const tagSet = new Set(s.tags.map(norm));
  const skillHits = profile.skills.filter((k) => tagSet.has(norm(k))).slice(0, 3);
  if (skillHits.length) reasons.push({ type: "skill", label: `Stack overlap: ${skillHits.join(", ")}`, yours: skillHits.join(", "), theirs: s.tags.join(", "), weight: 3 * skillHits.length, personal: false });

  // Role fit: engineers should usually write to the technical founder.
  const wantsEng = profile.roles.some((r) => /engineer|backend|full|front|developer|ai\/ml|data/i.test(r));
  if (wantsEng && /cto|technolog|engineering|chief architect/i.test(person.role)) {
    reasons.push({ type: "role", label: "Technical founder", yours: profile.roles.join(", "), theirs: person.role, weight: 8, personal: false });
  } else if (/ceo/i.test(person.role) && /seed|series a/i.test(s.stage)) {
    reasons.push({ type: "role", label: "Founder-led hiring stage", yours: "", theirs: `${person.role}, ${s.stage}`, weight: 4, personal: false });
  }

  // Preferences.
  if (profile.prefs.stages.includes(s.stage)) reasons.push({ type: "pref", label: `${s.stage}, your stage`, yours: s.stage, theirs: s.stage, weight: 3, personal: false });
  if (profile.prefs.cities.some((c) => norm(c) === norm(s.city))) reasons.push({ type: "pref", label: `In ${s.city}`, yours: s.city, theirs: s.city, weight: 3, personal: false });

  reasons.sort((a, b) => Number(b.personal) - Number(a.personal) || b.weight - a.weight);
  const raw = reasons.reduce((n, r) => n + r.weight, 0);
  // Saturating curve: 30 raw ~ 49, 60 ~ 74, 90 ~ 86. Keeps scores readable without a fake 100.
  const score = Math.round(100 * (1 - Math.exp(-raw / 45)));
  return { person, score, raw, reasons };
}

export function people(startups: Startup[]): Person[] {
  return startups.flatMap((s) => s.founders.map((f) => ({ ...f, startup: s })));
}

export function rank(profile: Profile, startups: Startup[]): Match[] {
  return people(startups)
    .map((p) => matchPerson(profile, p))
    .sort((a, b) => b.raw - a.raw || a.person.name.localeCompare(b.person.name));
}
