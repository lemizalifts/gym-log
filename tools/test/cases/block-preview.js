// FR8 (AF23, picked 22 Dec): "Whole block" on Plan › Program: a bar per week (hard sets), reps in reserve under it, this week
// red, deload green.
const { open, check } = require("../lib.js");
const read = h => h.ev(`[...document.querySelectorAll(".ptblk li")].map(l => ({ n: +l.querySelector("b").firstChild.data, rir: l.querySelector("em").lastChild.data, now: l.classList.contains("now"), dl: l.classList.contains("dl"), px: l.querySelector("i").offsetHeight }))`);
const wait = async h => { await h.page.waitForSelector(".ptblk", { state: "attached", timeout: 8000 }); const f = await h.ev(`!!document.querySelector("[data-pbl=block]:not([open])")`); if (!await h.ev(`document.documentElement.classList.contains("dsk")`)) check("on the phone the block is one closed line under the week", f && await h.ev(`!!document.querySelector(".dkwk + [data-pbl=block] + .dkedit")`)); if (f) await h.page.click("[data-pbl=block] summary"); await h.page.waitForSelector(".ptblk", { timeout: 3000 }); };
(async () => {
  let h = await open({ now: "2027-01-06T09:00:00", token: true, hash: "#plan/program" });
  await wait(h);
  const w = await read(h), want = await h.ev(`[...Array(maxWeek())].map((_, i) => rows.filter(x => x.week === i + 1).reduce((a, x) => a + x.sets, 0))`), now = await h.ev(`planFor(today0()).week`);
  check("one bar per week, with the week's planned sets", w.length > 5 && w.map(v => v.n).join() === want.join(), [w, want]);
  check("only this week is marked", w.filter(v => v.now).length === 1 && w[now - 1].now, [now, w]);
  check("only the last week is a deload", w.filter(v => v.dl).length === 1 && w[w.length - 1].dl);
  check("a week with more sets has a taller bar", Math.max(...w.map(v => v.px)) === w.find(v => v.n === Math.max(...want)).px && w[w.length - 1].px < w[0].px, w);
  check("reps in reserve: week 1 is 2, the deload 3–4", w[0].rir === "2" && w[w.length - 1].rir === "3–4", w);
  check("the edit button is still under the block", await h.ev(`!!document.querySelector("[data-pbl=block] + .dkedit [data-act=pled]")`));
  await h.ev(`settings.deloadW = [5]; render(); 1`);
  const d = await read(h);
  check("an accepted deload week shows fewer sets, green, 3–4", d[4].dl && d[4].n < w[4].n * 0.75 && d[4].rir === "3–4" && d[5].n === w[5].n, d);
  await h.ev(`settings.deloadW = []; settings.strict = "careful"; render(); 1`);
  const c = await h.ev(`(() => { const s = strictOf(); render(); return [s, STRICT[s][1]]; })()`), cr = await read(h);
  check("the Careful setting adds its rep in reserve", c[1] === 1 ? cr[0].rir === "3" : false, [c, cr[0]]);
  await h.ev(`rows.forEach(x => { if (x.week === 1) { x.plain = "Back squat"; x.rir = x.rirBase = "1"; } }); settings.strict = "push"; render(); 1`);
  check("Push keeps 1 rep in reserve on the heavy lifts, as Train does", (await read(h))[0].rir === "1" && await h.ev(`STRICT[strictOf()][1] < 0 && heavySBD("Back squat")`), (await read(h))[0]); await h.ev(`settings.strict = "careful"; render(); 1`);
  const sk = await h.ev(`(() => { const f = () => +document.querySelectorAll(".ptblk li b")[4].firstChild.textContent; render(); const a = f(), n = dayRows(5, "D1").reduce((q, x) => q + (x.setsBase ?? x.sets ?? 0), 0); settings.rvMiss = { "5|D1": "skip" }; render(); const b = f(); settings.rvMiss = {}; render(); return [a, b, n, f()]; })()`);
  check("a skipped session is not counted, and counts again when it is brought back", sk[1] === sk[0] - sk[2] && sk[2] > 0 && sk[3] === sk[0], sk);
  await h.ev(`rows.splice(0, rows.length, ...rows.filter(x => x.week < 2)); mwC = dlC = null; render(); 1`);
  check("a one-week plan has no card", !(await h.ev(`!!document.querySelector(".ptblk")`)));
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  // a DELOAD picked in the Sunday review of week 2, on a plan with fixed numbers in the Log: the card equals Train
  for (const [what, cols] of [["one muscle group", [54]], ["every group", [54, 59, 64, 66]]]) {
    h = await open({ now: "2026-12-30T09:00:00", token: true, hash: "#plan/program", mut: D => { while (D.review.length < 4) D.review.push([]); const r = D.review[2]; while (r.length < 70) r.push(""); r[0] = "2"; cols.forEach(c => { r[c] = "DELOAD"; }); } }); await wait(h);
    const c3 = (await read(h))[2], tr = await h.ev(`(() => { const o = { n: 0, rir: {} }, w0 = week, d0 = day; week = 3; for (const c of ["D1", "D2", "D3", "D4", "D5", "D6"]) { day = c; applyMode(); for (const x of dayRows(3, c)) { o.n += x.sets; const r = String(x.rir).split(",")[0].replace("-", "–"); o.rir[r] = (o.rir[r] || 0) + x.sets; } } week = w0; day = d0; return { n: o.n, full: rows.filter(x => x.week === 3).reduce((a, x) => a + (x.setsBase ?? x.sets), 0), rir: Object.keys(o.rir).sort((a, b) => o.rir[b] - o.rir[a])[0] }; })()`);
    check("a deload picked for " + what + ": the card equals Train", c3.n === tr.n && c3.rir === tr.rir && tr.n < tr.full, [c3, tr]);
    await h.browser.close();
  }
  for (const [vp, theme] of [[[320, 640], "light"], [[390, 844], "dark"], [[1440, 900], "light"]]) {
    h = await open({ now: "2027-01-06T09:00:00", token: true, hash: "#plan/program", vp, settings: { theme } }); await wait(h);
    const bad = await h.ev(`(() => { const o = [], ls = [...document.querySelectorAll(".ptblk li")]; ls.forEach((l, i) => { const r = document.createRange(), x = ls[i + 1]; if (!x) return; r.selectNodeContents(l.querySelector("em").lastChild); const a = r.getBoundingClientRect(), s = document.createRange(); s.selectNodeContents(x.querySelector("em").lastChild); if (a.right > s.getBoundingClientRect().left) o.push(i); }); return [o, document.documentElement.scrollWidth - innerWidth]; })()`);
    check(vp[0] + " px: no texts touch, no sideways scroll", !bad[0].length && bad[1] <= 0, bad);
    if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + "/block-" + vp[0] + ".png" });
    const w12 = await h.ev(`(() => { const w1 = rows.filter(x => x.week === 1); for (let w = maxWeek() + 1; w <= 12; w++) rows.push(...w1.map(x => ({ ...x, week: w, rir: "2–3", rirBase: "2–3" }))); mwC = dlC = null; render(); const l = [...document.querySelectorAll(".ptblk li")], o = [], R = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
      l.forEach((e, i) => { const x = l[i + 1]; if (x) for (const f of [n => R(n.querySelector("em").lastChild), n => R(n.querySelector("b").firstChild), n => R(n.querySelector("span[aria-hidden]"))]) { const a = f(e), b = f(x); if (a.bottom > b.top && a.right + 1 > b.left && a.left < b.left) o.push(i + 1); } }); return [l.length, o, document.documentElement.scrollWidth - innerWidth]; })()`);
    check(vp[0] + " px: a 12-week block fits too", w12[0] === 12 && !w12[1].length && w12[2] <= 0, w12);
    if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + "/block12-" + vp[0] + ".png" });
    await h.browser.close();
  }
})();
