import { expect, test } from './fixtures';

for (const [route, section] of [
  ['/', '#testimonials'], ['/es/', '#testimonials'],
  ['/gallery/', 'gallery'], ['/es/gallery/', 'gallery'],
] as const) {
  test(`${route} review / gallery CTA reflows with enlarged text`, async ({ page }) => {
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(route, { waitUntil: 'load' });
    const cta = page.locator(section === '#testimonials' ? '#testimonials [data-i18n-key="testimonials.googleLink"]' : 'a:has([data-i18n-key="gallery.cta.button"])');
    await expect(cta).toBeVisible();
    await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await cta.focus();
    await expect(cta).toBeFocused();
    expect(await cta.evaluate(el => {
      const r = el.getBoundingClientRect();
      return Math.max(0, -r.left, r.right - innerWidth);
    })).toBeLessThanOrEqual(1);
    if (section === '#testimonials') {
      // Also exercise the localized service-area minimums revealed by town selection.
      for (const town of ['DeKalb', 'Malta']) {
        await page.locator(`.town-chip[data-town="${town}"]`).click();
        await expect(page.locator(`.town-policy [data-town-policy="${town === 'DeKalb' ? 'primary' : 'outlying'}"]`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      }
    }
  });
}
