#!/usr/bin/env bash
# First check of a pull request, part 1 (no Claude, no cost): is the bug red before the fix and green with it?
# Use: first-check.sh <head sha> <out folder>. Run from a full clone that has origin/main.
# Makes <out>/fix (the head) and <out>/base (the point where the branch left main, with the head's tools/test laid
# over it, as the checkers do), runs every test file the change adds or edits in both, and writes <out>/redgreen.md.
# Output lines hold file names and counts only: the logs of this public repository are public.
set -u
# The change's own tests run here: they get no GitHub sign-in variables (they could mint a token) and no GitHub token
for v in $(compgen -e | grep -E '^(ACTIONS_|GH_TOKEN|GITHUB_TOKEN|ANTHROPIC_)'); do unset "$v"; done
SHA=$1; OUT=$2; mkdir -p "$OUT/res"
g() { git -c core.hooksPath=/dev/null -c core.fsmonitor=false "$@"; }
BASE=$(g merge-base "$SHA" origin/main) || { echo "no merge base"; exit 1; }
[ "$BASE" = "$(g rev-parse "$SHA")" ] && BASE=$(g rev-parse "$SHA^")   # a head that is already on main
g worktree add -q --detach "$OUT/fix" "$SHA" && g worktree add -q --detach "$OUT/base" "$BASE" || exit 1
rm -rf "$OUT/base/tools/test"; cp -r "$OUT/fix/tools/test" "$OUT/base/tools/test"
# the npm packages (playwright) are installed in the main checkout
[ -d node_modules ] && for d in fix base; do ln -s "$PWD/node_modules" "$OUT/$d/node_modules"; done
g diff --no-renames "$BASE" "$SHA" > "$OUT/pr.diff"
g diff --no-renames --name-only "$BASE" "$SHA" > "$OUT/files.txt"
{ echo "| Test file | Before the fix | With the fix | Reading |"; echo "|---|---|---|---|"; } > "$OUT/redgreen.md"
n=0; red=0; bad=0
for f in $(g diff --no-renames --name-only --diff-filter=AM "$BASE" "$SHA" -- tools/test/cases | grep '\.js$' | head "-${MAX:-12}"); do
  t=$(basename "$f" .js); n=$((n + 1))
  (cd "$OUT/base" && timeout 240 node "$f" > "$OUT/res/$t-base.txt" 2>&1) &
  (cd "$OUT/fix" && timeout 240 node "$f" > "$OUT/res/$t-fix.txt" 2>&1; echo $? > "$OUT/res/$t-fix.rc"); wait
  c() { grep -c "^$1" "$OUT/res/$t-$2.txt"; }
  bp=$(c PASS base); bf=$(c FAIL base); fp=$(c PASS fix); ff=$(c FAIL fix)
  rc=$(cat "$OUT/res/$t-fix.rc")
  if [ "$ff" -gt 0 ] || [ "$fp" -eq 0 ] || [ "$rc" != 0 ]; then r="NOT GREEN with the fix (exit code $rc)"; bad=$((bad + 1))
  elif [ "$bf" -gt 0 ] || [ "$bp" -lt "$fp" ]; then r="red before, green with the fix"
    # one failure can be chance: it must fail again
    (cd "$OUT/base" && timeout 240 node "$f" > "$OUT/res/$t-again.txt" 2>&1)
    if [ "$(c FAIL again)" -gt 0 ] || [ "$(c PASS again)" -lt "$fp" ]; then red=$((red + 1)); else r="red before only once, so it proves nothing"; fi
  else r="passes before the fix too: it proves nothing about this change"; fi
  echo "| $t.js | $bp pass, $bf fail | $fp pass, $ff fail | $r |" >> "$OUT/redgreen.md"
  [ -n "${NOSWEEP:-}" ] && [ "$red" -gt 0 ] && break   # one is enough for the check red-green
done
all=$(g diff --no-renames --name-only --diff-filter=AM "$BASE" "$SHA" -- tools/test/cases | grep -c '\.js$')
[ "$all" -gt "$n" ] && echo "| ($((all - n)) more) | not run | not run | Only the first $n test files were run. |" >> "$OUT/redgreen.md"
[ "$n" -eq 0 ] && echo "| (none) | | | The change adds or edits no test file. |" >> "$OUT/redgreen.md"
echo "tests=$n red=$red notgreen=$bad"
[ -z "${NOSWEEP:-}" ] || exit 0
# the checkers' random tests (about 40 s, no cost)
node "$(dirname "$0")/first-check-sweep.js" "$OUT" || echo "The sweep did not run." > "$OUT/sweep.md"
