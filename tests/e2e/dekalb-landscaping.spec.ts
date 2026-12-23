import { expect, test } from '@playwright/test';

for (const prefix of ['', '/es']) {
  const spanish = prefix === '/es';
  const city = `${prefix}/service-areas/dekalb-il/`;
  const design = `${prefix}/landscaping-design/`;
  test(`DeKalb landscaping pathway (${spanish ? 'ES' : 'EN'})`, async ({ page }) => {
    await page.goto(city);
    if (!spanish) {
      await expect(page).toHaveTitle('Landscaping in DeKalb, IL | Hernandez Landscape');
    }
    const services = page.getByRole('link', {
      name: spanish ? /Diseño e instalación de jardines/ : /Landscape design and installation/,
    });
    await expect(services).toHaveAttribute('href', design);
    const project = page.getByRole('link', {
      name: spanish ? 'muro de contención, antes y después' : 'retaining wall before-and-after',
    });
    await project.click();
    await expect(page).toHaveURL(new RegExp(`${design}#recent-project$`));
    await expect(page.locator('#recent-project')).toBeVisible();
  });
}

test('the town map names the same primary areas as the service policy', async ({ page }) => {
  for (const path of ['/', '/es/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.field-plot a.is-primary'), path).toHaveText(['Sycamore', 'DeKalb']);
    await expect(page.locator('#service-area [data-i18n-key="serviceArea.policy1"]'), path).toContainText('DeKalb/Sycamore');
    await expect(page.locator('#fieldMapDesc'), path).toContainText(/DeKalb (?:and|y) Sycamore/);
  }
});
