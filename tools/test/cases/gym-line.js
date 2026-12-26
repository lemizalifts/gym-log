/* Kyle 24 Dec 16:51: "Holiday gym banner is weird." The line began at the screen edge, away from the text of the lifts.
   This test holds the line and each gym question to the left edge of the lift title, with no cut text and 44 px taps. */
const { open, check } = require("../lib.js");
const SHORT = "MM, Penrhyndeudraeth", LONG = "Penrhyndeudraeth Leisure and Community Gy";
(async () => {
  await Promise.all([320, 390, 1366].map(async w => {   // a set is ticked or a save ends between the pick and Save
    const h = await open({ hash: "#train", now: "2026-12-24T16:09:00", token: true, vp: [w, 844], settings: { gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name: SHORT, swaps: {}, has: {} }], gymMain: "g1" }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24" } }), P = h.page; await P.waitForTimeout(700);
    const date = () => P.evaluate(() => document.getElementById("gymUntil").value), out = [];
    await h.ev("(gymPicked(gyms()[1]), 1)"); await P.waitForTimeout(300); out.push(await date());
    await P.fill("#gymUntil", "2027-01-05"); for (const f of ["trainHeader", "render"]) { await h.ev(`(${f}(), 1)`); await P.waitForTimeout(300); out.push(await date()); }
    await P.fill("#gymUntil", ""); await h.ev("(render(), 1)"); await P.waitForTimeout(300); out.push(await date());
    await P.evaluate(() => document.querySelector("[data-gym=trip]").click()); await P.waitForTimeout(200); out.push(await h.ev("String(settings.gymAt.until)"));
    await P.fill("#gymUntil", "2027-01-05"); await h.ev("(render(), 1)"); await P.waitForTimeout(300); await P.evaluate(() => document.querySelector("[data-gym=trip]").click()); await P.waitForTimeout(200); out.push(await h.ev("settings.gymAt.until"));
    await h.ev("(gymPicked(gyms()[1]), 1)"); await P.waitForTimeout(300); out.push(await date());
    check(`${w} px: a redraw keeps the picked date, an empty date saves nothing, the next question starts at tomorrow`, out.join() === "2026-12-25,2027-01-05,2027-01-05,,null,2027-01-05,2026-12-25", out); await h.browser.close();
  }));
  await Promise.all([[390, "", SHORT], [320, "", SHORT], [390, "l", LONG], [320, "xl", LONG]].map(async ([w, ts, name]) => {
    const h = await open({ hash: "#train", now: "2026-12-24T16:09:00", token: true, vp: [w, 844], settings: { ts, gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name, swaps: {}, has: {} }], gymMain: "g1", gymAt: { id: "g2", until: "2027-01-03", day: "2026-12-24" } }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24", "gl.cgpass": name === LONG ? { g2: "x" } : {} } }), P = h.page;
    await P.waitForTimeout(900); await P.evaluate(() => document.querySelectorAll(".sheet.on").forEach(e => { e.style.display = "none"; }));
    const look = () => P.evaluate(() => {
      const e = document.querySelector("#gymslot>:is(.gymat,.gymq)"); if (!e) return null;
      const left = n => { const r = document.createRange(); r.selectNodeContents(n); return Math.min(...[...r.getClientRects()].filter(x => x.width).map(x => x.left)); };
      const title = document.querySelector(".tli.on .card h2, .tli.on .card h3"), r = e.getBoundingClientRect();
      return { dx: Math.round((e.matches(".hg") ? e.querySelector("svg").getBoundingClientRect().left : left(e)) - left(title)), edge: [Math.round(r.left), Math.round(innerWidth - r.right)], over: document.documentElement.scrollWidth - innerWidth, h: Math.round(r.height), text: e.innerText.replace(/\s+/g, " "),
        cut: [...e.querySelectorAll("button,input,span")].filter(b => { const q = b.getBoundingClientRect(); return q.right > innerWidth || b.scrollWidth > b.clientWidth + 1 && b.matches("button") || b.matches(".btn") && (b.scrollHeight > b.clientHeight + 1 || q.height < 43); }).map(b => b.outerHTML.slice(0, 60)) };
    });
    const ok = r => r && Math.abs(r.dx) <= 2 && !r.edge[0] && !r.edge[1] && r.over <= 0 && !r.cut.length, tag = `${w} px${ts ? " text " + ts : ""}`;
    const line = await look();
    check(`${tag}: the gym line starts under the lift title's left edge, full width, nothing cut`, ok(line) && line.text.includes(name) && line.text.includes("10 days left") && !line.text.includes("·"), line);
    if (w === 390 && !ts) check(`${tag}: a normal gym name is one thin band, and a tap in 44 px hits it`, line && line.h <= 28 && await P.evaluate(() => { const r = document.querySelector(".hg").getBoundingClientRect(); return [2, r.height - 2, 42].every(y => document.elementFromPoint(120, r.top + y)?.closest("[data-gym=pick]")); }), line);
    if (w === 390 && !ts) { const txt = async () => P.evaluate(() => [document.querySelector(".hg span").textContent, document.querySelector(".hg").classList.contains("away")].join()), says = []; for (const u of ["2026-12-25", "2026-12-24", null]) { await h.ev(`(settings.gymAt.until = ${JSON.stringify(u)}, trainHeader(), 1)`); says.push(await txt()); } await h.ev('(settings.gymAt = null, trainHeader(), 1)'); says.push(await txt(), await P.evaluate(() => document.querySelector(".hg b").textContent)); check(`${tag}: the band counts the days, and it is not blue at the usual gym`, says.join("|") === "1 day left ›,true|Last day ›,true|Change ›,true|Change ›,false|Home gym", says); await h.ev('(settings.gymAt = { id: "g2", until: "2027-01-03", day: "2026-12-24" }, trainHeader(), 1)'); }
    for (const k of ["first", "back", "same", "new", "pick", "name", "trip"]) {
      await h.ev(`(gymQ = { k: "${k}", g: gyms()[1], pos: null }, trainHeader(), 1)`); await P.waitForTimeout(150);
      const q = await look(); check(`${tag}: the gym question "${k}" lines up and nothing is cut`, ok(q), q);
    }
    // Kyle 24 Dec 17:00: the date stood beside "Just today", but it belongs to the other choice
    const t = await P.evaluate(() => { const b = s => document.querySelector("#gymslot " + s).getBoundingClientRect(), d = b("#gymUntil"), l = b("label[for=gymUntil]"), j = b("[data-gym=today]"), s = b("[data-gym=trip]"); return { under: d.top >= j.bottom, label: Math.abs(l.top + l.height / 2 - d.top - d.height / 2) < 4 && l.right <= d.left, save: Math.abs(s.top - d.top) < 6, date: document.getElementById("gymUntil").value }; });
    check(`${tag}: the date has its own label and line, under Just today`, t.under && t.label && (ts || t.save) && t.date === "2026-12-25", t);
    if (w === 390 && !ts) {
      await P.fill("#gymUntil", "2027-01-05"); await P.evaluate(() => document.querySelector("#gymslot [data-gym=trip]").click()); await P.waitForTimeout(300);
      check(`${tag}: Save keeps the date that was picked`, await h.ev('settings.gymAt.id === "g2" && settings.gymAt.until === "2027-01-05"'));
      await h.ev('(gymPicked(gyms()[1]), 1)'); await P.waitForTimeout(300); await P.evaluate(() => document.querySelector("#gymslot [data-gym=today]").click()); await P.waitForTimeout(300);
      check(`${tag}: Just today saves no date`, await h.ev('settings.gymAt.id === "g2" && settings.gymAt.until === null'));
    }
    check(`${tag}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
  // Kyle 25 Dec: the band is thin, also beside an entry pass; it takes no tap from a closed lift; the other training types keep it directly under the bar
  const h = await open({ hash: "#train", now: "2026-12-24T16:09:00", token: true, vp: [320, 844], settings: { gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name: "PureGym", swaps: {}, has: {} }], gymMain: "g1", gymAt: { id: "g2", until: "2027-01-03", day: "2026-12-24" } }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24", "gl.cgpass": { g2: "x" } } }), P = h.page; await P.waitForTimeout(900);
  await P.evaluate(() => document.querySelectorAll(".sheet.on").forEach(e => { e.style.display = "none"; }));
  const b = await P.evaluate(() => ({ h: document.querySelector(".hg").offsetHeight, name: document.querySelector(".hg b").getClientRects().length && document.querySelector(".hg b").offsetHeight, over: document.documentElement.scrollWidth - innerWidth })); check("320 px with an entry pass: one row and the name stays whole", b.h <= 40 && b.name < 20 && b.over <= 0, b);
  // Kyle 25 Dec 10:58 and 15:13: under the band, saved sets fill the space between two thin black lines in full orange, and stops at the top bar on a scroll
  const line = () => P.evaluate(() => { const b = q => document.querySelector(q).getBoundingClientRect(), t = b("#top"), g = b(".hg"), l = b(".gln"), n = document.querySelector("#top .prog"), i = document.querySelector(".gln i"), c = document.createElement("i"); i.style.transition = "none"; c.style.color = "var(--line)"; document.body.append(c); const ink = getComputedStyle(c).color; c.remove();
    return { band: l.top - g.bottom, bar: l.top - t.bottom, h: l.height, black: (g => ["Top", "Bottom"].map(k => g["border" + k + "Color"] === ink ? parseFloat(g["border" + k + "Width"]) : -1).join())(getComputedStyle(document.querySelector(".gln"))), fill: [Math.round(100 * b(".gln i").width / l.width), b(".gln i").height, b(".gln i").top - l.top].join(), one: getComputedStyle(document.querySelector("#top")).boxShadow, old: n ? getComputedStyle(n).visibility : "hidden", kids: document.querySelector("#gymslot").children.length }; });
  for (const n of [0, 50, 100]) { await P.evaluate(n => { document.querySelector("#top .prog i").style.width = n + "%"; }, n); await h.ev("(gymSlot(), 1)"); const l0 = await line();
    check(`${n}% of the sets: two thin black lines directly under the band, orange in ${n}% of the space between them, and no line in the top bar`, Math.abs(l0.band) < 1 && l0.h === 6 && l0.black === "1,1" && l0.fill === n + ",4,1" && l0.one === "none" && l0.old === "hidden" && l0.kids === 2, l0); }
  await P.evaluate(() => scrollTo(0, 400)); await P.waitForTimeout(200); const l1 = await line(); check("after a scroll the line stays at the edge of the top bar", Math.abs(l1.bar) < 1 && l1.band > 50, l1);
  await h.ev("(trTop(false), 1)"); await P.waitForTimeout(200); const l2 = await P.evaluate(() => document.querySelector("#deck > .tli.on").getBoundingClientRect().top - document.querySelector(".gln").getBoundingClientRect().bottom); check("the open lift stops under the line", Math.abs(l2) <= 2, l2);
  await h.ev('(gymQ = { k: "pick", g: gyms()[1], pos: null }, trainHeader(), 1)'); const l3 = await P.evaluate(() => [getComputedStyle(document.querySelector(".gln")).display, / 0px -1px 0px 0px inset$/.test(getComputedStyle(document.querySelector("#top")).boxShadow), getComputedStyle(document.querySelector("#top .prog")).visibility, document.querySelector("#gymslot").children.length]); check("with a gym question the line is in the top bar", l3.join() === "none,true,visible,2", l3); await h.ev("(topRO.disconnect(), topRO = null, trainHeader(), 1)"); await P.waitForTimeout(200);   // as when the page opens with the question
  await h.ev("(gymQ = null, trainHeader(), 1)"); await P.waitForTimeout(200);
  await P.evaluate(() => scrollTo(0, 400)); await P.waitForTimeout(200); const l4 = await line(); check("after the gym question is answered there is no gap above the line", Math.abs(l4.bar) < 1, l4);
  await P.evaluate(() => scrollTo(0, 0));
  await h.ev("(curEx = 1, trLines(), 1)"); await P.waitForTimeout(200);
  const own = await P.evaluate(() => { const r = document.querySelector("#deck > .tli").getBoundingClientRect(); return [2, 12, 30].map(y => !!document.elementFromPoint(80, r.top + y)?.closest(".tll")); }); check("a closed first lift gets every tap on its line", own.every(Boolean), own);
  await h.ev('(settings.goals = ["strength"], settings.styles = ["power"], settings.trMode = "str", saveSettings(), render(), 1)'); await P.waitForTimeout(500);
  const o = await P.evaluate(() => [document.querySelector("#view > :first-child").id, !!document.querySelector("#view > .sbdnow")]); const sl = await line(); check("Strength: one line, under the band", Math.abs(sl.band) < 1 && sl.one === "none", sl); check("Strength: the band comes before the squat, bench and deadlift card", o[0] === "gymslot" && o[1], o);
  // settings.str = {}: they tapped Strength once (#697: before that, Train opens on Muscle)
  await h.ev('(settings.goals = ["muscle"], settings.trMode = "str", settings.str = {}, saveSettings(), render(), 1)'); await P.waitForTimeout(900);
  const so = await P.evaluate(() => [!!document.querySelector(".stw"), !!document.querySelector(".hg"), getComputedStyle(document.querySelector("#top")).boxShadow !== "none"]); check("the Strength section has no band, so the line stays in the top bar", so.join() === "true,false,true", so);
  await h.ev('(settings.trMode = "cardio", saveSettings(), render(), 1)'); await P.waitForTimeout(500);
  await P.evaluate(() => { document.querySelector(".gln i").style.width = "50%"; }); const cl = await line(); check("Cardio: one thin line under the band, with no strength sets", Math.abs(cl.band) < 1 && cl.h === 1 && cl.black === "1,0" && /^0,/.test(cl.fill), cl);
  check("no page errors with a pass", !h.errs.length, h.errs); await h.browser.close();
})();
