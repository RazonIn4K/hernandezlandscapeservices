// The two library pages, captions and structured data share the same ordered manifest.
import { businessNode, ORG_ID } from './business-node.mjs';
import { icon } from './icons.mjs';

export const LANG_NAMES = { en: 'English', es: 'Español' };
const services = {
  'tree-service': ['tree-removal', 'Tree removal', 'Retiro de árboles'],
  'lawn-care': ['lawn-care', 'Lawn care', 'Cuidado del césped'],
  landscaping: ['landscaping-design', 'Landscaping', 'Jardinería'],
  'leaf-removal': ['leaf-removal', 'Leaf removal', 'Recolección de hojas'],
  'stump-grinding': ['tree-trimming-stump-grinding', 'Stump grinding', 'Trituración de tocones'],
  trimming: ['tree-trimming-stump-grinding', 'Tree trimming', 'Poda de árboles'],
};
const escape = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const localizedTitle = (item, lang) => lang === 'es' ? item.titleEs : item.title;

export function videoCategory(item) {
  return item.tags?.find((tag) => Object.hasOwn(services, tag));
}

function renderCard(item, index, lang) {
  const es = lang === 'es';
  const category = videoCategory(item);
  const service = item.tags.includes('stump-grinding') ? 'stump-grinding'
    : item.tags.includes('trimming') ? 'trimming' : category;
  const [slug, english, spanish] = services[service];
  const title = escape(localizedTitle(item, lang));
  const language = item.lang ? `<span aria-hidden="true"> · </span><span class="video-lang" lang="${item.lang}">${LANG_NAMES[item.lang]}</span>` : '';
  const poster = escape(item.posterSmall || item.poster);
  const [width, height] = item.size;
  const duration = Math.round(item.duration);
  const clock = `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}`;
  const spoken = item.lang && item.lang !== lang ? ` lang="${item.lang}"` : '';
  return [
    `                <div id="${escape(item.id)}" class="video-card group${height > width ? ' is-portrait' : ''}${item.promo ? ' is-promo' : ''}" data-category="${category}">`,
    `                    <div class="video-wrapper relative" style="padding-bottom:${((height / width) * 100).toFixed(4)}%">`,
    `                        <video controls playsinline preload="none" ${index < 3 ? 'poster' : 'data-poster'}="/${poster}" aria-label="${title}"${spoken} class="w-full h-full object-cover">`,
    `                            <source src="/${escape(item.src)}" type="video/mp4">`,
    ...(item.captions ? [
      `                            <track kind="captions" src="/${escape(item.captions)}" srclang="${item.lang}" label="${LANG_NAMES[item.lang]}" default>`,
    ] : []),
    `                            ${es ? 'Su navegador no puede reproducir este video.' : 'Your browser does not support the video tag.'}`,
    '                        </video>',
    '                        <div class="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity duration-300 bg-black bg-opacity-20">',
    `                            ${icon('play-circle', 'text-white text-5xl opacity-80')}`,
    '                        </div>',
    '                    </div>',
    `                    <h3>${title}</h3>`,
    `                    <p class="video-meta"><time datetime="PT${duration}S">${clock}</time><span aria-hidden="true"> · </span><a href="${es ? '/es' : ''}/${slug}/">${es ? spanish : english}</a>${language}</p>`,
    '                </div>',
  ].join('\n');
}

export function renderVideoCards(items, lang) {
  return items.map((item, index) => renderCard(item, index, lang)).join('\n\n');
}

// Only clips with a recorded publication date and a description belong in the graph.
export function renderVideoSchema(items, lang, baseUrl) {
  const es = lang === 'es';
  const home = baseUrl + (es ? '/es/' : '/');
  const url = home + 'videos/';
  const clips = items.map((item) => ({
    '@type': 'VideoObject',
    '@id': url + '#' + item.id,
    name: localizedTitle(item, lang),
    description: es ? item.sitemap.descriptionEs : item.sitemap.description,
    thumbnailUrl: baseUrl + '/' + item.poster,
    uploadDate: item.sitemap.publicationDate,
    duration: `PT${Math.round(item.duration)}S`,
    ...(item.lang && { inLanguage: item.lang }),
    contentUrl: baseUrl + '/' + item.src,
    publisher: { '@id': ORG_ID },
  }));
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url + '#webpage',
        url,
        name: es ? 'Videos de proyectos en el condado de DeKalb' : 'Project videos in DeKalb County',
        inLanguage: lang,
        about: businessNode(),
        breadcrumb: { '@id': url + '#breadcrumb' },
        hasPart: clips.map((clip) => ({ '@id': clip['@id'] })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': url + '#breadcrumb',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: es ? 'Inicio' : 'Home', item: home },
          { '@type': 'ListItem', position: 2, name: 'Videos', item: url },
        ],
      },
      ...clips,
    ],
  };
  return '    <script type="application/ld+json">\n' +
    JSON.stringify(schema, null, 2).replaceAll('<', '\\u003c').replace(/^/gm, '    ') +
    '\n    </script>';
}
