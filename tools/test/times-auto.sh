#!/usr/bin/env bash
# Writes tools/test/times-auto.json from the newest green Tests run of this repository (artifact "test-times", made by
# tests.yml). deploy.yml runs it with each version stamp. Only names of real test files with a time of 1 to 300 s are kept.
# Run by hand: R=owner/repo bash tools/test/times-auto.sh          FROM=<file.json> skips the download.
set -eu
cd "$(dirname "$0")"; t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
if [ -n "${FROM:-}" ]; then cp "$FROM" "$t/test-times.json"; else
  id=$(gh api "repos/$R" --jq .id)
  a=$(gh api "repos/$R/actions/artifacts?name=test-times&per_page=20" --jq "[.artifacts[] | select(.expired | not) | select(.workflow_run.head_repository_id == $id)][0].id // empty")
  [ -n "$a" ] || { echo "no test-times artifact yet"; exit 0; }
  gh api "repos/$R/actions/artifacts/$a/zip" > "$t/a.zip"; unzip -q -o "$t/a.zip" test-times.json -d "$t"
fi
node -e '
  const fs = require("fs"), j = JSON.parse(fs.readFileSync(process.argv[1], "utf8")), out = {};
  for (const f of [...fs.readdirSync("cases"), "smoke.js"].filter(f => f.endsWith(".js")).sort()) if (Number.isInteger(j[f]) && j[f] >= 0 && j[f] <= 300) out[f] = Math.max(1, j[f]);
  if (Object.keys(out).length < 100) { console.log("too few files in the list: kept the old one"); process.exit(0); }
  fs.writeFileSync("times-auto.json", JSON.stringify(out, null, 1) + "\n"); console.log(Object.keys(out).length + " test times written");
' "$t/test-times.json"
