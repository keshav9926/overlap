// Self-check for the core logic. Run: node scripts/check.ts  (Node 22.18+ runs TS directly)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCV, normalizeSchool } from "../lib/parse-cv.ts";
import { rank } from "../lib/match.ts";
import { compose } from "../lib/compose.ts";
import { checkClaims, facts } from "../lib/truth-check.ts";
import { candidates, patternOf, guessPattern, mask } from "../lib/email.ts";
import type { Startup } from "../lib/types.ts";

const demo = JSON.parse(readFileSync(new URL("../data/demo-cv.json", import.meta.url), "utf8"));
const p = parseCV(demo.text, demo.links);

assert.equal(p.name, "Keshav Kakani");
assert.equal(p.school, "IIT Jodhpur");
assert.equal(p.gradYear, "2028");
assert.ok(p.skills.includes("Python") && p.skills.includes("MCP"), "skills");
assert.ok(p.companies.includes("UnitedTechlab"), `companies: ${p.companies}`);
assert.ok(p.projects.includes("First Impression"), `projects: ${p.projects}`);
assert.ok(p.extras.includes("Chess") && p.extras.includes("Open source"), "extras");
assert.ok(p.bullets.some((b) => b.text.includes("captioning")), "hyphenated wrap joined");
assert.equal(normalizeSchool("Indian Institute of Technology Bombay"), "IIT Bombay");
assert.equal(normalizeSchool("IIT Madras"), "IIT Madras");

const mk = (id: string, school: string, tags: string[]): Startup => ({
  id, name: id, domain: `${id}.com`, website: "", city: "Bengaluru", founded: 2020, stage: "Seed", sectors: ["AI/ML"], tags,
  oneLiner: "", whyMe: "", careersUrl: null, githubOrg: null, sources: ["https://example.com"], notes: null,
  founders: [{ id: `${id}-f`, name: `Asha ${id}`, role: "Co-founder & CTO", education: [{ school }], pastCompanies: ["Google"], highlights: [], sources: ["https://example.com"] }],
});
const ranked = rank(p, [mk("plain", "Stanford University", ["payments"]), mk("alum", "Indian Institute of Technology, Jodhpur", ["agents", "mcp"])]);
assert.equal(ranked[0].person.startup.id, "alum");
assert.equal(ranked[0].reasons[0].type, "school");

const d = compose(p, ranked[0], "crisp");
assert.ok(d.words <= 130, `too long: ${d.words}`);
assert.ok(d.body.includes("IIT Jodhpur") && d.body.startsWith("Hi Asha,"), d.body);
const f = facts(p, ranked[0].person);
assert.equal(checkClaims(d.body, f).filter((c) => c.src === "unverified").length, 0, JSON.stringify(checkClaims(d.body, f).filter((c) => c.src === "unverified")));
const bad = checkClaims(d.body + " I also studied at Stanford, interned at Google for 6 months and led 12 people.", f).filter((c) => c.src === "unverified").map((c) => c.text);
assert.ok(["Stanford", "Google", "6", "12"].every((x) => bad.includes(x)), `flags: ${bad}`);

assert.equal(candidates("Pratyush Kumar", "sarvam.ai")[0].email, "pratyush@sarvam.ai");
assert.equal(candidates("Pratyush Kumar", "sarvam.ai", "{first}.{last}")[0].email, "pratyush.kumar@sarvam.ai");
assert.equal(patternOf("rkumar", "Rahul Kumar"), "{f}{last}");
assert.equal(guessPattern("careers"), null);
assert.equal(mask("pratyush@sarvam.ai"), "p•••••@sarvam.ai");

console.log("ok —", ranked.length, "people ranked;", d.words, "words\n\n" + d.subject + "\n" + d.body);
