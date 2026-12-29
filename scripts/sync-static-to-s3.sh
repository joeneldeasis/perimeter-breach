#!/usr/bin/env bash
set -euo pipefail
BUCKET="${1:?Usage: sync-static-to-s3.sh <bucket-name> [aws-profile]}"
PROFILE="${2:-}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
if [[ ! -d "$DIST" ]]; then
  echo "Missing dist/. Run npm run build first." >&2
  exit 1
fi
AWS=(aws)
if [[ -n "$PROFILE" ]]; then
  AWS+=(--profile "$PROFILE")
fi
echo "Syncing $DIST to s3://$BUCKET/"
"${AWS[@]}" s3 sync "$DIST" "s3://$BUCKET/" \
  --delete \
  --cache-control "public,max-age=604800,immutable" \
  --exclude "index.html" \
  --exclude "*.html"
"${AWS[@]}" s3 cp "$DIST/index.html" "s3://$BUCKET/index.html" \
  --cache-control "no-cache, max-age=0, must-revalidate" \
  --content-type "text/html"
echo "Done. Invalidate CloudFront path /index.html if applicable."