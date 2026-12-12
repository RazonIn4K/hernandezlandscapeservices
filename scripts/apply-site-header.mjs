#!/usr/bin/env node
// Writes the shared header (scripts/site-header.mjs) into every static page that
// has one. Idempotent; `--check` fails if any page drifted (runs in test:ci).
// The homepage keeps its own hand-written copy (in-page anchors); the Spanish
// home (scripts/build-es-home.mjs) and town pages (scripts/generate_local_pages.js)
// render theirs from the same module.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSiteHeader, altFor, TWINS } from './site-header.mjs';
import { withIconSprite } from './icons.mjs';
import { serviceLinks } from './services.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

// route -> options. quoteHref keeps each page's own "free quote" target.
const PAGES = {
  ...Object.fromEntries(['en', 'es'].flatMap(serviceLinks)
    .map(({ route, quoteHref }) => [route, { quoteHref, section: 'services' }])),
  '/service-areas/': { quoteHref: '/#quote', current: 'areas' },
  ...Object.fromEntries(TWINS.filter((route) => route.startsWith('/service-areas/') && route !== '/service-areas/')
    .map((route) => [route, { section: 'areas', quoteHref: `/?town=${route.split('/')[2].replace(/-il$/, '')}#quote` }])),
  '/gallery/': { quoteHref: '/#quote', current: 'work' },
  '/es/gallery/': { quoteHref: '/es/#quote', current: 'work' },
  '/videos/': { quoteHref: '/#quote', current: 'videos' },
  '/es/videos/': { quoteHref: '/es/#quote', current: 'videos' },
  // /es/ gets this header from scripts/build-es-home.mjs.
  '/es/service-areas/': { quoteHref: '/es/#quote', current: 'areas' },
};

export function headerFor(route) {
  const o = PAGES[route];
  return renderSiteHeader({ lang: route.startsWith('/es/') ? 'es' : 'en', alt: altFor(route), ...o });
}

const drifted = [];
for (const route of Object.keys(PAGES)) {
  const file = path.join(ROOT, route.replace(/^\//, ''), 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  const start = html.search(/^[ \t]*<header\b/m);
  const end = html.indexOf('</header>', start);
  if (start < 0 || end < 0) throw new Error(`${route}: no <header> block`);
  const next = withIconSprite(html.slice(0, start) + headerFor(route) + html.slice(end + '</header>'.length));
  if (next === html) continue;
  drifted.push(route);
  if (!CHECK) fs.writeFileSync(file, next);
}
if (CHECK && drifted.length) {
  console.error(`apply-site-header --check: ${drifted.length} page(s) out of sync:\n  ${drifted.join('\n  ')}`);
  console.error('Run: node scripts/apply-site-header.mjs');
  process.exit(1);
}
console.log(`apply-site-header${CHECK ? ' --check' : ''}: ${Object.keys(PAGES).length} pages, ${drifted.length} ${CHECK ? 'drifted' : 'written'}.`);
