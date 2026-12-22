# Maintenance Plan

Current roadmap for hernandezlandscapeservices.com. Replaces `handoff.manifest.json`
(May 18, 2026 audit — all five of its tasks shipped: business/FAQ/breadcrumb schema,
the tree-removal / lawn-care / snow-removal service pages, and sitemap entries, all
now validated by the Playwright suite). This file lives in `.github/` so the Pages
deploy does not publish it.

## How this site works (read first)

- Static HTML on GitHub Pages, domain via `CNAME`. No app framework, no backend.
- "Build" = Tailwind only: `npm run build` compiles `src/input.css` → `assets/css/styles.css`.
- Deploys: push to `main` → `.github/workflows/deploy.yml` → GitHub Pages.
- Leads: `#contactForm` on `index.html` POSTs to Web3Forms (key in the page; recipient
  configured in the Web3Forms dashboard). Confirmed delivering as of June 2026.
- Tests: `npm test` runs the full local Playwright matrix. The GitHub Pages
  deploy workflow runs `npm run test:ci -- --project=chromium`, which includes
  generated-media drift checks and media-budget checks before Chromium tests.

## CI runner pin (2026-11-15)

The deploy workflow's `build` job runs on `ubuntu-24.04`, not `ubuntu-latest`:
`ubuntu-latest` moved to Ubuntu 26.04, where Playwright 1.59.1 cannot install
chromium, so the test gate failed before running and blocked a deploy (PR #62).
To return to `ubuntu-latest`, upgrade `@playwright/test` first and confirm the
suite passes. There are no PR checks; tests only run after a merge to `main`.

## schema.jsonld (root) — manually-synced reference copy

`schema.jsonld` at the repo root is a **manually-synced reference copy** of the
JSON-LD `@graph` embedded in `index.html` (it is published alongside the site by
`scripts/prepare-publish.mjs` but no page links to it). It is NOT generated:
whenever the homepage's embedded JSON-LD block changes, apply the identical
change to `schema.jsonld` in the same commit. Sync is enforced by the NAP drift
gate — `scripts/verify-nap.mjs` (`npm run nap:check`, part of `test:ci`) diffs
`schema.jsonld` against `index.html`'s embedded graph and fails CI on any
divergence, and also fails on any NAP (address/phone/email/hours) drift across
all shipped HTML. Decision 2026-07-06 (SEO_AUDIT_PLAN.md P2-13): documented as
manual copy rather than wiring a generator, since the gate makes silent drift
impossible.

`sitemap.xml` `<lastmod>` values are maintained by `npm run sitemap:lastmod`
(`scripts/update-sitemap-lastmod.mjs`), which reads each page's last commit
date from git (dirty files get today's date). Run it when committing page
changes.

## Known machine quirk (Windows dev box)

Windows Defender's `Trojan:HTML/FakeLogin.AK!atmn` heuristic false-positives on
`assets/js/main.js` and silently deletes it from the working tree. An exclusion for
the repo folder was added 2026-06-09. If `git status` ever shows that file deleted
unexpectedly, check `Get-MpThreatDetection` and restore with
`git checkout -- assets/js/main.js`.

## Roadmap

1. **Stabilize working copy** — DONE 2026-06-09 (Defender false positive identified
   and excluded; was previously misdiagnosed as a concurrent working copy).
2. **Instant-estimate lead handoff** — the `#quoteForm` estimator collects address /
   owner-verification / best-time fields that are silently discarded. Turn it into a
   prefill step for the real Web3Forms form. (PR: `fix/instant-estimate-leads`)
3. **Reproducible gallery/media workflow** — DONE 2026-06-10 (PR #24): `media/gallery.json`
   + `npm run media:update` regenerate the gallery/index.html cards, videos/index.html players,
   homepage carousel data, and sitemap media entries between GENERATED markers;
   `scripts/optimize_media.py` is repo-relative now. See `docs/MEDIA-WORKFLOW.md`.
   CI runs `npm run media:check` and `npm run media:budget` through `test:ci`,
   failing the deploy on manifest/page drift, duplicate surface IDs, or media
   budget regressions. A June 2026 media pass compressed referenced photos,
   posters, and videos in place; do not re-add raw originals to generated
   surfaces unless they are optimized first.
4. **Keep private offers off the public site.** The plan page was retired on December 12, 2026. Keep client-specific terms, payment links and proposal screenshots in private records. The two existing payment returns offer generic help, do not load analytics and must stay out of the sitemap and caches. The publish script checks for private checkout URLs and retired files.
5. **Remove stale artifacts (each needs one check first)** — Firebase env injection
   in `deploy.yml` (confirm the Firebase project is dead), placeholder Google-review
   URL in the QR/card flow (needs the real review link from the owner).
   ~~`_redirects`~~ removed 2026-06-10 after DNS check: apex + www both resolve to
   GitHub Pages (185.199.x.x / razonin4k.github.io); no Netlify deploy exists.
   ~~`old_index.html`, `proposal.html`, `estimate.html`, `invoice.html`~~ removed
   2026-06-10 (owner confirmed unused; archived in `highencode-ops/clients/
   hernandez/archive/`). `card.html` kept as the QR landing page but set to
   `noindex, follow` and dropped from the sitemap.
6. **Automate cache busting + indexing** — DONE 2026-06-10: deploy workflow now runs
   the Playwright suite (chromium) before building, stamps the `sw.js` cache name
   with the commit SHA (`scripts/stamp-sw-version.mjs` — committed file keeps a
   readable fallback name), and a post-deploy job submits sitemap URLs to IndexNow
   (`scripts/submit-indexnow.mjs`, key file served from the site root).
   June 2026 update: deploy artifacts are built through `npm run publish:prepare`,
   which copies public runtime files and referenced `hernandez_images/*` assets
   only, keeping tests, scripts, docs, raw media folders, and local tooling out of
   GitHub Pages.
7. **Manus SEO/lead audit tranche (2026-08-20), reconciled 2026-09-06** — Release scope: hero WebP +
   preload LCP; sticky Call/Text/Estimate; progressive estimate submit; proof
   rails; emergency + trimming pages; `/es/` hub and pairs for emergency,
   trimming, lawn, landscaping, and tree-removal; sitemap/SW. Follow-up:
   homepage motion (hero enter, scroll reveal, trust tips, before/after story)
   via `assets/js/motion.js`, with readable content if JavaScript is unavailable.
   Release verification belongs to the matching GitHub Pages deployment; this
   checklist alone does not establish production status. Hours kept as site/schema. Still open: citation
   claiming; field CWV after deploy; owner GBP hours confirmation; owner
   review URL for card.html.
8. **December 22, 2026 content review** — Spanish privacy and terms pages added
   (`es/privacy.html`, `es/terms.html`; edit them together with the English
   pages). Umami is off in `assets/js/analytics.js` because its tracker stopped
   answering. The price check no longer sends "morning" when nobody picked a
   callback time. Still open, owner to confirm: whether Cortland and Malta are
   primary areas (the homepage map says yes; the FAQ, the service policy and the
   town buttons in the quote form name only DeKalb and Sycamore).
