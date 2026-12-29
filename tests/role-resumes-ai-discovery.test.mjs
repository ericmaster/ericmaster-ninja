// Spec: docs/specs/resume-positioning.md
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeInlineScripts, isStrictJsonLdAttrs } from "../scripts/check-csp-hashes.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const roleRegistry = JSON.parse(read("src/data/role-resumes.json"));

const FORBIDDEN = [
  /\bvibe coding\b/i,
  /\blanggraph\b/i,
  /transitioning to agentic ops/i,
  /Agentic RAG Interfaces/i,
  /CMP\s*1002/i,
  /sub-50ms/i,
  /\bCT\s*111\b/i,
];

const EXPECTED_EMPLOYERS = [
  "Nimblersoft",
  "Independent Developer / Contractor",
  "REDSpace",
  "Taoti",
  "Nimblersoft",
  "Devsu",
  "Oshyn Inc.",
];

async function loadSchemaModule() {
  const schemaSrc = read("src/lib/resumeSchema.ts").replace(
    'import { SITE_URL } from "./siteConfig";',
    'const SITE_URL = "https://ericmaster.ninja";'
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(stripTypeScriptTypes(schemaSrc)).toString("base64")
  );
}

describe("role-specific resumes and AI discoverability", () => {
  it("defines 5 role variants with clean filenames, valid data, and <=2-page asymmetric 2-column PDFs", () => {
    assert.equal(roleRegistry.length, 5);
    const seenSlugs = new Set();

    for (const item of roleRegistry) {
      assert.ok(!seenSlugs.has(item.slug), `duplicate slug ${item.slug}`);
      seenSlugs.add(item.slug);
      assert.doesNotMatch(basename(item.pdfPath), /resume/i, "role PDF filename must not contain 'resume'");

      const dataPath = join(root, item.dataPath);
      assert.ok(existsSync(dataPath), `missing data file ${item.dataPath}`);
      const data = JSON.parse(readFileSync(dataPath, "utf8"));
      assert.equal(data.basics.headline, item.targetRole);

      const blob = JSON.stringify(data);
      for (const re of FORBIDDEN) {
        assert.equal(re.test(blob), false, `${item.slug} must not match ${re}`);
      }

      const pdfPath = join(root, "public", item.pdfPath.replace(/^\//, ""));
      assert.ok(existsSync(pdfPath), `missing PDF ${pdfPath}`);

      const info = spawnSync("pdfinfo", [pdfPath], { encoding: "utf8" });
      assert.equal(info.status, 0);
      const pages = Number((/^Pages:\s+(\d+)/m.exec(info.stdout) || [])[1] || 0);
      assert.ok(pages >= 1 && pages <= 2, `${item.slug} PDF must be <=2 pages (got ${pages})`);
      assert.match(info.stdout, /^Tagged:\s+yes/m);
      assert.match(info.stdout, /^Author:\s+Eric Aguayo$/m);
      assert.match(info.stdout, new RegExp(`^Subject:.*${item.jsonResumeUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "m"));
      assert.match(info.stdout, /^Keywords:\s+.+/m);

      // Verify CI-safe embedded resume.json via poppler pdfdetach
      const listRes = spawnSync("pdfdetach", ["-list", pdfPath], { encoding: "utf8" });
      assert.equal(listRes.status, 0);
      assert.match(listRes.stdout, /1:\s*resume\.json/);
      const tmp = mkdtempSync(join(tmpdir(), "pdfdetach-test-"));
      try {
        const outJson = join(tmp, "resume.json");
        const saveRes = spawnSync("pdfdetach", ["-save", "1", "-o", outJson, pdfPath], { encoding: "utf8" });
        assert.equal(saveRes.status, 0);
        const embedded = JSON.parse(readFileSync(outJson, "utf8"));
        assert.match(embedded.$schema, /jsonresume\/resume-schema\/v1\.0\.0/);
        assert.equal(embedded.basics.name, "Eric Aguayo");
        assert.equal(embedded.basics.label, item.targetRole);
        assert.equal(embedded.work.length, 7);
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }

      const textRes = spawnSync("pdftotext", ["-layout", pdfPath, "-"], { encoding: "utf8" });
      assert.equal(textRes.status, 0);
      let lastIdx = -1;
      for (const emp of EXPECTED_EMPLOYERS) {
        const idx = textRes.stdout.indexOf(emp, lastIdx + 1);
        assert.ok(idx > lastIdx, `${item.slug} PDF employer order broken at ${emp}`);
        lastIdx = idx;
      }
      assert.ok(textRes.stdout.includes("me@ericmaster.ninja"));
    }
  });

  it("enforces strict HTML5 tokenizer JSON-LD exemption without CSP bypass vectors", () => {
    assert.equal(isStrictJsonLdAttrs(' type="application/ld+json"'), true);
    assert.equal(isStrictJsonLdAttrs(" type='application/ld+json'"), true);
    assert.equal(isStrictJsonLdAttrs(' type=application/ld+json'), true);
    assert.equal(isStrictJsonLdAttrs(' type="module"'), false);
    assert.equal(isStrictJsonLdAttrs(' type="text/javascript"'), false);
    assert.equal(isStrictJsonLdAttrs(""), false);
    assert.equal(isStrictJsonLdAttrs(' data-type="application/ld+json"'), false);
    assert.equal(isStrictJsonLdAttrs(' type="application/ld+json" onload="alert(1)"'), false);
    assert.equal(isStrictJsonLdAttrs(' type="application/ld+json" type="text/javascript"'), false);

    // Valid JSON-LD exempt
    const valid = analyzeInlineScripts('<script type="application/ld+json">{"@type":"Person"}</script>');
    assert.equal(valid.executableScripts.length, 0);
    assert.equal(valid.invalidJsonLd.length, 0);

    // Malformed JSON-LD fails
    const badJson = analyzeInlineScripts('<script type="application/ld+json">{bad json}</script>');
    assert.equal(badJson.invalidJsonLd.length, 1);

    // Bypass vectors MUST be caught as executable scripts
    assert.equal(analyzeInlineScripts('<script data-src="x">alert(1)</script>').executableScripts.length, 1);
    assert.equal(analyzeInlineScripts('<script title="src=x">alert(1)</script>').executableScripts.length, 1);
    assert.equal(analyzeInlineScripts('<script data-type="application/ld+json">alert(1)</script>').executableScripts.length, 1);
    assert.equal(analyzeInlineScripts('<script data-x=">">alert(1)</script>').executableScripts.length, 1);
    assert.equal(analyzeInlineScripts('<script>alert(1)</script >').executableScripts.length, 1);
    assert.equal(analyzeInlineScripts('<script type="application/ld+json" onload="x()">{"a":1}</script>').executableScripts.length, 1);

    // HTML comments containing <script> must be ignored
    const commented = analyzeInlineScripts('<!-- <script>alert(1)</script> -->');
    assert.equal(commented.executableScripts.length, 0);
    assert.equal(commented.invalidJsonLd.length, 0);
  });

  it("sanitizes URLs, HTML summaries, inline spacing, JSON-LD, and JSON Resume v1.0.0 data", async () => {
    const mod = await loadSchemaModule();

    // safeUrl
    assert.equal(mod.safeUrl("https://ericmaster.ninja"), "https://ericmaster.ninja");
    assert.equal(mod.safeUrl("mailto:me@ericmaster.ninja"), "mailto:me@ericmaster.ninja");
    assert.equal(mod.safeUrl("/pdfs/resume.pdf"), "/pdfs/resume.pdf");
    assert.equal(mod.safeUrl("javascript:alert(1)"), "");
    assert.equal(mod.safeUrl("data:text/html,<script>alert(1)</script>"), "");
    assert.equal(mod.safeUrl("//evil.example/payload"), "");

    // sanitizeSummaryHtml
    const dirty =
      '<p>Hello <strong>World</strong> <code>(x)</code></p><img src=x onerror=alert(1)><svg onload=alert(1)></svg><iframe></iframe><a href="javascript:alert(1)">bad</a><a href="https://ericmaster.ninja" onclick="x()">ok</a>';
    const clean = mod.sanitizeSummaryHtml(dirty);
    assert.doesNotMatch(clean, /<img|<svg|<iframe|onerror|onload|onclick|javascript:/i);
    assert.match(clean, /<strong>World<\/strong>/);
    assert.match(clean, /<code>\(x\)<\/code>/);
    assert.match(clean, /<a href="https:\/\/ericmaster\.ninja"/);

    // stripHtml inline spacing
    assert.equal(mod.stripHtml("<p>Tooling (<code>agent-fabric</code> in Go) and <code>cogr.edu</code>.</p>"), "Tooling (agent-fabric in Go) and cogr.edu.");

    // parseDateRange with YYYY-MM
    assert.deepEqual(mod.parseDateRange("2025-02 – 2026-01"), { startDate: "2025-02", endDate: "2026-01" });

    // XSS-safe JSON-LD
    const serialized = mod.serializeJsonLd({ evil: "</script><script>alert(1)</script>&\u2028" });
    assert.doesNotMatch(serialized, /<\/script/i);
    assert.doesNotMatch(serialized, /[<>]/);
    assert.match(serialized, /\\u003c/);
    assert.match(serialized, /\\u2028/);

    const sample = JSON.parse(read("src/data/resume.json"));
    const jr = mod.toJsonResume(sample, {
      canonical: "https://ericmaster.ninja/resume/",
      pdfUrl: "https://ericmaster.ninja/pdfs/resume.pdf",
      lang: "en",
    });
    assert.match(jr.$schema, /jsonresume\/resume-schema\/v1\.0\.0/);
    assert.equal(jr.basics.name, "Eric Aguayo");
    assert.ok(Array.isArray(jr.work) && jr.work.length === 7);
    assert.equal(jr.work[0].startDate, "2025-02");
    assert.equal(jr.work[0].endDate, undefined);
    assert.ok(jr.work[0].highlights.length >= 4);

    // knowsAbout includes AI/Governance & alumniOf is deduplicated
    const ld = mod.toPersonProfileJsonLd(sample, {
      pageUrl: "https://ericmaster.ninja/resume/",
      jsonResumeUrl: "https://ericmaster.ninja/resume.json",
      pdfUrl: "https://ericmaster.ninja/pdfs/resume.pdf",
      lang: "en",
    });
    assert.equal(ld.mainEntity.alumniOf.length, 1);
    assert.ok(ld.mainEntity.knowsAbout.some((k) => /AI Governance|Agentic/i.test(k)));
  });

  it("embeds resume.json and clean metadata in canonical EN/ES and unlisted PDFs without leaking unlisted paths", () => {
    const checks = [
      { file: "public/pdfs/resume.pdf", isPublic: true, jsonUrl: "https://ericmaster.ninja/resume.json" },
      { file: "public/pdfs/resume-es.pdf", isPublic: true, jsonUrl: "https://ericmaster.ninja/es/resume.json" },
      { file: "public/pdfs/eric-aguayo-senior-consultant-software-engineer.pdf", isPublic: false },
    ];
    for (const c of checks) {
      const pdfPath = join(root, c.file);
      const info = spawnSync("pdfinfo", [pdfPath], { encoding: "utf8" });
      assert.equal(info.status, 0);
      const pages = Number((/^Pages:\s+(\d+)/m.exec(info.stdout) || [])[1] || 0);
      assert.ok(pages >= 1 && pages <= 2, `${c.file} PDF must be <=2 pages (got ${pages})`);
      assert.match(info.stdout, /^Tagged:\s+yes/m);
      assert.match(info.stdout, /^Author:\s+Eric Aguayo$/m);
      assert.match(info.stdout, /^Keywords:\s+.+/m);
      if (c.isPublic) {
        assert.ok(info.stdout.includes(c.jsonUrl), `${c.file} Subject must include ${c.jsonUrl}`);
      } else {
        assert.doesNotMatch(info.stdout, /\/llms\.txt|\/cv\//i, `${c.file} Subject must not leak /llms.txt or /cv/`);
      }

      const listRes = spawnSync("pdfdetach", ["-list", pdfPath], { encoding: "utf8" });
      assert.equal(listRes.status, 0);
      assert.match(listRes.stdout, /1:\s*resume\.json/);
      const tmp = mkdtempSync(join(tmpdir(), "pdfdetach-canon-"));
      try {
        const outJson = join(tmp, "resume.json");
        const saveRes = spawnSync("pdfdetach", ["-save", "1", "-o", outJson, pdfPath], { encoding: "utf8" });
        assert.equal(saveRes.status, 0);
        const embedded = JSON.parse(readFileSync(outJson, "utf8"));
        assert.equal(embedded.basics.name, "Eric Aguayo");
        assert.equal(embedded.work.length, 7);
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
  });

  it("keeps /cv/* completely hidden from human navigation and canonical resume UI", () => {
    const humanSources = [
      "src/components/Navigation.astro",
      "src/components/Footer.astro",
      "src/components/Header.astro",
      "src/pages/resume.astro",
      "src/pages/es/resume.astro",
      "src/pages/index.astro",
      "src/pages/es/index.astro",
    ];
    for (const file of humanSources) {
      const content = read(file);
      assert.doesNotMatch(content, /href=["']\/cv\//, `${file} must not expose visible /cv/ links`);
    }

    const robots = read("public/robots.txt");
    assert.match(robots, /^Allow:\s*\/$/m);
    assert.match(robots, /^Disallow:\s*\/unlisted\/$/m);
    assert.match(robots, /^Disallow:\s*\/es\/unlisted\/$/m);
    assert.doesNotMatch(robots, /Disallow:\s*\/cv\//m);
    assert.doesNotMatch(robots, /Disallow:\s*\/llms/m);
  });

  it("emits AI-discoverable built endpoints, localized ES resume, single h1, and clean sitemap", () => {
    const dist = join(root, "dist");
    if (!existsSync(dist)) return;

    const requiredDist = [
      "llms.txt",
      "llms-full.txt",
      "resume.json",
      "es/resume.json",
      "cv/index.json",
      ...roleRegistry.flatMap((r) => [`cv/${r.slug}/index.html`, `cv/${r.slug}.json`]),
    ];
    for (const rel of requiredDist) {
      assert.ok(existsSync(join(dist, rel)), `missing built artifact dist/${rel}`);
    }

    const llms = readFileSync(join(dist, "llms.txt"), "utf8");
    for (const r of roleRegistry) {
      assert.ok(llms.includes(`https://ericmaster.ninja${r.route}`), `llms.txt missing ${r.route}`);
      assert.ok(llms.includes(`https://ericmaster.ninja${r.pdfPath}`), `llms.txt missing ${r.pdfPath}`);
      assert.ok(llms.includes(`https://ericmaster.ninja${r.jsonResumeUrl}`), `llms.txt missing ${r.jsonResumeUrl}`);
    }

    const sitemapPath = join(dist, "sitemap-0.xml");
    assert.ok(existsSync(sitemapPath), "missing dist/sitemap-0.xml");
    const sitemap = readFileSync(sitemapPath, "utf8");
    assert.doesNotMatch(sitemap, /\/unlisted/);
    assert.doesNotMatch(sitemap, /\/content\//);
    assert.doesNotMatch(sitemap, /\/es\/content\//);
    assert.doesNotMatch(sitemap, /\/es\/cv\//);
    for (const r of roleRegistry) {
      assert.ok(sitemap.includes(`/cv/${r.slug}/`), `sitemap missing /cv/${r.slug}/`);
    }

    // Spanish resume localization + single <h1>
    const esResumeHtml = readFileSync(join(dist, "es/resume/index.html"), "utf8");
    assert.match(esResumeHtml, /Resumen Profesional/);
    assert.match(esResumeHtml, /Experiencia Laboral/);
    assert.match(esResumeHtml, /Educación/);
    assert.match(esResumeHtml, /Maestría en Inteligencia Artificial/);
    assert.equal((esResumeHtml.match(/<h1\b/gi) || []).length, 1, "es/resume must emit exactly one <h1>");

    const enResumeHtml = readFileSync(join(dist, "resume/index.html"), "utf8");
    assert.equal((enResumeHtml.match(/<h1\b/gi) || []).length, 1, "resume must emit exactly one <h1>");

    const humanBuiltPages = [
      "index.html",
      "es/index.html",
      "resume/index.html",
      "es/resume/index.html",
      "about/index.html",
      "work/index.html",
      "resources/index.html",
      "blog/index.html",
    ];
    for (const rel of humanBuiltPages) {
      const htmlPath = join(dist, rel);
      if (!existsSync(htmlPath)) continue;
      const html = readFileSync(htmlPath, "utf8");
      const visible = html
        .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<link\b[^>]*>/gi, "");
      assert.doesNotMatch(visible, /href=["'](?:https:\/\/ericmaster\.ninja)?\/cv\//i, `dist/${rel} leaks visible /cv/ link`);
    }
  });
});
