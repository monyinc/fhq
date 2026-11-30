#!/bin/sh
# Compile the figures (*.tex here) to PDF and PNG next to them: ./build.sh [name]
# Needs tectonic (brew install tectonic) and SF Pro in /Library/Fonts (style.tex). PNGs are
# rasterised from the PDF by macOS QuickLook at 2400 px on the long side.
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
for tex in *.tex; do
  name=$(basename "$tex" .tex)
  [ "$name" = style ] && continue
  if [ $# -gt 0 ] && [ "$name" != "$1" ]; then continue; fi
  tectonic -X compile --outdir "$tmp" "$name.tex" > "$tmp/$name.log" 2>&1 || { cat "$tmp/$name.log"; exit 1; }
  qlmanage -t -s 2400 -o "$tmp" "$tmp/$name.pdf" > /dev/null 2>&1
  mv "$tmp/$name.pdf.png" "$name.png"
  cp "$tmp/$name.pdf" "$name.pdf"
  echo "built $name.png"
done
