// Edit plan before the first set: a lift from the exercise list made its Program row 44 cells wide in a range of 39 (A5:AM45), so Google refused the whole plan.
// The lift that it replaced lost its muscles in the Library of a new sheet, where they are a formula on the plan rows.
const { open, until, check } = require("../lib.js"), F = require("../fakesheet.js");
const start = async (onFormulas, begun, onPc) => {
  const D = JSON.parse(JSON.stringify(require("../seed.json"))), was = D.prog[0][16], own = D.lib.findIndex(v => v[0] === was), muscles = D.lib[own].slice(1, 20).map(Number).join();
  // as in the template: the Library takes the muscles of a plan lift from its Program row, by name
  D.prog[0].length = 20; for (let k = 0; k < 19; k++) { D.prog[0][20 + k] = D.lib[own][1 + k]; D.lib[own][1 + k] = `=${k}`; }
  if (begun) { const r = D.log.find(v => +v[0] === 1 && v[1] !== "D1"); while (r.length < 9) r.push(""); r[7] = "100"; r[8] = "8"; }   // a set of another day
  const S = F.make(D); S.calc = f => { const r = S.tabs.Program.rows.find(v => v && v[16] === was); return r ? String(r[20 + +f.slice(1)] || 0) : "0"; };
  const h = await open({ fast: true, token: true, hash: "#plan/program", now: "2026-12-14T09:00:00", google: async (r, u) => { if (onFormulas && u.searchParams.get("valueRenderOption") === "FORMULA" && /^Library!B/.test(u.searchParams.get("ranges"))) onFormulas(S); return S.handler(r, u); } });
  await until(h, "!queue.length && D.prog.length", 15000); await h.ev("openPlanEditor(); 1"); check(begun ? "the block has a set" : "the block has no sets yet", await h.ev("ped.locked") === !!begun);
  if (onPc) onPc(S);
  const lift = await h.ev('catList().find(e => e.cred.some(Boolean)).name');
  await h.ev("ped.pick = { s: 0, x: 0 }; drawPlanEditor(); 1"); await h.page.fill("#pedIn", lift); await h.page.click("[data-ped=ok]"); await h.page.click("#pled [data-act=pedsave]");
  await until(h, "!ped || ped.err", 20000).catch(() => {}); await until(h, "!queue.length", 5000).catch(() => {});
  return { h, S, was, own, muscles, lift };
};
(async () => {
  { const { h, S, was, own, muscles, lift } = await start(), row = S.tabs.Program.rows.find(r => r && r[3] === lift) || [], lib = S.tabs.Library.rows[own].slice(1, 20);
    check(`${lift} is in the Program tab, with its muscles`, row.slice(20, 39).some(Boolean), row.slice(17)); check("nothing waits", await h.ev("queue.length") === 0);
    check(`${was}, now out of the plan, keeps its muscles in the Library`, lib.map(Number).join() === muscles, lib); check("no page errors", !h.errs.length, h.errs); await h.browser.close(); }
  { let r; const set = S => { if (r) return; r = S.tabs.Log.r0 + S.tabs.Log.rows.findIndex(v => +v[0] === 1); S.set("Log", r, 7, "100"); S.set("Log", r, 8, "8"); };
    const { h, S, was } = await start(set); check("a set that another phone logs during the save stays on its lift, and the plan is not saved", S.get("Log", r)[2] === was && S.tabs.Program.rows[0][16] === was && /set was logged/.test(await h.ev("ped && ped.err")), [r, S.get("Log", r).slice(0, 9)]); await h.browser.close(); }
  { const { h, S, was, own, muscles } = await start(null, true), lib = S.tabs.Library.rows[own].slice(1, 20); check(`a started block: ${was}, now out of the plan, keeps its muscles too`, S.tabs.Program.rows[0][16] !== was && lib.map(Number).join() === muscles, lib); await h.browser.close(); }
  { const { h, S, own } = await start(null, false, S => { S.tabs.Program.rows[0][20 + 3] = "1"; }), lib = S.tabs.Library.rows[own].slice(1, 20); check("a muscle that was changed on the PC after the phone read the sheet is kept", lib.map(Number)[3] === 1, lib); }
  process.exit();
})();
