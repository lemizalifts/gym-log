/* Coach audit 22 Dec: made-up training histories run through the real coach.
   1. Big step (Hypertrophy Encyclopedia 1.3, 1.4, 7.1): when the next weight is too big a jump to land in the rep range
      (light dumbbells, small cable stacks), the coach held "match last time" at the top of the range for ever, even at
      RIR 6-10. It now adds reps past the top, up to 30, until the next weight fits.
   2. Bodyweight lifts (7.1): a pull-up or push-up logged at 0 added kg got "Find a load" every week. Bodyweight now counts
      in the coach's maths, as it does in the e1RM (rowSets), and 0 kg lifts progress by reps.
   3. Warm-up (2.10): a barbell warm-up never goes under the empty bar.
   4. Stalled (1.4: load x reps is the progression signal): more reps at the same load is not a stall. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(`window.SIM = spec => {
    const mkS = sets => { const s = sets.map(([r, q, w]) => ({ reps: String(r), rir: String(q), load: String(w), split: "", part: "", side: "", v: "" })); while (s.length < 5) s.push({ reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }); return s; };
    const base = (wk, i) => ({ added: false, orig: spec.name, r: 1000 + i, week: wk, day: "D1", name: spec.name, plain: spec.name, sets: 3, reps: spec.reps, rir: spec.rir, last: "", load: "", s: mkS([]), flag: "", notes: "", vs: "", hard: "", vr: "", ex: "", at: "", lpd: "" });
    const out = spec.hist.map((hh, i) => Object.assign(base(i + 1, i), { load: String(hh.w), s: mkS(hh.sets.map(z => [z[0], z[1], hh.w])) }));
    const x = base(spec.hist.length + 1, spec.hist.length); out.push(x); rows = out; biasCache = null;
    const c = coach(x); return { c, wu: c.load != null ? warmup(x, c.load) : null };
  }`);
  const sim = s => h.ev(`JSON.stringify(SIM(${JSON.stringify(s)}))`).then(JSON.parse);
  const S3 = (r, q) => [[r, q], [r, q], [r, q]];

  // 1. big step
  let r = await sim({ name: "DB bench press", reps: "8-12", rir: "2", hist: [{ w: 7.5, sets: [[12, 6], [12, 6], [12, 5]] }] });
  check("7.5 kg dumbbells, 12 reps at RIR 5-6: the coach does not repeat 12 reps", !r.c.none && (r.c.load > 7.5 || r.c.reps > 12), r.c);
  check("... it asks for more reps at 7.5 kg, never more than 30", r.c.load === 7.5 && r.c.reps > 12 && r.c.reps <= 30 && /rep/.test(r.c.why), r.c);
  r = await sim({ name: "DB bench press", reps: "8-12", rir: "2", hist: [{ w: 10, sets: S3(12, 2) }] });
  check("10 kg dumbbells, 3 x 12 at RIR 2: +1 or +2 reps at 10 kg (12.5 kg is a 25% jump)", r.c.load === 10 && r.c.reps >= 13 && r.c.reps <= 14 && /12\.5 kg/.test(r.c.why), r.c);
  r = await sim({ name: "DB bench press", reps: "8-12", rir: "2", hist: [{ w: 10, sets: S3(10, 2) }] });
  check("inside the range: plain double progression is unchanged", r.c.load === 10 && r.c.reps >= 11 && r.c.reps <= 12, r.c);
  r = await sim({ name: "Barbell Squat", reps: "8-12", rir: "2", hist: [{ w: 100, sets: S3(12, 2) }] });
  check("barbell at the top of the range: load still goes up", r.c.load > 100 && r.c.reps >= 8 && r.c.reps <= 12, r.c);
  r = await sim({ name: "DB bench press", reps: "8-12", rir: "2", hist: [{ w: 10, sets: S3(30, 2) }] });
  check("30 reps reached: the next dumbbell comes, reps never over 30", r.c.reps <= 30 && (r.c.load > 10 || r.c.reps === 30), r.c);
  // a lifter who follows the coach and gets 2% stronger each session must see the load go up within 10 sessions
  {
    const rmAt = f => 30 * (1 / f - 1);   // reps to failure at a fraction of the true max
    let T = 12, W = 7.5, hist = [], rose = false;
    for (let s = 0; s < 10; s++) {
      const sets = []; for (let k = 0; k < 3; k++) { const cap = Math.floor(rmAt(W / T) - k * 0.7); sets.push([Math.max(1, cap - 2), 2]); }
      hist.push({ w: W, sets }); T *= 1.02;
      r = await sim({ name: "DB bench press", reps: "8-12", rir: "2", hist }); if (r.c.load > W) rose = true; W = r.c.load;
      if (s === 0) check("closed loop: the first suggestion is a real number", W > 0, r.c);
    }
    check("closed loop: a beginner on light dumbbells gets a heavier dumbbell within 10 sessions", rose, { W, T: +T.toFixed(1) });
  }

  r = await sim({ name: "DB bench press", reps: "8-12", rir: "2", hist: [{ w: 7.5, sets: S3(12, 0) }] });
  check("12 reps to failure (RIR 0): no extra rep forced at RIR 2", r.c.reps <= 12, r.c);

  // 2. bodyweight
  r = await sim({ name: "Pull-up", reps: "6-10", rir: "2", hist: [{ w: 0, sets: S3(10, 2) }] });
  check("pull-ups at bodyweight, 3 x 10: the coach gives a target, not \"Find a load\"", !r.c.none && r.c.load === 0 && r.c.reps >= 11 && r.c.reps <= 12, r.c);
  r = await sim({ name: "Pull-up", reps: "6-10", rir: "2", hist: [{ w: 0, sets: [[3, 2], [3, 2], [2, 2]] }] });
  check("3 pull-ups: no negative load, a small rep target", !r.c.none && r.c.load === 0 && r.c.reps >= 3 && r.c.reps <= 6, r.c);
  r = await sim({ name: "Pull-up", reps: "6-10", rir: "2", hist: [{ w: 0, sets: S3(30, 2) }] });
  check("bodyweight reps never go over 30", r.c.load === 0 && r.c.reps === 30, r.c);
  r = await sim({ name: "Weighted pull-up", reps: "6-10", rir: "2", hist: [{ w: 10, sets: [[8, 2], [8, 2], [7, 2]] }] });
  check("weighted pull-up, 10 kg added: bodyweight counts, so +1 kg is a small step", r.c.load >= 10 && r.c.reps >= 8, r.c);

  await sim({ name: "Pull-up", reps: "6-10", rir: "2", hist: [{ w: 0, sets: S3(10, 2) }] });
  r = await h.ev(`(() => { const i = rows.length - 1, x = rows[i]; x.gap = 14; const d = document.createElement("div"); d.innerHTML = card(x, i); const v = d.querySelector("[data-a=load]"); return { load: v && v.value, coach: (d.querySelector(".coach") || {}).textContent }; })()`);
  check("pull-up at 0 kg after a 14-day gap: the card does not add 1 kg while saying \"lower\"", r.load === "0" || r.load === "", r);

  // 3. warm-up on a barbell
  for (const [reps, w] of [["3-5", 30], ["3-5", 22.5], ["5-8", 40], ["8-12", 27.5]]) {
    r = await sim({ name: "Barbell Squat", reps, rir: "2", hist: [{ w, sets: S3(+reps.split("-")[0], 2) }] });
    const ws = [...String(r.wu).matchAll(/([\d.]+) × \d/g)].map(m => +m[1]);
    check(`barbell warm-up at ${r.c.load} kg (${reps}): no set under the 20 kg bar, loads rise, all under the work load`, ws.length > 0 && ws.every(v => v >= 20 && v < r.c.load) && ws.every((v, i) => !i || v > ws[i - 1]), r.wu);
  }

  // 4. stalled
  r = await sim({ name: "Barbell Squat", reps: "12-20", rir: "1", hist: [{ w: 65, sets: [[16, 1], [15, 1], [15, 1]] }, { w: 65, sets: [[16, 1], [16, 1], [15, 1]] }, { w: 65, sets: [[17, 1], [16, 1], [15, 1]] }] });
  check("reps rising at the same load is not \"Stalled\"", !r.c.stalled && !/Stalled/.test(r.c.why), r.c);
  r = await sim({ name: "Barbell Squat", reps: "8-12", rir: "2", hist: [{ w: 80, sets: [[10, 2], [9, 2], [9, 2]] }, { w: 80, sets: [[10, 2], [9, 2], [9, 2]] }, { w: 80, sets: [[10, 2], [9, 2], [9, 2]] }] });
  check("the same sets 3 times is still \"Stalled\"", r.c.stalled, r.c);

  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
