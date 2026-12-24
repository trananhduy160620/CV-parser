#!/usr/bin/env bash
# Prints the HTML samples to PDF. Needed only after editing an HTML file: the PDFs are committed.
set -euo pipefail
cd "$(dirname "$0")"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
for html in *.html; do
  "$chrome" --headless --disable-gpu --no-pdf-header-footer \
    --print-to-pdf="$PWD/${html%.html}.pdf" "file://$PWD/$html" 2>/dev/null
done
