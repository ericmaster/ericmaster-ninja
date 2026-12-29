import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { stripTypeScriptTypes } from 'node:module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outputDir = path.join(rootDir, 'public/pdfs');
const SITE_URL = 'https://ericmaster.ninja';

fs.mkdirSync(outputDir, { recursive: true });

// Load shared JSON Resume converter directly from src/lib/resumeSchema.ts
// so embedded PDF `resume.json` stays strictly synchronized with web JSON endpoints.
async function loadResumeSchema() {
  const schemaSrc = fs
    .readFileSync(path.join(rootDir, 'src/lib/resumeSchema.ts'), 'utf8')
    .replace('import { SITE_URL } from "./siteConfig";', `const SITE_URL = "${SITE_URL}";`);
  return import(
    'data:text/javascript;base64,' +
      Buffer.from(stripTypeScriptTypes(schemaSrc)).toString('base64')
  );
}

const { toJsonResume } = await loadResumeSchema();

function findChrome() {
  const candidates = [
    'google-chrome',
    'chromium',
    'chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const bin of candidates) {
    try {
      execFileSync('which', [bin], { stdio: 'ignore' });
      return bin;
    } catch {
      // Continue searching
    }
  }
  return 'google-chrome';
}

const chromeBin = findChrome();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  const value = String(raw ?? '').trim();
  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value)) {
    return escapeHtml(value);
  }
  return '';
}

function displayUrl(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/$/, '');
}

const ALLOWED_TAGS = new Set(['p', 'ul', 'ol', 'li', 'strong', 'em', 'code', 'br', 'a']);

/**
 * Strict allowlist sanitizer for controlled experience summary HTML.
 * Strips comments, scripts, styles, unknown tags, and all attributes except validated href.
 */
function sanitizeSummaryHtml(html) {
  const cleaned = String(html ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script[\t\n\f\r /]*>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style[\t\n\f\r /]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  return cleaned.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (full, tagName, attrs) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (full.startsWith('</')) return `</${tag}>`;
    if (tag === 'br') return '<br />';
    if (tag === 'a') {
      const m = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(attrs);
      const raw = m ? (m[1] ?? m[2] ?? m[3] ?? '').replace(/&amp;/g, '&') : '';
      const valid = safeUrl(raw);
      return valid ? `<a href="${valid}">` : '<a>';
    }
    return `<${tag}>`;
  });
}

function renderAsymmetricResumeHtml(data, meta) {
  const lang = meta.lang || 'en';
  const isEs = lang === 'es';
  const labels = {
    summary: isEs ? 'Resumen Profesional' : 'Professional Summary',
    experience: isEs ? 'Experiencia Laboral' : 'Work Experience',
    projects: isEs ? 'Proyectos Seleccionados' : 'Selected Projects',
    skills: isEs ? 'Habilidades Técnicas' : 'Technical Skills',
    education: isEs ? 'Educación' : 'Education',
    certifications: isEs ? 'Certificaciones' : 'Certifications',
    languages: isEs ? 'Idiomas' : 'Languages',
    leadership: isEs ? 'Comunidad y Ponencias' : 'Community & Speaking',
  };

  const basics = data.basics || {};
  const contactLine1 = [
    basics.location ? escapeHtml(basics.location) : null,
    basics.phone ? escapeHtml(basics.phone) : null,
    basics.email && safeUrl(`mailto:${basics.email}`)
      ? `<a href="${safeUrl(`mailto:${basics.email}`)}">${escapeHtml(basics.email)}</a>`
      : null,
  ].filter(Boolean);

  const contactLine2 = [
    basics.website
      ? `<a href="${safeUrl(basics.website)}">${escapeHtml(displayUrl(basics.website))}</a>`
      : null,
    ...(data.profiles || []).map((p) => {
      const href = safeUrl(p.url);
      const label = displayUrl(p.url) || p.network;
      return href ? `<a href="${href}">${escapeHtml(label)}</a>` : escapeHtml(p.network);
    }),
    meta.isPublic && meta.jsonResumeUrl
      ? `<a href="${safeUrl(meta.jsonResumeUrl)}">JSON: ${escapeHtml(displayUrl(meta.jsonResumeUrl))}</a>`
      : null,
  ].filter(Boolean);

  const expItems = (data.experience || [])
    .map((job) => {
      return `
      <article class="item">
        <div class="item-header">
          <h3 class="item-title">${escapeHtml(job.position)}</h3>
          <span class="item-meta">${escapeHtml(job.date)}</span>
        </div>
        <p class="company-line">${escapeHtml(job.company)}${job.location ? `<span class="company-loc"> · ${escapeHtml(job.location)}</span>` : ''}</p>
        <div class="item-body">${sanitizeSummaryHtml(job.summary || '')}</div>
      </article>`;
    })
    .join('\n');

  const projectItems = (data.projects || [])
    .map((proj) => {
      const href = safeUrl(proj.url);
      const titleHtml = href
        ? `<a href="${href}">${escapeHtml(proj.name)}</a>`
        : escapeHtml(proj.name);
      const kw = (proj.keywords || []).map(escapeHtml).join(', ');
      const metaSpan = proj.date ? `<span class="proj-date">${escapeHtml(proj.date)}</span>` : '';
      return `
      <li class="proj-li">
        <div class="proj-header">
          <strong>${titleHtml}</strong>
          ${metaSpan}
        </div>
        <p class="proj-desc">${escapeHtml(proj.description)}${kw ? ` <em>(${kw})</em>` : ''}</p>
      </li>`;
    })
    .join('\n');

  const skillBlocks = (data.skills || [])
    .map((s) => {
      const kw = (s.keywords || []).map(escapeHtml).join(', ');
      return `
      <div class="skill-block">
        <h3 class="skill-title">${escapeHtml(s.name)}</h3>
        <p class="skill-values">${kw || escapeHtml(s.description)}</p>
      </div>`;
    })
    .join('\n');

  const eduItems = (data.education || [])
    .map((edu) => {
      const degreeLabel = isEs
        ? `${edu.studyType} en ${edu.area}`
        : `${edu.studyType} in ${edu.area}`;
      const details = [edu.date, edu.score].filter(Boolean).map(escapeHtml).join(' · ');
      return `
      <li class="side-li">
        <strong class="side-item-title">${escapeHtml(degreeLabel)}</strong>
        <span class="side-item-sub">${escapeHtml(edu.institution)}</span>
        <span class="side-item-meta">${details}</span>
      </li>`;
    })
    .join('\n');

  const certItems = (data.certifications || [])
    .map((cert) => {
      return `
      <li class="side-li">
        <strong class="side-item-title">${escapeHtml(cert.name)}</strong>
        <span class="side-item-sub">${escapeHtml(cert.issuer)}${cert.date ? ` · ${escapeHtml(cert.date)}` : ''}</span>
      </li>`;
    })
    .join('\n');

  const langItems = (data.languages || [])
    .map((l) => `<li class="lang-li"><strong>${escapeHtml(l.name)}:</strong> ${escapeHtml(l.description)}</li>`)
    .join('\n');

  const leadershipSlice = (data.leadership || []).slice(0, 5);
  const leadershipItems = leadershipSlice
    .map((item) => {
      const href = safeUrl(item.url);
      const nameHtml = href
        ? `<a href="${href}">${escapeHtml(item.name)}</a>`
        : escapeHtml(item.name);
      return `
      <li class="side-li">
        <strong class="side-item-title">${nameHtml}</strong>
        <span class="side-item-sub">${escapeHtml(item.description)}${item.date ? ` · ${escapeHtml(item.date)}` : ''}</span>
      </li>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(basics.name)} – ${escapeHtml(basics.headline)}</title>
<style>
  @page {
    size: letter;
    margin: 0.36in 0.42in 0.36in 0.42in;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #0f172a;
    font-family: "Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif;
    font-size: 8.3pt;
    line-height: 1.3;
  }
  a {
    color: #1e293b;
    text-decoration: none;
  }
  code {
    font-family: "Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif;
    font-size: inherit;
    font-weight: 500;
  }
  header.doc-header {
    border-bottom: 1.5pt solid #1d4ed8;
    padding-bottom: 5pt;
    margin-bottom: 7pt;
  }
  h1.name {
    font-size: 17pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0 0 1.5pt 0;
    line-height: 1.08;
    letter-spacing: -0.015em;
  }
  .headline {
    font-size: 10pt;
    font-weight: 600;
    color: #1d4ed8;
    margin: 0 0 3pt 0;
  }
  .contact-line {
    font-size: 7.7pt;
    color: #334155;
    margin: 0;
    line-height: 1.32;
  }
  section.summary-band {
    margin-bottom: 8pt;
  }
  h2.section-title {
    font-size: 8.3pt;
    font-weight: 700;
    color: #1e3a8a;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border-bottom: 0.75pt solid #cbd5e1;
    padding-bottom: 1.5pt;
    margin: 0 0 4pt 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  section.side-section {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  p.summary-text {
    font-size: 8.2pt;
    color: #1e293b;
    line-height: 1.32;
    margin: 0;
  }
  /* Asymmetric 2-column grid: wide empty gutter (no vertical rule or shaded box)
     with strict DOM order (<main> first, <aside> second) for optimal Tagged PDF
     and stream-parser reading order. */
  .columns-grid {
    display: grid;
    grid-template-columns: 65% 31%;
    column-gap: 4%;
    align-items: start;
  }
  main.col-main {
    grid-column: 1;
    min-width: 0;
  }
  aside.col-side {
    grid-column: 2;
    min-width: 0;
  }
  section.section {
    margin-bottom: 7.5pt;
  }
  article.item {
    page-break-inside: avoid;
    break-inside: avoid;
    margin-bottom: 6pt;
  }
  article.item:last-child {
    margin-bottom: 0;
  }
  .item-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8pt;
    margin-bottom: 0.8pt;
  }
  h3.item-title {
    font-size: 8.6pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0;
    line-height: 1.2;
  }
  .item-meta {
    font-size: 7.5pt;
    font-weight: 600;
    color: #475569;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .company-line {
    font-size: 7.9pt;
    font-weight: 600;
    color: #1d4ed8;
    margin: 0 0 1.5pt 0;
    line-height: 1.2;
  }
  .company-loc {
    color: #64748b;
    font-weight: 500;
  }
  .item-body {
    font-size: 8pt;
    color: #1e293b;
  }
  .item-body p {
    margin: 0 0 1.5pt 0;
    line-height: 1.29;
  }
  .item-body ul {
    margin: 1pt 0 0 11.5pt;
    padding: 0;
  }
  .item-body li {
    margin-bottom: 1.5pt;
    line-height: 1.29;
  }
  ul.proj-list,
  ul.side-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li.proj-li {
    page-break-inside: avoid;
    break-inside: avoid;
    margin-bottom: 4pt;
  }
  .proj-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 6pt;
    font-size: 8.1pt;
    color: #0f172a;
  }
  .proj-date {
    font-size: 7.3pt;
    color: #475569;
    white-space: nowrap;
    font-weight: 600;
  }
  .proj-desc {
    margin: 0.5pt 0 0 0;
    font-size: 7.8pt;
    color: #334155;
    line-height: 1.27;
  }
  .skill-block {
    page-break-inside: avoid;
    break-inside: avoid;
    margin-bottom: 4.5pt;
  }
  h3.skill-title {
    font-size: 7.75pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0 0 0.8pt 0;
    line-height: 1.2;
  }
  p.skill-values {
    font-size: 7.45pt;
    color: #334155;
    margin: 0;
    line-height: 1.27;
  }
  li.side-li {
    page-break-inside: avoid;
    break-inside: avoid;
    margin-bottom: 4pt;
    line-height: 1.25;
  }
  .side-item-title {
    display: block;
    font-size: 7.75pt;
    font-weight: 700;
    color: #0f172a;
  }
  .side-item-sub {
    display: block;
    font-size: 7.45pt;
    color: #334155;
  }
  .side-item-meta {
    display: block;
    font-size: 7.25pt;
    color: #64748b;
    font-weight: 600;
  }
  li.lang-li {
    font-size: 7.6pt;
    color: #334155;
    margin-bottom: 2pt;
    line-height: 1.25;
  }
</style>
</head>
<body>
  <header class="doc-header">
    <h1 class="name">${escapeHtml(basics.name)}</h1>
    <p class="headline">${escapeHtml(basics.headline)}</p>
    <p class="contact-line">${contactLine1.join(' · ')}</p>
    ${contactLine2.length ? `<p class="contact-line">${contactLine2.join(' · ')}</p>` : ''}
  </header>

  <section class="summary-band">
    <h2 class="section-title">${labels.summary}</h2>
    <p class="summary-text">${escapeHtml(basics.summary)}</p>
  </section>

  <div class="columns-grid">
    <main class="col-main">
      <section class="section">
        <h2 class="section-title">${labels.experience}</h2>
        ${expItems}
      </section>

      ${projectItems ? `
      <section class="section">
        <h2 class="section-title">${labels.projects}</h2>
        <ul class="proj-list">${projectItems}</ul>
      </section>` : ''}
    </main>

    <aside class="col-side">
      <section class="section">
        <h2 class="section-title">${labels.skills}</h2>
        ${skillBlocks}
      </section>

      <section class="section side-section">
        <h2 class="section-title">${labels.education}</h2>
        <ul class="side-list">${eduItems}</ul>
      </section>

      ${certItems ? `
      <section class="section side-section">
        <h2 class="section-title">${labels.certifications}</h2>
        <ul class="side-list">${certItems}</ul>
      </section>` : ''}

      ${langItems ? `
      <section class="section side-section">
        <h2 class="section-title">${labels.languages}</h2>
        <ul class="side-list">${langItems}</ul>
      </section>` : ''}

      ${leadershipItems ? `
      <section class="section side-section">
        <h2 class="section-title">${labels.leadership}</h2>
        <ul class="side-list">${leadershipItems}</ul>
      </section>` : ''}
    </aside>
  </div>
</body>
</html>`;
}

function buildKeywordsList(data) {
  const seen = new Set();
  const out = [];
  for (const s of data.skills || []) {
    if (s.name && !seen.has(s.name)) {
      seen.add(s.name);
      out.push(s.name);
    }
    for (const kw of (s.keywords || []).slice(0, 2)) {
      if (kw && !seen.has(kw)) {
        seen.add(kw);
        out.push(kw);
      }
      if (out.length >= 25) break;
    }
    if (out.length >= 25) break;
  }
  return out.join(', ');
}

function embedStructuredMetadata(pdfPath, data, meta) {
  const jsonResumePayload = toJsonResume(data, {
    canonical: meta.canonicalUrl,
    pdfUrl: meta.pdfUrl,
    roleFocus: meta.roleFocus,
    slug: meta.slug,
    lang: meta.lang || 'en',
  });

  const subject = meta.isPublic
    ? `${data.basics.headline} | JSON Resume: ${meta.jsonResumeUrl} | Canonical: ${meta.canonicalUrl} | LLM Index: ${SITE_URL}/llms.txt`
    : `${data.basics.headline} | Tailored Profile`;

  const metadata = {
    '/Title': `${data.basics.name} – ${data.basics.headline}`,
    '/Author': data.basics.name,
    '/Subject': subject,
    '/Keywords': buildKeywordsList(data),
  };

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ericmaster-pdf-meta-'));
  const jsonPath = path.join(tmpDir, 'resume.json');
  const metaPath = path.join(tmpDir, 'metadata.json');
  const outTmpPath = path.join(tmpDir, 'enriched.pdf');

  try {
    fs.writeFileSync(jsonPath, JSON.stringify(jsonResumePayload, null, 2), 'utf8');
    fs.writeFileSync(metaPath, JSON.stringify(metadata), 'utf8');

    const pyCode = `
import json, sys
from pypdf import PdfWriter

src, dst, json_path, meta_path = sys.argv[1:5]
writer = PdfWriter(clone_from=src)
writer.pdf_header = "%PDF-1.7"
metadata = json.load(open(meta_path, encoding="utf-8"))
writer.add_metadata(metadata)
payload = open(json_path, "rb").read()
writer.add_attachment("resume.json", payload)
with open(dst, "wb") as f:
    writer.write(f)
`;
    execFileSync('python3', ['-c', pyCode, pdfPath, outTmpPath, jsonPath, metaPath], {
      stdio: 'pipe',
    });
    fs.copyFileSync(outTmpPath, pdfPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function generatePdfFromHtml(htmlContent, outputPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ericmaster-pdf-'));
  const tempHtmlPath = path.join(tmpDir, `${path.basename(outputPath)}.html`);
  fs.writeFileSync(tempHtmlPath, htmlContent, 'utf8');

  try {
    execFileSync(
      chromeBin,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--no-pdf-header-footer',
        `--print-to-pdf=${outputPath}`,
        tempHtmlPath,
      ],
      { stdio: 'pipe' }
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function getPageCount(pdfPath) {
  try {
    const out = execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
    const match = /^Pages:\s+(\d+)/m.exec(out);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

const targets = [
  {
    dataPath: 'src/data/resume.json',
    pdfName: 'resume.pdf',
    lang: 'en',
    isPublic: true,
    canonicalUrl: `${SITE_URL}/resume/`,
    jsonResumeUrl: `${SITE_URL}/resume.json`,
    pdfUrl: `${SITE_URL}/pdfs/resume.pdf`,
  },
  {
    dataPath: 'src/data/resume.es.json',
    pdfName: 'resume-es.pdf',
    lang: 'es',
    isPublic: true,
    canonicalUrl: `${SITE_URL}/es/resume/`,
    jsonResumeUrl: `${SITE_URL}/es/resume.json`,
    pdfUrl: `${SITE_URL}/pdfs/resume-es.pdf`,
  },
];

const roleRegistryPath = path.join(rootDir, 'src/data/role-resumes.json');
if (fs.existsSync(roleRegistryPath)) {
  const list = JSON.parse(fs.readFileSync(roleRegistryPath, 'utf8'));
  for (const item of list) {
    targets.push({
      dataPath: item.dataPath,
      pdfName: path.basename(item.pdfPath),
      lang: item.lang || 'en',
      isPublic: true,
      slug: item.slug,
      roleFocus: item.focus,
      canonicalUrl: `${SITE_URL}${item.route}`,
      jsonResumeUrl: `${SITE_URL}${item.jsonResumeUrl}`,
      pdfUrl: `${SITE_URL}${item.pdfPath}`,
    });
  }
}

const unlistedRegistryPath = path.join(rootDir, 'src/data/unlisted-resumes.json');
if (fs.existsSync(unlistedRegistryPath)) {
  const list = JSON.parse(fs.readFileSync(unlistedRegistryPath, 'utf8'));
  for (const item of list) {
    targets.push({
      dataPath: item.dataPath,
      pdfName: path.basename(item.pdfPath),
      lang: item.lang || 'en',
      isPublic: false,
      slug: item.slug,
      canonicalUrl: `${SITE_URL}${item.route}`,
      pdfUrl: `${SITE_URL}${item.pdfPath}`,
    });
  }
}

let overLimit = false;
for (const target of targets) {
  const fullDataPath = path.join(rootDir, target.dataPath);
  if (!fs.existsSync(fullDataPath)) continue;
  const data = JSON.parse(fs.readFileSync(fullDataPath, 'utf8'));
  const html = renderAsymmetricResumeHtml(data, target);
  const outPath = path.join(outputDir, target.pdfName);
  generatePdfFromHtml(html, outPath);
  embedStructuredMetadata(outPath, data, target);
  console.log(`Generated ${outPath} (embedded resume.json + PDF 1.7 metadata)`);
  const pages = getPageCount(outPath);
  console.log(`  Pages: ${pages ?? 'unknown'} (${target.pdfName})`);
  if (pages !== null && pages > 2) {
    console.error(`ERROR: ${target.pdfName} exceeded 2-page limit (${pages} pages)`);
    overLimit = true;
  }
}

if (overLimit) {
  process.exit(1);
}
