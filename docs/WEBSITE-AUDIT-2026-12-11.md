# Hernandez Landscape website review · December 11, 2026

## Executive summary

The redesign leads with a real job, gives homeowners a direct way to call or request a quote, and connects the work they see to the relevant service. English and Spanish visitors can browse the same nine services, six towns, 31 gallery photos and 48 video clips. The Spanish video library and five project videos with a page in each language bring the sitemap from 39 pages to 50. Every page in it has a distinct title, description and canonical URL and can be reached from the homepage.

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
- Canonicals and social URLs agree. All 24 English and Spanish page pairs link back to each other and include a default destination. The privacy and terms pages were English only at this review; Spanish versions went live on December 23, 2026. The checks cover [language alternates](https://developers.google.com/search/docs/specialty/international/localized-versions) and follow [ordinary links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) from the homepage.
- Each gallery sitemap entry lists 31 distinct photos. Each video library includes all 48 clips with `VideoObject` data. The sitemap lists five under their respective project pages and 43 under the library in each language.
- A visitor can open and share an individual video of [evergreen removal](https://hernandezlandscapeservices.com/videos/evergreen-removal/), [stump grinding](https://hernandezlandscapeservices.com/videos/pine-stump-grinding/), [brush cleanup](https://hernandezlandscapeservices.com/videos/stump-and-brush-cleanup/), [decorative stone](https://hernandezlandscapeservices.com/videos/stone-garden-beds/) or [garden bed cleanup](https://hernandezlandscapeservices.com/videos/garden-bed-cleanup/). Each page puts the full video first. These five pages per language follow [Google’s guidance on dedicated video pages](https://developers.google.com/search/docs/appearance/video). The other clips remain available in the library. A sitemap entry alone cannot guarantee a video result.

### Publication records

The dates in `media/gallery.json` describe the earliest confirmed site publication in Central time. Deployment history identified 32 unchanged files. For the other 16, checks against the earlier encodes found durations within 0.003 seconds and structural similarity above 0.985 when sampled at two frames per second. The dates do not represent filming dates.

| First confirmed release in 2026 | Clips | Record |
| --- | ---: | --- |
| February 13 | 33 | [Original site build](https://api.github.com/repos/RazonIn4K/hernandezlandscapeservices/pages/builds/889623552) |
| April 3 | 3 | [Spring cleanup and mulch](https://api.github.com/repos/RazonIn4K/hernandezlandscapeservices/pages/builds/943789616) |
| September 19 | 2 | [Garden bed projects](https://github.com/RazonIn4K/hernandezlandscapeservices/actions/runs/35478077569) |
| October 29 | 2 | [Crew introductions](https://github.com/RazonIn4K/hernandezlandscapeservices/actions/runs/40977549079) |
| November 15 | 5 | [Tree work](https://github.com/RazonIn4K/hernandezlandscapeservices/actions/runs/43758432637) |
| November 24 | 3 | [Evergreen removal and cleanup](https://github.com/RazonIn4K/hernandezlandscapeservices/actions/runs/45513867721) |

## Mobile calls and estimates

The homepage shows the phone and estimate buttons together. Town pages carry the selected town to the estimate form without filling in a service the customer did not choose. The form still requires a street address. The language switch preserves service, town and yard choices, including combined requests and manual overrides. It keeps contact information and private notes out of the URL. Emergency links keep the call action prominent. Script-free visitors can use the contact links and see all videos. Tests use controlled submissions so they do not create customer leads.

The December 12 follow-up keeps the phone and text numbers on one line in both languages. The email address can wrap before the domain on small screens. Quote and price estimate menus measured 24 pixels high in WebKit before the fix and 50 pixels after it. They keep native selection and a visible keyboard outline. Tests check each of the five menus at six screen widths. In forced colors, Chrome displayed the system menus and accepted keyboard selection in both languages.

An additional WebKit check exposed a timing issue when switching languages and immediately clearing an area. In one of 30 trials the form moved between pointer down and release, which sent the click to the surrounding panel. Direct links to the form now scroll immediately. All 60 repeat trials registered the click.

## Content, trust and service areas

The site uses the company’s own crew and job photos. Keep the date and source with review figures. Refresh any rating only after checking the source again. The existing non-indexed pricing page has two documented phone exceptions pending owner review. This release leaves that page unchanged.

DeKalb, Sycamore, Cortland, Genoa, Malta and Kingston now have more direct paths to relevant services. Keep storm response limited to the places the business has confirmed. For the next local update, add a job photo and a short description of the actual problem, access constraints and cleanup in the town where the work occurred. Confirm the location with the crew and omit the customer’s street address.

## Verification results

| Mobile homepage, median of three runs | Previous site (`8ea77c6`) | Redesign |
| --- | ---: | ---: |
| Lighthouse performance | 87 | 91 |
| Data transferred | 833 KiB | 566 KiB |
| Largest contentful paint | 4.06 s | 3.11 s |
| First contentful paint | 1.06 s | 1.51 s |
| Cumulative layout shift | 0 | 0 |

The local mobile simulation used the same browser and throttling profile with analytics requests blocked on both builds. The largest element appeared 944 ms sooner and the page transferred 32% less. The first visible content took 459 ms longer. Differences use unrounded medians. Lighthouse accessibility, best practices and SEO scores remained 100 in all six runs. Field performance and search rankings can differ.

- Chromium passed 380 browser tests and the dispatch suite passed 27 cases. WebKit and Firefox each passed 377 browser tests. Three visual checks run only in Chromium. The final runs used no retries. Firefox used a newer isolated Playwright installation because the pinned Firefox build would not launch on the review Mac.
- All 55 routes passed the layout check at 320, 390, 768 and 1,440 pixels. The review found no horizontal overflow, escaped controls, broken visible images or failed local requests.
- Automated accessibility scans across the 50 indexable pages at 390 and 1,440 pixels reported no violations. These checks cover a subset of accessibility needs.
- A separate check of the publish directory found 50 unique page titles, 50 unique descriptions, 206 image elements with alt attributes and no missing targets across 3,798 internal links and asset references.
- Chrome played all ten localized project pages through the service links. The three tree clips displayed the correct sound captions in each language. The estimate links preserved both tree work and lawn care when the visitor switched language.
- After the [video release](https://github.com/RazonIn4K/hernandezlandscapeservices/actions/runs/48939163613), 352 production requests matched the release build, including all 50 pages and the first 1,024 bytes of each of the 48 videos. A returning visitor picked up the new service worker automatically. IndexNow accepted 50 submissions. Check search engine reports separately for indexing and traffic.

### Screenshots

[Desktop homepage](review/2026-12-11/home-desktop-en.jpg) · [Mobile homepage](review/2026-12-11/home-mobile-en.jpg) · [Mobile Spanish homepage](review/2026-12-11/home-mobile-es.jpg) · [Tree removal](review/2026-12-11/tree-removal-desktop-en.jpg) · [Sycamore in Spanish](review/2026-12-11/sycamore-mobile-es.jpg) · [Spanish videos](review/2026-12-11/videos-mobile-es.jpg)

[Video page on desktop](review/2026-12-11/video-project-desktop-en.jpg) · [Video page on mobile in Spanish](review/2026-12-11/video-project-mobile-es.jpg)

[Quote form on desktop](review/2026-12-11/quote-desktop-en.jpg) · [Spanish contact details on mobile](review/2026-12-11/contact-mobile-es.jpg)

### Verification commands

Use Node 22, the version used for deployment. Run the build before reviewing the generated pages. No environment variables changed.

```sh
npm ci
npx playwright install chromium webkit
npm run build
npm run test:ci -- --project=chromium
npx playwright test --project=webkit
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
        "assets/js/rings.js",
        "assets/js/mobile-call-cta.js",
        "assets/js/i18n.js"
      ],
      "acceptanceCriteria": [
        "Town links require a street, avoid guessing a service and keep private fields out of language links."
      ],
      "verification": [
        "npx playwright test project-discovery choices-carry quote-language --project=chromium"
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
        "scripts/project-video-page.mjs",
        "assets/js/project-video.js",
        "scripts/build-es-gallery.mjs",
        "assets/js/video-gallery.js",
        "media/gallery.json"
      ],
      "acceptanceCriteria": [
        "Both libraries list 48 uniquely named projects. Filters pause hidden clips and follow language changes.",
        "Five projects have direct links from the relevant service, a large player and a localized quote link in each language."
      ],
      "verification": [
        "npx playwright test project-discovery video-schema project-video --project=chromium"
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
        "Each gallery entry contains 31 distinct photos. All 48 clips have verified dates and one video sitemap entry per language."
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
        "All 50 indexable pages are reachable from home and 24 pairs have reciprocal language links."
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
        "assets/css/rings.css",
        "tests/e2e/contact-access.spec.ts",
        "tests/e2e/quote-draft.spec.ts",
        "tests/e2e/quote-language.spec.ts",
        "tests/e2e/yard-editing.spec.ts",
        "tests/e2e/project-discovery.spec.ts"
      ],
      "acceptanceCriteria": [
        "Visible controls stay on screen at 320 pixels, the project controls accept the keyboard and links work with scripts disabled.",
        "Phone and text numbers each stay on a single line. All quote menus provide at least 44 pixels of height."
      ],
      "verification": [
        "npm run publish:prepare && npm run publish:check-layout",
        "npx playwright test contact-access quote-draft quote-language yard-editing phone-length --project=webkit"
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
