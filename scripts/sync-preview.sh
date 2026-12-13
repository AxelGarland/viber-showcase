#!/bin/sh
# The preview server cannot read ~/Desktop, so it serves a copy. Run after edits.
DEST="${1:-/private/tmp/claude-501/viber-preview}"
mkdir -p "$DEST"
rsync -a --delete --exclude .git --exclude .superpowers --exclude docs "$(dirname "$0")/../" "$DEST/"
