import { expect, test } from './fixtures';

const detail = '#photo-dec-tree-removal-stump';

for (const home of ['/', '/es/']) {
  const es = home === '/es/';
  const lang = es ? 'es' : 'en';

  test(`${lang} the crew film reuses the inline player without an early download`, async ({ page }) => {
    const files: string[] = [];
    page.on('request', (request) => {
      if (/\.mp4(?:\?|$)/.test(request.url())) files.push(request.url());
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(home);
    const inline = page.locator('#meet-the-crew video');
    await expect(inline).toHaveAttribute('preload', 'none');
    await expect(inline).toHaveJSProperty('paused', true);
    expect(files).toHaveLength(0);
    await inline.evaluate((v: HTMLVideoElement) => { v.muted = true; });
    const trigger = page.locator('.crew-watch');
    await trigger.click();
    const film = page.locator('#crew-film');
    await expect(film).toBeVisible();
    await expect(film.locator('.crew-close')).toBeFocused();
    await expect(page.locator('video')).toHaveCount(4);
    await expect(film.locator('video[controls][playsinline] source')).toHaveAttribute('src',
      new RegExp(`crew-promo-2026-${lang}\\.mp4$`));
    await expect(film.locator('track[default]')).toHaveAttribute('srclang', lang);
    await expect(film.locator('.crew-links a:last-child')).toHaveAttribute('href', home + 'videos/');
    const buttons = film.locator('[data-at]');
    const cues = await buttons.evaluateAll((nodes) => nodes.map((el) => Number(el.getAttribute('data-at'))));
    expect(cues).toEqual(es ? [0, 7.3, 15.8, 29.6] : [0, 7.6, 16, 29.9]);
    const player = film.locator('video');
    // Some CI builds of Chromium ship without an H.264 decoder.
    if (await player.evaluate((v: HTMLVideoElement) => !!v.canPlayType('video/mp4; codecs="avc1.42E01E"'))) {
      await expect.poll(() => player.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
      await buttons.nth(2).click();
      await expect(buttons.nth(2)).toHaveAttribute('aria-current', 'true');
      await expect.poll(() => player.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(cues[2] - .01);
      await player.evaluate((v: HTMLVideoElement) => { v.pause(); v.currentTime = 9; });
      await expect(buttons.nth(1)).toHaveAttribute('aria-current', 'true');
      await expect(film.locator('[aria-current]')).toHaveCount(1);
    } else {
      await expect(film.locator('.crew-error')).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(film).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(inline).toHaveJSProperty('paused', true);
    await expect(page.locator('video')).toHaveCount(4);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test(`${lang} keys and reduced motion skip the film entrance, and a quote closes it`, async ({ page }) => {
    await page.goto(home);
    await page.locator('#meet-the-crew video').evaluate((v: HTMLVideoElement) => { v.muted = true; });
    const trigger = page.locator('.crew-watch');
    const film = page.locator('#crew-film');
    await trigger.press('Enter');
    await expect(film).toBeVisible();
    expect(await film.evaluate((el) => el.getAnimations().length)).toBe(0);
    await film.locator('.crew-close').click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await trigger.click();
    await expect(film).toBeVisible();
    expect(await film.evaluate((el) => el.getAnimations().length)).toBe(0);
    await film.locator('a[href="#quote"]').click();
    await expect(film).toBeHidden();
    await expect(page).toHaveURL(/#quote$/);
    await expect(page.locator('#meet-the-crew video')).toHaveJSProperty('paused', true);
    await expect(page.locator('#quote-title')).toBeInViewport();
  });

  test(`${lang} the crew player and scene times fit on small screens`, async ({ page }) => {
    await page.goto(home);
    await page.locator('#meet-the-crew video').evaluate((v: HTMLVideoElement) => { v.muted = true; });
    await page.locator('.crew-watch').click();
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [390, 844], [667, 320], [812, 375], [1024, 600], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const result = await page.locator('#crew-film').evaluate((dialog) => ({
        overflow: dialog.scrollWidth - dialog.clientWidth,
        cropped: dialog.scrollHeight - dialog.clientHeight,
        wrappedTimes: [...dialog.querySelectorAll('time')].filter((t) =>
          t.clientHeight > parseFloat(getComputedStyle(t).lineHeight) + 1).length,
        videoFit: getComputedStyle(dialog.querySelector('video')!).objectFit,
      }));
      expect(result, `${width}×${height}`).toEqual({ overflow: 0, cropped: 0, wrappedTimes: 0, videoFit: 'contain' });
    }
  });

  test(`${lang} full photo fits first, can zoom and pan, and resets on next photo`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(home + 'gallery/' + detail);
    const viewer = page.locator('.photo-viewer');
    const zoom = viewer.locator('.viewer-zoom');
    const stage = viewer.locator('.viewer-stage');
    await expect(zoom).toBeEnabled();
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    await expect(zoom).toHaveAccessibleName(es ? 'Ampliar foto' : 'Zoom in');
    await expect(stage.locator('img')).toHaveCSS('object-fit', 'contain');
    const size = () => stage.evaluate((el) => el.scrollWidth / el.clientWidth);
    expect(await size()).toBe(1);
    await zoom.press('Enter');
    await expect(stage).toBeFocused();
    expect(await size()).toBeCloseTo(2, 1);
    expect(await stage.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    const offset = await stage.evaluate((el) => el.scrollLeft);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeGreaterThan(offset);
    expect(new URL(page.url()).hash).toBe(detail);
    await zoom.click();
    await expect(stage).not.toHaveClass(/is-zoomed/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stage.click({ position: { x: 260, y: 330 } });
    await expect(stage).toHaveClass(/is-zoomed/);
    expect(await stage.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    await viewer.locator('[data-step="1"]').click();
    await expect(page).not.toHaveURL(new RegExp(detail + '$'));
    await expect(zoom).toBeEnabled();
    await expect(stage).not.toHaveClass(/is-zoomed/);
    expect(await size()).toBe(1);
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
  });
}

test('when the MP4 is unavailable the captioned player can still be closed', async ({ page }) => {
  await page.route('**/crew-promo-2026-en.mp4', (route) => route.abort());
  await page.goto('/');
  await page.locator('.crew-watch').click();
  await expect(page.locator('.crew-error')).toBeVisible();
  await expect(page.locator('.crew-links a:last-child')).toHaveAttribute('href', '/videos/');
  await page.unroute('**/crew-promo-2026-en.mp4');
  const video = page.locator('.crew-screen video');
  if (await video.evaluate((v: HTMLVideoElement) => !!v.canPlayType('video/mp4; codecs="avc1.42E01E"'))) {
    await video.evaluate((v: HTMLVideoElement) => { v.muted = true; });
    await page.locator('.crew-chapters button').nth(1).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(7.59);
    await expect(page.locator('.crew-error')).toBeHidden();
  }
  await page.locator('.crew-close').click();
  await expect(page.locator('#crew-film')).toBeHidden();
});

test('dragging stays on the zoomed photo and changing orientation restores the entire picture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/gallery/' + detail);
  const stage = page.locator('.viewer-stage');
  const zoom = page.locator('.viewer-zoom');
  await zoom.click();
  await expect(zoom).toHaveAccessibleName('Fit full photo');
  await expect(stage).toHaveClass(/is-zoomed/);
  const { x, y, width, height } = (await stage.boundingBox())!;
  const left = () => stage.evaluate(el => el.scrollLeft);
  const start = await left();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 - 80, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(left).toBeGreaterThan(start + 65);
  expect(new URL(page.url()).hash).toBe(detail);
  await expect(stage).toHaveClass(/is-zoomed/);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(stage).not.toHaveClass(/is-zoomed/);
  await expect(zoom).toHaveAccessibleName('Zoom in');
  expect(await left()).toBe(0);
});

test.describe('crew video fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('the crew shortcut goes to the existing native controls in either language', async ({ page }) => {
    for (const home of ['/', '/es/']) {
      await page.goto(home);
      await page.locator('.crew-watch').click();
      await expect(page).toHaveURL(/#meet-the-crew$/);
      await expect(page.locator('#meet-the-crew video[controls]')).toBeInViewport();
      await expect(page.locator('#crew-film')).toBeHidden();
    }
  });
});

test.describe('High-density gallery previews', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });

  test('the gallery keeps original photos available without fetching them for previews', async ({ page }) => {
    const images = new Set<string>();
    page.on('request', request => {
      if (request.resourceType() === 'image') images.add(new URL(request.url()).pathname);
    });
    for (const gallery of ['/gallery/', '/es/gallery/']) {
      images.clear();
      await page.goto(gallery);
      const comparison = page.locator('.before-after-slider img');
      await expect(comparison).toHaveCount(2);
      for (const image of await comparison.all()) {
        await image.evaluate((img: HTMLImageElement) => img.decode());
        expect(await image.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/-800\.webp$/);
      }
      const links = page.locator('.gallery-photo');
      const originals = await links.evaluateAll(photos => photos.map(a => a.getAttribute('href')!));
      await links.first().scrollIntoViewIfNeeded();
      const preview = links.first().locator('img');
      await preview.evaluate((img: HTMLImageElement) => img.decode());
      expect(await preview.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/-800\.webp$/);
      expect(originals.filter(url => images.has(url))).toEqual([]);
      await links.first().click();
      const original = page.locator('.viewer-stage[aria-busy="false"] img');
      await expect.poll(() => original.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname))
        .toBe(originals[0]);
      expect(images.has(originals[0])).toBe(true);
    }
  });
});
