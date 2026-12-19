# Running Gym Nut without its owner (SC27)

This page tells a helper how to build, test, release and fix the app. Keep it short and correct: change it in the same pull request as the thing it describes.

## What the app is

- A web app with no build step and no server. GitHub Pages serves this repository from `main` at https://lemizalifts.github.io/gym-log/ (the only official address).
- Each person's data is in their own Google Sheet. The app signs in with Google (Sheets, and Drive only for the files a person picks or the app made). The repository holds code only.
- Main files: `app.js` (the app), `app.css` and `desktop.css` (phone and PC layout), `index.html`, `sw.js` (offline cache), `config.js` (public Google client id, Picker key, feedback form, version). `rules.js`, `comp.js` and `standards.js` are made by the scripts in `tools/`: do not edit them by hand. `SHEET.md` lists every sheet column. `README.md` lists the features and the rules for `LAYOUT_V` and `COACH_V`.

## Run it on your computer

1. Serve the folder over http, for example `python3 -m http.server 8000`, and open http://localhost:8000/.
2. Google sign-in works only on the official address. To try a screen without a sheet, use the test harness below; it fills the app from `tools/test/seed.json`.

## Test

1. Install Node 22 and Playwright with Chromium.
2. `python3 tools/test/make-seed.py` (again whenever `template.json` changes).
3. `node tools/test/all.js` runs every file in `tools/test/cases/`. `node tools/test/all.js word` runs only the files whose name holds that word. `JOBS=4` runs files at the same time; `SHARD=1/2` runs half of them.
4. A new feature gets its own file in `tools/test/cases/`. `tools/test/friends.js` opens the app as friends' phones (own sheet, no wearable, short plans). Pass `vp: [1440, 900]` to `open()` to test the PC layout as well as the phone.
5. Never change or skip a test to make it pass.

## Release

1. Every change goes through a pull request to `main`. The Tests workflow runs the suite, the secret scan (gitleaks), the coach replay report, the accessibility check and the speed budget.
2. A merge to `main` runs the Deploy workflow: tests (skipped when the same files already passed on the pull request), comments removed from `app.js`, then GitHub Pages.
3. Do not edit the version lines or `PATCH_NOTES` by hand. A change users can see adds `notes-next/<branch>.txt` with one short sentence. On merge, the Deploy workflow runs `tools/stamp.js`, which sets the next version, adds the notes and commits to `main` (see `notes-next/README.md`).
4. A change that moves or adds sheet columns raises `LAYOUT_V`. A change to the coach's advice raises `COACH_V` and wraps the new rule in `ruleOn(N)`, so a block that has started keeps its old advice.

## When something breaks

- One feature is broken on every phone: add its name to `off` in `switches.json` and merge. Phones read it on their next open. Names are listed in the comment above `featOn` in `app.js` (effects, settingsSync, practice, enjoy, sheetCheck, techTree, evidence).
- A release is broken: Actions > Rollback > Run workflow, type the last good version (for example 1.216.0). That version is live again in about 2 minutes. `main` does not change, so fix it there next.
- A branch needs a real try before it merges: Actions > Preview > Run workflow with the branch name. It is served at /gym-log/preview/.
- Friends' feedback arrives in the owner's Google Form and the Feedback tab of the owner's sheet.

## Accounts a helper needs from the owner

- GitHub: write access to this repository.
- Google Cloud: the project that holds the OAuth client and the Picker key has a second owner account (BS56). Sign-in addresses (authorised redirect URIs) and the Sheets API quota are set there.
- No other service is used. There are no paid accounts and no secrets in this repository.

## Licence

None on purpose: all rights are reserved by the owner (see `README.md`). Third-party code keeps its own licence (see `THIRD_PARTY_NOTICES.md`).
