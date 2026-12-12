# Gallery / Media Workflow

One manifest, one command. `media/gallery.json` is the single source of truth
for every gallery, carousel, and video item on the site. `npm run media:update`
regenerates all the places that media appears, so the pages never drift apart.

## Adding or changing media

1. **Drop raw files locally** into `media/inbox/` (or the legacy
   `iCloud Photos/` folder). Both are gitignored — raw photos/videos are never
   committed.
2. **Optimize** (optional, local-only, needs `ffmpeg` on PATH):

   ```sh
   python scripts/optimize_media.py
   # or: python scripts/optimize_media.py --source "iCloud Photos"
   ```

   This writes web-ready `web_*.webp` / `web_*.mp4` / `web_*_poster.jpg` files
   into `hernandez_images/` (the committed, optimized media folder). Skips
   files that already exist.
3. **Edit `media/gallery.json`**:
   - Add an item to `items` with `id`, `type` (`image` | `video`), `src`
     (must be under `hernandez_images/`), `alt` + `caption` for images,
     `poster`, `size`, `duration`, `title` and `titleEs` for videos.
     Use a service tag from `scripts/video-library.mjs` for video filters and links.
     Add `stump-grinding` or `trimming` after `tree-service` when appropriate.
   - For an alternate encoding of a photo already in public use, keep
     `alternateOf` set to the published item's ID and omit it from the
     surface lists so visitors see the photo once.
   - For gallery photos, set `size` to the original width and height in pixels,
     add the relevant `tags`, and enter `gallery.title` in English. Give
     `gallery.titleKey` a Spanish translation in `assets/js/i18n.js`.
     Add an accurate description in both languages at `gallery.note.<id>`,
     replacing the ID's hyphens with underscores. The captions, alternative
     text and image metadata use those translations.
   - Give each video a `sitemap` entry with `description`, `descriptionEs`
     and a verified `publicationDate`. Use the earliest confirmed public release
     of that clip, with the UTC offset. Keep evidence from the successful
     deployment. A later re-encode keeps the original publication date.
   - For a dedicated project page, use the `watch` object on `video-6348` as
     a model. Supply a unique lowercase slug, another project ID in `next`,
     and a title, note, tip and imageAlt for each language. Include a small
     poster, both video surface memberships and a link from the relevant
     English and Spanish service pages. The generator lists the clip once
     per language in the sitemap under its project URL.
   - For a clip with meaningful ambient sounds, use `soundCaptions.en` and
     `soundCaptions.es` with WebVTT files in `hernandez_images/`. For spoken
     clips use the existing `captions` and `lang` fields. Check the timing
     by playing each track alongside the original sound.
   - Add the item's `id` to the `surfaces` lists where it should appear
     (ordered; first entry renders first):
     - `galleryPage` → photo cards and image structured data in both galleries.
       Keep published IDs stable so links like `/es/gallery/#photo-dec-tree-removal-stump`
       continue to open the full image. The service filters use `tree-service`,
       `landscaping`, `lawn-care` and `cleanup`. A photo can match several filters.
     - `homeGallery` → `staticImages` in `assets/js/static-gallery.js`
       (the homepage "Latest Uploads" carousel shows the first 6)
     - `videosPage` → video cards on `videos/index.html`
     - `sitemapVideos` → dated videos for the sitemap and both pages’ structured data.
       Sitemap images for both languages come from `galleryPage`.
   - Right-sized variants (round 4): run `python scripts/make_image_variants.py`
     (local-only, needs Pillow). It writes 480/800/1200 px WebP copies of each
     gallery/home photo (only widths below the original) and a ~40 KB 480 px
     WebP of each video poster into `hernandez_images/w/`, and prints the
     `size`, `variants` and `posterSmall` values to record on the item. The
     generator then emits `srcset`/`sizes` (the original stays the largest
     candidate and the `src`), the small poster, and the filmstrip data.
     `npm run media:budget` checks the variants (480w <= 150 KB, 800w <= 350 KB)
     and the small posters (<= 100 KB).
   - Run `sh scripts/build-home-images.sh` when the header logo, crew photo
     or service card images change. ImageMagick must support AVIF and WebP.
     Check the framing against the new source dimensions before publishing.
     The full-size crew photo remains in the gallery.
4. **Regenerate**:

   ```sh
   npm run media:update
   npm run build
   ```

   The script validates the manifest first (files exist on disk, required
   fields present, surface ids resolve) and fails with a list of errors if
   anything is off. It writes each dedicated project page in full. For
   the gallery, video library, homepage list and sitemap it replaces only
   regions between the `*:GENERATED:START` / `*:GENERATED:END` markers.
   The build refreshes the Spanish libraries and compiled CSS. A second
   run should leave the same files byte for byte.
5. **Review the diff, run the tests, commit** (including the regenerated
   `gallery/index.html`, `videos/index.html`, project pages, their Spanish
   counterparts in `es/`, `assets/js/static-gallery.js`,
   `sitemap.xml`, the new files in `hernandez_images/`, and
   `media/gallery.json` itself):

   ```sh
   git diff
   npm run media:budget
   npm run seo:check
   npm test
   ```

## Rules

- Never hand-edit the generated regions; your edits will be overwritten by
  the next `npm run media:update`. Edit `media/gallery.json` instead.
- Generation happens at build time into committed HTML (not at runtime in
  JS) so search engines always see the full markup.
- `media/inbox/` and `iCloud Photos/` are gitignored raw sources; only
  optimized output in `hernandez_images/` is committed.
- `scripts/optimize_media.py` is optional and local-only; `npm run
  media:update` never requires it.
- CI runs `npm run media:check` on every deploy and fails the build if any
  generated region drifted from `media/gallery.json` (for example after a
  hand edit inside the markers, or a manifest change committed without
  regenerating). Fix by running `npm run media:update` and committing.
- Run `npm run media:budget` after adding photos or videos. It checks only
  manifest-referenced public assets and fails if a new gallery image, poster,
  individual video, or total media surface becomes too heavy.
