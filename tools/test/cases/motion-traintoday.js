// Motion lab 3, group "traintoday": BG1 chalk dust, TN5 undo line, TN12 demo frame, TN16 waiting pill, TN25 assisted arrow,
// SY6 empty history footprint, TY7 missed-yesterday row, TY9 day flip, TY13 weight trend arrow, AP3 (lab 2) food goal tick.
// TN14 (skip an exercise) is not here: Train has no per-exercise skip, so it was not built.
const { open, check, logSet } = require("../lib.js");
const NOW = "2026-12-16T09:00:00";
const anim = (h, sel, pseudo) => h.page.evaluate(([s, p]) => { const e = document.querySelector(s); return e ? getComputedStyle(e, p || null).animationName : null; }, [sel, pseudo]);
const wide = h => h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
(async () => {
  // ---- Train ----
  let h = await open({ hash: "#train", now: NOW });
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(500);
  check("BG1: Train marks the page and the chalk layer drifts", await h.ev('document.documentElement.classList.contains("mo-train")') && await anim(h, "body", "::before") === "mo-chalk");
  await h.page.click(".card[data-i] [data-a=setless]"); await h.page.waitForTimeout(200);
  const u = await h.page.evaluate(() => { const m = document.querySelector(".card[data-i] [data-a=setmore]"); return m && { on: m.classList.contains("mo-undo"), a: getComputedStyle(m, "::before").animationName, d: getComputedStyle(m, "::before").animationDuration }; });
  check("TN5: after Remove a set, a line under Add a set shrinks over 5 s", u && u.on && u.a === "mo-shrink" && u.d === "5s", u);
  await h.page.waitForTimeout(5100);
  check("TN5: the line is gone after 5 s", await h.ev('!document.querySelector(".mo-undo")'));
  // TN12: the person's own clip (a Drive file) on the first card; the harness has no Drive, so the frame stays on its placeholder
  await h.ev('(() => { const x = rows[+document.querySelector(".card[data-i]").dataset.i]; saveMach(mk(x), { 5: "drive:abc123" }); render(); })()');
  await h.page.waitForTimeout(300);
  await h.page.evaluate(() => document.querySelector(".card[data-i] [data-demoplay]").click()); await h.page.waitForTimeout(250);
  const dm = await h.page.evaluate(() => { const w = document.querySelector("#demosheet .vidwrap"); return w && { clip: getComputedStyle(w).animationName, play: getComputedStyle(w, "::after").animationName }; });
  check("TN12: the demo frame opens out of a play triangle", dm && dm.clip === "mo-frame" && dm.play === "mo-tri", dm);
  await h.page.waitForTimeout(800);
  check("TN12: the frame is left with no clip once open", await h.ev('!document.querySelector("#demosheet .mo-open") && getComputedStyle(document.querySelector("#demosheet .vidwrap")).clipPath === "none"'));
  await h.page.evaluate(() => document.querySelector("#demosheet [data-act=democlose]").click());
  await h.ev('(() => { const x = rows[+document.querySelector(".card[data-i]").dataset.i]; saveMach(mk(x), { 5: "" }); render(); })()');
  // SY6
  await h.ev('openHistory({ plain: "Zz test lift", key: "Zz test lift", rir: "2", reps: "8-12", week: 99, day: "D6", s: [] })'); await h.page.waitForTimeout(300);
  check("SY6: an empty history shows one footprint that steps", await anim(h, "#history .mo-foot svg") === "mo-step" && /No sessions logged yet/.test(await h.ev('document.querySelector("#history .mo-foot").textContent')));
  await h.page.evaluate(() => document.querySelector("[data-act=histclose]").click());
  // TN25: make the first card's lift assisted, with a session before it
  const as = await h.ev(`(() => { const y = rows.find(r => r.week === 1 && !isTA(r) && rows.some(z => z.plain === r.plain && z.week === 2)); if (!y) return null;
    y.load = "40"; y.s[0] = { ...y.s[0], reps: "8", rir: "2", load: "40" }; const x = rows.find(z => z.plain === y.plain && z.week === 2);
    week = x.week; day = x.day; setAssist(mk(x), true); render(); return prevDone(x) === y && isAssist(mk(x)) ? { i: rows.indexOf(x), last: 40 } : null; })()`);
  await h.page.waitForTimeout(300);
  check("TN25: test lift found", !!as, as);
  if (as) {
    const setLd = v => h.page.evaluate(([i, v]) => { const el = document.querySelector('.card[data-i="' + i + '"] [data-a=load]'); el.value = String(v); el.dispatchEvent(new Event("change", { bubbles: true })); }, [as.i, v]);
    await setLd(as.last + 5);
    check("TN25: more help than last time: no arrow", await h.ev(`!document.querySelector('.card[data-i="${as.i}"] .mo-asdn')`));
    await setLd(as.last - 5); await h.page.waitForTimeout(100);
    const a = await h.page.evaluate(i => { const e = document.querySelector('.card[data-i="' + i + '"] .mo-asdn'); return e && { dip: e.classList.contains("dip"), an: getComputedStyle(e.querySelector("i")).animationName, lbl: e.getAttribute("aria-label") }; }, as.i);
    check("TN25: less help than last time: a green down arrow dips once", a && a.dip && a.an === "mo-dip" && /Less help than last time/.test(a.lbl), a);
    const box = await h.page.evaluate(i => { const r = document.querySelector('.card[data-i="' + i + '"] .load').getBoundingClientRect(), c = document.querySelector('.card[data-i="' + i + '"]').getBoundingClientRect(); return r.right <= c.right + 0.5; }, as.i);
    check("TN25: the load row still fits its card", box);
    await h.page.setViewportSize({ width: 320, height: 700 }); await h.page.waitForTimeout(300);
    check("TN25: at 320 px nothing overflows sideways", await wide(h) <= 0, await wide(h));
  }
  check("Train: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- TN16: offline, a set waits; then it is sent ----
  h = await open({ hash: "#train", now: NOW, mode: "offline", token: true });
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(400);
  await logSet(h, await h.ev('+document.querySelector(".card[data-i]").dataset.i'), 0, 8, 2, 40); await h.page.waitForTimeout(800);
  const p = await h.page.evaluate(() => { const e = document.querySelector("#banner .mo-pend"); return e && { n: e.textContent, dots: e.querySelectorAll("i").length, an: getComputedStyle(e.querySelector("i")).animationName, txt: document.querySelector("#banner .msg b").textContent }; });
  check("TN16: the waiting count sits in a pill with three orbiting dots", p && p.dots === 3 && p.an === "mo-orb" && /^\d+$/.test(p.n) && /waiting/.test(p.txt), p);
  h.state.mode = "ok"; await h.ev("flush()"); await h.page.waitForTimeout(300);
  const ok2 = await h.page.evaluate(() => { const e = document.querySelector("#banner .mo-pend.ok"); return e && { t: e.textContent, b: e.parentElement.textContent, dots: e.querySelectorAll("i").length }; });
  check("TN16: when all are sent the pill turns to a tick", ok2 && ok2.t === "✓" && ok2.b === "All saved ✓" && !ok2.dots, ok2);
  check("TN16: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- Today (a later day, so 2 weeks of weigh-ins fit) ----
  const NOWT = "2026-12-30T09:00:00", yday = new Date(new Date(NOWT).getTime() - 864e5).toDateString();
  h = await open({ hash: "#today", now: NOWT, ls: { "gl.moDay": yday } });
  const fl = await h.page.evaluate(() => { const e = document.querySelector("#top .mo-dnum"); return e && { t: e.textContent, an: e.getAnimations().length }; });
  check("TY9: on the first open of a new day the day number flips", fl && fl.an > 0, fl);
  await h.page.waitForTimeout(1000);
  check("TY9: it ends on today's number and remembers the day", await h.ev('document.querySelector("#top .mo-dnum").textContent') === "30" && await h.ev('ls.get("gl.moDay")') === new Date(NOWT).toDateString());
  await h.ev("render()"); await h.page.waitForTimeout(100);
  check("TY9: a second open the same day does not flip", await h.ev('document.querySelector("#top .mo-dnum").getAnimations().length') === 0);
  // TY7 + TY13: weigh-ins for 2 weeks going down, yesterday blank, the day before filled
  await h.ev(`(() => { const i = tDay, c = colIdx("I"); for (let k = 0; k < 14; k++) { const r = D.daily[i - k] || (D.daily[i - k] = []); while (r.length <= c) r.push(""); r[c] = String(80 - (13 - k) * 0.1 + 1.3); }
    D.daily[i - 1] = []; render(); return 1; })()`);
  await h.page.waitForTimeout(300);
  const g = await h.page.evaluate(() => { const e = document.querySelector(".mo-ghost"); return e && { t: e.textContent, an: getComputedStyle(e).animationName, fill: !!e.querySelector("[data-act=dprev]") }; });
  check("TY7: a faint Yesterday row with a Fill button slides in", g && /Yesterday has no check-in/.test(g.t) && g.an === "mo-ghost" && g.fill, g);
  const w = await h.page.evaluate(() => { const e = document.querySelector('.f[data-col="I"] .mo-wtar'); return e && { a: e.style.getPropertyValue("--a"), lbl: e.getAttribute("aria-label"), an: getComputedStyle(e).animationName }; });
  check("TY13: the weight arrow turns down to the 2-week trend", w && parseFloat(w.a) > 0 && /down 0\.7 kg a week/.test(w.lbl) && w.an === "mo-turn", w);
  await h.page.setViewportSize({ width: 320, height: 700 }); await h.page.waitForTimeout(300);
  check("Today at 320 px: nothing overflows sideways", await wide(h) <= 0, await wide(h));
  await h.page.setViewportSize({ width: 390, height: 844 });
  const i0 = await h.ev("tDay");
  await h.page.evaluate(() => document.querySelector(".mo-ghost [data-act=dprev]").click()); await h.page.waitForTimeout(200);
  check("TY7: Fill opens yesterday to fill in", await h.ev("tDay") === i0 - 1);
  await h.ev("(tDay = null, render())"); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelector(".mo-ghost [data-act=moghostx]").click()); await h.ev("render()");
  check("TY7: the row can be hidden for today", await h.ev('!document.querySelector(".mo-ghost")'));
  await h.ev(`(() => { D.daily[tDay - 2] = []; ls.del("gl.moGhostX"); render(); })()`);
  check("TY7: no row when the day before yesterday was blank too", await h.ev('!document.querySelector(".mo-ghost")'));
  // AP3: calories reach the target
  await h.ev('secOpened.add(dayKey(tDay) + "|day"); render()'); await h.page.waitForTimeout(200);
  const tgtK = await h.ev('num(tgt("Calorie target, now"))');
  await h.page.evaluate(v => { const el = document.querySelector("#f_K"); el.value = String(v - 100); el.dispatchEvent(new Event("change", { bubbles: true })); }, tgtK);
  check("AP3: below the target: no tick", await h.ev('!document.querySelector(\'.f[data-col="K"] .mo-gtick\')'));
  await h.page.evaluate(v => { const el = document.querySelector("#f_K"); el.value = String(v); el.dispatchEvent(new Event("change", { bubbles: true })); }, tgtK);
  const t = await h.page.evaluate(() => { const e = document.querySelector('.f[data-col="K"] .mo-gtick'); return e && { draw: e.classList.contains("draw"), an: getComputedStyle(e.querySelector("path")).animationName, pop: document.querySelector("#f_K").getAnimations().length }; });
  check("AP3: the calorie goal ticks and the number pops", t && t.draw && t.an === "mo-draw" && t.pop > 0, t);
  check("Today: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- reduced motion: end states, no motion ----
  h = await open({ hash: "#today", now: NOWT, ls: { "gl.moDay": yday }, settings: { motion: "less" } });
  check("reduced motion: the day number does not flip", await h.ev('document.querySelector("#top .mo-dnum").getAnimations().length') === 0 && await h.ev('document.querySelector("#top .mo-dnum").textContent') === "30");
  await h.browser.close();

  // ---- PC web ----
  h = await open({ hash: "#train", now: NOW, vp: [1440, 900] }); await h.page.waitForTimeout(500);
  check("PC: html.dsk Train has the chalk layer and no sideways overflow", await h.ev('document.documentElement.classList.contains("dsk") && document.documentElement.classList.contains("mo-train")') && await wide(h) <= 0);
  await h.page.goto("http://gn.test/#today"); await h.page.waitForTimeout(500);
  check("PC: Today has no chalk layer", await h.ev('!document.documentElement.classList.contains("mo-train")'));
  check("PC: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
