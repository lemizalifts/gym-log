#!/usr/bin/env bash
# Timed Claude jobs run at night only (Kyle 23 Dec: the machines are free when he wakes). GitHub starts timed jobs up to
# 7 hours late and drops many, so each has many start times and this check. Exit 0 = go.
#   night.sh        go between 23:00 and 04:30 London
#   night.sh <job>  also stop when that job's last run in the ledger is under 10 hours old (a later start time),
#                   or when the ledger or that run cannot be read: a later start tries again
set -uo pipefail
t=$((10#$(TZ=Europe/London date +%H%M)))
if [ "$t" -ge 430 ] && [ "$t" -lt 2300 ]; then echo "It is $t in London. Timed jobs start from 2300 to 0430." | tee -a "$GITHUB_STEP_SUMMARY"; exit 1; fi
[ -n "${1:-}" ] || exit 0
run=$(gh api "repos/$R/contents/spend.csv?ref=ci-spend" --jq .content | base64 -d | awk -F, -v j="$1" '$2==j {r=$5} END {print r}') \
  || { echo "The ledger could not be read. No start." | tee -a "$GITHUB_STEP_SUMMARY"; exit 1; }
[ -n "$run" ] || exit 0
at=$(gh api "repos/$R/actions/runs/$run" --jq .created_at) || { echo "Run $run could not be read. No start." | tee -a "$GITHUB_STEP_SUMMARY"; exit 1; }
if [ $(( $(date +%s) - $(date -d "$at" +%s) )) -lt 36000 ]; then echo "$1 ran already tonight (run $run)." | tee -a "$GITHUB_STEP_SUMMARY"; exit 1; fi
