#!/bin/bash
# Phase 5 step 1-2: inspect every distinct source file. Output: tools/reports/
cd "$(dirname "$0")/.."; BL="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
T=tools/reports; mkdir -p $T; declare -A seen
find assets-raw \( -name '*.blend' -o -name '*.fbx' -o -name 'GOLIATH.blend1' \) -printf '%s %p\n' | sort -n | cut -d' ' -f2- | while read -r f; do
  h=$(md5sum "$f" | cut -c1-32); [ -n "${seen[$h]}" ] && { echo "DUP $f = ${seen[$h]}"; continue; }; seen[$h]="$f"
  n=$(echo "${f#assets-raw/}" | tr ' /()' '____'); echo "== $n"
  timeout 400 "$BL" -b --factory-startup --disable-autoexec -P tools/contact_sheet.py -- "$(pwd -W)/$f" "$(pwd -W)/$T/$n" </dev/null >"$T/$n.log" 2>&1 || echo "FAIL $n"
  [ -f "$T/${n}_a.png" ] && ffmpeg -nostdin -v error -y -i "$T/${n}_a.png" -i "$T/${n}_b.png" -i "$T/${n}_c.png" -filter_complex hstack=3 "$T/$n.jpg" && rm "$T/${n}"_[abc].png
done
