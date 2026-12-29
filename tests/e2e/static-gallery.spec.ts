import { expect, test } from './fixtures';

const responsiveViewports = [
  { name: 'narrow-mobile', width: 320, height: 740 },
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 }
];

const getCardHeightSpread = async (page: import('@playwright/test').Page, selector: string) => {
  const heights = await page.$$eval(selector, (elements: Element[]) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().height))
  );

  if (!heights.length) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.max(...heights) - Math.min(...heights);
};

const parseJsonLd = async (page: import('@playwright/test').Page, url: string): Promise<Record<string, any>[]> => {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const blocks = await page.$$eval(
    'script[type="application/ld+json"]',
    (els: Element[]) => els.map((el) => JSON.parse(el.textContent || '{}'))
  );
  return blocks as Record<string, any>[];
};

const flattenGraph = (blocks: Record<string, any>[]): Record<string, any>[] => {
  const nodes: Record<string, any>[] = [];
  for (const block of blocks) {
    if (block['@graph']) {
      nodes.push(...(block['@graph'] as Record<string, any>[]));
    } else {
      nodes.push(block);
    }
  }
  return nodes;
};

test.describe('Schema JSON-LD Validation', () => {
  const servicePages = [
    { url: '/tree-removal/', label: 'tree-removal', breadcrumb: 'Tree Removal' },
    { url: '/lawn-care/', label: 'lawn-care', breadcrumb: 'Lawn Care' },
    { url: '/snow-removal/', label: 'snow-removal', breadcrumb: 'Snow Removal' },
    { url: '/landscaping-design/', label: 'landscaping-design', breadcrumb: 'Landscaping Design' },
    { url: '/leaf-removal/', label: 'leaf-removal', breadcrumb: 'Leaf Removal' },
    { url: '/gutter-cleaning/', label: 'gutter-cleaning', breadcrumb: 'Gutter Cleaning' },
    { url: '/pressure-washing/', label: 'pressure-washing', breadcrumb: 'Pressure Washing' },
  ];

  const serviceAreaPages = [
    { url: '/service-areas/dekalb-il/', label: 'service-area-dekalb', breadcrumb: 'DeKalb, IL' },
    { url: '/service-areas/sycamore-il/', label: 'service-area-sycamore', breadcrumb: 'Sycamore, IL' },
    { url: '/service-areas/cortland-il/', label: 'service-area-cortland', breadcrumb: 'Cortland, IL' },
    { url: '/service-areas/malta-il/', label: 'service-area-malta', breadcrumb: 'Malta, IL' },
    { url: '/service-areas/genoa-il/', label: 'service-area-genoa', breadcrumb: 'Genoa, IL' },
    { url: '/service-areas/kingston-il/', label: 'service-area-kingston', breadcrumb: 'Kingston, IL' },
  ];

  for (const sp of servicePages) {
    test(`${sp.label}: JSON-LD parses without error`, async ({ page }) => {
      const blocks = await parseJsonLd(page, sp.url);
      expect(blocks.length).toBeGreaterThan(0);
    });

    test(`${sp.label}: has Service schema`, async ({ page }) => {
      const blocks = await parseJsonLd(page, sp.url);
      const nodes = flattenGraph(blocks);
      const service = nodes.find((n) => n['@type'] === 'Service');
      expect(service).toBeDefined();
      // provider is either inlined (legacy service pages) or an @id reference
      // that must resolve to the org node embedded in the same page's graph.
      const provider = service?.['provider'];
      const providerNode = provider?.['@type']
        ? provider
        : nodes.find((n) => n['@id'] === provider?.['@id']);
      expect(providerNode?.['@type']).toBe('HomeAndConstructionBusiness');
      const areas = Array.isArray(service?.['areaServed']) ? service?.['areaServed'] : [service?.['areaServed']];
      expect(areas.map((area) => area?.['name'])).toEqual(
        expect.arrayContaining(['DeKalb', 'Sycamore', 'Cortland', 'Malta', 'Genoa', 'Kingston'])
      );
    });

    test(`${sp.label}: links to priority service area pages`, async ({ page }) => {
      await page.goto(sp.url, { waitUntil: 'domcontentloaded' });

      for (const areaSlug of ['dekalb-il', 'sycamore-il', 'cortland-il']) {
        await expect(page.locator(`a[href="../service-areas/${areaSlug}/"]`)).toHaveCount(1);
      }
    });

    test(`${sp.label}: has BreadcrumbList with correct path`, async ({ page }) => {
      const blocks = await parseJsonLd(page, sp.url);
      const nodes = flattenGraph(blocks);
      const crumb = nodes.find((n) => n['@type'] === 'BreadcrumbList');
      expect(crumb).toBeDefined();
      const items = crumb?.['itemListElement'] ?? [];
      expect(items).toHaveLength(2);
      expect(items[0]['name']).toBe('Home');
      expect(items[1]['name']).toBe(sp.breadcrumb);
    });

    test(`${sp.label}: has FAQPage schema with 3 questions`, async ({ page }) => {
      const blocks = await parseJsonLd(page, sp.url);
      const nodes = flattenGraph(blocks);
      const faq = nodes.find((n) => n['@type'] === 'FAQPage');
      expect(faq).toBeDefined();
      const questions = faq?.['mainEntity'] ?? [];
      expect(questions.length).toBeGreaterThanOrEqual(3);
      for (const q of questions) {
        expect(q['@type']).toBe('Question');
        expect(q['name']).toBeTruthy();
        expect(q['acceptedAnswer']?.['text']).toBeTruthy();
      }
    });
  }

  test('homepage: JSON-LD has HomeAndConstructionBusiness and FAQPage, no single-item breadcrumb', async ({ page }) => {
    const blocks = await parseJsonLd(page, '/');
    const nodes = flattenGraph(blocks);
    expect(nodes.find((n) => n['@type'] === 'HomeAndConstructionBusiness')).toBeDefined();
    expect(nodes.find((n) => n['@type'] === 'FAQPage')).toBeDefined();
    // Removed on purpose (SEO_AUDIT_PLAN.md P2-1): a one-item breadcrumb adds no value.
    expect(nodes.find((n) => n['@type'] === 'BreadcrumbList')).toBeUndefined();
  });

  test('sitemap: includes video metadata for the videos page', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.ok()).toBeTruthy();
    const xml = await response.text();

    expect(xml).toContain('xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"');
    expect(xml).toContain('<loc>https://hernandezlandscapeservices.com/videos/</loc>');
    expect(xml).toContain('<loc>https://hernandezlandscapeservices.com/service-areas/</loc>');
    expect(xml).toContain('<loc>https://hernandezlandscapeservices.com/service-areas/dekalb-il/</loc>');
    expect(xml).toContain('<loc>https://hernandezlandscapeservices.com/service-areas/sycamore-il/</loc>');
    expect(xml).toContain('<loc>https://hernandezlandscapeservices.com/service-areas/cortland-il/</loc>');
    expect((xml.match(/<video:video>/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(xml).toContain('<video:thumbnail_loc>https://hernandezlandscapeservices.com/hernandez_images/web_IMG_0434_poster.jpg</video:thumbnail_loc>');
    expect(xml).toContain('<video:content_loc>https://hernandezlandscapeservices.com/hernandez_images/web_IMG_0434.mp4</video:content_loc>');
  });

  for (const sp of serviceAreaPages) {
    test(`${sp.label}: carries a resolvable org node, FAQPage and breadcrumb`, async ({ page }) => {
      const blocks = await parseJsonLd(page, sp.url);
      const nodes = flattenGraph(blocks);
      // Per the 2026-07-06 review round every local landing page embeds a slim
      // but resolvable org node (validators process each page in isolation);
      // the exhaustive org definition still lives on the homepage/schema.jsonld.
      const orgRef = nodes.find((n) => n['@id'] === 'https://hernandezlandscapeservices.com/#organization');
      expect(orgRef).toBeDefined();
      expect(orgRef?.['@type']).toBe('HomeAndConstructionBusiness');
      expect(orgRef?.['telephone']).toBe('+1-815-501-1478');
      expect(nodes.find((n) => n['@type'] === 'FAQPage')).toBeDefined();
      const crumb = nodes.find((n) => n['@type'] === 'BreadcrumbList');
      expect(crumb).toBeDefined();
      expect(crumb?.['itemListElement']?.at(-1)?.['name']).toBe(sp.breadcrumb);
    });
  }
});

test.describe('Static Gallery Functionality', () => {
  const testsWithCustomNavigation = new Set([
    'mobile responsiveness',
    'mobile call CTA is available across key public pages',
    'mobile call CTA localizes Spanish pages and opens the Spanish quote form',
    'mobile call CTA follows homepage language changes',
    'photo layouts remain aligned across breakpoints',
  ]);

  test.beforeEach(async ({ page }, testInfo) => {
    // Capture console logs for debugging
    page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
    page.on('pageerror', error => console.log('PAGE ERROR:', error.message));

    if (testsWithCustomNavigation.has(testInfo.title)) {
      return;
    }
    
    await page.goto('/', { waitUntil: 'commit' });
    await page.waitForSelector('body', { state: 'attached' });
  });

  test('loads homepage gallery and latest upload images', async ({ page }) => {
    // Round 3: the three static work prints open the homepage filmstrip; uploads follow them.
    await page.waitForSelector('#gallery .filmstrip-track .print--static img');
    await expect(page.locator('#gallery .filmstrip-track .print--static img')).toHaveCount(3);

    // Latest uploads are rendered dynamically by static-gallery.js
    await page.waitForSelector('#latest-uploads-track img');
    await expect(page.locator('#latest-uploads-track img')).toHaveCount(6);
  });

  test('displays latest uploads carousel', async ({ page }) => {
    // Wait for carousel to load
    await page.waitForSelector('#latest-uploads-carousel');
    
    const carousel = page.locator('#latest-uploads-carousel');
    await expect(carousel).toBeVisible();
    
    // Check carousel has images
    const carouselImages = carousel.locator('img');
    await expect(carouselImages.first()).toBeVisible();
  });

  test('defers latest upload images with stable intrinsic dimensions', async ({ page }) => {
    await page.waitForSelector('#latest-uploads-track img');

    const imageMetadata = await page.locator('#latest-uploads-track img').evaluateAll((images) =>
      images.map((image) => {
        const img = image as HTMLImageElement;
        return {
          decoding: img.decoding,
          fetchPriority: img.fetchPriority,
          height: img.height,
          loading: img.loading,
          width: img.width,
        };
      })
    );

    expect(imageMetadata).toHaveLength(6);
    for (const image of imageMetadata) {
      expect(image.loading).toBe('lazy');
      expect(image.decoding).toBe('async');
      expect(image.fetchPriority).toBe('low');
      expect(image.width).toBeGreaterThan(0);
      expect(image.height).toBeGreaterThan(0);
    }
  });

  test('gallery comparison supports keyboard controls and a main-content skip link', async ({ page }) => {
    await page.goto('/gallery/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('main#main-content')).toHaveCount(1);
    await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main-content');

    const handle = page.getByRole('slider', { name: 'Reveal the after photo' });
    await expect(handle).toHaveAttribute('aria-valuenow', '50');
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuenow', '55');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Comparison divider at 55%');
    await page.keyboard.press('End');
    await expect(handle).toHaveAttribute('aria-valuenow', '100');
    await page.keyboard.press('Home');
    await expect(handle).toHaveAttribute('aria-valuenow', '0');
  });

  test('navigation works correctly', async ({ page }) => {
    const anchorLinks = ['#services', '#testimonials', '#quote'];

    for (const link of anchorLinks) {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.click(`a[href="${link}"]`);
      await expect(page.locator(link)).toBeInViewport();
    }

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const serviceAreaHubLink = page.locator('a[href="/service-areas/"]').filter({ hasText: /Service Area/i }).first();
    await expect(serviceAreaHubLink).toBeVisible();
    await serviceAreaHubLink.click();
    await expect(page).toHaveURL(/\/service-areas\/$/);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.click('a[href="/gallery/"]');
    await expect(page).toHaveURL(/\/gallery\/$/);
    await expect(page.locator('body')).toContainText(/Recent Projects|Project Video Tours|Gallery/i);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.click('a[href="/videos/"]');
    await expect(page).toHaveURL(/\/videos\/$/);
    await expect(page.locator('body')).toContainText(/Project Video Tours|Videos/i);
  });

  test('pricing section displays correctly', async ({ page }) => {
    await page.goto('/#pricing', { waitUntil: 'domcontentloaded' });

    const pricingSection = page.locator('section#pricing');
    await expect(pricingSection).toBeVisible();

    const heading = pricingSection.locator('h2');
    await expect(heading).toHaveText('Custom Landscaping Pricing');

    const ctaButton = pricingSection.locator('a[href="#quote"]');
    await expect(ctaButton).toBeVisible();
    await expect(ctaButton).toHaveText(/Request a Personalized Quote/i);

    await expect(pricingSection).not.toContainText('Website Care Plans');
  });

  test('contact form is accessible', async ({ page }) => {
    await page.goto('/#quote', { waitUntil: 'domcontentloaded' });
    
    // Check form fields exist
    await expect(page.locator('#contactName')).toBeVisible();
    await expect(page.locator('#contactPhone')).toBeVisible();
    await expect(page.locator('#contactEmail')).toBeVisible();
    await expect(page.locator('#projectDetails')).toBeVisible();
    await expect(page.locator('#contactService')).toBeVisible();
    
    // Check submit button
    const submitButton = page.locator('#contactForm button[type="submit"]');
    await expect(submitButton).toBeVisible();
    await expect(submitButton).toHaveText(/Send Quote Request/);
  });

  test('also available chips prefill the quote form', async ({ page }) => {
    await page.goto('/#services', { waitUntil: 'domcontentloaded' });

    const leafChip = page.locator('#services [data-prefill-service="leaf-removal"]');
    await leafChip.scrollIntoViewIfNeeded();
    await expect(leafChip).toBeVisible();
    await leafChip.click();

    await expect(page).toHaveURL(/service=leaf-removal/);
    await expect(page.locator('#quotePrefillNotice')).toBeVisible();
    await expect(page.locator('#contactService')).toHaveValue('leaf-removal');
    await expect(page.locator('#quotePrefillText')).toContainText('Leaf Removal');
  });

  test('service page CTAs prefill the quote form', async ({ page }) => {
    const services = [
      {
        path: '/tree-removal/',
        href: '../?service=tree-service#quote',
        value: 'tree-service',
        label: 'Tree Service',
      },
      {
        path: '/lawn-care/',
        href: '../?service=lawn-care#quote',
        value: 'lawn-care',
        label: 'Lawn Care',
      },
      {
        path: '/snow-removal/',
        href: '../?service=snow-removal#quote',
        value: 'snow-removal',
        label: 'Snow Removal',
      },
    ];

    for (const service of services) {
      await page.goto(service.path, { waitUntil: 'domcontentloaded' });
      await page.click(`a[href="${service.href}"]`);

      await expect(page.locator('#quoteFormCard')).toBeInViewport();
      await expect(page.locator('#quotePrefillNotice')).toBeVisible();
      await expect(page.locator('#contactService')).toHaveValue(service.value);
      await expect(page.locator('#quotePrefillText')).toContainText(service.label);
      await page.waitForFunction(() => {
        const header = document.querySelector('#header');
        const quoteHeading = document.querySelector('#quoteFormCard h3');
        const headerBottom = Math.round(header?.getBoundingClientRect().bottom ?? 0);
        const quoteHeadingTop = Math.round(quoteHeading?.getBoundingClientRect().top ?? 0);

        return quoteHeadingTop >= headerBottom && quoteHeadingTop <= window.innerHeight;
      });

      const positions = await page.evaluate(() => {
        const header = document.querySelector('#header');
        const quoteHeading = document.querySelector('#quoteFormCard h3');

        return {
          headerBottom: Math.round(header?.getBoundingClientRect().bottom ?? 0),
          quoteHeadingTop: Math.round(quoteHeading?.getBoundingClientRect().top ?? 0),
          viewportHeight: window.innerHeight,
        };
      });

      expect(positions.quoteHeadingTop).toBeGreaterThanOrEqual(positions.headerBottom);
      expect(positions.quoteHeadingTop).toBeLessThanOrEqual(positions.viewportHeight);
    }
  });

  test('quote anchors land below the fixed header', async ({ page }) => {
    await page.goto('/?service=tree-service#quote', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#quotePrefillNotice:not(.hidden)');
    await page.waitForFunction(() => {
      const header = document.querySelector('#header');
      const quoteHeading = document.querySelector('#quoteFormCard h3');
      const headerBottom = Math.round(header?.getBoundingClientRect().bottom ?? 0);
      const quoteHeadingTop = Math.round(quoteHeading?.getBoundingClientRect().top ?? 0);

      return quoteHeadingTop >= headerBottom && quoteHeadingTop <= window.innerHeight;
    });

    const positions = await page.evaluate(() => {
      const header = document.querySelector('#header');
      const quoteHeading = document.querySelector('#quoteFormCard h3');

      return {
        headerBottom: Math.round(header?.getBoundingClientRect().bottom ?? 0),
        quoteHeadingTop: Math.round(quoteHeading?.getBoundingClientRect().top ?? 0),
        viewportHeight: window.innerHeight,
      };
    });

    expect(positions.quoteHeadingTop).toBeGreaterThanOrEqual(positions.headerBottom);
    expect(positions.quoteHeadingTop).toBeLessThanOrEqual(positions.viewportHeight);
  });

  test('mobile service links show the quote form promptly in both languages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    for (const path of ['/?service=tree-service#quote', '/es/?service=snow-removal#quote']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect.poll(async () => page.evaluate(() => {
        const card = document.getElementById('quoteFormCard');
        const header = document.getElementById('header');
        const top = card?.getBoundingClientRect().top ?? Infinity;
        const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
        return top >= headerBottom && top < 240;
      }), { timeout: 1000 }).toBe(true);
    }
  });

  test('tree service page quote links preserve the service when opened', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    for (const path of ['/emergency-tree-removal/', '/tree-trimming-stump-grinding/']) {
      await page.goto(path);
      await page.locator('.service-cta a[href="/?service=tree-service#quote"]').click();
      await expect(page).toHaveURL(/\/\?service=tree-service#quote$/);
      await expect(page.locator('#contactService')).toHaveValue('tree-service');
      await expect.poll(() => page.locator('#quoteFormCard').evaluate(
        (card) => card.getBoundingClientRect().top,
      )).toBeLessThan(240);
    }
  });

  // The directory page lists other landscapers, so its name stays and the link does not.
  test('the public review names its source without sending visitors to the directory', async ({ page }) => {
    for (const path of ['/', '/es/', '/card.html']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toContainText('Robert Tolito');
      await expect(page.locator('body')).toContainText('Beautiful Landscapes');
      await expect(page.locator('a[href*="beautifullandscapes.net"]')).toHaveCount(0);
    }
  });

  test('mobile call CTA is available across key public pages', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const homeCallCta = page.locator('[data-mobile-call-cta]');
    await expect(homeCallCta).toBeAttached();
    await expect(homeCallCta).not.toBeVisible();
    await page.locator('#why-choose-us').scrollIntoViewIfNeeded();
    await expect(homeCallCta).toBeVisible();
    await expect(homeCallCta.locator('[data-mobile-call-cta-call]')).toContainText('Call Now');
    await expect(homeCallCta.locator('[data-mobile-call-cta-text]')).toContainText('Text');
    await expect(homeCallCta.locator('[data-mobile-call-cta-estimate]')).toContainText('Free Estimate');
    await page.locator('#quote').scrollIntoViewIfNeeded();
    await expect(homeCallCta).not.toBeVisible();

    for (const path of ['/tree-removal/', '/service-areas/']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });

      const callCta = page.locator('[data-mobile-call-cta]');
      await expect(callCta).toBeVisible();
      await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveAttribute(
        'href',
        'tel:18155011478',
      );
      if (path === '/tree-removal/') {
        await expect(callCta.locator('[data-mobile-call-cta-call]')).toContainText(
          'Emergency Call',
        );
      } else {
        await expect(callCta.locator('[data-mobile-call-cta-call]')).toContainText('Call Now');
      }
    }
  });

  test('mobile call CTA localizes Spanish pages and opens the Spanish quote form', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });

    for (const path of ['/es/', '/es/lawn-care/', '/es/tree-removal/']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const callCta = page.locator('[data-mobile-call-cta]');
      const emergency = path === '/es/tree-removal/';
      await expect(callCta).toHaveAttribute('aria-label', emergency
        ? 'Opciones de contacto de emergencia'
        : 'Opciones de contacto rápido');
      await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveText(emergency ? 'Emergencia' : 'Llamar ahora');
      await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveAttribute('aria-label', emergency
        ? 'Emergencia: llamar a Hernandez Landscape al (815) 501-1478'
        : 'Llamar ahora a Hernandez Landscape al (815) 501-1478');
      await expect(callCta.locator('[data-mobile-call-cta-text]')).toHaveText('Mensaje');
      await expect(callCta.locator('[data-mobile-call-cta-text]')).toHaveAttribute('aria-label', 'Mensaje a Hernandez Landscape al (815) 501-1478');
      await expect(callCta.locator('[data-mobile-call-cta-estimate]')).toHaveText('Cotización gratis');
      await expect(callCta.locator('[data-mobile-call-cta-estimate]')).not.toHaveAttribute('aria-label', /.*/);
      // Round 4: /es/ has the request form itself; other Spanish pages link to it.
      await expect(callCta.locator('[data-mobile-call-cta-estimate]')).toHaveAttribute('href', path === '/es/' ? '#quote' :
        emergency ? '/es/?service=tree-service#quote' : '/es/?service=lawn-care#quote');
      expect(await callCta.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    }

    await page.locator('[data-mobile-call-cta-estimate]').click();
    await expect(page).toHaveURL(/\/es\/\?service=tree-service#quote$/);
    await expect(page.locator('#contactService')).toHaveValue('tree-service');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('#quote')).toBeInViewport();
  });

  test('mobile call CTA speaks the language of each home', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/es/', { waitUntil: 'domcontentloaded' });
    const callCta = page.locator('[data-mobile-call-cta]');

    await expect(callCta).toHaveAttribute('aria-label', 'Opciones de contacto rápido');
    await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveText('Llamar ahora');
    await expect(callCta.locator('[data-mobile-call-cta-text]')).toHaveText('Mensaje');
    await expect(callCta.locator('[data-mobile-call-cta-estimate]')).toHaveText('Cotización gratis');
    await expect(callCta.locator('[data-mobile-call-cta-estimate]')).toHaveAttribute('href', '#quote');

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(callCta).toHaveAttribute('aria-label', 'Quick contact options');
    await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveText('Call Now');
    await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveAttribute('aria-label', 'Call Now, Hernandez Landscape at (815) 501-1478');
    await expect(callCta.locator('[data-mobile-call-cta-text]')).toHaveText('Text');
    await expect(callCta.locator('[data-mobile-call-cta-estimate]')).toHaveText('Free Estimate');
    await expect(callCta.locator('[data-mobile-call-cta-estimate]')).not.toHaveAttribute('aria-label', /.*/);
    await expect(callCta.locator('[data-mobile-call-cta-estimate]')).toHaveAttribute('href', '#quote');
  });

  test('mobile responsiveness', async ({ page }) => {
    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('body', { state: 'attached' });

    const callCta = page.locator('[data-mobile-call-cta]');
    await expect(callCta).not.toBeVisible();
    await expect(callCta.locator('[data-mobile-call-cta-call]')).toHaveAttribute(
      'href',
      'tel:18155011478',
    );
    
    // Check mobile menu works
    const mobileMenuButton = page.locator('button[aria-label="Toggle mobile menu"]');
    await expect(mobileMenuButton).toBeVisible();
    
    await mobileMenuButton.click();
    await expect(page.locator('#mobileMenu')).toBeVisible();
    await expect(mobileMenuButton).toHaveAttribute('aria-expanded', 'true');
    
    // Check navigation links in mobile menu
    const mobileNavLinks = page.locator('#mobileMenu a');
    await expect(mobileNavLinks).not.toHaveCount(0); // Any links rendered

    await page.keyboard.press('Escape');
    await expect(page.locator('#mobileMenu')).not.toBeVisible();
    await expect(mobileMenuButton).toBeFocused();

    await page.locator('#why-choose-us').scrollIntoViewIfNeeded();
    await expect(callCta).toBeVisible();
  });

  test('mobile conversion controls never cover the hero CTA', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'The five-viewport visual matrix runs in Chromium; the shared mobile behavior tests still run in every browser.',
    );

    for (const viewport of [
      { width: 320, height: 568 },
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 414, height: 896 },
      { width: 640, height: 360 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      const callCta = page.locator('[data-mobile-call-cta]');
      const heroCta = page.locator('.primary-cta');
      await expect(heroCta).toBeVisible();
      await expect(callCta).not.toBeVisible();

      const bodyOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(bodyOverflow, `${viewport.width}x${viewport.height} overflow`).toBeLessThanOrEqual(1);
    }
  });

  test('photo layouts remain aligned across breakpoints', async ({ page }) => {
    for (const viewport of responsiveViewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#gallery .filmstrip-track .print');

      const homeOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(homeOverflow, `Home overflow at ${viewport.name}`).toBeLessThanOrEqual(1);

      // All nine filmstrip prints (static + uploads) share one height.
      await page.waitForFunction(() => document.querySelectorAll('#gallery .filmstrip-track .print').length === 9);
      const homeSpread = await getCardHeightSpread(page, '#gallery .filmstrip-track .print');
      expect(homeSpread, `Home card height spread at ${viewport.name}`).toBeLessThanOrEqual(1);

      await page.goto('/gallery/', { waitUntil: 'domcontentloaded' });
      const galleryCardCount = await page.locator('.gallery-item').count();

      // In SPA fallback environments, /gallery/ can resolve to the homepage.
      if (galleryCardCount > 0) {
        const galleryOverflow = await page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(galleryOverflow, `Gallery overflow at ${viewport.name}`).toBeLessThanOrEqual(1);

        // Let each row fit its own longest caption rather than giving every
        // photo the height of the longest caption in the entire gallery.
        const rowSpreads = await page.locator('.gallery-item').evaluateAll(cards => {
          const rows = new Map<number, number[]>();
          for (const card of cards) {
            const { top, height } = card.getBoundingClientRect();
            const key = Math.round(top);
            rows.set(key, [...(rows.get(key) || []), height]);
          }
          return [...rows.values()].map(heights => Math.max(...heights) - Math.min(...heights));
        });
        expect(Math.max(...rowSpreads), `Gallery row card height spread at ${viewport.name}`).toBeLessThanOrEqual(1);
        expect(await page.locator('.gallery-caption').evaluateAll(captions =>
          captions.every(caption => caption.scrollHeight <= caption.clientHeight + 1))).toBe(true);
      } else {
        await page.waitForSelector('#gallery .filmstrip-track .print');
        const fallbackSpread = await getCardHeightSpread(page, '#gallery .filmstrip-track .print');
        expect(fallbackSpread, `Fallback gallery spread at ${viewport.name}`).toBeLessThanOrEqual(1);
      }
    }
  });

  test('the language link moves between the English and Spanish homes', async ({ page }) => {
    // Round 4: each language has its own URL; the link replaces the in-place toggle.
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    // Under load the stylesheet can land after DOMContentLoaded, leaving the
    // desktop and mobile links both visible for a moment; either one is fine.
    const toSpanish = page.locator('#header .lang-link:visible').first();
    await expect(toSpanish).toHaveText('Español');
    await expect(toSpanish).toHaveAttribute('hreflang', 'es');
    await toSpanish.click();
    await expect(page).toHaveURL(/\/es\/$/);
    await expect(page.locator('[data-i18n-key="hero.emergency"]')).toContainText('Daños por tormenta');
    await expect(page.locator('[data-i18n-key="faq.heading"]')).toHaveText('Preguntas frecuentes');
    await expect(page.locator('[data-i18n-key="quote.label.phone"]')).toHaveText('Número de teléfono');

    await page.locator('#header .lang-link:visible').first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('homepage exposes landmarks, skip navigation, and an operable FAQ', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('main#main-content')).toHaveCount(1);
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toHaveAttribute('href', '#main-content');

    const secondQuestion = page.locator('#faq details').nth(1);
    await expect(secondQuestion).not.toHaveAttribute('open', '');
    await secondQuestion.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(secondQuestion).toHaveAttribute('open', '');
  });

  test('first visit defaults to English', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      window.localStorage.setItem('siteLanguage', 'es');
      window.sessionStorage.clear();
    });
    await page.reload({ waitUntil: 'domcontentloaded' });

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('body')).toHaveAttribute('data-language', 'en');
    await expect(page.locator('#header .lang-link').first()).toHaveAttribute('href', '/es/');
    await expect(page.locator('[data-i18n-key="hero.cta"]').first()).toContainText('Check price range');

    const storedLanguage = await page.evaluate(() => ({
      local: window.localStorage.getItem('siteLanguage'),
      session: window.sessionStorage.getItem('siteLanguage'),
    }));

    // Round 4: no language preference is stored; each language has its own URL.
    expect(storedLanguage).toEqual({
      local: null,
      session: null,
    });
  });

  test('the Spanish home writes the quote prefill notice in Spanish', async ({ page }) => {
    await page.goto('/es/?service=tree-service#quote', { waitUntil: 'commit' });
    await page.waitForSelector('#quotePrefillNotice:not(.hidden)');

    await expect(page.locator('#quotePrefillText')).toContainText('Servicio seleccionado: Servicio de árboles');
    await page.waitForFunction(() => {
      const header = document.querySelector('#header');
      const quoteHeading = document.querySelector('#quoteFormCard h3');
      const headerBottom = Math.round(header?.getBoundingClientRect().bottom ?? 0);
      const quoteHeadingTop = Math.round(quoteHeading?.getBoundingClientRect().top ?? 0);

      return quoteHeadingTop >= headerBottom && quoteHeadingTop <= window.innerHeight;
    });
  });
});
