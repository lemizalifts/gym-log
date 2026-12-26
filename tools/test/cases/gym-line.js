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
    // HG8 (Kyle 26 Dec): away from the usual gym the whole top is blue and holds the gym; there is no band
    const top = () => P.evaluate(() => { const T = document.querySelector("#top"), g = T.querySelector(".trgym"), b = q => T.querySelector(q)?.getBoundingClientRect(), r = g && g.getBoundingClientRect(), k = b(".mo-clk"), n = [...g?.querySelectorAll("b,span,button") || []].map(e => e.getBoundingClientRect());
      return { blue: getComputedStyle(T).backgroundColor, text: r && r.width ? g.innerText.replace(/\s+/g, " ") : "", band: document.querySelector("#gymslot").offsetHeight, names: !!T.querySelector(".focus")?.offsetWidth, over: document.documentElement.scrollWidth - innerWidth, cut: n.filter(q => q.right > innerWidth || q.bottom > T.getBoundingClientRect().bottom - 5 || k && q.right > k.left && q.top < k.bottom && q.bottom > k.top).length, h: T.offsetHeight,
        taps: [...T.querySelectorAll("button,a")].filter(e => e.offsetWidth).filter(e => { const q = e.getBoundingClientRect(); return ![.1, .5, .9].every(y => e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height * y))); }).map(e => e.className || e.textContent) }; });
    const line = await top();
    check(`${tag}: away, the top is blue and has the gym and the days, with nothing cut, no band and no muscle names`, line.blue === "rgb(25, 211, 218)" && line.text.includes(name) && line.text.includes("10 days left") && !line.band && !line.names && line.over <= 0 && !line.cut && !line.taps.length && line.h < 260, line);
    await h.ev("(window.__at = settings.gymAt, settings.gymAt = null, trainHeader(), 1)"); const usual = await look(), plain = await P.evaluate(() => [getComputedStyle(document.querySelector("#top")).backgroundColor, !!document.querySelector(".trgym"), document.querySelector("#top").offsetHeight]);
    check(`${tag}: at the usual gym the band starts under the lift title's left edge, full width, nothing cut, and the top is not blue`, ok(usual) && usual.text.includes("Home gym") && plain[0] !== line.blue && !plain[1], [usual, plain]);
    if (w === 390 && !ts) { check(`${tag}: the blue top is not higher than the usual top`, line.h === plain[2], [line.h, plain[2]]); await h.ev('(gyms()[0].name = "Far away", trainHeader(), 1)'); check(`${tag}: a usual gym with "away" in its name does not make the top blue`, !await P.evaluate(() => document.documentElement.classList.contains("gaway"))); await h.ev('(gyms()[0].name = "Home gym", trainHeader(), 1)'); }
    if (w === 390 && !ts) check(`${tag}: a normal gym name is one thin band, and a tap in 44 px hits it`, usual && usual.h <= 28 && await P.evaluate(() => { const r = document.querySelector(".hg").getBoundingClientRect(); return [2, r.height - 2, 42].every(y => document.elementFromPoint(120, r.top + y)?.closest("[data-gym=pick]")); }), usual);
    await h.ev("(settings.gymAt = window.__at, trainHeader(), 1)");
    if (w === 390 && !ts) { const txt = async () => P.evaluate(() => (b => [b.querySelector("span").textContent, b.matches(".trgym")].join())(document.querySelector("#top .trgym") || document.querySelector(".hg"))), says = []; for (const u of ["2026-12-25", "2026-12-24", null]) { await h.ev(`(settings.gymAt.until = ${JSON.stringify(u)}, trainHeader(), 1)`); says.push(await txt()); } await h.ev('(settings.gymAt = null, trainHeader(), 1)'); says.push(await txt(), await P.evaluate(() => document.querySelector(".hg b").textContent)); check(`${tag}: the top counts the days, and the usual gym has its band`, says.join("|") === "1 day left ›,true|Last day ›,true|Change ›,true|Change ›,false|Home gym", says); await h.ev('(settings.gymAt = { id: "g2", until: "2027-01-03", day: "2026-12-24" }, trainHeader(), 1)'); }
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
  // two columns on a tablet: the history stays beside the lifts when the top is blue
  await Promise.all([[820, 1100], [844, 390]].map(async vp => {
    const h = await open({ hash: "#train", now: "2026-12-24T16:09:00", token: true, vp, settings: { gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name: "PureGym", swaps: {}, has: {} }], gymMain: "g1", gymAt: { id: "g2", until: "2027-01-03", day: "2026-12-24" } }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24" } }), P = h.page; await P.waitForTimeout(900);
    const t = await P.evaluate(() => { const b = q => document.querySelector(q).getBoundingClientRect(), a = b("#exTab"), d = b("#deck"); return { away: document.documentElement.className.includes("gaway"), dy: a.top - d.top, beside: a.left >= d.right || a.right <= d.left, gap: d.top - b("#top").bottom }; });
    check(`${vp.join("x")}, away: the history is beside the lifts, at the same height`, t.away && Math.abs(t.dy) < 40 && t.beside && t.gap < 40, t); await h.browser.close();
  }));
  // TBAR57 (Kyle 26 Dec): the line is always full orange at the edge of the top bar, above any band; the marker shows the saved sets
  const h = await open({ hash: "#train", now: "2026-12-24T16:09:00", token: true, vp: [320, 844], settings: { gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name: "PureGym", swaps: {}, has: {} }], gymMain: "g1", gymAt: { id: "g2", until: "2027-01-03", day: "2026-12-24" } }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24", "gl.cgpass": { g1: "x", g2: "x" } } }), P = h.page; await P.waitForTimeout(900);
  await P.evaluate(() => document.querySelectorAll(".sheet.on").forEach(e => { e.style.display = "none"; }));
  const line = () => P.evaluate(() => { const T = document.querySelector("#top"), t = T.getBoundingClientRect(), g = T.querySelector(".prog"), i = g?.querySelector("i"), l = g?.getBoundingClientRect(), a = i && getComputedStyle(i, "::after"); return [/ 0px -5px 0px 0px inset$/.test(getComputedStyle(T).boxShadow), l && l.width ? [Math.round(t.bottom - l.bottom), l.height, l.width === t.width, getComputedStyle(g).backgroundColor === getComputedStyle(T).boxShadow.match(/^rgb[^)]*\)/)[0]].join() : "", !!i && getComputedStyle(i).display !== "none" && a.content !== "none"].join("|"); });
  const FULL = "true|0,5,true,true|true", NOMARK = "true|0,5,true,true|false";
  check("away: a full orange line with a marker", await line() === FULL, await line());
  check("away with an entry pass: the pass is in the top", await P.evaluate(() => { const e = document.querySelector("#top .trgym [data-cg=pass]"), r = e?.getBoundingClientRect(); return !!r && r.width > 40 && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }));
  await P.evaluate(() => scrollTo(0, 500)); await P.waitForTimeout(200); const down = await P.evaluate(() => scrollY);
  await P.evaluate(() => document.querySelector("#top .trgym [data-gym=pick]").click()); await P.waitForTimeout(200);
  const seen = await P.evaluate(() => { const q = document.querySelector("#gymslot .gymq").getBoundingClientRect(); return [q.top - document.querySelector("#top").getBoundingClientRect().bottom, innerHeight - q.bottom]; }); check("a tap on the gym from lower on the page shows the question under the top", down > 100 && seen[0] >= -1 && seen[1] > 0, [down, seen]);
  await h.ev('(gyms()[1].name = "Joe\'s gym", trainHeader(), 1)'); await P.fill("#gymName", "Typed"); await h.ev("(trainHeader(), 1)"); check("a redraw keeps the typed gym name, also with an apostrophe in a saved name", await P.evaluate(() => document.querySelector("#gymName").value) === "Typed"); await h.ev('(gyms()[1].name = "PureGym", trainHeader(), 1)');
  check("a tap on the gym in the top asks where you train; the top is not blue then", await P.evaluate(() => !!document.querySelector("#gymslot .gymq") && !document.documentElement.classList.contains("gaway")) && await line() === FULL, await line());
  await h.ev("(gymQ = null, settings.gymAt = null, trainHeader(), 1)"); const b = await P.evaluate(() => ({ h: document.querySelector(".hg").offsetHeight, name: document.querySelector(".hg b").offsetHeight, gap: document.querySelector(".hg").getBoundingClientRect().top - document.querySelector("#top").getBoundingClientRect().bottom, over: document.documentElement.scrollWidth - innerWidth }));
  check("usual gym with an entry pass at 320 px: one row, directly under the line", b.h <= 40 && b.name < 20 && b.over <= 0 && Math.abs(b.gap) < 1 && await line() === FULL, b);
  await h.ev("(trTop(false), 1)"); await P.waitForTimeout(200); const l2 = await P.evaluate(() => document.querySelector("#deck > .tli.on").getBoundingClientRect().top - document.querySelector("#top").getBoundingClientRect().bottom); check("the open lift stops under the line", Math.abs(l2) <= 2, l2);
  await P.evaluate(() => scrollTo(0, 0)); await h.ev("(curEx = 1, trLines(), 1)"); await P.waitForTimeout(200);
  const own = await P.evaluate(() => { const r = document.querySelector("#deck > .tli").getBoundingClientRect(); return [2, 12, 30].map(y => !!document.elementFromPoint(80, r.top + y)?.closest(".tll")); }); check("a closed first lift gets every tap on its line", own.every(Boolean), own);
  check("no orange line beside the open lift", await P.evaluate(() => getComputedStyle(document.querySelector(".tli.on"), "::before").display === "none"));
  await h.ev('(settings.goals = ["strength"], settings.styles = ["power"], settings.trMode = "str", saveSettings(), render(), 1)'); await P.waitForTimeout(500);
  const o = await P.evaluate(() => [document.querySelector("#view > :first-child").id, !!document.querySelector("#view > .sbdnow")]); check("Strength: the band comes before the squat, bench and deadlift card, and the line is the same", o[0] === "gymslot" && o[1] && await line() === FULL, [o, await line()]);
  await h.ev('(settings.goals = ["muscle"], settings.trMode = "str", settings.gymAt = { id: "g2", until: "2027-01-03", day: "2026-12-24" }, saveSettings(), render(), 1)'); await P.waitForTimeout(900);
  const so = await P.evaluate(() => [!!document.querySelector(".stw"), !!document.querySelector(".hg,.trgym"), document.documentElement.classList.contains("gaway")]); check("the Strength section has no gym, so its top is not blue", so.join() === "true,false,false" && /^true/.test(await line()), so);
  await h.ev('(settings.trMode = "cardio", saveSettings(), render(), 1)'); await P.waitForTimeout(500); check("Cardio: the full line with no marker", await line() === NOMARK, await line());
  await P.evaluate(() => { location.hash = "#today"; }); await P.waitForTimeout(500); check("the blue goes away on another page", !await P.evaluate(() => document.documentElement.classList.contains("gaway")));
  check("no page errors with a pass", !h.errs.length, h.errs); await h.browser.close();
})();
