import { test, expect } from '@playwright/test';

for (const home of ['/', '/es/']) {
  test(`${home} queued outcomes reopen at the beginning of the result`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
      ? route.continue() : route.abort());
    const releases: (() => void)[] = [];
    let count = 0;
    await page.route('**/api.web3forms.com/**', async route => {
      const request = ++count;
      await new Promise<void>(resolve => { releases.push(resolve); });
      await route.fulfill({ status: 500, contentType: 'application/json',
        body: JSON.stringify({ success: false }) });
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
    await page.setViewportSize({ width: 320, height: 240 });
    await expect.poll(() => result.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await result.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect.poll(() => result.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await result.getByRole('button').click();
    await expect(result).toBeVisible();
    await expect(result.locator('#modalCallAction')).toBeVisible();
    await expect.poll(() => result.evaluate(el => el.scrollTop)).toBe(0);
    await expect(result).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(result).toBeHidden();
    expect(count).toBe(2);
    await expect(page.locator('#projectDetails')).toHaveValue(/^First fictional request\./);
  });
}
