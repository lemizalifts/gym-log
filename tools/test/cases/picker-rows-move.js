/* 28 Dec: the swap list or the modifiers drawer is open, or a badge change waits for a signal, while two lifts change places in the
   sheet. The change (and the set after it) went to the other lift. Real taps; the rows are read back from the sheet. */
const { open, check, until, rested } = require("../lib.js");
const A = "Pendulum squat", B = "Leg press (feet low)", pad = v => { v = (v || []).slice(); while (v.length < 48) v.push(""); return v; };
const job = async (name, f, want) => { let h, r; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); const p = h.page; p.setDefaultTimeout(9000); await rested(h);
  const R = await h.ev(`[${JSON.stringify(A)}, ${JSON.stringify(B)}].map(n => rows.find(x => x.week === 2 && x.day === "D1" && x.plain === n).r)`), C = `.card:has(.h2btn:text-is("${A}")) `; await h.ev("curEx = 0; render(); 1");
  const row = r => pad((h.sheet.read(`Log!A${r}:AV${r}`) || [])[0]), put = (r, v) => h.sheet.write(`Log!A${r}:AV${r}`, [v], "RAW");
  const t = { h, p, C, R, row, put, move: () => { const [a, b] = R.map(row); put(R[0], b); put(R[1], a); }, read: async () => { await h.ev("refresh(false).then(() => 1)"); await p.waitForTimeout(400); },
    pickOther: async () => { await p.selectOption(C + "select[data-a=swap]", "__other"); await p.waitForSelector("#picker.on"); }, choose: async n => { await p.fill("#pSearch", n); await p.waitForTimeout(500); await p.locator(`#plist [data-pick="${n}"]`).first().click(); },
    badge: k => p.click(`#modsheet [data-act=modt][data-k="${k}"], #modsheet [data-k="${k}"]`), mods: async () => { await p.click(C + "[data-a=mods]"); await p.waitForSelector("#modsheet.on"); } };
  r = await f(t); if (!r) { await p.waitForTimeout(600); await until(h, "!saving.size && !queue.length", 20000); r = R.map(row).map(v => [v[2], v[26], v[8]].join()).join(" | "); } if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
(async () => {
  await Promise.all([
    job("the swap list is open while the lifts change places: the right lift is swapped", async t => { await t.pickOther(); t.move(); await t.read(); await t.choose("Hack squat"); }, `${B},${B}, | ${A},Hack squat,`),
    job("the modifiers drawer is open while the lifts change places: the right lift gets the badge", async t => { await t.mods(); t.move(); await t.read(); await t.badge("LP"); }, `${B},${B}, | ${A} [LP],${A},`),
    job("the swap list is open and another device swaps that lift: the list closes, nothing is written", async t => { await t.pickOther(); const v = t.row(t.R[0]); v[2] = v[26] = "Belt squat"; t.put(t.R[0], v); await t.read(); if (await t.p.locator("#picker.on").count()) return "still open"; }, `Belt squat,Belt squat, | ${B},${B},`),
  ]);
  await job("a badge change waits for a signal, then a set, then the lifts change places: both go to the right lift", async t => { await t.mods(); t.h.state.mode = "offline"; await t.badge("LP"); await t.p.waitForTimeout(300); await t.p.click("[data-act=modclose]"); await t.p.waitForTimeout(500);
    await t.p.click(t.C + "[data-a=load]"); await t.p.keyboard.press("Control+A"); await t.p.keyboard.type("60"); await t.p.click(t.C + '.set[data-k="0"] [data-a=reps]'); await t.p.keyboard.type("12"); await t.p.click(t.C + '.set[data-k="0"] .rir button[data-v="2"]'); await t.p.click(t.C + '.set[data-k="0"] [data-a=save]'); await t.p.waitForTimeout(5000);
    t.move(); t.h.state.mode = "ok"; await t.h.ev("flush().then(() => 1)"); }, `${B},${B}, | ${A} [LP],${A},12`);
  // from the review: the same lift twice in a session
  const twice = async t => { for (let i = 0; i < 2; i++) await t.h.ev('addExercise("Hack squat", 3, "8-12", "1-2").then(() => 1)'); return t.h.ev('rows.filter(x => /added/.test(x.name) && x.week === 2).map(x => x.r)'); }, badge = (t, r) => t.h.ev(`(setMods(rows.find(x => x.r === ${r}), ["LP"]), 1)`), say = (t, r) => r.map(t.row).map(v => v[2] + "," + v[8]).join(" | ");
  const set = async (t, r, q) => { const i = await t.h.ev(`(curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${r})), render(), rows.findIndex(x => x.r === ${r}))`), C = `.card[data-i="${i}"] `; await t.p.waitForTimeout(300); await t.p.click(C + "[data-a=load]"); await t.p.keyboard.press("Control+A"); await t.p.keyboard.type("60"); await t.p.click(C + '.set[data-k="0"] [data-a=reps]'); await t.p.keyboard.type(q); await t.p.click(C + '.set[data-k="0"] .rir button[data-v="2"]'); await t.p.click(C + '.set[data-k="0"] [data-a=save]'); await t.p.waitForTimeout(500); };
  await Promise.all([
    job("a badge on the first of two equal lifts is still being sent when the sheet is read: a set of the second stays on the second", async t => { const r = await twice(t); await t.h.ev('window.__api = api, api = async (m, ...a) => { if (m === "POST" && /batchUpdate/.test(a[0])) await new Promise(r => setTimeout(r, 2500)); return window.__api(m, ...a); }, 1');
      await badge(t, r[0]); await t.p.waitForTimeout(500); await t.h.ev('freshRows("Library", LIB0, LIBN, "AL").then(() => 1)'); await t.p.waitForTimeout(3500); await set(t, r[1], "9"); await until(t.h, "!saving.size && !queue.length", 20000); return say(t, r); }, "Hack squat [LP] (added), | Hack squat (added),9"),
    job("a badge of the second of two equal lifts waits, both rows move: nothing is written, the change waits", async t => { const r = await twice(t); t.h.state.mode = "offline"; await badge(t, r[1]); await t.p.waitForTimeout(400); const v = r.map(t.row), w = t.R.map(t.row); r.forEach((n, i) => { t.put(n, w[i]); t.put(t.R[i], v[i]); }); t.h.state.mode = "ok"; await t.h.ev("flush().then(() => 1)"); await t.p.waitForTimeout(800); return say(t, t.R) + " q" + await t.h.ev("queue.length"); }, "Hack squat (added), | Hack squat (added), q1"),
    job("the swap list is open, the sheet is read with no change, then the lift is swapped: the card shows the new lift", async t => { await t.pickOther(); await t.read(); await t.choose("Hack squat"); await t.p.waitForTimeout(300); const n = await t.p.locator("#view .card .h2btn").allTextContents(); await until(t.h, "!queue.length"); return [n.includes("Hack squat"), n.includes(A)].join(); }, "true,false"),
  ]);
})();
