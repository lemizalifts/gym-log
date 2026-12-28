// Me (28 Dec): "Check my sheet" listed columns that it never read, "Export everything" left out the Strength sets,
// and the card at the top moved "Training with Gym Nut since" to the newest block.
const { open, check, rested } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-28T09:00:00", hash: "#me", token: true, sheet: true }); await rested(h); await h.ev("meApiLoad().then(() => 1)");
  const run = () => h.ev("sheetCheck().then(() => JSON.stringify(hcRes))").then(JSON.parse), exp = JSON.parse(await h.ev("hcExpect().then(e => JSON.stringify(e))"));
  for (const [t, row] of [["Log", 4], ["Daily", 5], ["Library", 4], ["Machines", 1], ["Program", 4], ["Weekly Review", 6]]) { const g = h.sheet.tabs.get(t), w = exp[t].map((v, i) => v || h.sheet.read(`${t}!A${row}:CZ${row}`)?.[0]?.[i] || ""); if (g.cols < w.length) g.cols = w.length; h.sheet.write(`${t}!A${row}`, [w], "RAW"); }
  let r = await run(); check("a sheet with every header has no problem", !r.err && r.bad.length === 0, r.bad && r.bad.map(b => b.msg).slice(0, 4));
  h.sheet.write("Program!R4", [["my own text"]], "RAW"); r = await run();
  check("text of the person in a header cell is seen, and Fix does not offer to write there", r.bad.length === 1 && /R4 says "my own text"/.test(r.bad[0].msg) && !r.bad[0].fix, r.bad);
  h.sheet.tabs.get("Daily").cols = 60; await h.ev("(layoutP = null, 1)"); r = await run(); check("a tab with fewer columns is still checked", !r.err && r.bad.some(b => b.t === "Daily" && b.want === "Hunger 1-5"), r);

  const since = () => h.page.evaluate(() => (document.querySelector("#mecard .sub") || {}).textContent), one = await since();
  await h.ev(`(D.hist = [{ n: 1, start: isoOf(start), log: [] }], start = new Date(2027, 1, 22), render(), 1)`); const two = await since();
  check("the card keeps the first month after a new block", /since December 2026/.test(one) && two === one, [one, two]);

  const csv = await h.imp(`(G_.D.str = [["2026-12-28", "Squat", "", "180", "", "good day", "", "140", "5", "", "", "150", "3"], ["2026-12-29", "Paused bench"]], setsCsv())`), l = csv.split("\n").filter(x => /Strength/.test(x));
  check("the export has the Strength sets", l.length === 2 && l[0] === "2026-12-28 00:00:00,Strength,,Squat,1,140,5,,,good day,," && l[1] === "2026-12-28 00:00:00,Strength,,Squat,3,150,3,,,,,", l);
  // the read of the Strength log tab fails: the file must say that its sets are missing, now and at the next export
  const readme = async (f = "README.txt") => { const [dl] = await Promise.all([h.page.waitForEvent("download", { timeout: 20000 }), h.ev("(exportAll(), 1)")]); return require("child_process").execFileSync("unzip", ["-p", await dl.path(), f]).toString(); };
  let cut = true; await h.page.context().route(u => /Strength(%20|\+| )log/.test(u.href), r => cut === "hang" ? 0 : cut ? r.abort() : r.fallback()); await h.ev("(D.str = undefined, 1)");
  const no = [await readme(), await readme()]; check("an export with a failed read says that the Strength sets are missing", no.every(t => /Strength log tab could not be read/.test(t)), no);
  cut = "hang"; const late = await readme().catch(e => String(e)); check("a read that never answers does not stop the export", /Strength log tab could not be read/.test(late), late);
  h.sheet.add("Strength log"); h.sheet.write("Strength log!A1", [await h.ev("[...STR_HEAD]"), ["2026-12-21", "Squat", "", "140", "", "", "", "120", "5"]], "RAW");
  cut = false; await h.ev("refresh(true).then(() => 1)"); const ok = await readme(); check("a good read after a failed one does not say so", !/could not be read/.test(ok), ok);
  const got = await readme("sets-strong-format.csv"); check("and the file has the sets", /2026-12-21 00:00:00,Strength,,Squat,1,120,5/.test(got), got.slice(-200));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
