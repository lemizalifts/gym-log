#!/bin/sh
# Rebuild gem.js from gem-entry.js. Needs esbuild and a pixelfx checkout (the creative toolkit repo).
# PFX = path to pixelfx/src, e.g. ../claude-creative-toolkit/plugins/pixelfx/src
set -e; cd "$(dirname "$0")/../.."
{ printf '/* Gym Nut level gems. Drawn with pixelfx (https://github.com/lemizalifts/claude-creative-toolkit, plugins/pixelfx),\n   MIT License, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez. Built by tools/gem/build.sh; do not edit by hand. */\n';
  npx esbuild tools/gem/gem-entry.js --bundle --format=iife --minify --alias:PFX="$PFX"; } > gem.js
