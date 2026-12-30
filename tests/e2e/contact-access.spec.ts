import { expect, test } from './fixtures';

type AnalyticsWindow = Window & { hlsTrack?: unknown; dataLayer?: Array<{ event?: string }> };

test('Spanish entry opens a localized request and keeps the selected service', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto('/es/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  // Round 4: /es/ is the Spanish build of the home (scripts/build-es-home.mjs).
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Jardinería y cuidado de árboles');
  await expect(page.locator('[data-hero-call]')).toBeVisible();
  await expect(page.locator('[data-hero-call]')).toHaveAttribute('href', 'tel:18155011478');
  // The shared analytics loader must run here too so Spanish call and quote clicks are measured.
  await expect.poll(() => page.evaluate(() => typeof (window as AnalyticsWindow).hlsTrack)).toBe('function');
  const callClicks = await page.evaluate(() => {
    const call = document.querySelector<HTMLAnchorElement>('a[href="tel:18155011478"]');
    call?.addEventListener('click', (event) => event.preventDefault(), { once: true });
    call?.click();
    return ((window as AnalyticsWindow).dataLayer ?? []).filter((entry) => entry.event === 'call_click').length;
  });
  expect(callClicks).toBe(1);
  // An old in-place link still lands on the Spanish page with the service kept.
  await page.goto('/?lang=es&service=lawn-care#quote');
  await expect(page).toHaveURL(/\/es\/\?service=lawn-care#quote$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('#contactService')).toHaveValue('lawn-care');
  await expect(page.locator('[data-i18n-key="quote.formHeading"]')).toHaveText('Solicite una cotización gratis');
  await expect(page.locator('#quoteFormHelper')).toContainText('no confirma una cita');
  await expect(page.locator('#instantBestTime option')).toHaveText(['Sin preferencia', 'Mañana', 'Tarde', 'Noche']);
  await expect(page.locator('#instantBestTime')).toHaveValue('');
  await expect(page.locator('#bestTime option')).toHaveText(['Sin preferencia', 'Mañana', 'Tarde', 'Noche']);
  await expect(page.locator('#bestTime')).toHaveValue('');

  await page.locator('#header .lang-link:visible').click();
  await expect(page).toHaveURL(/\/\?service=lawn-care#quote$/);
  await expect(page.locator('#contactService')).toHaveValue('lawn-care');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#quoteFormHelper')).toContainText('does not book an appointment');
});

test('quote heading has readable contrast and each contact action uses its own protocol', async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#quote');
    const heading = page.locator('[data-i18n-key="quote.formHeading"]');
    const contrast = await heading.evaluate((element) => {
      const luminance = (color: string) => {
        const channels = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((channel) => {
          const value = channel / 255;
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      const foreground = luminance(getComputedStyle(element).color);
      const background = luminance(getComputedStyle(element.parentElement!).backgroundColor);
      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
    });
    expect(contrast, `heading contrast at ${width}px`).toBeGreaterThanOrEqual(4.5);
    // Round 3: the price check (with its own call link) now sits inside #quote, so the
    // contact actions are scoped to the chapter's contact list.
    await expect(page.locator('#quote .quote-contact a[href="tel:18155011478"]')).toBeVisible();
    await expect(page.locator('#quote .quote-contact a[href="sms:+18155011478"]')).toBeVisible();
    await expect(page.locator('#quote .quote-contact a[href="mailto:hernandezlandscapetreeservices@gmail.com"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
});

for (const home of ['/', '/es/']) {
  test(`${home} contact numbers stay together and quote menus have full-sized targets`, async ({ page }) => {
    await page.goto(home + '#quote');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const card = page.locator('.quote-contact');
      // Each value is a block. Counting its rendered lines avoids counting
      // the optional email break points as text rectangles in Firefox.
      const lines = await card.locator('a strong').evaluateAll(values => values.map(value =>
        Math.round(value.getBoundingClientRect().height / parseFloat(getComputedStyle(value).lineHeight))));
      expect(lines[0], `phone at ${width}px`).toBe(1);
      expect(lines[1], `text at ${width}px`).toBe(1);
      expect(lines[2], `email at ${width}px`).toBeLessThanOrEqual(width < 420 ? 2 : 1);
      expect(lines[3], `social link at ${width}px`).toBe(1);
      await page.locator('#instant-quote details').evaluateAll(folds => {
        for (const fold of folds) (fold as HTMLDetailsElement).open = true;
      });
      const sizes = await page.locator('#quote select:visible').evaluateAll(menus =>
        menus.map(el => el.getBoundingClientRect().height));
      expect(sizes).toHaveLength(5);
      expect(Math.min(...sizes), `smallest quote menu at ${width}px`).toBeGreaterThanOrEqual(44);
    }
  });
}

test('a sent Spanish request does not claim an appointment or callback deadline', async ({ page }) => {
  let submitted = false;
  await page.route('**/api.web3forms.com/**', async (route) => {
    submitted = true;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
  });
  await page.goto('/es/#quote');
  await page.locator('#contactName').fill('Prueba Local');
  await page.locator('#contactPhone').fill('815-555-0100');
  await page.locator('#contactAddress').fill('123 Example Street, DeKalb');
  await page.locator('#ownerVerify').check();
  await page.locator('#bestTime').selectOption('afternoon');
  await page.locator('#contactService').selectOption('lawn-care');
  await page.locator('#projectDetails').fill('Solicito una cotización para cortar el césped.');
  await page.locator('#formLoadedAt').evaluate((input) => {
    (input as HTMLInputElement).value = String(Date.now() - 60000);
  });
  await page.locator('#contactForm button[type="submit"]').click();
  await expect(page.locator('#modalMessage')).toContainText('Su cita aún no está confirmada');
  await expect(page.locator('#modalMessage')).not.toContainText('24 horas');
  expect(submitted).toBe(true);
});

for (const path of ['/', '/es/']) {
  test(`quote form rejects phone numbers with fewer than 10 digits on ${path}`, async ({ page }) => {
    const submissions: string[] = [];
    await page.route('**/api.web3forms.com/**', (route) => {
      submissions.push(route.request().url());
      return route.abort();
    });
    await page.goto(path);
    await page.locator('#contactName').fill('Test Lead');
    await page.locator('#contactAddress').fill('123 Main St, DeKalb, IL');
    await page.locator('#ownerVerify').check();
    await page.locator('#bestTime').selectOption('afternoon');
    await page.locator('#contactService').selectOption('lawn-care');
    await page.locator('#projectDetails').fill('Please quote lawn care.');

    for (const phone of ['815-501-147', '----------']) {
      await page.locator('#contactPhone').fill(phone);
      await page.locator('#contactForm button[type="submit"]').click();
      await expect(page.locator('#contactPhoneError')).toBeVisible();
      await expect(page.locator('#contactPhone')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#customModal')).toBeHidden();
      expect(submissions).toHaveLength(0);
    }

    await page.locator('#contactPhone').fill('815-555-0100');
    await expect(page.locator('#contactPhoneError')).toBeHidden();
    await expect(page.locator('#contactPhone')).not.toHaveAttribute('aria-invalid', 'true');
  });
}
