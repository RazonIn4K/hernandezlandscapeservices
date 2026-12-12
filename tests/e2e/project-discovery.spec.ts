import { expect, test } from './fixtures';
import { videosPageIds } from './media-manifest';

for (const [home, town] of [['/', 'Sycamore'], ['/es/', 'Kingston']]) {
  test(`${home} project controls cycle through localized service links`, async ({ page }) => {
    await page.goto(home, { waitUntil: 'domcontentloaded' });
    const view = page.locator('[data-project-view]');
    const link = view.locator('figure:visible a');
    const next = view.locator('[data-step="1"]');
    await expect(link).toHaveAttribute('href', home + 'tree-removal/#recent-job');
    await next.click();
    await expect(link).toHaveAttribute('href', home + 'landscaping-design/#recent-project');
    await next.press('Enter');
    await expect(link).toHaveAttribute('href', home + 'lawn-care/');
    await next.press('Space');
    await expect(link).toHaveAttribute('href', home + 'tree-removal/#recent-job');
    await view.locator('[data-step="-1"]').click();
    await expect(link).toHaveAttribute('href', home + 'lawn-care/');
    await expect(view.locator('figure:visible img')).toHaveJSProperty('complete', true);
  });

  test(`${town} estimates preserve the town and require a street without assuming a service`, async ({ page }) => {
    const slug = town.toLowerCase();
    await page.goto(`${home}service-areas/${slug}-il/`, { waitUntil: 'domcontentloaded' });
    const start = page.locator('.area-page > section:first-child .flex a').first();
    await expect(start).toHaveAttribute('href', `${home}?town=${slug}#quote`);
    await start.click();
    const address = page.locator('#contactAddress');
    await expect(address).toHaveValue(`, ${town}, IL`);
    await expect(page.locator(`[data-town="${town}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#contactService')).toHaveValue('');
    await page.locator('#contactForm [type=submit]').click();
    await expect(address).toHaveAttribute('aria-invalid', 'true');
    await address.click();
    await address.pressSequentially('123 Main St');
    await expect(address).toHaveValue(`123 Main St, ${town}, IL`);
    await expect(address).not.toHaveAttribute('aria-invalid', 'true');
    await page.locator('[data-town="Genoa"]').click();
    await expect(address).toHaveValue('123 Main St, Genoa, IL');
  });

  test(`${home}videos/ filters pause hidden clips and follow the language switch`, async ({ page }) => {
    await page.goto(home + 'videos/', { waitUntil: 'domcontentloaded' });
    const cards = page.locator('.video-grid .video-card');
    const visible = page.locator('.video-grid .video-card:visible');
    const tree = page.locator('[data-filter="tree-service"]');
    const count = await page.locator('.video-card[data-category="tree-service"]').count();
    await expect(visible).toHaveCount(videosPageIds.length);
    const labels = await cards.locator('video').evaluateAll((videos) => videos.map((video) => video.getAttribute('aria-label')));
    expect(labels.every(Boolean)).toBeTruthy();
    expect(new Set(labels).size).toBe(videosPageIds.length);
    const promo = cards.locator('video').first();
    const src = await promo.locator('source').getAttribute('src');
    const sample = await page.request.get(src!, { headers: { Range: 'bytes=0-1023' } });
    expect(sample.status()).toBe(206);
    expect((await sample.body()).subarray(4, 8).toString()).toBe('ftyp');
    await promo.evaluate(async (v: HTMLVideoElement) => {
      // Linux Chromium builds without H.264 still need a playing element to test pause.
      if (!v.canPlayType('video/mp4; codecs="avc1.42E01E"')) {
        const canvas = document.createElement('canvas');
        v.srcObject = canvas.captureStream();
        canvas.getContext('2d')!.fillRect(0, 0, 16, 16);
      }
      v.muted = true;
      await v.play();
    });
    await expect(promo).toHaveJSProperty('paused', false);
    await tree.click();
    await expect(promo).toBeHidden();
    await expect(promo).toHaveJSProperty('paused', true);
    await expect(tree).toHaveAttribute('aria-pressed', 'true');
    await expect(visible).toHaveCount(count);
    await expect(page.locator('.video-filters [role="status"]')).toHaveText(`${count} ${home === '/' ? 'of' : 'de'} ${videosPageIds.length} videos`);
    const other = home === '/' ? '/es/videos/' : '/videos/';
    const switcher = page.locator('#header .lang-link:visible').first();
    await expect(switcher).toHaveAttribute('href', other + '#service-tree-service');
    await switcher.click();
    await expect(tree).toHaveAttribute('aria-pressed', 'true');
    await expect(visible).toHaveCount(count);
    await page.locator('[data-filter="all"]').click();
    await expect(visible).toHaveCount(videosPageIds.length);
    await page.goto(other + '#video-6354', { waitUntil: 'domcontentloaded' });
    await expect(switcher).toHaveAttribute('href', home + 'videos/#video-6354');
    await expect(page.locator('#video-6354 video')).toHaveAttribute('poster', /6354/);
  });
}

test('a town outside the published list cannot prefill the address', async ({ page }) => {
  await page.goto('/?town=unknown#quote');
  await expect(page.locator('#contactAddress')).toHaveValue('');
  await expect(page.locator('[data-town][aria-pressed=true]')).toHaveCount(0);
});

test.describe('project discovery without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('the crew link and the complete library are available with no inactive buttons', async ({ page }) => {
    for (const home of ['/', '/es/']) {
      await page.goto(home, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-project-view] figure:visible a')).toHaveAttribute('href', home + 'tree-removal/#recent-job');
      await expect(page.locator('.project-controls')).toBeHidden();
      await page.goto(home + 'videos/', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.video-filters')).toBeHidden();
      await expect(page.locator('.video-card:visible video[controls]')).toHaveCount(videosPageIds.length);
    }
  });
});

test('language switches carry only published request choices', async ({ page }) => {
  await page.goto('/?service=leaf-removal&town=sycamore&cleanup=beds&cleanup=custom&extra=ignored#quote');
  await page.locator('#contactAddress').fill('123 Main St, Sycamore, IL');
  await page.locator('#contactName').fill('Draft Visitor');
  await page.locator('#contactPhone').fill('815-555-0100');
  const switcher = page.locator('#header .lang-link:visible').first();
  await expect(switcher).toHaveAttribute('href', '/es/?service=leaf-removal&town=sycamore&cleanup=beds#quote');
  await switcher.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('#contactService')).toHaveValue('leaf-removal');
  await expect(page.locator('#contactAddress')).toHaveValue(', Sycamore, IL');
  await expect(page.locator('#projectDetails')).toHaveValue('Quitar las hojas de las jardineras');
  await page.locator('#contactService').selectOption('lawn-care');
  await page.locator('[data-town="Cortland"]').click();
  await expect(switcher).toHaveAttribute('href', '/?service=lawn-care&town=cortland#quote');
  await switcher.click();
  await expect(page.locator('#contactService')).toHaveValue('lawn-care');
  await expect(page.locator('#contactAddress')).toHaveValue(', Cortland, IL');
});

test('the small screen crew photo loads once and the logo fits the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/\/(hernandez-tree-crew-|job-2026-11-pine-removal-crew)/.test(request.url())) requests.push(request.url());
  });
  await page.goto('/');
  const logo = await page.locator('#header img').first().boundingBox();
  expect(logo!.x).toBeGreaterThanOrEqual(0);
  expect(logo!.x + logo!.width).toBeLessThanOrEqual(320);
  const photo = page.locator('[data-project-view] figure:visible img');
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatch(/hernandez-tree-crew-mobile-\d+\.(avif|webp)$/);
});
