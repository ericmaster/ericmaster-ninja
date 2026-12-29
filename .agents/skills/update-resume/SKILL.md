---
name: update-resume
description: >-
  Update canonical EN/ES resumes with new work or projects, add or refresh
  public AI-discoverable role variants (/cv/<slug>/), add private /unlisted/
  opportunity profiles, regenerate ATS PDFs, or run the resume evaluation and
  deploy flow in ericmaster-ninja.
---

# Update Resume & Derived Variants

Maintain the canonical bilingual resume, publicly accessible AI-discoverable
role variants (`/cv/<slug>/`), and private opportunity profiles (`/unlisted/`)
in `ericmaster-ninja`. Canonical positioning rules, headlines, skill order, and
filename invariants live in
[`docs/specs/resume-positioning.md`](../../../docs/specs/resume-positioning.md)
— treat it as the SSOT.

## 1. Preflight & Evidence Gathering

1. Read [`docs/specs/resume-positioning.md`](../../../docs/specs/resume-positioning.md).
2. Keep the primary checkout on `main`; create a separate Git worktree for all
   edits.
3. Gather primary evidence for every new work item, metric, or project before
   drafting copy:
   - `~/nimbler-ops/docs/projects/inventory.md` (project registry & live state)
   - Target repository `README.md` and recent `git log` commits
   - `~/products/job-posts/docs/profile.md` (verified career facts & framing
     constraints)

**Done when:** every planned claim traces to a primary source and an isolated
worktree is ready.

## 2. Truthfulness & Writing Guardrails

- Distinguish live/production deliveries from development MVPs, UAT stacks, or
  P1 prototypes; verify status directly from each repo's `README.md`.
- Keep English and Spanish experience entries aligned by `(company, date)`
  using uniform `MMM YYYY – MMM YYYY` or `Present` / `Presente` dates (with
  `Ene`/`Dic` in Spanish).
- Keep bullets concrete, concise (`<= 32` words), and grounded in real client
  or delivery outcomes; omit internal host identifiers (e.g., LXC numbers),
  single-use tool oversells (e.g., `LangGraph`), pejorative buzzwords (e.g.,
  `Vibe Coding`), and post-2022 AI terms inside pre-2022 roles.
- Preserve canonical v1 headlines, summary themes, 9-group delivery-before-AI
  skill ordering, and role-family keyword pairs defined in
  `docs/specs/resume-positioning.md`.
- Keep `src/pages/resume.astro` and `src/pages/es/resume.astro` importing their
  JSON data with zero literal headline or summary strings, and keep all
  `Resume*.astro` components passing `locale` (`"en"` / `"es"`), `safeUrl()`,
  and `sanitizeSummaryHtml()`.

**Done when:** drafted copy satisfies every guardrail above with natural,
idiomatic Spanish matching English technical depth.

## 3. Edit Target Files (by Branch)

- **Canonical EN/ES:** update `src/data/resume.json`, `src/data/resume.es.json`,
  and `src/pages/content/resume.md`.
- **Public AI-discoverable role variants:** update `src/data/role-resumes.json`
  and `src/data/roles/<slug>.json`.
  - Name every role PDF `/pdfs/eric-aguayo-<slug>.pdf` (omit the substring
    `resume` so `tests/resume-data.test.mjs` keeps canonical PDF uniqueness).
  - Keep `/cv/*` unlinked from all human UI (`Navigation.astro`, `Footer.astro`,
    `Header.astro`, `index.astro`, `/resume/`, `/es/resume/`).
  - Machine-readable endpoints (`/resume.json`, `/es/resume.json`,
    `/cv/index.json`, `/cv/<slug>.json`, `/llms.txt`, `/llms-full.txt`, and
    JSON-LD `ProfilePage` + `Person`) regenerate automatically on build from
    JSON via `src/lib/resumeSchema.ts`.
- **Private opportunity profile (single company/posting):** update
  `src/data/unlisted-resumes.json`, `src/data/unlisted/<slug>.json`, and
  `docs/unlisted-resumes.md`. Routes stay under `/unlisted/` with
  `noindex, nofollow`, sitemap exclusion, and `Disallow: /unlisted/` +
  `Disallow: /es/unlisted/` in `public/robots.txt`.

**Done when:** only the intended JSON/markdown sources for the chosen branch
are updated and all cross-file invariants remain intact.

## 4. Regenerate PDFs, Build, Test & Evaluate

Run inside the worktree (must exit `0`):

```bash
npm run pdfs && npm run build && npm test && node scripts/eval-resumes.mjs
```

**Done when:**
- Every generated PDF in `public/pdfs/` is `<= 2` pages, `Tagged: yes` (PDF
  1.7), uses the parser-safe asymmetric 2-column layout (full-width Header +
  Summary, 65%/31% DOM-ordered `<main>` + `<aside>` with empty gutter), embeds
  a valid `resume.json` attachment (inspectable via `pdfdetach -list`), and
  populates `/Title`, `/Author`, `/Subject`, and `/Keywords` without leaking
  `/llms.txt` or `/cv/` in `/unlisted/` PDFs. Visually inspect rendered PNGs via
  `pdftoppm` after layout changes.
- `astro build` and `scripts/check-csp-hashes.mjs` pass (all inline executable
  scripts hashed; all JSON-LD blocks valid).
- `npm test` reports `0` failures and `0` skipped PDF checks.
- `scripts/eval-resumes.mjs` passes all 5 checks (Poppler, `pypdf`, rubric,
  internal JD role-differentiation benchmark, ISO-8601/URI JSON Resume +
  JSON-LD validation). When reporting benchmark scores, note explicitly that
  `tests/fixtures/job-descriptions/` are internal role-differentiation fixtures,
  not external ATS vendor scores.

## 5. Review Gate

Run an independent read-only review matching global `adversarial-code-review`
tiering (native read-only review for copy-only refreshes; cross-model
adversarial review for structural, routing, CSP, or schema changes, or when
requested). Remediate verified High/Medium findings and re-run Step 4.

**Done when:** zero unresolved Critical/High findings remain and Step 4 passes
after the last edit.

## 6. Closure & Production Deploy

1. Add a concise entry under `## [Unreleased]` in `CHANGELOG.md`.
2. Remove any temporary symlinks/files, commit on the worktree branch,
   fast-forward merge into `main`, push `origin main`, and remove the worktree
   and local branch.
3. Deploy from the clean `main` checkout (loading Cloudflare credentials via
   `source load-secrets` if not already set in the environment):
   ```bash
   npm run build && npx --no-install wrangler deploy
   ```
4. Verify live HTTP `200` on `/resume/`, `/es/resume/`, `/llms.txt`,
   `/resume.json`, `/cv/index.json`, every touched `/cv/<slug>/` route, and
   touched PDFs; confirm live `/resume/` exposes `0` visible `href="/cv/` links.

**Done when:** `main` is clean and synced with `origin/main`, live checks pass,
and the final report surfaces any unverified pre-existing claims for human
confirmation.
