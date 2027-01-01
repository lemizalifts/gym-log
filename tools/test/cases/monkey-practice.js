/* The monkey's reloadloss check and a practice session: a practice set that goes at a reload is no loss (seed 16, AREA=progress,
   friend-no-block), and a real set that goes is one, also while practice is open. The lost set is planted in a copy of the app. */
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process"), { check } = require("../lib.js");
const REPO = path.resolve(__dirname, "..", "..", ".."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "monkey-practice-"));
// planted: a real set looks saved, but goes neither to the sheet nor to the copy on the phone
const PLANT = [["function enqueue(data, u, ren) {", " if (!PRACTICE) return Promise.resolve(true);"], ["function cacheLog(x, kind) {", " if (!PRACTICE) { const set = ls.set; ls.set = () => {}; try { return PLANTED(x, kind); } finally { ls.set = set; } } return PLANTED(x, kind);\n}\nfunction PLANTED(x, kind) {"]];
// planted too: the copy that holds a real set while it waits for its read (stopKeep) is not made
const LATE = [...PLANT, ["function stopKeep(x, k) {", " return;"]];
const copy = (name, plant) => { const to = path.join(TMP, name); fs.mkdirSync(path.join(to, "tools"), { recursive: true });
  for (const f of fs.readdirSync(REPO)) if (!/^(\.git|tools|app\.js)$/.test(f)) fs.symlinkSync(path.join(REPO, f), path.join(to, f));
  fs.cpSync(path.join(REPO, "tools", "test"), path.join(to, "tools", "test"), { recursive: true });
  let app = fs.readFileSync(path.join(REPO, "app.js"), "utf8"); check(`the planted fault is in the copy (${name})`, plant.every(([at]) => app.includes(at)));
  for (const [at, more] of plant) app = app.replace(at, () => at + more); fs.writeFileSync(path.join(to, "app.js"), app); return to; };
const set = v => [{ k: "type", sig: "INPUT||text|reps|10", v }, { k: "tap", sig: "BUTTON||button|rir|2" }, { k: "tap", sig: "BUTTON||button|save|Save" }];
const wait = Array(5).fill({ k: "media", c: "light", rm: "reduce" });   // about 1 s: a page that just opened draws again, and the monkey then types into nothing
const train = [{ k: "nav", h: "train" }, ...wait], prac = [{ k: "nav", h: "me/practice" }, { k: "tap", sig: "BUTTON||button|pracgo|Start a practice session" }, ...wait], reload = { k: "reload" };
const run = (repo, name, steps) => new Promise(done => { const dir = path.join(TMP, name), file = path.join(TMP, name + ".json");
  fs.writeFileSync(file, JSON.stringify({ seed: 1, profile: "owner", vp: [1440, 3000], onboarded: false, steps }));
  const c = spawn(process.execPath, [path.join(repo, "tools/test/monkey.js"), "--replay", file], { env: { ...process.env, MONKEY_OUT: dir, NO_AUDIT: "1", AREA: "", MODE: "", ...(repo === REPO ? {} : { LIVE_APP: "" }) } });   // the Live check sets LIVE_APP, and lib.js would then give a copy the live app without its planted fault
  let out = ""; c.stdout.on("data", d => { out += d; if (/^replayed/m.test(out)) setTimeout(() => c.kill(), 300); });   // its 30 s freeze timers would hold it open
  c.stderr.on("data", d => out += d);
  c.on("close", () => done(out)); });
(async () => {
  const bad = copy("app", PLANT), bad2 = copy("app2", LATE), lost = /reloadloss/, ran = /^replayed \d+ steps/m;
  const [ok, real, both] = await Promise.all([run(REPO, "ok", [...train, ...set("10"), ...prac, ...set("7"), reload]), run(bad, "real", [...train, ...set("10"), reload]), run(bad, "both", [...train, ...set("10"), ...prac, ...set("7"), reload])]);
  check("a practice set that goes at a reload is not reported", ran.test(ok) && !lost.test(ok), ok);
  check("a lost real set is reported", ran.test(real) && lost.test(real), real);
  check("a lost real set is reported while practice is open", ran.test(both) && lost.test(both) && /"10"/.test(both.split(" vs ")[0]) && !/"7"/.test(both), both);
  const late = [...train, { k: "net", m: "hang" }, ...set("10"), ...prac, ...wait, ...wait, ...wait, ...wait, { k: "net", m: "ok" }, reload];   // practice opens in the 4 s that a save waits for its read
  const [kept, gone, held] = await Promise.all([run(REPO, "kept", late), run(bad2, "gone", late), run(REPO, "held", [...train, { k: "net", m: "hang" }, ...set("10"), ...prac, reload])]);
  check("a real set that still waited when practice opened, and survives, is not reported", ran.test(kept) && !lost.test(kept), kept);
  check("a real set that still waited when practice opened, and goes, is reported", ran.test(gone) && lost.test(gone) && /"10"/.test(gone.split(" vs ")[0]), gone);
  check("a real set that the phone still holds after a reload on a dead line is not reported", ran.test(held) && !lost.test(held), held);
  fs.rmSync(TMP, { recursive: true, force: true });
})();
