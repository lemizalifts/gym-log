/* SP1-SP10 (Kyle's marks 20 Dec on the small-phone check): the gym question is not in Train's sticky top, setup's gym page
   counts as the answer, the top folds while you scroll, muscle tiles fit at 320, sheet titles wrap, six Progress tabs stay on
   one row, first-day hints sit in the page, and setup opens Train on the lifting plan. */
const { open, check, logSet } = require("../lib.js");
const LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.privacySeen": "2099-01-01" };
const LOG = `for (const w of [1,2,3]) rows.filter(x => x.week === w && ["D1","D2","D3"].includes(x.day)).forEach(x => { x.load = String(40 + w * 5); x.s.forEach(z => { z.reps = "8"; z.rir = "2"; }); x.hard = String(x.s.length + w); }); render(); 1`;
(async () => {
  // SP1: the first gym question, iPhone SE
  let h = await open({ hash: "#train", now: "2027-01-06T09:00:00", vp: [320, 568], token: true, ls: LS }); await h.page.waitForTimeout(900);
  const g = await h.page.evaluate(() => ({ inTop: !!document.querySelector("#top .gymq"), inView: !!document.querySelector("#view > #gymslot .gymq"), top: document.getElementById("top").getBoundingClientRect().height }));
  check("SP1 the gym question is at the top of the page, not in the part that stays on screen", !g.inTop && g.inView && g.top < 360, g);
  await h.page.evaluate(() => scrollTo(0, 600)); await h.page.waitForTimeout(400);
  check("SP1 scrolled down, an exercise card shows under the top part", await h.page.evaluate(() => { const t = document.getElementById("top").getBoundingClientRect().bottom, c = [...document.querySelectorAll("#view .card[data-i]")].some(e => { const r = e.getBoundingClientRect(); return r.bottom > t + 80 && r.top < innerHeight - 60; }); return c; }));
  // SP2 replaced by Kyle 21 Dec 17:27 (Train top A, no collapse: "my page keeps moving"): the top is short and keeps one size
  const f = await h.page.evaluate(() => ({ h: Math.round(document.getElementById("top").getBoundingClientRect().height), list: [...document.querySelectorAll("#deck .tll")].filter(b => b.offsetHeight).length }));
  await h.page.evaluate(() => scrollTo(0, 0)); await h.page.waitForTimeout(300);
  const steps = []; for (let y = 10; y <= 400; y += 10) { await h.page.mouse.wheel(0, 10); await h.page.waitForTimeout(30); steps.push(await h.page.evaluate(() => Math.round(document.getElementById("top").getBoundingClientRect().height))); }
  check("Train top A: short (under 130 px at 320 px wide), and every other lift is a line", f.h < 130 && f.list > 2, f);
  check("Train top A: the top keeps one size while scrolling (no fold)", steps.every(v => v === f.h), { f: f.h, steps: [...new Set(steps)] });
  // hq:review: at 320 px the session clock went into the hidden week picker; it now sits beside the avatar
  await logSet(h, await h.ev("rows.indexOf(dayRows(week, day)[0])"), 0, 8, 2, 40); await h.page.waitForTimeout(800);
  check("Train top A: the session clock shows at 320 px", await h.page.evaluate(() => { const c = document.querySelector("#top .mo-clk"); return !!c && !c.closest(".trpick") && c.getBoundingClientRect().width > 0; }));
  await h.page.click("#gymslot [data-gym=later]"); await h.page.waitForTimeout(300);
  check("SP1 Not now removes the question", await h.page.evaluate(() => !document.querySelector(".gymq")));
  // SP5: Swap sheet title wraps
  await h.page.evaluate(() => { const s = document.querySelector(".card select[data-a=swap]"); s.value = "__other"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await h.page.waitForTimeout(600);
  const t = await h.page.evaluate(() => { const e = [...document.querySelectorAll(".sheet.on .sheethead h2, #picker .sheethead h2")].find(x => x.offsetWidth); return e && { t: e.textContent, cut: e.scrollWidth > e.clientWidth + 1, lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) }; });
  check("SP5 the Swap title shows the whole exercise name", t && /^Swap /.test(t.t) && !t.cut && t.lines >= 2, t);
  check("no page errors (Train 320)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // PC: the gym question stays in the header, in view
  h = await open({ hash: "#train", now: "2027-01-06T09:00:00", vp: [1366, 800], token: true, ls: LS }); await h.page.waitForTimeout(1200);
  const pc = await h.page.evaluate(() => { const q = document.querySelector(".gymq"); if (!q) return null; const r = q.getBoundingClientRect(); return { inTop: !!q.closest("#top"), y: Math.round(r.top), slot: !!document.getElementById("gymslot") }; });
  check("SP1 PC: the gym question stays in the header, in view", pc && pc.inTop && !pc.slot && pc.y < 800, pc);
  await h.browser.close();
  // SP4: muscle tiles at 320
  h = await open({ hash: "#progress", now: "2027-01-06T09:00:00", vp: [320, 568], ls: LS }); await h.ev(LOG); await h.page.waitForTimeout(900);
  const m = await h.page.evaluate(() => [...document.querySelectorAll(".sglist > *")].filter(t => { const n = t.querySelector(".sgn").getBoundingClientRect(), v = t.querySelector(".sgv").getBoundingClientRect(), l = t.querySelector(".sgt"), r = t.getBoundingClientRect(); return n.right > v.left - 2 || l.getBoundingClientRect().right > r.right - 2 || l.scrollWidth > l.clientWidth + 1; }).map(t => t.textContent.trim().slice(0, 30)));
  check("SP4 muscle tiles at 320: no number touches a name, no level line leaves its tile", m.length === 0 && await h.page.evaluate(() => document.querySelectorAll(".sglist > *").length > 5), m);
  // SP8: six tabs on one row
  await h.ev('(settings.trMode = "cardio", settings.cardioPlan = true, saveSettings(), location.hash = "#progress/body", 1)'); await h.page.waitForTimeout(700);
  const s8 = await h.page.evaluate(() => { const a = [...document.querySelectorAll("#top .seg a")], tops = new Set(a.map(x => Math.round(x.getBoundingClientRect().top))), on = document.querySelector("#top .seg a.on").getBoundingClientRect(); return { n: a.length, rows: tops.size, onIn: on.left >= 0 && on.right <= innerWidth, sx: document.documentElement.scrollWidth > innerWidth }; });
  check("SP8 Cardio's six Progress tabs are one row, the open tab in view, no sideways page scroll", s8.n === 6 && s8.rows === 1 && s8.onIn && !s8.sx, s8);
  check("no page errors (Progress 320)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // SP9: first-day hint is in the page
  h = await open({ hash: "#today", now: "2027-01-06T09:00:00", vp: [320, 568], ls: { "gl.privacySeen": "2099-01-01" } }); await h.page.waitForTimeout(900);
  const hn = await h.page.evaluate(() => { const e = document.querySelector(".holdn"); return e && { inView: !!e.closest("#view"), pos: getComputedStyle(e).position, t: e.textContent }; });
  check("SP9 the first-day hint is a line in the page, not a pill over it", hn && hn.inView && hn.pos === "static" && /Hold a tab/.test(hn.t), hn);
  await h.ev("render(); 1"); await h.page.waitForTimeout(200);
  check("SP9 it stays after a redraw in the same visit", await h.page.evaluate(() => !!document.querySelector("#view .holdn")));
  check("the hint is no black block and the gym strip has no line under it", await h.page.evaluate(() => { const g = getComputedStyle(document.querySelector("#gymslot>:is(.gymat,.gymq)") || document.body), n = getComputedStyle(document.querySelector("#view .holdn")); return n.backgroundColor !== getComputedStyle(document.documentElement).color && !/18, 18, 18/.test(n.backgroundColor) && g.borderBottomWidth === "0px"; }));
  await h.browser.close();
  // SP1 + SP10 through setup's finish: no gym typed = no second ask; Train opens on the lifting plan even with a cardio style first
  h = await open({ hash: "#today", now: "2027-01-06T09:00:00", vp: [320, 568], ls: Object.assign({ "gl.onboarded": false }, LS), settings: { sheetMode: "own", gymSkip: null } }); await h.page.waitForTimeout(800);
  const fin = await h.ev(`(async () => { Object.assign(ob, { name: "Jo", gender: "na", std: "m", age: 45, goals: ["cardio", "health"], styles: ["engine"], exp: "start", wdays: [1, 3], mins: 60, act: "some", hcm: 170, wkg: 74, gym: "", wear: "None", split: (splitRecs("start", 2, 60, [])[0] || [])[0] || "fb" }); ob.start = isoDay(obStarts()[0]); await obFinish(); return { mode: settings.trMode, skip: settings.gymSkip }; })()`).catch(e => ({ err: String(e) }));
  check("SP10 setup with a cardio style first still opens Train on the lifting plan", fin.mode === "lift", fin);
  check("SP1 setup's gym page left empty means Train does not ask again", fin.skip >= "2999", fin);
  await h.browser.close();
})();
