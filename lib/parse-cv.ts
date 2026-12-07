import type { Bullet, Profile } from "./types.ts";

// Heuristic CV parser: PDF text lines -> facts. Deterministic on purpose: every fact
// it produces is a substring of the CV, and the user can fix any chip in the UI.
// ponytail: regex + dictionaries, not an LLM; add a local-model pass if layouts get exotic.

const SECTION_RE =
  /^(education|academics?|experience|work experience|professional experience|internships?|projects?|personal projects|technical skills|skills|achievements|awards|honou?rs|positions? of responsibility|leadership|extra[- ]?curricular|activities|certifications?|publications|interests|hobbies)\b/i;

const SKILLS = [
  "Python", "JavaScript", "TypeScript", "Java", "Go", "Golang", "Rust", "C++", "C#", "Kotlin", "Swift", "SQL", "R", "MATLAB", "Scala", "Ruby", "PHP", "Dart", "Solidity", "Bash",
  "React", "Next.js", "Vue", "Angular", "Svelte", "Tailwind", "Redux", "HTML", "CSS", "Flutter", "React Native",
  "Node.js", "Express.js", "FastAPI", "Django", "Flask", "Spring Boot", "GraphQL", "REST APIs", "gRPC", "WebSockets", "SSE", "Kafka", "RabbitMQ",
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "Elasticsearch", "ChromaDB", "Pinecone", "pgvector", "Supabase", "Firebase", "DynamoDB",
  "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "GitHub Actions", "CI/CD", "Linux", "Nginx", "Vercel",
  "PyTorch", "TensorFlow", "scikit-learn", "Pandas", "NumPy", "OpenCV", "Hugging Face", "Transformers", "LangChain", "LangGraph", "LlamaIndex",
  "LLMs", "RAG", "Agentic AI", "MCP", "Prompt Engineering", "Fine-tuning", "Computer Vision", "NLP", "Deep Learning", "Machine Learning", "Reinforcement Learning",
  "Reranking", "BM25", "Embeddings", "Vector Search", "Pydantic", "Langfuse", "Playwright", "tree-sitter", "Selenium",
  "Pytest", "Jest", "OAuth 2.0", "JWT", "OpenAPI", "Git", "Figma", "Excel", "Tableau", "Power BI", "Spark", "Airflow", "dbt",
  "Bioinformatics", "Genomics", "Signal Processing", "Medical Imaging", "Embedded C", "Arduino", "ROS", "Verilog",
];

export const EXTRAS: { re: RegExp; label: string }[] = [
  { re: /\bchess\b/i, label: "Chess" },
  { re: /codeforces|codechef|competitive programm|\bicpc\b/i, label: "Competitive programming" },
  { re: /open[- ]source|pull request|\bPR #/i, label: "Open source" },
  { re: /\be-?cell\b|entrepreneurship cell/i, label: "E-Cell" },
  { re: /cinematograph|film ?making/i, label: "Cinematography" },
  { re: /photograph/i, label: "Photography" },
  { re: /hackathon/i, label: "Hackathons" },
  { re: /robotics/i, label: "Robotics" },
  { re: /\bquiz/i, label: "Quizzing" },
  { re: /debat/i, label: "Debating" },
  { re: /\bmusic|guitar|singing/i, label: "Music" },
  { re: /cricket/i, label: "Cricket" },
  { re: /football/i, label: "Football" },
  { re: /marathon|\brunning\b/i, label: "Running" },
  { re: /\bNSS\b|\bNCC\b|volunteer/i, label: "Volunteering" },
  { re: /teaching assistant/i, label: "Teaching" },
  { re: /research paper|publication|arxiv/i, label: "Research" },
];

export const SECTOR_OPTIONS = ["AI/ML", "Developer Tools", "Open Source", "HealthTech", "BioTech", "FinTech", "SpaceTech", "HR/Careers", "SaaS", "Consumer", "Data"];
export const ROLE_OPTIONS = ["Software Engineering", "AI/ML Engineering", "Backend", "Full-stack", "Frontend", "Developer Tools", "Data Science", "Research", "Product", "Design"];
export const STAGE_OPTIONS = ["Seed", "Series A", "Series B", "Series C+", "Public", "Bootstrapped"];

const CITY_ALIAS: Record<string, string> = { mumbai: "Bombay", chennai: "Madras", varanasi: "BHU" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Canonical short school name: "Indian Institute of Technology, Jodhpur" -> "IIT Jodhpur". */
export function normalizeSchool(raw: string): string {
  const s = raw.replace(/\s+/g, " ").trim();
  const forms: [RegExp, string][] = [
    [/Indian Institute of Information Technology,?\s*\(?([A-Za-z]+)/i, "IIIT"],
    [/International Institute of Information Technology,?\s*\(?([A-Za-z]+)/i, "IIIT"],
    [/\bIIIT[\s-]*([A-Za-z]+)/, "IIIT"],
    [/Indian Institute of Technology,?\s*\(?([A-Za-z]+)/i, "IIT"],
    [/\bIIT[\s-]*([A-Za-z]+)/, "IIT"],
    [/National Institute of Technology,?\s*\(?([A-Za-z]+)/i, "NIT"],
    [/\bNIT[\s-]*([A-Za-z]+)/, "NIT"],
    [/Indian Institute of Management,?\s*\(?([A-Za-z]+)/i, "IIM"],
    [/\bIIM[\s-]*([A-Za-z]+)/, "IIM"],
  ];
  for (const [re, fam] of forms) {
    const m = s.match(re);
    if (m) {
      const city = CITY_ALIAS[m[1].toLowerCase()] ?? (m[1].length <= 3 ? m[1].toUpperCase() : cap(m[1]));
      return `${fam} ${city}`;
    }
  }
  if (/\bBITS\b|Birla Institute of Technology (and|&) Science/i.test(s)) return "BITS Pilani";
  if (/Indian Institute of Science|\bIISc\b/i.test(s)) return "IISc Bangalore";
  return s;
}

export function schoolFamily(school: string): string | null {
  const m = school.match(/^(IIIT|IIT|NIT|IIM|BITS|IISc)\b/);
  return m ? m[1] : null;
}

function findSchool(text: string): string {
  const re = /(Indian Institute of (Information )?Technology[, ]+\w+|International Institute of Information Technology[, ]+\w+|National Institute of Technology[, ]+\w+|Indian Institute of Management[, ]+\w+|Indian Institute of Science|\bIII?T[\s-]?[A-Z][a-z]+|\bNIT[\s-]?[A-Z][a-z]+|\bBITS\b[\w ,]*|[A-Z][\w.&' ]+ (University|College|Institute of [\w ]+))/;
  const m = text.match(re);
  return m ? normalizeSchool(m[0]) : "";
}

const ROLE_WORD = /\b(intern|engineer|developer|analyst|researcher|associate|manager|founder|co-founder|consultant|lead|scientist|trainee|fellow|assistant)\b/i;
const DATE_RE = /((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(19|20)\d\d\s*([–—-]|to)\s*((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?((19|20)\d\d|present|current|now)/i;
const BULLET_RE = /^\s*[•●▪◦‣∙·*\-–]\s*/;
const SPLIT_RE = /\s+[—–|-]\s+/;

export function parseCV(text: string, links: string[] = []): Profile {
  text = text.replace(/([a-z])-\r?\n([a-z])/g, "$1$2"); // re-join words hyphenated across lines
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").replace(/ ([,;.:)])/g, "$1").trim())
    .filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "";

  const first = lines[0] ?? "";
  const name = /^[A-Z\s.]+$/.test(first) ? first.split(" ").map(cap).join(" ") : first;
  const second = lines[1] ?? "";
  const headline = second && !/@|\d{5}/.test(second) && second.length < 110 ? second : "";

  // Split into sections.
  const sections: Record<string, string[]> = {};
  let current = "header";
  for (const l of lines) {
    if (SECTION_RE.test(l) && l.length < 40) {
      current = l.toLowerCase().replace(/[^a-z ]/g, "").trim();
      continue;
    }
    (sections[current] ??= []).push(l);
  }
  const sec = (re: RegExp) => Object.entries(sections).filter(([k]) => re.test(k)).flatMap(([, v]) => v);
  const eduLines = sec(/educat|academ/);
  const expLines = sec(/experience|internship/);
  const projLines = sec(/project/);
  const skillLines = sec(/skill/);

  const school = findSchool(eduLines.join("\n")) || findSchool(text);
  const degreeLine = eduLines.find((l) => /bachelor|master|b\.?\s?tech|b\.e\.|b\.?sc|m\.?tech|m\.?sc|mba|bba|dual degree|b\.?des/i.test(l)) ?? "";
  const degree = degreeLine
    .replace(/Bachelor of Technology\s*\(B\.?Tech\)/i, "B.Tech")
    .replace(/Bachelor of Technology/i, "B.Tech")
    .replace(/\b(B\.Tech)[\s,]+B\.?Tech\b/i, "$1")
    .replace(/\s*(19|20)\d\d\s*[–—-]\s*((19|20)\d\d|present)/i, "")
    .trim();
  const years = eduLines.join(" ").match(/(19|20)\d\d\s*[–—-]\s*((19|20)\d\d|present)/i)?.[0];
  const gradYear = years?.match(/((19|20)\d\d|present)$/i)?.[0] ?? "";

  // Skills: items in the skills section + dictionary hits anywhere.
  const skillSet = new Map<string, string>();
  for (const l of skillLines) {
    const body = l.includes(":") ? l.slice(l.indexOf(":") + 1) : l;
    for (const item of body.split(/[,;|•]/)) {
      const t = item.replace(/\(.*?\)/g, "").trim();
      if (t && t.length <= 28 && !/^(and|etc)$/i.test(t)) skillSet.set(t, t);
    }
  }
  for (const s of SKILLS) {
    const re = new RegExp(`(^|[^\\w+#.])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w+#])`, "i");
    if (re.test(text) && ![...skillSet.keys()].some((k) => k.toLowerCase() === s.toLowerCase())) skillSet.set(s, s);
  }

  // Experience + projects: companies, project titles, bullets with their project.
  const companies: string[] = [];
  const projects: string[] = [];
  const bullets: Bullet[] = [];
  const walk = (ls: string[], section: string) => {
    let project: string | undefined;
    let expectCompany = false;
    let inBullet = false;
    for (const l of ls) {
      if (BULLET_RE.test(l)) {
        bullets.push({ text: l.replace(BULLET_RE, ""), section, project });
        inBullet = true;
        expectCompany = false;
        continue;
      }
      const looksTitle = SPLIT_RE.test(l) || DATE_RE.test(l);
      if (inBullet && !looksTitle && bullets.length) {
        const prev = bullets[bullets.length - 1];
        prev.text = /[a-z]-$/.test(prev.text) && /^[a-z]/.test(l) ? prev.text.slice(0, -1) + l : prev.text + " " + l; // wrapped line
        continue;
      }
      inBullet = false;
      if (section === "experience" && ROLE_WORD.test(l) && !SPLIT_RE.test(l.replace(DATE_RE, ""))) {
        const at = l.replace(DATE_RE, "").match(/\b(?:at|@)\s+([A-Z][\w&. ]+)/);
        if (at) companies.push(at[1].trim());
        else expectCompany = true;
        continue;
      }
      if (expectCompany && l.split(" ").length <= 6) {
        companies.push(l.replace(DATE_RE, "").replace(/[,—–-]\s*$/, "").trim());
        expectCompany = false;
        continue;
      }
      expectCompany = false;
      const title = l.replace(DATE_RE, "").split(SPLIT_RE)[0].replace(/\b(GitHub|Live Demo|Link)\b/gi, "").trim();
      if (title && title.length <= 40) {
        project = title;
        projects.push(title);
      }
    }
  };
  walk(expLines, "experience");
  walk(projLines, "projects");
  // Achievements / leadership bullets are quotable too.
  for (const [k, v] of Object.entries(sections)) {
    if (/achiev|award|honou|leader|position|extra|activit/.test(k)) {
      let last: Bullet | undefined;
      for (const l of v) {
        if (BULLET_RE.test(l) || !last) {
          last = { text: l.replace(BULLET_RE, ""), section: "achievements" };
          bullets.push(last);
        } else last.text += " " + l;
      }
    }
  }

  const extras = EXTRAS.filter((e) => e.re.test(text)).map((e) => e.label);

  const interests: string[] = [];
  const has = (re: RegExp) => re.test(text);
  if (has(/\b(llms?|ai|machine learning|deep learning|agentic|rag|nlp)\b/i)) interests.push("AI/ML");
  if (has(/developer tool|code intelligence|\bmcp\b|\bsdk\b|devtools/i)) interests.push("Developer Tools");
  if (has(/open[- ]source|pull request|\bPR #/i)) interests.push("Open Source");
  if (has(/bioengineer|biomedical|health|medical|clinical/i)) interests.push("HealthTech");
  if (has(/bioengineer|biotech|genomic|synthetic bio/i)) interests.push("BioTech");
  if (has(/fintech|payments|banking|trading/i)) interests.push("FinTech");

  const roles: string[] = [];
  if (has(/software|engineer|developer/i)) roles.push("Software Engineering");
  if (has(/\b(ai|ml|llms?|machine learning)\b/i)) roles.push("AI/ML Engineering");
  if (has(/backend|fastapi|node\.js|express|django/i)) roles.push("Backend");
  if (has(/developer tool|code intelligence|\bmcp\b/i)) roles.push("Developer Tools");

  return {
    name,
    email,
    headline,
    school,
    degree,
    gradYear,
    hometown: "",
    companies: [...new Set(companies)].slice(0, 8),
    skills: [...skillSet.values()].slice(0, 60),
    projects: [...new Set(projects)].slice(0, 10),
    extras,
    interests,
    roles,
    bullets: bullets.filter((b) => b.text.length > 25),
    links: links.filter((l) => /^https?:/.test(l)),
    prefs: { stages: [], cities: [] },
  };
}

/** Short degree for prose: "B.Tech, Bioengineering + Artificial Intelligence" -> "B.Tech (Bioengineering + AI)". */
export function degreeShort(degree: string): string {
  const kind = degree.match(/B\.?\s?Tech|B\.E\.|B\.?Sc|M\.?Tech|M\.?Sc|MBA|BBA|B\.?Des|Dual Degree|Ph\.?D/i)?.[0] ?? "";
  const field = (degree.split(/,| in /)[1] ?? "").replace(/Artificial Intelligence/i, "AI").trim();
  if (kind && field) return `${kind} (${field})`;
  return kind || degree;
}
