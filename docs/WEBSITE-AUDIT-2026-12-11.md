# Hernandez Landscape website review · December 11, 2026

## Executive summary

The redesign leads with a real job, gives homeowners a direct way to call or request a quote, and connects the work they see to the relevant service. English and Spanish visitors can browse the same nine services, six towns, 31 gallery photos and 48 video clips. The Spanish video library brings the sitemap from 39 pages to 40. Every page in it has a distinct title, description and canonical URL and can be reached from the homepage.

These are release checks. Whether organic traffic and estimates improve will take time to measure. Compare clicks, impressions, calls and completed estimate requests by landing page and language after four weeks. Compare the same season last year where available, especially for snow and leaf work.

## Highest priorities addressed

Severity and effort describe the original issue. Each row links to a more specific acceptance check in the manifest below by number.

| Order | Change | Severity | Effort |
| --- | --- | --- | --- |
| 1 | Show the crew and name the work in DeKalb | high | medium |
| 2 | Keep the chosen town and service on the way to an estimate | high | medium |
| 3 | Match each service listing to its own page | high | medium |
| 4 | Give every town links to the services available there | high | medium |
| 5 | Make all project videos usable in Spanish and English | high | large |
| 6 | Include the full photo gallery and dated clips in the sitemap | medium | medium |
| 7 | Make each public page reachable in its own language | medium | medium |
| 8 | Reduce the mobile homepage download | medium | medium |
| 9 | Keep the main controls usable at small widths and by keyboard | medium | medium |
| 10 | Defer analytics until the intended trigger | low | small |

## Search and structured data

- The homepage service catalogs now point to the matching localized `Service` entries on all 18 service pages. Each entry has a real project image, its own URL and a stable `#service` identifier. The localized service areas agree.
- Canonicals and social URLs agree. All 19 English and Spanish page pairs link back to each other and include a default destination. The privacy and terms pages remain English only. The checks cover [language alternates](https://developers.google.com/search/docs/specialty/international/localized-versions) and follow [ordinary links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) from the homepage.
- Each gallery sitemap entry lists all 31 photos on that page. The video pages display all 48 projects, with `VideoObject` and video sitemap entries for eight clips with documented dates. The other 40 can be added to this markup when original publication dates are verified. See [Google’s video guidelines](https://developers.google.com/search/docs/appearance/video).

## Mobile calls and estimates

The homepage shows the phone and estimate buttons together. Town pages carry the selected town to the estimate form without filling in a service the customer did not choose. The form still requires a street address. The language switch carries public service and town choices and keeps contact information out of the URL. Emergency links keep the call action prominent. Script-free visitors can use the contact links and see all videos. Tests use controlled submissions so they do not create customer leads.

## Content, trust and service areas

The site uses the company’s own crew and job photos. Keep the date and source with review figures. Refresh any rating only after checking the source again. The existing non-indexed pricing page has two documented phone exceptions pending owner review. This release leaves that page unchanged.

DeKalb, Sycamore, Cortland, Genoa, Malta and Kingston now have more direct paths to relevant services. Keep storm response limited to the places the business has confirmed. For the next local update, add a job photo and a short description of the actual problem, access constraints and cleanup in the town where the work occurred. Confirm the location with the crew and omit the customer’s street address.

## Verification results

| Mobile homepage, median of three runs | Previous site (`8ea77c6`) | Redesign |
| --- | ---: | ---: |
| Lighthouse performance | 87 | 93 |
| Data transferred | 833 KiB | 534 KiB |
| Largest contentful paint | 4.06 s | 3.10 s |
| First contentful paint | 1.06 s | 1.36 s |
| Cumulative layout shift | 0 | 0 |

The local mobile simulation used the same browser and throttling profile with analytics requests blocked on both builds. The main image appeared about one second sooner and the page transferred 36% less. The first visible content took 0.30 seconds longer. Lighthouse accessibility, best practices and SEO scores remained 100 in all six runs. Field performance and search rankings can differ.

- Chromium passed 357 browser tests and the dispatch suite passed 27 cases. WebKit and Firefox each passed 62 targeted tests. Firefox used a newer isolated Playwright installation because the pinned Firefox build would not launch on the review Mac.
- All 45 routes passed the layout check at 320, 390, 768 and 1,440 pixels. The review found no horizontal overflow, escaped controls, broken visible images or failed local requests.
- Automated accessibility scans across the 40 indexable pages at 390 and 1,440 pixels reported no violations. These checks cover a subset of accessibility needs.
- A separate check of the publish directory found 40 unique page titles, 40 unique descriptions, 186 image elements with alt attributes and no missing targets across 3,246 internal links and asset references.

### Screenshots

[Desktop homepage](review/2026-12-11/home-desktop-en.jpg) · [Mobile homepage](review/2026-12-11/home-mobile-en.jpg) · [Mobile Spanish homepage](review/2026-12-11/home-mobile-es.jpg) · [Tree removal](review/2026-12-11/tree-removal-desktop-en.jpg) · [Sycamore in Spanish](review/2026-12-11/sycamore-mobile-es.jpg) · [Spanish videos](review/2026-12-11/videos-mobile-es.jpg)

### Verification commands

Use Node 22, the version used for deployment. Run the build before reviewing the generated pages. No environment variables changed.

```sh
npm ci
npx playwright install chromium
npm run build
npm run test:ci -- --project=chromium
npm run publish:prepare
npm run publish:check-layout
git diff --check
```

### Implementation manifest

```json
{
  "project": "hernandezlandscapeservices",
  "auditType": "local-seo-conversion",
  "tasks": [
    {
      "id": "SEO-001",
      "title": "Show the crew and name the work in DeKalb",
      "severity": "high",
      "effort": "medium",
      "files": [
        "index.html",
        "src/input.css",
        "scripts/build-es-home.mjs",
        "assets/js/featured-projects.js"
      ],
      "acceptanceCriteria": [
        "Both homepages show a local headline, project links and direct call and quote actions."
      ],
      "verification": [
        "npx playwright test project-discovery --project=chromium"
      ]
    },
    {
      "id": "SEO-002",
      "title": "Keep the chosen town and service on the way to an estimate",
      "severity": "high",
      "effort": "medium",
      "files": [
        "assets/js/main.js",
        "assets/js/mobile-call-cta.js",
        "assets/js/i18n.js"
      ],
      "acceptanceCriteria": [
        "Town links require a street, avoid guessing a service and keep private fields out of language links."
      ],
      "verification": [
        "npx playwright test project-discovery choices-carry --project=chromium"
      ]
    },
    {
      "id": "SEO-003",
      "title": "Match each service listing to its own page",
      "severity": "high",
      "effort": "medium",
      "files": [
        "schema.jsonld",
        "scripts/services.mjs",
        "scripts/build-es-home.mjs",
        "scripts/check-seo.mjs"
      ],
      "acceptanceCriteria": [
        "Each language lists nine services. Each listing resolves to the same Service identifier, URL and business as the destination."
      ],
      "verification": [
        "npm run seo:check"
      ]
    },
    {
      "id": "SEO-004",
      "title": "Give every town links to the services available there",
      "severity": "high",
      "effort": "medium",
      "files": [
        "scripts/generate_local_pages.js",
        "service-areas/index.html",
        "es/service-areas/index.html"
      ],
      "acceptanceCriteria": [
        "All six towns offer local service links and a quote path in English and Spanish. Emergency service retains its narrower scope."
      ],
      "verification": [
        "node scripts/generate_local_pages.js --check"
      ]
    },
    {
      "id": "SEO-005",
      "title": "Make all project videos usable in Spanish and English",
      "severity": "high",
      "effort": "large",
      "files": [
        "scripts/video-library.mjs",
        "scripts/build-es-gallery.mjs",
        "assets/js/video-gallery.js",
        "media/gallery.json"
      ],
      "acceptanceCriteria": [
        "Both libraries list 48 uniquely named projects. Filters pause hidden clips and follow language changes."
      ],
      "verification": [
        "npx playwright test project-discovery video-schema --project=chromium"
      ]
    },
    {
      "id": "SEO-006",
      "title": "Include the full photo gallery and dated clips in the sitemap",
      "severity": "medium",
      "effort": "medium",
      "files": [
        "scripts/update-media.mjs",
        "media/gallery.json",
        "sitemap.xml"
      ],
      "acceptanceCriteria": [
        "The gallery entries each contain 31 distinct photos. Both video pages use the eight supported publication dates."
      ],
      "verification": [
        "npm run media:check && npm run seo:check"
      ]
    },
    {
      "id": "SEO-007",
      "title": "Make each public page reachable in its own language",
      "severity": "medium",
      "effort": "medium",
      "files": [
        "scripts/site-header.mjs",
        "scripts/check-seo.mjs",
        "scripts/apply-site-header.mjs"
      ],
      "acceptanceCriteria": [
        "All 40 indexable pages are reachable from home and 19 pairs have reciprocal language links."
      ],
      "verification": [
        "npm run seo:check"
      ]
    },
    {
      "id": "SEO-008",
      "title": "Reduce the mobile homepage download",
      "severity": "medium",
      "effort": "medium",
      "files": [
        "scripts/build-home-images.sh",
        "scripts/bundle-css.mjs",
        "index.html"
      ],
      "acceptanceCriteria": [
        "The initial crew photo loads once at phone width and total transfer falls on the same mobile test profile."
      ],
      "verification": [
        "npx playwright test project-discovery lean-page --project=chromium"
      ]
    },
    {
      "id": "SEO-009",
      "title": "Keep the main controls usable at small widths and by keyboard",
      "severity": "medium",
      "effort": "medium",
      "files": [
        "src/input.css",
        "assets/css/gallery.css",
        "assets/css/custom.css",
        "tests/e2e/project-discovery.spec.ts"
      ],
      "acceptanceCriteria": [
        "Visible controls stay on screen at 320 pixels, the project controls accept the keyboard and links work with scripts disabled."
      ],
      "verification": [
        "npm run publish:prepare && npm run publish:check-layout"
      ]
    },
    {
      "id": "SEO-010",
      "title": "Defer analytics until the intended trigger",
      "severity": "low",
      "effort": "small",
      "files": [
        "assets/js/analytics.js",
        "tests/e2e/analytics-carry.spec.ts"
      ],
      "acceptanceCriteria": [
        "Loading the video library alone does not treat an automatic browser event as visitor interaction."
      ],
      "verification": [
        "npx playwright test analytics-carry --project=chromium"
      ]
    }
  ]
}
```
