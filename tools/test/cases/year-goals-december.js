// Recap: the goals of the year that ends stay in view in December and to 15 January, with their result, beside the form for the next year.
const { open, check, until } = require("../lib.js");
const G26 = [{ k: "sess", n: 1 }, { k: "sess", n: 500 }, { k: "text", t: "Own goal words", done: false }];
const go = async (now, yrGoals) => { const h = await open({ now, hash: "#progress/overview", token: true, sheet: true, settings: { yrGoals }, mut: D => { const r = D.log.find(r => r[0] === "1" && r[1] === "D1"); while (r.length < 48) r.push(""); r[7] = r[29] = "100"; r[8] = "10"; r[9] = "2"; } }); await until(h, `!!document.querySelector(".rc-entry")`); return h; };
const story = (h, kind) => h.ev(`(() => { recApi.open("${kind}"); const o = recApi.cur.P.map((p, i) => { recApi.show(i); return [p.id, document.querySelector("#rcap .rc-pg").innerText.replace(/\\s+/g, " ")]; }); return o; })()`);
(async () => {
  let h = await go("2026-12-29T09:00:00", { 2026: G26 });
  check("29 December: the Progress card counts this year's goals", await h.ev(`document.querySelector(".rc-entry").textContent`).then(t => /2026 goals: 1 of 3 done/.test(t)), await h.ev(`document.querySelector(".rc-entry").textContent`));
  let P = await story(h, "year"), p = P.find(x => /Own goal words/.test(x[1]));
  check("the year story shows this year's goals with their result", !!p && /Log 1 session/.test(p[1]) && /1 of 1/.test(p[1]) && /1 of 500/.test(p[1]), P.slice(-2));
  check("and the form for 2027 is still the last page", P[P.length - 1][0] === "goals" && /2027 goals/i.test(P[P.length - 1][1]), P[P.length - 1]);
  if (process.env.SHOT) { await h.ev(`(recApi.show(recApi.cur.P.length - 2), 1)`); await h.page.waitForTimeout(700); await h.page.screenshot({ path: process.env.SHOT }); }
  P = await story(h, "goals"); check("the 2027 button opens the 2027 form first", P[0][0] === "goals" && P.length === 2, P.map(x => x[0]));
  await h.ev(`document.querySelector("#rcap [data-rcdone]").click()`);
  check("an own goal can be marked as done in December", await h.ev(`settings.yrGoals[2026][2].done === true && !settings.yrGoals[2027] && /2 of 3 done/.test(document.querySelector("#rcap").innerText)`), await h.ev(`document.querySelector("#rcap").innerText`));
  check("the Progress card follows the tap", await h.ev(`document.querySelector(".rc-entry").textContent`).then(t => /2026 goals: 2 of 3 done/.test(t)));
  // the share picture: no text is drawn over other text of the same line
  const over = await h.ev(`(async () => { settings.yrGoals[2026] = [{ k: "text", t: "Do ten strict pull-ups in a row, all from a dead hang and with no swing", done: true }, { k: "text", t: "Do ten strict pull-ups in a row", done: true }]; recApi.open("goals"); recApi.show(1);
    const F = CanvasRenderingContext2D.prototype, was = F.fillText, D = []; F.fillText = function (s, x, y) { const w = this.measureText(s).width, l = this.textAlign === "right" ? x - w : x; D.push([s, l, l + w, y]); return was.apply(this, arguments); };
    document.querySelector("#rcap .rc-top [data-rcshare]").click(); for (let i = 0; i < 60 && !document.querySelector(".rc-img img"); i++) await new Promise(r => setTimeout(r, 50)); F.fillText = was;
    return D.filter((a, i) => a[2] > 1081 || D.some((b, j) => j > i && Math.abs(a[3] - b[3]) < 30 && a[1] < b[2] && b[1] < a[2])).map(a => a[0]).concat(D.some(a => /Marked as done/.test(a[0])) ? [] : "nothing drawn", D.some(a => a[0] === "GYM NUT · 2026 GOALS") ? [] : "wrong year: " + D[0][0]); })()`);
  check("the 2026 page has 2026 in its top line, not the year of the form", await h.ev(`document.querySelector("#rcap .rc-top b").textContent`) === "2026 goals", await h.ev(`document.querySelector("#rcap .rc-top b").textContent`));
  check("the share picture draws no text over other text", !over.length, over);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await go("2026-12-29T09:00:00", { 2026: G26 });
  const see = `(render(), recApi.open("goals"), [/2026 goals:/.test(document.querySelector(".rc-entry").textContent), recApi.cur.P.map(p => p.id).join()])`, mine = await h.ev(see);
  await h.ev(`(recApi.close(), ls.set("gl.cview", { id: "lifter", name: "L", who: "Lifter", at: 1 }), 1)`); const theirs = await h.ev(see);
  check("coach view: a lifter's Progress does not show the coach's own 2026 goals", mine[0] && mine[1] === "goals,goals-past" && !theirs[0] && theirs[1] === "goals", { mine, theirs }); await h.browser.close();
  h = await go("2027-01-10T09:00:00", { 2026: G26, 2027: [{ k: "weeks", n: 40 }] });
  check("10 January: the card gives the result of 2026", await h.ev(`document.querySelector(".rc-entry").textContent`).then(t => /2026 goals: 1 of 3 done/.test(t))); await h.browser.close();
  h = await go("2027-01-15T23:59:00", { 2026: G26 }); await h.ev(`(recApi.open("goals"), recApi.show(1), 1)`); await h.page.clock.setSystemTime(new Date("2027-01-16T00:01:00")); await h.ev(`document.querySelector("#rcap [data-rcdone]").click()`);
  check("the page open past midnight of 15 January follows the tap", await h.ev(`settings.yrGoals[2026][2].done && /2 of 3 done/.test(document.querySelector("#rcap").innerText)`), await h.ev(`document.querySelector("#rcap").innerText`)); await h.browser.close();
  h = await go("2026-12-20T09:00:00", { 2027: [{ k: "text", t: "Old", done: false }] });
  check("a word corrected before the tap on Mark as done: saved with its new word, as done", await h.ev(`(() => { recApi.open("goals"); const f = document.querySelector('#rcap input[data-g="0"]'); f.value = "New"; f.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#rcap [data-rcdone]").click(); document.querySelector("#rcap [type=submit]").click(); return JSON.stringify(settings.yrGoals[2027].map(g => [g.t, !!g.done])); })()`).then(t => t === '[["New",true]]'), await h.ev(`JSON.stringify(settings.yrGoals)`));
  const fit = await h.ev(`(async () => { recApi.cur.P = [{ id: "x", c: "t", k: "Places trained", big: "5", u: "places", l: "Most sessions were here.", list: [1, 2, 3, 4, 5].map(i => ["RIVERSIDE STRENGTH AND CONDITIONING CLU" + i, "1 session"]) }]; recApi.show(0);
    const F = CanvasRenderingContext2D.prototype, was = F.fillText, D = []; F.fillText = function (s, x, y) { const w = this.measureText(s).width, l = this.textAlign === "right" ? x - w : x; D.push([s, l, l + w, y]); return was.apply(this, arguments); };
    document.querySelector("#rcap .rc-top [data-rcshare]").click(); for (let i = 0; i < 60 && !document.querySelector(".rc-img img"); i++) await new Promise(r => setTimeout(r, 50)); F.fillText = was;
    return [D.filter(a => /CLU[1-5]/.test(a[0])).length, D.filter((a, i) => D.some((b, j) => j > i && Math.abs(a[3] - b[3]) < 30 && a[1] < b[2] && b[1] < a[2])).map(a => a[0]), Math.max(...D.slice(0, -1).map(a => a[3]))]; })()`);
  check("five long gym names all fit in the share picture, above its last line", fit[0] === 5 && !fit[1].length && fit[2] < 1760, fit); await h.browser.close();
  h = await go("2026-12-29T09:00:00", {});
  P = await story(h, "goals"); check("no goals for this year: only the form", P.length === 1 && !/2026 goals/.test(await h.ev(`document.querySelector(".rc-entry").textContent`)), P.map(x => x[0])); await h.browser.close();
})();
