import type { APIRoute, GetStaticPaths } from "astro";
import fs from "node:fs";
import path from "node:path";
import roleRegistry from "../../data/role-resumes.json";
import { toJsonResume, type ResumeData } from "../../lib/resumeSchema";
import { SITE_URL } from "../../lib/siteConfig";

export const prerender = true;

export const getStaticPaths: GetStaticPaths = () => {
  const rootDir = process.cwd();
  return roleRegistry.map((item) => {
    const data = JSON.parse(
      fs.readFileSync(path.join(rootDir, item.dataPath), "utf8")
    ) as ResumeData;
    return {
      params: { slug: item.slug },
      props: { meta: item, resumeData: data },
    };
  });
};

export const GET: APIRoute = ({ props }) => {
  const { meta, resumeData } = props as {
    meta: (typeof roleRegistry)[number];
    resumeData: ResumeData;
  };
  const payload = toJsonResume(resumeData, {
    canonical: `${SITE_URL}${meta.route}`,
    pdfUrl: `${SITE_URL}${meta.pdfPath}`,
    roleFocus: meta.focus,
    slug: meta.slug,
    lang: meta.lang || "en",
  });
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
