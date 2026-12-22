/* The expert-coach check of a year run. Reads /tmp/year/<name>.json and judges every week against the research books.
   Each rule names its book section. Output: /tmp/year/judge.json and a short table.
   A rule here is a finding, not yet a fault: a fault needs a failing test in tools/test/cases/. */
const fs = require("fs"), dir = process.env.YEAR_OUT || "/tmp/year";
const RULES = {
  J1: ["Page error or broken text", "any"],
  J2: ["Deload week on Train does not match the plan's deload week", "Periodisation PZ8; Recovery 23.1"],
  J3: ["'Stalled, try a swap' inside 3 weeks, in a deload week or after a gap", "Hypertrophy 2.4: keep an anchor lift 4-8 weeks"],
  J4: ["'Back after a gap' cut although that muscle was trained in the last 13 days", "Recovery 22.6, 24.3 (R12)"],
  J5: ["Load step over 10% of the load, or up then down in the next session", "Women's Strength Training W4; Hypertrophy 7.1"],
  J6: ["New block: no load offered though the last block's load is known", "Periodisation 3.3"],
  J7: ["Load stays too light: 4+ reps over the range in reserve for 3 sessions in a row", "Hypertrophy 1.3, 7.1"],
  J8: ["Load too heavy: under the bottom of the range for 2 sessions in a row", "Hypertrophy 1.4"],
  J9: ["2+ weeks away, then no return step (new block or same block)", "Recovery 22.6 (R12)"],
  J10: ["Food target outside the book's limits", "Fuel 2.2, 24A.19"],
  J11: ["High fatigue for 3+ weeks with check-ins and no deload offered", "Recovery 23.7 (R7)"],
  J12: ["Short sleep week and no load hold", "Recovery 24.3 (R6)"],
  J13: ["Pain logged 4+ and the next session is not held", "Recovery 24.4 (R11); Hypertrophy 6.5"],
  J14: ["Planned session longer than the time picked in setup", "Hypertrophy 8.2"]
};
const out = [];
for (const f of fs.readdirSync(dir).filter(f => /\.json$/.test(f) && !/^(judge|probe)/.test(f))) {
  const R = JSON.parse(fs.readFileSync(dir + "/" + f)), F = {}, add = (k, yw, msg) => { (F[k] = F[k] || []).push({ yw, msg }); };
  R.errs.forEach(e => add("J1", 0, e)); R.notes.forEach(e => add("J1", 0, e)); R.text.forEach(t => add("J1", t.yw, `${t.where}: ${t.bad.join(",")} in "${t.ctx}"`)); (R.unknown || []).forEach(u => add("J1", 0, "sheet call not handled: " + u));
  const hist = {};   // per lift: sessions in order
  let away = 0, lastTrainYw = 0;
  for (const W of R.weeks) {
    const blk = R.blocks[W.block - 1], sess = W.days.flatMap(d => d.ex.filter(x => !x.skip).map(x => Object.assign({ code: d.code, date: d.date }, x)));
    if (W.planDl !== !!W.review.isDl && sess.length) add("J2", W.yw, `block of ${blk.len} weeks, week ${W.bw}: plan ${W.planDl ? "deload" : "normal"} (${blk.plan.weeks[W.bw - 1].sets} sets), Train ${W.review.isDl ? "says Deload" : "has the normal rules"}. First card: ${sess[0].n} ${sess[0].sets}x${sess[0].reps} RIR ${sess[0].rir}: "${sess[0].cv} ${sess[0].why}"`);
    if (blk.len === 12 && W.bw === 9 && sess.length && !W.review.isDl) add("J2", W.yw, "week 9 of 12 not deload on Train (unexpected)");
    for (const x of sess) {
      const H = hist[x.n] = hist[x.n] || [], prev = H[H.length - 1], t = Math.round(x.t);
      if (/Stalled/.test(x.why)) { const three = H.slice(-3), days = three.length === 3 ? (new Date(x.date) - new Date(three[0].date)) / 864e5 : 0;
        if (days < 21 || W.planDl || x.gap) add("J3", W.yw, `${x.n}: stall line after ${Math.round(days)} days of history${W.planDl ? ", in the plan's deload week" : ""}${x.gap ? ", on a return day" : ""}; the 3 sessions before: ${three.map(h => h.did + "x" + (h.got[0] || [])[0] + " (coach said: " + (h.why || "find a load").slice(0, 28) + ")").join("; ")}`); }
      if (x.gap >= 14 && x.gapTrue != null && x.gapTrue < 14) add("J4", W.yw, `${x.n} (${x.g}): "${x.why}" and ${x.mode || "no set change"}, but a lift for the same muscle was logged ${x.gapTrue} days before`);
      if (x.co && prev && prev.did > 0 && !x.gap && !W.planDl) { const step = (x.co.load - prev.did) / prev.did;
        if (step > 0.105) add("J5", W.yw, `${x.n}: ${prev.did} -> ${x.co.load} kg (+${Math.round(step * 100)}%), reps ${(prev.got[0] || [])[0]} -> ${(x.got[0] || [])[0]}`);
        const pp = H[H.length - 2]; if (pp && pp.did > 0 && prev.did > pp.did && x.co.load < prev.did && !prev.bad) add("J5", W.yw, `${x.n}: up ${pp.did} -> ${prev.did}, then straight down to ${x.co.load} ("${x.why}")`); }
      if (!x.co && W.block > 1 && W.bw === 1 && Object.keys(hist).includes(x.n) && H.length) add("J6", W.yw, `${x.n}: "Find a load", last block ended at ${prev.did} kg x ${(prev.got[0] || [])[0]}`);
      if (x.co && x.max != null) { x.light = x.max - x.co.reps >= t + 4; x.heavy = x.max < Number(String(x.reps).split("-")[0]);
        if (x.light && prev && prev.light && H[H.length - 2] && H[H.length - 2].light && !W.planDl) add("J7", W.yw, `${x.n}: coach ${x.cv}, the lifter could do ${x.max}; logged ${x.got.map(z => z[0] + "@" + z[1]).join(",")}`);
        if (x.heavy && prev && prev.heavy) add("J8", W.yw, `${x.n}: coach ${x.cv} for ${x.reps} reps, the lifter can do ${x.max}`); }
      if (prev && prev.pain && !/Pain last time/.test(x.why) && R.P.ev.pain && R.P.ev.pain.level >= 4) add("J13", W.yw, `${x.n}: pain ${R.P.ev.pain.level} logged last time, coach says "${x.cv} ${x.why}"`);
      H.push(x);
    }
    if (sess.length) { if (away >= 2) { const cut = sess.filter(x => x.gap >= 14).length; if (!cut) add("J9", W.yw, `${away} weeks away (last trained year week ${lastTrainYw}); first session back in block ${W.block} week ${W.bw}: ${sess.slice(0, 3).map(x => x.n + ": " + (x.cv || "Find a load") + " " + (x.mode || "")).join(" | ")}`); } away = 0; lastTrainYw = W.yw; } else away++;
    const fd = W.food; if (fd && !fd.err) { if (R.P.age < 18 && fd.adj < 0) add("J10", W.yw, `under 18 with a deficit: ${fd.kcal} kcal (${fd.adj})`); if (fd.kcal < (R.P.gender === "female" ? 1200 : 1500)) add("J10", W.yw, `${fd.kcal} kcal`); if (fd.adj < -0.25) add("J10", W.yw, `deficit ${fd.adj}`); } else if (fd && fd.err) add("J1", W.yw, "nutriPlan: " + fd.err);
    const E = R.P.ev || {};
    if ((E.sleepShort || []).includes(W.yw) && (E.sleepShort || []).includes(W.yw - 1) && sess.length && !sess.some(x => /sleep/.test(x.why)) && sess.some(x => /↑/.test(x.why))) add("J12", W.yw, `second week of 5 h nights; loads still went up: ${sess.filter(x => /↑/.test(x.why)).slice(0, 2).map(x => x.n + " " + x.cv).join(" | ")}`);
  }
  // fatigue ladder: 3+ weeks in a row at 4.5%+ fatigue with no deload (planned or offered)
  let run = 0; for (const W of R.weeks) { if (W.fat >= 0.045 && W.trained && !W.planDl && !W.review.isDl) run++; else run = 0; if (run === 3 && !R.weeks.slice(W.yw - 3, W.yw + 1).some(z => z.review.dl && z.review.dl.lvl)) add("J11", W.yw, `fatigue ${W.fat} for 3 weeks (block ${W.block} week ${W.bw}); review deload offer: ${JSON.stringify(W.review.dl)}`); }
  R.blocks.forEach(b => b.plan.ses.forEach(s => { if (s.mins > R.P.mins + 5) add("J14", b.yw, `${s.n}: about ${s.mins} min planned, ${R.P.mins} picked`); }));
  // page data: one row per week with the rule codes hit that week, and the 3 most-trained lifts week by week
  const wk = R.weeks.map(W => ({ yw: W.yw, b: W.block, bw: W.bw, dl: W.planDl, ses: W.days.length, ev: W.events, kcal: W.food && W.food.kcal, kg: W.bwKg, fat: W.fat, codes: Object.keys(F).filter(k => F[k].some(z => z.yw === W.yw)) }));
  const top = Object.entries(hist).sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([n, H]) => ({ n, pts: R.weeks.map(W => { const xs = W.days.flatMap(d => d.ex).filter(x => x.n === n && x.got && x.got.length); const x = xs[xs.length - 1]; return x ? [W.yw, x.did, x.got[0][0], x.e] : null; }).filter(Boolean) }));
  const lifts = Object.entries(hist).map(([n, H]) => ({ n, first: H[0].e, last: H[H.length - 1].e, L0: H[0].did, L1: H[H.length - 1].did, ses: H.length })).sort((a, b) => b.ses - a.ses).slice(0, 4);
  out.push({ n: R.n, who: R.who, weeks: R.weeks.length, blocks: R.blocks.map(b => b.len), trained: R.weeks.filter(w => w.trained).length, secs: R.secs, lifts, F, wk, top, P: { age: R.P.age, gender: R.P.gender, goals: R.P.goals, styles: R.P.styles, exp: R.P.exp, days: R.P.wd.length, mins: R.P.mins, habit: R.P.habit || "honest", kit: R.P.kit || "full", w: R.P.w }, plans: R.blocks.map(b => ({ no: b.no, yw: b.yw, len: b.len, sets: b.plan.weeks.map(w => w.sets), ses: b.plan.ses.map(s => ({ n: s.n, mins: s.mins, ex: s.ex.map(x => x[0] + " " + x[1] + "x" + x[2]) })), warn: b.plan.warn })), food0: R.setup.food, type: R.weeks.filter(W => W.trainText).map(W => ({ yw: W.yw, t: W.trainText.slice(0, 400) })) });
}
fs.writeFileSync(dir + "/judge.json", JSON.stringify(out, null, 1));
const tot = {}; out.forEach(o => Object.entries(o.F).forEach(([k, v]) => { tot[k] = tot[k] || { n: 0, who: new Set() }; tot[k].n += v.length; tot[k].who.add(o.n); }));
console.log(out.length + " lifters");
for (const k of Object.keys(RULES)) if (tot[k]) console.log(`${k} ${String(tot[k].n).padStart(5)} hits, ${String(tot[k].who.size).padStart(2)} lifters | ${RULES[k][0]} [${RULES[k][1]}]`);
if (process.argv[2]) for (const o of out) for (const [k, v] of Object.entries(o.F)) if (new RegExp(process.argv[2]).test(k)) v.slice(0, +process.argv[3] || 2).forEach(z => console.log(`  ${k} ${o.n} yw${z.yw}: ${z.msg.slice(0, 330)}`));
exports.RULES = RULES;
