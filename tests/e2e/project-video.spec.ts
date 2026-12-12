import { expect, test } from './fixtures';
import { mediaItem, videosPageIds } from './media-manifest';

const projects = videosPageIds.map(mediaItem).filter((item) => item.watch);
for (const lang of ['en', 'es']) {
  const home = lang === 'en' ? '/' : '/es/';
  const other = lang === 'en' ? '/es/' : '/';
  test(`${home}service pages link directly to their project videos`, async ({ page }) => {
    for (const [service, tag] of [
      ['tree-removal', 'tree-service'],
      ['tree-trimming-stump-grinding', 'stump-grinding'],
      ['landscaping-design', 'landscaping'],
    ]) {
      await page.goto(home + service + '/', { waitUntil: 'domcontentloaded' });
      const examples = projects.filter(item => item.tags.includes(tag));
      expect(examples.length).toBeGreaterThan(0);
      for (const item of examples) {
        const href = home + 'videos/' + item.watch.slug + '/';
        await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
      }
    }
  });
  for (const item of projects) {
    const path = 'videos/' + item.watch.slug + '/';
    test(`${home}${path} puts the whole video first and links the matching service`, async ({ page }) => {
      await page.setViewportSize({width: 390, height: 844});
      await page.goto(home + path, {waitUntil: 'load'});
      const player = page.locator('video');
      await expect(player).toHaveCount(1);
      await expect(player).toBeInViewport({ratio: 0.98});
      await expect(player).toHaveJSProperty('controls', true);
      await expect(player).toHaveJSProperty('autoplay', false);
      await expect(player).toHaveCSS('object-fit', 'contain');
      await expect(player.locator('source')).toHaveAttribute('src', '/' + item.src);
      await expect(player).toHaveAttribute('poster', '/' + item.poster);
      await expect(page.locator('#header .lang-link:visible')).toHaveAttribute('href', other + path);
      await expect(page.locator('.watch-next')).toHaveAttribute('href', home + 'videos/' + mediaItem(item.watch.next).watch.slug + '/');
      const job = item.tags.includes('tree-service') ? 'tree-service' : 'landscaping';
      await expect(page.locator('.watch-quote')).toHaveAttribute('href', home + '?service=' + job + '#quote');
      const nodes = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText())['@graph'];
      const main = nodes.find((n: any) => n['@type'] === 'WebPage');
      const clip = nodes.find((n: any) => n['@type'] === 'VideoObject');
      expect(main.mainEntity['@id']).toBe(clip['@id']);
      expect(new URL(clip.contentUrl).pathname).toBe('/' + item.src);
      expect(clip.url).toBe(await page.locator('link[rel=canonical]').getAttribute('href'));
      expect(clip.uploadDate).toBe(item.sitemap.publicationDate);
      if (item.soundCaptions) {
        await expect(player.locator('track[default]')).toHaveAttribute('srclang', lang);
        for (const src of Object.values(item.soundCaptions)) {
          const response = await page.request.get('/' + src);
          expect(response.ok()).toBe(true);
          expect(await response.text()).toMatch(/^WEBVTT\s+00:00:00\.000 --> /);
        }
      }
    });
  }
}

test('copy shares the canonical video page without private URL data', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: (url: string) => { document.body.dataset.copied = url; }},
  }));
  await page.goto('/es/videos/evergreen-removal/?tracking=private#video-6348');
  await page.getByRole('button', {name:'Copiar enlace'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', 'https://hernandezlandscapeservices.com/es/videos/evergreen-removal/');
  await expect(page.locator('.watch-tools [role=status]')).toHaveText('Enlace copiado');
});

test('blocked clipboard access gives visitors a selectable link', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {value: undefined}));
  await page.goto('/videos/evergreen-removal/');
  await page.getByRole('button', {name:'Copy link'}).click();
  const address = page.getByRole('textbox', { name: 'Video link' });
  await expect(address).toBeFocused();
  await expect(address).toHaveValue('https://hernandezlandscapeservices.com/videos/evergreen-removal/');
});

test.describe('native playback', () => {
  test.use({ javaScriptEnabled: false });
  test('the linked video, controls and estimate are available without scripts', async ({ page }) => {
    await page.goto('/es/videos/');
    await page.locator('#video-6354 h3 a').click();
    await expect(page.locator('video[controls]')).toBeVisible();
    await expect(page.locator('.watch-play')).toBeHidden();
    await expect(page.locator('[data-copy-link]')).toBeHidden();
    await page.locator('.watch-quote').click();
    await expect(page).toHaveURL(/\/es\/\?service=tree-service#quote$/);
  });
});
