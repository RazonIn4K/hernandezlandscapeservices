import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures';

// Computed colors alone miss Chromium's forced-color text backplate bug. Inspect
// the actual screenshot inside the first text node's rendered bounds and require
// both the selected foreground glyphs and its background to remain visible.
async function expectReadableSelection(label: Locator) {
  const bytes = await label.screenshot({ animations: 'disabled' });
  const colors = await label.evaluate(async (el, encoded) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    while (text && !text.textContent?.trim()) text = walker.nextNode();
    if (!text) throw new Error('Expected a visible text label');
    const range = document.createRange();
    range.selectNodeContents(text);
    const bounds = range.getBoundingClientRect(), button = el.getBoundingClientRect();
    const foreground = getComputedStyle(text.parentElement!).color;
    const background = getComputedStyle(el).backgroundColor;
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const rgb = (value: string) => value.match(/\d+(?:\.\d+)?/g)!.slice(0, 3).map(Number);
    const fg = rgb(foreground);
    const luminance = (channels: number[]) => channels.map(v => v / 255)
      .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
    const textLightness = luminance(fg);
    const x = Math.max(0, Math.ceil((bounds.left - button.left) * image.width / button.width) + 1);
    const y = Math.max(0, Math.ceil((bounds.top - button.top) * image.height / button.height) + 1);
    const width = Math.min(image.width - x, Math.floor(bounds.width * image.width / button.width) - 2);
    const height = Math.min(image.height - y, Math.floor(bounds.height * image.height / button.height) - 2);
    const pixels = context.getImageData(x, y, width, height).data;
    let foregroundPixels = 0, backgroundPixels = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (fg.every((v, c) => pixels[i + c] === v)) foregroundPixels++;
      // System Highlight may be translucent. Measure the composited screenshot
      // pixel (rather than matching raw CSS RGBA) for actual text contrast.
      const pixelLightness = luminance([pixels[i], pixels[i + 1], pixels[i + 2]]);
      const contrast = (Math.max(textLightness, pixelLightness) + 0.05) /
        (Math.min(textLightness, pixelLightness) + 0.05);
      if (contrast >= 4.5) backgroundPixels++;
    }
    image.close();
    return { foreground, background, foregroundPixels, backgroundPixels, pixelCount: pixels.length / 4 };
  }, bytes.toString('base64'));
  expect(colors.foreground).not.toEqual(colors.background);
  expect(colors.foregroundPixels).toBeGreaterThan(5);
  expect(colors.backgroundPixels).toBeGreaterThan(Math.max(5, colors.pixelCount * 0.1));
}

for (const base of ['/', '/es/']) for (const colorScheme of ['light', 'dark'] as const) {
  test(`${base} forced colors ${colorScheme} keeps mobile navigation and selected controls visible`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce', colorScheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/*', route => {
      const request = route.request();
      return request.method() === 'GET' && new URL(request.url()).hostname === '127.0.0.1' ? route.continue() : route.abort();
    });
    await page.goto(base, { waitUntil: 'load' });
    test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'Browser does not emulate forced colors');

    const menu = page.locator('#mobileMenuButton');
    const glyphs = () => menu.evaluate(el => {
      const style = getComputedStyle(el);
      return ['::before', '::after'].map(pseudo => {
        const bar = getComputedStyle(el, pseudo);
        return bar.borderTopStyle === 'solid' && parseFloat(bar.borderTopWidth) >= 2 &&
          bar.borderTopColor !== style.backgroundColor;
      });
    });
    expect(await glyphs()).toEqual([true, true]);
    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    expect(await glyphs()).toEqual([true, true]);
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();

    // The play glyph is a small CSS shape, not text. Retain foreground contrast.
    const crewGlyph = await page.locator('.crew-play').evaluate(el =>
      getComputedStyle(el, '::after').backgroundColor !== getComputedStyle(el).backgroundColor);
    expect(crewGlyph).toBeTruthy();
    await page.locator('#meet-the-crew video').evaluate((v: HTMLVideoElement) => { v.muted = true; });
    await page.locator('.crew-watch').press('Enter');
    const crew = page.locator('#crew-film');
    await expect(crew).toBeVisible();
    const selectedChapter = crew.locator('.crew-chapters button[aria-current="true"]');
    await expect(selectedChapter).toHaveCSS('text-decoration-line', 'underline');
    await expectReadableSelection(selectedChapter);
    await page.keyboard.press('Escape');
    await expect(crew).toBeHidden();

    // Selected indicators must still be visible after focus moves away.
    const choices = page.locator('.comparison-choices button');
    await expect(choices.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await choices.nth(0).press('Enter');
    await expect(choices.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await choices.nth(1).focus();
    await expect(choices.nth(0)).toHaveCSS('text-decoration-line', 'underline');
    await expectReadableSelection(choices.nth(0));
    await expect(choices.nth(1)).toHaveCSS('text-decoration-line', 'none');
    const divider = await page.locator('.before-after-slider').first().evaluate(el => {
      const line = getComputedStyle(el, '::after');
      return [line.borderLeftStyle, line.borderRightStyle, line.borderLeftColor !== line.borderRightColor];
    });
    expect(divider).toEqual(['solid', 'solid', true]);

    const town = page.locator('.town-chip[data-town="DeKalb"]');
    await town.press('Enter');
    await page.locator('.town-chip[data-town="Sycamore"]').focus();
    await expect(town).toHaveAttribute('aria-pressed', 'true');
    await expect(town).toHaveCSS('text-decoration-line', 'underline');
    await expectReadableSelection(town);
    await expect(page.locator('.town-chip[data-town="Sycamore"]')).toHaveCSS('text-decoration-line', 'none');

    await page.setViewportSize({ width: 1024, height: 900 });
    const season = page.locator('.month-btn[aria-checked="true"]');
    await expect(season).toBeVisible();
    await expect(season).toHaveCSS('text-decoration-line', 'underline');
    await expectReadableSelection(season);
  });

  test(`${base}gallery/ forced colors ${colorScheme} differentiates the active filter`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce', colorScheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/*', route => {
      const request = route.request();
      return request.method() === 'GET' && new URL(request.url()).hostname === '127.0.0.1' ? route.continue() : route.abort();
    });
    await page.goto(base + 'gallery/', { waitUntil: 'load' });
    test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'Browser does not emulate forced colors');
    const filters = page.locator('.video-filters button');
    await expect(filters.first()).toHaveAttribute('aria-pressed', 'true');
    await filters.nth(1).press('Enter');
    await filters.first().focus();
    await expect(filters.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(filters.nth(1)).toHaveCSS('text-decoration-line', 'underline');
    await expectReadableSelection(filters.nth(1));
    await expect(filters.first()).toHaveCSS('text-decoration-line', 'none');
  });
}
