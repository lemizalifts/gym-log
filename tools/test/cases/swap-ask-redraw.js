/* 31 Dec: on a slow signal the swap question went away by itself. The save of a set draws the card a second time when the write
   comes back, and a new read of the sheet draws the page: both took the open question with them. */
const { open, check, until, rested } = require("../lib.js");
const N = "Pendulum squat", B = "Leg press (feet low)";
const job = async (name, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  await h.ev(`curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${n})); render(); 1`);
  // every write waits until t.send(), as on a slow signal
  let send; const held = new Promise(z => { send = z; }); await p.context().route(/sheets\.googleapis/, async q => { if (q.request().method() !== "GET") await held; return q.fallback(); });
  const type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const t = { h, p, n,
    set: async k => { await type(C + "[data-a=load]", 60); await type(S(k) + "[data-a=reps]", 12); await p.click(S(k) + '.rir button[data-v="2"]'); await p.click(S(k) + "[data-a=save]"); await p.waitForTimeout(600); },
    swap: async () => { await p.evaluate(([q, b]) => { const s = document.querySelector(q + "[data-a=swap]"); if (![...s.options].some(o => o.value === b)) s.add(new Option(b)); s.value = b; s.dispatchEvent(new Event("change", { bubbles: true })); }, [C, B]); await p.waitForTimeout(600); },
    send: async () => { send(); await p.waitForTimeout(1500); await until(h, "!saving.size && !queue.length"); },
    asks: () => p.locator(".swapask").count(),
    row: () => { const v = ((h.sheet.read(`Log!A${n}:AV${n}`) || [])[0] || []).map(String); return [v[26], v[29], v[8]].join(); },
    added: () => h.ev(`rows.filter(x => x.added).map(x => x.plain).join()`) };
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
(async () => {
  await Promise.all([
    job("the write of the set comes back while the question is open: the question stays, and Keep it works", async t => { await t.set(0); await t.swap(); const a = await t.asks(); await t.send(); const b = await t.asks(); await t.p.locator(".swapask button", { hasText: "Keep it" }).click(); await t.p.waitForTimeout(1500); await until(t.h, "!saving.size && !queue.length"); return [a, b, await t.asks(), t.row(), await t.added()].join("/"); }, `1/1/0/${N},60,12/${B}`),
    job("the page is drawn again while the question is open: It was already goes to the same lift", async t => { await t.set(0); await t.send(); await t.swap(); await t.h.ev("digest(); render(); 1"); await t.p.waitForTimeout(600); const b = await t.asks(); await t.p.locator(".swapask button", { hasText: "It was" }).click(); await t.p.waitForTimeout(1500); await until(t.h, "!saving.size && !queue.length"); return [b, await t.asks(), t.row()].join("/"); }, `1/0/${B},60,12`),
    job("Cancel stays an answer: a later draw does not bring the question back", async t => { await t.set(0); await t.swap(); await t.p.locator(".swapask button", { hasText: "Cancel" }).click(); await t.send(); await t.h.ev("render(); 1"); await t.p.waitForTimeout(300); return String(await t.asks()); }, "0"),
  ]);
  await Promise.all([
    job("another set is saved while the question is open: its count is old, so it goes", async t => { await t.set(0); await t.swap(); await t.set(1); await t.send(); return String(await t.asks()); }, "0"),
    job("another page is opened and Train again: the question does not come back", async t => { await t.set(0); await t.send(); await t.swap(); await t.h.ev(`location.hash = "#today"; 1`); await t.p.waitForTimeout(500); await t.h.ev(`location.hash = "#train"; 1`); await t.p.waitForTimeout(800); return String(await t.asks()); }, "0"),
    job("one set less until only the saved one is left: there is no rest to do, so the question goes", async t => { await t.set(0); await t.send(); await t.swap(); for (let k = 0; k < 4; k++) await t.h.ev(`(() => { const b = document.querySelector('.card[data-r="${t.n}"] [data-a=setless]'); if (b) b.click(); })()`).then(() => t.p.waitForTimeout(500)); return [await t.h.ev(`rows.find(x => x.r === ${t.n}).sets`), await t.asks(), await t.added()].join("/"); }, "1/0/"),
    job("the lift moves to another row on a new read of the sheet: the question stays with it", async t => { await t.set(0); await t.send(); await t.swap(); await t.h.ev(`(() => { const log = Array.from(D.log), to = rows.find(x => x.week === 2 && x.day === "D2").r, was = log[to - 5]; log[to - 5] = log[${t.n} - 5]; log[${t.n} - 5] = was; D = { ...D, log }; digest(); render(); })()`); await t.p.waitForTimeout(600); return [await t.h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}").r !== ${t.n}`), await t.asks()].join("/"); }, "true/1"),
  ]);
})();
