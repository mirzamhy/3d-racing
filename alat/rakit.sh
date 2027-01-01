#!/bin/sh
# Merakit beberapa mobil sekaligus ke satu folder: sh alat/rakit.sh <folder> <id...>
BL="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"; OUT="$1"; shift; mkdir -p "$OUT"
for i in "$@"; do (timeout 300 "$BL" --factory-startup -b --python alat/rakit_mobil.py -- $i "$(cygpath -m "$OUT/$i.glb")" > "$OUT/$i.log" 2>&1) & done; wait
for i in "$@"; do echo "== $i"; grep "^\[.*\(baru\|ditambal\|AKHIR\|MB\)\|^Trace\|Error\|  File" "$OUT/$i.log" | cut -c1-420; done
