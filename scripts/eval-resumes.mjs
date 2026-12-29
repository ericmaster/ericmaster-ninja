#!/usr/bin/env node
/**
 * Multi-tool ATS, AI-screening & human-readability evaluation harness.
 *
 * NOTE: The 5 job-description fixtures under tests/fixtures/job-descriptions/
 * are internal role-differentiation benchmarks (not external third-party ATS vendor scores).
 *
 * Uses:
 *  1. Poppler (pdfinfo + pdftotext) — Tagged PDF, page limit, linear column order, contact extraction
 *  2. Python pypdf — independent PDF parser verification (text stream, headings, word count, garble ratio)
 *  3. Deterministic ATS & human-skim rubric — banned buzzwords, anachronisms, bullet length caps
 *  4. Python corpus-IDF TF-IDF cosine + exact required-skill matcher across 5 target JD fixtures
 *  5. Python jsonschema validation of built JSON Resume v1.0.0 endpoints & HTML JSON-LD blocks
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PDF_DIR = path.join(ROOT, "public/pdfs");
const DIST_DIR = path.join(ROOT, "dist");
const JD_DIR = path.join(ROOT, "tests/fixtures/job-descriptions");

const roleRegistry = JSON.parse(
  fs.readFileSync(path.join(ROOT, "src/data/role-resumes.json"), "utf8")
);
const unlistedRegistry = JSON.parse(
  fs.readFileSync(path.join(ROOT, "src/data/unlisted-resumes.json"), "utf8")
);

const resumeTargets = [
  { id: "canonical-en", pdf: "resume.pdf", data: "src/data/resume.json", lang: "en", kind: "canonical" },
  { id: "canonical-es", pdf: "resume-es.pdf", data: "src/data/resume.es.json", lang: "es", kind: "canonical" },
  ...roleRegistry.map((r) => ({
    id: r.slug,
    pdf: path.basename(r.pdfPath),
    data: r.dataPath,
    lang: r.lang || "en",
    kind: "role",
  })),
  ...unlistedRegistry.map((u) => ({
    id: `unlisted/${u.slug}`,
    pdf: path.basename(u.pdfPath),
    data: u.dataPath,
    lang: u.lang || "en",
    kind: "unlisted",
  })),
];

const EXPECTED_EMPLOYERS_EN = [
  "Nimblersoft",
  "Independent Developer / Contractor",
  "REDSpace",
  "Taoti",
  "Nimblersoft",
  "Devsu",
  "Oshyn Inc.",
];

const EXPECTED_EMPLOYERS_ES = [
  "Nimblersoft",
  "Desarrollador Independiente / Contratista",
  "REDSpace",
  "Taoti",
  "Nimblersoft",
  "Devsu",
  "Oshyn Inc.",
];

const FORBIDDEN_PATTERNS = [
  { label: "vibe-coding buzzword", re: /\bvibe coding\b/i },
  { label: "langgraph oversell", re: /\blanggraph\b/i },
  { label: "agentic-ops transition", re: /transitioning to agentic ops|en transici[oó]n (a|hacia)( ingeniero de)? agentic ops/i },
  { label: "in-progress masters", re: /m[aá]ster.*in progress|maestr[ií]a.*en curso/i },
  { label: "2014-2020 agentic RAG anachronism", re: /Agentic RAG Interfaces/i },
  { label: "unverified python course", re: /CMP\s*1002/i },
  { label: "unverified sub-50ms metric", re: /sub-50ms/i },
  { label: "internal CT 111 jargon", re: /\bCT\s*111\b/i },
];

const failures = [];
const report = { poppler: [], pypdf: [], rubric: [], jdMatrix: [], schema: [] };

// ── 1. Poppler Integrity Check ──────────────────────────────────────────────
for (const target of resumeTargets) {
  const pdfPath = path.join(PDF_DIR, target.pdf);
  const infoOut = execFileSync("pdfinfo", [pdfPath], { encoding: "utf8" });
  const pages = Number((/^Pages:\s+(\d+)/m.exec(infoOut) || [])[1] || 0);
  const tagged = (/^Tagged:\s+(\S+)/m.exec(infoOut) || [])[1] || "unknown";
  const text = execFileSync("pdftotext", ["-layout", pdfPath, "-"], { encoding: "utf8" });

  const employers = target.lang === "es" ? EXPECTED_EMPLOYERS_ES : EXPECTED_EMPLOYERS_EN;
  let lastIdx = -1;
  let linearOk = true;
  for (const emp of employers) {
    const idx = text.indexOf(emp, lastIdx + 1);
    if (idx <= lastIdx) {
      linearOk = false;
      failures.push(`[poppler] ${target.id}: employer order broken at "${emp}"`);
    }
    lastIdx = idx;
  }

  const hasEmail = text.includes("me@ericmaster.ninja");
  const hasGithub = /github\.com\/ericmaster/i.test(text);
  const hasLinkedin = /linkedin\.com\/in\/eric-aguayo/i.test(text);
  const hasAuthor = /^Author:\s+Eric Aguayo$/m.test(infoOut);
  const subjectMatch = /^Subject:\s+(.+)$/m.exec(infoOut);
  const hasKeywords = /^Keywords:\s+.+$/m.test(infoOut);
  if (pages < 1 || pages > 2) failures.push(`[poppler] ${target.id}: pages=${pages} (must be 1-2)`);
  if (tagged !== "yes") failures.push(`[poppler] ${target.id}: Tagged=${tagged} (expected yes)`);
  if (!hasEmail || !hasGithub || !hasLinkedin) {
    failures.push(`[poppler] ${target.id}: missing explicit contact info (email=${hasEmail}, gh=${hasGithub}, li=${hasLinkedin})`);
  }
  if (!hasAuthor || !subjectMatch || !hasKeywords) {
    failures.push(`[poppler] ${target.id}: missing PDF Info metadata (author=${hasAuthor}, subject=${Boolean(subjectMatch)}, keywords=${hasKeywords})`);
  }
  if (target.kind === "unlisted" && subjectMatch && /\/llms\.txt|\/cv\//i.test(subjectMatch[1])) {
    failures.push(`[poppler] ${target.id}: unlisted PDF Subject must not leak /llms.txt or /cv/`);
  }

  report.poppler.push({ id: target.id, pages, tagged, linearOk, hasEmail, hasGithub, hasLinkedin, hasMeta: hasAuthor && Boolean(subjectMatch) && hasKeywords });
}

// ── 2. Deterministic Rubric Check (JSON + extracted PDF text) ───────────────
for (const target of resumeTargets) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, target.data), "utf8"));
  const pdfPath = path.join(PDF_DIR, target.pdf);
  const text = execFileSync("pdftotext", [pdfPath, "-"], { encoding: "utf8" });
  const rawBlob = JSON.stringify(data) + "\n" + text;

  const badHits = [];
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(rawBlob)) {
      badHits.push(rule.label);
      failures.push(`[rubric] ${target.id}: forbidden pattern matched (${rule.label})`);
    }
  }

  const bulletLengths = [];
  for (const job of data.experience || []) {
    const matches = [...(job.summary || "").matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
    for (const m of matches) {
      const clean = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      bulletLengths.push(clean.split(/\s+/).length);
    }
  }
  const avgBulletWords = bulletLengths.length
    ? Math.round((bulletLengths.reduce((a, b) => a + b, 0) / bulletLengths.length) * 10) / 10
    : 0;
  const maxBulletWords = bulletLengths.length ? Math.max(...bulletLengths) : 0;
  if (avgBulletWords > 32) {
    failures.push(`[rubric] ${target.id}: avgBulletWords=${avgBulletWords} too verbose (>32)`);
  }
  if (maxBulletWords > 42) {
    failures.push(`[rubric] ${target.id}: maxBulletWords=${maxBulletWords} exceeds 42-word bullet cap`);
  }

  report.rubric.push({
    id: target.id,
    bullets: bulletLengths.length,
    avgBulletWords,
    maxBulletWords,
    badHits,
  });
}

// ── 3. Python pypdf + Corpus TF-IDF Multi-JD Matcher + jsonschema ───────────
const pyScript = `
import json, math, os, re, sys
from collections import Counter
from pypdf import PdfReader
import jsonschema

ROOT = sys.argv[1]
TARGETS = json.loads(sys.argv[2])
PDF_DIR = os.path.join(ROOT, "public/pdfs")
JD_DIR = os.path.join(ROOT, "tests/fixtures/job-descriptions")
DIST_DIR = os.path.join(ROOT, "dist")

STOP = {
    "the","and","for","with","from","that","this","into","your","our","are","will",
    "have","has","not","but","all","can","you","more","than","over","who","what",
    "where","when","how","role","core","responsibilities","required","skills",
    "looking","hiring","need","seek","we","to","in","of","on","as","by","at","an","a","or"
}

def tokenize(txt):
    return [w for w in re.findall(r"[a-z0-9][a-z0-9+#._/-]*", txt.lower()) if len(w) > 1 and w not in STOP]

def norm_ws(s):
    s = re.sub(r"<[^>]+>", "", s)
    s = s.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&#39;", "'")
    s = re.sub(r"\\s+", " ", s).strip().lower()
    # pypdf inserts a space when a hyphenated token wraps across PDF lines (e.g. "fail-\\nclosed")
    return re.sub(r"-\\s+", "-", s)

pypdf_rows = []
embedded_results = []
texts = {}
for t in TARGETS:
    path = os.path.join(PDF_DIR, t["pdf"])
    data = json.load(open(os.path.join(ROOT, t["data"]), encoding="utf-8"))
    reader = PdfReader(path)
    full = "\\n".join((p.extract_text() or "") for p in reader.pages)
    texts[t["id"]] = full
    words = full.split()
    printable_ratio = sum(1 for ch in full if ch.isprintable() or ch in "\\n\\r\\t") / max(len(full), 1)
    if t["lang"] == "es":
        headings = ["RESUMEN PROFESIONAL", "HABILIDADES TÉCNICAS", "EXPERIENCIA LABORAL", "EDUCACIÓN"]
        emps = ["Nimblersoft", "Desarrollador Independiente / Contratista", "REDSpace", "Taoti", "Nimblersoft", "Devsu", "Oshyn Inc."]
    else:
        headings = ["PROFESSIONAL SUMMARY", "TECHNICAL SKILLS", "WORK EXPERIENCE", "EDUCATION"]
        emps = ["Nimblersoft", "Independent Developer / Contractor", "REDSpace", "Taoti", "Nimblersoft", "Devsu", "Oshyn Inc."]
    missing_h = [h for h in headings if h.lower() not in full.lower()]

    # Verify strict chronological employer order in pypdf stream
    emp_pos = -1
    stream_linear = True
    for emp in emps:
        idx = full.find(emp, emp_pos + 1)
        if idx <= emp_pos:
            stream_linear = False
            break
        emp_pos = idx

    # Verify every experience bullet appears contiguously without sidebar interleaving
    full_norm = norm_ws(full)
    broken_bullets = 0
    for job in data.get("experience", []):
        for m in re.finditer(r"<li[^>]*>([\\s\\S]*?)</li>", job.get("summary", ""), re.I):
            b_norm = norm_ws(m.group(1))
            if b_norm and b_norm not in full_norm:
                broken_bullets += 1

    # Check embedded resume.json attachment
    att_keys = list(reader.attachments.keys()) if hasattr(reader, "attachments") else []
    has_att = "resume.json" in att_keys
    att_bytes = reader.attachments["resume.json"][0] if has_att else None
    embedded_results.append({
        "id": t["id"],
        "hasAttachment": has_att,
        "bytes": len(att_bytes) if att_bytes else 0,
        "raw": att_bytes.decode("utf-8") if att_bytes else None,
    })

    pypdf_rows.append({
        "id": t["id"],
        "pages": len(reader.pages),
        "words": len(words),
        "printableRatio": round(printable_ratio, 4),
        "hasEmail": "me@ericmaster.ninja" in full,
        "missingHeadings": missing_h,
        "streamLinear": stream_linear,
        "brokenBullets": broken_bullets,
    })

# Build standard corpus IDF across all EN resumes + all JD fixtures
jd_files = sorted(f for f in os.listdir(JD_DIR) if f.endswith(".txt"))
jd_texts = {jf[:-4]: open(os.path.join(JD_DIR, jf), encoding="utf-8").read() for jf in jd_files}
en_ids = [t["id"] for t in TARGETS if t["kind"] in ("canonical", "role") and t["lang"] == "en"]
corpus_docs = [tokenize(texts[rid]) for rid in en_ids] + [tokenize(txt) for txt in jd_texts.values()]
N = len(corpus_docs)
df = Counter()
for doc in corpus_docs:
    for term in set(doc):
        df[term] += 1
idf = {term: math.log((N + 1) / (count + 1)) + 1.0 for term, count in df.items()}

def tfidf_cosine(doc_a, doc_b):
    ca, cb = Counter(tokenize(doc_a)), Counter(tokenize(doc_b))
    va = {t: (1.0 + math.log(c)) * idf.get(t, 1.0) for t, c in ca.items()}
    vb = {t: (1.0 + math.log(c)) * idf.get(t, 1.0) for t, c in cb.items()}
    dot = sum(va[t] * vb.get(t, 0.0) for t in va)
    na = math.sqrt(sum(v*v for v in va.values()))
    nb = math.sqrt(sum(v*v for v in vb.values()))
    return round((dot / (na * nb)) * 100, 1) if na and nb else 0.0

def parse_required_skills(jd_text):
    m = re.search(r"Required Skills:\\s*(.+)", jd_text, re.S)
    if not m:
        return []
    raw = m.group(1).strip().rstrip(".")
    return [s.strip() for s in raw.split(",") if s.strip()]

def skill_hit_pct(resume_text, required):
    low = resume_text.lower()
    norm = re.sub(r"[\\s/,-]+", " ", low)
    hits, misses = [], []
    for skill in required:
        s_low = skill.lower()
        s_norm = re.sub(r"[\\s/,-]+", " ", s_low)
        if s_low in low or s_norm in norm:
            hits.append(skill)
        else:
            misses.append(skill)
    pct = round(100 * len(hits) / max(len(required), 1), 1)
    return pct, misses

jd_matrix = []
for jd_id, jd_text in jd_texts.items():
    req = parse_required_skills(jd_text)
    scores = {}
    for rid in en_ids:
        pct, misses = skill_hit_pct(texts[rid], req)
        cos = tfidf_cosine(texts[rid], jd_text)
        scores[rid] = {"exactPct": pct, "cosine": cos, "misses": misses}
    jd_matrix.append({"jd": jd_id, "requiredCount": len(req), "scores": scores})

# Stricter JSON Resume v1.0.0 structural validation (ISO-8601 dates + URI format)
ISO_DATE = r"^\\d{4}(-\\d{2}(-\\d{2})?)?$"
URI_RE = r"^https?://"
RESUME_SCHEMA = {
    "type": "object",
    "required": ["$schema", "basics", "work", "education", "skills", "languages", "projects", "meta"],
    "properties": {
        "$schema": {"type": "string", "pattern": URI_RE},
        "basics": {
            "type": "object",
            "required": ["name", "label", "email", "url", "summary", "profiles"],
            "properties": {
                "name": {"type": "string", "minLength": 1},
                "label": {"type": "string", "minLength": 1},
                "email": {"type": "string", "pattern": "@"},
                "url": {"type": "string", "pattern": URI_RE},
                "summary": {"type": "string", "minLength": 20},
                "profiles": {
                    "type": "array",
                    "minItems": 1,
                    "items": {
                        "type": "object",
                        "required": ["network", "url"],
                        "properties": {"url": {"type": "string", "pattern": URI_RE}},
                    },
                },
            },
        },
        "work": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["name", "position", "startDate", "summary", "highlights"],
                "properties": {
                    "startDate": {"type": "string", "pattern": ISO_DATE},
                    "endDate": {"type": "string", "pattern": ISO_DATE},
                    "url": {"type": "string", "pattern": URI_RE},
                },
            },
        },
        "education": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["institution", "area", "studyType"],
                "properties": {
                    "startDate": {"type": "string", "pattern": ISO_DATE},
                    "endDate": {"type": "string", "pattern": ISO_DATE},
                },
            },
        },
        "certificates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"date": {"type": "string", "pattern": ISO_DATE}},
            },
        },
        "skills": {"type": "array", "minItems": 1},
        "languages": {"type": "array", "minItems": 1},
        "projects": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["name", "description"],
                "properties": {
                    "startDate": {"type": "string", "pattern": ISO_DATE},
                    "endDate": {"type": "string", "pattern": ISO_DATE},
                    "url": {"type": "string", "pattern": URI_RE},
                },
            },
        },
        "meta": {
            "type": "object",
            "required": ["canonical", "pdfUrl", "lastModified"],
            "properties": {
                "canonical": {"type": "string", "pattern": URI_RE},
                "pdfUrl": {"type": "string", "pattern": URI_RE},
                "lastModified": {"type": "string", "pattern": ISO_DATE},
            },
        },
    },
}

schema_results = []
json_targets = [
    os.path.join(DIST_DIR, "resume.json"),
    os.path.join(DIST_DIR, "es/resume.json"),
] + [
    os.path.join(DIST_DIR, f"cv/{t['id']}.json")
    for t in TARGETS if t["kind"] == "role"
]
for jp in json_targets:
    rel = os.path.relpath(jp, DIST_DIR)
    if not os.path.exists(jp):
        schema_results.append({"file": rel, "ok": False, "error": "missing"})
        continue
    doc = json.load(open(jp, encoding="utf-8"))
    try:
        jsonschema.validate(doc, RESUME_SCHEMA)
        schema_results.append({"file": rel, "ok": True})
    except jsonschema.ValidationError as e:
        schema_results.append({"file": rel, "ok": False, "error": e.message})

html_targets = [
    os.path.join(DIST_DIR, "resume/index.html"),
    os.path.join(DIST_DIR, "es/resume/index.html"),
] + [
    os.path.join(DIST_DIR, f"cv/{t['id']}/index.html")
    for t in TARGETS if t["kind"] == "role"
]
for hp in html_targets:
    rel = os.path.relpath(hp, DIST_DIR)
    if not os.path.exists(hp):
        schema_results.append({"file": rel + " [JSON-LD]", "ok": False, "error": "missing HTML"})
        continue
    content = open(hp, encoding="utf-8").read()
    m = re.search(r'<script type="application/ld\\+json">([\\s\\S]*?)</script>', content)
    if not m:
        schema_results.append({"file": rel + " [JSON-LD]", "ok": False, "error": "no JSON-LD script"})
        continue
    try:
        obj = json.loads(m.group(1))
        me = obj.get("mainEntity", {})
        knows = " ".join(me.get("knowsAbout", []))
        ok_type = obj.get("@type") == "ProfilePage" and me.get("@type") == "Person"
        ok_ai = ("ai" in knows.lower() or "ia" in knows.lower())
        if not ok_type:
            schema_results.append({"file": rel + " [JSON-LD]", "ok": False, "error": "bad @type"})
        elif not ok_ai:
            schema_results.append({"file": rel + " [JSON-LD]", "ok": False, "error": "knowsAbout missing AI/IA entries"})
        else:
            schema_results.append({"file": rel + " [JSON-LD]", "ok": True})
    except Exception as e:
        schema_results.append({"file": rel + " [JSON-LD]", "ok": False, "error": str(e)})

for er in embedded_results:
    if not er["hasAttachment"] or not er["raw"]:
        schema_results.append({"file": f"pdf-attachment:{er['id']}/resume.json", "ok": False, "error": "missing resume.json attachment"})
        continue
    try:
        edoc = json.loads(er["raw"])
        jsonschema.validate(edoc, RESUME_SCHEMA)
        schema_results.append({"file": f"pdf-attachment:{er['id']}/resume.json", "ok": True})
    except Exception as e:
        schema_results.append({"file": f"pdf-attachment:{er['id']}/resume.json", "ok": False, "error": str(e)})

print(json.dumps({"pypdf": pypdf_rows, "jdMatrix": jd_matrix, "schema": schema_results}))
`;

const pyOut = execFileSync(
  "python3",
  ["-c", pyScript, ROOT, JSON.stringify(resumeTargets)],
  { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
);
const pyData = JSON.parse(pyOut);
report.pypdf = pyData.pypdf;
report.jdMatrix = pyData.jdMatrix;
report.schema = pyData.schema;

for (const row of pyData.pypdf) {
  if (row.pages > 2) failures.push(`[pypdf] ${row.id}: pages=${row.pages}`);
  if (!row.hasEmail) failures.push(`[pypdf] ${row.id}: missing email in extracted stream`);
  if (row.printableRatio < 0.99) failures.push(`[pypdf] ${row.id}: garbled text ratio=${row.printableRatio}`);
  if (row.missingHeadings.length) failures.push(`[pypdf] ${row.id}: missing headings ${row.missingHeadings.join(", ")}`);
  if (!row.streamLinear) failures.push(`[pypdf] ${row.id}: employer order broken in pypdf stream`);
  if (row.brokenBullets > 0) failures.push(`[pypdf] ${row.id}: ${row.brokenBullets} bullet(s) not contiguous in pypdf stream`);
  if (row.words < 500 || row.words > 1450) {
    failures.push(`[pypdf] ${row.id}: word count=${row.words} outside healthy 2-page range (500-1450)`);
  }
}

for (const jdRow of pyData.jdMatrix) {
  const targetScore = jdRow.scores[jdRow.jd];
  const canonScore = jdRow.scores["canonical-en"];
  if (!targetScore) {
    failures.push(`[jd] missing role variant for JD ${jdRow.jd}`);
    continue;
  }
  if (targetScore.exactPct < 75) {
    failures.push(`[jd] ${jdRow.jd}: exact skill match ${targetScore.exactPct}% < 75% (misses: ${targetScore.misses.join(", ")})`);
  }
  if (targetScore.exactPct < canonScore.exactPct && targetScore.cosine <= canonScore.cosine) {
    failures.push(`[jd] ${jdRow.jd}: variant (${targetScore.exactPct}%/${targetScore.cosine}) did not beat or tie canonical (${canonScore.exactPct}%/${canonScore.cosine})`);
  }
}

for (const s of pyData.schema) {
  if (!s.ok) failures.push(`[schema] ${s.file}: ${s.error}`);
}

// ── Pretty Print Report ─────────────────────────────────────────────────────
console.log("=== 1. Poppler PDF Integrity & Metadata ===");
for (const r of report.poppler) {
  console.log(`  ${r.id.padEnd(44)} pages=${r.pages} tagged=${r.tagged} linear=${r.linearOk} meta=${r.hasMeta} contact=${r.hasEmail && r.hasGithub && r.hasLinkedin}`);
}

console.log("\n=== 2. Independent pypdf Stream Integrity ===");
for (const r of report.pypdf) {
  console.log(`  ${r.id.padEnd(44)} words=${r.words} linear=${r.streamLinear} brokenBullets=${r.brokenBullets} printable=${r.printableRatio}`);
}

console.log("\n=== 3. ATS & Human-Skim Rubric ===");
for (const r of report.rubric) {
  console.log(`  ${r.id.padEnd(44)} bullets=${r.bullets} avgWords=${r.avgBulletWords} maxWords=${r.maxBulletWords} badHits=${r.badHits.length}`);
}

console.log("\n=== 4. Internal Role-Differentiation JD Benchmark (Corpus TF-IDF Cosine / Exact Skill %) ===");
console.log("  (Note: self-authored internal fixtures for role differentiation, not external ATS vendor scores.)");
for (const jd of report.jdMatrix) {
  const c = jd.scores["canonical-en"];
  const t = jd.scores[jd.jd];
  console.log(
    `  ${jd.jd.padEnd(36)} target=${t.exactPct}%/${t.cosine}  canonical=${c.exactPct}%/${c.cosine}  misses=[${t.misses.join(", ")}]`
  );
}

console.log("\n=== 5. JSON Resume (ISO/URI) & JSON-LD Validation ===");
const okCount = report.schema.filter((s) => s.ok).length;
console.log(`  Passed ${okCount}/${report.schema.length} schema & JSON-LD checks.`);

if (failures.length > 0) {
  console.error("\n❌ EVALUATION FAILURES:");
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}

console.log("\n✅ All multi-tool ATS, AI-screening, human-readability, and schema evaluations PASSED.");
