#!/usr/bin/env bash
# Spending plan for the Claude jobs. Ledger: spend.csv on the ci-spend branch (date,job,model,usd,run).
# The plan counts from START (the day the $200 credits began) and holds for one month of credits. When new credits
# are bought, set START to that day and the plan starts again.
#   check        sets skip=true when this run could pass the job's share (CAP), its day share (DAY, if set) or
#                the whole plan (PLAN_USD), or when the ledger cannot be read (other than "not made yet")
#   record LINES adds the ledger lines (each ending in ;). Run only by spend-record.yml, which holds the write token.
set -u
START=2026-12-20
PLAN_USD=185   # the Console limit is 190 and the credits are 200: the rest is room for estimate error
B=ci-spend; F=spend.csv; T=$(date -u +%F)
sum() { awk -F, -v s="$START" -v j="${1:-}" -v d="${2:-}" '$1>=s && $1 ~ /^2/ && (j=="" || $2==j) && (d=="" || $1==d) {t+=$4} END {printf "%.2f", t+0}'; }
case "$1" in
check)
  if cur=$(gh api "repos/$R/contents/$F?ref=$B" 2>/tmp/spend-err); then csv=$(printf '%s' "$cur" | jq -r '.content // empty' | base64 -d 2>/dev/null || true)
  elif grep -q '404' /tmp/spend-err; then csv=""
  else echo "skip=true" >> "$GITHUB_OUTPUT"; echo "Spending plan: the ledger could not be read ($(head -c 200 /tmp/spend-err)). Skipped to be safe." | tee -a "$GITHUB_STEP_SUMMARY"; exit 0; fi
  job=$(printf '%s\n' "$csv" | sum "$JOB"); all=$(printf '%s\n' "$csv" | sum); day=$(printf '%s\n' "$csv" | sum "$JOB" "$T")
  skip=$(awk -v j="$job" -v a="$all" -v d="$day" -v r="$RUN" -v c="$CAP" -v dc="${DAY:-}" -v p="$PLAN_USD" \
    'BEGIN {print (j+r>c || a+r>p || (dc!="" && d+r>dc)) ? "true" : "false"}')
  echo "skip=$skip" >> "$GITHUB_OUTPUT"
  echo "Spending plan since $START: $JOB \$$job of \$$CAP${DAY:+ (today \$$day of \$$DAY)}, all jobs \$$all of \$$PLAN_USD. This run may use \$$RUN.$([ "$skip" = true ] && echo ' Skipped: over the plan.')" | tee -a "$GITHUB_STEP_SUMMARY" ;;
record)
  add=$(printf '%s' "${2:-}" | tr ';' '\n' | grep -E '^20[0-9-]+,[a-z-]+,[a-z0-9.-]+,[0-9.]+,[0-9]+$' || true)
  [ -n "$add" ] || exit 0
  gh api "repos/$R/git/ref/heads/$B" >/dev/null 2>&1 || gh api "repos/$R/git/refs" -f ref="refs/heads/$B" -f sha="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" >/dev/null
  for i in 1 2 3 4 5; do   # two runs can write at once: read again and retry on a clash
    cur=$(gh api "repos/$R/contents/$F?ref=$B" 2>/dev/null || true); sha=$(printf '%s' "$cur" | jq -r '.sha // empty' 2>/dev/null)
    old=$(printf '%s' "$cur" | jq -r '.content // empty' 2>/dev/null | base64 -d 2>/dev/null || true)
    [ -z "$old" ] && old="date,job,model,usd,run"
    new=$(printf '%s\n%s\n' "$old" "$add" | base64 -w0)
    if gh api -X PUT "repos/$R/contents/$F" -f branch="$B" -f message="spend: $(printf '%s' "$add" | cut -d, -f2,4 | tr '\n' ' ')" -f content="$new" ${sha:+-f sha="$sha"} >/dev/null; then exit 0; fi
    sleep $((i * 3))
  done
  echo "::warning::Could not write the spending ledger." ;;
esac
