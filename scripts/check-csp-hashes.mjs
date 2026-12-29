#!/usr/bin/env node
/**
 * Post-build CSP hash guard.
 *
 * Scans every HTML file in ./dist using a state-aware HTML5 tag/comment/attribute
 * tokenizer (not a fragile regex) for inline <script> blocks.
 * Non-executable `<script type="application/ld+json">` data blocks are exempt
 * from script-src hashing ONLY when they have a single exact `type` attribute
 * equal to `application/ld+json`, no `src`, no `on*` handler attributes, no
 * `</script` sequence, and valid JSON syntax.
 */

import { readFileSync, readdirSync, statSync } from "fs";
import { createHash } from "crypto";
import { join, resolve } from "path";
import { fileURLToPath } from "url";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../");
const DIST = join(ROOT, "dist");
const HEADERS = join(ROOT, "public/_headers");

// ── helpers ──────────────────────────────────────────────────────────────────

export function sha256b64(text) {
  return createHash("sha256").update(text).digest("base64");
}

function htmlFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...htmlFiles(full));
    } else if (entry.endsWith(".html")) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Parse opening-tag attributes into an array of { name, value } pairs.
 * Handles double-quoted, single-quoted, unquoted, and boolean attributes.
 */
export function parseTagAttributes(attrStr) {
  const attrs = [];
  let i = 0;
  const n = attrStr.length;
  while (i < n) {
    while (i < n && /[\s/]/.test(attrStr[i])) i++;
    if (i >= n) break;
    const nameStart = i;
    while (i < n && !/[\s=/>]/.test(attrStr[i])) i++;
    const name = attrStr.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }
    while (i < n && /\s/.test(attrStr[i])) i++;
    let value = "";
    if (i < n && attrStr[i] === "=") {
      i++;
      while (i < n && /\s/.test(attrStr[i])) i++;
      if (i < n && (attrStr[i] === '"' || attrStr[i] === "'")) {
        const quote = attrStr[i++];
        const valStart = i;
        while (i < n && attrStr[i] !== quote) i++;
        value = attrStr.slice(valStart, i);
        if (i < n) i++;
      } else {
        const valStart = i;
        while (i < n && !/[\s>]/.test(attrStr[i])) i++;
        value = attrStr.slice(valStart, i);
      }
    }
    attrs.push({ name, value });
  }
  return attrs;
}

/**
 * Strict JSON-LD check against parsed attribute list (exact attribute names,
 * no `data-type` / `data-src` confusion).
 */
export function isStrictJsonLdAttrs(attrStr) {
  const attrs = parseTagAttributes(attrStr);
  const typeAttrs = attrs.filter((a) => a.name === "type");
  if (typeAttrs.length !== 1) return false;
  if (typeAttrs[0].value.trim().toLowerCase() !== "application/ld+json") return false;
  if (attrs.some((a) => a.name === "src")) return false;
  if (attrs.some((a) => a.name.startsWith("on"))) return false;
  return true;
}

/**
 * Walk HTML ignoring HTML comments and quoted attribute values so `<script>`
 * inside comments or `>` inside attribute quotes never confuse parsing.
 */
export function analyzeInlineScripts(html) {
  const executableScripts = [];
  const invalidJsonLd = [];
  let i = 0;
  const n = html.length;

  while (i < n) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;

    // Skip HTML comments <!-- ... -->
    if (html.startsWith("<!--", lt)) {
      const endComment = html.indexOf("-->", lt + 4);
      i = endComment === -1 ? n : endComment + 3;
      continue;
    }

    // Check for <script ...> (must be followed by whitespace, /, or >)
    const slice = html.slice(lt, lt + 8).toLowerCase();
    if (/^<script(?=[\s/>])/.test(slice)) {
      // Scan opening tag respecting quoted attribute values
      let j = lt + 7;
      let quote = null;
      while (j < n) {
        const ch = html[j];
        if (quote) {
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === ">") {
          break;
        }
        j++;
      }
      if (j >= n) break;
      const attrStr = html.slice(lt + 7, j);
      const attrs = parseTagAttributes(attrStr);
      const contentStart = j + 1;

      // Find HTML5 closing tag </script\s*>
      const closeRe = /<\/script[\t\n\f\r /]*>/gi;
      closeRe.lastIndex = contentStart;
      const closeMatch = closeRe.exec(html);
      const contentEnd = closeMatch ? closeMatch.index : n;
      const content = html.slice(contentStart, contentEnd);
      i = closeMatch ? closeMatch.index + closeMatch[0].length : n;

      // Exact `src` attribute only (never `data-src` or `title="src=x"`)
      if (attrs.some((a) => a.name === "src")) continue;

      if (isStrictJsonLdAttrs(attrStr)) {
        if (/<\/script/i.test(content)) {
          invalidJsonLd.push("JSON-LD block contains closing script sequence");
          continue;
        }
        try {
          JSON.parse(content);
        } catch (err) {
          invalidJsonLd.push(`Malformed JSON-LD: ${err.message}`);
        }
        continue;
      }

      if (content.trim()) executableScripts.push(content);
      continue;
    }

    i = lt + 1;
  }

  return { executableScripts, invalidJsonLd };
}

export function checkDistCsp({ distDir = DIST, headersPath = HEADERS } = {}) {
  const headersText = readFileSync(headersPath, "utf8");
  const files = htmlFiles(distDir);

  // `docs-admin` is a local-only Decap surface excluded from deployed assets.
  const PERMISSIVE_PREFIXES = [join(distDir, "docs-admin")];

  const missing = new Map();
  const jsonLdErrors = [];

  for (const file of files) {
    if (PERMISSIVE_PREFIXES.some((p) => file.startsWith(p))) continue;
    const html = readFileSync(file, "utf8");
    const { executableScripts, invalidJsonLd } = analyzeInlineScripts(html);
    for (const msg of invalidJsonLd) {
      jsonLdErrors.push({ file: file.replace(distDir, "./dist"), message: msg });
    }
    for (const content of executableScripts) {
      const hash = `'sha256-${sha256b64(content)}'`;
      if (!headersText.includes(hash) && !missing.has(hash)) {
        missing.set(hash, file.replace(distDir, "./dist"));
      }
    }
  }

  return { missing, jsonLdErrors };
}

// ── CLI entrypoint ───────────────────────────────────────────────────────────

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { missing, jsonLdErrors } = checkDistCsp();

  if (jsonLdErrors.length > 0) {
    console.error(`\n❌  CSP/JSON-LD check FAILED — ${jsonLdErrors.length} invalid JSON-LD block(s):\n`);
    for (const err of jsonLdErrors) {
      console.error(`  ${err.file}: ${err.message}`);
    }
    process.exit(1);
  }

  if (missing.size === 0) {
    console.log("✅  CSP hash check passed — all inline scripts are covered and JSON-LD blocks are valid.");
    process.exit(0);
  }

  console.error(
    `\n❌  CSP hash check FAILED — ${missing.size} inline script(s) not in public/_headers:\n`
  );
  for (const [hash, file] of missing) {
    console.error(`  ${hash}`);
    console.error(`    first seen: ${file}\n`);
  }
  console.error(
    "Add the hashes above to the script-src in public/_headers, then rebuild.\n"
  );
  process.exit(1);
}
