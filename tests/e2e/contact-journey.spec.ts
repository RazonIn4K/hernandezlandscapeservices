import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

// Round 5 · J1 contact-journey audit (LUXE-CRAFT-BAR J1). Every submission is
// intercepted; nothing reaches Web3Forms.

const PHONE_TEL = 'tel:18155011478';
const PHONE_SMS = 'sms:+18155011478';

async function fillRequest(page: Page) {
  await page.fill('#contactName', 'Prueba Local');
  await page.fill('#contactPhone', '815-555-0100');
  await page.fill('#contactAddress', '123 Example Street, DeKalb');
  await page.check('#ownerVerify');
  await page.selectOption('#bestTime', 'afternoon');
  await page.selectOption('#contactService', 'lawn-care');
  await page.fill('#projectDetails', 'Test only.');
  await page.locator('#formLoadedAt').evaluate((input) => { (input as HTMLInputElement).value = String(Date.now() - 60000); });
}

for (const [lang, path, callLabel, textLabel, photosLabel, photoText] of [
  ['en', '/', 'Call (815) 501-1478', 'Send a Text', 'Text photos of the job', 'Photos for my quote request: '],
  ['es', '/es/', 'Llame al (815) 501-1478', 'Enviar un mensaje de texto', 'Enviar fotos por mensaje', 'Fotos para mi solicitud de cotización: '],
] as const) {
  test(`${lang}: a failed request offers Call and Text, for the form and the price-check send`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api.web3forms.com/**', (route) => route.abort('internetdisconnected'));
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await fillRequest(page);
    await page.click('#contactForm button[type="submit"]');
    const call = page.locator('#modalCallAction');
    const text = page.locator('#modalTextAction');
    await expect(call).toBeVisible();
    await expect(call).toHaveAttribute('href', PHONE_TEL);
    await expect(call).toHaveText(callLabel);
    await expect(text).toBeVisible();
    await expect(text).toHaveAttribute('href', PHONE_SMS);
    await expect(text).toHaveText(textLabel);
    expect((await call.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const close = page.locator('#customModal button');
    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(call).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    await page.locator('#customModal button').click();

    await page.evaluate(() => { const d = document.querySelector<HTMLDetailsElement>('#instant-quote details'); if (d) d.open = true; });
    await page.selectOption('#serviceType', 'tree-service');
    await page.selectOption('#propertySize', 'medium');
    await page.fill('#zipCode', '60115');
    await page.fill('#instantName', 'Prueba Local');
    await page.fill('#instantPhone', '815-555-0100');
    await page.fill('#propertyAddress', '123 Example Street, DeKalb');
    await page.check('#isOwner');
    await page.click('#sendInstantRequestBtn');
    await expect(call).toBeVisible();
    await expect(text).toBeVisible();
  });

  test(`${lang}: result dialog isolates the page and restores focus to both send buttons`, async ({ page }) => {
    // Intercept every external request; the two outcomes use fictional form data.
    await page.route('https://**/*', (route) => route.abort());
    let requestCount = 0;
    let releaseResponse: (() => void) | undefined;
    await page.route('**/api.web3forms.com/**', async (route) => {
      const success = ++requestCount === 1;
      await new Promise<void>((resolve) => { releaseResponse = resolve; });
      await route.fulfill({
        status: success ? 200 : 500,
        contentType: 'application/json',
        body: JSON.stringify({ success }),
      });
    });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await fillRequest(page);
    const dialog = page.getByRole('alertdialog');
    const contactSend = page.locator('#contactForm button[type="submit"]');

    // The footer was inert for another reason and must remain so on close.
    await page.locator('footer').evaluate((footer) => { footer.inert = true; });
    await contactSend.focus();
    await page.keyboard.press('Enter');
    await expect(contactSend).toBeDisabled();
    await expect.poll(() => requestCount).toBe(1);
    // Even a repeated submit while an earlier request is pending must not
    // generate a second lead. This is a synthetic DOM event, not a live POST.
    await page.locator('#contactForm').dispatchEvent('submit', { bubbles: true, cancelable: true });
    releaseResponse!();
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused();
    // A modal must block background focus, not just Tab and Shift+Tab.
    await page.locator('#contactName').evaluate((field) => (field as HTMLElement).focus());
    await expect(dialog).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(contactSend).toBeFocused();
    await expect(page.locator('footer')).toHaveAttribute('inert', '');
    await expect(page.locator('main')).not.toHaveAttribute('inert', '');
    expect(requestCount).toBe(1);

    const details = page.locator('#instant-quote .price-check-fold');
    await details.evaluate((element) => { (element as HTMLDetailsElement).open = true; });
    await page.selectOption('#serviceType', 'tree-service');
    await page.selectOption('#propertySize', 'medium');
    await page.fill('#zipCode', '60115');
    await page.fill('#instantName', 'Prueba Local');
    await page.fill('#instantPhone', '815-555-0100');
    await page.fill('#propertyAddress', '123 Example Street, DeKalb');
    await page.check('#isOwner');
    const instantSend = page.locator('#sendInstantRequestBtn');
    await instantSend.focus();
    await page.keyboard.press('Enter');
    await expect(instantSend).toBeDisabled();
    await expect.poll(() => requestCount).toBe(2);
    await instantSend.dispatchEvent('click');
    releaseResponse!();
    await expect(dialog).toBeVisible();
    await expect(page.locator('#modalCallAction')).toBeVisible();
    await page.locator('#instantName').evaluate((field) => (field as HTMLElement).focus());
    await expect(dialog).toBeFocused();
    await dialog.getByRole('button').click();
    await expect(dialog).toBeHidden();
    await expect(instantSend).toBeFocused();
    await expect(page.locator('#instantName')).toHaveValue('Prueba Local');
    expect(requestCount).toBe(2);
  });

  test(`${lang}: delayed result returns to newer focus and a removed submitter has a fallback`, async ({ page }) => {
    await page.route('https://**/*', (route) => route.abort());
    let releaseResponse: (() => void) | undefined;
    let requestCount = 0;
    await page.route('**/api.web3forms.com/**', async (route) => {
      ++requestCount;
      await new Promise<void>((resolve) => { releaseResponse = resolve; });
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
    });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await fillRequest(page);
    const submit = page.locator('#contactForm button[type="submit"]');
    const details = page.locator('#projectDetails');
    const dialog = page.getByRole('alertdialog');

    await submit.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => requestCount).toBe(1);
    // The visitor deliberately moved to their notes before the response.
    await details.focus();
    releaseResponse!();
    await expect(dialog).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(details).toBeFocused();
    await expect(details).toHaveValue('Test only.');

    await submit.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => requestCount).toBe(2);
    releaseResponse!();
    await expect(dialog).toBeFocused();
    await submit.evaluate((element) => element.remove());
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('#quoteFormCard')).toBeFocused();
  });

  test(`${lang}: a successful request offers only to text photos, and a later failure restores Send a Text`, async ({ page }) => {
    await page.route('**/api.web3forms.com/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }));
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await fillRequest(page);
    await page.click('#contactForm button[type="submit"]');
    await expect(page.locator('#modalMessage')).toBeVisible();
    await expect(page.locator('#modalCallAction')).toBeHidden();
    const text = page.locator('#modalTextAction');
    await expect(text).toBeVisible();
    await expect(text).toHaveText(photosLabel);
    await expect(text).toHaveAttribute('href', `${PHONE_SMS}?&body=${encodeURIComponent(photoText)}`);
    expect((await text.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const close = page.locator('#customModal button');
    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(text).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    await close.click();

    await page.route('**/api.web3forms.com/**', (route) => route.abort('internetdisconnected'));
    await fillRequest(page);
    await page.click('#contactForm button[type="submit"]');
    await expect(page.locator('#modalCallAction')).toBeVisible();
    await expect(text).toHaveText(textLabel);
  });
}

test('the storm request failure offers a text as well as the call', async ({ page }) => {
  await page.route('**/api.web3forms.com/**', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }));
  for (const path of ['/emergency-tree-removal/', '/es/emergency-tree-removal/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.fill('#emergencyName', 'Prueba Local');
    await page.fill('#emergencyPhone', '815-555-0100');
    await page.fill('#emergencyLocation', '60115');
    await page.selectOption('#emergencyType', 'fallen-tree');
    await page.click('#emergencyDispatchForm button[type="submit"]');
    const status = page.locator('[data-dispatch-status]');
    await expect(status.locator(`a[href="${PHONE_TEL}"]`)).toHaveText('(815) 501-1478');
    await expect(status.locator(`a[href="${PHONE_SMS}"]`)).toBeVisible();
  }
});

test('every tel: and sms: link is (815) 501-1478 and any number it shows matches', async ({ page }) => {
  for (const path of ['/', '/es/', '/lawn-care/', '/es/lawn-care/', '/service-areas/sycamore-il/', '/es/service-areas/sycamore-il/', '/gallery/', '/videos/', '/emergency-tree-removal/', '/es/emergency-tree-removal/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const bad = await page.locator('a[href^="tel:"], a[href^="sms:"]').evaluateAll((links) =>
      links
        .map((a) => {
          const href = a.getAttribute('href') || '';
          const shown = `${a.textContent} ${a.getAttribute('aria-label') || ''}`.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g) || [];
          const ok = href.replace(/\D/g, '') === '18155011478' && shown.every((s) => `1${s.replace(/\D/g, '')}` === '18155011478');
          return ok ? '' : `${href} "${(a.textContent || '').trim()}"`;
        })
        .filter(Boolean),
    );
    expect(bad, path).toEqual([]);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test('every page has a call on the first screen and no control that needs JavaScript', async ({ page }) => {
    for (const path of ['/', '/es/', '/lawn-care/', '/es/lawn-care/', '/gallery/', '/videos/', '/service-areas/sycamore-il/', '/emergency-tree-removal/', '/es/emergency-tree-removal/']) {
      await page.goto(path, { waitUntil: 'load' });
      const call = page.locator('#header .nojs-call');
      await expect(call, path).toBeVisible();
      await expect(call).toHaveAttribute('href', PHONE_TEL);
      expect((await call.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(page.locator('#mobileMenuButton'), path).toBeHidden();
      await expect(page.locator('[data-geo-request]')).toHaveCount(await page.locator('[data-geo-request]:not(:visible)').count());
    }
  });

  test('the price check points to call, text and the request form instead of a dead button', async ({ page }) => {
    for (const path of ['/', '/es/']) {
      await page.goto(path, { waitUntil: 'load' });
      await expect(page.locator('#quoteForm'), path).toBeHidden();
      const note = page.locator('.price-check-nojs');
      await expect(note, path).toBeVisible();
      await expect(note.locator(`a[href="${PHONE_TEL}"]`)).toBeVisible();
      await expect(note.locator(`a[href="${PHONE_SMS}"]`)).toBeVisible();
      await expect(note.locator('a[href="#quoteFormCard"]')).toBeVisible();
      await expect(page.locator('#contactForm')).toHaveAttribute('action', 'https://api.web3forms.com/submit');
    }
  });
});

// contact-journey-audit · WCAG 2.5.3 Label in Name: a control's accessible name
// contains the words it shows (voice-control users say what they see). Same rule
// as the audit: letters and digits only, case- and accent-insensitive.
const labelMismatches = (page: Page) =>
  page.evaluate(() => {
    const norm = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const vis = (el: Element) => {
      const cs = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0' && b.width > 0 && b.height > 0;
    };
    const shown = (el: Element) => {
      let s = '';
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const p = n.parentElement;
        if (p && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(p.tagName) && vis(p)) s += `${n.textContent} `;
      }
      return s.replace(/\s+/g, ' ').trim();
    };
    const out: string[] = [];
    for (const el of document.querySelectorAll('a[href], button, [role="button"], [role="link"], input[type="submit"], input[type="button"]')) {
      const name = el.getAttribute('aria-label');
      if (!name || !vis(el)) continue;
      const text = shown(el);
      if (norm(text).length < 2 || text.length > 60) continue;
      if (!norm(name).includes(norm(text))) out.push(`"${name}" vs "${text}"`);
    }
    return out;
  });

for (const javaScriptEnabled of [true, false]) {
  test.describe(`label in name, JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ javaScriptEnabled });
    test('every visible link and button is named by the words it shows', async ({ page }) => {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        for (const path of ['/', '/es/', '/lawn-care/', '/es/lawn-care/', '/emergency-tree-removal/', '/es/emergency-tree-removal/', '/gallery/', '/card.html']) {
          await page.goto(path, { waitUntil: 'load' });
          if (javaScriptEnabled) {
            await page.evaluate(() => window.scrollTo(0, 1600));
            await page.waitForTimeout(250);
          }
          expect(await labelMismatches(page), `${path} @${width}`).toEqual([]);
        }
      }
    });
  });
}

test('text taps and review taps are counted once each', async ({ page }) => {
  type Entry = { event?: string; link_url?: string };
  const events = () => page.evaluate(() => ((window as unknown as { dataLayer?: Entry[] }).dataLayer ?? [])
    .filter((entry) => entry.event === 'sms_click' || entry.event === 'review_click')
    .map((entry) => `${entry.event} ${entry.link_url}`));
  // Unsent events normally carry over to the next page; start each page clean.
  await page.addInitScript(() => sessionStorage.clear());
  for (const path of ['/', '/es/', '/card.html']) {
    await page.goto(path, { waitUntil: 'load' });
    await page.evaluate(() => {
      document.addEventListener('click', (event) => event.preventDefault());
      document.querySelector<HTMLAnchorElement>('main a[href^="sms:"]')!.click();
      document.querySelector<HTMLAnchorElement>('a[href^="https://g.page/r/"]')!.click();
    });
    const counted = await events();
    expect(counted.filter((entry) => entry.startsWith('sms_click sms:')), path).toHaveLength(1);
    expect(counted.filter((entry) => entry.startsWith('review_click https://g.page/r/')), path).toHaveLength(1);
  }
});

for (const [path, lead, label] of [
  ['/', 'Have we worked at your property?', 'Write a Google review'],
  ['/es/', '¿Ya trabajamos en su propiedad?', 'Escriba una reseña en Google'],
] as const) {
  test(`${path} invites every past customer to review, with no reward or rating question`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const link = page.locator('#testimonials a[href="https://g.page/r/CZSpFG59UF5nEAE/review"]');
    await expect(link).toHaveCount(1);
    await expect(link).toHaveText(label);
    await expect(page.locator('[data-i18n-key="testimonials.googleWriteLead"]')).toHaveText(lead);
  });
}
