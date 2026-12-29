import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const outputDir = path.join(rootDir, 'public/pdfs');
fs.mkdirSync(outputDir, { recursive: true });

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
  let cleaned = String(html ?? '')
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

function renderAtsResumeHtml(data, lang = 'en') {
  const isEs = lang === 'es';
  const labels = {
    summary: isEs ? 'Resumen Profesional' : 'Professional Summary',
    skills: isEs ? 'Habilidades Técnicas' : 'Technical Skills',
    experience: isEs ? 'Experiencia Laboral' : 'Work Experience',
    projects: isEs ? 'Proyectos Seleccionados' : 'Selected Projects',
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
  ].filter(Boolean);

  const skillRows = (data.skills || [])
    .map((s) => {
      const kw = (s.keywords || []).map(escapeHtml).join(', ');
      return `<p class="skill-row"><strong>${escapeHtml(s.name)}:</strong> ${kw || escapeHtml(s.description)}</p>`;
    })
    .join('\n');

  const expItems = (data.experience || [])
    .map((job) => {
      const meta = [job.date, job.location].filter(Boolean).map(escapeHtml).join(' | ');
      return `
      <article class="item">
        <div class="item-header">
          <h3 class="item-title">${escapeHtml(job.position)}</h3>
          <span class="item-meta">${meta}</span>
        </div>
        <p class="company-line">${escapeHtml(job.company)}</p>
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
      const meta = proj.date ? `<span class="item-meta">${escapeHtml(proj.date)}</span>` : '';
      return `
      <li class="compact-li">
        <div class="inline-header">
          <span><strong>${titleHtml}</strong> — ${escapeHtml(proj.description)}${kw ? ` (${kw})` : ''}</span>
          ${meta}
        </div>
      </li>`;
    })
    .join('\n');

  const eduItems = (data.education || [])
    .map((edu) => {
      const details = [edu.date, edu.score].filter(Boolean).map(escapeHtml).join(' | ');
      const degreeLabel = isEs
        ? `${edu.studyType} en ${edu.area}`
        : `${edu.studyType} in ${edu.area}`;
      return `
      <li class="compact-li">
        <div class="inline-header">
          <span><strong>${escapeHtml(degreeLabel)}</strong> — ${escapeHtml(edu.institution)}</span>
          <span class="item-meta">${details}</span>
        </div>
      </li>`;
    })
    .join('\n');

  const certItems = (data.certifications || [])
    .map((cert) => {
      return `
      <li class="compact-li">
        <div class="inline-header">
          <span><strong>${escapeHtml(cert.name)}</strong> — ${escapeHtml(cert.issuer)}</span>
          <span class="item-meta">${escapeHtml(cert.date)}</span>
        </div>
      </li>`;
    })
    .join('\n');

  const langText = (data.languages || [])
    .map((l) => `<strong>${escapeHtml(l.name)}</strong> (${escapeHtml(l.description)})`)
    .join(' · ');

  const leadershipSlice = (data.leadership || []).slice(0, 5);
  const leadershipItems = leadershipSlice
    .map((item) => {
      const parts = [item.description, item.location].filter(Boolean).map(escapeHtml).join(' · ');
      return `<li class="compact-li"><div class="inline-header"><span><strong>${escapeHtml(item.name)}</strong> — ${parts}</span><span class="item-meta">${escapeHtml(item.date || '')}</span></div></li>`;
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
    margin: 0.34in 0.44in 0.34in 0.44in;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #0f172a;
    font-family: "Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif;
    font-size: 8.5pt;
    line-height: 1.28;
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
    text-align: center;
    border-bottom: 1.5pt solid #1d4ed8;
    padding-bottom: 4pt;
    margin-bottom: 7pt;
  }
  h1.name {
    font-size: 16pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0 0 1.5pt 0;
    line-height: 1.1;
    letter-spacing: -0.01em;
  }
  .headline {
    font-size: 9.8pt;
    font-weight: 600;
    color: #1d4ed8;
    margin: 0 0 2.5pt 0;
  }
  .contact-line {
    font-size: 7.9pt;
    color: #334155;
    margin: 0;
    line-height: 1.3;
  }
  section.section {
    margin-bottom: 6.5pt;
  }
  h2.section-title {
    font-size: 8.6pt;
    font-weight: 700;
    color: #1e3a8a;
    text-transform: uppercase;
    letter-spacing: 0.055em;
    border-bottom: 0.75pt solid #cbd5e1;
    padding-bottom: 1.2pt;
    margin: 0 0 3pt 0;
  }
  p.summary-text {
    font-size: 8.3pt;
    color: #1e293b;
    line-height: 1.3;
    margin: 0;
  }
  p.skill-row {
    font-size: 8pt;
    color: #1e293b;
    line-height: 1.27;
    margin: 0 0 1.5pt 0;
  }
  p.skill-row strong {
    color: #0f172a;
  }
  article.item {
    page-break-inside: avoid;
    break-inside: avoid;
    margin-bottom: 5pt;
  }
  .item-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8pt;
    margin-bottom: 1pt;
  }
  h3.item-title {
    font-size: 8.6pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0;
  }
  .company-line {
    font-size: 8.1pt;
    font-weight: 600;
    color: #334155;
    margin: 0 0 1pt 0;
  }
  .item-meta {
    font-size: 7.8pt;
    font-weight: 600;
    color: #475569;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .item-body {
    font-size: 8.1pt;
    color: #1e293b;
  }
  .item-body p {
    margin: 0.8pt 0 1.5pt 0;
    line-height: 1.27;
  }
  .item-body ul {
    margin: 1pt 0 0 13pt;
    padding: 0;
  }
  .item-body li {
    margin-bottom: 1.2pt;
    line-height: 1.27;
  }
  ul.compact-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li.compact-li {
    page-break-inside: avoid;
    break-inside: avoid;
    font-size: 8pt;
    color: #1e293b;
    margin-bottom: 1.8pt;
    line-height: 1.26;
  }
  .inline-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10pt;
  }
  p.languages-text {
    font-size: 8.1pt;
    color: #1e293b;
    margin: 0;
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

  <main>
    <section class="section">
      <h2 class="section-title">${labels.summary}</h2>
      <p class="summary-text">${escapeHtml(basics.summary)}</p>
    </section>

    <section class="section">
      <h2 class="section-title">${labels.skills}</h2>
      ${skillRows}
    </section>

    <section class="section">
      <h2 class="section-title">${labels.experience}</h2>
      ${expItems}
    </section>

    ${projectItems ? `
    <section class="section">
      <h2 class="section-title">${labels.projects}</h2>
      <ul class="compact-list">${projectItems}</ul>
    </section>` : ''}

    <section class="section">
      <h2 class="section-title">${labels.education}</h2>
      <ul class="compact-list">${eduItems}</ul>
    </section>

    ${certItems ? `
    <section class="section">
      <h2 class="section-title">${labels.certifications}</h2>
      <ul class="compact-list">${certItems}</ul>
    </section>` : ''}

    ${langText ? `
    <section class="section">
      <h2 class="section-title">${labels.languages}</h2>
      <p class="languages-text">${langText}</p>
    </section>` : ''}

    ${leadershipItems ? `
    <section class="section">
      <h2 class="section-title">${labels.leadership}</h2>
      <ul class="compact-list">${leadershipItems}</ul>
    </section>` : ''}
  </main>
</body>
</html>`;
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
    console.log(`Generated ${outputPath}`);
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
  { dataPath: 'src/data/resume.json', pdfName: 'resume.pdf', lang: 'en' },
  { dataPath: 'src/data/resume.es.json', pdfName: 'resume-es.pdf', lang: 'es' },
];

for (const registryFile of ['src/data/role-resumes.json', 'src/data/unlisted-resumes.json']) {
  const registryPath = path.join(rootDir, registryFile);
  if (fs.existsSync(registryPath)) {
    const list = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    for (const item of list) {
      targets.push({
        dataPath: item.dataPath,
        pdfName: path.basename(item.pdfPath),
        lang: item.lang || 'en',
      });
    }
  }
}

let overLimit = false;
for (const target of targets) {
  const fullDataPath = path.join(rootDir, target.dataPath);
  if (!fs.existsSync(fullDataPath)) continue;
  const data = JSON.parse(fs.readFileSync(fullDataPath, 'utf8'));
  const html = renderAtsResumeHtml(data, target.lang);
  const outPath = path.join(outputDir, target.pdfName);
  generatePdfFromHtml(html, outPath);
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
