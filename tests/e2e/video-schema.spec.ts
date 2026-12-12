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
      expect(new URL(clip['@id']).pathname).toBe(path);
      expect(clip.name).toBe(path.startsWith('/es/') ? item.titleEs : item.title);
      expect(clip.description).toBe(path.startsWith('/es/') ? item.sitemap.descriptionEs : item.sitemap.description);
      expect(clip.uploadDate).toBe(item.sitemap.publicationDate);
      expect(new URL(clip.thumbnailUrl).pathname).toBe('/' + item.poster);
      expect(clip.duration).toBe(`PT${Math.round(item.duration)}S`);
    }
  });
}
