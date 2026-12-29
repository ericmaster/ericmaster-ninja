import type { APIRoute } from "astro";
import resumeData from "../../data/resume.es.json";
import { toJsonResume } from "../../lib/resumeSchema";
import { SITE_URL } from "../../lib/siteConfig";

export const prerender = true;

export const GET: APIRoute = () => {
  const payload = toJsonResume(resumeData, {
    canonical: `${SITE_URL}/es/resume/`,
    pdfUrl: `${SITE_URL}/pdfs/resume-es.pdf`,
    lang: "es",
  });
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
