/* After PR 754: a load over the machine's heaviest setting still came from last time's load, a saved working weight and Find my working weight. */
const { open, check } = require("../lib.js");
const EX = "Leg press (feet low)", P = JSON.stringify(EX);
const mut = (L, reps, rir, flag) => D => { const v = D.log.find(r => r[0] === "1" && r[26] === EX); while (v.length < 32) v.push(""); v[7] = String(L); [8, 10, 12].forEach(k => { v[k] = String(reps); v[k + 1] = String(rir); }); for (let k = 29; k < 32; k++) v[k] = String(L); };
const start = (o, m) => open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: m, settings: o });
const X = `dayRows(week, day).find(y => y.plain === ${P})`;
const show = h => h.ev(`(() => { const x = ${X}; curEx = slideIx(dayRows(week, day), x); render(); const c = coach(x), el = document.querySelector('.card[data-i="' + rows.indexOf(x) + '"]'); return { load: c.load, reps: c.reps, t: c.t, why: c.why, box: el.querySelector("[data-a=load]").value, card: el.querySelector(".coach").innerText, all: el.innerText.replace(/Last time.*/g, "") }; })()`);
(async () => {
  // last time 120 kg, the maximum is 100: each reason to hold the load
  for (const [name, js] of [["pain", `p.flag = "P5"`], ["form", `p.flag = "FM"`], ["Hold progress", `settings.hold = true`], ["deload", `settings.deloadW = [x.week]`]]) {
    const run = async top => { const h = await start({}, mut(120, 12, name === "deload" || name === "pain" ? 1 : 4)); await h.ev(`(() => { const x = ${X}, p = prevDone(x); ${js}; settings.mtop = ${top ? `{ [mk(x)]: ${top} }` : "{}"}; })()`).catch(e => console.log(name, e.message)); const r = await show(h); r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
    const a = await run(0), b = await run(100);
    check(`${name}: over the maximum without one`, +a.box > 100, a);
    check(`${name}: at most the maximum, same reps and reason`, b.load === 100 && +b.box <= 100 && b.reps === a.reps && b.t === a.t && b.why === a.why && /Heaviest setting: 100 kg/.test(b.card) && !b.errs.length, b);
  }
  { const h = await start({}, mut(120, 12, 1)), low = top => h.ev(`(() => { const x = ${X}; settings.mtop = ${top ? `{ [mk(x)]: ${top} }` : "{}"}; return [r3Load(x, 120), r3Load(x, 100), coach(x).load]; })()`);
    const a = await low(0), b = await low(100); check("a low first set of 120 kg today: the rest of the sets are at most the maximum", a[0] > 100 && b[0] === 100 && b[1] === a[1] && a[1] < 100, [a, b]); await h.browser.close(); }
  // last time only strength sets: the coach has no number, and the box fills in last week's load. Under the maximum it stays exactly as it was
  { const h = await start({}, mut(62.25, 3, 1)), last = top => h.ev(`(() => { const x = ${X}; prevDone(x).s.forEach(z => { z.v = "str"; }); x.last = "${top ? "120" : "62.25"} kg x 3, 3, 3"; settings.mtop = ${top ? `{ [mk(x)]: ${top} }` : "{}"}; })()`);
    await last(0); let r = await show(h); check("no maximum: last week's 62.25 kg is not rounded", r.box === "62.25", r);
    await last(100); r = await show(h); check("last week's 120 kg stops at 100 in the box", r.box === "100", r);
    await h.ev(`${X}.last = "60kg x 8"`); r = await show(h); check("a Last cell typed by hand is not read as 608 kg", r.box === "60kg x 8", r); await h.browser.close(); }
  // the back-off sets and the name of the next lift (sess.js) ask the same capTop
  { const src = require("fs").readFileSync(require("path").join(__dirname, "../../../sess.js"), "utf8"), h = await start({}, mut(100, 12, 1));
    const cap = await h.ev(`(() => { const x = ${X}; settings.mtop = { [mk(x)]: 100 }; const a = [capTop(x, 102.5), capTop(x, 97.5), capTop(x, null)]; settings.mtop = {}; return [...a, capTop(x, 102.5)]; })()`);
    check("back-off sets and the next lift stop at the maximum", JSON.stringify(cap) === "[100,97.5,null,102.5]" && /W: A\.capTop\(x,/.test(src) && /A\.capTop\(y, num\(String\(A\.lastOf/.test(src), cap); await h.browser.close(); }
  // a saved working weight of 140 and Find my working weight, on a lift with no history
  const h = await start({}), S = f => h.ev(f), none = `rows.forEach(y => { if (y.plain === ${P} && y.week < week) y.s.forEach(z => { z.reps = ""; }); }); hrows.length = 0;`;
  await S(`(() => { const x = ${X}; ${none} settings.ptWW = { [mk(x)]: 140 }; })()`);
  let r = await show(h); check("no maximum: the saved 140 kg is offered", r.box === "140" && /Your working weight is 140 kg/.test(r.card), r);
  await S(`settings.mtop = { [mk(${X})]: 100 }`); r = await show(h);
  check("maximum 100: the box and the text stop at 100, the saved 140 stays", r.box === "100" && /Heaviest setting: 100 kg/.test(r.card) && !/140/.test(r.all) && await S(`settings.ptWW[mk(${X})]`) === 140, r);
  await S(`settings.mtop = {}; settings.ptWW = {}; settings.startW = { ${P}: 130 }`); r = await show(h); const was = r.box;
  await S(`settings.mtop = { [mk(${X})]: 100 }`); r = await show(h); check("a start weight from the plan file stops too", was === "130" && r.box === "100", [was, r]);
  await S(`settings.startW = {}; render()`); await h.page.waitForTimeout(300);
  await h.page.evaluate(n => document.querySelector(`[data-pt=ww][data-n="${n}"]`).click(), await S(`[...document.querySelectorAll("[data-pt=ww]")].map(b => b.dataset.n).find(n => n === ${P} || n === String(rows.indexOf(${X})) || n === String(${X}.r))`)); await h.page.waitForTimeout(400);
  const calc = async w => { await h.page.fill("#ptwwW", String(w)); await h.page.fill("#ptwwR", "10"); await S(`document.querySelector("[data-pt=wwgo]").click()`); return h.page.evaluate(() => ({ out: document.querySelector("#ptwwOut").innerText, btn: document.querySelector("[data-pt=wwuse]").textContent, w: +document.querySelector("[data-pt=wwuse]").dataset.w })); };
  r = await calc(60); check("Find my working weight under the maximum: as before", r.w < 100 && r.btn === `Use ${r.w} kg` && !/heaviest/.test(r.out), r);
  r = await calc(130); check("Find my working weight over the maximum: 100 kg", r.w > 100 && r.btn === "Use 100 kg" && /working weight: 100 kg, your heaviest setting, for \d+ reps or more/.test(r.out), r);
  const w = r.w; await S(`document.querySelector("[data-pt=wwuse]").click()`); await h.page.waitForTimeout(400); r = await show(h);
  check("after Use: 100 in the box, the measured number is what is saved", r.box === "100" && await S(`settings.ptWW[mk(${X})]`) === w, r);
  await S(`settings.mtop = {}`); r = await show(h); check("maximum removed: the measured number comes back", +r.box === w, r);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
