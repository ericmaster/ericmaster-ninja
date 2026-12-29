import type { APIRoute } from "astro";
import roleRegistry from "../../data/role-resumes.json";
import { SITE_URL } from "../../lib/siteConfig";

export const prerender = true;

export const GET: APIRoute = () => {
  const payload = {
    name: "Eric Aguayo",
    website: SITE_URL,
    location: "Quito, Pichincha - Ecuador (UTC-5)",
    lastModified: new Date().toISOString().slice(0, 10),
    discovery: {
      llmsTxt: `${SITE_URL}/llms.txt`,
      llmsFullTxt: `${SITE_URL}/llms-full.txt`,
      sitemap: `${SITE_URL}/sitemap-index.xml`,
    },
    canonical: {
      en: {
        role: "Senior Solutions & Implementation Engineer",
        htmlUrl: `${SITE_URL}/resume/`,
        pdfUrl: `${SITE_URL}/pdfs/resume.pdf`,
        jsonResumeUrl: `${SITE_URL}/resume.json`,
      },
      es: {
        role: "Ingeniero Senior de Soluciones e Implementación",
        htmlUrl: `${SITE_URL}/es/resume/`,
        pdfUrl: `${SITE_URL}/pdfs/resume-es.pdf`,
        jsonResumeUrl: `${SITE_URL}/es/resume.json`,
      },
    },
    roleVariants: roleRegistry.map((item) => ({
      slug: item.slug,
      role: item.targetRole,
      focus: item.focus,
      language: item.lang || "en",
      htmlUrl: `${SITE_URL}${item.route}`,
      pdfUrl: `${SITE_URL}${item.pdfPath}`,
      jsonResumeUrl: `${SITE_URL}${item.jsonResumeUrl}`,
      targetDomains: item.targetDomains,
      keyStrengths: item.keyStrengths,
    })),
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
