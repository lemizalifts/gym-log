/* SH17, cases from the code review: a save that starts while an older save of the same row still waits, and a PC edit
   of the row that the re-read brings in.
   uw-rev : the old save waits for its U:W read; the sheet is read again; the next set is saved; the new save's read answers first
   uw-fwd : the same, the old save's read answers first
   ad     : the old save waits for its row read (mergeRemote); the sheet is read again; the next set is saved
   pc     : the old save waits; a PC types a note, a set and 5 planned sets on the row; the sheet is read again */
const { open, logSet, check } = require("../lib.js"), F = require("../fakesheet.js");
const seed = () => JSON.parse(JSON.stringify(require("../seed.json"))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(50); } return false; };
async function run(CASE) {
  const S = F.make(seed()), held = { uw: [], ad: [] }, on = { uw: false, ad: false };
  // a slow answer: the sheet is read when the request arrives, the answer reaches the phone later
  const slow = async (rt, u, k) => { let saved = null; const cap = { request: () => rt.request(), fulfill: a => { saved = a; }, abort: () => { saved = null; } };
    S.handler(cap, u); await new Promise(ok => held[k].push(ok)); try { saved ? await rt.fulfill(saved) : await rt.abort(); } catch (_) {} };
  const g = async (rt, u) => {
    if (rt.request().method() === "GET") { const q = decodeURIComponent(String(u));
      if (on.uw && /Log!U\d+:W\d+/.test(q)) return slow(rt, u, "uw");
      if (on.ad && /Log!AD\d+:AH\d+/.test(q)) return slow(rt, u, "ad"); }
    try { await S.handler(rt, u); } catch (_) {} };
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, google: g });
  await until(() => S.reads.some(r => r.includes("Log!A5:AV700"))); await wait(1500);
  const i = (await h.ev('[...document.querySelectorAll(".card[data-i]")].map(c=>+c.dataset.i)'))[0], r = await h.ev(`rows[${i}].r`), name = await h.ev(`rows[${i}].name`), t = S.tabs.Log;
  const idx = () => h.ev(`rows.findIndex(x=>x.week===2&&x.day==="D1"&&x.name===${JSON.stringify(name)})`), idle = () => until(() => h.ev("!queue.length&&!flushing"), 8000);
  const reread = async () => { await h.ev(`rows[${await idx()}].__old=1`); h.ev("refresh(false)"); const ok = await until(async () => !(await h.ev(`rows[${await idx()}].__old`)), 8000); await wait(300); return ok; };
  await logSet(h, i, 0, 12, 2, 40); await idle(); await wait(800);
  let want = "12,11,10";
  if (CASE === "uw-rev" || CASE === "uw-fwd") {
    on.uw = true;
    await logSet(h, await idx(), 1, 11, 2, 40); check("old save waits for its U:W read", await until(() => held.uw.length === 1, 5000));
    check("sheet read again: rows holds a new object", await reread());
    await logSet(h, await idx(), 2, 10, 2, 40); check("new save waits for its U:W read", await until(() => held.uw.length === 2, 5000));
    const order = CASE === "uw-rev" ? [1, 0] : [0, 1];
    held.uw[order[0]](); await wait(700); held.uw[order[1]](); await wait(700);
  } else if (CASE === "ad") {
    on.ad = true;
    await logSet(h, await idx(), 1, 11, 2, 40); check("old save waits for its row read", await until(() => held.ad.length === 1, 5000));
    check("sheet read again: rows holds a new object", await reread());
    await logSet(h, await idx(), 2, 10, 2, 40); check("new save waits for its row read", await until(() => held.ad.length === 2, 5000));
    held.ad[0](); await wait(700); on.ad = false; held.ad[1](); await wait(700);
  } else if (CASE === "pc") {
    on.uw = true; want = "12,11,9";
    await logSet(h, await idx(), 1, 11, 2, 40); check("old save waits for its U:W read", await until(() => held.uw.length === 1, 5000));
    S.set("Log", r, 19, "PC note"); S.set("Log", r, 12, "9"); S.set("Log", r, 13, "2"); S.set("Log", r, 3, "5");   // on the PC: a note, set 3, and 5 planned sets
    check("sheet read again: rows holds a new object", await reread());
    // the phone shows", JSON.stringify(await h.ev(`(x=>({s:x.s.map(s=>s.reps).slice(0,3).join(),notes:x.notes,sets:x.setsBase??x.sets}))(rows[${await idx()}])`)));
    held.uw[0](); await wait(900);
  }
  on.uw = on.ad = false; [...held.uw, ...held.ad].forEach(f => f()); await idle(); await wait(1500);
  const row = t.rows.find(x => x && x[0] === "2" && x[1] === "D1" && x[2] === name) || [];
  const shown = await h.ev(`(x=>({s:x.s.map(s=>s.reps).slice(0,3).join(),notes:x.notes,sets:x.setsBase??x.sets}))(rows[${await idx()}])`);
  const dom = await h.ev(`[...document.querySelectorAll('.card[data-i="${await idx()}"] [data-a=reps]')].slice(0,3).map(e=>e.value).join()`);
  const cache = await h.ev(`(v=>[v[8],v[10],v[12]].join())(D.log[rows[${await idx()}].r-5])`);
  check(`${CASE}: the sheet has every set`, [row[8], row[10], row[12]].join() === want, [row[8], row[10], row[12]].join());
  check(`${CASE}: the phone's row has every set`, shown.s === want, shown);
  check(`${CASE}: the card on screen has every set`, dom === want, dom);
  check(`${CASE}: the phone's cache has every set`, cache === want, cache);
  if (CASE === "pc") { check("pc: the phone's row has the PC's note", shown.notes === "PC note", shown.notes); check("pc: the phone's row has the PC's 5 planned sets", String(shown.sets) === "5", shown.sets);
    // the next thing the lifter does on the card: a flag (writes Flag and Notes)
    await h.ev(`(x=>{x.flag="S";writeLog(x,"flags")})(rows[${await idx()}])`); await idle(); await wait(500);
    const row2 = t.rows.find(x => x && x[0] === "2" && x[1] === "D1" && x[2] === name) || [];
    check("pc: after the lifter's next flag the sheet still has the PC's note", row2[19] === "PC note", row2[19]);
    const n4 = await h.ev(`document.querySelectorAll('.card[data-i="${await idx()}"] [data-a=reps]').length`); check("pc: the card has a box for set 4 (the PC planned 5 sets)", n4 >= 4, n4);
    if (n4 >= 4) await logSet(h, await idx(), 3, 8, 2, 40); else await h.ev(`(x=>{x.s[3]={reps:"8",rir:"2",load:"40",part:"",side:"",v:"",split:""};writeLog(x,"sets")})(rows[${await idx()}])`); await idle(); await wait(800);
    const row3 = t.rows.find(x => x && x[0] === "2" && x[1] === "D1" && x[2] === name) || [];
    check("pc: after the lifter's next set the sheet still has the PC's set 3", [row3[8], row3[10], row3[12], row3[14]].join() === "12,11,9,8", [row3[8], row3[10], row3[12], row3[14]].join()); }
  //, JSON.stringify(await h.ev(`($("banner")||{}).textContent||""`)));
  check(`${CASE}: no page errors`, !h.errs.length, h.errs.join(" | ")); await h.browser.close();
}
(async () => { for (const c of ["uw-rev", "uw-fwd", "ad", "pc"]) await run(c); })();
