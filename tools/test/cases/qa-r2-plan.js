// QA round 2 (19 Dec), plans: typed values a user should not be able to save. Plan > Program > Edit refuses sets, reps and
// RIR outside the limits the app uses (sets 0-5 like the - and + buttons and the Log's 5 set columns, reps as 10 or 8-12, RIR 0-5) with a sentence;
// the Next block / shared plan reader caps sets at 1-5 like the own-tab reader; writePlan keeps negative sets and empty
// names out of the sheet; a plan with more sessions than training days is refused with both numbers; the plan editor
// says "Up to 10 exercises a session." when an 11th is added.
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
// Sheets writes land in the phone cache (the harness has no sheet to read back), as friends.js importPlan does
const cacheWrites = h => h.ev(`(() => { const real = api;
  const put = (tab, r0, c0, vals) => { const k = { Program: "prog", Log: "log", Daily: "daily" }[tab]; if (!k) return; const off = { prog: 5, log: 5, daily: 6 }[k];
    vals.forEach((v, i) => { const row = D[k][r0 - off + i] || (D[k][r0 - off + i] = []); v.forEach((x, j) => { while (row.length <= c0 + j) row.push(""); row[c0 + j] = x === "" || x == null ? "" : String(x); }); }); };
  const col = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  api = async (m, p, b) => { if (m === "GET") return real(m, p, b);
    for (const d of (b && b.data) || []) { const g = /^(\\w+)!([A-Z]+)(\\d+)/.exec(d.range); if (g) put(g[1], +g[3], col(g[2]), d.values); } return {}; };
  loadAll = async () => { ls.set("gl.cache", D); digest(); }; return 1; })()`);

(async () => {
  // 1. Plan > Program > Edit with typed junk (the owner's sheet before the first set of the block, so the editor can add)
  const h = await open({ now: "2026-12-14T09:00:00", token: true, hash: "#plan/program", vp: [1440, 900] }), p = h.page;
  await h.ev('document.documentElement.classList.add("dsk")'); await p.evaluate(() => { location.hash = "#plan"; location.hash = "#plan/program"; }); await p.waitForTimeout(500);
  const target = await p.evaluate(() => (document.querySelector("[data-pedit]") || {}).dataset?.pedit);
  check("program: an Edit button is there", !!target, target);
  const rowOf = () => h.ev(`(() => { const [c, n] = ${JSON.stringify(target)}.split("|"); return D.prog.find(v => v && v[0] === c && v[16] === n).slice(6, 13).join("|"); })()`);
  const before = await rowOf();
  await p.evaluate(t => document.querySelector(`[data-pedit="${t}"]`).click(), target); await p.waitForTimeout(300);
  const junk = { 6: "999", 7: "-3", 8: "abc", 11: "abc", 12: "20" };
  for (const [k, v] of Object.entries(junk)) await p.locator(`#planedit [data-pk="${k}"]`).fill(v);
  let w0 = h.writes.length; await p.evaluate(() => document.querySelector("#planedit [data-act=pesave]").click()); await p.waitForTimeout(800);
  const msg = await p.evaluate(() => (document.querySelector("#planedit .msg.bad") || {}).textContent || "");
  check("program edit: sets 999 / -3 / abc, reps abc, RIR 20 are not written", h.writes.length === w0, h.writes.slice(w0).map(w => w.slice(0, 200)));
  check("program edit: the Program row is unchanged", (await rowOf()) === before, await rowOf());
  check("program edit: a sentence names the limit", /from 0 to 5/.test(msg), msg);
  check("program edit: the sheet stays open", await p.evaluate(() => document.getElementById("planedit").classList.contains("on")));
  if (!(await p.evaluate(() => document.getElementById("planedit").classList.contains("on")))) { await p.evaluate(t => document.querySelector(`[data-pedit="${t}"]`).click(), target); await p.waitForTimeout(300); }
  for (const [k, v] of Object.entries({ 6: "4", 7: "4", 8: "5", 11: "10-15", 12: "2" })) await p.locator(`#planedit [data-pk="${k}"]`).fill(v);
  w0 = h.writes.length; await p.evaluate(() => document.querySelector("#planedit [data-act=pesave]").click()); await p.waitForTimeout(800);
  const wr = h.writes.slice(w0).join(" ");
  check("program edit: good values (4, 4, 5, 10-15, RIR 2) are written", /Program!G/.test(wr) && /10-15/.test(wr), wr.slice(0, 300));

  // 2. Plan editor: an 11th exercise in one session
  await p.evaluate(() => { location.hash = "#plan/week"; }); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = "#plan/program"; }); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector("[data-act=pled]").click()); await p.waitForTimeout(300);
  let last = "";
  for (let n = 0; n < 11; n++) {
    await p.evaluate(() => document.querySelector('#pled [data-ped=add][data-s="0"]').click()); await p.waitForTimeout(60);
    await p.locator("#pedIn").fill("Cable fly"); await p.evaluate(() => document.querySelector("#pled [data-ped=ok]").click()); await p.waitForTimeout(60);
    last = await p.evaluate(() => document.querySelectorAll("#pled .pedsess")[0].querySelectorAll(".pedex").length + ":" + ((document.querySelector("#pled .msg.bad") || {}).textContent || ""));
  }
  check('plan editor: an 11th exercise shows "Up to 10 exercises a session."', last === "10:Up to 10 exercises a session.", last);
  check("owner: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 3. a new friend (3 training days) and plans from the Next block tab, a shared plan or a raw import
  const f = await open(Object.assign({}, nf.opt)); await onboard(f, { split: "own" });
  check("friend: 3 training days", (await f.ev("(settings.wdays || []).length")) === 3, await f.ev("settings.wdays"));
  const tab = [["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Muscle"]];
  for (let w = 1; w <= 6; w++) [["Bench press", "999"], ["Cable fly", "20"], ["Lateral raise", "3"]].forEach(([n, s]) => tab.push([String(w), "D1", "Push", n, s, "8-12", "1-2", "2 min", ""]));
  const sets = await f.ev(`nbParse(${JSON.stringify(tab)}).weeks[0].sessions[0].ex.map(x => x.sets).join()`);
  check("next block reader: sets 999 and 20 are capped at 5 (the Log has 5 set columns)", sets === "5,5,3", sets);
  await cacheWrites(f);
  const raw = { weeks: [1, 2, 3, 4, 5, 6].map(w => ({ w, deload: w === 6, sessions: [
    { code: "B1", name: "Push", ex: [{ name: "Bench press", sets: 999, reps: "8", rir: "1-2" }, { name: "Lateral raise", sets: -3, reps: "12", rir: "1-2" }, { name: "", sets: 3, reps: "8", rir: "1-2" }] },
    { code: "B2", name: "Legs", ex: [{ name: "Leg press", sets: 4, reps: "10", rir: "1-2" }] }] })) };
  const res = await f.ev(`writePlan(${JSON.stringify(raw)}).then(() => "ok", e => "ERR " + (e.msg || e.code))`);
  check("raw import: the plan is written", res === "ok", res);
  const log = await f.ev(`D.log.filter(r => +r[0] >= 1).map(r => r[2] + ":" + r[3])`);
  check("raw import: no Log row with an empty name", log.length > 0 && log.every(s => !/^:/.test(s)), log.slice(0, 8));
  check("raw import: every Log row has 1 to 5 sets", log.every(s => { const n = +s.split(":").pop(); return n >= 1 && n <= 5; }), log.slice(0, 8));
  const prog = await f.ev(`D.prog.filter(v => v && v[3]).map(v => v.slice(6, 11).join("/"))`);
  check("raw import: Program sets are 1 to 5", prog.every(s => s.split("/").every(n => +n >= 1 && +n <= 5)), prog);

  const six = { weeks: [1, 2, 3].map(w => ({ w, deload: false, sessions: ["Push A", "Pull A", "Legs A", "Push B", "Pull B", "Legs B"].map((n, i) => ({ code: "B" + (i + 1), name: n, ex: [{ name: "Leg press", sets: 4, reps: "10", rir: "1-2" }] })) })) };
  const chk = await f.ev(`planCheck(${JSON.stringify(six)}).err || ""`);
  check("6 sessions on 3 training days: refused with both numbers", /6 sessions/.test(chk) && /3 days/.test(chk), chk);
  const w6 = await f.ev(`writePlan(${JSON.stringify(six)}).then(() => "written", e => e.msg || e.code)`);
  check("6 sessions on 3 training days: writePlan does not pile them onto one day", w6 === chk, w6);
  check("friend: no page errors", !f.errs.length, f.errs.slice(0, 3));
  await f.browser.close();
})();
