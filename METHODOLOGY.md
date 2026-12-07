# Overlap: Methodology

**Keshav Kakani** · B.Tech Bioengineering + AI, IIT Jodhpur ('28) · Proofr founding full-stack assignment · 7 December 2026

Tool: https://keshav9926.github.io/overlap/ · Code: https://github.com/keshav9926/overlap

---

## Approach

**The problem as I understood it.** Cold emails from students fail for two reasons: they go to the wrong person, and they say nothing specific, so they read as spam. Mapped's insight is that a shared connection (same school, same club) is what earns a reply. Building for **India** changes things in three ways. First, the network that matters is different: IIT/NIT/BITS alumni ties, hometown and state, open-source work, competitive programming. Second, founders are small in number and reachable, so the job is a short, careful list rather than a 20,000-person directory. Third, there is no Apollo-grade data for Indian founders, so data quality and honesty matter more than volume.

**What I built.** *Overlap*: cold emails that start from common ground. It has four steps (You → People → Write → Track) plus a Data page:

1. **You.** Upload a CV. It is parsed **in the browser** (pdf.js), so it never touches a server. The tool extracts school, degree, companies, projects, skills, interests and the actual CV lines that can be quoted, all as editable chips. Then it asks four questions a CV can't answer: where you grew up, roles you want, sectors you care about, and life outside work.
2. **People.** 86 founders across 39 startups, ranked by a score made **only of reasons a human can read**. Each profile shows a **Venn diagram** (you / overlap / them), the score breakdown, the founder's background with source links, and how confident we are in their email.
3. **Write.** A ~90-word email assembled from **sourced segments**. A live **Truth Check** lists every name and number in the draft with where it came from, and flags anything that came from nowhere. Sending is test-only: it opens Gmail addressed to the user.
4. **Track.** A pipeline board with notes, an automatic follow-up flag after 4 days with a one-click bump, reply rate, and CSV export.

**From a minimal brief to a product.** I started from the evaluation criteria, not the feature list. "Does the flow run end to end on a real sample?" meant a **Try the demo profile** button, so a reviewer gets to a sent test email in under a minute. "Keep each email true and personal" became the product's core idea, not a footnote. The colour system encodes it: vermilion is *you*, cobalt is *them*, violet is *the overlap*. The same colours run through the Venn, the reason chips and the claim highlights.

## Data sourcing

**What's in it:** 39 startups and 86 founders. Every founder record has source URLs, 54 founders have verified education, and every startup carries a note on anything uncertain.

**Sources.** Only public pages I'd be comfortable citing: company about and team pages, YC company pages, Wikipedia, public Crunchbase pages, and reputable press (TechCrunch, Inc42, YourStory, Economic Times, Entrepreneur India). **No LinkedIn scraping**, because it's against their terms. LinkedIn URLs appear only where a company's own site or a search result exposed them.

**Rule: never guess.** When sources disagreed, the field was left empty and the disagreement recorded:
- Juspay: CEG Guindy vs IIT Madras for one founder.
- Skyroot: one founder is called both CTO and COO on Skyroot's own site.
- Pixxel: the founders' BITS degree level is unclear.

Facts that changed recently are noted too: Portkey was acquired by Palo Alto Networks (May 2026), Setu by Pine Labs, and some co-founders have since left Qure.ai and SigTuple. Startups that started in India but now list a US HQ (Composio, TrueFoundry, SigNoz, Appsmith, Chatwoot) are kept and marked, because they hire engineers in India.

**How I chose them: places I'd actually want to work, given my CV.**

| Bucket | Why it's on my list | Examples |
|---|---|---|
| AI infrastructure and agents (20 tagged AI/ML) | My work is agentic systems, RAG and MCP servers, which is closest to their product | Sarvam AI, Composio, TrueFoundry, Portkey, Simplismart, Smallest.ai, Gnani.ai |
| Open-source devtools (11 OSS, 13 devtools) | I contribute to OSS (CNCF HAMi, DeepSource Globstar), and their engineering is public | Postman, Hasura, SigNoz, Keploy, Plane, Appsmith, ToolJet, Chatwoot, BrowserStack |
| Health and bio (10 HealthTech, 2 BioTech) | My degree is Bioengineering + AI | Qure.ai, Niramai, Tricog, SigTuple, 5C Network, Dozee, Eka Care, String Bio, Bugworks |
| Fintech, space, careers | Hard-engineering cultures, plus Proofr's own space | Razorpay, Zerodha, Juspay, Setu, Pixxel, Agnikul, Skyroot, Unstop, Apna |

Stages range from Seed (8) through Series A (8), B (11) and C+ (10) to bootstrapped (Zerodha), so the list isn't only famous names. Each startup has a one-line "why I'd work here" note, shown in the app as a *curator's note*.

**Process.** I ran three research passes in parallel (AI-assisted, see Tools) with a strict JSON schema and a "source URL for every fact" rule, then spot-checked and merged the results.

## Email-finding method

The pipeline is in `scripts/find-emails.ts`, and the live version is the **Email Lab** on the Data page. It is built from free, public, terms-compliant signals:

1. **MX lookup:** does the domain receive mail, and who hosts it? Native DNS was blocked on my network, so I added a DNS-over-HTTPS fallback (Cloudflare). Result: **38/39 domains have MX** (30 Google Workspace, 4 Microsoft 365, 1 Zoho, 2 behind security gateways). One domain has none, so its founders are marked low confidence.
2. **The company's own pages** (home, contact, about, careers, privacy, terms), with **robots.txt honoured**. *India-specific insight:* the SPDI Rules 2011, r.5(9) (and DPDP Rules 2025, r.9 from May 2027) require a published grievance or data contact. Privacy pages therefore often expose a real `name@domain`, which shows the pattern.
   - *A lesson from running it:* single-word addresses are ambiguous. `sanjana@` and `helpline@` have the same shape, and an early run "learned" `{first}@` from `curious@` and `cybersafe@`. Now a single word only counts if it matches a known name, and role words (grievance, vendor, escalations…) are rejected.
3. **Public GitHub commits** in the startup's org. Each commit has an author name and an author email, so `Karan Vaidya ↔ karan@…` shows the pattern **exactly**, with no guessing. This produced evidence on **20 of 39 domains** and found founders' own public addresses.
4. **Infer and rank:** weighted votes. A founder's own address counts 3, a name-verified commit 2, an unnamed two-part address 1. With no evidence, fall back to the most common founder pattern, `{first}@`.
5. **Check:**
   - **Gravatar** (SHA-256 hash, `?d=404`) is a free signal that an address really exists. It hit on 11 founders and promoted a candidate when it did.
   - **SMTP RCPT probing** needs outbound port 25. Vercel blocks it, as do DigitalOcean and most home ISPs; OVH VPS allows it. I chose not to probe from a home IP: it's unreliable on catch-all domains and burns IP reputation.

**Result on the real sample (86 founders):** 3 exact public addresses, **44 high**, 37 medium, 2 low.
- **Public:** the exact address was seen in a public source.
- **High:** the pattern was observed at that domain or Gravatar confirmed the address, and the domain has MX.
- **Medium:** common pattern plus MX.

Addresses are **masked in the UI and in the committed data**. The tool helps someone write a few careful emails; it isn't a contact list.

**Cost per 1,000 founders.**

| Approach | USD per 1,000 founders | Notes |
|---|---|---|
| This pipeline (DIY) | **≈ $0** | About 450 domains for 1,000 founders (~2.2 founders per startup). ~5 GitHub calls per domain stays well inside the free 5,000/hr authenticated limit. ~10 page fetches per domain. Runs in ~15 min on a laptop. |
| **Recommended: DIY + paid verifier** | **≈ $1–3** | Verify the top guess for each founder, and up to 3 guesses when there's no evidence (~1,500 checks). MillionVerifier is $0.45–1.78 per 1k and doesn't bill catch-all/unknown results. Reoon is ~$1.19 per 1k. |
| DIY + own SMTP probe | ≈ $0 + $4.54/mo VPS | OVH VPS allows port 25. Weak on catch-all domains, and there's reputation risk. |
| Hunter.io (finder) | $14.90–24.50 | Growth/Starter plans; misses are free. |
| Findymail | $19.80 | Charges only for verified results. |
| Apollo.io | $19.60–26.00 | Secondary-source pricing. |
| Snov.io | $19.80–39.00 | |

Prices were checked on 7 Dec 2026 from vendor pages where they were accessible. The hybrid approach is roughly **10× cheaper** than finder tools, because the pattern is cached per domain: every founder after the first at a startup costs only one verifier call.

## Matching and personalisation

**Ranking is explainable by design.** Each founder's score is a sum of reasons, and each reason has a label, *your* fact, *their* fact and a weight:

| Signal | Weight | Why |
|---|---|---|
| Same institute | +30 | The strongest warm opener for students in India |
| Shared past employer | +25 | Shared context, often shared people |
| Same hometown (city), or same state | +15 / +10 | Very personal in India; used only if their public bio states it |
| Same institute family (IIT↔IIT, NIT↔NIT) | +12 | A real but weaker network effect |
| Shared extracurricular (chess, CP, open source, E-Cell) | +8 | Human and memorable |
| CV work that evidences a startup tag (agents, MCP, RAG, observability…) | +7 each, up to 3 | Proof you can do their work |
| Sector you chose | +8 each, up to 2 | Intent |
| Technical founder, for engineering roles | +8 | The person who feels the hiring pain |
| Stack overlap | +3 each | Weak on its own, useful as a tiebreak |

The total passes through a saturating curve (`100·(1−e^(−raw/45))`), so scores stay readable without fake 100s. Personal reasons sort first, because they make better hooks.

**Keeping each email true.** The composer never generates free text about anyone. It assembles **segments**, and each one is tagged `you`, `them` or `template`:
- **Hook:** the strongest overlap, e.g. "…a student at IIT Jodhpur, and saw you're an IIT Bombay alum".
- **Proof:** **your actual CV line**, chosen because it best matches the startup's tags. It is quoted, lightly trimmed and never rewritten.
- **Why them:** built from the startup's real tags.
- **Ask:** one specific request: a 15-minute call about a named role.

Three tones (Crisp / Warm / Bold) and "lead with another overlap" give variety without inventing anything.

**Truth Check.** Users will edit, so the guard has to work on free text. It pulls every proper noun and number out of the draft and looks for a **whole-word** match in the user's facts or the founder's sources. It also knows that "interned *at* Google" is an **affiliation claim**: "Google" has to match a school, employer or project, and appearing inside "Google OAuth" in a CV bullet doesn't count. Unsourced claims are underlined in red, and a claim ledger shows the source of every other one. `scripts/check.ts` asserts that it flags "studied at Stanford, interned at Google for 6 months, led 12 people" while passing every generated draft.

## Tools and AI used

- **Claude Code (Claude Opus 5.5)** was my pair programmer throughout. I designed the product (the "common ground" idea, the Venn, the truth-first composer, the scoring signals, the email-evidence strategy) and directed the build; Claude wrote much of the code with me, and I reviewed and tested it.
- **AI-assisted research:** three parallel research agents compiled the startup and founder data under a strict schema ("source URL for every fact; leave it null if unsure"). A fourth checked current pricing for finders and verifiers, port-25 policies and the Indian grievance-officer rules, with citations. I spot-checked their output, kept their uncertainty notes, and reran the email pipeline twice after finding a false-positive bug.
- **Free and open-source tools:** pdf.js (CV parsing in the browser), the GitHub REST API (public commits), Cloudflare DNS-over-HTTPS (MX), Gravatar (existence signal), Gmail compose links (sending), GitHub Pages + Actions (hosting and CI: every push runs the self-check, then deploys).
- **No LLM at runtime.** A deliberate choice, explained under Limitations.

## Tech stack and architecture

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind v4, hosted free on GitHub Pages as a static export (the same code deploys to Vercel with the server route). The only extra dependency is `pdfjs-dist`.

```
Browser                                            Server (one route)
pdf.js → parse-cv.ts → Profile (editable)          POST /api/email-lab
match.ts  → ranked founders + reasons                 mx.ts     DNS → DoH fallback
compose.ts → sourced segments → draft                 email.ts  own-site crawl (robots.txt),
truth-check.ts → claim ledger                                   pattern votes → candidates
localStorage ← profile + pipeline                  scripts/find-emails.ts (offline, GitHub + Gravatar)
data/startups.json · data/emails.json (masked)     scripts/check.ts (self-check)
```

**Why this shape:**
- **Privacy:** the CV never leaves the browser, and pipeline state lives in localStorage. For one user and a few dozen contacts, a database would only add cost and a privacy surface.
- **Pure functions:** the logic (`parse-cv`, `match`, `compose`, `truth-check`) has no framework imports. It runs in the browser, in Node scripts and in tests unchanged, and a 40-line `scripts/check.ts` covers the important behaviour.
- **One server route** for what browsers can't do: DNS lookups and cross-origin page fetches. Hostnames are validated, so IPs and localhost are rejected.
- **Offline enrichment:** GitHub mining uses my token at run time (never stored) and writes evidence to JSON. The hosted app makes no authenticated calls.

## Costs

- **To run today: ₹0.** GitHub Pages (static), free public APIs, no LLM, no database. The CV is parsed on the user's device.
- **To refresh the database:** about 70 seconds and $0 for 39 domains on a laptop.
- **At scale (10,000 users, 5,000 founders):**
  - Enrichment: ≈ $5–15 per refresh with the DIY + verifier approach (see Email-finding method).
  - Hosting: still ₹0 on GitHub Pages for the static app, or a few dollars on Vercel Pro once the server route is needed.
  - Real sending needs Gmail OAuth (free; Google's verification process applies to sensitive scopes).
  - An optional LLM for tone polish: a small open model (Llama/Qwen class) costs fractions of a rupee per draft on a hosted inference API, or ₹0 locally via Ollama.

## Limitations and trade-offs

- **No LLM writing, on purpose.** Templates plus quoted CV lines are guaranteed true but less fluent than a model. I chose truth over polish. Next step: an optional local model (Ollama) rewrites tone only, and its output must pass the same Truth Check before it can be used.
- **The CV parser is heuristic.** It's tuned on common Indian CV layouts (section headers, bullets, date ranges). Exotic layouts may need a few chip edits. Scanned PDFs are detected and rejected with a clear message.
- **The Truth Check matches names and numbers.** It can't catch a paraphrased exaggeration like "led the team".
- **Sending is a Gmail compose link**, so the user sends from their own account. That's zero keys and zero abuse risk, but there's no scheduling or reply detection. Production would use Gmail OAuth with thread tracking.
- **Tracking is manual:** the user updates statuses. I skipped open-tracking pixels; they're unreliable (Apple Mail Privacy Protection) and feel invasive for a personal note.
- **Data gaps:** 32 of 86 founders have no verified education, and hometowns are mostly missing from public bios, so the hometown signal rarely fires. I'd rather leave a field empty than guess.
- **Email confidence is probabilistic.** "High" means strong evidence, not proof of delivery. Before any real send, verify with a paid verifier.
- **Cut for time:** Ollama polish, a daily send cap, a calendar hook for booked calls, and mobile polish.

## Beyond the product

**What I'd add to the reference workflow**
1. **Warm-path finder:** before writing cold, show whether someone in the user's college network (seniors, E-Cell, clubs) already works there. A warm intro beats the best cold email.
2. **"Why now" signals:** recent funding, a new product launch, an open role or a public GitHub issue the student could fix. The best email says "I fixed #2416 in your repo", and open-source work is a uniquely strong hook for engineers in India.
3. **Proof-of-work attachments:** a 60-second Loom or a one-page "what I'd build in my first 30 days" plan, generated from the user's own projects.
4. **Quality caps, not volume:** a daily limit (say 10), a "would you send this to a friend?" score, and follow-up cadences that stop after 2 bumps. Founders talk to each other, and spammy tools burn the whole student community.
5. **Reply coach:** when a founder replies, suggest next steps, prep questions for the call, and a thank-you template.

**How I'd engineer it to scale**
- **Data:** Postgres plus pgvector for founders, startups and evidence, with a nightly enrichment queue (one worker per domain, caching patterns per domain, a verifier abstraction so the vendor can be swapped on price). Founders can claim or opt out of their profile, which matters for DPDP compliance in 2027.
- **Ranking:** keep the explainable features, then learn their weights from outcomes (which reasons actually got replies) using logistic regression first and a GBM later. Every score stays decomposable.
- **Sending:** Gmail/Outlook OAuth, sends spread across working hours in IST, per-user rate limits, bounce handling, and reply detection through the Gmail API to update the tracker automatically.
- **Trust:** a provenance store, so every claim keeps its source URL and capture date, and stale facts (older than 12 months) are re-verified before they are used.

**Where I'd take it as founder or product owner**
- **Wedge:** students from tier-1 and tier-2 Indian colleges reaching out to startups. This is under-served, because Western tools have no Indian founder data and no feel for the IIT/NIT network effect.
- **Two-sided flywheel, a natural fit for Proofr:** every reply teaches us which founders are hiring and what they respond to. The same graph can run in reverse: let startups discover students whose *proven* overlap (work, OSS, campus) fits them. That is Proofr's B2B hiring business, fed by a B2C tool.
- **Monetisation:** free for students (distribution first); a college plan for placement cells and E-Cells; startups pay for verified, pre-matched candidate pipelines.
- **North-star metric:** replies that lead to a conversation, per email sent. It measures quality, not volume.

---
*Hours spent: ~5. Built 7 December 2026.*
