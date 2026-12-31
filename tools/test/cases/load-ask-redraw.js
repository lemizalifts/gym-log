/* 31 Dec, the same fault as the swap question (PR 834): the question of a saved set ("Set 1 is saved with 60 kg. Change
   it to 50 kg?") went away by itself when the card was drawn again: the write of the set coming back, a new read of the sheet. */
const { open, check, until, rested } = require("../lib.js");
const N = "Pendulum squat";
const job = async (name, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  await h.ev(`curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${n})); render(); 1`);
  let send, held = null; await p.context().route(/sheets\.googleapis/, async q => { if (held && q.request().method() !== "GET") await held; return q.fallback(); });
  const type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const idle = async () => { await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); };
  const t = { h, p, C, S, n, type, idle, hold: () => { held = new Promise(z => { send = z; }); }, send: async () => { send(); await idle(); },
    set: async (k, load, reps) => { await type(C + "[data-a=load]", load); await type(S(k) + "[data-a=reps]", reps); await p.click(S(k) + '.rir button[data-v="2"]'); await p.click(S(k) + "[data-a=save]"); await p.waitForTimeout(1200); },
    // another load is typed and the tick of the saved set 1 is tapped: the question
    ask: async () => { await type(C + "[data-a=load]", 50); if (await p.locator(S(0) + ".fsl").isVisible()) await p.click(S(0) + ".fsl"); await p.click(S(0) + "[data-a=save]"); await p.waitForTimeout(600); },
    asks: () => p.locator(C + ".oddask").count(), seen: () => p.locator(C + ".oddask").isVisible(),
    draw: async () => { await h.ev("digest(); render(); 1"); await p.waitForTimeout(400); },
    tap: async b => { await p.locator(C + ".oddask button", { hasText: b }).click(); await idle(); },
    sheet: () => { const v = ((h.sheet.read(`Log!A${n}:AV${n}`) || [])[0] || []).map(String); return [v[29], v[8], v[30], v[10]].map(z => z || "").join(); } };
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
(async () => {
  await Promise.all([
    job("the write of the set comes back while the question is open: the question stays, and Change works", async t => { t.hold(); await t.set(0, 60, 12); await t.ask(); const a = await t.asks(); await t.send(); const b = await t.seen(); await t.tap("Change to 50"); return [a, b, await t.asks(), t.sheet()].join("/"); }, "1/true/0/50,12,,"),
    job("the page is drawn again while the question is open: Remove still removes set 1", async t => { await t.set(0, 60, 12); await t.ask(); await t.draw(); const b = await t.seen(); await t.tap("Remove set 1"); return [b, await t.asks(), t.sheet()].join("/"); }, "true/0/,,,"),
    job("the page is drawn again: Keep still closes it, and nothing changes", async t => { await t.set(0, 60, 12); await t.ask(); await t.draw(); await t.tap("Keep 60"); await t.draw(); return [await t.asks(), t.sheet(), await t.p.inputValue(t.C + "[data-a=load]")].join("/"); }, "0/60,12,,/50"),
  ]);
  await Promise.all([
    job("after a new draw, a change in the card still closes the question", async t => { await t.set(0, 60, 12); await t.ask(); await t.draw(); const b = await t.asks(); await t.type(t.C + "[data-a=load]", 55); return [b, await t.asks()].join("/"); }, "1/0"),
    job("another page is opened and Train again: the question does not come back", async t => { await t.set(0, 60, 12); await t.ask(); await t.h.ev(`location.hash = "#today"; 1`); await t.p.waitForTimeout(500); await t.h.ev(`location.hash = "#train"; 1`); await t.p.waitForTimeout(800); return String(await t.asks()); }, "0"),
    job("set 1 was changed by another read of the sheet: the old question goes", async t => { await t.set(0, 60, 12); await t.ask(); await t.h.ev(`(() => { const log = Array.from(D.log), v = log[${t.n} - 5] = log[${t.n} - 5].slice(); v[29] = "70"; v[7] = "70"; D = { ...D, log }; digest(); render(); })()`); await t.p.waitForTimeout(400); return String(await t.asks()); }, "0"),
    job("another read changes the machine to lb, the set's side reps, or the load of the lift: the old question goes", async t => { const r = []; await t.set(0, 60, 12); for (const change of [`v[44] = "9/8"`, `v[7] = "70"; v[29] = ""`, "unit"]) { await t.ask(); const a = await t.asks(); if (change === "unit") await t.h.ev(`saveMach(mk(rows.find(x => x.r === ${t.n})), { 9: "lb" }); digest(); render(); 1`); else await t.h.ev(`(() => { const log = Array.from(D.log), v = log[${t.n} - 5] = log[${t.n} - 5].slice(); ${change}; D = { ...D, log }; digest(); render(); })()`); await t.p.waitForTimeout(400); r.push(a + "" + await t.asks()); } return r.join(); }, "10,10,10"),
  ]);
})();
