/* SH17: a row is sorted on a PC while sets are saved. The app reads the whole sheet again; a save that waits for its own
   read at that moment held an old row object. Its sets went to the other lift's row, or left the screen. */
const { open, logSet, check } = require("../lib.js"), F = require("../fakesheet.js");
const seed = () => JSON.parse(JSON.stringify(require("../seed.json"))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(50); } return false; };
async function run(label, sameRow) {
  const S = F.make(seed()), hold = { all: null, one: null }, seen = { all: 0, one: 0 };
  const gate = k => new Promise(ok => { const t = setInterval(() => { if (!hold[k]) { clearInterval(t); ok(); } }, 20); });
  const g = async (rt, u) => {
    if (rt.request().method() === "GET") { const q = decodeURIComponent(String(u));
      if (hold.all && q.includes("Log!A5:AV700")) { seen.all++; await gate("all"); }
      else if (hold.one && /Log!AD\d+:AH\d+/.test(q)) { seen.one++; await gate("one"); } }
    try { await S.handler(rt, u); } catch (_) {} };
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, google: g });
  await until(() => S.reads.some(r => r.includes("Log!A5:AV700"))); await wait(1500);
  const i = (await h.ev('[...document.querySelectorAll(".card[data-i]")].map(c=>+c.dataset.i)'))[0], r = await h.ev(`rows[${i}].r`), name = await h.ev(`rows[${i}].name`), t = S.tabs.Log;
  const idx = () => h.ev(`rows.findIndex(x=>x.week===2&&x.day==="D1"&&x.name===${JSON.stringify(name)})`), idle = () => until(() => h.ev("!queue.length&&!flushing"), 8000);
  const other = String(t.rows[r - t.r0 + 1][2]);
  await logSet(h, i, 0, 12, 2, 40); await idle(); await wait(800);
  hold.all = true;
  if (sameRow) h.ev("refresh(false)");   // the whole sheet is read again with no row moved (another phone saved, the app came back to the front)
  else { const a = r - t.r0; [t.rows[a], t.rows[a + 1]] = [t.rows[a + 1], t.rows[a]]; await logSet(h, await idx(), 1, 11, 2, 40); }   // sorted on a PC: this save moves to the new row and asks for the re-read
  await until(() => seen.all > 0, 8000);
  hold.one = true; const k = sameRow ? 1 : 2;
  await logSet(h, await idx(), k, 12 - k, 2, 40); await until(() => seen.one > 0, 3000);   // this save now waits for its own read
  hold.all = null; await until(async () => (await h.ev(`rows[${await idx()}].r`)) === (sameRow ? r : r + 1) && seen.all > 0 && !(await h.ev("typeof loading!=='undefined'&&loading")), 5000); await wait(700);
  hold.one = null; await idle(); await wait(1500);
  const want = sameRow ? "12,11," : "12,11,10", row = t.rows.find(x => x && x[0] === "2" && x[1] === "D1" && x[2] === name) || [], orow = t.rows.find(x => x && x[0] === "2" && x[1] === "D1" && x[2] === other) || [];
  check(`${label}: the sheet has every set on the lift's own row`, [row[8], row[10], row[12]].join() === want, [row[8], row[10], row[12]].join());
  check(`${label}: the other lift's row has no sets`, ![orow[8], orow[10], orow[12]].join("").length, [orow[8], orow[10], orow[12]].join());
  check(`${label}: the phone shows every set on the lift`, (await h.ev(`rows[${await idx()}].s.map(s=>s.reps).slice(0,3).join()`)) === want);
  check(`${label}: the phone shows no sets on the other lift`, (await h.ev(`rows.find(x=>x.week===2&&x.day==="D1"&&x.name===${JSON.stringify(other)}).s.map(s=>s.reps).join("")`)) === "");
  await h.ev("refresh(false)"); await wait(1500);
  check(`${label}: after the next read the phone still shows every set`, (await h.ev(`rows[${await idx()}].s.map(s=>s.reps).slice(0,3).join()`)) === want);
  check(`${label}: no page errors`, !h.errs.length, h.errs.join(" | ")); await h.browser.close();
}
(async () => { await run("row sorted on a PC", false); await run("sheet read again, same row", true); })();
