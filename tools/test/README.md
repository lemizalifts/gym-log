# Test harness

Runs the app in a headless browser with no Google sign-in and no real sheet.

1. `python3 tools/test/make-seed.py` builds `seed.json` (a new block, made from `template.json`). Run it again when `template.json` changes.
2. `node tools/test/smoke.js` opens every page, logs one set and reports page errors.

Needs Node with Playwright (`require("playwright")`) and Chromium.

To test a change, copy `smoke.js` and use `open()` from `lib.js`. The options and the returned tools are described at the top of `lib.js`. Three things to know:
- `ev("code")` runs inside the app's own scope, so a test can call the app's functions and read its data.
- `mut` changes the seed before the app starts (for example, a logged week 1 so the coach has history).
- Click by script (`logSet`, or `el.click()` in `page.evaluate`). A mouse click on a Train card can land on the header or the tab bar.
