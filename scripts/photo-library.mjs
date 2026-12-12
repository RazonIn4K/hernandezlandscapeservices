import gallery from '../media/gallery.json' with { type: 'json' };
import { businessNode } from './business-node.mjs';

const byId = new Map(gallery.items.map(item => [item.id, item]));
const photos = gallery.surfaces.galleryPage.map(id => byId.get(id));

// Use the same order, public URLs and translations as the visible gallery.
export function renderPhotoSchema(lang, dictionary) {
  const es = lang === 'es';
  const home = gallery.baseUrl + (es ? '/es/' : '/');
  const url = home + 'gallery/';
  const name = es ? dictionary['gallery.page.title'] : 'Project photos';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name,
    url,
    inLanguage: lang,
    about: businessNode(),
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: es ? dictionary['nav.home'] : 'Home', item: home },
        { '@type': 'ListItem', position: 2, name, item: url },
      ],
    },
    associatedMedia: photos.map(item => {
      const title = es ? dictionary[item.gallery.titleKey] : item.gallery.title;
      const caption = dictionary['gallery.note.' + item.id.replaceAll('-', '_')];
      if (!title || !caption) throw new Error(`Missing ${lang} photo copy for ${item.id}`);
      return {
        '@type': 'ImageObject',
        url: url + '#photo-' + item.id,
        contentUrl: gallery.baseUrl + '/' + item.src,
        name: title,
        caption,
        width: item.size[0],
        height: item.size[1],
      };
    }),
  };
  const json = JSON.stringify(schema, null, 2).replaceAll('<', '\\u003c').replace(/^/gm, '    ');
  return `    <script type="application/ld+json">\n${json}\n    </script>`;
}

// Town pages illustrate services without claiming where a photo was taken.
// The adjacent heading labels each link.
const services = {
  'lawn-care': 'side-yard-lawn-finish',
  'landscaping-design': 'retaining-wall-finished',
  'tree-removal': 'dec-tree-removal-stump',
  'snow-removal': 'branded-truck-trailers',
};

export function serviceThumbnail(href) {
  const slug = href.split('/').filter(Boolean).pop();
  const photo = photos.find(({ id }) => id === services[slug]);
  if (!photo?.variants.includes(480)) throw new Error(`Missing service thumbnail for ${href}`);
  const name = photo.src.split('/').pop().replace(/\.\w+$/, '');
  return `<img class="job-thumb" src="/hernandez_images/w/${name}-480.webp" width="480" height="${Math.round(480 * photo.size[1] / photo.size[0])}" alt="" loading="lazy" decoding="async" />`;
}

export function photoLink(src, lang) {
  const file = src.split('/').pop();
  const photo = photos.find((item) => item.src === 'hernandez_images/' + file);
  const base = lang === 'es' ? '/es/' : '/';
  return photo ? `${base}gallery/#photo-${photo.id}` : '/hernandez_images/' + file;
}
