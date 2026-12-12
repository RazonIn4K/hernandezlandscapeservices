import { expect, test } from './fixtures';

for (const route of ['/tree-removal/', '/es/tree-removal/']) {
  test(`the full service card becomes readable on a phone at ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route, { waitUntil: 'networkidle' });

    const card = page.locator('main .reveal').first();
    const heading = page.locator('main h1');
    const headingBounds = await heading.boundingBox();
    expect(headingBounds?.y).toBeLessThan(844);
    await expect.poll(() => card.evaluate((element) => Number(getComputedStyle(element).opacity)))
      .toBeGreaterThan(0.99);
  });
}

test('below-fold home sections still wait until they approach the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });

  const card = page.locator('.service-card.reveal').first();
  expect(await card.evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThan(844);
  expect(await card.evaluate((element) => Number(getComputedStyle(element).opacity))).toBe(0);

  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => card.evaluate((element) => Number(getComputedStyle(element).opacity)))
    .toBeGreaterThan(0.99);
});

test('a change to reduced motion releases every waiting section immediately', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/es/');
  const waiting = page.locator('.reveal-pending:not(.active)');
  await expect(waiting.first()).toBeAttached();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(waiting).toHaveCount(0);
  await expect(page.locator('.service-card.reveal').first()).toHaveCSS('opacity', '1');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(waiting).toHaveCount(0);
});

test('focus reveals an offscreen service link without an entrance animation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const card = page.locator('.service-card.reveal').last();
  await expect(card).toHaveClass(/reveal-pending/);
  await card.locator('a').first().evaluate((link: HTMLElement) => link.focus({ preventScroll: true }));
  await expect(card).toHaveCSS('opacity', '1');
  expect(await card.evaluate(el => el.getAnimations().length)).toBe(0);
});

test('project photos follow the page scroll without moving their links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 660 });
  for (const [route, selector] of [
    ['/service-areas/kingston-il/', '.area-card .job-thumb'],
    ['/es/gallery/', '.gallery-photo img'],
    ['/tree-removal/', '.job-detail img'],
    ['/es/videos/evergreen-removal/', '.watch-next img'],
  ]) {
    await page.goto(route);
    const photo = page.locator(selector).first();
    const style = () => photo.evaluate(el => {
      const css = getComputedStyle(el);
      return { opacity: Number(css.opacity), scale: Number.parseFloat(css.scale) || 1 };
    });
    async function scrollToPhoto(fraction: number) {
      await photo.evaluate(async (el: HTMLImageElement, visible) => {
        el.loading = 'eager';
        await Promise.all([el.decode(), document.fonts.ready]);
        const rect = el.getBoundingClientRect();
        // view() follows the scrollport, including the inset for the phone bar.
        const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
        const top = scrollY + rect.top - innerHeight + inset + visible * rect.height;
        scrollTo({ top, behavior: 'instant' });
      }, fraction);
    }
    const supported = await page.evaluate(() =>
      CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: entry 0% entry 60%'));
    await scrollToPhoto(.25);
    if (supported) {
      await expect.poll(async () => {
        const { scale, opacity } = await style();
        return scale > 1 && scale < 1.045 && opacity > .82 && opacity < 1;
      }, { message: route }).toBe(true);
    }
    await scrollToPhoto(.95);
    await expect.poll(style).toEqual({ opacity: 1, scale: 1 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scrollToPhoto(.25);
    await expect(photo).toHaveCSS('animation-name', 'none');
    expect(await style()).toEqual({ opacity: 1, scale: 1 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
});
