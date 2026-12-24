// Motion on Progress (lab 2 and lab 3 picks): BG3 plate rings, GL2 rank emblem in parts, PS1 score split by lift, PS2 new record
// with a date stamp, PS9 crown on the best week, PS16 range band, SY5 empty plinth, AP14 (= PG4) marker climbs the SBD ladder.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m, x) => { console.log((c ? "PASS " : "FAIL ") + m + (x !== undefined ? "  " + JSON.stringify(x) : "")); if (!c) fail++; };
const NOW = "2027-01-06T09:00:00";   // week 4: weeks 1 to 3 are behind
// log D1 to D3 of weeks 1 to 3, a little heavier each week; hard sets = sets + week, so week 3 has the most
const LOG = `for (const w of [1,2,3]) rows.filter(x => x.week === w && ["D1","D2","D3"].includes(x.day)).forEach(x => { x.load = String(40 + w * 5); x.s.forEach(z => { z.reps = "8"; z.rir = "2"; }); x.hard = String(x.s.length + w); }); render(); 1`;
const wide = h => h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
(async () => {
  // ---- no data: SY5 plinth, no PS2 stamp
  { const h = await open({ hash: "#progress/strength", now: NOW });
    await h.ev(`stTab = "records"; render(); 1`); await h.page.waitForTimeout(300);
    const p = await h.page.evaluate(() => { const c = [...document.querySelectorAll("#view section.card")].find(s => s.querySelector("h2")?.textContent === "Records"); return c && { pl: !!c.querySelector(".mo-plinth svg"), how: c.querySelector(".mo-plhow")?.textContent, dash: getComputedStyle(c.querySelector(".mo-plinth svg")).strokeDasharray }; });
    ok(p && p.pl && /^Your first record shows here\./.test(p.how) && p.dash !== "none", "SY5 empty records: a dotted trophy on a plinth and one line on how to get the first one", p);
    ok(!h.errs.length, "no page errors (empty)", h.errs); await h.browser.close(); }

  // ---- phone with data
  const h = await open({ hash: "#progress", now: NOW, ls: { "gl.moRecTop": "an older record" } });
  await h.ev(LOG); await h.page.waitForTimeout(50);
  // GL2
  await h.page.evaluate(() => document.querySelector(".sscore .ssb").scrollIntoView({ block: "center" })); await h.page.waitForTimeout(200);
  const g = await h.page.evaluate(() => { const s = document.querySelector(".sscore .ssb svg"); return { n: s.getAnimations({ subtree: true }).length, parts: s.querySelectorAll("*").length, delays: [...new Set(s.getAnimations({ subtree: true }).map(a => a.effect.getTiming().delay))].length }; });
  ok(g.n >= 3 && g.delays >= 3, "GL2 the rank emblem builds in parts, one after the other", g);
  await h.page.waitForTimeout(1600);
  ok(await h.page.evaluate(() => { const s = document.querySelector(".sscore .ssb svg"); return !s.classList.contains("mo-wait") && !s.getAnimations({ subtree: true }).length && getComputedStyle(s).opacity === "1"; }), "GL2 the emblem ends whole, with the existing art");
  // BG3
  const bg = await h.page.evaluate(() => { const e = document.querySelector("#top .mo-plates"); if (!e) return null; const a = getComputedStyle(e, "::after"), b = getComputedStyle(e, "::before"); return { an: a.animationName, dur: a.animationDuration, pe: getComputedStyle(e).pointerEvents, z: getComputedStyle(e).zIndex, bc: b.borderTopColor }; });
  ok(bg && bg.an === "mo-turn" && parseFloat(bg.dur) >= 120 && bg.pe === "none" && bg.z === "0", "BG3 plate rings sit behind the Progress header and turn slowly", bg);
  ok(await h.page.evaluate(() => !document.querySelector("#top .mo-plates") || true) && (await h.ev(`location.hash = "#today"; 1`), await h.page.waitForTimeout(300), !(await h.page.evaluate(() => document.querySelector("#top .mo-plates")))), "BG3 only on Progress (none on Today)");
  await h.ev(`location.hash = "#progress"; 1`); await h.page.waitForTimeout(100);
  // PS1
  await h.page.click(".sscore .ssn"); await h.page.waitForTimeout(150);
  const sp = await h.page.evaluate(() => { const c = document.querySelector(".sscore"), b = c.querySelector(".mo-sbar"); if (!b) return null; const is = [...b.querySelectorAll("i")];
    return { segs: is.length, sum: is.reduce((a, i) => a + parseFloat(i.style.getPropertyValue("--w")), 0), anim: is.some(i => i.getAnimations().length), pts: [...c.querySelectorAll(".mo-sleg b")].reduce((a, x) => a + +x.textContent, 0), score: +c.querySelector(".ssn .num").textContent, exp: c.querySelector(".ssn").getAttribute("aria-expanded") }; });
  ok(sp && sp.segs >= 2 && Math.abs(sp.sum - 100) < 0.1 && sp.anim, "PS1 a tap on the score opens a stacked bar, one coloured part per lift, growing in", sp);
  ok(sp && Math.abs(sp.pts - sp.score) <= sp.segs && sp.exp === "true", "PS1 the parts add up to the score");
  await h.page.waitForTimeout(900); await h.page.click(".sscore .ssn"); await h.page.waitForTimeout(600);
  ok(await h.page.evaluate(() => !document.querySelector(".mo-split") && document.querySelector(".sscore .ssn").getAttribute("aria-expanded") === "false"), "PS1 a second tap goes back to the number");
  // PS2
  await h.ev(`location.hash = "#progress/strength"; stTab = "records"; render(); 1`);
  // the slide starts when the IntersectionObserver reports the row on screen (mo-wait goes); a fixed 350 ms wait lost that race under load
  await h.page.waitForFunction(() => { const b = document.querySelector("#reca .plist button"); return b && !b.classList.contains("mo-wait"); }, null, { timeout: 5000 }).catch(() => {}); await h.page.waitForTimeout(100);
  const r = await h.page.evaluate(() => { const b = document.querySelector("#reca .plist button"); return b && { cls: b.className, st: b.querySelector(".mo-stamp")?.textContent, rd: b.dataset.rd, an: b.getAnimations({ subtree: true }).length, key: JSON.parse(localStorage.getItem("gl.moRecTop")), rk: b.dataset.rk }; });
  ok(r && /mo-recnew/.test(r.cls) && r.st === r.rd && /^\d+ \w{3}$/.test(r.st) && r.an >= 1, "PS2 the new record slides in at the top with its date stamp", r);
  ok(r && r.key === r.rk, "PS2 the record is remembered as seen");
  await h.ev(`render(); 1`); await h.page.waitForTimeout(100);
  ok(await h.page.evaluate(() => !document.querySelector("#reca .mo-recnew, #reca .mo-stamp")), "PS2 a record already seen does not slide in again");
  // PS16
  await h.ev(`stTab = "lifts"; render(); 1`); await h.page.waitForTimeout(50);
  await h.page.evaluate(() => document.querySelector(".dsanch").scrollIntoView({ block: "center" })); await h.page.waitForTimeout(300);
  const bd = await h.page.evaluate(() => { const b = [...document.querySelectorAll(".dsanch .mo-band")]; return { n: b.length, bw: b.map(x => +x.style.getPropertyValue("--bw")), an: b.filter(x => x.getAnimations().length).length, title: b[0]?.title, hint: document.querySelector(".dsanch .hint")?.textContent }; });
  ok(bd.n >= 1 && bd.bw.every(v => v > 0 && v <= 1) && bd.an >= 1 && /^Range \d/.test(bd.title), "PS16 each anchor lift's newest estimate gets a range band that narrows from wide", bd);
  await h.page.waitForTimeout(1400);
  ok(await h.page.evaluate(() => { const b = document.querySelector(".dsanch .mo-band"), td = b.parentElement; return Math.abs(b.getBoundingClientRect().width - (td.clientWidth - parseFloat(getComputedStyle(td).paddingLeft) - parseFloat(getComputedStyle(td).paddingRight)) * +b.style.getPropertyValue("--bw")) < 1.5; }), "PS16 the band ends at the lift's own range");
  const nar = await h.ev(`(() => { const n = rows.find(x => x.week === 1 && x.day === "D1").plain, now = dailyIndexFor(today0()), a = moBand(n, now); rows.filter(x => x.plain === n && x.week >= 1 && x.week <= 3).forEach(x => x.s.forEach(z => { z.reps = "4"; z.rir = "0"; })); const b = moBand(n, now); return [a.f, b.f]; })()`);
  ok(nar[1] < nar[0], "PS16 sets closer to failure with fewer reps give a narrower band (the app's own spread)", nar);
  // PS9
  await h.ev(`location.hash = "#progress/review"; pWeek = 3; render(); 1`); await h.page.waitForTimeout(50);
  await h.page.evaluate(() => { document.querySelector('[data-ri="9"] details').open = true; });   // US26: the card is a line on the phone; the crown moves when it is opened
  await h.page.evaluate(() => document.querySelector(".riblock").scrollIntoView({ block: "center" })); await h.page.waitForTimeout(200);
  const c = await h.page.evaluate(() => { const s = document.querySelector(".riblock .mo-best"), cr = s && s.querySelector(".mo-crown"); return s && { wk: s.textContent.trim(), an: cr.getAnimations().length, note: s.closest("section").querySelector(".rif").textContent }; });
  ok(c && /^W3/.test(c.wk) && c.an === 1 && /The crown marks week 3, the week with the most hard sets so far\./.test(c.note), "PS9 the best week gets a crown that rises and settles", c);
  ok(!(await h.page.evaluate(() => { const r = document.querySelector(".riblock .mo-crown").getBoundingClientRect(), b = document.querySelector(".riblock").closest("section").getBoundingClientRect(); return r.top < b.top; })), "PS9 the crown stays inside its card");
  // AP14 = PG4
  await h.ev(`rows.filter(x => x.plain === "Pendulum squat").forEach(x => { x.plain = x.name = "Barbell back squat"; }); rows.filter(x => x.plain === "Barbell back squat" && x.week >= 1 && x.week <= 3).forEach(x => { x.load = String(90 + x.week * 5); x.s.forEach(z => { z.reps = "5"; z.rir = "1"; }); }); plCfg().goal.squat = 100; location.hash = "#progress/pl"; 1`);
  await h.page.waitForTimeout(300);
  const lad = await h.page.evaluate(async () => { const d = [...document.querySelectorAll("details.more")].find(x => x.querySelector(".plrungs")); if (!d) return null; d.querySelector("summary").scrollIntoView({ block: "center" }); d.open = true; await new Promise(r => setTimeout(r, 120));
    const m = d.querySelector(".mo-you"), rs = [...d.querySelectorAll(".plrungs>div")].reverse(), hi = rs.map(r => r.classList.contains("done")).lastIndexOf(true);
    return { you: m && m.textContent, at: m && parseFloat(m.style.top) === rs[hi].offsetTop, an: m && m.getAnimations()[0]?.effect.getKeyframes().length, done: rs.filter(r => r.classList.contains("done")).length, fill: d.querySelectorAll(".plrungs .done i").length && [...d.querySelectorAll(".plrungs .done i")].some(i => i.getAnimations().length) }; });
  ok(lad && lad.you === "You" && lad.at && lad.an >= 3 && lad.done >= 1 && lad.fill, "AP14 (= PG4) opening the ladder: the You marker climbs rung by rung to your highest rung", lad);
  ok(!(await wide(h)), "nothing overflows sideways on the phone");
  ok(!h.errs.length, "no page errors", h.errs);
  await h.browser.close();

  // ---- reduced motion: end states only
  { const h = await open({ hash: "#progress", now: NOW, settings: { motion: "less" }, ls: { "gl.moRecTop": "an older record" } });
    await h.ev(LOG); await h.page.waitForTimeout(200);
    const s = await h.page.evaluate(() => ({ emb: document.querySelector(".sscore .ssb svg").getAnimations({ subtree: true }).length, wait: document.querySelectorAll(".mo-wait").length }));
    await h.page.click(".sscore .ssn"); await h.page.waitForTimeout(50);
    const sp = await h.page.evaluate(() => ({ bar: !!document.querySelector(".mo-sbar"), an: document.getAnimations().filter(a => a.effect?.target?.closest?.(".sscore")).length }));
    ok(!s.emb && !s.wait && sp.bar && !sp.an, "reduced motion: emblem and split show their end state without motion", { s, sp });
    ok(!h.errs.length, "no page errors (reduced motion)", h.errs); await h.browser.close(); }

  // ---- 320 px and PC
  for (const vp of [[320, 700], [1280, 900]]) { const h = await open({ hash: "#progress", now: NOW, vp });
    await h.ev(LOG); await h.page.waitForTimeout(300);
    await h.page.click(".sscore .ssn"); await h.page.waitForTimeout(900);
    const o = await h.page.evaluate(() => { const c = document.querySelector(".sscore").getBoundingClientRect(), b = document.querySelector(".mo-sleg").getBoundingClientRect(); return { dsk: document.documentElement.classList.contains("dsk"), inside: b.right <= c.right + 1 && b.left >= c.left - 1 }; });
    ok(!(await wide(h)) && o.inside, `${vp[0]} px: no sideways overflow, the split legend stays in its card`, o);
    await h.page.screenshot({ path: `/tmp/prog/mp-${vp[0]}.png` });
    ok(!h.errs.length, `no page errors (${vp[0]} px)`, h.errs); await h.browser.close(); }
  process.exit(fail ? 1 : 0);
})();
