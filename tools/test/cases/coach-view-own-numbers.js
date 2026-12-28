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
  // the read of the own Cardio tab and earlier blocks is slow, and the coach opens the lifter's sheet meanwhile
  own.add("Cardio"); own.write("Cardio!A1:K2", [["Date"], ["2026-12-20", "Run", "30"]], "RAW"); const g = own.add("Block 1 Log"); for (const [k, v] of own.tabs.get("Log").cells) g.cells.set(k, v); own.write("Block 1 Log!H5:J5", [["77", "5", "1"]], "RAW"); own.add("Block 1 Daily"); own.write("Block 1 Daily!A6", [["2026-10-01"]], "RAW");
  await h.ev(`(window.fetch = (f => (u, ...a) => { const s = decodeURIComponent(String(u.url || u)); return !s.includes("${ID}") && /Cardio!|Block 1/.test(s) ? new Promise(r => setTimeout(() => r(f(u, ...a)), 3000)) : f(u, ...a); })(window.fetch), delete D.cardio, delete D.hist, loadCardio(), loadBlocks(true), 1)`);
  await h.ev(`(ls.set("gl.cview", { id: "${ID}", name: "Lifter", who: "Lifter", at: Date.now() }), cvReload().then(() => 1))`);
  check("coach view opens the lifter's sheet with its earlier block", await until(h, `cvSid() === "${ID}" && D && D.hist && D.hist.length === 1`, 15000)); await h.page.waitForTimeout(4500);
  const mix = await h.ev("[JSON.stringify(D.cardio || []).includes('2026-12-20'), (D.hist || []).map(b => JSON.stringify(b.log[0]).includes('77'))]");
  check("a slow answer from the own sheet does not land in the lifter's data", mix + "" === "false,false", mix);
  const cell = () => other.read("Targets!A1:B40").find(r => /Calorie target, now/.test(r[0]))[1];
  check("the calorie target is the lifter's own, on the screen and in the sheet", +await h.ev("tgt('Calorie target, now')") === 2900 && +cell() === 2900, [await h.ev("tgt('Calorie target, now')"), cell()]);
  const cw = await h.ev("(() => { const a = JSON.stringify([settings.weight, settings.bwLast]); setTodayWeight(60); return [a, JSON.stringify([settings.weight, settings.bwLast])]; })()");
  check("a weight typed in coach view is not the coach's own", cw[0] === cw[1], cw);
  await h.ev("cvExit().then(() => 1)"); await until(h, "!CV() && D && D.sid === cvSid()", 15000); await until(h, "(D.hist || []).length", 12000); await h.page.waitForTimeout(500);
  const v = await h.ev("[(D.hist || []).length, hrows.length, ((ls.get('gl.cache', {}) || {}).hist || []).length]");
  const mine = await h.ev("(D.hist || []).map(b => JSON.stringify(b.log[0]).includes('77'))");
  check("back in the own sheet the own earlier block is there, not the one of the lifter", v + "" === "1," + v[1] + ",1" && mine + "" === "true", [v, mine]);
  await h.ev("(D.hist = [], Promise.all([loadBlocks(true), loadBlocks(true)]).then(() => 1))"); const ns = await h.ev("D.hist.map(b => b.n)");
  check("two slow reads store an earlier block once", ns + "" === "1", ns);
  // own sheet, then the lifter while the tab names are read, then the own sheet again: the read of the block went to the lifter's sheet
  const aba = await h.ev(`(async () => { const f = window.fetch, me = ls.get("gl.cview", null), w = ms => new Promise(r => setTimeout(r, ms)); D.hist = []; layoutP = null; window.fetch = async (u, ...a) => { const s = decodeURIComponent(String(u.url || u)), r = await f(u, ...a); if (!s.includes("${ID}") && !/Block 1|values/.test(s)) await w(600); if (s.includes("${ID}")) await w(1500); return r; };
    const p = loadBlocks(true); await w(200); ls.set("gl.cview", { id: "${ID}", name: "Lifter", who: "Lifter", at: Date.now() }); const there = cvSid() === "${ID}"; await w(1000); ls.del("gl.cview"); await p; window.fetch = f; return [there, CV() ? 1 : 0, D.hist.filter(b => JSON.stringify(b.log[0]).includes("200")).length]; })()`);
  check("own sheet, lifter, own sheet: the lifter's block does not stay in the own data", aba + "" === "true,0,0", aba);
  // the data on the screen is of another sheet than the one in the settings (left coach view offline): one read, no endless repeat
  const reads = await h.ev(`(async () => { let n = 0; const f = window.fetch, sid = D.sid; window.fetch = (u, ...a) => { if (/Cardio!/.test(decodeURIComponent(String(u.url || u)))) n++; return f(u, ...a); }; D.sid = "${ID}"; loadCardio(); await new Promise(r => setTimeout(r, 9000)); window.fetch = f; D.sid = sid; return n; })()`);
  check("a mismatch of sheets does not repeat the read without end", reads <= 2, reads);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
