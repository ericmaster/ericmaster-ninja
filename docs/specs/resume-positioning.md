# Spec — Resume Positioning

## Purpose

Define the bilingual, data-driven résumé contract for `/resume` and `/es/resume`,
plus the separation between canonical résumés, publicly accessible
AI-discoverable role variants (`/cv/<slug>/`), and strictly private opportunity
profiles (`/unlisted/<slug>`). The JSON sources are the SSOT for rendered routes,
PDF artifacts, JSON Resume endpoints, and structured data. The v1 umbrella
headline is a truthful generalist positioning: broad technical delivery plus
customer and business outcomes. AI/agentic work is a differentiator, not a
prerequisite.

## Owns

- `src/data/resume.json`
- `src/data/resume.es.json`
- `src/data/role-resumes.json` and `src/data/roles/*.json`
- `src/pages/resume.astro` and `src/pages/resume.json.ts`
- `src/pages/es/resume.astro` and `src/pages/es/resume.json.ts`
- `src/pages/cv/[slug].astro`, `src/pages/cv/[slug].json.ts`, and `src/pages/cv/index.json.ts`
- `src/pages/llms.txt.ts` and `src/pages/llms-full.txt.ts`
- `src/lib/resumeSchema.ts`
- `src/pages/content/resume.md`
- `scripts/gen-pdfs.js` and `scripts/eval-resumes.mjs`
- `tests/resume-data.test.mjs` and `tests/role-resumes-ai-discovery.test.mjs`
- public generated résumé PDFs `public/pdfs/resume.pdf` and `public/pdfs/resume-es.pdf` (generated from `src/data/resume.json` and `src/data/resume.es.json` via `scripts/gen-pdfs.js`)
- role PDFs `public/pdfs/eric-aguayo-<slug>.pdf` (must not contain `resume` in the filename)
- absence of the retired static file `public/Eric Aguayo Resume.pdf`

## Responsibilities & functional contract

### Headlines

| Locale | `basics.headline` |
|---|---|
| English | `Senior Solutions & Implementation Engineer` |
| Spanish | `Ingeniero Senior de Soluciones e Implementación` |

Spanish must be idiomatic and semantically equivalent. Neither locale may contain
“transitioning to Agentic Ops Engineer”, “en transición a Ingeniero de Agentic
Ops”, or “en transición hacia Agentic Ops”.

### Summary

Both `basics.summary` fields must state all of the following, without invented
employers, dates, products, or metrics:

- 15+ years of experience (`15+` in English; `más de 15` in Spanish)
- full-stack / platform delivery
- integrations
- cloud / AI / automation
- client or customer discovery
- cross-functional leadership
- business outcomes
- AI as a differentiator, not a prerequisite for target roles

### Chronology & truthfulness

`experience`, `education`, `leadership`, `certifications`, and `projects` keep
factual company names, role titles, locations, and date ranges (`MMM YYYY – MMM YYYY`
or `Present`/`Presente`). English and Spanish experience rows stay aligned by
`(company, date)` after normalizing `Presente→Present`, `Ene→Jan`, and `Dic→Dec`.
Each designated current narrative — Nimblersoft `Feb 2025 – Present` and
Independent Developer / Contractor `Feb 2025 – Present` — must separately include
technical-depth language and customer or business outcome language in both
locales. Do not oversell single-use tooling (e.g., LangGraph), include unfinished
items as production releases, use pejorative buzzwords (`Vibe Coding`), or place
post-2022 AI concepts anachronistically inside pre-2022 roles.

### Skills

Skill groups keep 9 consolidated ATS-scannable categories in the exact same order
in both locales. Delivery and platform groups precede AI groups. Both locales
include these role-family keyword pairs somewhere in skill names or keywords:

| English | Spanish |
|---|---|
| Implementation | Implementación |
| Integrations | Integraciones |
| Solution Design | Diseño de Soluciones |
| Platform Delivery | Entrega de Plataforma |

### Public static artifacts & PDF format

`src/pages/content/resume.md` and `public/pdfs/resume.pdf` must state the English
v1 headline and omit forbidden transition phrasing. `public/pdfs/resume-es.pdf`
must state the Spanish v1 headline and omit forbidden transition phrasing.

All generated PDFs (`scripts/gen-pdfs.js`) use a parser-safe **asymmetric
2-column** HTML template rendered via Headless Chrome as a **Tagged PDF 1.7**
document (`<= 2` pages): full-width Header and Summary band, followed by a
65%/31% CSS Grid with a wide empty whitespace gutter (no vertical divider or
shaded sidebar) and strict logical DOM order (`<main>` Work Experience +
Selected Projects first, `<aside>` Technical Skills + Education + Certifications
+ Languages + Community second).

Each PDF also embeds the validated **JSON Resume v1.0.0** payload (produced by
the shared `toJsonResume()` converter in `src/lib/resumeSchema.ts`) as a
standard PDF attachment named `resume.json`, plus populated PDF Info metadata
(`/Title`, `/Author`, `/Subject`, `/Keywords`). Public canonical and `/cv/` PDFs
reference their JSON Resume URL and `/llms.txt` in `/Subject`; private
`/unlisted/` PDFs omit those public paths. No hidden white text or
prompt-injection strings are permitted in any PDF.

The hand-authored file `public/Eric Aguayo Resume.pdf` is retired and must not be
present under `public/`. Under `public/`, only `public/pdfs/resume.pdf` and
`public/pdfs/resume-es.pdf` may match `/resume/i`.

### Routes & AI-discoverable role variants

- Canonical human routes: `/resume/` (imports `src/data/resume.json`) and
  `/es/resume/` (imports `src/data/resume.es.json`). Neither route source may
  contain a literal headline string or literal summary positioning text. Both
  emit Schema.org `ProfilePage` + `Person` JSON-LD and link to their JSON
  Resume endpoint via `<link rel="alternate">`.
- Public AI-discoverable role variants: `/cv/<slug>/`, `/cv/<slug>.json`,
  `/cv/index.json`, `/pdfs/eric-aguayo-<slug>.pdf`, indexed via `/llms.txt`,
  `/llms-full.txt`, and `sitemap-index.xml`. Allowed in `robots.txt` and marked
  `index, follow`, but **never linked visibly** in human-facing site navigation,
  footer, homepage, or canonical résumé pages.
- Strictly private opportunity profiles: `/unlisted/<slug>` and `/unlisted/`,
  kept `noindex, nofollow`, excluded from sitemap, and blocked by
  `Disallow: /unlisted/` in `robots.txt`.

## Non-goals

- Inventing career claims, metrics, or publications
- Adding visible `/cv/*` links to human navigation or canonical résumé pages
- Putting contacts or raw résumé prose into plan evidence

## Traceability

The résumé PDF tests require Poppler's `pdftotext`, `pdfinfo`, and `pdfdetach`
on `PATH` (Debian/Ubuntu: `sudo apt-get update && sudo apt-get install -y poppler-utils`).
`.github/workflows/ci.yml` installs `poppler-utils` explicitly before `npm test`.

- Tests: `tests/resume-data.test.mjs`, `tests/role-resumes-ai-discovery.test.mjs`
- Evaluation: `node scripts/eval-resumes.mjs`
- Verification: `npm run pdfs`, `npm test`, `npm run build`, and `node scripts/eval-resumes.mjs`
