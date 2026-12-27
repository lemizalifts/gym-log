/* Assisted machines: "Best by estimated max", the week's top set and the tag comparison rank the work, not the help. And the
   back-off note says "5% off" only when the weight goes down, and "your last" only about the last set. */
const { open, check } = require("../lib.js");
const LP = "Leg press (feet low)", S = { std: "m", gender: "male", dob: "1996-06-01", ageOk: { band: "adult" }, goals: ["muscle"], gymSkip: "2099-01-01" };
const put = (name, weeks) => D => D.log.forEach(r => { const L = weeks[r[0]]; if (!L) return; if (r[26] !== LP) { if (r[0] === "4") for (let k = 8; k < 18; k++) r[k] = ""; return; }
  while (r.length < 47) r.push(""); r[26] = name; r[7] = String(L[0]); L.forEach((w, k) => { r[29 + k] = String(w); r[8 + 2 * k] = "8"; r[9 + 2 * k] = "2"; }); });
const go = async (name, weight, other) => {
  const h = await open({ now: "2027-01-14T19:00:00", hash: "#me", settings: { ...S, weight, ex: { tags: ["late"] } }, mut: D => { put(name, { 1: [40, 40], 2: [40, 40], 3: [40, 40], 4: [60, 20] })(D); if (other) { const v = D.log.find(r => r[0] === "4" && r[26] !== name); while (v.length < 47) v.push(""); v[26] = "Leg press"; v[7] = v[29] = "90"; v[8] = "8"; v[9] = "2"; } } });
  await h.ev("exLoad()"); await h.page.waitForTimeout(800);
  const r = await h.ev(`(() => { const N = ${JSON.stringify(name)}, ask = exApi.ask("best " + N);
    return { ask }; })()`);
  // the week's top set on the photo frame, read from what is drawn
  r.top = await h.ev(`(async () => { week = 4; const P = CanvasRenderingContext2D.prototype, f = P.fillText, out = []; P.fillText = function (t, ...a) { out.push(String(t)); return f.call(this, t, ...a); }; try { await exApi.frame(); } catch (e) { out.push(String(e)); } P.fillText = f; return out.find(t => /Top lift/.test(t)) || out.join("|"); })()`);
  r.errs = h.errs.slice(0, 2); await h.browser.close(); return r;
};
(async () => {
  for (const weight of ["80", ""]) {
    const r = await go("Assisted pull-up", weight);
    check(`assisted, ${weight || "no"} bodyweight: the best by estimated max and the week's top set are the set with the least help`, /Best by estimated max: 20 kg × 8/.test(r.ask) && /20 kg × 8/.test(r.top) && !r.errs.length, r);
  }
  { const r = await go("Assisted pull-up", "", true); check("no bodyweight: a leg press at 90 kg is the week's top lift, not the assisted one", /Leg press 90 kg × 8/.test(r.top), r); }
  let r = await go("Leg press", "80"); check("a normal machine: the heaviest set is still the best", /Heaviest Leg press set: 60 kg × 8/.test(r.ask) && !/Best by/.test(r.ask), r);
  // the tag comparison: 3 days with less help than usual are better days, not worse
  { const h = await open({ now: "2027-01-28T19:00:00", hash: "#me", settings: { ...S, weight: "80", ex: { tags: ["late"] } }, mut: put("Assisted pull-up", { 1: [40, 40], 2: [40, 40], 3: [40, 40], 4: [20, 20], 5: [20, 20], 6: [20, 20] }) });
    await h.ev("exLoad()"); await h.page.waitForTimeout(800);
    const d = await h.ev(`(() => { const dt = {}; vrows().filter(y => keyOf(y) === "Assisted pull-up" && loggedSets(y) && y.week >= 4).forEach(y => { dt[isoDay(dateForIndex(sessIdx(y.week, y.day)))] = ["late"]; }); settings.ex.dt = dt; return exApi.tagStats()[0]; })()`);
    check("assisted: tagged days with less help show as stronger", d.d > 0, d); await h.browser.close(); }

  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { ...S, weight: "80", boff: { [LP]: 1 } } }); await h.page.waitForTimeout(1200);
  const bo = v => h.ev(`(() => { const x = rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(LP)}), v = ${JSON.stringify(v)}; x.sets = 5; x.s.forEach((z, k) => { [z.reps, z.rir, z.load] = (v[k] || ["", "", ""]).map(String); }); const b = sessApi.backoff(x); return { W: b.W, note: b.note }; })()`);
  const T = [6, 1, 100], w0 = (await bo([T])).W;
  let b = await bo([T, [5, 0, w0]]); check("a hard back-off set, less weight next: 5% off", b.W < w0 && /was hard: 5% off, and the next/.test(b.note), b);
  b = await bo([[6, 1, 4], [5, 0, 1]]); check("a hard set at 1 kg, and the next weight is higher: not 5% off", b.W > 1 && b.note === "Your last back-off set was hard: the next set is the last one.", b);
  b = await bo([[6, 1, 4], [5, 0, 2]]); check("a hard set, and the next weight is the same: keep this weight", b.W === 2 && /was hard: keep this weight, and the next/.test(b.note), b);
  b = await bo([T, [20, 5, w0]]); check("the last set was easy: your last", /^Your last back-off set was easy/.test(b.note), b);
  b = await bo([T, [20, 5, w0], [15, 1, w0]]); check("an older set was easy: an earlier", /^An earlier back-off set was easy/.test(b.note), b);
  b = await bo([T, [20, 5, w0], [20, 5, w0]]); check("two easy sets in a row: your last", /^Your last back-off set was easy/.test(b.note), b);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
