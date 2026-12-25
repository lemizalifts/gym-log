/* Build the friend preview: the live app's own files + fake friend profiles, as one folder to publish as an artifact.
   The profiles come from tools/test/friends.js and are made by the app itself in the test harness (real onboarding,
   real plan import); their phone storage is copied into data.js. Run from the repo root:
     node tools/preview/build.js <out dir>
   Then publish <out dir> (index.html = the profile picker, app/ = the app). */
const { open } = require("../test/lib.js"), F = require("../test/friends.js"), fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const REPO = path.resolve(__dirname, "..", ".."), OUT = path.resolve(process.argv[2] || "/tmp/gn-preview");
const PICK = { "new-visitor": "Brand-new visitor: sign in, sheet, setup, Today", "friend-setup": "New friend, before setup (the setup pages)", "owner": "Kyle's set-up, fake data (to compare)", "new-friend": "New friend, day 1", "friend-3wk": "Friend, 3 weeks in, no wearable", "friend-excel": "Friend with their own 3-day plan (from Excel)", "friend-no-block": "Friend who has not set a start date", "friend-signed-out": "Friend whose Google sign-in ran out" };
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, "app"), { recursive: true });
  const ver = (fs.readFileSync(path.join(REPO, "config.js"), "utf8").match(/version: "([^"]+)"/) || [])[1];
  for (const f of execSync("git ls-files", { cwd: REPO }).toString().split("\n").filter(f => f && !/^(tools\/|\.|.*\.md$)/.test(f))) {
    fs.mkdirSync(path.dirname(path.join(OUT, "app", f)), { recursive: true }); fs.copyFileSync(path.join(REPO, f), path.join(OUT, "app", f)); }
  let html = fs.readFileSync(path.join(OUT, "app", "index.html"), "utf8").replace(/\?v=[\d.]+/g, "");
  if (!html.includes('<script src="config.js" defer>')) throw new Error("index.html: the config.js line changed, so the fake data would be missing");
  html = html.replace('<script src="config.js" defer>', '<script src="preview-data.js"></script>\n<script src="preview-shim.js"></script>\n<script src="config.js" defer>');
  fs.writeFileSync(path.join(OUT, "app", "index.html"), html);
  fs.copyFileSync(path.join(__dirname, "shim.js"), path.join(OUT, "app", "preview-shim.js"));
  const data = { first: "new-visitor", version: ver, profiles: {}, seed: JSON.parse(fs.readFileSync(path.join(__dirname, "..", "test", "seed.json"), "utf8")) };
  // First profile: a person who has never opened the app. Empty phone, real date, and a fake Google (shim.js) so sign-in,
  // the sheet step and onboarding run the live code from the first screen to Today.
  const NEWV = { name: "new-visitor", note: "never opened the app: empty phone, today's date, a pretend Google account and a new sheet held in memory" };
  data.profiles[NEWV.name] = { label: PICK[NEWV.name], note: NEWV.note, now: null, ls: {}, fake: true };
  // Extra profile for the preview only (not in the tests): a new friend just signed in, so setup shows first.
  const nf = F.PROFILES.find(p => p.name === "new-friend");
  const SETUP = { name: "friend-setup", note: "friend who has just signed in: the app opens on setup, the same pages on a phone and a PC", opt: Object.assign({}, nf.opt), noOnboard: true };
  for (const p of [SETUP, ...F.PROFILES]) {
    const h = await open(p.opt); if (p.opt.ls && !p.noOnboard) await F.onboard(h); if (p.plan) await F.importPlan(h);
    await h.page.waitForTimeout(500);
    const ls = await h.page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^gl\./.test(k)) o[k] = localStorage.getItem(k); } return o; });
    data.profiles[p.name] = { label: PICK[p.name] || p.name, note: p.note, now: p.opt.now, ls };
    console.log(p.name, Object.keys(ls).length, "keys", h.errs.length ? h.errs : ""); await h.browser.close();
  }
  fs.writeFileSync(path.join(OUT, "app", "preview-data.js"), "window.GN_PREVIEW = " + JSON.stringify(data) + ";\n");
  fs.copyFileSync(path.join(__dirname, "index.html"), path.join(OUT, "index.html"));
  fs.writeFileSync(path.join(OUT, "profiles.js"), "window.GN_PROFILES = " + JSON.stringify({ version: ver, list: [NEWV, SETUP, ...F.PROFILES].map(p => ({ id: p.name, label: PICK[p.name] || p.name, note: p.note, now: p.opt ? p.opt.now : null })) }) + ";\n");
  console.log("built", OUT, "app", ver);
})();
