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
   so far plus the planned ones above it. A set with no reps in reserve logged counts as the plan says. null = not known. */
const LOSS = 0.01, TOP = 0.06;
function orderOf(app) {
  const A = { hardLocal: app.loggedSets, rirT: () => 0, strictOf: () => "std", assistK: () => null, lbRow: y => y, e1Min: () => 1, snapFrom: v => v, stepFor: () => 0, ...app };   // an older app.js with this file: its own names are missing
  // a planned lift above x that was above it last time too, but was left out or done after it: this lifter does x first, so it does not count before it is done
  const passed = (x, y) => { const p = A.sessionsOf(x)[0], rs = p ? A.dayRows(p.week, p.day) : [], i = rs.findIndex(v => v.plain === y.plain), v = rs[i];
    return !!v && i < rs.findIndex(q => q.plain === x.plain) && !(A.loggedSets(v) && !(A.atMs(v) > A.atMs(p))); };
  const hard = y => A.hardLocal({ ...y, s: y.s.map(z => z.reps !== "" && z.rir === "" ? { ...z, rir: String(A.rirT(y.rir)) } : z) });
  let front = null, lighter = false;   // the lift that is read as if it came first (late); lighter: no 2 reps under the range at the old load
  function aheadN(x, asked) {   // asked: with the planned sets, also of a lift above it that was left out or done after it, as the target of that day counted them
    if (x === front) return 0;
    const cx = A.libCred(x.plain) || [], t = A.loggedSets(x) ? A.atMs(x) : 0; if (!cx.some(c => c >= 1) || t == null) return null;
    const rs = A.dayRows(x.week, x.day), i = rs.indexOf(x), sum = cx.map(() => 0);
    for (const [k, y] of rs.entries()) {
      if (y === x || y.plain === x.plain || y.lpd === "skip") continue;
      const cy = A.libCred(y.plain) || [], on = cx.map((c, m) => c * (cy[m] || 0)); if (!on.some(c => c >= 0.5)) continue;
      const d = A.loggedSets(y), u = A.atMs(y); let n = 0;
      // a stamp is the start of a lift, in whole minutes: the same minute says nothing, and in a superset only the sets that fit in the time between count (1 in 90 s)
      if (t) { if (d && (u == null || u === t)) return null; if (d && u < t && t - u < 432e5) n = asked && A.rirT(y.rir) <= 3 ? Math.max(d, y.sets) : Math.min(hard(y), Math.ceil((t - u) / 9e4));
        else if (asked && k < i && A.rirT(y.rir) <= 3 && !passed(x, y)) n = y.sets; }
      else n = (d && hard(y)) + (k < i && A.rirT(y.rir) <= 3 && (d || !passed(x, y)) ? Math.max(0, y.sets - d) : 0);
      on.forEach((c, m) => { if (c >= 0.5) sum[m] += c * n; });
    }
    return Math.max(...sum);
  }
  // one answer per past session in one task, as gapMemo in app.js: a card asks several times. Today's lift is never kept
  let memo = null; const then = y => { if (!memo) { memo = new Map(); queueMicrotask(() => { memo = null; }); } if (!memo.has(y)) memo.set(y, aheadN(y)); return memo.get(y); };
  const odd = y => /\bP\d/.test(y.flag) || A.techOf(y.flag).length || A.illSess(y) || A.gapOf(y) || y.s.some(z => z.reps !== "" && +z.reps === 0);
  const set = (y, k) => { const z = y.s[k]; return z && !z.v && z.rir !== "" && +z.rir < 4 && A.repsOf(z) > 0 ? { w: A.sLoad(y, z), r: A.repsOf(z) + A.rirOf(z, 0) } : null; };
  const first = y => { const z = y.s[0]; return z && !z.v && A.repsOf(z) > 0 ? { w: A.sLoad(y, z), r: A.repsOf(z) + A.rirOf(z, A.rirT(y.rir)) } : null; };
  /* placer(x)(y) = the past session y as it would be in the place that the lift x has today, so the coach judges a session by its place. A place that is
     not known changes nothing. Whole reps (_r), as in a real log. A later set gets less back, as in drop. z.reps never goes down: a load that went up then did not fail.
     Push takes 1 rep in reserve less, which is 2.6% of strength. Where the plan has none left to take, a later place takes 2.5 points less off, never under 0.
     So Careful, Standard and Push stay 2 to 3% apart, and the difference never counts twice. */
  function placer(x) {
    const n = aheadN(x), less = A.strictOf() === "push" && A.rirT(x.rir) === A.rirT(x.rirBase) ? 0.025 : 0, loss = m => Math.min(TOP, LOSS * m);
    const max = y => A.holdOn() || /\bP\d/.test(y.flag) || A.techOf(y.flag).length > 0;
    // a session with fewer sets before it than its plan had: its target was for the plan, so for the same plan today it takes nothing more off
    const at = y => { const m = then(y); return m == null || m >= n ? m : Math.max(m, Math.min(n, aheadN(y, 1))); };
    const P = y => { const m = n == null || y === x ? null : at(y); if (m == null) return y;
      let f = (1 - loss(n)) / (1 - loss(m)); if (f < 1) f = Math.min(1, f + less); if (max(y)) f = Math.min(1, f); if (f === 1) return y;   // Hold progress, pain or bad form: never more than last time
      return { ...y, s: y.s.map((z, k) => { const g = f > 1 ? 1 + (f - 1) * (1 - k / 4) : f, r = +z.reps, q = A.rirOf(z, A.rirT(y.rir)), _r = Math.max(Math.min(r, A.e1Min()), Math.round((30 + r + q) * g - 30 - q)); return r > 0 ? { ...z, reps: String(Math.max(r, _r)), _r } : z; }) }; };
    return Object.assign(P, { n, at, max, less, loss: y => loss(n == null ? 0 : (y === x ? n : at(y)) || 0) });
  }
  // the answer in its place: at most 2 reps over the reps really done last time (Kyle, 25 Dec), and the reason with the place in it
  function place(x, co) {
    const past = co.none || co.start || A.isDlRow(x) ? null : x._late || A.sessionsOf(x).find(y => !A.isDlRow(y)), P = past && placer(x); if (!past || P.n == null || then(past) == null) return co;
    const last = A.lbRow(past), was = P.loss(past), full = P.loss(x), all = full > was ? Math.max(was, full - P.less) : full, d = all - was, K = A.assistK(x), [lo] = A.range(x.reps), s = last.s.filter(z => +z.reps > 0 && !z.v); if (!s.length) return co;
    const ew = w => K ? K - w : w + (co.body || 0), top = w => { const v = s.filter(z => A.sLoad(last, z) === w).map(z => +z.reps); return v.length ? Math.max(v[0], v.slice().sort((a, b) => a - b)[(v.length - 1) >> 1]) : 0; };
    const Lw = s.map(z => A.sLoad(last, z)).reduce((a, w) => ew(w) > ew(a) ? w : a), did = top(Lw), hit = did >= lo, moved = Math.abs(d) >= LOSS * 0.49 && !(d < 0 && P.max(past)); let { load, reps, why } = co;
    if (d > 0 && hit && !lighter && ew(load) < ew(Lw) * 0.9) {   // the next lighter setting is far too light: the same load with the reps that setReps allows under the range
      const z = P(last).s.find(z => z._r && A.sLoad(last, z) === Lw), n = z ? Math.floor(z._r + Math.min(0, A.rirOf(z, co.t) - co.t)) : 0; if (n >= Math.max(A.e1Min(), lo > 5 ? Math.max(5, lo - 2) : lo)) { load = Lw; reps = n; } }
    if (d < 0) {   // own = the reps of the last session in today's place at this load: he did them, so they are never too many
      const y = A.sessionsOf(x).find(v => !A.isDlRow(v) && !odd(v) && then(v) != null && then(v) <= P.n), z = y && first(y), own = z && z.w === load ? +y.s[0].reps : 0;
      if (top(load)) reps = Math.min(reps, Math.max(lo, top(load) + 2, own));
      else if (ew(load) > ew(Lw)) reps = Math.min(reps, Math.max(lo, Math.round((32 + did) * ew(Lw) / ew(load) - 30), own)); }
    // 2+ planned sets before it were not done last time, and the card, read again, then asked more on a later set: today asks no more than the best set really gave
    const work = z => ew(A.sLoad(last, z)) * (30 + +z.reps + A.rirOf(z, co.t)), b = d <= 0 && P.at(past) - then(past) >= 2 && s.slice(1).some(z => ew(A.sLoad(last, z)) > ew(A.sLoad(last, s[0])) || +z.reps > +s[0].reps) && s.reduce((a, z) => work(z) > work(a) ? z : a);
    if (b && +b.reps >= lo && ew(load) * (30 + reps + co.t) > work(b) + 1e-6) { load = A.sLoad(last, b); reps = Math.max(lo, +b.reps + A.rirOf(b, co.t) - co.t); why = why && why.replace(/^↑[^·]*(· (same load|you had more in the tank))?/, "Hold · match last time").replace(/time·/, "time ·"); }
    const w0 = load, low = Math.min(did, Math.max(A.e1Min(), lo > 5 ? Math.max(5, lo - 2) : lo));   // a hold (pain) keeps the load of last time: a lighter one when too few reps are left
    for (let v; d > 0 && !K && reps < low && (v = A.snapFrom(load - A.stepFor(x, load), load, A.stepFor(x, load), x)) > 0 && v < load; load = v) reps = Math.min(lo, Math.round((30 + reps + co.t) * ew(load) / ew(v) - 30 - co.t));
    const out = { ...co, load, reps, why, lost: (30 + reps + co.t) * all }; if (!moved || !why) return out;
    if (load < w0) why = why.replace(/^(Pain last time · )?hold/i, (_, p) => p ? p + "less load" : "Less load");
    if (d > 0) why = why.replace("same load and reps as", load === Lw ? "same load as" : "no more than");
    if (load === Lw) why = why.replace(/^(Hold · match last time|↑ \+\d+ reps?( · same load)?|↓ .* · last time was too (heavy|hard))/, "Same load"); else if (d > 0 && hit) why = why.replace(/ · last time was too (heavy|hard)/, "");
    const say = d > 0 ? `other hard sets for this muscle come first: about ${Math.round(all * 100)}% less than when it is first` : x._late ? "" : "last time you did " + (P.n ? "more" : "other") + " sets for this muscle first";
    return { ...out, why: say ? why + " · " + say : why, order: { n: P.n, was, all } };
  }
  /* A late lift is never harder than the same lift done first, on no set: the answer for the first place is worked out too. lost = the reps that really
     came off set 1, for the later sets (drop). Nothing came off: the first place's own answer and reason. The same place as last time keeps its answer. */
  function settle(x, get) {
    let co = place(x, get()); if (!(co.lost > 0)) return co;
    const late = x._late; let one; front = x; try { one = place(x, get()); } finally { front = null; }
    const K = A.assistK(x), e = c => (K ? K - c.load : c.load + (c.body || 0)) * (30 + c.reps + c.t);
    const w = c => K ? -c.load : c.load;
    if (co.order && !one.none && w(one) < w(co)) { x._late = late; lighter = true; try { co = place(x, get()); } finally { lighter = false; } }   // a lighter load is due in the first place too
    if (co.order && !one.none && w(one) <= w(co) && e(one) <= e(co)) return { ...one, lost: 0, order: null, why: co.order.all > co.order.was ? (one.why || "").replace(/ · last time you did (more|other) sets for this muscle first$/, "") : one.why };
    x._late = late; let reps = co.reps; if (co.order && !one.none) while (reps > 1 && e({ ...co, reps }) > e(one) + 1e-6) reps--;   // a heavier load for the first place: this one stays, with no more work than there
    return { ...co, reps, lost: one.load === co.load ? Math.max(0, one.reps - reps) : co.order ? co.lost : 0 };
  }
  /* Sessions that came after 2+ more of those sets than today's lift does are left out when they were weaker, at the same load, than the
     newest session that did not (21 days at most). Another load, pain, a form or range flag, 0 reps, or a session back
     after illness or a break, on either side: the normal rules decide, and so does Hold progress. x._late = the session the coach starts from when last time was left out. */
  function same(x, ss, c) {
    x._late = null; if (ss.length < 2 || A.holdOn()) return ss;
    const n = aheadN(x), N = n == null ? [] : ss.map(then), top = n == null ? 0 : met(x, ss, N, n, c); if (top) { x._late = ss[top]; return ss.slice(top); }
    const late = ss.filter((_, k) => N[k] >= n + 2), ok = late.length && ss.find((_, k) => N[k] != null && N[k] < n + 2);
    if (!ok || odd(ok) || A.dnum(x) - A.dnum(ok) > 21) return ss;
    const o = c(ok), kept = ss.filter(y => { const l = late.includes(y) && !odd(y) && c(y); return !l || l.cap >= o.cap || l.Lw !== o.Lw; });
    if (odd(kept[0]) || c(kept[0]).cap < o.cap) return ss;
    if (kept[0] !== ss[0]) x._late = kept[0]; return kept;
  }
  /* Kyle, 31 Dec: a lower target is for that place only. Load steps and whole reps round it down, so without this a lifter who only meets each target
     slides down when the lift changes place. The start is the strongest session (set 1, place taken into account) in today's place or an earlier one, if in each session after it the
     target was for a later place (planned sets count here, also skipped ones) and set 1 gave what that place asks: no more than 1 rep off, or the top of the range, at the same load or one that the place and
     one step explain. Fewer reps = a real loss, more = a real gain: then the newest session counts, as always. */
  function met(x, ss, N, n, c) {
    const P = placer(x), K = A.assistK(x), S = []; let best = 0;
    for (let k = 0; k < ss.length && k < 8 && N[k] != null && !odd(ss[k]); k++) {
      const y = ss[k], z = first(y), B = c(y).B || 0, m = aheadN(y, 1); if (!z) break;
      const e = K ? K - z.w : z.w + B, f = 1 - P.loss(y), [lo, hi] = A.range(y.reps); S.push({ e, f, w: e * (30 + z.r), a: 1 - Math.min(TOP, LOSS * m), m, lo: 30 + lo + z.r - y.s[0].reps, top: +y.s[0].reps >= hi, step: A.stepFor(x, z.w) });
      const o = S[k]; if (!k || N[k] > n + 1) continue;
      if (S.every((q, j) => j === k || q.m > N[k] && q.e <= o.e && q.e >= o.e * q.a / o.f - o.step && (q.w - o.w * q.a / o.f <= q.e || q.w <= o.w) && (q.w - o.w * q.a / o.f > -q.e || q.top && q.e < o.e && o.w * q.a / o.f <= o.e * q.lo)) && o.w / o.f > S[best].w / S[best].f) best = k;
    }
    return best;
  }
  function say(x, co) {   // the reason names the session that was used
    if (!x._late || !co.why) return;
    const d = A.sessDate(x._late), y = co.why.replace("last time", d); co.why = y + (y === co.why ? " · from " + d : "") + " · last time you did other sets for this muscle first";
  }
  /* Own targets for later sets (Kyle's card, 22 Dec: "Merge, start now", so it is not frozen per block: COACH_V stays 1).
     A lifter loses reps from set to set: 10, 8, 7 at one load is normal
     (Hypertrophy 6.2), and with enough rest a set loses 1 to 2 reps at the same reserve (Hypertrophy 1.8).
     How many reps this lift loses by set 2, 3 ...: reps + reserve against set 1 at the same load, mean of the last 3 sessions.
     The start value for every lifter, 1 rep a set, counts as 2 more sessions, so each lifter's own sets soon outweigh it. */
  function drops(x) {
    const P = placer(x), rg = String(A.range(x.reps)), ss = A.sessionsOf(x).filter(y => !A.isDlRow(y) && String(A.range(y.reps)) === rg).slice(0, 3), out = [0];   // a light day (12-15) says nothing about a heavy one (3-5)
    for (let k = 1; k < 5; k++) {
      let sum = 2 * k, n = 2;
      for (const y of ss) {
        const a = set(y, 0), b = set(y, k);
        if (!a || !b || a.w !== b.w) continue;
        const l = P.loss(y); sum += Math.max(0, Math.min(3 * k, a.r - b.r + (30 + a.r) * l / (1 - l) * k / 4)); n++;
      }
      out.push(Math.max(out[k - 1], Math.round(sum / n)));
    }
    return out;
  }
  /* A late lift loses most on set 1 and nothing more by set 5 (PMID 30988856), so its later sets fall less, but never ask for more than the set before. */
  const drop = (x, co) => { let m = 0; return drops(x).map((d, k) => m = Math.max(m, Math.round(d - (co.lost || 0) * k / 4))); };
  return { aheadN, same, say, drops, drop, placer, settle };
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
window.GN_SWAPASK = ({ open, i, n, left, a, b, haptic, go, still }) => {
  const f = () => document.querySelector(`#view .card[data-i="${i}"]`), one = n === 1; let c = f(); if (!c?.offsetParent) { open(); c = f(); } if (!c) return true;
  c.querySelector(".swapask")?.remove();
  const d = window.GN_ASK(`You saved ${one ? "1 set" : n + " sets"} of ${a}. What do you want to do?`, [...(left ? [[`Keep ${one ? "it" : "them"}, do the rest as ${b}`, () => { const w = window.GN_ASK(`Adding ${b}…`, []); w.classList.add("swapask"); c.querySelector(".ch").after(w); go(+c.dataset.i, "rest").finally(() => w.remove()); }]] : []), [`${one ? "It was" : "They were"} ${b} already`, () => go(+c.dataset.i, "all")], ["Cancel", () => {}]]);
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
