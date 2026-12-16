#!/bin/sh
# Rebuild pfx.js (the pixel effects of the game layer) from effects.txt. Needs esbuild and a pixelfx checkout.
# PFX = path to pixelfx/src, e.g. ../claude-creative-toolkit/plugins/pixelfx/src
set -e; cd "$(dirname "$0")/../.."
E=$(mktemp --suffix=.js)
{ echo "import {createFrame,clearFrame,createFx,composite} from 'PFX/core/index.js';"
  n=0; while read -r f; do [ -n "$f" ] && { echo "import * as m$n from 'PFX/fx/$f.js';"; n=$((n+1)); }; done < tools/pfx/effects.txt
  printf 'window.GNPFX={createFrame,clearFrame,createFx,composite,fx:{'
  n=0; while read -r f; do [ -n "$f" ] && { printf '"%s":m%s,' "$f" "$n"; n=$((n+1)); }; done < tools/pfx/effects.txt
  echo '}};'; } > "$E"
{ printf '/* Gym Nut pixel effects (game layer only). Made with pixelfx (https://github.com/lemizalifts/claude-creative-toolkit, plugins/pixelfx),\n   MIT License, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez. Built by tools/pfx/build.sh; do not edit by hand. */\n';
  npx esbuild "$E" --bundle --format=iife --minify --alias:PFX="$PFX"; } > pfx.js
rm -f "$E"
