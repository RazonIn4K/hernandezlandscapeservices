import { expect, test } from './fixtures';

// Round 6 (SEO, 07-serp §4; 06 C12/C13): every English service and area page has a
// Spanish twin: lang="es", Spanish title, self-canonical, reciprocal hreflang with
// x-default -> English, linked both ways, and listed in the sitemap.

const SITE = 'https://hernandezlandscapeservices.com';
const TWINS = [
  ['/snow-removal/', '/es/snow-removal/', 'Remoción de nieve en DeKalb, IL | Hernandez'],
  ['/gutter-cleaning/', '/es/gutter-cleaning/', 'Limpieza de canaletas en DeKalb, IL | Hernandez'],
  ['/pressure-washing/', '/es/pressure-washing/', 'Lavado a presión en DeKalb, IL | Hernandez'],
  ['/leaf-removal/', '/es/leaf-removal/', 'Recolección de hojas en DeKalb, IL | Hernandez'],
  ['/service-areas/', '/es/service-areas/', 'Áreas de servicio en el Condado de DeKalb | Hernandez'],
  ['/service-areas/dekalb-il/', '/es/service-areas/dekalb-il/', 'Jardinería y árboles en DeKalb, IL | Hernandez Landscape'],
] as const;

test('each Spanish twin is a proper pair of its English page', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [en, es, title] of TWINS) {
    for (const [path, lang] of [[en, 'en'], [es, 'es']] as const) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html'), path).toHaveAttribute('lang', lang);
      await expect(page.locator('link[rel="canonical"]'), path).toHaveAttribute('href', `${SITE}${path}`);
      const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
        Object.fromEntries(links.map((l) => [l.getAttribute('hreflang'), l.getAttribute('href')])));
      expect(alternates, path).toEqual({ en: `${SITE}${en}`, es: `${SITE}${es}`, 'x-default': `${SITE}${en}` });
      const other = lang === 'en' ? es : en;
      await expect(page.locator('#header .lang-link').first(), path).toHaveAttribute('href', other);
      expect(sitemap, path).toContain(`<loc>${SITE}${path}</loc>`);
    }
    await page.goto(es, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(title);
    expect(title.length).toBeLessThanOrEqual(60);
    const h1 = (await page.locator('h1').textContent())!.trim();
    await page.goto(en, { waitUntil: 'domcontentloaded' });
    expect(h1, es).not.toBe((await page.locator('h1').textContent())!.trim());
  }
});

// 07-serp §4: retitled service pages carry the place name. The Spanish H1s stay as
// they were; the leaf page's H1 matches its new title.
test('retitled service pages name DeKalb', async ({ page }) => {
  for (const [path, title, h1] of [
    ['/es/lawn-care/', 'Cuidado del césped y corte de pasto en DeKalb | Hernandez', 'Cuidado del césped en DeKalb, IL'],
    ['/es/tree-trimming-stump-grinding/', 'Poda de árboles y remoción de tocones en DeKalb | Hernandez', 'Poda de árboles y trituración de tocones en DeKalb'],
    ['/leaf-removal/', 'Leaf Removal & Fall Cleanup in DeKalb, IL | Hernandez', 'Leaf Removal & Fall Cleanup in DeKalb, IL'],
  ] as const) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page, path).toHaveTitle(title);
    expect(title.length).toBeLessThanOrEqual(60);
    await expect(page.locator('meta[property="og:title"]'), path).toHaveAttribute('content', title);
    await expect(page.locator('meta[name="twitter:title"]'), path).toHaveAttribute('content', title);
    await expect(page.locator('h1'), path).toHaveText(h1);
  }
});

test('the Spanish nav and hub reach every Spanish area and service page', async ({ page }) => {
  await page.goto('/es/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#header .desktop-nav a', { hasText: 'Zonas de servicio' })).toHaveAttribute('href', '/es/service-areas/');
  await page.goto('/es/service-areas/', { waitUntil: 'domcontentloaded' });
  const links = await page.locator('main a[href]').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  for (const href of ['/es/service-areas/dekalb-il/', '/es/service-areas/sycamore-il/', '/es/service-areas/cortland-il/', '/es/service-areas/malta-il/', '/es/service-areas/genoa-il/', '/es/service-areas/kingston-il/',
    '/es/lawn-care/', '/es/tree-removal/', '/es/landscaping-design/', '/es/snow-removal/', '/es/leaf-removal/', '/es/gutter-cleaning/', '/es/pressure-washing/']) {
    expect(links, href).toContain(href);
  }
  // Six confirmed towns only.
  const towns = await page.locator('main a[href^="/es/service-areas/"][href$="-il/"] h3').allTextContents();
  expect(towns.map((t) => t.trim())).toEqual(['DeKalb, IL', 'Sycamore, IL', 'Cortland, IL', 'Malta, IL', 'Genoa, IL', 'Kingston, IL']);
});

// 08-crawl (b): every Spanish page links the English home (the Spanish home through
// its language link, the others through the footer), and Spanish quote and service
// links stay on Spanish URLs instead of opening the English home.
const ES_PAGES = ['/es/', '/es/tree-removal/', '/es/emergency-tree-removal/', '/es/tree-trimming-stump-grinding/', '/es/lawn-care/',
  '/es/landscaping-design/', '/es/snow-removal/', '/es/gutter-cleaning/', '/es/pressure-washing/', '/es/leaf-removal/', '/es/service-areas/',
  '/es/service-areas/dekalb-il/', '/es/service-areas/sycamore-il/', '/es/service-areas/cortland-il/', '/es/service-areas/malta-il/',
  '/es/service-areas/genoa-il/', '/es/service-areas/kingston-il/'];

test('every Spanish page links the English home and keeps quote links in Spanish', async ({ page }) => {
  for (const path of ES_PAGES) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const hrefs = await page.locator('a[href]').evaluateAll((a) => a.map((x) => x.getAttribute('href')!));
    expect(hrefs, path).toContain('/');
    expect(hrefs.filter((h) => /^\/[?#]/.test(h)), path).toEqual([]);
    if (path !== '/es/') {
      const home = page.locator('footer a[href="/"]');
      await expect(home, path).toHaveAttribute('hreflang', 'en');
      await expect(home, path).toHaveText('Sitio en inglés');
    }
  }
});

test('the Spanish home keeps its keyword H1', async ({ page }) => {
  await page.goto('/es/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toHaveCount(1);
  expect((await page.locator('h1').textContent())!.replace(/\s+/g, ' ').trim()).toBe('Jardinería y cuidado de árboles en DeKalb, IL');
});

// Spanish copy uses usted throughout (round 6 brief): the storm band's call
// link matches the dictionary's storm.call on every Spanish page.
test('the Spanish storm band call link uses usted', async ({ page }) => {
  for (const path of ES_PAGES) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect((await page.locator('.storm-call').first().textContent())!.trim(), path).toBe('Llame al (815) 501-1478');
  }
});

test('privacy and terms are available in Spanish and link both ways', async ({ page }) => {
  for (const [path, heading] of [['/privacy.html', 'Política de privacidad'], ['/terms.html', 'Términos de servicio']] as const) {
    await page.goto('/es/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator(`footer a[href="/es${path}"]`)).toHaveText(heading);
    await page.goto(`/es${path}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('h1')).toHaveText(heading);
    await expect(page.locator('.support-return')).toHaveAttribute('href', '/es/');
    await page.locator('.support-footer a[lang="en"]').click();
    // The local test server drops ".html" from the address; GitHub Pages keeps it.
    await expect(page).toHaveURL(new RegExp(`:\\d+${path.replace('.html', '')}(?:\\.html)?$`));
    await expect(page.locator('.support-footer a[lang="es"]')).toHaveAttribute('href', `/es${path}`);
  }
});
