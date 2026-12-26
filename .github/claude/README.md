# Claude jobs on the API credits

Paid from Kyle's API credits (Claude Console workspace "gym-log CI", monthly limit $190), not from his Claude plan.
Sign-in is workload identity: no API key is stored. The ids are in `.github/actions/claude/action.yml`.

| # | Job | When | Model | Most per run | Share of the credits | Output |
|---|---|---|---|---|---|---|
| 1, 4 | Persona testers + accessibility and small-screen sweep, then triage (`claude-nightly.yml` qa) | every night | Sonnet 5.5 | $1.50 | $14 | issues labelled `nightly-qa` |
| 2 | Pull request review (`claude-review.yml`) | each PR opens, or label `claude-review` | Sonnet 5.5, then Haiku 5.5 | $0.40 ($0.05) | $30 + $4, at most $4 a day on Sonnet | one comment with findings (none when clean) |
| 3 | Security and dependency audit (`claude-audit.yml`) | once, by hand or label `run-audit` on a PR | Opus 5.5 | $12 | $12 | encrypted `audit-report` |
| 5 | Edge-case and stress scripts (`claude-nightly.yml` fuzz) | Saturday night | Sonnet 5.5 | $4 | $8 | issues labelled `fuzz` |
| 6 | Flaky tests (`claude-nightly.yml` flaky) | Tuesday night | Sonnet 5.5 | $3 | $5 | a fix branch and pull request (merge: CONTRIBUTING.md, rule 5) |
| 12 | Deep feature test (`claude-nightly.yml` deep) | every night (label `run-deep-all` on a PR = every area once) | Sonnet 5.5 | $2 an area | $55 | issues labelled `deep-test`; 2 areas of `.github/claude/deep-areas.md` a night, in turn ($0.70 to $0.96 an area on 25 Dec) |
| 13 | First check of each app pull request (`claude-first-check.yml`) | an app PR opens, or label `first-check` | Opus 5.5 | $5 | $25 | one PR comment for the checkers: steps to see each fault, red/green table, random coach and quick-save tests (no AI), faults with scripts; never a grade |
| 14 | Build one owed item (`claude-build.yml`); queue = open issues by lemizalifts with the label `build` | every hour, one at a time, or label `run-build` on a PR; stops while 8 builds wait for a merge | Opus 5.6, medium effort | $6 | $75, at most $16 a UTC day | branch `claude/build-<issue>` + a comment on the issue; a thread opens the pull request |
| 8 | Live app check (`live-check.yml`) | after each deploy and nightly | none | $0 | $0 | issue labelled `live-check` |
| 11 | Test-failure summary (`claude-ci-summary.yml`) | tests fail on a PR | Haiku 5.5 | $0.03 | $2 | a PR comment |

Timed qa, fuzz, deep and flaky jobs start only from 23:00 to 04:30 London (`night.sh`), so the machines are free by day.
A build uses one machine and opens no pull request, so it also runs by day.

Spending plan: every run is written to `spend.csv` on the `ci-spend` branch, by a separate job (`spend-record.yml`).
A run is skipped when it could pass its job's share or $185 in all, counted from `START` in
`.github/actions/claude/spend.sh`. The error-log check runs as a scheduled thread, not here. The Console limit ($190) is the hard stop.

Safety: Claude jobs get read-only access to the repository. Writes (the ledger, the flaky-fix branch) run in separate
jobs that run none of the files a Claude run could change. Claude is told never to read issue bodies or comments.

Private findings (possible security holes, the audit) are encrypted with `report-cert.pem`. To read one, download the
artifact and run `openssl cms -decrypt -binary -inform DER -in audit.cms -inkey ci-report-key.pem`. The key is in
the project files, "App fixes/_working/ci-report-key/"; it is never committed.

Use it up (Kyle 21 and 23 Dec): the $200 is a promotional credit that ends on 15 Jan 2027 and does not renew, so the plan
aims to spend $185 by 14 Jan. Shares since 26 Dec: build 75, deep 55, first check 25 (its own pull request), review 34,
qa 14, fuzz 8, flaky 5, audit 4 (done), test-failure summary 2. Together 222: some shares will not be used up, and $185 in all stops every job.
