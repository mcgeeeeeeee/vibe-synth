#!/usr/bin/env bash
# Plays listen/takes/NAME.json and writes NAME.txt (report), NAME.png (picture) and NAME.wav (sound) beside it.
# Usage: bash listen/play.sh NAME
set -euo pipefail
cd "$(dirname "$0")"
name="${1:?Usage: bash listen/play.sh NAME}"
[[ "$name" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "Use only letters, digits, - and _ in the name." >&2; exit 1; }
take="takes/$name"
[ -f "$take.json" ] || { echo "listen/$take.json does not exist." >&2; exit 1; }
rm -f "$take.txt" "$take.png" "$take.wav"
chrome="${CHROME:-}"
for c in "/c/Program Files/Google/Chrome/Application/chrome.exe" "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
  [ -z "$chrome" ] && [ -f "$c" ] && chrome="$c"
done
[ -n "$chrome" ] || { echo "Chrome or Edge not found. Set CHROME to its path." >&2; exit 1; }
here="$(pwd -W 2>/dev/null || pwd)"
page="$(mktemp)"; trap 'rm -f "$page"' EXIT
"$chrome" --headless=new --disable-gpu --dump-dom \
  "file:///${here// /%20}/listen.html#$(base64 -w0 < "$take.json")" > "$page" 2>/dev/null
awk '/<pre id="report">/{on=1; sub(/.*<pre id="report">/, "")} on{end=sub(/<\/pre>.*/, ""); print; if (end) exit}' "$page" | sed 's/&lt;/</g; s/&gt;/>/g; s/&amp;/\&/g' > "$take.txt"
cat "$take.txt"
grep -q '^DONE$' "$take.txt" || { echo "No recording was made." >&2; exit 1; }
part() { grep -oE "<pre id=\"$1\"[^>]*>[^<]*" "$page" | sed 's/^[^>]*>//' | base64 -d > "$2"; }
part image "$take.png"
part wav "$take.wav"
echo "Picture: listen/$take.png   Sound: listen/$take.wav"
