# Pull request rules

Kyle set these rules on 22 Dec 2026, after one day of bug hunts found more than 100 bugs, and changed rule 5 on 26 Dec. They hold for every person and every Claude thread that changes this repo.

1. At most 5 app pull requests are open at a time, with one owner per area of the app. Finish, merge or close one before you open a sixth.
2. No pull request merges without a VERIFIED grade from a separate reviewer, who did not build it, at its current head commit. This holds also when Kyle said yes to the change, and for a safe fix. A new commit, or a merge of main that had a conflict, needs a new grade.
3. The `test` and `break-it` checks must be green. `test` runs every file in `tools/test/cases`, which includes the friend profiles, the silly-input cases and the fake-sheet sync cases. `break-it` runs a monkey sample over all 9 app areas and a year-run sample of 4 lifters (see `tools/test/README.md`). A break-it failure that main has too shows as a warning, not a red check; open an issue for it. `break-it` runs only on a pull request with the label `verified`, which starts the check and is not a grade; each later push to a labelled PR runs it again. For a merge, `break-it` must show `success` on the exact head: `skipped` or no run is not green.
4. A new feature gets a break-it pass before it merges: run the monkey on each area it touches (`AREA=<area> node tools/test/monkey.js <seed> 200`) and the year sample (`node tools/test/break-it.js year 1/1`), try silly input in every new box, and open it as a friend profile at 320 px and on a PC. Each bug found gets a case in `tools/test/cases` that fails before the fix.
5. A pull request merges without a new question to Kyle, day or night, only in one of these two cases. In both, the checks are green and a separate review graded the exact head that merges VERIFIED.
   - Safe fix: it is a bug fix; a test fails on main and passes on the fix; and it changes no look, no sheet layout and no saved data. One exception (Kyle, 27 Dec): a fix that only makes new entries save correctly is also safe, if old entries and the sheet layout stay as they are; the lock still holds it, and the lead merges it by hand. One list a day gives each safe fix that merged, its version and how to undo it.
   - Kyle said yes to the change, the result is what he said yes to, and he has not chosen something else since. If it changes saved data or the sheet layout, he says yes to the finished version, just before the merge.

   For every other pull request, and when you are not sure, ask Kyle before the merge.

6. A tested and reviewed pull request merges by itself (`.github/workflows/merge.yml`, rules in `tools/merge-gate.js`). It needs:
   - `test`, `secrets`, `coach-replay` and `break-it` green on the exact head;
   - a comment that only gives the reviewer's result and starts with `REVIEW <full sha of the head> VERIFIED data:no sheet:no look:no` (or `look:yes`); a review with a fault is `REVIEW <full sha> CONCERN`, and it must be the newest comment of our account: any later comment stops the merge until a new review;
   - in the pull request text, on a line of its own, `Kyle's yes: <link>` or `Safe fix: tools/test/cases/<file>.js`;
   - for a code change, the proof of the four stacks (`tools/stacks.js`; the method is `00-GLOBAL-GOVERNANCE/standards/four-stacks.md` in the-company), also for a merge by hand, because the release stops without it. A revert needs none: title `Revert "..."` and the line `Reverts #N` in its text. Else:
     - in the pull request text, on one line: `Stacks: astack <notes read, new fact or none> | mstack <the test, red then green> | pstack+ponytail loaded <2026-12-28T10:00Z>, first edit <2026-12-28T10:05Z>, <playbook and smallest choice> | gstack in the review`;
     - loaded after the first edit: say so with the true times and `Loaded late: <reason>`; the review compares the change with both files and says `Loaded late: agreed, <reason>`;
     - in the review, each on a line of its own: `pstack: safe because <the one fact>; proof: <the run and its result>` and `gstack: <N> findings, 0 open. The Stacks line is true.`;
     - the check `red-green` green when a root `.js` file changed: a test that you add or edit fails on the old code and passes on the new code. When no test can fail first, the pull request says `No red test: <reason>` and the review says `No red test: agreed, <reason>`;
     - a change to `.github/` or `tools/stacks.js`: the review says `Rules change: agreed, <reason>`.

   The lock holds a change to code that writes saved data or the sheet, and a change to these rules. It cannot see each number that the app saves later, so the reviewer writes `data:yes` or `sheet:yes` when the change alters what is saved. The lead looks at a held change and merges it by hand; saved data and the sheet layout only after Kyle's own yes to the finished version, except the new-entries fix in rule 5. The label `hold` stops one pull request. An open issue with the label `merge-stop` stops them all.

## How much to test and check

Rules 1 to 6 stay as they are, the break-it pass of rule 4 too.

- A normal change: run the tests of the changed code once. GitHub runs all the others. Do not repeat a test that passed on the same version. Repeat and widen the tests only for a change with high risk: saved data, the sheet, sign-in, security, the release and deploy files, what can stop the app for everyone, or numbers that the coach gives.
- Stay inside the task. Do not repair another fault that you see: list it in the pull request text, and another person or thread takes it. A possible security hole never goes in public text: tell the lead in private.
- At most two review rounds to improve a normal change. Then the reviewer lists what is still weak. High risk has no limit. A new commit always gets its new grade (rule 2), on the difference only, and a fault that makes the grade CONCERN still stops the merge.

## Weekly cleanup

Once a week the app gets one cleanup, with the `clean-up-code` workflow of the-company. Kyle says yes to it with one card. It holds no fix and no feature.

## Before a push

One push costs about 55 machine-minutes on GitHub, and 20 machines are shared by every pull request.

- Run `node tools/check-push.js` first. It takes about 1 to 2 minutes and finds syntax errors, version-line and layout faults, and failures in the test files you changed.
- Run `node tools/check-branch.js` before the review, and `node tools/check-branch.js <pull request> --merge` just before the merge. It takes under 10 seconds. STOP means do not go on. ASK means that Kyle must have said yes to that line; for the new-entries fix in rule 5, his yes of 27 Dec counts.
- Push unfinished work as a draft. A draft runs only the secret scan, and its `test` check shows as skipped, which is not green. "Ready for review" starts the full run.
- Do not merge main into a branch unless there is a conflict or the merge queue asks for it.
- Do not edit `tools/test/times-auto.json`. Deploy writes it.

## A joined group of pull requests

The merge queue can test 3 or 4 pull requests together. The branch `batch/<n>` starts from main and takes each pull request with `git merge --no-ff -m "<that pull request's title>"`, with no hand edit. The batch pull request is titled `batch: <numbers>`.

The merge rule: every member is graded VERIFIED at its exact head; the batch pull request has its own Stacks line and review of the batch head, because the release asks for them; the batch head has `test` and `break-it` = success; it holds main plus those merges and no other commit; main has not moved since. Merge it with "Create a merge commit", never a squash. To undo one member, revert its merge commit: `git revert -m 1 <commit>`.
