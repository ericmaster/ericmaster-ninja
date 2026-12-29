import type { APIRoute } from "astro";
import resumeData from "../data/resume.json";
import { toJsonResume } from "../lib/resumeSchema";
import { SITE_URL } from "../lib/siteConfig";

export const prerender = true;

export const GET: APIRoute = () => {
  const payload = toJsonResume(resumeData, {
    canonical: `${SITE_URL}/resume/`,
    pdfUrl: `${SITE_URL}/pdfs/resume.pdf`,
    lang: "en",
  });
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
