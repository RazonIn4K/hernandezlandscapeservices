#!/bin/sh
# Local production of responsive AVIF and WebP files. The originals also serve the
# project gallery, where the entire scene should remain available.
set -eu
cd "$(dirname "$0")/../hernandez_images"
mkdir -p w

# Emit only the pixels visible in the mobile banner. This is the same frame
# as object-fit:cover at 51% vertical position on the 900 x 1200 crew photo.
for width in 480 720; do
  magick job-2026-11-pine-removal-crew.jpg -crop 900x540+0+337 +repage \
    -resize "$width"x -strip -quality 48 "w/hernandez-tree-crew-mobile-$width.avif"
  magick job-2026-11-pine-removal-crew.jpg -crop 900x540+0+337 +repage \
    -resize "$width"x -strip -define webp:method=6 -quality 54 "w/hernandez-tree-crew-mobile-$width.webp"
done

for width in 480 900; do
  magick job-2026-11-pine-removal-crew.jpg -resize "$width"x -strip -quality 49 "w/hernandez-tree-crew-$width.avif"
done

for photo in facebook-2026-side-yard-lawn-finish.jpg web_hero_mobile.webp job-2026-11-retaining-wall-patio-side.jpg; do
  magick "$photo" -resize 312x -strip -define webp:method=6 -quality 65 "w/${photo%.*}-312.webp"
done
# The header uses only the tree above the logo text. Keep the full mark in the footer.
magick web_Logo_New_256.png -crop 120x94+68+0 +repage -strip -define webp:method=6 -quality 85 w/hernandez-logo.webp
