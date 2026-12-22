/* The made-up lifter. It holds a "true" strength per exercise that the app never sees, and answers each Train card the
   way that person would: it takes the coach's load (or finds its own on a first session), does the reps its strength
   allows, and reports reps in reserve with its own habit (honest, stops early, or always to failure).
   Strength follows published rates, not the app: a beginner gains fast and slows (Hypertrophy Encyclopedia 7.1),
   competing lifters gain about 0.15-0.25% a week (Periodisation Models, Latella), strength falls after 2+ weeks off and
   comes back fast (Recovery 22.6), fatigue builds with hard weeks and clears in a deload (Recovery 23.1). */
const rng = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const RATIO = n => { n = n.toLowerCase(); return /leg press|hack/.test(n) ? 1.5 : /deadlift|hip thrust|rack pull/.test(n) ? 1.0 : /rdl|romanian|good morning/.test(n) ? 0.75 : /squat/.test(n) ? 0.8 : /lunge|split|step/.test(n) ? 0.35
  : /bench|chest press|dip/.test(n) ? 0.6 : /shoulder press|overhead|ohp/.test(n) ? 0.38 : /row|pulldown|pull-down|pull down|pull-up|chin/.test(n) ? 0.55 : /leg curl|leg extension/.test(n) ? 0.4 : /calf/.test(n) ? 0.7
  : /curl|pushdown|extension|skull/.test(n) ? 0.2 : /raise|fly|flye|face pull|pullover|kickback|abduct|adduct/.test(n) ? 0.12 : /crunch|plank|leg raise|ab /.test(n) ? 0.25 : 0.3; };
const EXP = { start: [0.55, 0.016], lt1: [0.75, 0.009], "1to3": [1.0, 0.004], "3plus": [1.3, 0.0018] };   // [start strength factor, gain per week]
class Lifter {
  constructor(P) { this.P = P; this.rand = rng([...P.n].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)); this.e = {}; this.bw = P.w; this.weeks = 0; this.fat = 0; this.lastTrained = {}; this.off = 0; this.hurt = null;
    const [f, g] = EXP[P.exp]; this.f0 = f * (P.gender === "female" ? 0.68 : 1) * (P.age >= 70 ? 0.6 : P.age >= 60 ? 0.72 : P.age >= 50 ? 0.85 : P.age < 16 ? 0.7 : 1);
    this.g0 = g * (P.age >= 70 ? 0.6 : P.age >= 60 ? 0.75 : 1); }
  // strength of one exercise today, as an estimated 1-rep max in the load units of the card
  e1(name, bwLift) { if (this.e[name] == null) this.e[name] = this.P.w * RATIO(name) * this.f0 * (0.9 + 0.2 * this.rand()); return this.e[name] * (1 - this.fat) + (bwLift ? 0 : 0); }
  /* one training week is over: sets = hard sets per exercise this week, deload = the week was a real deload */
  endWeek(setsBy, o = {}) {
    const total = Object.values(setsBy).reduce((a, v) => a + v, 0);
    if (!total) { this.off++; if (this.off >= 2) for (const k in this.e) this.e[k] *= 0.985; this.fat = Math.max(0, this.fat - 0.03); return; }
    const back = this.off >= 2 ? 3 : 1; this.off = 0; this.weeks++;
    const slow = Math.exp(-this.weeks / (this.P.exp === "start" ? 30 : 60)), food = o.deficit ? 0.5 : 1;
    for (const k in this.e) { const n = setsBy[k] || 0; if (!n) { this.e[k] *= 0.997; continue; } this.e[k] *= 1 + this.g0 * slow * food * back * Math.min(1, n / 4) * (o.deload ? 0.3 : 1); }
    // fatigue: a hard week adds a little, more for people who train to failure; a deload week (fewer sets, further from failure) clears most of it
    const cap = { start: 45, lt1: 60, "1to3": 75, "3plus": 90 }[this.P.exp] * (this.P.age >= 60 ? 0.75 : 1);
    this.fat = o.deload ? this.fat * 0.25 : Math.min(0.12, Math.max(0, this.fat * 0.75 + 0.002 + 0.012 * Math.max(0, total / cap - 0.8) + (this.P.habit === "failure" ? 0.003 : 0) + (o.sleepShort ? 0.012 : 0)));   // settles at about 1% in a normal week, 4-6% when overreaching or sleeping badly
  }
  /* answer one card. c = { name, sets, lo, hi, rir (target), load (the load box, may be null), bwLift }. Returns { load, sets: [[reps, rir]], maxFirst } */
  lift(c, o = {}) {
    const day = (o.bad ? 0.93 : 1) * (0.985 + 0.03 * this.rand()), off = c.bwLift ? this.bw * 0.65 : 0, E = this.e1(c.name) * day + off, t = c.rir;
    let L = c.load;
    if (L == null || !(L >= 0) || (L === 0 && !c.bwLift)) { const mid = (c.lo + c.hi) / 2; L = Math.max(c.bwLift ? 0 : 2.5, Math.round((E / (1 + (mid + t + (this.P.exp === "start" ? 2 : 0)) / 30) - off) / 2.5) * 2.5); }   // a beginner starts lighter than they could
    const out = []; let maxFirst = null;
    for (let k = 0; k < c.sets; k++) {
      const max = Math.max(0, Math.floor(30 * (E * (1 - 0.03 * k) / (L + off) - 1)));
      if (k === 0) maxFirst = max;
      let reps, rir;
      if (this.P.habit === "failure") { reps = max; rir = 0; }
      else { const want = this.P.habit === "early" ? t + 2 : t; reps = Math.max(1, Math.min(c.hi + (this.P.habit === "early" ? 0 : 1), max - want)); if (max - want < c.lo) reps = Math.min(c.lo, max); reps = Math.max(reps, max > 0 ? 1 : 0); rir = max - reps; }
      const said = Math.max(0, Math.min(4, Math.round(rir + (this.P.rirBias || 0))));
      if (reps < 1) { out.push([0, 0]); break; }
      out.push([reps, this.P.habit === "failure" ? 0 : said]);
    }
    return { load: L, sets: out, maxFirst };
  }
}
exports.Lifter = Lifter; exports.rng = rng;
