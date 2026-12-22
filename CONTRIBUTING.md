# Pull request rules

Kyle set these rules on 22 Dec 2026, after one day of bug hunts found more than 100 bugs. They hold for every person and every Claude thread that changes this repo.

1. At most 5 app pull requests are open at a time, with one owner per area of the app. Finish, merge or close one before you open a sixth.
2. No pull request merges without a VERIFIED grade from the fix verifier at its current head commit. This holds on Kyle's own merge card and on the overnight gate. A new commit, or a merge of main that had a conflict, needs a new grade.
3. The `test` and `break-it` checks must be green. `test` runs every file in `tools/test/cases`, which includes the friend profiles, the silly-input cases and the fake-sheet sync cases. `break-it` runs a monkey sample over all 9 app areas and a year-run sample of 4 lifters (see `tools/test/README.md`). A break-it failure that main has too shows as a warning, not a red check; open an issue for it.
4. A new feature gets a break-it pass before its merge card: run the monkey on each area it touches (`AREA=<area> node tools/test/monkey.js <seed> 200`) and the year sample (`node tools/test/break-it.js year 1/1`), try silly input in every new box, and open it as a friend profile at 320 px and on a PC. Each bug found gets a case in `tools/test/cases` that fails before the fix.
5. While Kyle sleeps, a pull request merges without his card only when all of these are true: it is a bug fix; a test fails on main and passes on the fix; the checks are green; the review is done; the verifier graded the head VERIFIED; and it changes no look and no sheet layout. Every other pull request waits for the morning list. Each overnight merge is listed in the morning with the command that undoes it.
