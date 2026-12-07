# Overlap — cold emails that start from common ground

A cold-emailing tool for students reaching out to **Indian startup founders**. Upload a CV, see founders ranked by what you genuinely share with them, review short emails where **every claim traces back to a source**, send a test to yourself, and track the pipeline.

Built for the Proofr founding full-stack assignment. **Test mode is locked: no founder is ever emailed.**

**Live:** https://keshav9926.github.io/overlap/ (static build; run locally for the full server-side Email Lab)

## The flow

| Step | What happens |
|---|---|
| **01 You** | Drop a PDF CV (or click *Try the demo profile*). It is parsed **in the browser** with pdf.js and never uploaded. The tool extracts school, degree, companies, projects, skills, interests and quotable CV lines as editable chips, then asks a few questions a CV can't answer (hometown, roles, sectors, outside work). |
| **02 People** | 86 founders across 39 hand-picked Indian startups, ranked by an **explainable score**: same campus or IIT network, hometown, shared employer, shared hobbies, CV work that matches the startup's tags, sector interest, stack overlap, technical-founder fit. Each profile shows a **Venn** (you / overlap / them), the score breakdown, background with source links, and email confidence. |
| **03 Write** | A ~90-word draft assembled from sourced segments: the hook is your strongest overlap, the proof is your **actual CV line**, then a specific ask. Three tones; cycle hooks. A **Truth Check** flags any name or number in your edits that isn't in your CV or the founder's public profile. "at Google" must match a real school or employer, not just a word in a bullet. Send opens Gmail addressed **to you**. |
| **04 Track** | Pipeline board (Shortlisted → Drafted → Sent → Replied → Call → Closed), notes, an automatic **follow-up due** flag after 4 days with a one-click bump, reply rate, and CSV export. |
| **Data** | The database with sources, the founder-email method with live numbers, cost per 1,000, and an **Email Lab** that runs the method on any domain. |

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
node scripts/check.ts  # self-check: parser, ranking, composer, truth check, email patterns (Node 22.18+)
```

To regenerate founder-email evidence (optional; results are committed in `data/emails.json`):

```bash
GITHUB_TOKEN=$(gh auth token) node scripts/find-emails.ts   # token read from env at run time, never stored
```

No API keys are required. Nothing is stored server-side.

## Architecture

```
Browser (Next.js client)                         Server (one route)
───────────────────────────────                  ─────────────────────────────
pdf.js  → lib/parse-cv.ts  (facts)               /api/email-lab
lib/match.ts     (explainable ranking)             lib/mx.ts     MX via DNS, DoH fallback
lib/compose.ts   (sourced segments → email)        lib/email.ts  own-site crawl (robots.txt),
lib/truth-check.ts (claim ledger)                                pattern inference, candidates
localStorage (profile + pipeline)
data/startups.json  (39 startups, 86 founders, sources)
data/emails.json    (pattern, MX, evidence, confidence; addresses masked)
```

- **Why no LLM?** The brief asks for true, personal emails at zero cost. Templates filled only with sourced facts are true by construction, and the Truth Check guards anything the user edits. An LLM could polish tone later, but it must never be the source of facts.
- **Why localStorage?** One user, a few dozen contacts. A database would add cost and a privacy surface for no benefit at this scale.

## Founder-email method (`scripts/find-emails.ts`)

1. **MX lookup:** does the domain take mail, and who hosts it (Google Workspace, Microsoft 365, Zoho…)?
2. **Company's own pages** (home, contact, about, careers, privacy, terms), with robots.txt honoured. Indian sites must publish a Grievance Officer contact (SPDI Rules 2011 r.5(9), and DPDP Rules 2025 r.9 from 2027), and those often reveal `name@domain`. Single-word addresses are ignored unless they match a known name (`sanjana@` and `helpline@` look the same otherwise).
3. **Public GitHub commits** in the startup's org: the author name plus author email give the exact pattern.
4. **Infer + rank:** weighted votes across patterns, falling back to the common founder pattern `{first}@`.
5. **Verify:** Gravatar (SHA-256) as a free existence signal. In production this would be one verifier call per founder; SMTP probing needs port 25, which Vercel and most ISPs block.

Result on this database: **3 exact public addresses, 44 high, 37 medium, 2 low; MX present on 38 of 39 domains.**

## Ethics and limits

- Respect each site's terms: only the company's own pages are fetched (robots.txt honoured), plus the public GitHub API. No LinkedIn scraping.
- Addresses are masked in the UI **and in the committed data**. This is a tool for a few careful emails, not a contact list.
- The parser is heuristic. Unusual CV layouts may need a few chip edits, which take one click.
- The Truth Check matches names and numbers. It can't catch a paraphrased exaggeration ("led the team").
