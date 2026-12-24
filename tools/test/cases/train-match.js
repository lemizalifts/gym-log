/* Kyle 24 Dec: the open lift on the phone looks like the drawing. Coach box in short lines, a saved set is one line, Remove, Add and
   Glance are links, and the rest opens with More (coach box) or More tools (under the sets). Nothing is lost; the PC card is as before. */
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
  check("closed coach box: load, short reason, last week, Grade, warm-up, More", /90 kg/.test(shut) && /Last (week|time)/.test(shut) && /Grade C/i.test(shut) && /Warm-up/i.test(shut) && /More$/.test(shut) && !/Research/.test(shut), shut);
  check("the plate row waits for More", !await vis(".plates"));
  await P.fill(`${C} [data-k="1"] [data-a=reps]`, "7"); await tap("[data-a=more]");
  check("More shows the plates and the research label", await vis(".plates") && /Research · grade C/i.test(await txt(".coach")), await txt(".coach"));
  check("reps typed before the tap stay", await P.inputValue(`${C} [data-k="1"] [data-a=reps]`) === "7");
  await tap("[data-a=more]"); check("and Less closes it", !await vis(".plates")); await P.fill(`${C} [data-k="1"] [data-a=reps]`, "");

  check("before a set: no flag buttons and no clear hint, Pain is one tap", !await vis(".chips.flags") && !await vis(".hint") && await vis(".tfoot [data-a=fP]"));
  await tap(".tfoot [data-a=fP]"); check("Pain opens its box", await vis(".painbox:not(.fatbox)")); await tap(".tfoot [data-a=fP]");
  check("setup words and the pinned note are in view", /Nautilus · Seat 4/.test(await txt(".tools")) && /straps/.test(await txt(".tools")));
  check("notes, swap and edit setup wait for More tools", !await vis("[data-a=notes]") && !await vis("[data-a=swap]") && !await vis("[data-a=setupedit]"));
  await tap("[data-a=tools]"); check("More tools shows them", await vis("[data-a=notes]") && await vis("[data-a=swap]") && await vis("[data-a=setupedit]") && await vis(".chips.flags"));
  await P.fill(`${C} [data-a=notes]`, "left knee wide"); await tap("[data-a=tools]");
  check("a note you typed stays in view when the tools close", /left knee wide/.test(await txt(".ownnote")));

  await logSet(h, i, 0, 11, 1, 90); await W(900);
  check("a saved set is one line", await vis('[data-k="0"] .sline') && !await vis('[data-k="0"] [data-a=reps]') && /90 kg × 11.*RIR 1/.test(await txt('[data-k="0"] .sline')), await txt('[data-k="0"] .sline'));
  check("after a saved set the flag buttons show", await vis(".chips.flags"));
  await tap('[data-k="0"] .sline'); check("a tap on the line opens the boxes", await vis('[data-k="0"] [data-a=reps]') && await vis('[data-k="0"] .rir'));
  await P.fill(`${C} [data-k="0"] [data-a=reps]`, "12"); await tap("[data-a=more]");
  check("an edit that is not saved keeps the row open", await vis('[data-k="0"] [data-a=reps]') && await P.inputValue(`${C} [data-k="0"] [data-a=reps]`) === "12");
  await W(1000); await tap('[data-k="0"] [data-a=save]'); await W(900);
  check("Save folds it again with the new reps", /90 kg × 12/.test(await txt('[data-k="0"] .sline')) && !await vis('[data-k="0"] [data-a=reps]') && await h.ev(`rows[${i}].s[0].reps`) === "12");
  await W(600); await tap('[data-k="0"] [data-a=save]'); check("one tap on the tick asks Clear, the set is kept", await txt('[data-k="0"] [data-a=save]').then(t => /clear/i.test(t)) && await h.ev(`rows[${i}].s[0].reps`) === "12");
  await W(600); await tap('[data-k="0"] [data-a=save]'); await W(500); check("the second tap clears it", await h.ev(`rows[${i}].s[0].reps`) === "");

  const line = o => h.ev(`(() => { const x = rows[${i}], z = { ...x.s[0] }; Object.assign(x.s[0], ${JSON.stringify(o)}); render(); const t = document.querySelector('${C} .sline').innerText.replace(/\\s+/g, " "); x.s[0] = z; render(); return t; })()`);
  check("left and right reps show on the line", /8 L, 7 R/.test(await line({ reps: "7", side: "8/7", rir: "2", load: "40" })));
  check("a Max set says Max", /Max/.test(await line({ reps: "3", rir: "", v: "str", load: "120" })));
  check("4 or more in reserve says 4+", /RIR 4\+/.test(await line({ reps: "8", rir: "4", load: "60" })));

  await h.ev(`(trMore.add(rows[${i}].r), trTools.add(rows[${i}].r), 1)`);
  for (const [w, ts] of [[320, ""], [320, "xl"], [360, "l"], [390, ""], [390, "xl"], [480, ""]]) { await P.setViewportSize({ width: w, height: 844 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await W(350);
    const o = await P.evaluate(c => { const C = document.querySelector(c), R = C.getBoundingClientRect(), out = [...C.querySelectorAll("button,input,select,summary")].filter(e => e.offsetWidth).filter(e => { const b = e.getBoundingClientRect(); return b.right > R.right + 1 || b.left < R.left - 1 || (e.matches(".rir button,.save,.flags button") && (g => { g.selectNodeContents(e); return g.getBoundingClientRect().width > b.width; })(document.createRange())); }).map(e => e.innerText || e.dataset.a); return { out, wide: document.documentElement.scrollWidth > innerWidth }; }, C);
    check(`${w} px${ts ? " text " + ts : ""}: every control is inside the card and not cut`, !o.out.length && !o.wide, o); }
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();

  const d = await open({ hash: "#train", now: NOW, token: true, vp: [1440, 900], ls: LS }); await d.page.waitForTimeout(700);
  check("PC: no lines, links or folds", await d.page.evaluate(() => !document.querySelector(".tfoot,.sline,.morebtn,.tfold") && !!document.querySelector(".card .sh").offsetHeight && !!document.querySelector(".card .notes").offsetHeight));
  await d.browser.close();
})();
