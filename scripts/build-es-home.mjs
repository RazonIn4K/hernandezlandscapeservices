#!/usr/bin/env node
// Builds the Spanish home (es/index.html) from the English home (index.html) and
// the Spanish dictionary in assets/js/i18n.js (round 4; research 03 R5, 05 X3).
//
// Same chapters, same request forms (endpoint, field names, hidden fields and
// scripts), so a Spanish lead reaches the owner exactly like an English one. What
// changes: the words (every data-i18n-* key), the head metadata, the shared
// Spanish header, page links (Spanish twins where they exist) and asset paths
// (rooted, because the page lives one folder down).
//
// Edit index.html or i18n.js, then run `node scripts/build-es-home.mjs`.
// `--check` fails if es/index.html is out of date (runs in test:ci).
import { shareDimensions } from './image-size.mjs';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { renderSiteHeader, altFor, TWINS } from './site-header.mjs';
import { withIconSprite } from './icons.mjs';
import { businessNode } from './business-node.mjs';
import { serviceLinks } from './services.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const OUT = path.join(ROOT, 'es', 'index.html');

const fail = (message) => {
  console.error(`build-es-home: ${message}`);
  process.exit(1);
};

// ---- Dictionary (the object literal in i18n.js is plain data) ----
const i18n = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'i18n.js'), 'utf8');
const dictStart = i18n.indexOf('const translations = {');
const dictEnd = i18n.indexOf('\n  };', dictStart);
if (dictStart < 0 || dictEnd < 0) fail('cannot find the translations object in assets/js/i18n.js');
const dictionary = vm.runInNewContext(`(${i18n.slice(dictStart + 'const translations = '.length, dictEnd + 4)})`);
const es = (key) => {
  const value = dictionary.es[key];
  if (typeof value !== 'string') fail(`no Spanish for "${key}" (add it to assets/js/i18n.js)`);
  return value;
};

// Homepage search and share cards use the same localized title and description.
const SITE = 'https://hernandezlandscapeservices.com';
const URL_ES = SITE + '/es/';
const TITLE = 'Jardinería y cuidado de árboles en DeKalb | Hernandez';
const DESCRIPTION = 'Corte de césped, diseño de jardines, poda y retiro de árboles en DeKalb, Sycamore y alrededores. Pida una cotización gratis en español al (815) 501-1478.';
const SHARE_PHOTO = SITE + '/hernandez_images/google-profile-2026-branded-truck-trailers.jpg';
const SHARE_ALT = 'Camionetas y remolques de Hernandez Landscape en el condado de DeKalb';
const HEAD = `    <title>${TITLE}</title>
    <meta name="description" content="${DESCRIPTION}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />

    <meta property="og:title" content="${TITLE}" />
    <meta property="og:description" content="${DESCRIPTION}" />
    <meta property="og:image" content="${SHARE_PHOTO}" />
    ${shareDimensions(new URL(SHARE_PHOTO).pathname)}
    <meta property="og:image:alt" content="${SHARE_ALT}" />
    <meta property="og:url" content="${URL_ES}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Hernandez Landscape & Tree Service LLC" />
    <meta property="og:locale" content="es_US" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${TITLE}" />
    <meta name="twitter:description" content="${DESCRIPTION}" />
    <meta name="twitter:image" content="${SHARE_PHOTO}" />
    <meta name="twitter:image:alt" content="${SHARE_ALT}" />

    <link rel="canonical" href="${URL_ES}" />
    <link rel="alternate" hreflang="en" href="${SITE}/" />
    <link rel="alternate" hreflang="es" href="${URL_ES}" />
    <link rel="alternate" hreflang="x-default" href="${SITE}/" />
`;

const crew = SITE + '/hernandez_images/job-2026-11-pine-removal-crew.jpg';
const company = businessNode(crew);
const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage', '@id': URL_ES + '#webpage', url: URL_ES,
      name: TITLE, description: DESCRIPTION, inLanguage: 'es',
      isPartOf: { '@id': SITE + '/#website' },
      about: { '@id': company['@id'] },
      mainEntity: { '@id': URL_ES + '#service' },
      primaryImageOfPage: { '@type': 'ImageObject', url: crew },
    },
    {
      '@type': 'Service', '@id': URL_ES + '#service', url: URL_ES,
      name: 'Jardinería y cuidado de árboles', description: DESCRIPTION,
      provider: company, areaServed: company.areaServed,
      hasOfferCatalog: {
        '@type': 'OfferCatalog', name: 'Servicios de jardinería y árboles',
        itemListElement: serviceLinks('es').map(({ name, route }) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', '@id': SITE + route + '#service', name, url: SITE + route },
        })),
      },
    },
  ],
};
const JSON_LD = `    <script type="application/ld+json">
${JSON.stringify(graph, null, 2).split('\n').map((line) => '      ' + line).join('\n')}
    </script>`;

// ---- Helpers ----
const escAttr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const once = (html, from, to, label) => {
  const n = html.split(from).length - 1;
  if (n !== 1) fail(`${label}: expected one match in index.html, found ${n}`);
  return html.split(from).join(to);
};
const isRelative = (url) => url && !/^(?:[a-z][a-z0-9+.-]*:|\/|#|\?)/i.test(url);
const rootUrl = (url) => (isRelative(url) ? `/${url}` : url);
const rootSrcset = (srcset) =>
  srcset
    .split(',')
    .map((part) => {
      const [url, ...descriptor] = part.trim().split(/\s+/);
      return [rootUrl(url), ...descriptor].join(' ');
    })
    .join(', ');

/** Page links: the Spanish twin where one exists, else the English page marked hreflang="en". */
function pageHref(href) {
  const url = rootUrl(href);
  if (!url.startsWith('/') || url.startsWith('//')) return { href: url };
  const pathPart = url.split(/[?#]/, 1)[0];
  const rest = url.slice(pathPart.length);
  if (pathPart === '/' || pathPart === '/index.html') return { href: `/es/${rest}` };
  if (pathPart.startsWith('/es/')) return { href: url };
  if (TWINS.includes(pathPart)) return { href: `/es${pathPart}${rest}` };
  if (/\.(?:png|jpe?g|webp|gif|svg|ico|json|xml|pdf|mp4|css|js|woff2?)$/i.test(pathPart)) return { href: url };
  return { href: url, english: true };
}

const ATTR_RE = /([^\s=>\/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
const TAG_RE = /<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/y;

function parseAttrs(source) {
  const attrs = [];
  for (const m of source.matchAll(ATTR_RE)) {
    const raw = m[2];
    const value = raw === undefined ? null : raw.replace(/^["']|["']$/g, '');
    attrs.push({ name: m[1], value });
  }
  return attrs;
}

/** Rewrites one opening tag: translated attributes, rooted assets, Spanish page links. */
function rewriteTag(name, attrSource, selfClose) {
  const attrs = parseAttrs(attrSource);
  const get = (n) => attrs.find((a) => a.name === n);
  const set = (n, v) => {
    const a = get(n);
    if (a) a.value = v;
    else attrs.push({ name: n, value: v });
  };
  for (const [keyAttr, target] of [
    ['data-i18n-placeholder', 'placeholder'],
    ['data-i18n-title', 'title'],
    ['data-i18n-aria-label', 'aria-label'],
    ['data-i18n-aria-valuetext', 'aria-valuetext'],
    ['data-i18n-alt', 'alt'],
  ]) {
    const key = get(keyAttr);
    if (key) {
      const translated = es(key.value);
      set(target, target === 'aria-valuetext' ? translated.replace('{{value}}', '50') : translated);
    }
  }
  // Language-specific assets: data-es-src="x" on the English page becomes src="x" here
  // (e.g. the Spanish cut of a video and its captions track).
  for (const a of attrs.filter((x) => x.name.startsWith('data-es-') && x.value !== null)) {
    set(a.name.slice('data-es-'.length), a.value);
    attrs.splice(attrs.indexOf(a), 1);
  }
  for (const n of ['src', 'data-poster', 'poster']) {
    const a = get(n);
    if (a && a.value !== null) a.value = rootUrl(a.value);
  }
  for (const n of ['srcset', 'imagesrcset']) {
    const a = get(n);
    if (a && a.value) a.value = rootSrcset(a.value);
  }
  if (name.toLowerCase() === 'a') {
    const a = get('href');
    if (a && a.value) {
      const mapped = pageHref(a.value);
      a.value = mapped.href;
      if (mapped.english && !get('hreflang')) attrs.push({ name: 'hreflang', value: 'en' });
    }
  }
  const out = attrs.map((a) => (a.value === null ? a.name : `${a.name}="${escAttr(decode(a.value))}"`)).join(' ');
  return `<${name}${out ? ' ' + out : ''}${selfClose ? ' /' : ''}>`;
}

// Attribute values are re-escaped on output, so decode the few entities the
// source uses first (keeps "&amp;" from becoming "&amp;amp;").
const decode = (value) =>
  value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Index just past the element that starts with the opening tag ending at `from`. */
function closeOf(html, name, from) {
  const open = new RegExp(`<${name}(?=[\\s>/])`, 'gi');
  const close = new RegExp(`</${name}\\s*>`, 'gi');
  let depth = 1;
  let pos = from;
  for (;;) {
    open.lastIndex = pos;
    close.lastIndex = pos;
    const o = open.exec(html);
    const c = close.exec(html);
    if (!c) fail(`unclosed <${name}> near: ${html.slice(from - 80, from).trim()}`);
    if (o && o.index < c.index) {
      depth++;
      pos = o.index + 1;
      continue;
    }
    depth--;
    if (depth === 0) return { start: c.index, end: c.index + c[0].length };
    pos = c.index + 1;
  }
}

/** Walks the markup once: translates keyed elements and rewrites every opening tag. */
function translate(html) {
  let out = '';
  let pos = 0;
  let i = 0;
  while ((i = html.indexOf('<', pos)) !== -1) {
    out += html.slice(pos, i);
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i);
      out += html.slice(i, end + 3);
      pos = end + 3;
      continue;
    }
    TAG_RE.lastIndex = i;
    const m = TAG_RE.exec(html);
    if (!m) {
      out += '<';
      pos = i + 1;
      continue;
    }
    const [whole, name, attrSource, selfClose] = m;
    const tag = rewriteTag(name, attrSource, selfClose);
    pos = i + whole.length;
    const lower = name.toLowerCase();
    if (lower === 'script' || lower === 'style') {
      const end = html.indexOf(`</${lower}>`, pos);
      out += tag + html.slice(pos, end);
      pos = end;
      continue;
    }
    const key = parseAttrs(attrSource).find((a) => a.name === 'data-i18n-key');
    if (key) {
      const close = closeOf(html, name, pos);
      out += tag + es(key.value) + html.slice(close.start, close.end);
      pos = close.end;
      continue;
    }
    out += tag;
  }
  return out + html.slice(pos);
}

// ---- Build ----
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

html = once(html, '<!doctype html>\n<html lang="en">', '<!doctype html>\n<!-- Generated by scripts/build-es-home.mjs from index.html and assets/js/i18n.js. Do not edit by hand. -->\n<html lang="es">', 'doctype');

const headStart = html.indexOf('    <title>');
const headEnd = html.indexOf('    <!-- LCP hero');
if (headStart < 0 || headEnd < headStart) fail('head anchors (<title> … <!-- LCP hero) not found');
const head = html.slice(0, headStart) + HEAD + '\n' + html.slice(headEnd, html.indexOf('</head>') + '</head>'.length);
let body = html.slice(html.indexOf('</head>') + '</head>'.length);

const headerMatch = body.match(/^ {4}<header\b[\s\S]*?^ {4}<\/header>/m);
if (!headerMatch || !headerMatch[0].includes('id="header"')) fail('site header not found');
body = body.replace(headerMatch[0], '@@HEADER@@');

const ldStart = body.indexOf('    <script type="application/ld+json">');
const ldEnd = body.indexOf('</script>', ldStart);
if (ldStart < 0 || ldEnd < 0) fail('JSON-LD block not found');
body = body.slice(0, ldStart) + '@@JSONLD@@' + body.slice(ldEnd + '</script>'.length);

body = translate(body);
// The season ring opens on the current month once rings.js runs. Its placeholder
// text has no translation key, so give the static page a Spanish one as well.
body = once(body, 'data-ring-season>Fall<', `data-ring-season>${es('year.fall.name')}<`, 'season ring name');
body = once(body, 'data-ring-month>September<', `data-ring-month>${es('year.month.8.full')}<`, 'season ring month');
body = body
  .replace('@@HEADER@@', renderSiteHeader({ lang: 'es', alt: altFor('/es/'), quoteHref: '#quote' }))
  // Use a function so the business's literal $$ price range survives replacement.
  .replace('@@JSONLD@@', () => JSON_LD);

// Round 6 (06 C2): the provider becomes the one business node from schema.jsonld.
const next = withIconSprite(translate(head) + body);

// Guard rails: nothing still pointing at the old in-place switch or at relative assets.
for (const [label, re] of [
  ['?lang=es link', /\?lang=es/],
  ['EN/ES toggle', /data-lang-switch/],
  ['relative asset path', /\s(?:src|srcset|data-poster|poster)="(?!\/|https?:|data:)/],
]) {
  if (re.test(next)) fail(`generated page still has a ${label}`);
}

const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (CHECK) {
  if (current !== next) fail('es/index.html is out of date. Run: node scripts/build-es-home.mjs');
  console.log('build-es-home --check: es/index.html in sync.');
} else {
  if (current !== next) fs.writeFileSync(OUT, next);
  console.log(`build-es-home: es/index.html ${current === next ? 'unchanged' : 'written'} (${Math.round(next.length / 1024)} KB).`);
}
