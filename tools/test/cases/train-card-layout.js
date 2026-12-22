/* Kyle 22 Dec (TC3 C): on the Train card the plan line is under the name, then the tags, then one coach box with last week and
   the warm-up; the tools (cue, setup, side line, first-time unit question) are under the sets. Nothing is lost, Save of set 1
   shows with no scroll at 390 x 844, and a load saved before the unit question keeps its number in the unit picked later. */
const { open, check } = require("../lib.js");
const LONG = "Side-lying hip abduction (slight internal rotation, forward roll)";
(async () => {
  const h = await open({ hash: "#train", now: "2026-12-14T09:00:00", token: true, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-14" } }); // gymAsk: the one-time "Where do you train?" box is answered
  const { page, ev } = h, days = await ev(`[...new Set(rows.filter(r => r.week === 2).map(r => r.day))]`);
  const show = async (d, i) => { await ev(`(week = 2, day = ${JSON.stringify(d)}, render(), curEx = slides(dayRows(2, day)).findIndex(g => g.includes(dayRows(2, day)[${i}])), goEx(curEx, false), 1)`); await page.waitForTimeout(250); };
  const top = sel => page.evaluate(([s, r]) => { const c = document.querySelector(`.card[data-r="${r}"]`), e = c && c.querySelector(s); return e ? e.getBoundingClientRect().top : null; }, [sel, row]);
  let row = 0, bad = [], hid = [], stolen = [];
  for (const d of days) for (let i = 0; i < await ev(`dayRows(2, ${JSON.stringify(d)}).length`); i++) {
    await show(d, i); row = await ev(`dayRows(2, day)[${i}].r`);
    const o = []; for (const s of ["h2", ".meta", ".cp-hist", ".coach .last", ".save", ".tools"]) o.push(await top(s));
    if (o.some(v => v == null) || o.some((v, k) => k && v < o[k - 1])) bad.push([d, i, o]);
    const second = await ev(`slides(dayRows(2, day)).some(g => g.indexOf(dayRows(2, day)[${i}]) > 0)`), gap = await page.evaluate(r => { scrollTo(0, 0); const s = document.querySelector(`.card[data-r="${r}"] .save`).getBoundingClientRect(); return innerHeight - 58 - s.bottom; }, row);
    // the equipment and cue lines take their own taps, corner to corner (their neighbours have invisible 44 px hit areas)
    stolen.push(...await page.evaluate(r => [...document.querySelectorAll(`.card[data-r="${r}"] :is(.lbx,.tl,.cprev) summary`)].flatMap(e => { e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return !b.height ? [] : [[b.left + 4, b.top + 2], [b.left + 4, b.bottom - 2]].map(p => document.elementFromPoint(...p)).filter(h => !h || !e.contains(h)).map(h => r + " " + e.innerText.slice(0, 20) + " < " + (h && (h.dataset.a || h.className))); }), row));
    if (!second && gap < 0) hid.push([d, i, Math.round(gap)]);
  }
  check("every card: name, plan line, tags, coach box with last week, Save, tools, in this order", !bad.length, bad.slice(0, 3));
  check("Save of set 1 shows with no scroll at 390 x 844 on every card", !hid.length, hid);
  check("equipment, cue and variant lines get their own taps", !stolen.length, stolen.slice(0, 5));
  // every control of the card is still there
  const pin = await ev(`(() => { for (const r of rows) if (r.week === 2 && hasTag(mk(r), "pin", "cable") && !isUni(r) && !machOf(mk(r)).unit && machOf(mk(r)).bar == null) return [r.day, dayRows(2, r.day).indexOf(r)]; return null; })()`);
  await show(...pin); row = await ev(`dayRows(2, day)[${pin[1]}].r`);
  const card = `document.querySelector('.card[data-r="${row}"]')`, x = `rows.find(r => r.r === ${row})`;
  const miss = await ev(`["hist","mods","msetup","ld-","load","ld+","rir","save","setless","setmore","setupedit","munit","platetog","fF","fT","fS","fP","notes","swap","eqtag","variant"].filter(a => !${card}.querySelector('[data-a="' + a + '"]'))`);
  check("no control is lost", !miss.length, miss);
  const under = () => ev(`(${card}.querySelector("[data-a=munit]").getBoundingClientRect().top > ${card}.querySelector(".save").getBoundingClientRect().top)`);
  check("the first-time unit question is under the sets", await under());
  await ev(`(${card}.querySelector("[data-a=msetup]").click(), 1)`); await page.waitForTimeout(150);
  check("the setup box opens beside the load when the load label is tapped", !(await under()));
  await ev(`(${card}.querySelector("[data-a=msetup]").click(), 1)`); await page.waitForTimeout(150);
  // two sets saved first, the unit answered after: the number stays, the unit is the machine's
  for (const k of [0, 1]) { await page.evaluate(([r, k]) => { const c = document.querySelector(`.card[data-r="${r}"]`), s = c.querySelectorAll(".set")[k], f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true })), l = c.querySelector("[data-a=load]");
      if (!k) { l.value = "100"; f(l, "input"); f(l, "change"); } const q = s.querySelector("[data-a=reps]"); q.value = "10"; f(q, "input"); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector("[data-a=save]").click(); }, [row, k]); await page.waitForTimeout(700); }
  await ev(`(${card}.querySelector("[data-a=munit][data-v=lb]").click(), 1)`); await page.waitForTimeout(400);
  check("the step question stays under the sets after the unit is picked", await under());
  await ev(`(${card}.querySelector("[data-a=msetup]").click(), 1)`); await page.waitForTimeout(150);
  check("the first tap on the load label brings that box beside the load", !(await under()));
  await ev(`(${card}.querySelector("[data-a=msetup]").click(), 1)`); await page.waitForTimeout(150);
  const read = () => ev(`(y => [y.load, y.s[0].load, y.s[1].load, fmtL(mk(y), num(y.load))])(${x})`);
  check("100 saved before the answer is 100 lb after it", JSON.stringify(await read()) === '["100","100","100","100 lb"]', await read());
  await page.reload(); await page.waitForTimeout(700);
  check("and after a reload", JSON.stringify(await read()) === '["100","100","100","100 lb"]', await read());
  // the "Save as a new machine" boxes sit inside the load row: they keep their own look
  await page.setViewportSize({ width: 320, height: 568 });
  await ev(`((y => { y._vnew = true; eqOpen.add(y.plain); })(${x}), render(), 1)`); await page.waitForTimeout(250);
  const nb = await ev(`(e => [Math.round(e.offsetWidth), getComputedStyle(e).textAlign])(${card}.querySelector("[data-vn=name]"))`);
  check("the new machine name box is full width at 320 px", nb[0] > 200 && nb[1] !== "center", nb);
  // a target per set makes the coach line long: "102 kg × 15, 14, 13 · RIR 0"
  await ev(`(() => { const c0 = coach; coach = x => ({ ...c0(x), none: false, miss: false, load: 102, reps: 15, t: 0, why: "↑ +2 reps · same load" }); week = 2; day = ${JSON.stringify(days[1])}; curEx = 0; render(); return 1; })()`);
  for (const w of [360, 375, 390, 412]) { await page.setViewportSize({ width: w, height: 844 }); await page.waitForTimeout(150);
    const m = await page.evaluate(() => { const c = document.querySelector("#deck .card .coach"), n = c.querySelector(".ntbtn"), y = c.querySelector(".why"); return { line: c.querySelector(".cv").textContent, under: Math.round(n.getBoundingClientRect().top - y.getBoundingClientRect().bottom) }; });
    check(`Not today stays on the line of the coach's reason at ${w} px`, /15, 14, 13/.test(m.line) && m.under < -2, m); }
  // the longest catalogue name
  for (const [w, hh] of [[320, 568], [390, 844]]) { await page.setViewportSize({ width: w, height: hh });
    await ev(`(() => { week = 2; day = ${JSON.stringify(days[0])}; const y = dayRows(2, day)[0]; y.plain = y.orig = y.name = ${JSON.stringify(LONG)}; curEx = 0; render(); return 1; })()`); await page.waitForTimeout(250);
    const m = await page.evaluate(() => { scrollTo(0, 0); const c = document.querySelector("#deck .card[data-i]"), n = c.querySelector("h2"), t = c.querySelector(".tick").getBoundingClientRect(); return { side: document.documentElement.scrollWidth - innerWidth, cut: n.scrollWidth - n.clientWidth, over: n.getBoundingClientRect().right > t.left, save: c.querySelector(".save").getBoundingClientRect().bottom }; });
    check(`a 65-letter name fits at ${w} px`, m.side <= 0 && m.cut <= 0 && !m.over && (w < 390 || m.save < hh - 58), m); }
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
