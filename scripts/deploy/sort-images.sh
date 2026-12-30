#!/usr/bin/env bash
#
# Whether the preview images a deploy drew are worth keeping for the next (src/site/metadata/draw-image.ts). A build
# touches every image it uses, so one older than the checkout is no longer on the site, and goes. A few new ones are not
# worth an upload to the cache: the next build draws them again.
#
#   scripts/deploy/sort-images.sh list  <folder> > <before>     before the build
#   scripts/deploy/sort-images.sh keep  <folder> <before>       after it: `keep=true` or `false` to GITHUB_OUTPUT
#
# Test: tests/operations/deploy-scripts.test.ts.

set -euo pipefail

step=$1 folder=$2
mkdir -p "$folder"
images() { find "$folder" -type f -printf '%P\n' | sort; }

case "$step" in
  list) images ;;
  keep)
    find "$folder" -type f ! -newer package.json -delete
    drawn=$(images | comm -13 "$3" - | wc -l)
    echo "$(images | wc -l) images, $drawn of them drawn by this build"
    if [ "$drawn" -ge 25 ]; then keep=true; else keep=false; fi
    echo "keep=$keep" >> "$GITHUB_OUTPUT"
    ;;
esac
