import { SITE_URL } from "./siteConfig";

export interface ResumeData {
  basics: {
    name: string;
    image?: string;
    headline: string;
    email?: string;
    phone?: string;
    location?: string;
    website?: string;
    summary: string;
  };
  profiles?: Array<{ network: string; username?: string; url: string; icon?: string }>;
  experience?: Array<{
    company: string;
    position: string;
    location?: string;
    date: string;
    summary?: string;
    url?: string;
  }>;
  education?: Array<{
    institution: string;
    studyType: string;
    area: string;
    score?: string;
    date: string;
    url?: string;
  }>;
  certifications?: Array<{ name: string; issuer: string; date: string; url?: string }>;
  skills?: Array<{ name: string; description?: string; level?: number; keywords?: string[] }>;
  languages?: Array<{ name: string; description: string; level?: number }>;
  projects?: Array<{
    name: string;
    description?: string;
    date?: string;
    keywords?: string[];
    url?: string;
  }>;
  leadership?: Array<{
    name: string;
    description: string;
    date?: string;
    location?: string;
    url?: string;
  }>;
}

export interface JsonResumeMeta {
  canonical: string;
  pdfUrl: string;
  roleFocus?: string;
  slug?: string;
  lang?: string;
  lastModified?: string;
}

const MONTH_MAP: Record<string, string> = {
  jan: "01", january: "01", ene: "01", enero: "01",
  feb: "02", february: "02", febrero: "02",
  mar: "03", march: "03", marzo: "03",
  apr: "04", april: "04", abr: "04", abril: "04",
  may: "05", mayo: "05",
  jun: "06", june: "06", junio: "06",
  jul: "07", july: "07", julio: "07",
  aug: "08", august: "08", ago: "08", agosto: "08",
  sep: "09", sept: "09", september: "09", septiembre: "09",
  oct: "10", october: "10", octubre: "10",
  nov: "11", november: "11", noviembre: "11",
  dec: "12", december: "12", dic: "12", diciembre: "12",
};

const LEVEL_MAP: Record<number, string> = {
  5: "Expert",
  4: "Advanced",
  3: "Intermediate",
  2: "Basic",
  1: "Beginner",
};

const ALLOWED_HTML_TAGS = new Set(["p", "ul", "ol", "li", "strong", "em", "code", "br", "a"]);

/**
 * Validate URLs against an explicit allowlist of safe schemes or root-relative paths.
 * Rejects javascript:, data:, vbscript:, and protocol-relative // URLs.
 */
export function safeUrl(raw?: string): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const parsed = new URL(value);
    if (["https:", "http:", "mailto:", "tel:"].includes(parsed.protocol)) {
      return value;
    }
  } catch {
    return "";
  }
  return "";
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Strict allowlist sanitizer for controlled resume summary HTML.
 * Keeps only simple formatting tags and strips all attributes except validated `href` on `<a>`.
 */
export function sanitizeSummaryHtml(html?: string): string {
  if (!html) return "";
  // Drop script/style elements and their contents first
  let cleaned = String(html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script[\t\n\f\r /]*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style[\t\n\f\r /]*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  // Filter remaining tags via allowlist
  cleaned = cleaned.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (full, tagName: string, attrs: string) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_HTML_TAGS.has(tag)) return "";
    const isClosing = full.startsWith("</");
    if (isClosing) return `</${tag}>`;
    if (tag === "br") return "<br />";
    if (tag === "a") {
      const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(attrs);
      const rawHref = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "") : "";
      const decodedHref = rawHref.replace(/&amp;/g, "&");
      const valid = safeUrl(decodedHref);
      return valid ? `<a href="${escapeAttr(valid)}" target="_blank" rel="noopener noreferrer">` : "<a>";
    }
    return `<${tag}>`;
  });

  return cleaned;
}

/**
 * Strip HTML preserving natural inline spacing (no spaces inserted around `<code>`, `<strong>`, etc.).
 */
export function stripHtml(input: string): string {
  return String(input ?? "")
    .replace(/<\/?(?:p|div|li|ul|ol|br|h[1-6])\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractHighlights(html?: string): string[] {
  if (!html) return [];
  const items: string[] = [];
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const text = stripHtml(match[1]);
    if (text) items.push(text);
  }
  return items;
}

export function extractLeadSummary(html?: string): string {
  if (!html) return "";
  const pMatch = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(html);
  return pMatch ? stripHtml(pMatch[1]) : stripHtml(html.split(/<ul/i)[0]);
}

function parseSingleIsoDate(raw: string): string | undefined {
  const token = raw.trim().toLowerCase();
  if (!token || /^(present|presente|current|actual)$/.test(token)) return undefined;
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(token)) return token;
  const monthYear = /^([a-z]+)\.?\s+(\d{4})$/.exec(token);
  if (monthYear && MONTH_MAP[monthYear[1]]) {
    return `${monthYear[2]}-${MONTH_MAP[monthYear[1]]}`;
  }
  const yearOnly = /^(\d{4})$/.exec(token);
  if (yearOnly) return yearOnly[1];
  return undefined;
}

export function parseDateRange(range?: string): { startDate?: string; endDate?: string } {
  if (!range) return {};
  // Split only on en/em dash or spaced hyphen so ISO YYYY-MM values stay intact.
  const parts = range.split(/\s+[–—-]\s+|\s*[–—]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 1) {
    return { startDate: parseSingleIsoDate(parts[0]) };
  }
  return {
    startDate: parseSingleIsoDate(parts[0]),
    endDate: parseSingleIsoDate(parts[1]),
  };
}

function parseLocation(location?: string): { city?: string; region?: string; countryCode?: string } {
  if (!location) return {};
  const lower = location.toLowerCase();
  if (lower.includes("quito")) {
    return { city: "Quito", region: "Pichincha", countryCode: "EC" };
  }
  return { city: location };
}

function absoluteUrl(pathOrUrl?: string): string | undefined {
  const valid = safeUrl(pathOrUrl);
  if (!valid) return undefined;
  if (/^https?:\/\//i.test(valid)) return valid;
  if (valid.startsWith("/")) return `${SITE_URL}${valid}`;
  return valid;
}

function defaultDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function toJsonResume(data: ResumeData, meta: JsonResumeMeta): Record<string, unknown> {
  const basics: Record<string, unknown> = {
    name: data.basics.name,
    label: data.basics.headline,
    email: data.basics.email,
    phone: data.basics.phone,
    url: safeUrl(data.basics.website) || SITE_URL,
    summary: data.basics.summary,
    location: parseLocation(data.basics.location),
    profiles: (data.profiles || [])
      .filter((p) => Boolean(safeUrl(p.url)))
      .map((p) => ({
        network: p.network,
        username: p.username || "",
        url: safeUrl(p.url),
      })),
  };
  const imageUrl = absoluteUrl(data.basics.image);
  if (imageUrl) basics.image = imageUrl;

  const work = (data.experience || []).map((job) => {
    const { startDate, endDate } = parseDateRange(job.date);
    const entry: Record<string, unknown> = {
      name: job.company,
      position: job.position,
      summary: extractLeadSummary(job.summary),
      highlights: extractHighlights(job.summary),
    };
    if (job.location) entry.location = job.location;
    const jobUrl = safeUrl(job.url);
    if (jobUrl) entry.url = jobUrl;
    if (startDate) entry.startDate = startDate;
    if (endDate) entry.endDate = endDate;
    return entry;
  });

  const education = (data.education || []).map((edu) => {
    const { startDate, endDate } = parseDateRange(edu.date);
    const entry: Record<string, unknown> = {
      institution: edu.institution,
      area: edu.area,
      studyType: edu.studyType,
    };
    if (edu.score) entry.score = edu.score;
    const eduUrl = safeUrl(edu.url);
    if (eduUrl) entry.url = eduUrl;
    if (endDate) {
      if (startDate) entry.startDate = startDate;
      entry.endDate = endDate;
    } else if (startDate) {
      entry.endDate = startDate;
    }
    return entry;
  });

  const certificates = (data.certifications || []).map((c) => {
    const entry: Record<string, unknown> = {
      name: c.name,
      issuer: c.issuer,
    };
    const date = parseSingleIsoDate(c.date);
    if (date) entry.date = date;
    const certUrl = safeUrl(c.url);
    if (certUrl) entry.url = certUrl;
    return entry;
  });

  const skills = (data.skills || []).map((s) => ({
    name: s.name,
    level: s.level ? LEVEL_MAP[s.level] || "Senior" : "Senior",
    keywords: s.keywords || [],
  }));

  const languages = (data.languages || []).map((l) => ({
    language: l.name,
    fluency: l.description,
  }));

  const projects = (data.projects || []).map((p) => {
    const { startDate, endDate } = parseDateRange(p.date);
    const entry: Record<string, unknown> = {
      name: p.name,
      description: p.description || "",
      keywords: p.keywords || [],
    };
    const projUrl = safeUrl(p.url);
    if (projUrl) entry.url = projUrl;
    if (startDate) entry.startDate = startDate;
    if (endDate) entry.endDate = endDate;
    return entry;
  });

  return {
    $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics,
    work,
    education,
    certificates,
    skills,
    languages,
    projects,
    meta: {
      canonical: meta.canonical,
      pdfUrl: meta.pdfUrl,
      ...(meta.roleFocus ? { roleFocus: meta.roleFocus } : {}),
      ...(meta.slug ? { slug: meta.slug } : {}),
      ...(meta.lang ? { language: meta.lang } : {}),
      lastModified: meta.lastModified || defaultDateStamp(),
    },
  };
}

export interface JsonLdOptions {
  pageUrl: string;
  jsonResumeUrl: string;
  pdfUrl: string;
  directoryUrl?: string;
  lang?: string;
  dateModified?: string;
}

export function toPersonProfileJsonLd(
  data: ResumeData,
  opts: JsonLdOptions
): Record<string, unknown> {
  // Round-robin sample across ALL skill groups so AI, governance & AEO/GEO are always represented.
  const groups = data.skills || [];
  const knowsAboutSet = new Set<string>();
  for (const s of groups) {
    knowsAboutSet.add(s.name);
  }
  for (let idx = 0; idx < 4; idx++) {
    for (const s of groups) {
      const kw = s.keywords?.[idx];
      if (kw) knowsAboutSet.add(kw);
      if (knowsAboutSet.size >= 36) break;
    }
    if (knowsAboutSet.size >= 36) break;
  }
  const knowsAbout = Array.from(knowsAboutSet);

  const seenSchools = new Set<string>();
  const alumniOf = (data.education || [])
    .filter((edu) => {
      if (seenSchools.has(edu.institution)) return false;
      seenSchools.add(edu.institution);
      return true;
    })
    .map((edu) => {
      const eduUrl = safeUrl(edu.url);
      return {
        "@type": "CollegeOrUniversity",
        name: edu.institution,
        ...(eduUrl ? { url: eduUrl } : {}),
      };
    });

  const loc = parseLocation(data.basics.location);
  const address = loc.city
    ? {
        "@type": "PostalAddress",
        addressLocality: loc.city,
        ...(loc.region ? { addressRegion: loc.region } : {}),
        ...(loc.countryCode ? { addressCountry: loc.countryCode } : {}),
      }
    : undefined;

  const subjectOf: Array<Record<string, unknown>> = [
    {
      "@type": "DigitalDocument",
      name: `${data.basics.name} – ${data.basics.headline} (PDF)`,
      encodingFormat: "application/pdf",
      url: opts.pdfUrl,
    },
    {
      "@type": "DigitalDocument",
      name: `${data.basics.name} – JSON Resume`,
      encodingFormat: "application/json",
      url: opts.jsonResumeUrl,
    },
  ];
  if (opts.directoryUrl) {
    subjectOf.push({
      "@type": "DataCatalog",
      name: "Role-Specific Resume Directory (AI & Recruiter Index)",
      encodingFormat: "application/json",
      url: opts.directoryUrl,
    });
  }

  const workUrl = safeUrl(data.experience?.[0]?.url);

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: opts.pageUrl,
    inLanguage: opts.lang || "en",
    dateModified: opts.dateModified || defaultDateStamp(),
    mainEntity: {
      "@type": "Person",
      name: data.basics.name,
      jobTitle: data.basics.headline,
      description: data.basics.summary,
      url: safeUrl(data.basics.website) || SITE_URL,
      ...(absoluteUrl(data.basics.image) ? { image: absoluteUrl(data.basics.image) } : {}),
      email: data.basics.email ? `mailto:${data.basics.email}` : undefined,
      address,
      worksFor: data.experience?.[0]
        ? {
            "@type": "Organization",
            name: data.experience[0].company,
            ...(workUrl ? { url: workUrl } : {}),
          }
        : undefined,
      alumniOf,
      hasCredential: (data.certifications || []).map((c) => ({
        "@type": "EducationalOccupationalCredential",
        name: c.name,
        recognizedBy: { "@type": "Organization", name: c.issuer },
      })),
      sameAs: (data.profiles || []).map((p) => safeUrl(p.url)).filter(Boolean),
      knowsAbout,
      subjectOf,
    },
  };
}

/**
 * XSS-safe serialization for embedding inside <script type="application/ld+json">.
 * Escapes `<`, `>`, `&`, U+2028, and U+2029 so embedded strings can never close the script tag.
 */
export function serializeJsonLd(obj: Record<string, unknown>): string {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
