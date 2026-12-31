// Edit plan before the first set: a lift from the exercise list made its Program row 44 cells wide in a range of 39 (A5:AM45), so Google refused the whole plan.
// The lift that it replaced lost its muscles in the Library of a new sheet, where they are a formula on the plan rows.
const { open, until, pass, check } = require("../lib.js"), F = require("../fakesheet.js");
const col = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
// Google refuses a write with more cells in a row than its range has
const tooWide = w => { const m = /!([A-Z]+)\d+(?::([A-Z]+)\d+)?$/.exec(w.range); return !!m && w.values.some(r => r.length > col(m[2] || m[1]) - col(m[1]) + 1); };
(async () => {
  const D = JSON.parse(JSON.stringify(require("../seed.json"))), refused = [], was = D.prog[0][16], own = D.lib.findIndex(v => v[0] === was), muscles = D.lib[own].slice(1, 20).map(Number).join();
  // as in the template: the Library takes the muscles of a plan lift from its Program row, by name
  D.prog[0].length = 20; for (let k = 0; k < 19; k++) { D.prog[0][20 + k] = D.lib[own][1 + k]; D.lib[own][1 + k] = `=${k}`; }
  const S = F.make(D); S.calc = f => { const r = S.tabs.Program.rows.find(v => v && v[16] === was); return r ? String(r[20 + +f.slice(1)] || 0) : "0"; };
  const h = await open({ fast: true, token: true, hash: "#plan/program", now: "2026-12-14T09:00:00", google: async (r, u) => {
    let b = {}; try { b = r.request().postDataJSON() || {}; } catch (_) {}
    const bad = r.request().method() === "POST" && (b.data || []).find(tooWide);
    if (bad) { refused.push(bad.range); return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: { message: `Requested writing within range [${bad.range}], but tried writing to column [AN]` } }) }); }
    return S.handler(r, u); } });
  await until(h, "!queue.length && D.prog.length", 15000); await h.ev("openPlanEditor(); 1");
  check("the block has no sets yet", await h.ev("ped.locked") === false);
  const lift = await h.ev('catList().find(e => e.cred.length > 19 && e.cred.some(Boolean)).name');
  await h.ev("ped.pick = { s: 0, x: 0 }; drawPlanEditor(); 1");
  await h.page.fill("#pedIn", lift); await h.page.click("[data-ped=ok]"); await h.page.click("#pled [data-act=pedsave]");
  await until(h, "!ped", 20000).catch(() => {}); await until(h, "!queue.length", 8000).catch(() => {});
  const row = S.tabs.Program.rows.find(r => r && r[3] === lift) || [];
  check(`${lift} is in the Program tab, with its muscles`, row.slice(20, 39).some(Boolean), { refused, row: row.slice(17) });
  check(`${was}, now out of the plan, keeps its muscles in the Library`, S.tabs.Library.rows[own].slice(1, 20).map(Number).join() === muscles, S.tabs.Library.rows[own].slice(1, 20));
  check("Google refused nothing and nothing waits", !refused.length && await h.ev("queue.length") === 0, refused);
  check("no page errors", !h.errs.length, h.errs); process.exit();
})();
