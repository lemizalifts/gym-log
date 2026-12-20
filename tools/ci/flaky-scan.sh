#!/usr/bin/env bash
# Job 6 input: test files that failed in the Tests workflow over the last 14 days (this repo's own branches only, not
# forks), and whether the same commit later passed (then the failure was flaky, or a timing bug).
# Writes /tmp/flaky.json and the failed lines of each log to /tmp/flaky-logs/<run>.txt; prints how many files it found.
set -u
R=${GITHUB_REPOSITORY:-lemizalifts/gym-log}; since=$(date -u -d '14 days ago' +%Y-%m-%d); out=/tmp/flaky.tsv; : > "$out"; mkdir -p /tmp/flaky-logs
runs=$(gh api "repos/$R/actions/workflows/tests.yml/runs?per_page=100&created=>=$since" \
  --jq ".workflow_runs[] | select(.head_repository.full_name == \"$R\") | [.id, .head_sha, .conclusion] | @tsv")
ok=$(printf '%s\n' "$runs" | awk -F'\t' '$3=="success" {print $2}' | sort -u)
printf '%s\n' "$runs" | awk -F'\t' '$3=="failure"' | head -40 | while IFS=$'\t' read -r id sha _; do
  later=no; printf '%s\n' "$ok" | grep -qx "$sha" && later=yes
  for job in $(gh api "repos/$R/actions/runs/$id/jobs?per_page=50" --jq '.jobs[] | select(.conclusion=="failure" and (.name|startswith("shard"))) | .id'); do
    gh api "repos/$R/actions/jobs/$job/logs" 2>/dev/null | sed -E 's/^[0-9TZ:.-]+ //' | grep -E -B2 -A6 '^(FAIL|not ok)\b' | head -150 >> "/tmp/flaky-logs/$id.txt" || true
    grep -oE '^FAIL [A-Za-z0-9_.-]+\.js ' "/tmp/flaky-logs/$id.txt" 2>/dev/null | sort -u | while read -r _ f; do
      printf '%s\t%s\t%s\t%s\n' "$f" "$id" "$sha" "$later" >> "$out"; done
  done
done
jq -R -s 'split("\n") | map(select(length>0) | split("\t") | {file: .[0], run: .[1], sha: .[2], samecommitlaterpassed: (.[3]=="yes")})
  | group_by(.file) | map({file: .[0].file, fails: length, flaky: ([.[] | select(.samecommitlaterpassed)] | length), runs: [.[].run] | unique | .[0:5]})
  | sort_by(-.flaky, -.fails)' "$out" > /tmp/flaky.json
echo "files=$(jq length /tmp/flaky.json)"
