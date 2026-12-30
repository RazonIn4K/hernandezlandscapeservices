import { test, expect } from '@playwright/test';

for (const home of ['/', '/es/']) {
  test(`${home} a slow failed quote never lets the fixed contact bar cover the result or clip its actions`, async ({ page, browserName }) => {
    // Safari on a Mac reaches links with Option+Tab unless the visitor changes a setting.
    const nextControl = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    await page.setViewportSize({ width: 320, height: 320 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // Everything but the local static pages is blocked; the provider is mocked.
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
      ? route.continue() : route.abort());
    let count = 0;
    let release: (() => void) | undefined;
    await page.route('**/api.web3forms.com/**', async route => {
      const first = ++count === 1;
      if (first) await new Promise<void>(resolve => { release = resolve; });
      await route.fulfill({ status: first ? 500 : 200, contentType: 'application/json',
        body: JSON.stringify({ success: !first }) });
    });
    await page.goto(home);
    // Visit the hero call section before moving to the service cards, matching
    // ordinary scroll navigation and the fixed contact bar's intersection observer.
    await page.locator('[data-hero-call]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-hero-call]')).toBeInViewport();
    const cta = page.locator('#services .service-card [data-prefill-service]').first();
    await cta.press('Enter');
    await expect(page.locator('#contactService')).toHaveValue('lawn-care');
    await page.fill('#contactName', 'Local Test');
    await page.fill('#contactPhone', '815-555-0100');
    await page.fill('#contactAddress', '123 Example Street, DeKalb');
    await page.check('#ownerVerify');
    await page.selectOption('#bestTime', 'afternoon');
    await page.fill('#projectDetails', 'Fictional test request; do not send.');
    await page.locator('#formLoadedAt').evaluate(el => { (el as HTMLInputElement).value = String(Date.now() - 60000); });
    const submit = page.locator('#contactForm button[type="submit"]');
    await submit.press('Enter');
    await expect.poll(() => count).toBe(1);
    const bar = page.locator('[data-mobile-call-cta]');
    // Visitors may keep browsing while a slow request is pending. This also
    // reproduces the previously painted-over Close button on short screens.
    await page.locator('#services h2').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(bar).toBeVisible();
    release!();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused();
    await expect(bar).toBeHidden();
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(320);
    // At an even shorter effective viewport the content scrolls internally;
    // each action must still be reachable in ordinary keyboard order.
    await page.setViewportSize({ width: 320, height: 240 });
    await expect.poll(() => dialog.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    const smaller = (await dialog.boundingBox())!;
    expect(smaller.y).toBeGreaterThanOrEqual(0);
    expect(smaller.y + smaller.height).toBeLessThanOrEqual(240);
    const actions = [page.locator('#modalCallAction'), page.locator('#modalTextAction'), dialog.getByRole('button')];
    for (const action of actions) {
      await page.keyboard.press(nextControl);
      await expect(action).toBeFocused();
      const hit = await action.evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.height >= 44 && box.y >= 0 && box.bottom <= innerHeight &&
          el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      });
      expect(hit).toBe(true);
    }
    // Use keyboard to close, rather than contacting a real phone or SMS target.
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(submit).toBeFocused();
    await expect(page.locator('#contactName')).toHaveValue('Local Test');
    await expect(page.locator('#projectDetails')).toHaveValue('Fictional test request; do not send.');
    await submit.press('Enter');
    await expect(dialog).toBeVisible();
    await expect.poll(() => count).toBe(2);
    await expect(page.locator('#modalCallAction')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('#contactName')).toHaveValue('');
    await expect(submit).toBeFocused();
  });

  test(`${home} a delayed quote waits for the native crew dialog and keeps the result accessible`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
      ? route.continue() : route.abort());
    // Do not play or fetch video bytes in this behavioral regression.
    await page.route('**/*.mp4*', route => route.abort());
    let release: (() => void) | undefined;
    let count = 0;
    await page.route('**/api.web3forms.com/**', async route => {
      ++count;
      await new Promise<void>(resolve => { release = resolve; });
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
    });
    await page.goto(home);
    const cta = page.locator('#services .service-card [data-prefill-service]').first();
    await cta.press('Enter');
    await expect(page.locator('#contactService')).toHaveValue('lawn-care');
    await page.fill('#contactName', 'Local Test');
    await page.fill('#contactPhone', '815-555-0100');
    await page.fill('#contactAddress', '123 Example Street, DeKalb');
    await page.check('#ownerVerify');
    await page.selectOption('#bestTime', 'afternoon');
    await page.fill('#projectDetails', 'Fictional test request; do not send.');
    await page.locator('#formLoadedAt').evaluate(el => { (el as HTMLInputElement).value = String(Date.now() - 60000); });
    const submit = page.locator('#contactForm button[type="submit"]');
    await submit.press('Enter');
    await expect.poll(() => count).toBe(1);
    const film = page.locator('#crew-film');
    const trigger = page.locator('.crew-watch');
    await trigger.press('Enter');
    await expect(film).toHaveAttribute('open', '');
    await expect(film.locator('.crew-close')).toBeFocused();
    release!();
    await expect(submit).toBeEnabled();
    // The native top layer must stay usable; the quote result appears after it closes.
    await expect(page.locator('#customModal')).toBeHidden();
    await expect(film).not.toHaveAttribute('inert', '');
    await expect(film.locator('.crew-close')).toBeFocused();
    if (home === '/es/') await film.locator('.crew-close').click();
    else await page.keyboard.press('Escape');
    await expect(film).toBeHidden();
    const result = page.getByRole('alertdialog');
    await expect(result).toBeVisible();
    await expect(result).toBeFocused();
    await expect(result.locator('#modalCallAction')).toBeVisible();
    await result.getByRole('button').click();
    await expect(result).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('#projectDetails')).toHaveValue('Fictional test request; do not send.');
    await trigger.click();
    await expect(film).toBeVisible();
    await film.locator('.crew-close').click();
    await expect(film).toBeHidden();
    expect(count).toBe(1);
  });

  test(`${home} two completed requests are presented in order rather than replacing a result`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
      ? route.continue() : route.abort());
    const releases: (() => void)[] = [];
    let count = 0;
    await page.route('**/api.web3forms.com/**', async route => {
      const request = ++count;
      await new Promise<void>(resolve => { releases.push(resolve); });
      await route.fulfill({ status: request === 1 ? 500 : 200, contentType: 'application/json',
        body: JSON.stringify({ success: request !== 1 }) });
    });
    await page.goto(home + '#quote');
    await page.fill('#contactName', 'Local Test');
    await page.fill('#contactPhone', '815-555-0100');
    await page.fill('#contactAddress', '123 Example Street, DeKalb');
    await page.check('#ownerVerify');
    await page.selectOption('#bestTime', 'afternoon');
    await page.selectOption('#contactService', 'lawn-care');
    await page.fill('#projectDetails', 'First fictional request.');
    await page.locator('#formLoadedAt').evaluate(el => { (el as HTMLInputElement).value = String(Date.now() - 60000); });
    const submit = page.locator('#contactForm button[type="submit"]');
    await submit.press('Enter');
    await expect.poll(() => count).toBe(1);
    await page.locator('#instant-quote .price-check-fold').evaluate(el => { (el as HTMLDetailsElement).open = true; });
    await page.selectOption('#serviceType', 'tree-service');
    await page.selectOption('#propertySize', 'medium');
    await page.fill('#zipCode', '60115');
    await page.fill('#instantName', 'Other Local Test');
    await page.fill('#instantPhone', '815-555-0100');
    await page.fill('#propertyAddress', '123 Example Street, DeKalb');
    await page.check('#isOwner');
    const instant = page.locator('#sendInstantRequestBtn');
    await instant.press('Enter');
    await expect.poll(() => count).toBe(2);
    releases[0]();
    const result = page.getByRole('alertdialog');
    await expect(result).toBeVisible();
    await expect(result.locator('#modalCallAction')).toBeVisible();
    const firstMessage = await result.locator('#modalMessage').innerText();
    releases[1]();
    await expect(instant).toBeEnabled();
    await expect(result.locator('#modalMessage')).toHaveText(firstMessage);
    await result.getByRole('button').click();
    await expect(result).toBeVisible();
    await expect(result.locator('#modalCallAction')).toBeHidden();
    await expect(result.locator('#modalMessage')).not.toHaveText(firstMessage);
    await expect(result).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(result).toBeHidden();
    expect(count).toBe(2);
    await expect(page.locator('#projectDetails')).toHaveValue(/^First fictional request\./);
  });
}
