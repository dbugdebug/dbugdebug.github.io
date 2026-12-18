#!/bin/sh
set -eu
# Restore the original tracked layout and stylesheet into a new directory.
# Does not overwrite the working tree or modify blog content.
dest=${1:?Usage: sh rollback.sh NEW_EMPTY_DIRECTORY}
test -d "$dest"
test -z "$(ls -A "$dest")"
cd "$(dirname "$0")/.."
mkdir -p "$dest/src/layouts" "$dest/src/styles"
git show HEAD:src/layouts/BaseLayout.astro > "$dest/src/layouts/BaseLayout.astro"
git show HEAD:src/styles/global.css > "$dest/src/styles/global.css"
echo "Restored baseline copies to $dest"
