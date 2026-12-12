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
export const escape = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const localizedTitle = (item, lang) => lang === 'es' ? item.titleEs : item.title;

export function videoCategory(item) {
  return item.tags?.find((tag) => Object.hasOwn(services, tag));
}

export function videoService(item) {
  const service = item.tags.includes('stump-grinding') ? 'stump-grinding'
    : item.tags.includes('trimming') ? 'trimming' : videoCategory(item);
  return services[service];
}

export function watchPath(item, lang) {
  return `${lang === 'es' ? '/es' : ''}/videos/${item.watch.slug}/`;
}

export function captionTracks(item, lang) {
  const tracks = item.captions ? { [item.lang]: item.captions } : item.soundCaptions ?? {};
  return Object.entries(tracks).map(([code, src]) => {
    const selected = code === (item.lang || lang) ? ' default' : '';
    return `<track kind="captions" src="/${escape(src)}" srclang="${code}" label="${LANG_NAMES[code]}"${selected}>`;
  });
}

export function renderLeadPoster(item) {
  return `    <link rel="preload" as="image" href="/${escape(item.posterSmall || item.poster)}" fetchpriority="high">`;
}

function renderCard(item, index, lang) {
  const es = lang === 'es';
  const category = videoCategory(item);
  const [slug, english, spanish] = videoService(item);
  const title = escape(localizedTitle(item, lang));
  const heading = item.watch
    ? `<a href="${watchPath(item, lang)}">${title}${icon('arrow-right')}</a>`
    : title;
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
    ...captionTracks(item, lang).map((track) => `                            ${track}`),
    `                            ${es ? 'Su navegador no puede reproducir este video.' : 'Your browser does not support the video tag.'}`,
    '                        </video>',
    `                        <button class="library-play" type="button" hidden aria-label="${es ? 'Reproducir' : 'Play'} ${title}">${icon('play-circle')}</button>`,
    '                    </div>',
    `                    <h3>${heading}</h3>`,
    `                    <p class="video-meta"><time datetime="PT${duration}S">${clock}</time><span aria-hidden="true"> · </span><a href="${es ? '/es' : ''}/${slug}/">${es ? spanish : english}</a>${language}</p>`,
    '                </div>',
  ].join('\n');
}

export function renderVideoCards(items, lang) {
  return items.map((item, index) => renderCard(item, index, lang)).join('\n\n');
}

// The library and dedicated project page describe the same video entity.
export function videoObject(item, lang, baseUrl) {
  const es = lang === 'es';
  const url = baseUrl + (item.watch ? watchPath(item, lang) : es ? '/es/videos/' : '/videos/');
  return {
    '@type': 'VideoObject',
    '@id': url + '#' + item.id,
    ...(item.watch && { url, mainEntityOfPage: { '@id': url + '#webpage' } }),
    name: localizedTitle(item, lang),
    description: es ? item.sitemap.descriptionEs : item.sitemap.description,
    thumbnailUrl: baseUrl + '/' + item.poster,
    uploadDate: item.sitemap.publicationDate,
    duration: `PT${Math.round(item.duration)}S`,
    ...(item.lang && { inLanguage: item.lang }),
    contentUrl: baseUrl + '/' + item.src,
    publisher: { '@id': ORG_ID },
  };
}

// Only clips with a recorded publication date and a description belong in the graph.
export function renderVideoSchema(items, lang, baseUrl) {
  const es = lang === 'es';
  const home = baseUrl + (es ? '/es/' : '/');
  const url = home + 'videos/';
  const clips = items.map((item) => videoObject(item, lang, baseUrl));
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
