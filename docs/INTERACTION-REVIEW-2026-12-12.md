# Interaction review · December 12, 2026

| Before | After | Why |
| --- | --- | --- |
| A project thumbnail could lose the bottom of a portrait. | Open the full original in a dialog, with explicit previous, next and close buttons. The project link works with scripts off. [Viewer](../assets/js/gallery.js#L24) | The crew and cut logs fit together on a phone. Escape returns to the starting link, following the [W3C dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). |
| Comparing a yard depended on positioning a divider. The first arrow step after Home could jump to the middle. | Choose Before, Split or After, tap a position, drag, or use arrows. The same control appears on the homepage and gallery. [Comparison](../assets/js/main.js#L354) | A tap meets the need for a [single-pointer alternative to dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). A vertical swipe still scrolls the page. |
| Rapid changes could leave a different project under the cursor. | Decode the chosen image before swapping the photo, caption and destination. Cancel stale work and keep the first frame static. [Featured projects](../assets/js/featured-projects.js#L14) | People control the pace with buttons, arrows or a swipe. See the [W3C carousel pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/). |
| Navigating between a film, photos and the other language could lose the selected service. | Share the filter in the URL. Pause hidden clips. Animate only the first row once after a pointer selection. [Filters](../assets/js/media-filters.js#L18) | The next action stays near the work the visitor chose. No sound continues from a hidden player. |
| The first video could jump as filters loaded. | Reserve the wrapped rows and the result count, then enable the controls once their handlers are ready. Use the same cached stylesheet as the homepage. [Delayed loading test](../tests/e2e/interaction-design.spec.ts#L26) | Visitors can keep their place. Without scripts, the library omits the controls and shows all the work. |
| Mobile navigation could leave focus behind the menu. | Move focus to the first link, support Escape and remove closed controls from keyboard navigation. [Header](../assets/js/service-nav.js#L25) | The focus order matches what is visible. The native menu remains available with JavaScript disabled. |
| The calendar could traverse almost a year between December and January. | Rotate by a single 30-degree step across the year boundary. A keyboard selection updates immediately. [Month picker](../assets/js/rings.js#L60) | The selected month stays aligned with the season. Keyboard users can move quickly through all twelve months. |
| An old price range could remain in view after a size, ZIP code or service change. | Invalidate the displayed result and replace only the previously inserted estimate on the next handoff. [Price check](../assets/js/main.js#L664) | The amount in view reflects the current inputs. Customer notes survive recalculation. |

## Verdict

**Approve.** Project and menu transitions explain what changed after deliberate input. The site starts with readable content, waits for the visitor to choose a video and keeps typing, repeated arrow keys and direct manipulation immediate.

- **Performance.** The [reveal controller](../assets/js/motion.js#L23) observes content below the fold. The first photo stays visible while a new source decodes. Motion uses transform and opacity where possible, following [web.dev guidance](https://web.dev/articles/animations-guide). The comparison uses a clip for the reveal, and expanding an FAQ changes its layout locally.
- **Timing.** [Shared timings](../src/input.css#L331) use 100 ms for a press and 160 ms for release. Photo changes use the Web Animations API with a 230 ms movement and a 160 ms caption on `cubic-bezier(.23,1,.32,1)`. The [menu](../src/input.css#L1517) enters in 190 ms on `cubic-bezier(.32,.72,0,1)`. A new request supersedes the old one.
- **Accessibility.** Changing the system preference cancels active photo feedback. In Brave, keyboard changes to the project and month and reduced-motion changes to the photo, comparison and filter ran without movement. See [W3C guidance on interaction-triggered motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html). Physical-device gesture feel remains a manual check.

## Page coverage

The review covers 24 English and Spanish pairs, two legal pages, and six supporting pages. The two legacy media URLs retain redirects and offer visible fallback links. The Google verification file stays unchanged.

- The homepage keeps its crew photo and local contact options. Services connect to examples, seasonal advice, nearby towns and answers. Each town page uses its service photos as illustrations without claiming jobs were completed in that town.
- The 31 public photos use ordinary [crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), localized captions, direct URLs and image metadata generated in gallery order. The [image SEO guidance](https://developers.google.com/search/docs/appearance/google-images) informed the surrounding descriptions. The release check compares [Open Graph](https://ogp.me/) dimensions with the actual files and verifies both language settings.
- The 48 videos keep native controls. The five individual project films in each language lead to a related service, another film and the corresponding photo group.
- The contact card, print sheet, 404, plan selection, checkout returns and legal pages use consistent actions. The print proof fits the [Avery 8160](https://www.avery.com/templates/8160) layout. All 30 codes decoded at 203, 300 and 600 dpi in a Letter PDF. A physical sheet has not been printed.

## Reproduction

Run `npm run media:update`, `npm run build` and `npm run test:ci -- --project=chromium`. Then run `npm run publish:prepare` and `npm run publish:check-layout`. The layout sweep exercises 56 routes at 320, 390, 768 and 1440 pixels. The interaction suite covers native menus, photo links, gestures, keyboard access, language, reduced motion, estimate invalidation and the print control. Form submissions in tests are intercepted. No payment or real estimate request is required.

[Gallery before](review/2026-12-12/gallery-before-en.jpg) · [Gallery after](review/2026-12-12/gallery-after-en.jpg) · [Tree service](review/2026-12-12/tree-removal-desktop-en.jpg) · [DeKalb in Spanish](review/2026-12-12/dekalb-mobile-es.jpg) · [Film in Spanish](review/2026-12-12/video-mobile-es.jpg)
