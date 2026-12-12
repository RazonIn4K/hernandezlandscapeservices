#!/usr/bin/env node

import fs from 'node:fs';
import { imageSize } from './image-size.mjs';
import { TWINS } from './site-header.mjs';
import { serviceLinks } from './services.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_ORIGIN = 'https://hernandezlandscapeservices.com';
const EXCLUDED_DIRS = new Set([
  '.claude',
  '.delta',
  '.git',
  '_media-archive',
  'client-previews',
  'node_modules',
  'playwright-report',
  'publish',
  'test-results',
  'tmp',
]);
// Legacy redirects share their destination's canonical and link preview.
const REDIRECTS = new Set(['gallery.html', 'videos.html']);
const BANNED_EXTERNAL_LINKS = [
  {
    label: 'incorrect Yelp entity link',
    pattern: /yelp\.com\/biz\/hernandez-lawn-care-chicago/i,
  },
];

// SERP display limits (measured on entity-decoded text).
const TITLE_MAX_LENGTH = 60;
const DESCRIPTION_MIN_LENGTH = 70;
const DESCRIPTION_MAX_LENGTH = 155;

// Standard favicon/manifest head block — the exact asset set index.html ships.
// Every shipped page must reference all of these (P1-8).
const FAVICON_REQUIREMENTS = [
  { label: 'favicon.ico icon link', pattern: /<link\b[^>]*rel=["']icon["'][^>]*href=["']\/favicon\.ico["'][^>]*>/i },
  { label: 'favicon-32x32.png icon link', pattern: /<link\b[^>]*rel=["']icon["'][^>]*href=["']\/favicon-32x32\.png["'][^>]*>/i },
  { label: 'favicon-16x16.png icon link', pattern: /<link\b[^>]*rel=["']icon["'][^>]*href=["']\/favicon-16x16\.png["'][^>]*>/i },
  { label: 'apple-touch-icon link', pattern: /<link\b[^>]*rel=["']apple-touch-icon["'][^>]*href=["']\/apple-touch-icon\.png["'][^>]*>/i },
  { label: 'manifest link', pattern: /<link\b[^>]*rel=["']manifest["'][^>]*href=["']\/manifest\.json["'][^>]*>/i },
  { label: 'theme-color meta', pattern: /<meta\b[^>]*name=["']theme-color["'][^>]*>/i },
];

// Placeholder-href lint (P1-10): hrefs must never ship placeholder values.
const PLACEHOLDER_HREF_PATTERN = /YOUR_|PLACEHOLDER|g\.page\/r\/YOUR|\{\{/i;
// No exceptions: all placeholder URLs must be removed before shipping.
const PLACEHOLDER_HREF_EXCEPTIONS = [];

const failures = [];
const warnings = [];

const fail = (message) => failures.push(message);
const warn = (message) => warnings.push(message);

const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function walk(dir = ROOT) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      files.push(...walk(path.join(dir, entry.name)));
      continue;
    }

    if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(path.relative(ROOT, path.join(dir, entry.name)));
    }
  }

  return files.sort();
}

function matchAttr(html, tagPattern, attrName) {
  const tag = html.match(tagPattern)?.[0];
  if (!tag) return '';
  const attr = tag.match(new RegExp(`${attrName}=["']([^"']+)["']`, 'i'));
  return attr?.[1]?.trim() ?? '';
}

function extractMeta(html, name) {
  return matchAttr(
    html,
    new RegExp(`<meta\\b(?=[^>]*\\bname=["']${name}["'])[^>]*>`, 'i'),
    'content',
  );
}

function extractProperty(html, property) {
  return matchAttr(
    html,
    new RegExp(`<meta\\b(?=[^>]*\\bproperty=["']${property}["'])[^>]*>`, 'i'),
    'content',
  );
}

function extractCanonical(html) {
  return matchAttr(
    html,
    /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i,
    'href',
  );
}

function extractTitle(html) {
  return html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() ?? '';
}

// Decode the handful of entities used in this repo so length checks measure
// rendered characters (e.g. "&amp;" counts as 1), matching what SERPs show.
function decodeEntities(text) {
  return text
    .replace(/&amp;|&#38;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

// Validate the questions that are published in structured data. A visible
// FAQ is useful to customers even on pages with no FAQ schema.
function checkFaq(file, body, graph = []) {
  const questions = graph.filter(node => node['@type'] === 'FAQPage').flatMap(node => node.mainEntity);
  if (!questions.length) return;
  const normalize = (value = '') => decodeEntities(value.replace(/<[^>]*>/g, ''))
    .replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  const visible = new Map();
  for (const [, group] of body.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/gi)) {
    const match = group.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*)/i);
    if (match) visible.set(normalize(match[1]), normalize(match[2]));
  }
  for (const question of questions) {
    const name = normalize(question?.name);
    const answer = normalize(question?.acceptedAnswer?.text);
    if (!name || !answer || visible.get(name) !== answer) {
      fail(`${file}: FAQ structured data differs from the visible answer for "${name}"`);
    }
  }
}

function checkPlaceholderHrefs(relPath, html) {
  const lines = html.split('\n');
  for (let i = 0; i < lines.length; i++) {
    for (const match of lines[i].matchAll(/href=["']([^"']*)["']/gi)) {
      const href = match[1];
      if (!PLACEHOLDER_HREF_PATTERN.test(href)) continue;

      const exception = PLACEHOLDER_HREF_EXCEPTIONS.find(
        (entry) => entry.file === relPath && entry.href === href,
      );
      if (exception) {
        // The exception only holds while its TODO comment is anchored within
        // the 5 lines directly above the placeholder href.
        const context = lines.slice(Math.max(0, i - 5), i).join('\n');
        if (context.includes(exception.anchorComment)) {
          warn(`${relPath}:${i + 1}: placeholder href allowed by documented ${exception.anchorComment} exception (pending B-1): ${href}`);
          continue;
        }
      }
      fail(`${relPath}:${i + 1}: placeholder href must not ship: ${href}`);
    }
  }
}

function isGoogleVerification(html) {
  return html.trim().startsWith('google-site-verification:');
}

function localPathForUrl(url) {
  if (!url.startsWith(`${SITE_ORIGIN}/`)) return '';
  return decodeURI(url.slice(SITE_ORIGIN.length + 1));
}

function fileExistsForPublicUrl(url) {
  const relPath = localPathForUrl(url);
  return relPath && fs.existsSync(path.join(ROOT, relPath));
}

const htmlFiles = walk();
const indexableCanonicals = new Map();
const graphs = new Map();
const noindexCanonicals = new Map();

for (const relPath of htmlFiles) {
  const html = read(relPath);
  if (isGoogleVerification(html)) continue;

  for (const bannedLink of BANNED_EXTERNAL_LINKS) {
    if (bannedLink.pattern.test(html)) {
      fail(`${relPath}: contains ${bannedLink.label}`);
    }
  }

  const title = extractTitle(html);
  const description = extractMeta(html, 'description');
  const robots = extractMeta(html, 'robots').toLowerCase();
  const canonical = extractCanonical(html);
  const isNoindex = robots.includes('noindex');
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;

  if (!title) fail(`${relPath}: missing <title>`);
  if (title && decodeEntities(title).length > TITLE_MAX_LENGTH) {
    fail(`${relPath}: title is ${decodeEntities(title).length} characters (max ${TITLE_MAX_LENGTH})`);
  }
  if (h1Count !== 1) fail(`${relPath}: expected exactly one <h1>, found ${h1Count}`);

  for (const requirement of FAVICON_REQUIREMENTS) {
    if (!requirement.pattern.test(html)) {
      fail(`${relPath}: missing ${requirement.label} (standard favicon head block)`);
    }
  }

  checkPlaceholderHrefs(relPath, html);

  if (canonical && !canonical.startsWith(`${SITE_ORIGIN}/`)) {
    fail(`${relPath}: canonical must be an absolute ${SITE_ORIGIN} URL`);
  }

  if (isNoindex) {
    if (!robots) fail(`${relPath}: noindex page is missing robots meta`);
    if (canonical) noindexCanonicals.set(canonical, relPath);
  } else {
    if (!description) fail(`${relPath}: indexable page is missing meta description`);
    if (!canonical) fail(`${relPath}: indexable page is missing canonical link`);
    if (description) {
      const decodedLength = decodeEntities(description).length;
      if (decodedLength < DESCRIPTION_MIN_LENGTH || decodedLength > DESCRIPTION_MAX_LENGTH) {
        fail(`${relPath}: meta description is ${decodedLength} characters (must be ${DESCRIPTION_MIN_LENGTH}-${DESCRIPTION_MAX_LENGTH})`);
      }
    }
    if (canonical && !REDIRECTS.has(relPath)) {
      if (indexableCanonicals.has(canonical)) fail(`Duplicate canonical: ${canonical}`);
      indexableCanonicals.set(canonical, relPath);
    }

    if (!REDIRECTS.has(relPath)) {
      const ogTitle = extractProperty(html, 'og:title');
      const ogDescription = extractProperty(html, 'og:description');
      const ogImage = extractProperty(html, 'og:image');
      const ogImageAlt = extractProperty(html, 'og:image:alt');
      const ogUrl = extractProperty(html, 'og:url');
      const twitterCard = extractMeta(html, 'twitter:card');
      const twitterTitle = extractMeta(html, 'twitter:title');
      const twitterDescription = extractMeta(html, 'twitter:description');
      const twitterImage = extractMeta(html, 'twitter:image');
      const twitterImageAlt = extractMeta(html, 'twitter:image:alt');

      if (!ogTitle) fail(`${relPath}: missing og:title`);
      if (!ogDescription) fail(`${relPath}: missing og:description`);
      if (!ogImage) fail(`${relPath}: missing og:image`);
      if (!ogImageAlt) fail(`${relPath}: missing og:image:alt`);
      if (!ogUrl || ogUrl !== canonical) fail(`${relPath}: og:url must match the canonical`);
      if (!twitterCard) fail(`${relPath}: missing twitter:card`);
      if (!twitterTitle) fail(`${relPath}: missing twitter:title`);
      if (!twitterDescription) fail(`${relPath}: missing twitter:description`);
      if (!twitterImage) fail(`${relPath}: missing twitter:image`);
      if (!twitterImageAlt) fail(`${relPath}: missing twitter:image:alt`);
      if (ogImage && !fileExistsForPublicUrl(ogImage)) {
        fail(`${relPath}: og:image does not map to a local public file: ${ogImage}`);
      } else if (ogImage) {
        const [width, height] = imageSize(localPathForUrl(ogImage));
        if (Number(extractProperty(html, 'og:image:width')) !== width ||
            Number(extractProperty(html, 'og:image:height')) !== height) {
          fail(`${relPath}: expected og:image dimensions of ${width} × ${height}`);
        }
      }
      if (twitterImage && !fileExistsForPublicUrl(twitterImage)) {
        fail(`${relPath}: twitter:image does not map to a local public file: ${twitterImage}`);
      }
    }
  }

  const jsonLdBlocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [index, block] of jsonLdBlocks.entries()) {
    try {
      const data = JSON.parse(block[1].trim());
      if (!graphs.has(canonical)) graphs.set(canonical, []);
      graphs.get(canonical).push(...(data['@graph'] ?? [data]));
      if (data['@context'] !== 'https://schema.org') {
        fail(`${relPath}: JSON-LD block ${index + 1} is missing https://schema.org context`);
      }
    } catch (error) {
      fail(`${relPath}: JSON-LD block ${index + 1} is invalid JSON (${error.message})`);
    }
  }
}

// Follow real anchors from the published home. A reciprocal hreflang link
// alone is not an entry point for a visitor looking for a service or town.
const pages = new Map();
const titles = new Map();
const descriptions = new Map();
const pairedRoutes = ['/', ...TWINS];
for (const [canonical, file] of indexableCanonicals) {
  const html = read(file);
  const title = decodeEntities(extractTitle(html));
  if (titles.has(title)) fail(`${file}: same title as ${titles.get(title)}`);
  titles.set(title, file);
  const description = decodeEntities(extractMeta(html, 'description'));
  if (descriptions.has(description)) fail(`${file}: same description as ${descriptions.get(description)}`);
  descriptions.set(description, file);
  if (canonical !== SITE_ORIGIN + '/' + file.replace(/index\.html$/, '')) {
    fail(`${file}: canonical URL does not match its public path`);
  }
  const body = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  checkFaq(file, body, graphs.get(canonical));
  const ids = new Set([...body.matchAll(/\sid=["']([^"']+)["']/gi)].map((m) => m[1]));
  const links = new Set();
  for (const [tag] of body.matchAll(/<a(?=\s|>)[^>]*>/gi)) {
    const href = tag.match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
    if (!href) {
      fail(`${file}: anchor needs a destination: ${tag}`);
      continue;
    }
    const link = new URL(decodeEntities(href), canonical);
    if (link.origin !== SITE_ORIGIN) continue;
    if (file.startsWith('es/') && pairedRoutes.includes(link.pathname) &&
        !/\s(?:href)?lang=["']en["']/i.test(tag)) {
      fail(`${file}: use /es${link.pathname} or mark the language switch explicitly`);
    }
    links.add(link.href);
  }
  pages.set(canonical, { file, html, ids, links });
}

const reached = new Set([SITE_ORIGIN + '/']);
for (const url of reached) {
  const page = pages.get(url);
  if (!page) continue;
  for (const href of page.links) {
    const { origin, pathname, hash } = new URL(href);
    const target = origin + pathname;
    if (pages.has(target)) {
      reached.add(target);
      if (hash && !pages.get(target).ids.has(decodeURIComponent(hash.slice(1)))) {
        fail(`${page.file}: missing section ${pathname}${hash}`);
      }
    } else if (!fileExistsForPublicUrl(target + (pathname.endsWith('/') ? 'index.html' : ''))) {
      fail(`${page.file}: broken local link ${pathname}`);
    }
  }
}
for (const [url, { file }] of pages) {
  if (!reached.has(url)) fail(`${file}: no path of internal links from the homepage`);
}

for (const route of pairedRoutes) {
  const en = SITE_ORIGIN + route;
  const es = SITE_ORIGIN + '/es' + route;
  for (const [lang, url] of Object.entries({ en, es })) {
    const page = pages.get(url);
    if (!page) {
      fail(`Missing indexable ${lang} page for ${route}`);
      continue;
    }
    const { file, html } = page;
    if (matchAttr(html, /<html\b[^>]+>/i, 'lang') !== lang) fail(`${file}: wrong document language`);
    if (extractProperty(html, 'og:locale') !== lang + '_US' ||
        extractProperty(html, 'og:locale:alternate') !== (lang === 'es' ? 'en_US' : 'es_US')) {
      fail(`${file}: link preview language does not match the bilingual page pair`);
    }
    const links = [...html.matchAll(/<link\b[^>]*\bhreflang=["']([^"']+)["'][^>]*>/gi)];
    for (const [code, expected] of Object.entries({ en, es, 'x-default': en })) {
      const matches = links.filter((m) => m[1] === code);
      if (matches.length !== 1 || matchAttr(matches[0][0], /<link\b[^>]*>/i, 'href') !== expected) {
        fail(`${file}: expected one hreflang="${code}" pointing to ${expected}`);
      }
    }
  }
}

// Both localized catalogs must lead to the same service entities as their pages.
for (const lang of ['en', 'es']) {
  const home = SITE_ORIGIN + (lang === 'es' ? '/es/' : '/');
  const catalog = graphs.get(home)?.find((node) => node.hasOfferCatalog)?.hasOfferCatalog;
  const offers = catalog?.itemListElement?.map((offer) => offer.itemOffered) ?? [];
  const services = serviceLinks(lang);
  if (offers.length !== services.length) fail(`${home}: service catalog is incomplete or duplicated`);
  for (const { route } of services) {
    const url = SITE_ORIGIN + route;
    const matches = (node) => node?.['@type'] === 'Service' && node.url === url && node['@id'] === url + '#service';
    const service = graphs.get(url)?.find(matches);
    if (!service) fail(`${route}: missing matching Service URL and @id`);
    if (!service?.image || !fileExistsForPublicUrl(service.image)) fail(`${route}: missing service photo`);
    if (lang === 'es' && service) {
      const en = graphs.get(url.replace('/es/', '/'))?.find((node) => node['@type'] === 'Service');
      const towns = (entry) => (entry?.areaServed ?? []).map((town) => town.name).sort().join('|');
      if (towns(service) !== towns(en)) fail(`${route}: service areas differ between languages`);
    }
    if (!offers.some(matches)) fail(`${home}: missing catalog link to ${route}`);
  }
}

const sitemap = read('sitemap.xml');
const sitemapUrls = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]));
if (sitemapUrls.size !== (sitemap.match(/<loc>/g) ?? []).length) fail('sitemap.xml: duplicate page URLs');
for (const url of sitemapUrls) {
  if (!indexableCanonicals.has(url)) fail(`sitemap.xml: no corresponding indexable page for ${url}`);
}
for (const [canonical, relPath] of indexableCanonicals) {
  if (!sitemapUrls.has(canonical)) {
    fail(`${relPath}: indexable canonical is missing from sitemap.xml (${canonical})`);
  }
}
for (const [canonical, relPath] of noindexCanonicals) {
  if (sitemapUrls.has(canonical)) {
    fail(`${relPath}: noindex canonical is listed in sitemap.xml (${canonical})`);
  }
}

// Sitemap media must be present on the page named by each entry. The same
// photo can appear on a service page and in both language galleries.
for (const [entry] of sitemap.matchAll(/<url>[\s\S]*?<\/url>/g)) {
  const url = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
  const page = pages.get(url);
  if (!page) continue;
  const sources = new Set([...page.html.matchAll(/<(?:img|source)\b[^>]*\ssrc=["']([^"']+)["']/gi)]
    .map((m) => new URL(decodeEntities(m[1]), url).href));
  const listed = new Set();
  for (const match of entry.matchAll(/<(image:loc|video:content_loc)>([^<]+)<\/\1>/g)) {
    const asset = decodeEntities(match[2]);
    if (!sources.has(asset) || !fileExistsForPublicUrl(asset)) {
      fail(`sitemap.xml: missing media on ${page.file}: ${asset}`);
    }
    if (listed.has(asset)) fail(`sitemap.xml: duplicate media on ${page.file}: ${asset}`);
    listed.add(asset);
  }
}

const robotsTxt = read('robots.txt');
if (!/Sitemap:\s*https:\/\/hernandezlandscapeservices\.com\/sitemap\.xml/i.test(robotsTxt)) {
  fail('robots.txt: missing absolute sitemap URL');
}

try {
  const schema = JSON.parse(read('schema.jsonld'));
  if (schema['@context'] !== 'https://schema.org') {
    fail('schema.jsonld: missing https://schema.org context');
  }
} catch (error) {
  fail(`schema.jsonld: invalid JSON (${error.message})`);
}

console.log(`SEO check: ${htmlFiles.length} HTML files scanned`);
console.log(`  indexable pages: ${indexableCanonicals.size}, reachable from home: ${reached.size}, language pairs: ${pairedRoutes.length}`);
console.log(`  noindex pages with canonical: ${noindexCanonicals.size}`);
if (warnings.length) {
  console.warn(`Warnings (${warnings.length}):`);
  for (const message of warnings) console.warn(`  - ${message}`);
}
if (failures.length) {
  console.error(`SEO check failed with ${failures.length} issue(s):`);
  for (const message of failures) console.error(`  - ${message}`);
  process.exit(1);
}

console.log('SEO check passed.');
