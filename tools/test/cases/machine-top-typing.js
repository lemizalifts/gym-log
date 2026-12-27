/* 27 Dec: "Heaviest" typed just after a set. The save drew the card again under the finger, and the browser saved the half-typed number: 1 or 10 of 100. */
const { open, check, logSet, until, rested } = require("../lib.js");
const EX = "Leg press (feet low)";
const run = async mode => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); let hold = null;
  await h.page.context().route(/googleapis/, async r => { if (hold) await hold; return r.fallback(); });
  await rested(h);   // the second full read after the start makes new row objects: the sets put in below would be lost
  const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); curEx = slideIx(dayRows(week, day), x); x._setup = "load"; render(); return rows.indexOf(x); })()`);
  const n = mode === "one" || mode === "clear" ? 0 : await h.ev(`rows[${i}].sets - 1`), save = `.card[data-i="${i}"] .set[data-k="0"] [data-a=save]`, box = `.card[data-i="${i}"] [data-mtop]`;
  // every set of the lift (or of the session) but the last one is done
  if (n) await h.ev(`(() => { (${mode === "session"} ? dayRows(week, day) : [rows[${i}]]).forEach(y => { for (let k = 0; k < y.sets; k++) if (y !== rows[${i}] || k < ${n}) y.s[k] = { reps: "12", rir: "2", load: "100", split: "", part: "", side: "", v: "" }; }); render(); })()`);
  if (mode === "clear") { await logSet(h, i, 0, 12, 2, 100); await until(h, "!saving.size && !queue.length"); await h.page.waitForTimeout(1200); }
  let go; hold = new Promise(r => { go = r; });
  if (mode === "clear") { const tap = () => h.page.evaluate(s => document.querySelector(s).click(), save); await tap(); await h.page.waitForTimeout(600); await tap(); }
  else await logSet(h, i, n, 12, 2, 100);
  await h.page.evaluate(b => document.querySelector(b).focus(), box); await h.page.keyboard.type("10");
  hold = null; go(); await until(h, "!saving.size"); await h.page.waitForTimeout(1000);   // the save comes back, and the next lift would slide in at 0.7 s
  const r = { mid: await h.ev(`topOf(rows[${i}])`), held: await h.page.evaluate(() => document.activeElement?.dataset.mtop != null) };
  await h.page.keyboard.type("0"); await h.page.keyboard.press("Tab"); await h.page.waitForTimeout(700);
  Object.assign(r, await h.ev(`({ top: topOf(rows[${i}]), reps: rows[${i}].s[${n}].reps })`), { drawn: await h.page.evaluate(s => document.querySelector(s)?.closest(".set").classList.contains("saved"), save), errs: h.errs.slice(0, 2) });
  await h.browser.close(); return r; };
(async () => {
  const names = { one: "after set 1", lift: "after the last set of the lift", session: "after the last set of the session", clear: "after a set is cleared" }, res = await Promise.all(Object.keys(names).map(run));
  Object.values(names).forEach((t, j) => { const r = res[j]; check(`100 typed ${t}: the box stays, and 100 is saved, not 10`, r.mid === null && r.held && r.top === 100 && !r.errs.length && r.reps === (j === 3 ? "" : "12") && r.drawn === (j !== 3), r); });
  // leaving the box draws at once: before the next page opens, and before the next box gets the cursor
  const leave = async (text, blur, sel = '#tabs [href="#today"]') => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true });
    const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); curEx = slideIx(dayRows(week, day), x); x._setup = "load"; render(); return rows.indexOf(x); })()`);
    await logSet(h, i, 0, 12, 2, 100); await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-mtop]`).focus(), i); if (text) await h.page.keyboard.type(text);
    await until(h, "!saving.size"); await h.page.waitForTimeout(300); await h.page.evaluate(([s, b]) => { const e = document.querySelector(s); if (b) document.activeElement.blur(); e.isConnected && e.click(); }, [sel, blur]); await h.page.waitForTimeout(1200);
    const r = { top: await h.ev(`topOf(rows[${i}])`), route: await h.ev("route"), head: await h.page.evaluate(() => document.querySelector("#top").innerText.replace(/\s+/g, " ").slice(0, 60)), errs: h.errs.slice(0, 2) }; await h.browser.close(); return r; };
  // an iPhone leaves the cursor in the box when a button is tapped: no blur first
  const set2 = async () => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true });
    const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); curEx = slideIx(dayRows(week, day), x); x._setup = "load"; render(); return rows.indexOf(x); })()`), row = await h.ev(`rows[${i}].r`);
    await logSet(h, i, 0, 12, 2, 100); await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-mtop]`).focus(), i); await h.page.keyboard.type("100"); await until(h, "!saving.size");
    await logSet(h, i, 1, 11, 2); await until(h, "!saving.size && !queue.length"); await h.page.waitForTimeout(500);
    const r = { top: await h.ev(`topOf(rows[${i}])`), sheet: h.sheet.read(`Log!H${row}:L${row}`)[0].map(String), errs: h.errs.slice(0, 2) }; await h.browser.close(); return r; };
  const [a, b, c] = await Promise.all([leave("100", true), leave("100", false), set2()]);
  for (const [t, r] of [["", a], [", the cursor still in the box", b]]) check(`100 typed, then Today${t}: Today keeps its own header`, r.route === "today" && r.top === 100 && /today/i.test(r.head) && !r.errs.length, r);
  check("100 typed, then Save on set 2 with the cursor still in the box: set 2 reaches the sheet", c.top === 100 && c.sheet[1] === "12" && c.sheet[3] === "11" && !c.errs.length, c);
  // a browser that sends no focusout for a box that is already gone: the last redraw of the save still comes
  { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true });
    const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); curEx = slideIx(dayRows(week, day), x); x._setup = "load"; render(); return rows.indexOf(x); })()`);
    await h.page.evaluate(() => { const f = HTMLInputElement.prototype.addEventListener; HTMLInputElement.prototype.addEventListener = function (t, ...a) { if (t !== "focusout") f.call(this, t, ...a); }; });
    await logSet(h, i, 0, 12, 2, 100); await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-mtop]`).focus(), i); await h.page.keyboard.type("100"); await until(h, "!saving.size"); await h.page.waitForTimeout(300);
    await h.ev(`(() => { const f = trainHeader; window.__n = 0; trainHeader = () => { window.__n++; f(); }; })()`); await h.page.waitForTimeout(600); const wait = await h.ev("window.__n");
    await h.page.keyboard.press("Tab"); await h.page.waitForTimeout(1500); const r = { wait, after: await h.ev("window.__n"), top: await h.ev(`topOf(rows[${i}])`), errs: h.errs.slice(0, 2) }; await h.browser.close();
    check("no focusout from the browser: no redraw while typing, one after it, 100 saved", r.wait === 0 && r.after === 1 && r.top === 100 && !r.errs.length, r); }
  // on a slow signal the cardio sessions arrive while the number is typed, and Train is drawn again for them
  { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); await rested(h);
    const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); curEx = slideIx(dayRows(week, day), x); x._setup = "load"; render(); return rows.indexOf(x); })()`);
    await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-mtop]`).focus(), i); await h.page.keyboard.type("10");
    await h.ev(`(() => { const f = render; window.__n = 0; render = () => { window.__n++; f(); }; D.cardio = undefined; loadCardio(); })()`); await until(h, "D.cardio !== undefined"); await h.page.waitForTimeout(600);
    const r = { mid: await h.ev(`topOf(rows[${i}])`), wait: await h.ev("window.__n"), free: await h.ev("!cdLoading") }; await h.page.keyboard.type("0"); await h.page.keyboard.press("Tab"); await until(h, "!cdLoading"); await h.page.waitForTimeout(500);
    Object.assign(r, { after: await h.ev("window.__n"), top: await h.ev(`topOf(rows[${i}])`), errs: h.errs.slice(0, 2) }); await h.browser.close();
    check("100 typed while the cardio sessions load: 100 is saved, Train is drawn after it, and a newer read can start", r.mid === null && r.free && r.wait === 0 && r.after >= 1 && r.top === 100 && !r.errs.length, r); }
})();
