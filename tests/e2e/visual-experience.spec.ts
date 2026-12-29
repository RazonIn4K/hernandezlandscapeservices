import { test, expect, type Page } from '@playwright/test';

async function localOnly(page: Page) {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' || url.protocol === 'data:'
      ? route.continue() : route.abort();
  });
}

async function fit(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(4);
}

for (const base of ['/', '/es/']) {
  test(`${base} mobile hero and services retain clear, comfortably sized actions`, async ({ page }) => {
    await localOnly(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [320, 375, 390, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
      await page.goto(base);
      await page.evaluate(() => document.fonts.ready);
      await fit(page);
      const cards = page.locator('#services .service-card');
      await expect(cards).toHaveCount(3);
      for (const card of await cards.all()) {
        await expect(card.locator('li:visible')).toHaveCount(4);
        const title = card.locator('h3 a');
        expect(parseFloat(await title.evaluate(e => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(width === 320 ? 19.5 : 20);
        const picture = (await card.locator(':scope > .h-48').boundingBox())!;
        if (width < 1440) expect(Math.abs(picture.width - picture.height)).toBeLessThan(2);
        else expect(picture.height).toBeGreaterThanOrEqual(168);
        for (const action of await card.locator('.service-actions a').all()) {
          const box = (await action.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.width).toBeGreaterThanOrEqual(width >= 375 ? 135 : 110);
          expect(await action.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
        }
      }
      for (const action of await page.locator('.hero-actions a, .hero-links a').all()) {
        const box = (await action.boundingBox())!;
        if (width === 390) {
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.y + box.height).toBeLessThanOrEqual(844);
        }
      }
      if (width === 390) {
        const trust = (await page.locator('.hero-trust-grid').boundingBox())!;
        expect(trust.y + trust.height).toBeLessThanOrEqual(844);
      }
      if (width === 390) {
        await cards.first().locator('[data-prefill-service]').click();
        await expect(page.locator('#contactService')).toHaveValue('lawn-care');
      }
    }
  });

  test(`${base} gallery keeps captions, responsive columns and photo keyboard access`, async ({ page }) => {
    await localOnly(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, columns] of [[320, 1], [375, 2], [390, 2], [1440, 4]]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(base + 'gallery/');
      await page.evaluate(() => document.fonts.ready);
      await fit(page);
      const cards = page.locator('[data-photo]');
      await expect(cards).toHaveCount(31);
      expect(await cards.first().evaluate(el =>
        getComputedStyle(el.parentElement!).gridTemplateColumns.split(' ').length)).toBe(columns);
      expect(await cards.evaluateAll(items => items.every(el => {
        const caption = el.querySelector('figcaption')!;
        return caption.scrollHeight <= caption.clientHeight + 1 && caption.scrollWidth <= caption.clientWidth + 1;
      }))).toBe(true);
      if (width === 390) {
        const link = cards.first().locator('.gallery-photo');
        await link.press('Enter');
        await expect(page.getByRole('dialog').locator('[data-close]')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(link).toBeFocused();
      }
    }
  });

  test(`${base} service section links remain comfortably sized and keyboard-navigable`, async ({ page }) => {
    await localOnly(page);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(base + 'landscaping-design/');
      await fit(page);
      const links = page.locator('.service-guide a');
      await expect(links).toHaveCount(3);
      for (const link of await links.all()) {
        const rect = (await link.boundingBox())!;
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.width).toBeGreaterThanOrEqual(44);
        await link.focus();
        expect(await link.evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
      }
      const first = links.first();
      const href = await first.getAttribute('href');
      await first.press('Enter');
      await expect(page).toHaveURL(new RegExp(href + '$'));
      await expect(page.locator(href!)).toBeVisible();
    }
  });

  test.describe('static browsing', () => {
    test.use({ javaScriptEnabled: false });
    test(`${base} gallery keeps all native photo links and service section anchors without JavaScript`, async ({ page }) => {
      await localOnly(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base + 'gallery/');
      const images = page.locator('[data-photo] a.gallery-photo');
      await expect(images).toHaveCount(31);
      expect(await images.evaluateAll(links => links.every(el => !!el.getAttribute('href')))).toBe(true);
      await page.goto(base + 'landscaping-design/');
      const first = page.locator('.service-guide a').first();
      const href = await first.getAttribute('href');
      await first.click();
      await expect(page).toHaveURL(new RegExp(href + '$'));
    });
  });
}
