import { expect, test } from './fixtures';
import { sitemapVideoIds, mediaItem } from './media-manifest';

// Only dated clips with complete metadata can be listed in either language.
// Every listed video must also be playable from the corresponding card.
for (const path of ['/videos/', '/es/videos/']) {
  test(`${path} VideoObject entries match the visible clips and localized titles`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const graph = blocks.flatMap((b) => {
      const doc = JSON.parse(b);
      return doc['@graph'] ?? [doc];
    });
    const clips = graph.filter((node) => node['@type'] === 'VideoObject');
    expect(sitemapVideoIds.length).toBeGreaterThan(0);
    expect(clips).toHaveLength(sitemapVideoIds.length);
    for (const id of sitemapVideoIds) {
      const clip = clips.find((c) => new URL(c['@id']).hash === '#' + id);
      const item = mediaItem(id);
      const card = page.locator(`.video-card[id="${id}"]`);
      await expect(card.locator('video[controls]')).toHaveCount(1);
      await expect(card.locator('h3')).toHaveText(clip.name);
      await expect(card.locator('source').first()).toHaveAttribute('src', new URL(clip.contentUrl).pathname);
      const destination = item.watch ? path + item.watch.slug + '/' : path;
      expect(new URL(clip['@id']).pathname).toBe(destination);
      if (item.watch) {
        await expect(card.locator('h3 a')).toHaveAttribute('href', destination);
        expect(new URL(clip.url).pathname).toBe(destination);
      }
      expect(clip.name).toBe(path.startsWith('/es/') ? item.titleEs : item.title);
      expect(clip.description).toBe(path.startsWith('/es/') ? item.sitemap.descriptionEs : item.sitemap.description);
      expect(clip.uploadDate).toBe(item.sitemap.publicationDate);
      expect(new URL(clip.thumbnailUrl).pathname).toBe('/' + item.poster);
      expect(clip.duration).toBe(`PT${Math.round(item.duration)}S`);
    }
  });
}

test('each dated video has one sitemap entry per language at its primary location', async ({ page }) => {
  const xml = await (await page.request.get('/sitemap.xml')).text();
  const entries = await page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    const ns = 'http://www.google.com/schemas/sitemap-video/1.1';
    return Array.from(doc.getElementsByTagName('url')).flatMap((url) => {
      const loc = new URL(url.getElementsByTagName('loc')[0].textContent!).pathname;
      return Array.from(url.getElementsByTagNameNS(ns, 'video'), (video) => ({
        loc, src: new URL(video.getElementsByTagNameNS(ns, 'content_loc')[0].textContent!).pathname,
        date: video.getElementsByTagNameNS(ns, 'publication_date')[0].textContent,
        title: video.getElementsByTagNameNS(ns, 'title')[0].textContent,
      }));
    });
  }, xml);
  expect(entries).toHaveLength(2 * sitemapVideoIds.length);
  for (const id of sitemapVideoIds) {
    const item = mediaItem(id);
    for (const root of ['/videos/', '/es/videos/']) {
      expect(entries).toContainEqual({
        loc: root + (item.watch ? item.watch.slug + '/' : ''),
        src: '/' + item.src,
        date: item.sitemap.publicationDate,
        title: root.startsWith('/es/') ? item.titleEs : item.title,
      });
    }
  }
});
