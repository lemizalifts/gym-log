/* Round 11 (Kyle 20 Dec). RW122 look B: the week goal on the Today session card, one line in #6CDA4B ("Week goal · 2 of 6",
   then "Week goal done"; "Goal · 2 of 6" on a narrow card when the week has 4 or more sessions). Every text state shares one
   grid cell and the check mark keeps its slot, so the block is one height on every animation frame ("It must be equal
   throughout"). RW123 look A: the Plan done bar is one row, "+ Add an exercise" left and "Slide to finish" right, 48 px tall,
   8 px under the sentence; the label always fits between the knob and the right edge (320, 360, 390, 430 px and PC). */
const { open, check } = require("../lib.js");
const PUT = `window.put = (x, q) => { x.s[q] = { reps: "10", rir: "2", load: "20", split: "", part: "", side: "", v: "" }; const v = D.log[x.r - 5]; v[8 + 2 * q] = "10"; v[9 + 2 * q] = "2"; v[29 + q] = "20"; }`;
const LS = { "gl.privacySeen": "2099-01-01", "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.holdDone": 1 };

// finishes the given sessions of week 1 (sets logged and Finish tapped), then renders Today again
const finish = (h, codes) => h.ev(`(() => { const f = ls.get("gl.fin", {}); for (const c of ${JSON.stringify(codes)}) { for (const x of dayRows(1, c)) put(x, 0); f["1|" + c] = 1; } ls.set("gl.fin", f); render(); })()`);
// one sample per animation frame for ms: the block's height, its lines, and the animations running in it
const sample = (h, ms) => h.page.evaluate(ms => new Promise(res => { const out = [], t0 = performance.now();
  const f = () => { const el = document.querySelector("#view .wkgoal"); if (el) { const on = el.querySelector(".st>span.on");
    out.push({ h: el.getBoundingClientRect().height, lh: on.getBoundingClientRect().height, an: el.getAnimations({ subtree: true }).length, cut: on.scrollWidth > on.clientWidth }); }
    if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(out); };
  requestAnimationFrame(f); }), ms);
const goal = h => h.page.evaluate(() => { const el = document.querySelector("#view .wkgoal"); if (!el) return null; const on = el.querySelector(".st>span.on"), cs = getComputedStyle(el);
  return { text: on.innerText.trim(), h: el.getBoundingClientRect().height, bar: cs.borderLeftColor, bg: cs.backgroundColor, ink: getComputedStyle(on).color, done: el.classList.contains("done"), ck: getComputedStyle(el.querySelector(".ck")).visibility,
    inCard: !!el.closest(".plancard"), dots: el.querySelectorAll(".gd i").length, on: el.querySelectorAll(".gd i.on").length, cut: on.scrollWidth > on.clientWidth }; });

(async () => {
  // ---- RW122 at 390 and 320, light and dark ----
  for (const w of [390, 320]) for (const theme of ["light", "dark"]) {
    const tag = `RW122 ${w} ${theme}`;
    const h = await open({ hash: "#today", now: "2026-12-15T18:00:00", vp: [w, 844], ls: LS, settings: { theme } }); await h.page.waitForTimeout(700);
    await h.ev(PUT);
    const g0 = await goal(h), t = await h.ev("wkGoalOf(1).t"), narrow = w === 320 && t > 3, W = narrow ? "Goal" : "Week goal";
    check(`${tag}: the week goal sits on the session card with one dot per planned session (${t})`, g0 && g0.inCard && g0.dots === t && t > 0, g0);
    check(`${tag}: colour #6CDA4B (the bar), the tint is made from it, text is ${theme === "light" ? "dark ink" : "light ink"}`, g0.bar === "rgb(108, 218, 75)" && g0.bg !== "rgba(0, 0, 0, 0)" && (theme === "light" ? g0.ink === "rgb(18, 18, 18)" : g0.ink !== "rgb(18, 18, 18)"), g0);
    check(`${tag}: before any session it says "${W} · 0 of ${t}" on one line, 36 px`, g0.text === `${W} · 0 of ${t}` && g0.h === 36 && !g0.cut, g0);
    // two sessions finished since Today was last seen: two dots pop
    await finish(h, ["D1", "D2"]); const s1 = await sample(h, 1200), g1 = await goal(h);
    // the rest of the week finished: the last dots pop and the check draws
    await finish(h, (await h.ev("weekCodes()")).filter(c => c !== "D1" && c !== "D2")); const s2 = await sample(h, 1600), g2 = await goal(h);
    const all = s1.concat(s2), hs = [...new Set(all.map(x => x.h))];
    check(`${tag}: the dots and the check really animate`, s1.some(x => x.an > 0) && s2.some(x => x.an > 0), [s1.length, s2.length]);
    check(`${tag}: one height on every animation frame (${all.length} frames), the same as before it moved`, hs.length === 1 && hs[0] === g0.h, hs);
    check(`${tag}: one line on every frame, and the text is never cut`, all.every(x => x.lh === 20 && !x.cut), all.find(x => x.lh !== 20 || x.cut));
    check(`${tag}: after two sessions "${W} · 2 of ${t}" with 2 dots filled`, g1.text === `${W} · 2 of ${t}` && g1.on === 2 && !g1.done && g1.ck === "hidden", g1);
    check(`${tag}: all done says "${W} done" with every dot filled and the check shown`, g2.text === `${W} done` && g2.on === t && g2.done && g2.ck === "visible" && g2.h === g0.h, g2);
    // every count a plan can have (1 to 6 sessions) and every state: one height, one line, never cut
    const st = await h.page.evaluate(() => { const c = document.querySelector("#view .plancard"), out = [];
      for (let t = 1; t <= 6; t++) for (let n = 0; n <= t; n++) { c.querySelector(".wkgoal").outerHTML = window.__ev(`wkGoalHtml(${n}, ${t})`); const el = c.querySelector(".wkgoal"), on = el.querySelector(".st>span.on");
        out.push({ t, n, h: el.getBoundingClientRect().height, cut: on.scrollWidth > on.clientWidth, text: on.innerText.trim() }); }
      return out; });
    check(`${tag}: plans of 1 to 6 sessions, every state: 36 px, one line, never cut`, st.every(x => x.h === 36 && !x.cut), st.filter(x => x.h !== 36 || x.cut));
    check(`${tag}: a 3-session week reads "Week goal · 1 of 3" in full`, st.find(x => x.t === 3 && x.n === 1).text === "Week goal · 1 of 3", st.find(x => x.t === 3 && x.n === 1));
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // PC: the same block on the desktop Today
  {
    const h = await open({ hash: "#today", now: "2026-12-15T18:00:00", vp: [1440, 900], ls: LS }); await h.page.waitForTimeout(700); await h.ev(PUT);
    await finish(h, ["D1"]); const s = await sample(h, 1000), g = await goal(h), t = await h.ev("wkGoalOf(1).t");
    check("RW122 PC: the desktop layout is on, the goal is on the session card, one line, 36 px on every frame", await h.ev('document.documentElement.classList.contains("dsk")') && g.inCard && g.text === `Week goal · 1 of ${t}` && s.every(x => x.h === 36 && x.lh === 20 && !x.cut), [g, s.length]);
    check("RW122 PC: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // reduce motion: the count is right and nothing animates
  {
    const h = await open({ hash: "#today", now: "2026-12-15T18:00:00", ls: LS, settings: { motion: "less" } }); await h.page.waitForTimeout(700); await h.ev(PUT);
    await finish(h, ["D1"]); const s = await sample(h, 400), g = await goal(h);
    check("RW122 reduce motion: 1 dot filled, no animation", g.on === 1 && s.every(x => x.an === 0), [g, s.length]);
    check("RW122 reduce motion: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // ---- RW123: the Plan done bar ----
  const bar = async (vp, gap) => { const h = await open({ hash: "#train", now: "2026-12-19T10:00:00", vp, ls: Object.assign({ "gl.gymAsk": "2026-12-19" }, LS) }); await h.page.waitForTimeout(700); await h.ev(PUT);
    await h.ev(`(() => { const f = ls.get("gl.fin", {}); for (const c of weekCodes().filter(c => c !== "D6")) { for (const x of dayRows(1, c)) for (let q = 0; q < (${gap} ? 1 : x.sets); q++) put(x, q); f["1|" + c] = 1; } ls.set("gl.fin", f); week = 1; day = "D6"; for (const x of dayRows(1, "D6")) for (let q = 0; q < x.sets; q++) put(x, q); render(); })()`);
    await h.page.waitForTimeout(700); return h; };
  const measure = h => h.page.evaluate(() => { const b = document.querySelector(".fkbar"), w = b && b.querySelector(".fkslide"); if (!w) return null;
    const p = b.querySelector("p"), row = b.querySelector(".fkrow"), add = b.querySelector(".fkadd"), k = w.querySelector(".k"), tx = w.querySelector(".tx"), cs = getComputedStyle(b), ws = getComputedStyle(w);
    const r = document.createRange(); r.selectNodeContents(tx); const lb = r.getBoundingClientRect(), wr = w.getBoundingClientRect(), kr = k.getBoundingClientRect();
    return { text: p.textContent, gap: Math.round((row.getBoundingClientRect().top - p.getBoundingClientRect().bottom) * 10) / 10, pad: [cs.paddingTop, cs.paddingBottom], fs: getComputedStyle(p).fontSize,
      add: add.getBoundingClientRect().height, slide: wr.height, addLeft: add.getBoundingClientRect().right <= wr.left, addTop: add.getBoundingClientRect().bottom <= wr.top, slideW: wr.width, rowW: row.getBoundingClientRect().width, shIn: wr.right + 3 <= b.getBoundingClientRect().right - parseFloat(cs.paddingRight), label: tx.textContent, lfs: parseFloat(getComputedStyle(tx).fontSize),
      clearL: Math.round((lb.left - kr.right) * 10) / 10, clearR: Math.round((wr.right - parseFloat(ws.borderRightWidth) - lb.right) * 10) / 10, rowInBar: row.getBoundingClientRect().right <= b.getBoundingClientRect().right,
      sw: document.documentElement.scrollWidth, vw: innerWidth, coach: !!b.querySelector("[data-act=fkcoach]"), dsk: document.documentElement.classList.contains("dsk") }; });
  for (const vp of [[320, 700], [360, 740], [390, 844], [430, 932], [1440, 900]]) {
    const tag = vp[0] === 1440 ? "RW123 PC" : `RW123 ${vp[0]}`, h = await bar(vp, false), m = await measure(h);
    check(`${tag}: the done sentence`, m && m.text === "Your session is done. If you are up for it, you can add more to today's plan." && !m.coach, m);
    check(`${tag}: sentence 14 px, 8 px above the buttons, 12 px padding top and bottom`, m.fs === "14px" && m.gap === 8 && m.pad.join() === "12px,12px", m);
    if (vp[0] < 360) check(`${tag}: RW125 A, Add an exercise on top, Slide to finish full width under it, shadow inside the bar, both 48 px tall`, m.add === 48 && m.slide === 48 && m.addTop && m.slideW >= m.rowW - 3 && m.shIn && m.sw <= m.vw, m);
    else check(`${tag}: Add an exercise on the left, Slide to finish on the right, both 48 px tall`, m.add === 48 && m.slide === 48 && m.addLeft && m.rowInBar && m.sw <= m.vw, m);
    check(`${tag}: "Slide to finish" fits inside the track, clear of the knob and the right edge, at least 14 px`, m.label === "Slide to finish" && m.clearL >= 2 && m.clearR >= 2 && m.lfs >= 14, m);
    if (vp[0] === 1440) check("RW123 PC: the desktop layout is on", m.dsk);
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // a muscle still short: the Coach pick sentence and button stay
  {
    const h = await bar([390, 844], true), m = await measure(h);
    check("RW123 a muscle short: the Coach pick sentence and button stay above the row", /^Plan done\. .* short this week\. Coach pick: /.test(m.text) && m.coach && m.slide === 48, m);
    check("RW123 a muscle short: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // Add an exercise opens the picker; a short slide springs back; a full slide finishes and opens the recap
  {
    const h = await bar([390, 844], false);
    await h.page.evaluate(() => document.querySelector(".fkbar .fkadd").click()); await h.page.waitForTimeout(400);
    check("RW123: Add an exercise opens the exercise picker", await h.ev('!!document.querySelector("#picker.on") && pick && pick.mode === "add"'));
    await h.ev("closePicker()"); await h.page.waitForTimeout(300);
    const kb = async () => h.page.evaluate(() => { const k = document.querySelector(".fkslide .k").getBoundingClientRect(), w = document.querySelector(".fkslide").getBoundingClientRect(); return { x: k.left + k.width / 2, y: k.top + k.height / 2, end: w.right }; });
    let a = await kb(); await h.page.mouse.move(a.x, a.y); await h.page.mouse.down(); await h.page.mouse.move(a.x + 40, a.y, { steps: 5 }); await h.page.mouse.up(); await h.page.waitForTimeout(400);
    check("RW123: a short slide springs back and does not finish", await h.ev('!!document.querySelector(".fkbar") && !ls.get("gl.fin", {})["1|D6"] && document.querySelector(".fkslide").getAttribute("aria-valuenow") === "0"'));
    a = await kb(); await h.page.mouse.move(a.x, a.y); await h.page.mouse.down(); await h.page.mouse.move(a.end + 40, a.y, { steps: 12 }); await h.page.mouse.up(); await h.page.waitForTimeout(150);
    check('RW123: at the end the track says "Finished"', await h.ev('document.querySelector(".fkslide.done .tx")?.textContent === "Finished"'));
    await h.page.waitForTimeout(1200);
    const r = await h.ev('({ bar: !!document.querySelector(".fkbar"), deck: !!document.getElementById("deck"), fin: !!ls.get("gl.fin", {})["1|D6"], recap: !!document.querySelector(".sdone") })');
    check("RW123: the full slide finishes the session and opens the recap", !r.bar && !r.deck && r.fin && r.recap, r);
    check("RW123 slide: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // review fix: slid to the end, then another day opened within the 0.8 s: that other day must not be finished
  {
    const h = await bar([390, 844], false);
    await h.page.focus(".fkbar .fkslide"); await h.page.keyboard.press("Enter"); await h.ev('(week = 2, day = "D1", render())'); await h.page.waitForTimeout(1200);
    const r = await h.ev('({ other: !!ls.get("gl.fin", {})["2|D1"], here: !!ls.get("gl.fin", {})["1|D6"] })');
    check("RW123: moving to another day during the slide's last 0.8 s finishes nothing", !r.other && !r.here, r);
    check("RW123 move away: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
