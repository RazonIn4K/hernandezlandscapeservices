#!/usr/bin/env node
/**
 * update-media.mjs — regenerate every gallery/media surface from media/gallery.json.
 *
 * Usage: npm run media:update   (or: node scripts/update-media.mjs)
 *        npm run media:check    (--check: validate + exit 1 on drift, write nothing;
 *                                run by CI so a manifest/page mismatch fails the deploy)
 *
 * media/gallery.json is the single source of truth for gallery/carousel/video
 * media. This script:
 *   1. validates the manifest (required fields, files exist on disk, surface
 *      lists reference real items of the right type);
 *   2. regenerates, between explicit START/END markers:
 *        - the photo cards in gallery/index.html  (GALLERY:GENERATED)
 *        - the video cards in videos/index.html   (VIDEOS:GENERATED)
 *        - the staticImages array in assets/js/static-gallery.js
 *                                                 (GALLERY-DATA:GENERATED)
 *        - the gallery <image:image> entries and the videos <video:video>
 *          entries in sitemap.xml                 (GALLERY-IMAGES / GALLERY-VIDEOS)
 *        - both languages' project URLs in sitemap.xml (PROJECT-VIDEOS)
 *   3. writes a complete page per language for each featured video with a
 *      watch entry. Other generated surfaces use only the markers above.
 *
 * The script is idempotent: running it twice produces zero diff. It is
 * build-time generation into committed HTML (not runtime JS rendering), so
 * crawlers see the full markup. Requires Node 22+; no dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { withIconSprite } from './icons.mjs';
import { LANG_NAMES, renderLeadPoster, renderVideoCards, renderVideoSchema, videoCategory, watchPath } from './video-library.mjs';
import { projectVideoPage } from './project-video-page.mjs';
import { renderPhotoSchema } from './photo-library.mjs';
import { imageSize } from './image-size.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = path.join(ROOT, 'media', 'gallery.json');
const CHECK_MODE = process.argv.includes('--check');

// Captions are written in both languages in the site dictionary. Keep the
// visible English text in the static markup and let build-es-gallery.mjs write
// a fully translated Spanish page at build time.
const i18nSource = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'i18n.js'), 'utf8');
const dictionaryStart = i18nSource.indexOf('const translations = {');
const dictionaryEnd = i18nSource.indexOf('\n  };', dictionaryStart);
if (dictionaryStart < 0 || dictionaryEnd < 0) {
  console.error('Cannot find the translation dictionary in assets/js/i18n.js');
  process.exit(1);
}
const dictionary = vm.runInNewContext(`(${i18nSource.slice(dictionaryStart + 'const translations = '.length, dictionaryEnd + 4)})`);

const MARKERS = {
  watchPages: { start: '<!-- PROJECT-VIDEOS:GENERATED:START -->', end: '<!-- PROJECT-VIDEOS:GENERATED:END -->' },
  galleryPage: { start: '<!-- GALLERY:GENERATED:START -->', end: '<!-- GALLERY:GENERATED:END -->' },
  photoSchema: { start: '<!-- PHOTO-SCHEMA:GENERATED:START -->', end: '<!-- PHOTO-SCHEMA:GENERATED:END -->' },
  videoSchema: { start: '<!-- VIDEO-SCHEMA:GENERATED:START -->', end: '<!-- VIDEO-SCHEMA:GENERATED:END -->' },
  videosPage: { start: '<!-- VIDEOS:GENERATED:START -->', end: '<!-- VIDEOS:GENERATED:END -->' },
  leadPoster: { start: '<!-- LEAD-POSTER:GENERATED:START -->', end: '<!-- LEAD-POSTER:GENERATED:END -->' },
  homeGallery: { start: '// GALLERY-DATA:GENERATED:START', end: '// GALLERY-DATA:GENERATED:END' },
  sitemapImagesEs: { start: '<!-- GALLERY-IMAGES-ES:GENERATED:START -->', end: '<!-- GALLERY-IMAGES-ES:GENERATED:END -->' },
  sitemapVideosEs: { start: '<!-- GALLERY-VIDEOS-ES:GENERATED:START -->', end: '<!-- GALLERY-VIDEOS-ES:GENERATED:END -->' },
  sitemapImages: { start: '<!-- GALLERY-IMAGES:GENERATED:START -->', end: '<!-- GALLERY-IMAGES:GENERATED:END -->' },
  sitemapVideos: { start: '<!-- GALLERY-VIDEOS:GENERATED:START -->', end: '<!-- GALLERY-VIDEOS:GENERATED:END -->' },
};

// Round 4: variants live in hernandez_images/w/<stem>-<width>.webp; the original
// stays the largest srcset candidate.
const variantPath = (src, width) =>
  `hernandez_images/w/${path.basename(src).replace(/\.[^.]+$/, '')}-${width}.webp`;
const srcsetFor = (item) =>
  Array.isArray(item.variants) && item.variants.length
    ? [...item.variants.map((w) => `/${variantPath(item.src, w)} ${w}w`), `/${item.src} ${item.size[0]}w`].join(', ')
    : '';
const GALLERY_SIZES = '(min-width: 1440px) 301px, (min-width: 1131px) 22vw, (min-width: 851px) 29vw, (min-width: 571px) 44vw, 89vw';

const errors = [];
const warnings = [];
const drifted = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

// ---------------------------------------------------------------------------
// Load + validate manifest
// ---------------------------------------------------------------------------

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error(`media/gallery.json not found at ${MANIFEST_PATH}`);
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
} catch (err) {
  console.error(`media/gallery.json is not valid JSON: ${err.message}`);
  process.exit(1);
}

const baseUrl = typeof manifest.baseUrl === 'string' ? manifest.baseUrl.replace(/\/+$/, '') : '';
if (!baseUrl) fail('manifest: "baseUrl" is required (e.g. "https://hernandezlandscapeservices.com")');

const items = Array.isArray(manifest.items) ? manifest.items : null;
if (!items) fail('manifest: "items" must be an array');

// Endonyms, shown as-is on cards whatever the page language.

const byId = new Map();
for (const item of items ?? []) {
  const label = item?.id ? `item "${item.id}"` : `item ${JSON.stringify(item).slice(0, 60)}...`;
  if (!item || typeof item !== 'object') {
    fail('manifest: every entry in "items" must be an object');
    continue;
  }
  if (!item.id || typeof item.id !== 'string') {
    fail(`${label}: "id" (non-empty string) is required`);
    continue;
  }
  if (byId.has(item.id)) {
    fail(`item "${item.id}": duplicate id`);
    continue;
  }
  if (item.type !== 'image' && item.type !== 'video') {
    fail(`${label}: "type" must be "image" or "video"`);
  }
  if (!item.src || typeof item.src !== 'string') {
    fail(`${label}: "src" is required`);
  } else {
    if (!item.src.startsWith('hernandez_images/')) {
      fail(`${label}: "src" must live under hernandez_images/ (got "${item.src}")`);
    }
    if (!fs.existsSync(path.join(ROOT, item.src))) {
      fail(`${label}: src file does not exist on disk: ${item.src}`);
    }
  }
  if (item.type === 'image' && (!item.alt || typeof item.alt !== 'string')) {
    fail(`${label}: images require "alt" text`);
  }
  // Round 4: optional right-sized variants (scripts/make_image_variants.py).
  if (item.variants !== undefined) {
    if (!Array.isArray(item.variants) || !item.variants.every((w) => Number.isInteger(w) && w > 0)) {
      fail(`${label}: "variants" must be an array of widths`);
    } else if (!Array.isArray(item.size) || item.size.length !== 2 || !item.size.every((n) => Number.isInteger(n) && n > 0)) {
      fail(`${label}: "variants" needs "size": [width, height] of the original`);
    } else {
      for (const w of item.variants) {
        if (!fs.existsSync(path.join(ROOT, variantPath(item.src, w)))) {
          fail(`${label}: variant missing on disk: ${variantPath(item.src, w)} (run python scripts/make_image_variants.py)`);
        }
      }
    }
  }
  if (item.type === 'video' && item.duration !== undefined && !(Number.isFinite(item.duration) && item.duration > 0)) {
    fail(`${label}: "duration" must be a positive number of seconds (ffprobe)`);
  }
  if (item.type === 'video' && item.size !== undefined &&
      !(Array.isArray(item.size) && item.size.length === 2 && item.size.every((n) => Number.isInteger(n) && n > 0))) {
    fail(`${label}: "size" must be [width, height] of the video frame`);
  }
  // Optional for narrated videos: a WebVTT captions file, the spoken language, and a
  // promo flag (finished edits drop the "crew cam" decoration).
  if (item.captions !== undefined) {
    if (item.type !== 'video' || typeof item.captions !== 'string' || !item.captions.endsWith('.vtt')) {
      fail(`${label}: "captions" must be a .vtt path on a video item`);
    } else if (!fs.existsSync(path.join(ROOT, item.captions))) {
      fail(`${label}: captions file does not exist on disk: ${item.captions}`);
    }
  }
  if (item.lang !== undefined && !LANG_NAMES[item.lang]) {
    fail(`${label}: "lang" must be one of ${Object.keys(LANG_NAMES).join(', ')}`);
  }
  if (item.captions !== undefined && item.lang === undefined) {
    fail(`${label}: items with "captions" need "lang" (the track's srclang)`);
  }
  if (item.promo !== undefined && typeof item.promo !== 'boolean') {
    fail(`${label}: "promo" must be true or false`);
  }
  if (item.posterSmall !== undefined && !fs.existsSync(path.join(ROOT, item.posterSmall))) {
    fail(`${label}: posterSmall file does not exist on disk: ${item.posterSmall}`);
  }
  if (item.type === 'video') {
    if (!item.poster || typeof item.poster !== 'string') {
      fail(`${label}: videos require a "poster" image path`);
    } else if (!fs.existsSync(path.join(ROOT, item.poster))) {
      fail(`${label}: poster file does not exist on disk: ${item.poster}`);
    }
  }
  byId.set(item.id, item);
}

const surfaces = manifest.surfaces && typeof manifest.surfaces === 'object' ? manifest.surfaces : null;
if (!surfaces) fail('manifest: "surfaces" object is required');

const resolveSurface = (name, expectedType) => {
  const list = surfaces?.[name];
  if (!Array.isArray(list)) {
    fail(`surfaces.${name}: must be an array of item ids`);
    return [];
  }
  const resolved = [];
  const seenIds = new Set();
  for (const id of list) {
    if (seenIds.has(id)) {
      fail(`surfaces.${name}: duplicate item id "${id}"`);
      continue;
    }
    seenIds.add(id);
    const item = byId.get(id);
    if (!item) {
      fail(`surfaces.${name}: unknown item id "${id}"`);
      continue;
    }
    if (item.type !== expectedType) {
      fail(`surfaces.${name}: item "${id}" is a ${item.type}, expected ${expectedType}`);
      continue;
    }
    resolved.push(item);
  }
  return resolved;
};

const galleryPageItems = resolveSurface('galleryPage', 'image');
const homeGalleryItems = resolveSurface('homeGallery', 'image');
const videosPageItems = resolveSurface('videosPage', 'video');
const sitemapVideoItems = resolveSurface('sitemapVideos', 'video');
const watchItems = videosPageItems.filter((item) => item.watch);
const libraryItems = sitemapVideoItems.filter((item) => !item.watch);
const languages = ['en', 'es'];

for (const item of galleryPageItems) {
  if (!item.gallery?.title || !dictionary.es[item.gallery.titleKey]) {
    fail(`item "${item.id}": provide gallery.title and a Spanish translation for gallery.titleKey`);
  }
  if (!Array.isArray(item.tags)) fail(`item "${item.id}": gallery tags must be an array`);
  if (typeof item.src === 'string' && item.src.startsWith('hernandez_images/') && fs.existsSync(path.join(ROOT, item.src))) {
    const [width, height] = imageSize(item.src);
    if (item.size?.[0] !== width || item.size?.[1] !== height) {
      fail(`item "${item.id}": expected photo size [${width}, ${height}]`);
    }
  }
  const noteKey = `gallery.note.${item.id.replace(/-/g, '_')}`;
  if (typeof dictionary.en[noteKey] !== 'string' || typeof dictionary.es[noteKey] !== 'string') {
    fail(`item "${item.id}": missing English or Spanish gallery note "${noteKey}"`);
  }
}
for (const item of homeGalleryItems) {
  if (!item.caption || typeof item.caption !== 'string') {
    fail(`item "${item.id}": used on homeGallery but has no "caption"`);
  }
}
for (const item of videosPageItems) {
  if (![item.title, item.titleEs].every((value) => typeof value === 'string' && value.trim())) {
    fail(`item "${item.id}": provide a descriptive title and titleEs`);
  }
  if (!Array.isArray(item.tags) || !videoCategory(item) || !item.duration || !item.size) {
    fail(`item "${item.id}": each video card needs a supported service tag, duration and size`);
  }
  if (item.soundCaptions) {
    if (item.captions || item.lang) fail(`item "${item.id}": use either spoken or ambient captions`);
    for (const lang of languages) {
      const src = item.soundCaptions[lang] || '';
      if (!/^hernandez_images\/[a-z0-9-]+\.vtt$/.test(src) || !fs.existsSync(path.join(ROOT, src))) {
        fail(`item "${item.id}": missing sound captions for ${lang}`);
      }
    }
  }
}
const watchSlugs = new Set();
for (const item of watchItems) {
  const { slug, next } = item.watch;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '') || watchSlugs.has(slug)) {
    fail(`item "${item.id}": invalid or duplicate project slug`);
  }
  watchSlugs.add(slug);
  if (!sitemapVideoItems.includes(item) || !item.posterSmall || next === item.id || !watchItems.includes(byId.get(next))) {
    fail(`item "${item.id}": watch pages require sitemap metadata, a small poster and a related project`);
  }
  for (const lang of languages) {
    const text = item.watch[lang];
    if (!['title', 'note', 'tip', 'imageAlt'].every((key) => typeof text?.[key] === 'string' && text[key].trim())) {
      fail(`item "${item.id}": incomplete project copy for ${lang}`);
    }
  }
}
for (const item of sitemapVideoItems) {
  if (!videosPageItems.includes(item) || !item.sitemap?.description || !item.sitemap.descriptionEs ||
      !/^\d{4}-\d{2}-\d{2}T/.test(item.sitemap.publicationDate) || !Number.isFinite(Date.parse(item.sitemap.publicationDate))) {
    fail(`item "${item.id}": sitemap videos must be visible and have description, descriptionEs and publicationDate`);
  }
}

const referenced = new Set(
  ['galleryPage', 'homeGallery', 'videosPage', 'sitemapVideos']
    .flatMap((name) => (Array.isArray(surfaces?.[name]) ? surfaces[name] : []))
);
for (const [id, item] of byId) {
  // Keep alternate encodings in the source inventory without publishing the
  // same frame twice. An alternate must point at a published item of its kind.
  if (item.alternateOf) {
    if (referenced.has(id) || !referenced.has(item.alternateOf) || byId.get(item.alternateOf)?.type !== item.type) {
      fail(`item "${id}": invalid alternate of "${item.alternateOf}"`);
    }
  } else if (!referenced.has(id)) warn(`item "${id}" is not referenced by any surface`);
}

if (errors.length) {
  console.error(`media/gallery.json failed validation with ${errors.length} error(s):`);
  for (const msg of errors) console.error(`  - ${msg}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Escaping helpers
// ---------------------------------------------------------------------------

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const escapeXml = escapeHtml;

const escapeJs = (value) =>
  String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n');

const absUrl = (relPath) => `${baseUrl}/${relPath}`;

// ---------------------------------------------------------------------------
// Generators (formatting intentionally mirrors the previous hand-written markup
// so the rendered pages do not change for visitors)
// ---------------------------------------------------------------------------

function renderGalleryCards(list) {
  const cards = list.map((item) => {
    const keyAttr = ` data-i18n-key="${escapeHtml(item.gallery.titleKey)}"`;
    const title = item.gallery.title;
    const noteKey = `gallery.note.${item.id.replace(/-/g, '_')}`;
    const note = dictionary.en[noteKey];
    const alt = note;
    const srcset = srcsetFor(item);
    const sized = srcset
      ? ` srcset="${escapeHtml(srcset)}" sizes="${GALLERY_SIZES}" width="${item.size[0]}" height="${item.size[1]}"`
      : '';
    return [
      `                <figure class="gallery-item" id="photo-${escapeHtml(item.id)}" data-photo="${escapeHtml(item.id)}" data-category="${escapeHtml(item.tags.join(' '))}">`,
      `                    <a class="gallery-photo" href="/${escapeHtml(item.src)}">`,
      `                        <img src="/${escapeHtml(item.src)}"${sized} loading="lazy" decoding="async" alt="${escapeHtml(alt)}" data-i18n-alt="${escapeHtml(noteKey)}">`,
      '                    </a>',
      '                    <figcaption class="gallery-caption">',
      `                        <h3${keyAttr}>${escapeHtml(title)}</h3>`,
      `                        <p data-i18n-key="${escapeHtml(noteKey)}">${escapeHtml(note)}</p>`,
      '                    </figcaption>',
      '                </figure>',
    ].join('\n');
  });
  return cards.join('\n\n');
}

function renderStaticImagesArray(list) {
  const objects = list.map((item) => [
    '      {',
    ...(galleryPageItems.includes(item) ? [`        photo: '${escapeJs(item.id)}',`] : []),
    `        src: '${escapeJs(item.src)}',`,
    ...(srcsetFor(item)
      ? [
          `        srcset: '${escapeJs(srcsetFor(item).replace(/(^|, )\//g, '$1'))}',`,
          `        width: ${item.size[0]},`,
          `        height: ${item.size[1]},`,
        ]
      : []),
    `        alt: '${escapeJs(item.alt)}',`,
    `        caption: '${escapeJs(item.caption)}'`,
    '      }',
  ].join('\n'));
  return objects.join(',\n');
}

function renderSitemapImages(list) {
  const entries = list.map((item) => [
    '    <image:image>',
    `      <image:loc>${escapeXml(absUrl(item.src))}</image:loc>`,
    '    </image:image>',
  ].join('\n'));
  return entries.join('\n');
}

function renderSitemapVideos(list, lang) {
  const es = lang === 'es';
  const entries = list.map((item) => [
    '    <video:video>',
    `      <video:thumbnail_loc>${escapeXml(absUrl(item.poster))}</video:thumbnail_loc>`,
    `      <video:title>${escapeXml(es ? item.titleEs : item.title)}</video:title>`,
    `      <video:description>${escapeXml(es ? item.sitemap.descriptionEs : item.sitemap.description)}</video:description>`,
    `      <video:content_loc>${escapeXml(absUrl(item.src))}</video:content_loc>`,
    `      <video:duration>${Math.round(item.duration)}</video:duration>`,
    `      <video:publication_date>${escapeXml(item.sitemap.publicationDate)}</video:publication_date>`,
    '      <video:family_friendly>yes</video:family_friendly>',
    '    </video:video>',
  ].join('\n'));
  return entries.join('\n');
}

// List each video once per language, on its own page whenever one exists.
function renderWatchEntries() {
  return watchItems.flatMap((item) => languages.map((lang) => [
    '  <url>',
    `    <loc>${baseUrl}${watchPath(item, lang)}</loc>`,
    renderSitemapVideos([item], lang),
    '  </url>',
  ].join('\n'))).join('\n');
}

// ---------------------------------------------------------------------------
// Marker splicing
// ---------------------------------------------------------------------------

function countOccurrences(haystack, needle) {
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count += 1;
    idx = haystack.indexOf(needle, idx + needle.length);
  }
  return count;
}

function spliceBetweenMarkers(content, marker, body, file) {
  for (const m of [marker.start, marker.end]) {
    const n = countOccurrences(content, m);
    if (n !== 1) {
      fail(`${file}: expected exactly one "${m}" marker, found ${n}`);
      return content;
    }
  }
  const startEnd = content.indexOf(marker.start) + marker.start.length;
  const endIdx = content.indexOf(marker.end);
  if (endIdx < startEnd) {
    fail(`${file}: "${marker.end}" appears before "${marker.start}"`);
    return content;
  }
  // Keep the END marker's own line indentation: cut at the start of its line.
  const endLineStart = content.lastIndexOf('\n', endIdx) + 1;
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const normalizedBody = body.replace(/\n/g, eol);
  return content.slice(0, startEnd) + eol + normalizedBody + eol + content.slice(endLineStart);
}

function updateFile(relPath, transforms) {
  const filePath = path.join(ROOT, relPath);
  if (!fs.existsSync(filePath)) {
    fail(`${relPath}: file not found`);
    return;
  }
  const original = fs.readFileSync(filePath, 'utf8');
  let updated = original;
  for (const { marker, body } of transforms) {
    updated = spliceBetweenMarkers(updated, marker, body, relPath);
  }
  if (errors.length) return;
  if (relPath.endsWith('.html')) updated = withIconSprite(updated);
  writeOutput(relPath, original, updated);
}

function writeOutput(relPath, original, updated) {
  const filePath = path.join(ROOT, relPath);
  if (updated === original) {
    console.log(`  ${relPath}: unchanged`);
  } else if (CHECK_MODE) {
    drifted.push(relPath);
    console.log(`  ${relPath}: STALE (does not match media/gallery.json)`);
  } else {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, updated);
    console.log(`  ${relPath}: updated`);
  }
}

console.log(
  `media/gallery.json: ${byId.size} items ` +
  `(${[...byId.values()].filter((i) => i.type === 'image').length} images, ` +
  `${[...byId.values()].filter((i) => i.type === 'video').length} videos)`
);

updateFile('gallery/index.html', [
  { marker: MARKERS.galleryPage, body: renderGalleryCards(galleryPageItems) },
  { marker: MARKERS.photoSchema, body: renderPhotoSchema('en', dictionary.en) },
]);
updateFile('videos/index.html', [
  { marker: MARKERS.leadPoster, body: renderLeadPoster(videosPageItems[0]) },
  { marker: MARKERS.videosPage, body: renderVideoCards(videosPageItems, 'en') },
  { marker: MARKERS.videoSchema, body: renderVideoSchema(sitemapVideoItems, 'en', baseUrl) },
]);
updateFile('assets/js/static-gallery.js', [
  { marker: MARKERS.homeGallery, body: renderStaticImagesArray(homeGalleryItems) },
]);
updateFile('sitemap.xml', [
  { marker: MARKERS.watchPages, body: renderWatchEntries() },
  { marker: MARKERS.sitemapImages, body: renderSitemapImages(galleryPageItems) },
  { marker: MARKERS.sitemapVideos, body: renderSitemapVideos(libraryItems, 'en') },
  { marker: MARKERS.sitemapImagesEs, body: renderSitemapImages(galleryPageItems) },
  { marker: MARKERS.sitemapVideosEs, body: renderSitemapVideos(libraryItems, 'es') },
]);
for (const item of watchItems) {
  for (const lang of languages) {
    const relPath = watchPath(item, lang).slice(1) + 'index.html';
    const file = path.join(ROOT, relPath);
    const original = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    writeOutput(relPath, original, projectVideoPage(item, byId.get(item.watch.next), lang, baseUrl));
  }
}

if (errors.length) {
  console.error(`Failed with ${errors.length} error(s):`);
  for (const msg of errors) console.error(`  - ${msg}`);
  process.exit(1);
}
for (const msg of warnings) console.warn(`  warning: ${msg}`);
if (CHECK_MODE) {
  if (drifted.length) {
    console.error(
      `Drift detected in ${drifted.length} file(s): generated regions do not match ` +
      'media/gallery.json. Run `npm run media:update` and commit the result.'
    );
    process.exit(1);
  }
  console.log('All generated media surfaces match media/gallery.json.');
} else {
  console.log('Done. Review the diff, then commit.');
}
