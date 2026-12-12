import { test, expect } from './fixtures';

const photo = '#photo-dec-tree-removal-stump';

for (const base of ['/', '/es/']) {
  const es = base === '/es/';

  test(`${base}gallery/ search metadata describes every visible photo in order`, async ({ page }) => {
    await page.goto(base + 'gallery/');
    await expect(page.locator('a:not([href]), a[href=""]')).toHaveCount(0);
    const data = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts =>
      scripts.map(el => JSON.parse(el.textContent!)).find(json => json['@type'] === 'ImageGallery'));
    expect(data.inLanguage).toBe(es ? 'es' : 'en');
    const cards = await page.locator('[data-photo]').evaluateAll(items => items.map(card => ({
      name: card.querySelector('h3')!.textContent,
      caption: card.querySelector('figcaption p')!.textContent,
      url: location.pathname + '#' + card.id,
      contentUrl: card.querySelector('a')!.getAttribute('href'),
    })));
    expect(data.associatedMedia.map(({ name, caption, url, contentUrl }) => ({
      name, caption, url: new URL(url).pathname + new URL(url).hash, contentUrl: new URL(contentUrl).pathname,
    }))).toEqual(cards);
  });

  for (const section of ['gallery', 'videos']) {
    test(`${base}${section}/ mobile filters keep the grid in place while scripts load`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      let release!: () => void;
      const gate = new Promise<void>(resolve => { release = resolve; });
      await page.route('**/media-filters.js*', async route => {
        await gate;
        await route.continue();
      });
      const filters = page.locator('.video-filters');
      // Measure relative to the filters so changes above the library cannot mask a shift.
      const gridOffset = () => filters.evaluate(el =>
        el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().top);
      let before: number;
      try {
        await page.goto(base + section + '/', { waitUntil: 'commit' });
        await page.waitForFunction(() => document.readyState !== 'loading' &&
          Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).every(link => link.sheet));
        // WebKit waits for the blocked module before resolving document.fonts.ready.
        // Only the button typeface affects how many rows the filters occupy.
        await filters.locator('button').first().evaluate(async button => {
          const style = getComputedStyle(button);
          await document.fonts.load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`);
        });
        await expect(filters).toBeHidden();
        before = await gridOffset();
        expect(before).toBeGreaterThan(44);
      } finally {
        release();
      }
      await expect(filters.getByRole('status')).toBeVisible();
      expect(Math.abs(await gridOffset() - before)).toBeLessThanOrEqual(1);
      await expect(page.locator('head link[rel="stylesheet"]:not([data-late-fonts])'))
        .toHaveAttribute('href', /^\/assets\/css\/site\.css\?v=/);
      if (section === 'videos') {
        const poster = await page.locator('.video-grid video').first().getAttribute('poster');
        await expect(page.locator('link[rel="preload"][as="image"]')).toHaveAttribute('href', poster!);
      }
    });
  }

  test(`${base}gallery/ filters, announces the full photo and returns to the selected group`, async ({ page }) => {
    await page.goto(base + 'gallery/');
    await page.locator('[data-filter="tree-service"]').click();
    await expect(page.locator('#header .lang-link').first()).toHaveAttribute('href',
      (es ? '/' : '/es/') + 'gallery/#service-tree-service');
    const items = page.locator('[data-photo]:not([hidden])');
    const count = await items.count();
    expect(count).toBeGreaterThan(1);
    expect(await items.evaluateAll(cards => cards.every(card =>
      card.matches('[data-category~="tree-service"]')))).toBe(true);

    const link = page.locator(photo + ' .gallery-photo');
    const dialog = page.getByRole('dialog');
    await link.press('Enter');
    await expect(dialog.locator('[data-close]')).toBeFocused();
    await expect(dialog.locator('.viewer-original')).toHaveAttribute('href',
      await link.evaluate((el: HTMLAnchorElement) => el.href));
    await expect(dialog.locator('.viewer-stage[aria-busy="false"] img')).toHaveCSS('object-fit', 'contain');
    const caption = dialog.locator('.viewer-caption');
    await expect(caption).toContainText(`1 ${es ? 'de' : 'of'} ${count}`);
    await page.keyboard.press('ArrowLeft');
    await expect(caption).toContainText((await items.last().locator('h3').innerText()).trim());
    await dialog.locator('[data-step="1"]').click();
    await expect(caption).toContainText((await items.first().locator('h3').innerText()).trim());
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
    await expect(page).toHaveURL(/#service-tree-service$/);
    await expect(items).toHaveCount(count);
  });

  test(`${base}gallery/ shared photo opens directly and survives rapid navigation`, async ({ page }) => {
    await page.goto(base + 'gallery/' + photo);
    const viewer = page.locator('.photo-viewer');
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('[data-close]')).toBeFocused();
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft']) await page.keyboard.press(key);
    await expect(page).toHaveURL(/#photo-dec-tree-removal-climb$/);
    const next = page.locator('#photo-dec-tree-removal-climb a');
    await expect(viewer.locator('[aria-busy="false"] img')).toHaveAttribute('src',
      await next.evaluate((link: HTMLAnchorElement) => link.href));
    await viewer.locator('[data-close]').click();
    await expect(viewer).toBeHidden();
    await expect(page.locator(photo + ' a')).toBeFocused();
    await expect(page).toHaveURL(/#recent-projects$/);
  });

  for (const route of [base, base + 'gallery/']) {
    test(`${route} comparison works with taps, arrow keys and reduced motion`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 780 });
      await page.goto(route);
      const handle = page.locator('.slider-handle');
      const choices = page.locator('.comparison-choices button');
      await choices.first().click();
      await expect(handle).toHaveAttribute('aria-valuenow', '100');
      await handle.press('Home');
      await expect(choices.last()).toHaveAttribute('aria-pressed', 'true');
      await handle.press('ArrowRight');
      await expect(handle).toHaveAttribute('aria-valuenow', '5');
      await expect(handle).toHaveAttribute('aria-valuetext',
        es ? 'Divisor de comparación al 5%' : 'Comparison divider at 5%');
      await expect(page.locator('.comparison-choices [aria-pressed=true]')).toHaveCount(0);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await choices.nth(1).click();
      await expect(handle).toHaveAttribute('aria-valuenow', '50');
      const slider = page.locator('.before-after-slider');
      expect(await slider.evaluate(el => el.getAnimations({ subtree: true })
        .filter(animation => animation.playState === 'running').length)).toBe(0);
    });
  }

  test(`${base} a changed estimate cannot carry an outdated price`, async ({ page }) => {
    await page.goto(base + '#instant-quote');
    // A native smooth jump can keep the submit button moving under a tap.
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    const details = page.locator('#instant-quote details').first();
    if (!await details.evaluate((el: HTMLDetailsElement) => el.open)) await details.locator('summary').first().click();
    await page.selectOption('#serviceType', 'tree-service');
    await page.selectOption('#propertySize', 'medium');
    await page.fill('#zipCode', '60115');
    const calculate = page.locator('#calculateQuoteBtn');
    const result = page.locator('#quoteResult');
    await calculate.click();
    await expect(result).toBeVisible();
    await page.fill('#zipCode', '60178');
    await expect(result).toBeHidden();
    await calculate.click();
    await expect(result).toBeVisible();
    await page.selectOption('#propertySize', 'large');
    await expect(result).toBeHidden();
    await calculate.click();
    await expect(result).toBeVisible();
    await page.selectOption('#serviceType', 'lawn-care');
    await expect(result).toBeHidden();
  });

  test(`${base} town to service to gallery works with keyboard and mobile navigation`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(base + 'service-areas/dekalb-il/');
    const menu = page.locator('#mobileMenu');
    const button = page.locator('#mobileMenuButton');
    await button.press('Enter');
    await expect(menu.locator('a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(menu).toHaveAttribute('aria-hidden', 'true');
    await page.locator('.area-card[href$="/tree-removal/"]').press('Enter');
    await expect(page).toHaveURL(base + 'tree-removal/');
    await page.locator('.service-guide [href="#faq"]').press('Enter');
    const question = page.locator('details.faq-item').first();
    await question.locator('summary').press('Space');
    await expect(question).toHaveJSProperty('open', true);
    await page.locator('.job-photo').first().press('Enter');
    await expect(page).toHaveURL(base + 'gallery/#photo-dec-tree-removal-trunk');
    await expect(page.getByRole('dialog').locator('.viewer-original')).toHaveAttribute('href', /trunk\.jpg$/);
  });
}

test('a shared category on a project video opens its matching photo group', async ({ page }) => {
  await page.goto('/es/videos/pine-stump-grinding/');
  await page.locator('.watch-photos').click();
  await expect(page).toHaveURL('/es/gallery/#service-tree-service');
  await expect(page.locator('#service-tree-service')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.video-filters [role="status"]')).toHaveText(/\d+ de \d+ fotos/);
});

test('the month dial fits on a small laptop and wraps across New Year in one step', async ({ page }) => {
  await page.setViewportSize({ width: 901, height: 760 });
  await page.goto('/es/');
  const ring = page.locator('.season-ring');
  const buttons = ring.locator('.month-btn');
  await expect(buttons).toHaveCount(12);
  expect(await ring.evaluate(el => {
    const box = el.getBoundingClientRect();
    return Array.from(el.querySelectorAll('.month-btn')).every(button => {
      const bounds = button.getBoundingClientRect();
      return bounds.left >= box.left && bounds.right <= box.right && bounds.top >= box.top && bounds.bottom <= box.bottom;
    });
  })).toBe(true);
  await buttons.last().press('End');
  await expect(buttons.last()).toHaveAttribute('aria-checked', 'true');
  const angle = () => ring.locator('.season-ring-disc').evaluate((el: HTMLElement) =>
    Number(el.style.transform.match(/-?\d+/)?.[0]));
  const start = await angle();
  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute('aria-checked', 'true');
  expect(await angle() - start).toBe(-30);
  await buttons.first().press('ArrowLeft');
  await expect(buttons.last()).toBeFocused();
  await expect(page.locator('.year-yard')).not.toHaveClass(/month-pointer/);
});

test('the print action waits for 30 same-origin QR images', async ({ page }) => {
  await page.goto('/qr-stickers-print.html');
  await expect(page.locator('.controls button')).toBeEnabled();
  const codes = page.locator('.sheet img');
  await expect(codes).toHaveCount(30);
  expect(await codes.evaluateAll((images: HTMLImageElement[]) =>
    images.every(img => new URL(img.src).origin === location.origin && img.naturalWidth > 0))).toBe(true);
});

test.describe('touch navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('horizontal swipes step through projects, including in the full viewer', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Native touch input requires the Chromium protocol.');
    const session = await page.context().newCDPSession(page);
    async function swipe(selector: string) {
      const surface = page.locator(selector);
      await surface.scrollIntoViewIfNeeded();
      const { x, y, width, height } = (await surface.boundingBox())!;
      for (const ratio of [.8, .6, .4, .2]) {
        await session.send('Input.dispatchTouchEvent', {
          type: ratio === .8 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x: x + width * ratio, y: y + height * .4 }],
        });
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await page.goto('/');
    await swipe('.project-slides');
    await expect(page.locator('.project-slides figure:visible a')).toHaveAttribute('href',
      '/landscaping-design/#recent-project');
    await page.goto('/gallery/' + photo);
    await swipe('.viewer-stage');
    await expect(page).toHaveURL(/#photo-dec-tree-removal-climb$/);
    const stage = page.locator('.viewer-stage');
    await expect(page.locator('.viewer-zoom')).toBeEnabled();
    await expect(stage).not.toHaveClass(/is-zoomed/);
    await stage.tap();
    await expect(stage).toHaveClass(/is-zoomed/);
    const left = await stage.evaluate(el => el.scrollLeft);
    await swipe('.viewer-stage');
    await expect.poll(() => stage.evaluate(el => el.scrollLeft)).toBeGreaterThan(left);
    await expect(page).toHaveURL(/#photo-dec-tree-removal-climb$/);
    await expect(stage).toHaveClass(/is-zoomed/);
    await page.locator('[data-close]').tap();
    await swipe('.before-after-slider');
    await expect(page.locator('.slider-handle')).toHaveAttribute('aria-valuenow', '20');
  });
});

test.describe('without scripting', () => {
  test.use({ javaScriptEnabled: false });
  test('a gallery link still opens the original file and videos have native controls', async ({ page }) => {
    await page.goto('/es/gallery/' + photo);
    await page.locator(photo + ' a').click();
    await expect(page).toHaveURL(/\/hernandez_images\/job-2026-12-tree-removal-stump\.jpg$/);
    await page.goto('/es/videos/');
    await expect(page.locator('main video[controls]').first()).toBeVisible();
    await expect(page.locator('.library-play').first()).toBeHidden();
  });
});
