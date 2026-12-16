import { readdirSync, readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../public/fp/", import.meta.url));
const scriptureConfig = require(resolve(root, "_assets/js/scripture-config.js"));
const locales = ["en", "es", "fr", "pt", "pt-eu", "zh"];

/** Validate complete, ordered single-chapter verse coverage, not just file presence. */
export function validatePassage(data, slug, language) {
  const errors = [];
  const match = /^(.+?)-(\d+)-(\d+)(?:-(\d+))?$/.exec(slug);
  if (!match) return ["unsupported passage filename"];
  const [, book, chapter, first, last = first] = match;
  if (data.slug !== slug) errors.push("slug differs from filename");
  if (data.language !== language) errors.push("language differs from library directory");
  if (data.chapter !== Number(chapter)) errors.push("chapter differs from filename");
  if (data.book?.toLowerCase().replaceAll(" ", "-") !== book) errors.push("book differs from filename");
  if (!data.version || !data.display) errors.push("missing version or display label");
  const verses = data.verses;
  if (!Array.isArray(verses) || !verses.every((v) =>
    Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) &&
    typeof v[1] === "string")) {
    return [...errors, "invalid verse data"];
  }
  if (verses.some(([, text]) => !text.trim())) {
    errors.push("empty verse text: verify whether this is an intentional translation omission");
  }
  const expected = Array.from({ length: Math.max(0, Number(last) - Number(first) + 1) },
    (_, i) => Number(first) + i);
  if (!expected.length || JSON.stringify(verses.map(([n]) => n)) !== JSON.stringify(expected)) {
    errors.push("verse sequence is incomplete, duplicated or out of order");
  }
  return errors;
}

function filesBelow(directory, filename) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? filesBelow(path, filename)
      : filename(entry.name) ? [path] : [];
  });
}

function matchesSeries(relPagePath, series) {
  if (!series) return true;
  const isFfl = relPagePath === "faithful-for-life/index.html" ||
    relPagePath.startsWith("faithful-for-life/");
  if (series === "faithful-for-life") return isFfl;
  if (series === "first-principles") return !isFfl;
  throw new Error(`Unknown series: ${series}`);
}

export function auditScriptures({ locale, study, series } = {}) {
  const report = {
    libraries: [],
    references: 0,
    canonicalReferences: [],
    summary: {
      legacyCount: 0,
      canonicalCount: 0,
      validCanonical: 0,
      completeLocal: 0,
      verifiedLocalEdition: 0,
      configuredExternal: 0,
      verifiedExternal: 0,
      unsupportedEdition: 0,
      unknownLocalEdition: 0,
    },
    issues: [],
  };
  const issue = (path, problem) => report.issues.push({
    path: relative(root, path), problem,
  });
  const selected = locale ? [locale] : locales;
  if (selected.some((value) => !locales.includes(value))) throw new Error("Unknown locale");
  for (const routeLocale of selected) {
    const directory = resolve(root, routeLocale);
    // Read the HTML lang value: pt-eu intentionally uses the pt scripture library.
    const pages = filesBelow(directory, (name) => name === "index.html")
      .filter((path) => {
        const rel = relative(directory, path);
        if (study && rel !== `${study}/index.html`) return false;
        return matchesSeries(rel, series);
      });
    if (study && pages.length === 0) {
      issue(resolve(directory, study, "index.html"), "study page not found");
    }
    const libraries = new Map();
    for (const path of pages) {
      const html = readFileSync(path, "utf8");
      const language = /<html\b[^>]*\blang=["']([^"']+)["']/i.exec(html)?.[1];
      if (!language) { issue(path, "missing HTML language"); continue; }
      const library = resolve(directory, "_assets/scriptures", language);
      if (!libraries.has(library)) libraries.set(library, new Set());
      const stripped = html.replace(/<!--[\s\S]*?-->/g, "");

      /* Legacy data-scripture tags */
      const legacyTags = stripped.match(/<[^>]*\bdata-scripture=["'][^>]+>/g) || [];
      for (const tag of legacyTags) {
        report.references++;
        report.summary.legacyCount++;
        const reference = /\bdata-scripture=["']([^"']+)["']/.exec(tag)[1];
        const parts = reference.split(",");
        if (![3, 4].includes(parts.length) || !parts.slice(1).every((n) => /^\d+$/.test(n)) ||
            (parts.length === 4 && Number(parts[3]) < Number(parts[2]))) {
          issue(path, `unsupported reference: ${reference}`);
          continue;
        }
        const slug = reference.toLowerCase().replaceAll(",", "-").replaceAll(" ", "-");
        const passagePath = resolve(library, `${slug}.json`);
        if (existsSync(passagePath)) libraries.get(library).add(passagePath);
        if (/\bdata-scripture-offline=["']false["']/.test(tag)) {
          issue(path, `explicitly unavailable: ${slug}`);
        } else if (!existsSync(passagePath)) {
          issue(path, `missing passage: ${slug}`);
        }
      }

      /* Canonical data-scripture-ref tags (Option D) */
      const canonicalTags = stripped.match(/<[^>]*\bdata-scripture-ref=["'][^>]+>/g) || [];
      for (const tag of canonicalTags) {
        report.references++;
        report.summary.canonicalCount++;
        const rawRef = /\bdata-scripture-ref=["']([^"']+)["']/.exec(tag)[1];
        const explicitVersion = /\bdata-scripture-version=["']([^"']+)["']/.exec(tag)?.[1] || null;
        const parsed = scriptureConfig.parseCanonicalRef(rawRef);
        const edition = scriptureConfig.resolveEdition(routeLocale, explicitVersion);

        if (!parsed.valid) {
          issue(path, `invalid canonical reference: ${rawRef} (${parsed.error})`);
          report.canonicalReferences.push({
            path: relative(root, path),
            locale: routeLocale,
            canonical: rawRef,
            edition: edition.id,
            validCanonical: false,
            completeLocal: false,
            verifiedLocalEdition: false,
            configuredExternal: false,
            verifiedExternal: false,
            unsupportedEdition: !edition.known || !edition.bgSupported,
            unknownLocalEdition: !edition.localEditionVerified,
            externalUrl: null,
            redistributionAuthorization: "unverified-in-repo",
          });
          continue;
        }

        report.summary.validCanonical++;
        const passagePath = parsed.localSlug ? resolve(library, `${parsed.localSlug}.json`) : null;
        const completeLocal = Boolean(passagePath && existsSync(passagePath));
        if (completeLocal) {
          libraries.get(library).add(passagePath);
          report.summary.completeLocal++;
        }
        const verifiedLocalEdition = completeLocal && Boolean(edition.localEditionVerified);
        if (verifiedLocalEdition) report.summary.verifiedLocalEdition++;
        const unknownLocalEdition = !edition.localEditionVerified;
        if (unknownLocalEdition) report.summary.unknownLocalEdition++;

        const bg = scriptureConfig.buildBibleGatewayUrl(parsed, routeLocale, explicitVersion);
        const unsupportedEdition = !edition.known || !edition.bgSupported;
        if (unsupportedEdition) {
          report.summary.unsupportedEdition++;
          if (!edition.known) {
            issue(path, `unknown Bible edition override: ${explicitVersion}`);
          }
        }
        if (bg.ok) report.summary.configuredExternal++;

        report.canonicalReferences.push({
          path: relative(root, path),
          locale: routeLocale,
          canonical: parsed.canonical,
          format: parsed.format,
          displayRef: parsed.displayRef,
          edition: edition.id,
          validCanonical: true,
          completeLocal,
          verifiedLocalEdition,
          configuredExternal: bg.ok,
          verifiedExternal: false, // Deterministic offline audit never assumes live external availability
          unsupportedEdition,
          unknownLocalEdition,
          externalUrl: bg.ok ? bg.url : null,
          redistributionAuthorization: "unverified-in-repo",
        });
      }
    }
    for (const [library, referencedFiles] of libraries) {
      const language = basename(library);
      const files = (study || series) ? [...referencedFiles].sort()
        : filesBelow(library, (name) => name.endsWith(".json"));
      const uniqueVerses = new Set();
      for (const path of files) {
        try {
          const data = JSON.parse(readFileSync(path, "utf8"));
          for (const error of validatePassage(data, basename(path, ".json"), language)) issue(path, error);
          for (const [verse] of Array.isArray(data.verses) ? data.verses : []) {
            uniqueVerses.add(`${data.book}:${data.chapter}:${verse}`);
          }
        } catch (error) {
          issue(path, `invalid passage JSON: ${error.message}`);
        }
      }
      report.libraries.push({ locale: routeLocale, language, files: files.length, uniqueVerses: uniqueVerses.size });
    }
  }
  return report;
}

export function formatCanonicalCsv(report) {
  const header = [
    "path", "locale", "canonical", "format", "displayRef", "edition",
    "validCanonical", "completeLocal", "verifiedLocalEdition",
    "configuredExternal", "verifiedExternal", "unsupportedEdition",
    "unknownLocalEdition", "externalUrl", "redistributionAuthorization",
  ].join(",");
  const esc = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = report.canonicalReferences.map((r) => [
    r.path, r.locale, r.canonical, r.format || "", r.displayRef || "", r.edition,
    r.validCanonical, r.completeLocal, r.verifiedLocalEdition,
    r.configuredExternal, r.verifiedExternal, r.unsupportedEdition,
    r.unknownLocalEdition, r.externalUrl || "", r.redistributionAuthorization,
  ].map(esc).join(","));
  return [header, ...rows].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argument = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split("=")[1];
  const format = argument("format") || "json";
  const report = auditScriptures({
    locale: argument("locale"),
    study: argument("study"),
    series: argument("series"),
  });
  if (format === "csv") {
    console.log(formatCanonicalCsv(report));
  } else if (format === "text") {
    console.log(
      `References: ${report.references} (legacy: ${report.summary.legacyCount}, canonical: ${report.summary.canonicalCount})\n` +
      `Canonical valid: ${report.summary.validCanonical}, complete local: ${report.summary.completeLocal}, ` +
      `configured external: ${report.summary.configuredExternal}, unsupported edition: ${report.summary.unsupportedEdition}\n` +
      `Issues: ${report.issues.length}`,
    );
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
  process.exitCode = report.issues.length ? 1 : 0;
}
