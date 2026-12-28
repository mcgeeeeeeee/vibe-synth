#!/usr/bin/env bash
# Takes a picture of the app as it looks when first opened: listen/takes/screen.png
set -euo pipefail
cd "$(dirname "$0")"
chrome="${CHROME:-}"
for c in "/c/Program Files/Google/Chrome/Application/chrome.exe" "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
  [ -z "$chrome" ] && [ -f "$c" ] && chrome="$c"
done
[ -n "$chrome" ] || { echo "Chrome or Edge not found. Set CHROME to its path." >&2; exit 1; }
here="$(pwd -W 2>/dev/null || pwd)"; here="${here// /%20}"
rm -f takes/screen.png
"$chrome" --headless=new --disable-gpu --window-size=1280,720 --screenshot="$(pwd -W 2>/dev/null || pwd)/takes/screen.png" "file:///$here/../index.html" 2>/dev/null
[ -f takes/screen.png ] && echo "Picture: listen/takes/screen.png"
