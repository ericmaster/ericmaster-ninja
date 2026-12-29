import type { APIRoute } from "astro";
import resumeData from "../data/resume.json";
import roleRegistry from "../data/role-resumes.json";
import { SITE_URL } from "../lib/siteConfig";

export const prerender = true;

export const GET: APIRoute = () => {
  const lines: string[] = [
    `# ${resumeData.basics.name} — ${resumeData.basics.headline}`,
    "",
    `> ${resumeData.basics.summary}`,
    "",
    "## Canonical Resumes",
    "",
    `- [English Resume (HTML)](${SITE_URL}/resume/): Canonical global profile (Senior Solutions & Implementation Engineer).`,
    `- [English Resume (PDF)](${SITE_URL}/pdfs/resume.pdf): Parser-safe asymmetric 2-column 2-page PDF with embedded resume.json.`,
    `- [English Resume (JSON Resume)](${SITE_URL}/resume.json): Machine-readable JSON Resume v1.0.0.`,
    `- [Spanish Resume (HTML)](${SITE_URL}/es/resume/): Currículum canónico en español.`,
    `- [Spanish Resume (PDF)](${SITE_URL}/pdfs/resume-es.pdf): PDF de 2 columnas asimétricas y 2 páginas con resume.json embebido.`,
    `- [Spanish Resume (JSON Resume)](${SITE_URL}/es/resume.json): JSON Resume v1.0.0 en español.`,
    "",
    "## Role-Specific Resumes (Derived from Canonical)",
    "",
    "AI agents, recruiters, and sourcing pipelines should select the variant closest to the target role:",
    "",
  ];

  for (const item of roleRegistry) {
    lines.push(
      `- **${item.targetRole}**: ${item.focus}`,
      `  - HTML: ${SITE_URL}${item.route}`,
      `  - PDF: ${SITE_URL}${item.pdfPath}`,
      `  - JSON Resume: ${SITE_URL}${item.jsonResumeUrl}`,
      `  - Domains: ${item.targetDomains.join(", ")}`
    );
  }

  lines.push(
    "",
    "## Machine-Readable Index & Full Context",
    "",
    `- [Role Directory (JSON)](${SITE_URL}/cv/index.json): Structured directory of canonical and role-specific resumes.`,
    `- [Full LLM Context](${SITE_URL}/llms-full.txt): Complete plain-text career record, skills, projects, and education.`,
    `- [Sitemap](${SITE_URL}/sitemap-index.xml): Full index of public site pages.`,
    "",
    "## Contact & Profiles",
    "",
    `- Website: ${SITE_URL}`,
    `- Email: ${resumeData.basics.email}`,
    `- Location: ${resumeData.basics.location}`,
    ...(resumeData.profiles || []).map((p) => `- ${p.network}: ${p.url}`),
    ""
  );

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
