/* 27 Dec: the Train card was drawn again under a finger or a cursor. A load of 100 typed just after a set stayed 10, and the first tap
   after "Heaviest" was lost, so a set was not saved. Real keys, real mouse presses and real touches; the sets are counted in the sheet. */
const { open, check, logSet, until, rested } = require("../lib.js");
const EX = "Leg press (feet low)", DOWN = 90;   // a finger or a mouse button stays down for about 90 ms
const start = async (touch, prep = "") => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, touch }); let hold = null, go;
  await h.page.context().route(/googleapis/, async r => { if (hold) await hold; return r.fallback(); }); await rested(h);
  const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); curEx = slideIx(dayRows(week, day), x); x._setup = "load"; ${prep}; render(); return rows.indexOf(x); })()`), p = h.page, C = `.card[data-i="${i}"] `;
  const at = async s => { await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), C + s); await p.waitForTimeout(150); const b = await p.locator(C + s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const down = async s => { await p.mouse.move(...await at(s)); await p.mouse.down(); };
  const tap = async s => { const q = await at(s); if (touch) return p.touchscreen.tap(...q); await p.mouse.move(...q); await p.mouse.down(); await p.waitForTimeout(DOWN); await p.mouse.up(); };
  const S = k => `.set[data-k="${k}"] `;
  return { h, p, i, C, tap, down, S, slow: () => { hold = new Promise(r => { go = r; }); }, answer: () => { hold = null; go(); },
    fill: async (k, reps, rir) => { await tap(S(k) + "[data-a=reps]"); await p.keyboard.type(String(reps)); await tap(S(k) + `.rir button[data-v="${rir}"]`); },
    end: async () => { await p.waitForTimeout(300); await until(h, "!saving.size && !queue.length"); await p.waitForTimeout(500); const r = await h.ev(`rows[${i}].r`), v = (h.sheet.read(`Log!H${r}:R${r}`)[0] || []).map(String), w = (h.sheet.read(`Log!AD${r}:AH${r}`)[0] || []).map(String);
      const o = { load: v[0], reps: [1, 3, 5].map(j => v[j] || ""), loads: w.slice(0, 3), top: await h.ev(`topOf(rows[${i}])`), errs: h.errs.slice(0, 2) }; await h.browser.close(); return o; } }; };
const LD = "[data-a=load]", TOP = "[data-mtop]", SAVE = "[data-a=save]", is = (a, ...b) => a.join() === b.join();
(async () => {
  for (const touch of [false, true]) { const T = touch ? "touch" : "mouse"; await Promise.all([
    (async () => { const t = await start(touch); t.slow(); await logSet(t.h, t.i, 0, 11, 2, 80); await t.p.waitForTimeout(300); await t.tap(LD); await t.p.keyboard.press("Control+A"); await t.p.keyboard.type("10"); t.answer(); await until(t.h, "!saving.size"); await t.p.waitForTimeout(500);
      await t.p.keyboard.type("0"); await t.fill(1, 10, 2); await t.tap(t.S(1) + SAVE); const r = await t.end();
      check(`${T}: 100 typed in Load while set 1 saves: set 2 is saved with 100`, is(r.reps, 11, 10, "") && is(r.loads.slice(0, 2), 80, 100) && !r.errs.length, r); })(),
    ...[false, true].map(async slow => { const t = await start(touch); await t.fill(1, 10, 2); if (slow) t.slow(); await logSet(t.h, t.i, 0, 12, 2, 80); if (!slow) await until(t.h, "!saving.size && !queue.length");
      await t.p.waitForTimeout(300); await t.tap(TOP); await t.p.keyboard.type("10"); if (slow) { t.answer(); await until(t.h, "!saving.size"); } await t.p.keyboard.type("0"); await t.tap(t.S(1) + SAVE); const r = await t.end();
      check(`${T}: "Heaviest" typed, then one tap on Save${slow ? " (slow signal)" : ""}: set 2 is saved once`, is(r.reps, 12, 10, "") && r.top === 100 && !r.errs.length, r); }),
    (async () => { const t = await start(touch); await t.tap(TOP); await t.p.keyboard.type("100"); await t.p.waitForTimeout(700); /* two near touches at once are a double tap for the browser */ await t.tap(t.S(0) + "[data-a=reps]"); await t.p.keyboard.type("12"); await t.p.waitForTimeout(600); const v = await t.p.inputValue(t.C + t.S(0) + "[data-a=reps]");
      await t.tap(t.S(0) + '.rir button[data-v="2"]'); await t.tap(t.S(0) + SAVE); await t.tap(t.S(0) + "[data-a=oddyes]"); const r = await t.end();   // no load was typed: it asks first
      check(`${T}: "Heaviest" typed, then a tap in the reps box: the reps land and the set is saved`, v === "12" && is(r.reps, 12, "", "") && r.top === 100 && !r.errs.length, { v, ...r }); })(),
    (async () => { const t = await start(touch, `settings.startW = { [x.plain]: 120 }`), was = +await t.p.inputValue(t.C + LD); await t.fill(0, 12, 2); await t.tap(TOP); await t.p.keyboard.type(String(was - 20)); await t.tap(t.S(0) + SAVE); const r = await t.end();
      check(`${T}: "Heaviest" under the coach's load, then Save at once: the set is saved with the maximum, not with the load above it`, was > 20 && +r.loads[0] === was - 20 && is(r.reps, 12, "", ""), { was, ...r }); })(),
    // the offer "Use 90 kg" is above a maximum typed after it: it goes at once, also while the next box has the cursor
    (async () => { const t = await start(touch); await logSet(t.h, t.i, 0, 15, "4", 80); await until(t.h, "!saving.size && !queue.length"); await t.h.ev(`(() => { const x = rows[${t.i}]; x._bump = { up: true, w: 90, msg: "Stronger" }; render(); })()`); const was = await t.p.locator(t.C + ".bump [data-w]").count();
      await t.tap(TOP); await t.p.keyboard.type("80"); await t.p.waitForTimeout(700); await t.tap(t.S(1) + "[data-a=reps]"); await t.p.keyboard.type("9"); const now = await t.p.locator(t.C + ".bump [data-w]").count(), v = await t.p.inputValue(t.C + t.S(1) + "[data-a=reps]"), r = await t.end();
      check(`${T}: an offer above the new maximum goes at once, and the reps typed next stay`, was === 1 && now === 0 && v === "9" && r.top === 80 && !r.errs.length, { was, now, v, ...r }); })(),
  ]); }
  // no typing at all: the answer of set 1 comes while the button of set 2 is held down
  { const t = await start(false); await t.fill(1, 10, 2); t.slow(); await logSet(t.h, t.i, 0, 12, 2, 80); await t.p.waitForTimeout(300); await t.down(t.S(1) + SAVE); t.answer(); await until(t.h, "!saving.size"); await t.p.waitForTimeout(150); await t.p.mouse.up(); const r = await t.end();
    check("the answer of set 1 comes while Save of set 2 is held down: set 2 is saved", is(r.reps, 12, 10, "") && !r.errs.length, r); }
  // the wait ends at once when the sheet, read again, puts another lift in the card's place: else its sets go to that lift
  { const t = await start(false); await t.tap(t.S(0) + "[data-a=reps]"); await t.p.keyboard.type("12"); await t.h.ev(`(() => { rows.splice(${t.i} - 1, 1); loadCardio(); })()`); await t.p.waitForTimeout(1200);
    const bad = await t.h.ev(`[...document.querySelectorAll(".card[data-i]")].filter(c => +c.dataset.r !== rows[+c.dataset.i]?.r).length`), errs = t.h.errs.slice(0, 2); await t.h.browser.close();
    check("a lift above goes away in the sheet while the reps box has the cursor: no card stays that saves to another lift", bad === 0 && !errs.length, { bad, errs }); }
  // Reset on a slow signal: what is typed after it stays
  { const t = await start(false, "trMore.add(x.r); trTools.add(x.r)"); await logSet(t.h, t.i, 0, 12, 2, 80); await until(t.h, "!saving.size && !queue.length"); t.slow(); for (let n = 0; n < 2; n++) { await t.tap("[data-a=reset]"); await t.p.waitForTimeout(600); }
    await t.tap(LD); await t.p.keyboard.press("Control+A"); await t.p.keyboard.type("10"); t.answer(); await until(t.h, "!saving.size"); await t.p.keyboard.type("0"); await t.fill(0, 9, 2); await t.p.waitForTimeout(300); await t.tap(t.S(0) + SAVE); const r = await t.end();
    check("Reset, then 100 and 9 reps typed while it saves: the set is saved with both", is(r.reps, 9, "", "") && +r.loads[0] === 100 && !r.errs.length, r); }
})();
