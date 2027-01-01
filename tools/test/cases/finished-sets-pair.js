/* Kyle 28 Dec, FS43: each finished set on a phone is one ticket on its own line. Every part stands in a straight column and on one centre line, with
   and without partials. Clear has room for its text and moves nothing. The last taps of a quick double tap on Save never reach what moved under the finger. */
const { open, check } = require("../lib.js");
const S = (load, reps, o) => ({ load: String(load), reps: String(reps), rir: "0", part: "", side: "", v: "", ...o });
(async () => {
  const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", token: true, touch: true, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-23" } }), P = h.page;
  await P.waitForTimeout(700);
  const C = await h.ev(`(() => { const r = rows.find(r => r.plain === "Hack squat" && r.week === week); while (r.s.length < 4) r.s.push({ ...r.s[0] }); r.sets = 4; goEx(slides(dayRows(week, day)).findIndex(g => g.includes(r)), false); return '.card[data-i="' + rows.indexOf(r) + '"]'; })()`);
  const put = async (sets, w = 402, ts = "") => { await P.setViewportSize({ width: w, height: w < 375 || ts ? 1000 : 844 });
    await h.ev(`(() => { const r = rows[+${JSON.stringify(C)}.match(/\\d+/)[0]]; r.s.forEach((z, k) => Object.assign(z, { load: "", reps: "", rir: "", part: "", side: "", v: "" }, ${JSON.stringify(sets)}[k] || {})); trSetOpen = ""; settings.ts = "${ts}"; applyTheme(); $("view").innerHTML = ""; render(); document.querySelector(${JSON.stringify(C)} + " .load").scrollIntoView({ block: "center" }); })()`); await P.waitForTimeout(250); await P.evaluate(c => Promise.all([...document.querySelectorAll(c + " .save")].flatMap(e => e.getAnimations()).map(x => x.finished.catch(() => 0))), C);
    return P.evaluate(c => { const R = e => e.getBoundingClientRect(), all = [...document.querySelectorAll(c + " .set.saved")], less = R(document.querySelector(c + " [data-a=setless]")), more = R(document.querySelector(c + " [data-a=setmore]")), open = document.querySelector(c + " .set:not(.saved)"), z = all.length ? R(all[0]).height / all[0].offsetHeight : 1;
      // the height and width of the area where a tap really reaches each part
      const area = (e, f = 1) => { const r = R(e), mx = r.x + r.width * f / 2, my = r.y + r.height / 2, hit = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && q.closest("button") === e; }; let a = 0, d = 0; for (let y = -40; y <= 40; y++) a += hit(mx, my + y); for (let x = -40; x <= 40; x++) d += hit(mx + x, my); return [d / z, a / z]; };
      const ink = q => { const g = document.createRange(); g.selectNodeContents(q); return g.getBoundingClientRect(); }, mid = q => { const r = R(q); return (r.top + r.bottom) / 2; };
      const boxes = [less, more, ...all.map(R), ...(open ? [R(open)] : [])], meet = (a, b) => a.left < b.right - .6 && b.left < a.right - .6 && a.top < b.bottom - .6 && b.top < a.bottom - .6;
      return { over: boxes.some((a, i) => boxes.some((b, j) => j > i && meet(a, b))), beside: !!all.length && less.top < R(all.at(-1)).bottom - 1, inside: boxes.every(b => b.left >= 0 && b.right <= innerWidth + 1),
        sets: all.map(e => { const f = e.querySelector(".fsl"), t = e.querySelector(".save"), b = f.querySelector("b"), keys = [...f.querySelectorAll("u>i")].filter(q => q.offsetWidth), sm = f.querySelector("small"), parts = [b, ...keys, ...(sm.textContent ? [sm] : [])], row = R(e);
          return { y: Math.round(row.y), h: e.offsetHeight, x: [row.left, row.right, R(b).left, R(b).right, keys[0] ? R(keys[0]).left : 0, R(t).left, R(t).right].map(v => Math.round(v)).join(), low: [b, t].map(q => Math.abs(mid(q) - (row.top + row.bottom) / 2) / z), keyMid: keys.length ? (mid(keys[0]) - row.top) / z : 0, on: f.querySelector("u>.on")?.textContent, small: sm.textContent,
            tick: area(t), set: area(f), cut: parts.some((q, n) => { const g = ink(q), r = R(q); return g.right > Math.min(r.right, R(t).left) + 1 || g.left < r.left - 1 || g.top < row.top - 1 || g.bottom > row.bottom + 1 || parts.some((w, m) => m > n && meet(r, R(w))); }) }; }), btn: [...document.querySelectorAll(c + " .mo-setab button:not(:disabled)")].map(e => { e.scrollIntoView({ block: "center" }); const a = area(e); document.querySelector(c + " .load").scrollIntoView({ block: "center" }); return a; }) }; }, C); };
  const same = (o, f) => new Set(o.sets.map(f)).size === 1;
  const clean = o => !o.over && !o.beside && o.inside && same(o, z => z.x) && same(o, z => z.h) && new Set(o.sets.map(z => z.y)).size === o.sets.length && o.sets.every(z => !z.cut && z.low.every(v => v <= 1)), ok44 = o => o.sets.every(z => z.tick[0] >= 44 && z.tick[1] >= 44 && z.set[1] >= 44);
  const kyle = [S(100, 8, { part: "2" }), S(100, 8), S(100, 7, { part: "1", rir: "1" }), S(90, 10), S(90, 9, { part: "4" })], hard = [S(282.5, 12, { rir: "4", part: "2" }), S(102.5, 12, { v: "str", rir: "" }), S(40, 7, { side: "8/7" }), S(20, 15, { part: "1", v: "drop" })];
  const long = [S(1282.5, 12, { rir: "4", part: "4", v: "drop" }), S(1000, 20, { part: "4", v: "drop" }), S(102.5, 12, { rir: "4" })];
  for (const w of [390, 402, 430]) for (const n of [1, 2, 3, 4, 5]) { const o = await put(kyle.slice(0, n), w); check(`${w} px, ${n} finished: each on its own line, equal rows, one straight column of ticks`, o.sets.length === n && clean(o) && ok44(o) && same(o, z => z.keyMid) && o.btn.every(b => b[0] >= 42 && b[1] >= 40), o); }
  for (const w of [320, 375, 390, 430]) for (const ts of ["", "l", "xl"]) for (const [name, q] of [["three", kyle.slice(0, 3)], ["hard", hard], ["long", long]]) { const o = await put(q, w, ts); check(`${w} px ${ts}, ${name} sets: straight columns, nothing cut or on top of another`, clean(o) && ok44(o), o); }
  { const o = await put(kyle.slice(0, 3)); check("a finished set shows its reps in reserve and its partials in words", o.sets.map(z => z.on + z.small).join() === "0+2 partials,0,1+1 partial", o.sets); }
  { const o = await put([S(1282.5, 12, { rir: "4", part: "4", v: "snatchgrip" })], 320); check("a very long text stays in its row", !o.over && o.sets[0].h === 46 && ok44(o), o); }
  // Kyle 28 Dec "Too squished clear"
  for (const w of [320, 375, 390, 430]) for (const ts of ["", "l", "xl"]) for (const dark of [0, 1]) { await put(kyle.slice(0, 3), w, ts); if (dark) await h.ev("settings.theme = 'dark', applyTheme(), 1");
    const at = () => P.evaluate(c => [...document.querySelectorAll(c + " .set, " + c + " .fsl>*, " + c + ' .set:not([data-k="1"]) .save')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }).join("|"), C), a = await at(); await P.tap(`${C} .set[data-k="1"] .save`); const b = await at();
    const o = await P.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), z = r.width / e.offsetWidth, g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(), row = e.closest(".set").getBoundingClientRect(), hit = y => document.elementFromPoint(r.x + r.width / 2, y) === e, m = (row.top + row.bottom) / 2, set = e.closest(".set").querySelector(".fsl u").getBoundingClientRect(); return { say: e.textContent, room: [(t.left - r.left) / z, (r.right - t.right) / z], tall: hit(m - 21.5 * z) && hit(m + 21.5 * z), free: (r.left - set.right) / z, inside: r.right <= row.right }; }, `${C} .set[data-k="1"] .save`);
    check(`${w} px ${ts}${dark ? " dark" : ""}: Clear has room beside its text, and nothing moves`, o.say === "Clear" && o.room.every(v => v >= 6) && o.tall && o.free >= 4 && o.inside && a === b, { o, a, b }); if (dark) await h.ev("settings.theme = '', applyTheme(), 1"); }
  const two = [S(250, 7), S(230, 9)];
  // each theme has its own letters: Clear must fit in all of them
  for (const skin of ["sugar", "raven", "amp", "rodeo", "daisy", "flannel", "varsity", "arcade"]) { await h.ev(`settings.skin = "${skin}", applyTheme(), 1`); await put(kyle.slice(0, 3), 390); await P.evaluate(() => document.fonts.ready); await P.tap(`${C} .set[data-k="1"] .save`);
    const o = await P.evaluate(s => { const e = document.querySelector(s), g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(), r = e.getBoundingClientRect(); return [e.textContent, t.left - r.left, r.right - t.right]; }, `${C} .set[data-k="1"] .save`); check(`theme ${skin}: Clear has room beside its text`, o[0] === "Clear" && o[1] >= 6 && o[2] >= 6, o); }
  await h.ev("settings.skin = '', applyTheme(), 1");
  { await put([S(100, 8, { rir: "2.5" }), S(100, 8, { rir: "7" }), S(100, 8, { rir: "" })], 390); const o = await P.evaluate(c => [...document.querySelectorAll(c + " .set.saved .fsl>u")].map(u => u.querySelector(".on")?.textContent), C); check("an odd number in reserve from the sheet shows, 7 shows as 4+, empty shows none", o.join() === "2.5,4+,", o); }
  await put(kyle.slice(0, 3), 390); const fill = await P.evaluate(c => ["b", "u>.on", "~.save"].map(q => getComputedStyle(document.querySelector(`${c} .set.saved .fsl${q[0] === "~" ? q : ">" + q}`)).backgroundColor), C);
  check("no black in a finished set: the load has no block, the chosen key has the colour of the tick", fill[0] === "rgba(0, 0, 0, 0)" && fill[1] === fill[2], fill);
  { const o = await put([S(250, 7), {}, S(230, 8), S(230, 8)]); check("a set skipped in between: nothing on top of another", !o.over && !o.sets.some(z => z.cut), o); }
  { const o = await put([{}, S(230, 8)]); check("set 1 not done yet: Remove and Add stay under the sets", !o.beside && !o.over, o); }
  { await put(two); const at = () => P.evaluate(c => { const y = s => document.querySelector(c + s).getBoundingClientRect().y; return [y(' .set[data-k="0"]'), y(" .mo-setab"), Math.max(...[...document.querySelectorAll(c + ' .set')].map(e => e.getBoundingClientRect().y))]; }, C), a = await at(); await P.tap(`${C} .set[data-k="0"] .fsl`); await P.waitForTimeout(200); const b = await at(); await h.ev("render(), 1"); const d = await at();
    check("set 1 opens in its own place, and Remove and Add go under the sets, also after a redraw", Math.abs(a[0] - b[0]) < 6 && b[1] > b[2] && d[1] > d[2], [a, b, d]); }
  const reps = () => h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s.map(z => z.reps).join()`);
  // what a tap does is as before
  await put(two); const row = k => `${C} .set[data-k="${k}"] `;
  await P.tap(row(1) + ".save"); const arm = await P.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); return [e.textContent, g.getBoundingClientRect().width <= e.clientWidth, r.right <= innerWidth]; }, row(1) + ".save");
  check("the first tap on a tick only asks Clear, in full", arm[0] === "Clear" && arm[1] && arm[2], arm);
  check("and the set is kept", await P.evaluate(s => !!document.querySelector(s), row(1) + ".fsl"));
  if (process.env.SHOT) await P.screenshot({ path: process.env.SHOT });
  await P.tap(row(1) + ".fsl"); await P.waitForTimeout(200); const op = await P.evaluate(([a, b]) => [a, b].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.width, r.height]; }), [row(1), row(1) + ".rir"]);
  await P.tap(row(1) + ".n"); check("the number of an open set adds a partial", await h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s[1].part`) === "1");
  check("a tap on a set opens its boxes on a whole line", op[0][0] > 360 && op[1][0] > 200, op);
  // large text puts the RIR buttons of an open set on a second line: the next set must start below them
  for (const w of [320, 375, 390, 402]) for (const ts of ["", "l", "xl"]) for (const kind of ["sopen", "edited", "nosave"]) { await put([S(250, 7), S(230, 9, { part: "1" })], w, ts);
    const o = await P.evaluate(([s, kind]) => { const e = document.querySelector(s); if (kind === "sopen") e.querySelector(".fsl").click(); else e.classList.add(kind); const g = document.querySelector(s), R = q => q.getBoundingClientRect(); g.scrollIntoView({ block: "center" });
      return { hidden: g.scrollHeight - g.clientHeight, below: R(g.nextElementSibling).top - Math.max(...[...g.querySelectorAll("button,input")].map(q => R(q).bottom)), lost: [...g.querySelectorAll(".rir button")].filter(q => { const r = R(q), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !t || t.closest("button") !== q; }).map(q => q.textContent) }; }, [row(1).trim(), kind]);
    check(`${w} px ${ts}, set 2 ${kind}: each RIR button gets its own tap, the next set is below them and the partial line`, !o.lost.length && o.below > -1 && o.hidden < 6, o); }
  await put([S(250, 7)]); await P.waitForTimeout(1200); await P.fill(row(1) + "[data-a=reps]", "9"); await P.tap(row(1) + '[data-a=rir][data-v="2"]'); const mv = s => P.evaluate(s => document.querySelector(s).getAnimations({ subtree: true }).length, s);
  await P.tap(row(1) + ".save"); await P.waitForTimeout(60); const m1 = await mv(row(1).trim()); await P.waitForTimeout(1100); check("Save plays the motion once and it ends within a second", m1 >= 4 && await mv(row(1).trim()) === 0, m1);
  for (const w of [320, 390]) for (const n of [0, 1]) for (const gap of [90, 250]) { await put(two, w); const q = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + 10, r.y + 22]; }, row(n) + ".fsl");
    await P.touchscreen.tap(...q); await P.waitForTimeout(gap); await P.touchscreen.tap(...q); await P.waitForTimeout(300); const g = await h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s.map(z => z.part || "").join()`), o = await P.evaluate(s => document.querySelector(s).classList.contains("sopen"), row(n).trim());
    check(`${w} px, double tap on set ${n + 1}, ${gap} ms apart: it opens and no partial is added`, !/\d/.test(g) && o, [g, o]); }
  // first check of PR 759: set 2 jumps up beside set 1 on Save, so the second tap of a double tap found Save of set 3 under it
  // the app reads the time between two taps from Date.now(): the test sets it, because a slow machine makes 700 ms longer, and more than 1 s after Save a tap may ask Clear
  const tapAll = async (q, n, gap) => { const t0 = await P.evaluate(() => { window.__now = Date.now; return Date.now(); });
    for (let j = 0; j < n; j++) { await P.evaluate(t => { Date.now = () => t; }, t0 + j * gap); await P.touchscreen.tap(...q); await P.waitForTimeout(gap); } await P.evaluate(() => { Date.now = window.__now; }); };
  const count = () => h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].sets`);
  for (const gap of [120, 300, 700]) { await put([]); await P.waitForTimeout(1200); await P.fill(row(0) + "[data-a=reps]", "7"); await P.tap(row(0) + '[data-a=rir][data-v="0"]'); const n0 = await count(), q = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, row(0) + ".save");
    await tapAll(q, 3, gap); check(`3 taps on Save of set 1, ${gap} ms apart: no set is added or removed`, await count() === n0 && /^7,,/.test(await reps()), [n0, await count(), await reps()]); }
  for (const [taps, gap] of [[2, 120], [2, 250], [2, 700], [4, 180]]) { await put([S(250, 7)]); await P.waitForTimeout(1200);
    for (const [k, n] of [[2, "6"], [1, "8"]]) { await P.fill(row(k) + "[data-a=reps]", n); await P.tap(row(k) + '[data-a=rir][data-v="1"]'); }
    const q = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, row(1) + ".save");
    await tapAll(q, taps, gap);
    await P.waitForTimeout(400); const got = await reps(), err = await P.evaluate(c => document.querySelectorAll(c + " .set .err").length, C);
    check(`${taps} taps on Save, ${gap} ms apart: only that set is saved`, /^7,8,,/.test(got) && !err, [got, err]); }
  await P.tap(row(2) + '[data-a=rir][data-v="0"]');   // a new choice, then Save at once
  await P.tap(row(2) + ".save"); await P.waitForTimeout(400); check("and the next set saves with its own tap", /^7,8,6,/.test(await reps()));
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
