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
  const put = v => a.sheet.write("Cardio!A2:K5", [...v, E], "RAW"), rest = async () => { await until(a, "!queue.length", 9000); await a.page.waitForTimeout(700); };
  // the phone holds the sessions of before, then another phone changes the sheet to after, and then k is tapped. The app can read the sheet again by itself in between: then it shows the new list, and the step starts again
  const old = async (before, after, k) => { for (let n = 0; n < 20; n++) { put(before); await load(a); a.sheet.write("Cardio!A2:K5", after, "RAW"); if (await a.ev(`(() => { const b = document.querySelector('[data-cddel="${k}"]'); if (!b || JSON.stringify((D.cardio[${k}] || []).slice(0, 7)) !== ${JSON.stringify(JSON.stringify(before[k].slice(0, 7)))}) return false; b.click(); return true; })()`)) return rest(); await a.page.waitForTimeout(200); } throw Error("the phone never held the old list"); };
  await a.ev('(week = 1, 1)'); await old([A, B, R], [B, R, E, E], 0); check("Delete of a session that is gone from the sheet deletes nothing else", list() === "Bike45,Row30", list());
  await old([A, B, R], [S("2026-12-21", "Swim", 15), A, B, E], 0); check("Delete finds the session on its new row", list() === "Bike45,Swim15", list());
  await old([A, B, R], [A, B, R, E], 0); check("a normal delete still works", list() === "Bike45,Row30", list());
  const B1 = S("2026-12-21", "Bike", 45); put([A, B1, R]); await load(a); a.sheet.write("Cardio!A2:K5", [S("2026-12-22", "Swim", 15), A, B1, R], "RAW"); a.state.mode = "offline"; for (const k of [0, 1]) { await a.page.evaluate(k => document.querySelector(`[data-cddel="${k}"]`).click(), k); await a.page.waitForTimeout(700); } a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); await drain(a); await a.page.waitForTimeout(700);
  check("two deletes after a row was put in above remove the two that were picked", list() === "Row30,Swim15", list());
  // sessions that are alike: the same day, type, minutes and effort at another time
  const T1 = [...S("2026-12-21", "Walk", 20)], T2 = [...S("2026-12-21", "Walk", 20)], W = S("2026-12-22", "Swim", 15); T2[6] = "18:00";
  const all = () => (a.sheet.read("Cardio!A2:K12") || []).filter(v => v && v[0]).map(v => v[1] + v[2] + "@" + v[6]).sort().join(), cut = { n: 0 };
  await a.page.route(/values:batchUpdate/, r => { const q = r.request(); if (!cut.n || !/Cardio!A\d/.test(q.postData())) return r.fallback(); cut.n--; a.sheet.handle(q.method(), q.url(), q.postData()); return r.abort(); });
  put([T1, T2, B]); await load(a); cut.n = 1; await a.page.evaluate(() => document.querySelector('[data-cddel="0"]').click()); await until(a, "queue.length && !flushing", 9000); await a.ev("flush().then(() => 1)"); await drain(a); await a.page.waitForTimeout(700);
  check("Delete whose answer is lost does not delete a second session that is alike", !cut.n && all() === "Bike45@08:00,Walk20@18:00", all());
  await old([T1, T2, B], [W, T1, T2, B], 1); check("Delete takes the right one of two alike sessions after the rows moved", all() === "Bike45@08:00,Swim15@08:00,Walk20@08:00", all());
  put([T1, E, E]); await load(a); await a.ev('(enqueue([{ range: "Cardio!G1:K1", values: [CARDIO_HEAD.slice(6)] }, { range: "Cardio!A2:J2", values: [' + JSON.stringify(T2.slice(0, 10)) + '] }]), 1)'); await drain(a); await a.page.waitForTimeout(700);
  check("alike sessions of two phones both stay", all() === "Walk20@08:00,Walk20@18:00", all());
  put([W, T2, E]); await load(a); await a.ev('(enqueue([{ range: "Cardio!G1:K1", values: [CARDIO_HEAD.slice(6)] }, { range: "Cardio!A2:J2", values: [' + JSON.stringify(T2.slice(0, 10)) + '] }]), 1)'); await drain(a); await a.page.waitForTimeout(700);
  check("a session that the other window has already saved on a new row is not saved twice", all() === "Swim15@08:00,Walk20@18:00", all());
  put([B, R]); await load(a); cut.n = 1; await a.ev('(enqueue([{ range: "Cardio!G1:K1", values: [CARDIO_HEAD.slice(6)] }, { range: "Cardio!A4:J4", values: [' + JSON.stringify(T2.slice(0, 10)) + '] }]), 1)'); await until(a, "queue.length && !flushing", 9000); put([T2, B, R]); await a.ev("flush().then(() => 1)"); await drain(a); await a.page.waitForTimeout(700);
  check("a save whose answer is lost is not saved twice after the sheet was sorted", all() === "Bike45@08:00,Row30@08:00,Walk20@18:00", all());
  put([A, B, R]); await load(a); a.state.mode = "offline"; await a.ev('(enqueue([{ range: "Cardio!A2:K2", values: [Array(11).fill("")] }], 0, { q: { cdWas: D.cardio[0] } }), ls.set = (o => (k, v) => k === "gl.queue" ? undefined : o(k, v))(ls.set), enqueue([{ range: "Daily!C100", values: [[77]] }]), 1)'); await until(a, "queue.length === 2 && !flushing", 9000); let go; const held = new Promise(k => { go = k; }), hold = async r => { await held; return r.fallback(); };
  await a.page.route(/Cardio!A2|Cardio%21A2/, hold); a.state.mode = "ok"; const sent = a.ev("flush().then(() => 1)"); await a.page.waitForTimeout(400); await a.ev("(qSent([queue[0].id]), qMerge(), 1)"); put([E, B, R]); go(); await sent; await drain(a);
  check("a delete that the other window sent meanwhile takes no other change with it", String(a.sheet.read("Daily!C100")) === "77", a.sheet.read("Daily!C100"));
  check("no page errors", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs]); process.exit();
})();
