#!/bin/sh
# From the square worktree, run sh tools/shot-square.sh [picture-directory].
set -eu
cd "$(dirname "$0")/.."
bun run build
SHOTS="${1:-/private/tmp/senate-square}" bun tools/check-page.ts 'square preview' --at-once=1
