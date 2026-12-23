/* The phone's clock is ahead, sets and tags are saved, and the clock is set back while the app stays open. A later read of the sheet must
   show what the sheet holds, not a write from before the clock change. */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
(async () => {
  const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))), h = await open({ token: true, google: S.handler, now: "2026-12-22T09:00:00Z", hash: "#train" }); await h.page.waitForTimeout(2500);
  const i = await h.ev("rows.findIndex(x => x.week === 2 && x.day === 'D1' && !loggedSets(x))"), r = await h.ev(`rows[${i}].r`), clock = t => h.page.clock.setSystemTime(new Date(t));
  const idle = async () => { for (let k = 0; k < 60 && await h.ev("queue.length"); k++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(300); };
  const name = async on => { await h.ev(`setMods(rows.find(x => x.r === ${r}), ${JSON.stringify(on)})`); await idle(); };
  const save = async (load, reps) => { await h.ev(`(x => { x.load = "${load}"; x.s[0].load = "${load}"; x.s[0].reps = "${reps}"; x.s[0].rir = "1"; return writeLog(x, "sets"); })(rows.find(x => x.r === ${r}))`); await idle(); };
  await clock("2026-12-22T11:00:00Z"); await name(["SH"]); await save(60, 8);
  await clock("2026-12-22T09:05:00Z"); await name(["RP"]); await save(70, 10);
  const sheet = () => [S.get("Log", r)[2], S.get("Log", r)[7], S.get("Log", r)[8]].join(" | "), phone = () => h.ev(`[D.log[${r} - 5][2], D.log[${r} - 5][7], D.log[${r} - 5][8]].join(" | ")`);
  const before = [sheet(), await phone()]; await h.ev("lastWrite = 0; loadAll()"); await h.page.waitForTimeout(1200); const after = [sheet(), await phone()];
  check("before the read: phone and sheet are the same", before[0] === before[1] && /\[RP\] \| 70 \| 10$/.test(before[0]), before);
  check("after the read: the phone shows the last save, not the one from before the clock change", after[0] === after[1] && after[0] === before[0], after);
  await h.ev(`(x => { x.notes = "felt fine"; return writeLog(x, "all"); })(rows.find(x => x.r === ${r}))`); await idle();
  check("the next save of the row keeps the last load and reps in the sheet", sheet() === before[0], sheet());

  const slowRead = () => h.ev("(() => { const g = getRanges; let n = 0; getRanges = async function (r) { const v = await g.apply(this, arguments); if (!n++) await new Promise(z => setTimeout(z, 2500)); return v; }; window.readBack = () => { getRanges = g; }; lastWrite = 0; window.reading = loadAll(); })(); 1");
  await clock("2026-12-22T11:00:00Z"); await slowRead(); await h.page.waitForTimeout(400); await save(80, 6); await clock("2026-12-22T10:59:30Z"); await h.ev("reading.then(() => 1)"); await h.ev("readBack(); 1");
  check("clock set back while a read is on its way: the set saved in that time stays on the phone", /\| 80 \| 6$/.test(sheet()) && await phone() === sheet(), [sheet(), await phone()]);
  await clock("2026-12-22T11:00:00Z"); await save(60, 8); await clock("2026-12-22T10:57:00Z"); await save(70, 10); await clock("2026-12-22T10:59:58Z"); await slowRead(); await h.page.waitForTimeout(300); await clock("2026-12-22T11:00:04Z"); await h.ev("reading.then(() => 1)"); await h.ev("readBack(); 1");
  check("the old time passes during a read: the last save stays", /\| 70 \| 10$/.test(sheet()) && await phone() === sheet(), [sheet(), await phone()]);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})().catch(e => { console.log("CRASH", e); process.exit(1); });
