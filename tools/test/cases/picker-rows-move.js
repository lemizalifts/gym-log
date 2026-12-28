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
})();
