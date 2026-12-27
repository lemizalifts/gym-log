/* Kyle 24 Dec: the open lift on the phone looks like the drawing. Coach box in short lines, a saved set is one line, Remove and Add
   are links, and the rest opens with More (coach box) or More tools (under the sets). Nothing is lost; the PC card is as before. */
const { open, check, logSet } = require("../lib.js");
const NOW = "2026-12-23T09:00:00", LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-23" };
(async () => {
  const h = await open({ hash: "#train", now: NOW, token: true, touch: true, ls: LS }), P = h.page, W = ms => P.waitForTimeout(ms); await W(700);
  const i = await h.ev(`(() => { for (const r of rows) if (r.plain === "Hack squat" && r.week === 1) { [11, 10, 9].forEach((n, k) => Object.assign(r.s[k], { reps: String(n), rir: "1", load: "90" })); r.load = "90"; }
    D.mach.push(["Hack squat", 1, 0, 5, "0", "", "", "", "", "kg", "plate", "", "Machine Nautilus · Seat 4", "straps", "", ""]); render(); return rows.findIndex(r => r.plain === "Hack squat" && r.week === week); })()`);
  await h.ev(`(goEx(slideIx(dayRows(week, day), rows[${i}]), false), 1)`); await W(700);
  const C = `.card[data-i="${i}"]`, vis = s => P.evaluate(([c, s]) => { const e = document.querySelector(c + " " + s); return !!e && !!e.offsetWidth; }, [C, s]), tap = async s => { await P.evaluate(([c, s]) => document.querySelector(c + " " + s).scrollIntoView({ block: "center" }), [C, s]); await P.tap(C + " " + s); await W(300); };
  const txt = s => P.evaluate(([c, s]) => document.querySelector(c + " " + s).innerText.replace(/\s+/g, " ").trim(), [C, s]);

  const shut = await txt(".coach");
  check("closed coach box: load, short reason, last week, Grade, warm-up, More", /90 kg/.test(shut) && /Last (week|time)/.test(shut) && /Grade C/i.test(shut) && /Warm-up/i.test(shut) && /More$/i.test(shut) && !/Research/.test(shut), shut);
  check("the plate row waits for More", !await vis(".plates"));
  await P.fill(`${C} [data-k="1"] [data-a=reps]`, "7"); await tap("[data-a=more]");
  check("More shows the plates; the grade needs no more words", await vis(".plates") && !/Research/i.test(await txt(".coach")) && /Grade C/.test(await txt(".coach")), await txt(".coach"));
  check("reps typed before the tap stay", await P.inputValue(`${C} [data-k="1"] [data-a=reps]`) === "7");
  await tap("[data-a=more]"); check("and Less closes it", !await vis(".plates"));
  // Kyle 27 Dec: More only added the word Research: it shows only when the lift has a plate row
  const bare = await P.evaluate(c => { const C = document.querySelector(c), p = C.querySelector(".plates"), n = p.nextSibling, d = p.parentNode, on = s => { const e = C.querySelector(s); return !!e && !!e.offsetWidth; }, a = [on(".morebtn"), on(".why .xt")]; p.remove(); const b = [on(".morebtn"), on(".why .xt")]; d.insertBefore(p, n); return [...a, ...b]; }, C);
  check("no plate row: no More, and the coach says all of its reason", bare.join() === "true,false,false,true", bare);

  check("before a set: no flag buttons and no clear hint, Pain is one tap", !await vis(".chips.flags") && !await vis(".hint") && await vis(".tfoot [data-a=fP]"));
  await tap(".tfoot [data-a=fP]"); check("Pain opens its box", await vis(".painbox:not(.fatbox)")); await tap(".tfoot [data-a=fP]");
  check("setup words and the pinned note are in view", /Nautilus · Seat 4/.test(await txt(".tools")) && /straps/.test(await txt(".tools")));
  check("notes and edit setup wait for More tools", !await vis("[data-a=notes]") && !await vis("[data-a=setupedit]"));
  await tap("[data-a=tools]"); check("More tools shows them", await vis("[data-a=notes]") && await vis("[data-a=setupedit]") && await vis(".chips.flags"));
  await P.fill(`${C} [data-a=notes]`, "left knee wide"); await tap("[data-a=tools]");
  check("a note you typed stays in view when the tools close", /left knee wide/.test(await txt(".ownnote")));

  await logSet(h, i, 0, 11, 1, 90); await W(900);
  check("a saved set is one line", await vis('[data-k="0"] .fsl') && !await vis('[data-k="0"] [data-a=reps]') && /90 kg × 11.*RIR 1/.test(await txt('[data-k="0"] .fsl')), await txt('[data-k="0"] .fsl'));
  check("after a saved set the flag buttons show", await vis(".chips.flags"));
  await tap('[data-k="0"] .fsl'); check("a tap on the line opens the boxes", await vis('[data-k="0"] [data-a=reps]') && await vis('[data-k="0"] .rir'));
  await P.fill(`${C} [data-k="0"] [data-a=reps]`, "12"); await tap("[data-a=more]");
  check("an edit that is not saved keeps the row open", await vis('[data-k="0"] [data-a=reps]') && await P.inputValue(`${C} [data-k="0"] [data-a=reps]`) === "12");
  await W(1000); await tap('[data-k="0"] [data-a=save]'); await W(900);
  check("Save folds it again with the new reps", /90 kg × 12/.test(await txt('[data-k="0"] .fsl')) && !await vis('[data-k="0"] [data-a=reps]') && await h.ev(`rows[${i}].s[0].reps`) === "12");
  await W(600); await tap('[data-k="0"] [data-a=save]'); check("one tap on the tick asks Clear, the set is kept", await txt('[data-k="0"] [data-a=save]').then(t => /clear/i.test(t)) && await h.ev(`rows[${i}].s[0].reps`) === "12");
  await W(600); await tap('[data-k="0"] [data-a=save]'); await W(500); check("the second tap clears it", await h.ev(`rows[${i}].s[0].reps`) === "");

  const line = o => h.ev(`(() => { const x = rows[${i}], z = { ...x.s[0] }; Object.assign(x.s[0], ${JSON.stringify(o)}); render(); const t = document.querySelector('${C} .fsl').innerText.replace(/\\s+/g, " "); x.s[0] = z; render(); return t; })()`);
  check("left and right reps show on the line", /8 L, 7 R/.test(await line({ reps: "7", side: "8/7", rir: "2", load: "40" })));
  check("a Max set says Max", /Max/.test(await line({ reps: "3", rir: "", v: "str", load: "120" })));
  check("4 or more in reserve says 4+", /RIR 4\+/.test(await line({ reps: "8", rir: "4", load: "60" })));

  // Kyle 27 Dec (FS18): finished sets stand two on a line; partials show with the set
  await logSet(h, i, 0, 6, 0, 120); await W(1200); await logSet(h, i, 1, 9, 0, 100); await W(1200);
  await tap('[data-k="0"] .fsl'); await tap('[data-k="0"] [data-a=part]'); await h.ev("trSetOpen = '', $('view').innerHTML = '', render(), 1");   // Kyle 27 Dec (FS18): the number is in the open set
  const b = await P.evaluate(c => { const [p, q] = [0, 1].map(k => document.querySelector(`${c} .set[data-k="${k}"]`)), r = e => e.getBoundingClientRect(), t = p.querySelector(".save"), s = p.querySelector(".fsl"); return { line: s.innerText.replace(/\s+/g, " "), h: [r(p).height, r(q).height], side: r(q).top >= r(p).bottom || r(p).top === r(q).top && r(p).right <= r(q).left + 1, rir: Math.round(r(s.children[0]).left - r(s.children[1]).right), num: p.querySelector(".n").innerText.trim() }; }, C);
  check("a partial shows beside the reps at once and the row stays one line", /120 kg × 6 RIR 0 \+1 partial/.test(b.line) && b.num === "1" && b.h.every(v => v <= 46), b);
  check("finished sets do not cover each other, RIR directly before the load", b.side && b.rir >= 0 && b.rir < 12, b);
  check("the partial is saved", await h.ev(`rows[${i}].s[0].part`) === "1");
  // Kyle 24 Dec 15:52: no button on Train looks like underlined text, each is a tag like History; 15:53: the cog stands free of its ring
  const under = () => P.evaluate(() => [...document.querySelectorAll("#view :is(button,a,select,summary),#view :is(button,a,summary) *")].filter(e => e.offsetParent && getComputedStyle(e).textDecorationLine.includes("underline")).map(e => e.outerHTML.slice(0, 90)));
  // FS18: beside finished sets Remove and Add have two short lines in a 42 px button; the other tags are as History
  const tags = await P.evaluate(c => { const s = (e, all) => { const z = getComputedStyle(e); return [z.borderTopWidth, z.borderRadius, z.fontFamily.split(",")[0], ...(all ? [e.offsetHeight, z.fontSize] : [])].join(); }, h = document.querySelector(`${c} .cp-hist`); return [...document.querySelectorAll(`${c} :is(.mo-setab button,.tfoot .linkbtn,.morebtn)`)].filter(e => e.offsetParent).map(e => { const two = !!e.closest(".mo-setab"); return [e.innerText, s(e, !two) === s(h, !two) && (!two || e.offsetHeight === 42 && getComputedStyle(e).fontSize === "10px")]; }); }, C);
  check("the buttons under the sets have the form of the History tag", tags.length >= 4 && tags.every(x => x[1]), tags);   // beside finished sets Remove and Add have two short lines
  const cog = await P.evaluate(() => { const d = document.querySelector(".avcog"), r = d.getBoundingClientRect(), s = d.firstElementChild.getBoundingClientRect(), b = parseFloat(getComputedStyle(d).borderLeftWidth); return [s.left - r.left - b, r.right - s.right - b, s.top - r.top - b, r.bottom - s.bottom - b, s.width]; });
  check("the cog has 1.5 px or more free space inside its ring", cog.slice(0, 4).every(v => v >= 1.5) && cog[4] >= 9, cog);
  await h.ev(`(trMore.add(rows[${i}].r), trTools.add(rows[${i}].r), 1)`);
  for (const [w, ts] of [[320, ""], [320, "xl"], [360, "l"], [390, ""], [390, "xl"], [480, ""]]) { await P.setViewportSize({ width: w, height: 844 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await W(350);
    const o = await P.evaluate(c => { const C = document.querySelector(c), R = C.getBoundingClientRect(), out = [...C.querySelectorAll("button,input,select,summary")].filter(e => e.offsetWidth).filter(e => { const b = e.getBoundingClientRect(); return b.right > R.right + 1 || b.left < R.left - 1 || (e.matches(".rir button,.save,.flags button") && (g => { g.selectNodeContents(e); return g.getBoundingClientRect().width > b.width; })(document.createRange())); }).map(e => e.innerText || e.dataset.a); return { out, wide: document.documentElement.scrollWidth > innerWidth }; }, C);
    check(`${w} px${ts ? " text " + ts : ""}: every control is inside the card and not cut`, !o.out.length && !o.wide, o); }
  // Kyle 24 Dec 15:59: the closed line of a finished lift, one load on each line
  const shutLine = async sets => { await h.ev(`(() => { const x = rows[${i}]; x.s.forEach((z, k) => Object.assign(z, { reps: "", rir: "", load: "", part: "", side: "", v: "", split: "" }, ${JSON.stringify(sets)}[k] || {})); render(); goEx(slides(dayRows(week, day)).findIndex(g => !g.includes(x)), false); return 1; })()`); await W(300);
    return P.evaluate(n => { const r = [...document.querySelectorAll(".tlr")].find(e => e.querySelector(".tlx").textContent === n), v = r.querySelector(".tlv"); return { t: [...v.children].map(e => e.textContent.replace(/\u00a0/g, " ")), one: [...v.children].every(e => e.offsetHeight < 24), wide: r.scrollWidth > r.clientWidth + 1 }; }, await h.ev(`nice(rows[${i}].plain)`)); };
  const S = (load, reps, o) => ({ load: String(load), reps: String(reps), rir: "0", ...o });
  for (const w of [390, 320]) { await P.setViewportSize({ width: w, height: 844 }); await h.ev('(settings.ts = "", applyTheme(), 1)');
    const l = [await shutLine([S(120, 6, { part: "1" }), S(100, 9, { part: "1" }), S(100, 8), S(100, 8)]), await shutLine([S(100, 9), S(100, 8), S(100, 8)]), await shutLine([S(120, 6), S(100, 9), S(80, 10), S(60, 12)])];
    check(`${w} px: a closed lift shows one load on each line, and two lines at most`, JSON.stringify(l.map(z => z.t)) === JSON.stringify([["120 kg × 6", "100 kg × 9, 8, 8"], ["100 kg × 9, 8, 8"], ["120 kg × 6", "and 3 other sets"]]) && l.every(z => z.one && !z.wide), l); }
  await h.ev(`(setTag(mk(rows[${i}]), "assist"), 1)`);
  const as = await shutLine([S(40, 12), S(30, 9), S(20, 6), S(30, 8)]); check("assisted machine: the closed lift shows the set with the least help", as.t[0] === "20 kg × 6" && as.t[1] === "and 3 other sets", as);
  await h.ev(`(setTag(mk(rows[${i}]), "assist"), 1)`);
  await h.ev(`(goEx(slides(dayRows(week, day)).findIndex(g => g.includes(rows[${i}])), false), 1)`); await W(300);
  const u = await under(); check("no button on Train is underlined text, also with More and More tools open", !u.length, u);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();

  const d = await open({ hash: "#train", now: NOW, token: true, vp: [1440, 900], ls: LS }); await d.page.waitForTimeout(700);
  check("PC: no lines, links or folds", await d.page.evaluate(() => !document.querySelector(".tfoot,.fsl,.morebtn,.tfold") && !!document.querySelector(".card .sh").offsetHeight && !!document.querySelector(".card .notes").offsetHeight));
  await d.browser.close();
})();
