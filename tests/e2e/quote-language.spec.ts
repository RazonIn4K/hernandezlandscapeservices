import { expect, test } from './fixtures';

for (const [home, other] of [['/', '/es/'], ['/es/', '/']]) {
  test(`${home} a combined request keeps the earlier service in the other language`, async ({ page }) => {
    await page.goto(home);
    const service = page.locator('#contactService');
    const link = page.locator('#header .lang-link:visible').first();
    await service.selectOption('tree-service');
    await page.locator('#yard-lawn').check();
    await page.locator('[data-yard-cta]').click();
    await expect(service).toHaveValue('multiple-services');
    await link.click();
    const expected = other === '/' ? 'Services: Tree Service · Yard areas: The lawn' :
      'Servicios: Servicio de árboles · Áreas del jardín: El césped';
    await expect(service).toHaveValue('multiple-services');
    await expect(page.locator('#yardAreasField')).toHaveValue(expected);
    const request = await page.locator('#contactForm').evaluate((form: HTMLFormElement) =>
      new FormData(form).get('yard_areas'));
    expect(request).toBe(expected);
    await link.click();
    await expect(page).toHaveURL(home + '?service=tree-service&yard=lawn-care#quoteFormCard');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    await page.locator('[data-yard-clear]').click();
    await expect(page.locator('#yardSelectionNotice')).toBeHidden();
    await expect(service).toHaveValue('tree-service');
    await expect(link).toHaveAttribute('href', other + '?service=tree-service#quoteFormCard');
  });

  test(`${home} scrolling into the form or browsing another section preserves public choices only`, async ({ page }) => {
    await page.goto(home + '?source=private');
    const link = page.locator('#header .lang-link:visible').first();
    await page.locator('#contactService').selectOption('snow-removal');
    await page.locator('[data-town="Genoa"]').click();
    await page.locator('#projectDetails').fill('Personal instructions');
    await page.locator('#contactAddress').fill('123 Main St, Genoa, IL');
    await expect(link).toHaveAttribute('href', other + '?service=snow-removal&town=genoa#quote');
    await page.evaluate(() => { location.hash = 'services'; });
    await expect(link).toHaveAttribute('href', other + '?service=snow-removal&town=genoa#quote');
    await link.click();
    await expect(page.locator('#contactService')).toHaveValue('snow-removal');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    await expect(page.locator('#contactAddress')).toHaveValue(', Genoa, IL');
    await expect(page.locator('#projectDetails')).toHaveValue('');
  });
}

test('manual service changes survive language switches and clearing the yard', async ({ page }) => {
  await page.goto('/');
  await page.locator('#yard-lawn').check();
  await page.locator('[data-yard-cta]').click();
  await page.locator('#contactService').selectOption('landscaping');
  await page.locator('#header .lang-link:visible').first().click();
  await expect(page.locator('#contactService')).toHaveValue('landscaping');
  await expect(page.locator('#yardAreasField')).toHaveValue('Áreas del jardín: El césped');
  await page.locator('[data-yard-clear]').click();
  await expect(page.locator('#contactService')).toHaveValue('landscaping');
  await expect(page.locator('#header .lang-link:visible').first()).toHaveAttribute('href', '/?service=landscaping#quoteFormCard');
});
