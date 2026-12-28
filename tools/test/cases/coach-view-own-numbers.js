// Coach view: the sheet is the lifter's and the settings are the coach's. The numbers of the two must not mix
const { open, check, until, rested } = require("../lib.js"), fs = require("fs"), path = require("path");
const { FakeSheet } = require("../monkey-sheet.js"), seed = () => JSON.parse(fs.readFileSync(path.join(__dirname, "../seed.json")));
(async () => {
  const ID = "1LIFTERsheet_abcdefghijklmnopqrstuvwxyz01234", own = new FakeSheet(seed()), l = seed();
  l.targets.find(v => String(v[0]).trim() === "Calorie target, now")[1] = "2900"; const other = new FakeSheet(l);
  for (const t of ["Log", "Daily", "Program"]) { const g = other.add("Block 1 " + t); for (const [k, v] of other.tabs.get(t).cells) g.cells.set(k, v); }
  other.write("Block 1 Daily!A6", [["2026-10-01"]], "RAW"); other.write("Block 1 Log!H5:J5", [["200", "5", "1"]], "RAW");
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { nutri: "auto", height: "183", dob: "1986-01-01", sex: "m", goals: ["fatloss"], weight: 95 },
    google: (route, u) => { const q = route.request(), id = (/(?:spreadsheets|files)\/([-\w]+)/.exec(q.url()) || [])[1]; if (!/googleapis\.com$/.test(u.hostname)) return route.abort();
      const r = (id === ID ? other : own).handle(q.method(), q.url(), q.postData()); return r ? route.fulfill({ status: r.status, contentType: "application/json", body: JSON.stringify(r.body) }) : route.abort(); } });
  await rested(h);
  await h.ev(`(ls.set("gl.cview", { id: "${ID}", name: "Lifter", who: "Lifter", at: Date.now() }), cvReload().then(() => 1))`);
  check("coach view opens the lifter's sheet with its earlier block", await until(h, `cvSid() === "${ID}" && D && D.hist && D.hist.length === 1`, 15000)); await h.page.waitForTimeout(1500);
  const cell = () => other.read("Targets!A1:B40").find(r => /Calorie target, now/.test(r[0]))[1];
  check("the calorie target is the lifter's own, on the screen and in the sheet", +await h.ev("tgt('Calorie target, now')") === 2900 && +cell() === 2900, [await h.ev("tgt('Calorie target, now')"), cell()]);
  await h.ev("cvExit().then(() => 1)"); await until(h, "!CV() && D && D.sid === cvSid()", 15000); await h.page.waitForTimeout(3000);
  const v = await h.ev("[(D.hist || []).length, hrows.length, ((ls.get('gl.cache', {}) || {}).hist || []).length]");
  check("back in the own sheet no earlier block of the lifter stays", v + "" === "0,0,0", v);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
