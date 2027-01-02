/* One list of what a part can need (Kyle 24 Dec). A part that depends on a setting says so once, and hides everywhere by itself:
     <section class="card" data-needs="body">      several needs: data-needs="body adult"      not: data-needs="!wearable"
     one check-in box: data-needs="box:P"
   The part goes before the screen shows it. The heading right before it goes too when nothing follows it, and so does a card with
   nothing else in it. A card with an id, or with one in its body, stays: app code
   may look for it. Before a <section>, a <details> or a new card the heading stays: put the tag on their shared parent. Pages draw again when they open: a setting
   changed with no new draw leaves the page on screen as it was.
   Code that measures or moves parts right after it draws them calls hideOff(root) first (app.js).
   Text in a sentence, a sum or a picture cannot carry a tag: it asks can("body").
   A new setting needs a line in tools/test/settings-map.js; tools/test/cases/settings-list.js fails without it.
   It loads before app.js, which hands over its checks. */
function gatesOf(A) {
const NEEDS = {
  wearable: () => A.hasWearable(),
  body: () => !A.calmMode(),        // weight, calories, measuring and photos (Hide weight and calories; also the default under 18)
  adult: () => !A.u18(),
  cardio: () => A.hasCardioPlan(),
  meet: () => A.hasMeet(),
  injury: () => A.hasInjury(),
  gym: () => A.gyms().length > 0,
  coach: () => !!A.settings.coach
};
const can = q => String(q).trim().split(/\s+/).every(n => { const no = n[0] === "!", k = no ? n.slice(1) : n;
  try { return (k.startsWith("box:") ? !A.hiddenF(k.slice(4)) : !!NEEDS[k]()) !== no; } catch (e) { console.error("need " + n, e); return false; } });   // a need that is not in the list hides its part
const sweep = (() => {
  const HEAD = "h1,h2,h3,h4,summary", MEDIA = "img,svg,canvas,video,input,button,select,textarea,a,progress,meter,iframe,[role=img],[id]", STOP = "#view,#top,body,dialog,[role=dialog],[id]";
  const empty = e => ![...e.childNodes].some(n => n.nodeType === 3 ? n.data.trim() : n.nodeType === 1 && !n.matches(HEAD) && (n.matches(MEDIA) || !empty(n)));
  const drop = e => { const up = e.parentElement, h = e.previousElementSibling, nx = e.nextElementSibling; let t = e.nextSibling; while (t && t.nodeType !== 1 && !(t.nodeType === 3 && t.data.trim())) t = t.nextSibling; e.remove();
    if (h && h.matches("h2,h3,h4") && (!t || t === nx && nx.matches("h2,h3,h4") && nx.tagName <= h.tagName)) h.remove();
    if (up && !up.matches(STOP) && empty(up)) drop(up); };
  return root => { const l = [...root.querySelectorAll("[data-needs]")]; if (root.matches && root.matches("[data-needs]")) l.unshift(root);
    for (const e of l) if (e.isConnected && !can(e.dataset.needs)) drop(e); };
})();
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) sweep(n); }).observe(document.documentElement, { childList: true, subtree: true });
return { can, sweep };
}
window.GN_GATES = gatesOf;   // a start file like comp.js, not a lazy one: no version line. settings-list.js runs each need

/* The coach's exercise order rule sits here, in a start file, because app.js is at its size limit.
   Exercise order (Kyle, 27 and 31 Dec). A lift is weaker after other hard sets for the same muscle. LOSS = 1% of strength for each hard set.
   No study states a number for each set. This is the middle of 11 studies, 1.1% (48 comparisons, half of the studies between 0.6 and 2.6%), worked out
   from the reps of set 1 with Epley's formula and rounded down: with 3 min rest it was 0.8%. Simao 2005 (PMID 15705026), 2007 (17313265), 2012 (22742079),
   Monteiro 2005, Senna 2009 (24149526), 2019 (30988856), Miranda 2009 (jssm.org 8:388), Silva 2013 (22648138), Guedes 2013, Vilaca-Alves 2014 (25414749), da Silva 2015.
   A set where the muscle only helps counts as half, as in growth research (PMID 41343037). TOP = 6 sets: no study had many more before a lift.
   Another muscle takes nothing off: tested against real sets, a part for general tiredness made the targets worse.
   aheadN = hard sets done before it that day, for its most used muscle: by the "Done at" stamps, and for a lift not started yet the sets logged
   so far. Planned sets do not count: a target for sets that were then left out was too low, and the next one started from it. A set with no reps in reserve logged counts as the plan says. null = not known. */
const LOSS = 0.01, TOP = 0.06;
function orderOf(app) {
  const A = { hardLocal: app.loggedSets, rirT: () => 0, metRir: (y, z, q) => q, cLoad: app.sLoad, strictOf: () => "std", assistK: () => null, lbRow: y => y, e1Min: () => 1, snapFrom: v => v, stepFor: () => 0, ...app };   // an older app.js with this file: its own names are missing
  const hard = y => A.hardLocal({ ...y, s: y.s.map(z => z.reps !== "" && z.rir === "" ? { ...z, rir: String(A.rirT(y.rir)) } : z) });
  let front = null, lighter = false, off = false, from = null;   // the lift that is read as if it came first (late); lighter: no 2 reps under the range at the old load; off: the answer without the order; from: the only sessions that it reads
  const shares = (x, y) => { const a = A.libCred(x.plain) || [], b = A.libCred(y.plain) || []; return a.some((c, m) => c * (b[m] || 0) >= 0.5); };
  function aheadN(x) {
    if (x === front) return 0;
    const cx = A.libCred(x.plain) || [], t = A.loggedSets(x) ? A.atMs(x) : 0; if (!cx.some(c => c >= 1) || t == null) return null;
    const rs = A.dayRows(x.week, x.day), sum = cx.map(() => 0);
    for (const y of rs) {
      if (y === x || y.plain === x.plain || y.lpd === "skip") continue;
      const cy = A.libCred(y.plain) || [], on = cx.map((c, m) => c * (cy[m] || 0)); if (!on.some(c => c >= 0.5)) continue;
      const d = A.loggedSets(y), u = A.atMs(y); let n = 0;
      // a stamp is the start of a lift, in whole minutes: the same minute says nothing, and in a superset only the sets that fit in the time between count (1 in 90 s)
      if (t) { if (d && (u == null || u === t)) return null; if (d && u < t && t - u < 432e5) n = Math.min(hard(y), Math.ceil((t - u) / 9e4)); }
      else if (d) n = hard(y);
      on.forEach((c, m) => { if (c >= 0.5) sum[m] += c * n; });
    }
    return Math.max(...sum);
  }
  // one answer per past session in one task, as gapMemo in app.js: a card asks several times. Today's lift is never kept
  let memo = null; const then = y => { if (!memo) { memo = new Map(); queueMicrotask(() => { memo = null; }); } if (!memo.has(y)) memo.set(y, aheadN(y)); return memo.get(y); };
  const flagged = y => /\bP\d/.test(y.flag) || A.techOf(y.flag).length > 0, away = y => A.illSess(y) || A.gapOf(y) || y.s.some(z => z.reps !== "" && +z.reps === 0), odd = y => flagged(y) || away(y);
  // today's place, null = the order does not count: Hold progress repeats last time, and after pain or bad form last time the coach matches that session, both as before
  const today = x => { if (off || A.holdOn()) return null; const ss = A.sessionsOf(x); return [ss[0], ss.find(y => !A.isDlRow(y))].some(p => p && flagged(p)) ? null : aheadN(x); };
  const set = (y, k) => { const z = y.s[k]; return z && !z.v && z.rir !== "" && +z.rir < 4 && A.repsOf(z) > 0 ? { w: A.sLoad(y, z), r: A.repsOf(z) + A.rirOf(z, 0) } : null; };
  const first = y => { const z = y.s[0]; return z && !z.v && A.repsOf(z) > 0 ? { w: A.sLoad(y, z), r: A.repsOf(z) + A.metRir(y, z, A.rirOf(z, A.rirT(y.rir))) } : null; };
  /* placer(x)(y) = the past session y as it would be in the place that the lift x has today, so the coach judges a session by its place. A place that is
     not known changes nothing. Whole reps (_r), as in a real log. A later set gets less back, as in drop. z.reps never goes down: a load that went up then did not fail.
     Push takes 1 rep in reserve less, which is 2.6% of strength. Where the plan has none left to take, a later place takes 2.5 points less off, never under 0.
     So Careful, Standard and Push stay 2 to 3% apart, and the difference never counts twice. */
  function placer(x) {
    const n = today(x), less = A.strictOf() === "push" && A.rirT(x.rir) === A.rirT(x.rirBase) ? 0.025 : 0, loss = m => Math.min(TOP, LOSS * m);
    const P = y => { const m = n == null || y === x ? null : then(y); if (m == null) return y;
      let f = (1 - loss(n)) / (1 - loss(m)); if (f < 1) f = Math.min(1, f + less); if (flagged(y)) f = Math.min(1, f); if (f === 1) return y;   // pain or bad form that day: never more than then
      return { ...y, s: y.s.map((z, k) => { const g = f > 1 ? 1 + (f - 1) * (1 - k / 4) : f, r = +z.reps, q = A.rirOf(z, A.rirT(y.rir)), _r = Math.max(Math.min(r, A.e1Min()), Math.round((30 + r + q) * g - 30 - q)); return r > 0 ? { ...z, reps: String(Math.max(r, _r)), _r } : z; }) }; };
    return Object.assign(P, { n, less, loss: y => loss(n == null ? 0 : (y === x ? n : then(y)) || 0) });
  }
  /* After pain or bad form the place alone never brings that load back: only reps do. Gives the lightest such load of this block, until a session without them reaches it. Pain 1 or 2 changes nothing (Rulebook D12). */
  const hurt = y => /\bP([3-9]|10)\b/.test(y.flag) || A.techOf(y.flag).length > 0;
  function soreOf(x, ew) {
    let sore = Infinity, good = -Infinity, clean = good;
    for (const y of A.sessionsOf(x).map(A.lbRow)) {
      const bad = hurt(y), done = y.s.filter(z => A.repsOf(z) > 0 || bad && z.reps !== ""), own = done.filter(z => !z.v), top = Math.max(...(own.length || !bad ? own : done).map(z => A.cLoad(y, z)).filter(w => w != null).map(ew));
      if (!bad) good = Math.max(good, top); else if (top > good && top < sore) { sore = top; clean = good; }
    }
    return { sore, clean };   // clean: the most done without pain or bad form since then
  }
  /* The most work that normal progress may ask while a load is sore: that load (Rulebook D12: keep, lower or swap, never more), until a session there without pain or bad form. 79 kg done and steps of 2.5 kg never land on 80 kg: one step is always possible. */
  const soreTop = (x, ew, st) => { const { sore, clean } = soreOf(x, ew); return Math.max(clean + st, sore) + 1e-6; };
  // the answer without the place, and the one from each session before the last, back to the pain or bad form (12 at most, as in again), with nothing older: the heaviest load that the reps of one of them give
  function earned(x, get, ew) {
    const late = x._late, ss = A.sessionsOf(x), ok = ss.slice(0, ss.findIndex(hurt)).filter(y => !A.isDlRow(y)).slice(0, 12); let own, best; off = true;
    try { for (const y of ok) { from = own ? ok.slice(ok.indexOf(y)) : null; const co = get(); own = own || co; if (!best || ew(co.load) > ew(best.load)) best = { load: co.load, y }; } } finally { off = false; from = null; x._late = late; }
    return own && { own, ...best };
  }
  /* Kyle, 31 Dec: a lower target is for that place only. Whole reps and load steps round it down, so a lifter who meets each target would go down a step each round. So today asks no less than the best session
     in the same or a later place, with the same rep range, when another place, rep range or reserve came after it and no session after it was worse: 2.5 reps, place taken into account (light
     dumbbells: one load step lighter in a later place, with the top reps of the range, is not worse when the old load gave too few reps there), or in the same or an earlier place any set 1 below it. A day with more reps in reserve (effort cap) also rounds the target down: there set 1 is worse only when 1 rep or more is lost. The same reps with 1 or more fewer in reserve are a loss; when the place changed, fewer than the plan itself took off. */
  function again(x, P, ew, sore) {
    const newer = [], rg = y => A.range(y.reps).join(), work = v => v.e * (30 + v.r + v.rir); let best = null;
    for (const y of A.sessionsOf(x).filter(y => !A.isDlRow(y)).slice(0, 12)) {
      const f = first(y), n = then(y); if (!(f?.r > 0) || n == null || away(y)) break;
      const r = A.repsOf(y.s[0]), q = { y, n, w: f.w, e: ew(f.w), r, rir: f.r - r, rg: rg(y), step: A.stepFor(x, f.w), t: A.rirT(y.rir), bad: flagged(y), top: !flagged(y) && r >= A.range(y.reps)[1] && f.r - r >= A.rirT(y.rir), low: 30 + A.range(y.reps)[0] + f.r - r, f: 1 - P.loss(y) };
      const moved = newer.some(v => v.n !== n), calm = ![q, ...newer].some(v => v.bad);   // after pain or bad form the load of before does not come back
      if (n >= P.n && q.rg === rg(x) && ew(A.sLoad(A.lbRow(y), A.lbRow(y).s[0])) < sore && (moved || calm && newer.some(v => v.rg !== q.rg || v.rir !== q.rir)) && newer.every(v => v.e >= q.e && v.r >= r && (v.n !== n || v.rg !== q.rg || v.rir - q.rir > (moved ? v.t - q.t : 0) - 1) || (v.n <= n && v.rg === q.rg ? v.rir > q.rir && calm && v.e >= q.e - q.step && work(v) / v.f >= work(q) / q.f * (1 - 0.99 / (30 + f.r)) : work(v) / v.f >= work(q) / q.f * (1 - 2.5 / (30 + f.r)) || v.top && v.e >= q.e - q.step && work(q) * v.f / q.f < q.e * v.low)) && !(best && work(best) >= work(q))) best = q;
      newer.push(q);
    }
    return best;
  }
  // the answer in its place: at most 2 reps over the reps really done last time (Kyle, 25 Dec), and the reason with the place in it
  function place(x, co, get) {
    const past = co.none || co.start || A.isDlRow(x) ? null : x._late || A.sessionsOf(x).find(y => !A.isDlRow(y)), P = past && placer(x); if (!past || P.n == null) return co;
    const last = A.lbRow(past), was = P.loss(past), full = P.loss(x), all = full > was ? Math.max(was, full - P.less) : full, d = all - was, K = A.assistK(x), [lo, hi] = A.range(x.reps), s = last.s.filter(z => +z.reps > 0 && !z.v); if (!s.length) return co;
    const ew = w => K ? K - w : w + (co.body || 0), top = w => { const v = s.filter(z => A.sLoad(last, z) === w).map(z => +z.reps); return v.length ? Math.max(v[0], v.slice().sort((a, b) => a - b)[(v.length - 1) >> 1]) : 0; };
    const sore = soreOf(x, ew).sore - 1e-6 /* steps of 1.1 kg give 14.299999999999999 */, Lw = s.map(z => A.sLoad(last, z)).reduce((a, w) => ew(w) > ew(a) ? w : a), did = top(Lw), hit = did >= lo, kept = d === 0 && all > 0 && did < lo && did >= lo - under(x, past, lo), moved = kept || Math.abs(d) >= LOSS * 0.49; let { load, reps, why } = co;
    const e = (co.held || ew(load) >= sore) && earned(x, get, ew);
    if (e && ew(e.load) < ew(load)) {   // the heaviest load that the reps gave, or the load of last time. What the place gives back becomes reps
      const w = ew(Lw) < sore && ew(Lw) >= ew(e.load) ? Lw : e.load; reps = Math.min(Math.max(hi, e.own.reps), w === Lw ? Math.max(lo, did + 2) : Infinity, Math.floor((30 + reps + co.t) * ew(load) / ew(w) - 30 - co.t + 1e-9));
      why = w === Lw ? "Same load" : w === e.own.load ? e.own.why : `The reps of ${A.sessDate(e.y)} give this load`; load = w; co = { ...e.own, why }; }
    if (then(past) == null) return { ...co, load, reps };
    if ((d > 0 && hit || kept) && !lighter && ew(load) < ew(Lw) * 0.9) {   // the next lighter setting is far too light: the same load with the reps that setReps allows under the range
      const z = P(last).s.find(z => (z._r || kept && +z.reps > 0) && A.sLoad(last, z) === Lw), n = z ? Math.floor((z._r || +z.reps) + Math.min(0, A.metRir(past, z, A.rirOf(z, co.t)) - co.t)) : 0; if (n >= Math.max(A.e1Min(), lo > 5 ? Math.max(5, lo - 2) : lo - 1)) { load = Lw; reps = lo > 5 ? n : Math.max(lo, n); } }
    if (d < 0 && top(load)) reps = Math.min(reps, Math.max(lo, top(load) + 2)); else if (d < 0 && ew(load) > ew(Lw)) reps = Math.min(reps, Math.max(lo, Math.round((32 + did) * ew(Lw) / ew(load) - 30)));
    const w0 = load, low = Math.min(did, Math.max(A.e1Min(), lo > 5 ? Math.max(5, lo - 2) : lo));   // a hold (pain) keeps the load of last time: a lighter one when too few reps are left
    let raw = reps; for (let v; d > 0 && !K && reps < low && (v = A.snapFrom(load - A.stepFor(x, load), load, A.stepFor(x, load), x)) > 0 && v < load; load = v) { raw = (30 + raw + co.t) * ew(load) / ew(v) - 30 - co.t; reps = Math.min(Math.max(lo, low, ew(w0) > ew(Lw) ? did : 0), Math.round(raw)); }
    let same = null; const floor = again(x, P, ew, sore), least = floor && Math.floor(floor.r + Math.min(0, floor.rir - co.t));
    if (floor && least >= lo && ew(load) <= floor.e && ew(load) * (30 + reps + co.t) < floor.e * (30 + least + co.t)) { load = floor.w; reps = least; same = floor.y; }
    const out = { ...co, load, reps, same, lost: (30 + reps + co.t) * all / (1 - all) }; if (!moved || !why) return out;
    if (load < w0) why = why.replace(/^(Pain last time · )?hold/i, (_, p) => p ? p + "less load" : "Less load");
    if (d > 0) why = why.replace("same load and reps as", load === Lw ? "same load as" : "no more than");
    if (load === Lw) why = why.replace(/^(Hold · match last time|↑ \+\d+ reps?( · same load)?|↑ \+[\d.]+ \S+ \([\d.]+%\)( · you had more in the tank)?|↓ .* · last time was too (heavy|hard))/, "Same load"); else if (d > 0 && hit) why = why.replace(/ · last time was too (heavy|hard)/, "");
    const say = d > 0 || kept ? `other hard sets for this muscle come first: about ${Math.round(all * 100)}% less than when it is first` : x._late ? "" : "last time you did " + (P.n ? "more" : "other") + " sets for this muscle first";
    return { ...out, why: say ? why + " · " + say : why, order: { n: P.n, was, all, had: s.map(z => A.sLoad(last, z)) } };
  }
  /* A late lift is never harder than the same lift done first, on no set: the answer for the first place is worked out too. lost = the reps that really
     came off set 1, for the later sets (drop). Nothing came off: the first place's own answer and reason. The same place as last time keeps its answer. */
  function settle(x, get) {
    let co = place(x, get(), get); if (!(co.lost > 0) || !co.order) return co;
    const late = x._late; let one; front = x; try { one = place(x, get(), get); } finally { front = null; }
    const K = A.assistK(x), e = c => (K ? K - c.load : c.load + (c.body || 0)) * (30 + c.reps + c.t);
    const w = c => K ? -c.load : c.load;
    if (!one.none && w(one) < w(co)) { x._late = late; lighter = true; try { co = place(x, get(), get); } finally { lighter = false; } }   // a lighter load is due in the first place too
    const v = c => K ? K - c.load : c.load + (c.body || 0), [lo] = A.range(x.reps);
    if (co.order && !one.none && co.order.had.includes(one.load) && v(co) < v(one) * 0.9) {   // the next lighter setting is far too light. A load of last time stays when it stays in the first place and also without the order (or an earlier session asks for it, one.same): the reps of this place, at most 2 under the range
      const l = x._late; off = true; let raw; try { raw = get(); } finally { off = false; x._late = l; }
      if (one.same || raw.load === one.load) { const reps = Math.max(A.e1Min(), lo > 5 ? Math.max(5, lo - 2) : lo, Math.round((30 + one.reps + co.t) * (1 - co.order.all) - 30 - co.t));
        co = { ...co, load: one.load, reps, lost: (30 + reps + co.t) * co.order.all / (1 - co.order.all), why: co.why.replace(/^.*(?= · other hard sets)/, "Same load") }; } }
    if (co.order && !one.none && w(one) <= w(co) && e(one) <= e(co)) return { ...one, lost: 0, order: null, why: co.order.all >= co.order.was ? (one.why || "").replace(/ · last time you did (more|other) sets for this muscle first$/, "") : one.why };
    x._late = late; let reps = co.reps; if (!one.none) while (reps > 1 && e({ ...co, reps }) > e(one) + 1e-6) reps--;   // a heavier load for the first place: this one stays, with no more work than there
    return { ...co, reps, lost: one.load === co.load ? Math.max(0, Math.min(co.lost, one.reps - reps)) : co.lost };
  }
  /* Sessions that came after 2+ more of those sets than today's lift does are left out when they were weaker, at the same load, than the
     newest session that did not (21 days at most). Another load, pain, a form or range flag, 0 reps, or a session back
     after illness or a break, on either side: the normal rules decide, and so does Hold progress. x._late = the session the coach starts from when last time was left out. */
  function same(x, ss, c) {
    x._late = null; if (from) return ss.filter(y => !hurt(y) && from.some(v => v.week === y.week && v.day === y.day)); if (ss.length < 2 || A.holdOn()) return ss;
    const n = today(x), N = n == null ? [] : ss.map(then), late = ss.filter((_, k) => N[k] >= n + 2), ok = late.length && ss.find((_, k) => N[k] != null && N[k] < n + 2);
    if (!ok || odd(ok) || A.dnum(x) - A.dnum(ok) > 21) return ss;
    const o = c(ok), kept = ss.filter(y => { const l = late.includes(y) && !odd(y) && c(y); return !l || l.cap >= o.cap || l.Lw !== o.Lw; });
    if (odd(kept[0]) || c(kept[0]).cap < o.cap) return ss;
    if (kept[0] !== ss[0]) x._late = kept[0]; return kept;
  }
  function say(x, co) {   // the reason names the session that was used
    if (co.same) { co.why = `Hold · no less than on ${A.sessDate(co.same)}, no session after it was clearly worse`; return; }
    if (!x._late || !co.why) return;
    const d = A.sessDate(x._late), y = co.why.replace(/(?<!Pain )last time/, d); co.why = y + (y === co.why ? " · from " + d : "") + " · last time you did other sets for this muscle first";
  }
  /* Own targets for later sets (Kyle's card, 22 Dec: "Merge, start now", so it is not frozen per block: COACH_V stays 1).
     A lifter loses reps from set to set: 10, 8, 7 at one load is normal
     (Hypertrophy 6.2), and with enough rest a set loses 1 to 2 reps at the same reserve (Hypertrophy 1.8).
     How many reps this lift loses by set 2, 3 ...: reps + reserve against set 1 at the same load, mean of the last 3 sessions.
     The start value for every lifter, 1 rep a set, counts as 2 more sessions, so each lifter's own sets soon outweigh it.
     A late lift loses most on set 1 and nothing more by set 5 (PMID 30988856): sets of another place are changed to today's (lost = the reps off set 1). */
  function drops(x, lost = 0) {
    const P = placer(x), rg = String(A.range(x.reps)), ss = A.sessionsOf(x).filter(y => !A.isDlRow(y) && String(A.range(y.reps)) === rg).slice(0, 3), out = [0];   // a light day (12-15) says nothing about a heavy one (3-5)
    for (let k = 1; k < 5; k++) {
      let sum = 2 * k, n = 2;
      for (const y of ss) {
        const a = set(y, 0), b = set(y, k);
        if (!a || !b || a.w !== b.w) continue;
        const l = P.loss(y); sum += Math.max(0, Math.min(3 * k, a.r - b.r + (30 + a.r) * l / (1 - l) * k / 4 - lost * k / 4)); n++;
      }
      out.push(Math.max(out[k - 1], Math.round(sum / n)));
    }
    return out;
  }
  // the reps under the range that the place of the past session y explains, 2 at most: then its load did not fail. Only if set 1 was in the range at this load in a session before y: else the load was too heavy, as always
  const proved = (x, y) => { const ss = A.sessionsOf(x), z = y.s[0], w = z && A.sLoad(y, z); return ss.slice(ss.findIndex(o => o.week === y.week && o.day === y.day) + 1).some(o => A.sLoad(o, o.s[0]) === w && A.repsOf(o.s[0]) >= A.range(o.reps)[0]); };
  const under = (x, y, lo) => lo > 5 && !A.isDlRow(x) && proved(x, y) ? Math.min(2, lo - 5, Math.ceil((30 + lo) * placer(x).loss(y))) : 0;
  return { aheadN, under, shares, same, say, drops, placer, settle, soreTop };
}
window.GN_ORDER = orderOf;   // a start file, no version line

/* RW121 look B (Kyle 20 Dec 19:39): a removed exercise card sinks 8 px and dissolves from its edges inward, with a little soft
   dust at the edges only, in about half a second. Nothing flashes and nothing falls. The effect plays on a copy laid over the
   card (clipped to the part of it on screen), and the app removes the real card at once, so the next card fades in under the
   copy with no empty gap. GN_CRUMBLE(card) is called before the removal and returns the function that plays the effect
   after it; with reduce motion app.js does not call it and the card simply goes. */
window.GN_CRUMBLE = (c) => {
  const $ = id => document.getElementById(id); if (!c || !c.isConnected) return null;
  const r = c.getBoundingClientRect(), tr = $("tabs") ? $("tabs").getBoundingClientRect() : null;   // the tab bar is fixed, so offsetParent is always null; a hidden bar (PC) has no height
  const t = Math.max(0, r.top, $("top") ? $("top").getBoundingClientRect().bottom : 0), W = r.width, H = Math.min(r.bottom, tr && tr.height ? tr.top : innerHeight) - t;
  if (W < 8 || H < 8) return null;
  const s = document.createElement("div"), p = c.cloneNode(true), cs = getComputedStyle(c), bg = cs.backgroundColor, col = cs.color;
  s.className = "crmb"; s.setAttribute("aria-hidden", "true"); Object.assign(s.style, { left: r.left + "px", top: t + "px", width: W + "px", height: H + "px" });
  p.removeAttribute("data-i"); p.querySelectorAll("[id],[name]").forEach(e => { e.removeAttribute("id"); e.removeAttribute("name"); }); p.inert = true; p.classList.add("crmbp");
  Object.assign(p.style, { top: r.top - t + "px", width: W + "px", height: r.height + "px", background: /rgba\(0, 0, 0, 0\)|transparent/.test(bg) ? "var(--card)" : bg });
  const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.cssText = `position:absolute;inset:0;width:${W}px;height:${H}px`;
  s.append(p, cv); document.body.append(s); c.style.visibility = "hidden";
  return () => {
    // the card that now sits where the removed one was comes in as the copy is nearly gone
    document.querySelectorAll("#view .card[data-i]").forEach(n => { const q = n.getBoundingClientRect(); if (q.right > r.left && q.left < r.right && q.bottom > t && q.top < t + H) n.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: 560, easing: "ease-out" }); });
    const g = cv.getContext("2d"), P = [], ease = k => 1 - (1 - k) ** 2;
    g.scale(dpr, dpr); g.fillStyle = col;
    for (let i = 0; i < 120; i++) { const e = i % 4, u = Math.random(), v = Math.random() * 6;   // 30 specks along each edge, inside the outer 6 px
      P.push({ x: e === 1 ? W - v : e === 3 ? v : u * W, y: e === 0 ? v : e === 2 ? H - v : u * H, vx: e === 1 ? 1 : e === 3 ? -1 : 0, vy: e === 0 ? -1 : e === 2 ? 1 : 0, s: 1 + Math.random() * 1.2, o: Math.random() * .3 }); }
    const T = 540, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / T), e = ease(k), m = 6 + e * 46;
      p.style.transform = `translateY(${8 * e}px)`; p.style.opacity = 1 - e;
      p.style.webkitMaskImage = p.style.maskImage = `linear-gradient(90deg,transparent,#000 ${m}px,#000 calc(100% - ${m}px),transparent),linear-gradient(transparent,#000 ${m}px,#000 calc(100% - ${m}px),transparent)`;
      p.style.maskComposite = "intersect"; p.style.webkitMaskComposite = "source-in";
      g.clearRect(0, 0, W, H);
      for (const q of P) { const a = Math.max(0, Math.min(1, (k - q.o) / .3)) * (1 - k) * .3; if (a <= 0) continue; g.globalAlpha = a; g.fillRect(q.x + q.vx * 6 * e, q.y + q.vy * 6 * e + 8 * e, q.s, q.s); }
      if (k < 1) requestAnimationFrame(step); else s.remove(); };
    requestAnimationFrame(step);
  };
};

/* The sheet was read again and its Log rows changed places (sorted on a PC, a lift added above). A Train card on the page knows its lift by
   its place in the list, so a typed set went to the lift that now has that place. This gives each card its own lift again. A lift that is
   no longer in that session (deleted, or swapped on another device): its card goes, so the set never counts for another lift.
   -> true when something moved. Also: drafts of an older version, kept by row number, get the key of their lift. */
window.GN_FOLLOW = (old, rows, ls, key) => {
  const l = ls.get("gl.loaddraft", null), d = ls.get("gl.tdraft", null), num = m => Object.keys(m || {}).some(k => +k), byLift = m => Object.fromEntries(Object.entries(m).flatMap(([k, v]) => { const x = +k && rows.find(y => y.r === +k); return !+k ? [[k, v]] : x ? [[key(x), v]] : []; }));
  if (key && num(l)) ls.set("gl.loaddraft", byLift(l)); if (key && num(d?.r)) ls.set("gl.tdraft", { ...d, r: byLift(d.r) });
  const lift = x => [x.week, x.day, x.plain].join("|"), full = x => lift(x) + "|" + x.name, to = new Map();
  if (old.every((x, k) => rows[k]?.r === x.r && full(rows[k]) === full(x))) return false;
  const group = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }); return m; };
  for (const f of [lift, full]) { const a = group(old, f), b = group(rows, f);   // lift: only a badge changed. The same lift twice in a session: the first stays the first
    a.forEach((l, k) => { const n = b.get(k) || []; l.forEach((x, j) => { const y = l.length === n.length ? n[j] : n.find(z => z.r === x.r); if (y) to.set(x, y); }); }); }
  document.querySelectorAll("#view .card[data-i]").forEach(c => { const y = to.get(old[c.dataset.i]), i = rows.indexOf(y), b = c.querySelector("[id^=ld]"), t = c.querySelector("label[for^=ld]"); if (!y) return c.remove();
    c.dataset.r = y.r; for (const e of [c, ...c.querySelectorAll("[data-i]")]) e.dataset.i = i; if (b) b.id = "ld" + i; if (t) t.htmlFor = "ld" + i; });
  return r => { const x = old.find(y => y.r === r); return x && to.get(x); };   // old row number -> the lift now
};

/* Kyle 28 Dec: the tick of a saved set asks when another load was typed by hand. Before, the second tap removed the set and the load
   could not be corrected. false = nothing to ask. The answer goes back to the save handler in app.js as setEl._pick. */
window.GN_ASK = (msg, btns) => { const d = document.createElement("div"), o = document.createElement("div"), t = document.createElement("span"), at = Date.now(); d.className = "oddask"; d.setAttribute("role", "alert"); o.className = "oddb"; t.textContent = msg; d.append(t, o);
  btns.forEach(([l, f], i) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn sm" + (i ? " alt" : ""); b.textContent = l; b.onclick = () => { if (Date.now() - at < 450) return; d.remove(); f(); }; o.append(b); }); return d; };
// a draw replaces the card (the save of a set, a new read of the sheet): an open question moves to the new card. An answer takes d out of its card, so d has no parent then
window.GN_KEEP = (d, c, place) => new MutationObserver((_, m) => { if (d.isConnected) return; const card = d.parentNode && document.querySelector(`#view .card[data-r="${c.dataset.r}"]`); if (!card || !place(card, +c.dataset.r)) return m.disconnect(); c = card; }).observe(document.getElementById("view"), { childList: true, subtree: true });
// a question on a set: it stays while the card shows what was asked about (its buttons read the boxes again)
window.GN_KEEPSET = (d, setEl, k, still, moved) => { const card = setEl.closest(".card"), open = setEl.classList.contains("sopen"), shown = c => [...c.querySelectorAll(`[data-a=load], [data-a=horn], .set[data-k="${k}"] input, .set[data-k="${k}"] .rir .on`)].map(e => e.value || e.dataset.v).join(), was = shown(card);
  window.GN_KEEP(d, card, (c, r) => { const s = c.querySelector(`.set[data-k="${k}"]`); if (!s || !still(r) || shown(c) !== was) return false; if (open) s.classList.add("sopen"); s.append(d); moved?.(s, c); return true; }); };
// the pain and fatigue boxes of a card: a box that is still open opens on the new card too, with the place and side that were picked
window.GN_KEEPBOX = (box, still) => { if (box._kept) return; box._kept = 1; window.GN_KEEP(box, box.closest(".card"), (c, r) => { const nb = c.querySelector(box.classList.contains("fatbox") ? ".fatbox" : ".painbox:not(.fatbox)"); if (box.hidden || !nb || !still(r)) return false;
  box.querySelectorAll("[data-grp^=p] button").forEach(o => nb.querySelector(`[data-a=${o.dataset.a}][data-v="${o.dataset.v}"]`)?.classList.toggle("on", o.classList.contains("on")));
  nb.style.animation = "none"; nb.hidden = false; window.GN_KEEPBOX(nb, still); return false; }); };
window.GN_LOADASK = ({ setEl, k, cur, tv, hs, same, num, f, p, haptic, still }) => {
  const eq = num(tv) === num(cur.load), sp = hs && cur.split ? String(cur.split).split("/").map(num) : null, pl = v => v.map(p).join(" / "); if (eq && !(sp && sp.join() !== hs.join())) return false;
  const was = eq ? pl(sp) : +cur.load ? f(cur.load) : "", now = eq ? pl(hs) : f(tv), n = k + 1, open = setEl.classList.contains("sopen"), go = v => { setEl._pick = v; setEl.querySelector("[data-a=save]").click(); };
  setEl.querySelector(".oddask")?.remove(); setEl.classList.add("sopen");
  const d = window.GN_ASK(was ? `Set ${n} is saved with ${was}. Change it to ${now}?` : `Set ${n} is saved without a load. Add ${now}?`, [[(was ? "Change to " : "Add ") + now, () => go("new")],
    [was ? "Keep " + was : "Leave it", () => same ? open || setEl.classList.remove("sopen") : go("own")], ...(same ? [["Remove set " + n, () => go("clr")]] : [])]);
  const card = setEl.closest(".card"), watch = c => ["input", "click"].forEach(t => c.addEventListener(t, e => d.contains(e.target) || d.remove(), true));
  watch(card); setEl.append(d); haptic("warn"); d.scrollIntoView({ block: "center" });
  window.GN_KEEPSET(d, setEl, k, still, (s, c) => { setEl = s; watch(c); }); return true; };
window.GN_SWAPASK = ({ open, i, n, left, a, b, was, haptic, go, still }) => {
  const f = () => document.querySelector(`#view .card[data-i="${i}"]`), one = n === 1; let c = f(); if (!c?.offsetParent) { open(); c = f(); } if (!c) return true;
  c.querySelector(".swapask")?.remove();
  const d = window.GN_ASK(`You saved ${one ? "1 set" : n + " sets"} of ${a}. What do you want to do?${was && ` On ${b}, the saved load counts as ${was}. If that is wrong, correct it on the set after the swap.`}`, [...(left ? [[`Keep ${one ? "it" : "them"}, do the rest as ${b}`, () => { const w = window.GN_ASK(`Adding ${b}…`, []); w.classList.add("swapask"); c.querySelector(".ch").after(w); go(+c.dataset.i, "rest").finally(() => w.remove()); }]] : []), [`${one ? "It was" : "They were"} ${b} already${was && ", with " + was}`, () => go(+c.dataset.i, "all")], ["Cancel", () => {}]]);
  d.classList.add("swapask"); c.querySelector(".ch").after(d); haptic("warn"); d.scrollIntoView({ block: "center" });
  window.GN_KEEP(d, c, (card, r) => { if (!still(r)) return false; c = card; c.querySelector(".ch").after(d); return true; }); return true; };
// B4: a status text flips in letter by letter, like a station board, and each letter takes the colour as it lands.
window.GN_FLAP = (el, txt, reduceMotion) => {
  if (reduceMotion || !el.animate) { el.textContent = txt; return; }
  el.textContent = ""; const G = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  [...txt].forEach((ch, i) => { const s = document.createElement("span"); s.className = "flap"; s.textContent = ch === " " ? " " : G[(i * 7) % 26]; el.appendChild(s);
    if (ch === " ") return; let n = 0; const t = setInterval(() => { if (!s.isConnected) return clearInterval(t); if (++n >= 3 + i % 3) { clearInterval(t); s.textContent = ch; s.classList.add("in"); s.animate([{ transform: "rotateX(90deg)" }, { transform: "none" }], { duration: 120 }); } else s.textContent = G[(i * 7 + n * 5) % 26]; }, 45 + i * 6); });
  setTimeout(() => { if (el.isConnected && el.querySelector(".flap")) el.textContent = txt; }, 1400);
};
// I1: on a screen that is empty because the account is new, big letters drop in and bounce. Each word plays twice in an account's life at most.
window.GN_DROP = (root, ls) => {
  root.querySelectorAll(".empty[data-drop]").forEach(e => {
    const w = e.dataset.drop, seen = ls.get("gl.dropSeen", {}) || {}; if ((seen[w] || 0) >= 2 || e.querySelector(".dropL")) return;
    seen[w] = (seen[w] || 0) + 1; ls.set("gl.dropSeen", seen);
    const row = document.createElement("div"); row.className = "droprow"; row.setAttribute("aria-hidden", "true"); e.prepend(row);
    [...w].forEach((ch, i) => { const L = document.createElement("span"); L.className = "dropL"; L.textContent = ch; row.appendChild(L); const r = [-9, 7, -5, 10, -6][i % 5], y = i % 2 ? 3 : -2;
      L.animate([{ transform: `translateY(-260px) rotate(${r - 80}deg)`, easing: "cubic-bezier(.5,0,1,.6)" }, { transform: `translateY(${y}px) rotate(${r + 6}deg)`, offset: .52, easing: "ease-out" }, { transform: `translateY(${y - 16}px) rotate(${r - 3}deg)`, offset: .7, easing: "cubic-bezier(.5,0,1,.6)" }, { transform: `translateY(${y}px) rotate(${r}deg)`, offset: .86 }, { transform: `translateY(${y}px) rotate(${r}deg)` }], { duration: 900, delay: 120 + i * 90, fill: "both" }); });
  });
};
