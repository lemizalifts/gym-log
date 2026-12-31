const { open, until, check } = require("../lib.js"), O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 15000);
// A cardio session saved with no signal took the row of a session from another phone. A delete on a phone with an old copy erased another session.
const S = (d, t, m) => [d, t, String(m), "easy", "", "", "08:00", "", "", "", ""];
(async () => {
  const C = { ...O, hash: "#plan/cardio" }, a = await open(C); await until(a, "D && !queue.length", 9000); await a.ev("cardioTab().then(() => 1)"); const b = await open({ ...C, sheet: a.sheet }); await until(b, "D && !queue.length", 9000);
  const list = () => (a.sheet.read("Cardio!A2:K12") || []).filter(v => v && v[0]).map(v => v[1] + v[2]).sort().join(), load = h => h.ev("Promise.resolve(loadCardio()).then(() => (render(), 1))"); await load(a); await load(b);
  const save = async (h, m) => { await h.page.waitForSelector("#cdMin", { state: "attached" }); const n = await h.ev("D.cardio.length"); await h.page.evaluate(m => { const i = document.querySelector("#cdMin"); i.value = m; i.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("[data-act=cdsave]").click(); }, m); await until(h, `D.cardio.length > ${n}`, 9000); };
  a.state.mode = "offline"; await save(a, "33"); await save(a, "34"); await save(b, "71"); await drain(b); a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); await drain(a);
  check("the sessions of both phones are in the sheet", /33/.test(list()) && /34/.test(list()) && /71/.test(list()) && list().split(",").length === 3, list());
  const A = S("2026-12-21", "Run", 20), B = S("2026-12-20", "Bike", 45), R = S("2026-12-19", "Row", 30), E = Array(11).fill("");
  const put = v => a.sheet.write("Cardio!A2:K4", v, "RAW"), del = async k => { await a.page.evaluate(k => document.querySelector(`[data-cddel="${k}"]`).click(), k); await until(a, "!queue.length", 9000); await a.page.waitForTimeout(700); };
  put([A, B, R]); await load(a); put([B, R, E]); await a.ev('(week = 1, 1)'); await del(0); check("Delete of a session that is gone from the sheet deletes nothing else", list() === "Bike45,Row30", list());
  put([A, B, R]); await load(a); put([S("2026-12-21", "Swim", 15), A, B]); await del(0); check("Delete finds the session on its new row", list() === "Bike45,Swim15", list());
  put([A, B, R]); await load(a); await del(0); check("a normal delete still works", list() === "Bike45,Row30", list());
  check("no page errors", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs]); process.exit();
})();
