# Changelog

Preserve published release entries here, grouped by actual version and release date.
Earlier unrecorded history remains in Git; do not invent releases or dates.

## [Unreleased]

### Added

- Project-local `update-resume` agent skill (`.agents/skills/update-resume/SKILL.md`) covering canonical EN/ES updates, AI-discoverable role variants, unlisted profiles, ATS PDF generation, multi-tool evaluation, review, and deployment.
- Five publicly accessible, AI-discoverable role-specific resume variants under `/cv/<slug>/` (HTML, single-column ATS PDF under `/pdfs/eric-aguayo-<slug>.pdf`, and JSON Resume v1.0.0 under `/cv/<slug>.json`) without visible links in human navigation.
- Machine-readable AI discovery endpoints: `/llms.txt`, `/llms-full.txt`, `/resume.json`, `/es/resume.json`, `/cv/index.json`, and Schema.org `ProfilePage` + `Person` JSON-LD on resume pages.
- Multi-tool ATS, AI-screening, human-readability, and schema evaluation harness (`scripts/eval-resumes.mjs`) with 5 target job-description fixtures and regression tests (`tests/role-resumes-ai-discovery.test.mjs`).
- Bilingual Nimblerbot chat with privacy disclosure and native direct contact; noncanonical hosts remain contact-only.

### Changed

- Refresh canonical EN/ES resumes (`src/data/resume.json`, `src/data/resume.es.json`, `src/pages/content/resume.md`) with verified 2025–2026 projects (`agent-fabric`, `skills-manager`, `artifacts-manager`, `pii-masking`, `gliner-decide-api`, MIT `gobec_platform`, Cooperativa San Cristóbal, NimblerCRM, Teleconsulta, Nimblerbot V2, Job Posts, Yachak, SERCOP Monitor), completed M.S. in AI (`Jan 2026`), and 9 consolidated ATS-scannable skill groups while removing outdated buzzwords, oversold single-use tools, and temporal anachronisms.
- Upgrade `scripts/gen-pdfs.js` and `src/styles/resume.css` `@media print` to a parser-safe asymmetric 2-column layout (full-width Header + Summary, 65%/31% DOM-ordered `<main>` + `<aside>` with clean whitespace gutter, Tagged PDF 1.7, `<= 2` pages) and embed validated JSON Resume v1.0.0 (`resume.json`) plus structured `/Title`, `/Author`, `/Subject`, and `/Keywords` PDF metadata for AI parsers (zero hidden text or prompt injection).
- Rebuild `scripts/gen-pdfs.js` and `src/styles/resume.css` `@media print` to emit strict single-column, Tagged PDF, plain-text-URL resumes capped at 2 pages, with Spanish resume component localization and single-`<h1>` semantics.
- Harden `scripts/check-csp-hashes.mjs` with a state-aware HTML5 tag/comment/attribute tokenizer exempting only strict, valid `<script type="application/ld+json">` data blocks while rejecting malformed JSON-LD, script-breakout sequences, and unhashed executable scripts.
- Reconstruct the approved mobile homepage/navigation/card refresh from its saved preview.
- Preserve four publicly deployed English articles missing from main through provenance-backed reconstruction and output-fidelity checks.

- Make the English blog locale explicit and prevent cross-language fallback in post listings.

- Remove the duplicate chat-footer WhatsApp link, remember notice dismissal in this browser, and keep Eric's native prompt at the bottom while messages scroll above it.
- Move localized welcome actions into the bot conversation, retaining free typing and direct contact without the website action bridge.
- Restore the compact avatar-led chat appearance and open the Viewer directly from the launcher, replacing the consent screen with a small linked EN/ES AI/data notice.
- Allow `CHANGELOG.md` to retain release history while keeping specs and other non-ADR docs current-state only.
- Point `robots.txt` to canonical `/sitemap-index.xml` and exclude `/es/posts/*` fallback aliases from the sitemap.
- Retire public `/admin/*` and `/api/auth/*` endpoints with `410` responses, add `ASSETS` binding in `wrangler.jsonc`, and exclude local `/docs-admin/` via `.assetsignore`.
- Align bilingual canonicals, `hreflang` links, navigation/footer locales, URL-encoded tag links in `PostTeaser`, keyboard navigation on `LanguageSwitcher`, and mobile wrapping/touch targets on `ResourcesNav`.
- Preserve legacy English-only `/es/tags/*` routes via `301` redirect to `/tags/*` when the target tag page exists.
