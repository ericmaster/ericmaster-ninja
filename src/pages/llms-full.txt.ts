import type { APIRoute } from "astro";
import resumeData from "../data/resume.json";
import roleRegistry from "../data/role-resumes.json";
import { extractHighlights, extractLeadSummary } from "../lib/resumeSchema";
import { SITE_URL } from "../lib/siteConfig";

export const prerender = true;

export const GET: APIRoute = () => {
  const lines: string[] = [
    `# ${resumeData.basics.name} — Complete Professional Profile`,
    "",
    `**Canonical Headline:** ${resumeData.basics.headline}`,
    `**Location:** ${resumeData.basics.location}`,
    `**Email:** ${resumeData.basics.email}`,
    `**Phone:** ${resumeData.basics.phone}`,
    `**Website:** ${SITE_URL}`,
    ...(resumeData.profiles || []).map((p) => `**${p.network}:** ${p.url}`),
    "",
    "## Professional Summary",
    "",
    resumeData.basics.summary,
    "",
    "## Technical Skills",
    "",
    ...(resumeData.skills || []).map(
      (s) => `- **${s.name}:** ${(s.keywords || []).join(", ")}`
    ),
    "",
    "## Work Experience",
    "",
  ];

  for (const job of resumeData.experience || []) {
    lines.push(
      `### ${job.position} — ${job.company}`,
      `*${job.date}${job.location ? ` | ${job.location}` : ""}*`,
      "",
      extractLeadSummary(job.summary),
      ""
    );
    for (const h of extractHighlights(job.summary)) {
      lines.push(`- ${h}`);
    }
    lines.push("");
  }

  lines.push("## Selected Projects", "");
  for (const proj of resumeData.projects || []) {
    lines.push(
      `- **${proj.name}**${proj.date ? ` (${proj.date})` : ""}: ${proj.description} [${(proj.keywords || []).join(", ")}]${proj.url ? ` — ${proj.url}` : ""}`
    );
  }

  lines.push("", "## Education", "");
  for (const edu of resumeData.education || []) {
    lines.push(
      `- **${edu.studyType} in ${edu.area}** — ${edu.institution} (${edu.date}${edu.score ? ` | ${edu.score}` : ""})`
    );
  }

  lines.push("", "## Certifications", "");
  for (const cert of resumeData.certifications || []) {
    lines.push(`- **${cert.name}** — ${cert.issuer} (${cert.date})`);
  }

  lines.push("", "## Languages", "");
  lines.push(
    (resumeData.languages || []).map((l) => `${l.name} (${l.description})`).join(" · ")
  );

  lines.push("", "## Community & Speaking", "");
  for (const item of resumeData.leadership || []) {
    lines.push(
      `- **${item.name}** — ${item.description}${item.location ? ` · ${item.location}` : ""}${item.date ? ` (${item.date})` : ""}${item.url ? ` — ${item.url}` : ""}`
    );
  }

  lines.push("", "## Role-Specific Resumes", "");
  for (const item of roleRegistry) {
    lines.push(
      `### ${item.targetRole}`,
      item.focus,
      `- HTML: ${SITE_URL}${item.route}`,
      `- PDF: ${SITE_URL}${item.pdfPath}`,
      `- JSON Resume: ${SITE_URL}${item.jsonResumeUrl}`,
      `- Key strengths: ${item.keyStrengths.join("; ")}`,
      ""
    );
  }

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
