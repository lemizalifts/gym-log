/* TBAR4: the phone Today bar is one row (arrow, title and its line, arrow, buttons) and nothing in it is cut or overlaps
   on small phones, with larger text, on past days, in a Deload week or outside the block. The PC keeps its two rows. */
const { open } = require("../lib.js");
let bad = 0; const ok = (c, n, x) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + n + (c || x === undefined ? "" : " " + JSON.stringify(x))); };
const read = h => h.page.evaluate(() => {
  const t = document.getElementById("top"), q = s => t.querySelector(s), box = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, c: (b.left + b.right) / 2, m: (b.top + b.bottom) / 2 }; };
  const txt = e => { const r = document.createRange(); r.selectNodeContents(e); return box(r); };
  const [p, n] = ["dprev", "dnext"].map(a => box(q(`[data-act=${a}]`))), h1 = txt(q("h1")), subs = [...q(".sub").children].map(box), bt = box(q(".tbtns"));
  const hit = getComputedStyle(q("[data-act=dprev]"), "::after"), all = [p, n, h1, ...subs, bt];
  return { h: t.offsetHeight, title: q("h1").textContent, sub: q(".sub").innerText.replace(/\s+/g, " "), dis: q("[data-act=dnext]").disabled, back: !!q("[data-act=dtoday]"), hit: [parseFloat(hit.width), parseFloat(hit.height)],
    side: document.documentElement.scrollWidth - innerWidth, out: Math.max(...all.map(b => b.r)) - innerWidth, wrap: !!q(".trwrap"),
    clash: [h1, ...subs].some(b => b.l < p.r - .5 || b.r > n.l + .5), btn: n.r > bt.l && n.b > bt.t, off: Math.abs(h1.c - (p.r + n.l) / 2), subOff: subs.length ? Math.abs((Math.min(...subs.map(b => b.l)) + Math.max(...subs.map(b => b.r))) / 2 - h1.c) : 0, line: Math.max(...subs.map(b => b.m)) - Math.min(...subs.map(b => b.m)) };
});
const at = async (o = {}) => { const h = await open({ hash: "#today", token: true, now: o.now || "2026-12-23T09:00:00", vp: o.vp || [390, 844], settings: o.ts ? { textSize: o.ts } : {}, ls: { "gl.practiceAsked": true, "gl.privacySeen": "2099-01-01" }, mut: D => D.daily.forEach(r => { r[4] = o.phase || "Build"; }) });
  if (o.ts) await h.page.evaluate(ts => { document.documentElement.dataset.ts = ts; dispatchEvent(new Event("resize")); }, o.ts);
  await h.page.waitForTimeout(500); return h; };
const tap = async (h, a) => { await h.page.evaluate(a => document.querySelector(`#top [data-act=${a}]`).click(), a); await h.page.waitForTimeout(300); };
const fits = (n, r) => ok(r.side <= 0 && r.out <= 0 && !r.clash && !r.btn && r.off < 2 && r.subOff < 2, n + ": nothing cut, overlapping or off centre", r);
(async () => {
  let h = await at(), r = await read(h);
  ok(r.h <= 60, "390 px: the bar is 60 px or less", r.h); ok(r.line < 1.5, "390 px: date, week and ring share one middle line", r.line);
  ok(/^Wed 23 · Week \d+$/.test(r.sub), "the line is the date and week, no Build", r.sub); ok(r.dis && !r.back, "today: › is off, no Back to today");
  ok(Math.min(...r.hit) >= 44, "the arrows keep a 44 px tap area", r.hit); fits("390 px today", r);
  await tap(h, "dprev"); r = await read(h); ok(/22 Dec/.test(r.title) && r.sub.toLowerCase() === "back to today" && !r.dis, "a past day: its date and Back to today", r); ok(r.h <= 60, "a past day keeps the height", r.h); fits("390 px past day", r);
  await tap(h, "dtoday"); r = await read(h); ok(r.title === "Today", "Back to today goes back", r.title); ok(!h.errs.length, "no errors", h.errs); await h.browser.close();
  for (const [w, ts] of [[320], [360], [375], [430], [390, "l"], [390, "xl"], [320, "l"], [320, "xl"], [280]]) {
    h = await at({ vp: [w, 700], ts, phase: "Deload" }); r = await read(h); const n = `${w} px${ts ? " text " + ts : ""}`;
    ok(/Deload/.test(r.sub), n + ": Deload stays", r.sub); fits(n + " Deload", r);
    await tap(h, "dprev"); fits(n + " past day", await read(h)); await h.browser.close();
  }
  for (const [now, t] of [["2026-10-01T09:00:00", "Before your start"], ["2028-01-05T09:00:00", "After the block"]]) for (const w of [320, 390]) {
    h = await at({ now, vp: [w, 700] }); r = await read(h); ok(r.title === "Today" && r.sub.includes(t), `${w} px outside the block: ${t}`, r.sub); fits(`${w} px ${t}`, r); await h.browser.close(); }
  h = await at({ now: "2028-01-05T09:00:00", vp: [320, 700] }); const tall = [], days = await h.ev("D.daily.length");
  for (let i = 0; i < days; i++) { await h.ev(`tDay = ${i}; render(); 1`); const [px, t] = await h.page.evaluate(() => [document.getElementById("top").offsetHeight, document.querySelector("#top h1").textContent]); if (px > 60) tall.push(t + " " + px); }
  ok(days > 100 && !tall.length, `320 px: all ${days} days of the block keep one row, also the widest dates`, tall); await h.browser.close();
  h = await at({ vp: [1280, 900] }); r = await h.page.evaluate(() => [!!document.querySelector("#top .row2 .daynav"), !!document.querySelector("#top .tbar"), document.querySelector("#top .sub").textContent]);
  ok(r[0] && !r[1] && /^Wed,? 23 Dec · Week \d+ · Build$/.test(r[2]), "the PC bar is as before", r); await h.browser.close();
  console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
})();
