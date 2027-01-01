/* Session pack (AF batch 2, Kyle's "yes" marks on the 200-features page, built 22 Dec): parts of the Train screen that
   load the first time Train opens (app.js: sessLoad), so the start files stay inside the speed budget. Train works without
   this file; each part shows once it has loaded.
   AF5  rest overtime: app.js tick() counts up past zero ("+0:42", class "over"); this file keeps the real rest per set on
        the phone (gl.rr). The Log tab has no rest column (SHEET.md), and a new column would change the sheet layout.
   AF9  hold timer for planks, hangs, carries and other holds: the same approach as the Calisthenics hold timer in tt.js
        (10 s to get ready, then the clock runs, Stop writes the seconds into the next empty set). The sheet's reps
        columns are numbers that formulas read, so the seconds go in as a plain number and the column says "Seconds".
   AF16 next-lift preview: in the rest after the last set of a lift, one line on the timer names the next lift and its
        first weight.
   AF24 back-off sets from today's top set (App Feature Evidence 2026, Part 5, rule 5.6): back-off load =
        e1RM of today's top set x %1RM at (back-off reps + RIR) on the app's own e1RM curve (setE1 / loadFor), rounded down
        to the plate step, kept between 75% and 97% of the top set. Readiness (5.6.3, Recovery 13.7): a top set 5% or more
        under the last sessions (21 days) means one back-off set fewer at RIR 2 or more. During back-offs (5.6.6): a set
        at RIR target + 2 or more adds 2.5% once; a set 2+ reps short, or RIR 0 against a target of 2+, takes 5% off and
        that set is the last one. Default on (5.1, 5.V) only for the Strength type at 1+ years of training on squat, bench
        and deadlift. In the app it is opt-in only: an "on by default" would be a coach change that needs a COACH_V bump
        (README, BS7), so the card offers "Turn on" after set 1 instead: on squat, bench and deadlift for the Strength type at
        1+ years, and on any other barbell-style lift once set 1 is logged as a strength set (STR). New lifters keep fixed
        loads (5.4, Recovery 13.2). Switch per lift: settings.boff[plain] = 1 or 0. */
"use strict";
window.GN_SESS_V = "1.401.14";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_SESS = A => {
  const { $, esc, num, ls } = A, S = () => A.settings;
  const mmss = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  const todayIso = () => A.isoDay(A.today0());
  const lift = x => A.nice(x.plain);

  // gl.rr0 = the rest running now {t0, p, k, plan, d}; gl.rr = {"date|lift": [[set, real s, plan s], ...]}, last 14 days.
  // The rest ends when the next set starts: Done on the timer, the load box or its − / + (set before the lift), the back-off
  // "Use" button or the hold timer. Reps and reps in reserve are typed after the set, so a rest that ends only at the next
  // save would count that set's work as rest (90 s rest + a 45 s set = "2:15"): it is dropped, not shown.
  function restEnd(ok) {
    const c = ls.get("gl.rr0", null); ls.del("gl.rr0"); if (!ok || !c || c.d !== todayIso()) return;
    const real = Math.round((Date.now() - c.t0) / 1000); if (real < 15 || real > c.plan + 900) return;   // under 15 s = sets typed in after the session; plan + 15 min = walked away
    const all = ls.get("gl.rr", {}), key = c.d + "|" + c.p, cut = A.isoDay(new Date(A.today0().getTime() - 14 * 864e5));
    for (const k of Object.keys(all)) if (k < cut) delete all[k];
    all[key] = [...(all[key] || []).filter(r => r[0] !== c.k), [c.k, real, c.plan]]; ls.set("gl.rr", all);
  }
  const restsOf = x => (ls.get("gl.rr", {})[todayIso() + "|" + x.plain] || []).sort((a, b) => a[0] - b[0]);
  function restLine(x) {
    const r = restsOf(x); if (!r.length || A.week == null) return "";
    return `<div class="wu srest"><b>Rest taken</b> ${r.map(v => `${mmss(v[1])} after set ${v[0] + 1}`).join(", ")}. Your plan says ${mmss(r[r.length - 1][2])}.</div>`;
  }
  $("tSkip").addEventListener("click", () => { restEnd(1); nxLine(""); });
  const START = "[data-a=load],[data-a='ld-'],[data-a='ld+'],[data-sess=bouse],[data-sess=hold]";
  for (const t of ["focusin", "input", "click"]) document.addEventListener(t, ev => { if (ev.isTrusted && ev.target.closest && ev.target.closest(START) && ls.get("gl.rr0", null)) restEnd(1); }, true);

  function nxLine(t) { let el = $("tNx"); if (!t) { el && el.remove(); return; }
    if (!el) { el = document.createElement("span"); el.id = "tNx"; el.className = "x snx"; $("tX").after(el); } el.textContent = t; }
  function nextOf(x) {
    const rs = A.dayRows(x.week, x.day), i = rs.indexOf(x);
    return [...rs.slice(i + 1), ...rs.slice(0, Math.max(0, i))].find(y => A.loggedSets(y) < y.sets);
  }
  function firstLoad(y) {
    let co = null; try { co = A.coach(y); } catch (e) { co = null; }
    // the card's own changes for today (app.js card()): a first set that came in low, or a muscle not trained for 14 days or more
    if (co && !co.none && co.load > 0 && !A.loggedSets(y) && (y.r3cut || (y.gap && !(co.back && !co.back.now)))) co = { ...co, load: y.r3cut ? A.r3Load(y, co.load) : A.gapLoad(y, co.load, y.gap) };
    const v = co && !co.none && co.load != null ? co.load : num(y.load) ?? A.capTop(y, num(String(A.lastOf(y) || "").split(" kg")[0]));
    return v != null && v > 0 ? A.fmtL(A.mk(y), v) : "";
  }
  function rest(x, k, sec) {
    restEnd(); if (sec > 0) ls.set("gl.rr0", { t0: Date.now(), p: x.plain, k, plan: sec, d: todayIso() });   // sec = the plan's rest; 0 = a superset walk, not a rest
    const y = A.loggedSets(x) >= x.sets && nextOf(x), w = y && firstLoad(y);
    nxLine(y ? `Next: ${A.shortName(y)}${w ? `, first set ${w}` : ""}.` : "");
  }

  // The hold timer runs on a 250 ms clock. Its box is built once and only the words change: a redraw
  // of the whole box between finger down and finger up removes the button and the press is lost.
  const put = (el, sel, v) => { const e = el.querySelector(sel); if (e.textContent !== v) e.textContent = v; };

  // holds by name; "plank shoulder tap", "side plank hip dip", "body saw", "hang clean" and similar are counted in reps
  const hold = x => /plank|\bhang\b(?!\s+(power|muscle|squat|clean|snatch|high|pull))|carry|\bhold\b|wall sit|l-sit|hollow/i.test(x.plain) && !/tap|dip|row|saw|jack|walk|up\b|reach|raise/i.test(x.plain);
  let H = null;
  function holdOpen(i) {
    A.audioInit(); const x = A.rows[i]; if (!x) return; const [lo] = A.range(x.reps);
    H = { i, x, goal: lo >= 10 ? lo : 0, t0: Date.now() + 10000, beeped: 0 };
    let el = $("shold"); if (!el) { el = document.createElement("div"); el.id = "shold"; el.className = "sfull"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Hold timer"); document.body.append(el);
      el.innerHTML = `<div class="sbox"><div class="slab"></div><div class="sbig num"></div><div class="ssub"></div>
      <div class="sbtns"><button type="button" class="btn alt" data-sess="hgo">Start now</button><button type="button" class="btn" data-sess="hstop"></button></div></div>`; }
    el.hidden = false; holdDraw(); H.iv = setInterval(holdDraw, 250); el.querySelector("[data-sess=hstop]").focus();
  }
  function holdDraw() {
    const el = $("shold"); if (!el || !H) return; const t = (Date.now() - H.t0) / 1000, ready = t < 0;
    if (!ready && !H.beeped) { H.beeped = 1; A.beep(); }
    if (H.goal && t >= H.goal && H.beeped === 1) { H.beeped = 2; A.beep(); A.haptic("ok"); }
    const big = ready ? mmss(Math.ceil(-t)) : H.goal && t < H.goal ? mmss(Math.ceil(H.goal - t)) : (H.goal ? "+" : "") + mmss(Math.floor(t - H.goal));
    el.dataset.k = ready ? "ready" : H.goal && t >= H.goal ? "over" : "work";
    put(el, ".slab", `${lift(H.x)} · ${ready ? "Get ready" : H.goal && t < H.goal ? `Hold: ${H.goal} s goal` : "Holding"}`);
    put(el, ".sbig", big); put(el, ".ssub", ready ? "The hold clock starts at zero." : `${Math.floor(t)} s held so far.`);
    const go = el.querySelector("[data-sess=hgo]"), stop = el.querySelector("[data-sess=hstop]");
    if (!ready && document.activeElement === go) stop.focus();
    go.hidden = !ready; put(el, "[data-sess=hstop]", ready ? "Cancel" : "Stop and log");
  }
  function holdStop() {
    if (!H) return; clearInterval(H.iv); const v = Math.floor((Date.now() - H.t0) / 1000), i = H.i; H = null; $("shold").hidden = true;
    const card = document.querySelector(`.card[data-i="${i}"]`), inp = card && [...card.querySelectorAll("[data-a=reps],[data-a=repsL],[data-a=repsR]")].find(r => r.value === "");
    if (v > 0 && inp) { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.focus(); A.quickMsg(`Held ${v} s. Pick reps in reserve, then save the set.`, true); }
    else if (v > 0) A.quickMsg(`Held ${v} s.`, true);
  }
  const holdLine = x => hold(x) ? `<div class="wu shl"><b>Hold</b> Log the seconds you held in each set. <button type="button" class="linkbtn" data-sess="hold" data-i="${A.rows.indexOf(x)}">Hold timer</button></div>` : "";

  // the weight in the box of this lift's card, in kg: null = empty, undefined = the card is not on the screen
  const boxLoad = x => { const card = document.querySelector(`.card[data-i="${A.rows.indexOf(x)}"]`), b = card && card.querySelector("[data-a=load]"); return card ? b ? num(A.boxKg(A.mk(x), b)) : null : undefined; };
  /* The rest alert (AF6, extras.js): the next set after row r, weight first. An iPhone cuts a title after about 34 characters,
     so the words that explain the number are in the body. It reads the card on the screen. No card, another lift on the row (the
     sheet was sorted), or rows read again and not drawn yet (no setsBase: today's changes are not on them): null. */
  function restAlert({ r, k }) {
    const x = A.rows.find(y => y.r === r); if (!x || A.restKey(x) !== k || x.setsBase == null) return null;
    const nx = A.ssNext(x), y = nx ? nx.y : A.loggedSets(x) < x.sets ? x : nextOf(x);
    if (!y) return { title: "Rest over", body: "Every set of this session is logged." };
    const to = t => t.replace(/\s*[-–]\s*/, " to "), n = A.loggedSets(y), u = A.mk(y), box = boxLoad(y); if (box === undefined) return null;
    const co = A.coach(y), was = num(([...y.s].reverse().find(z => z.reps !== "" && z.load) || {}).load);
    let w = box;
    const [lo, hi] = A.range(y.reps), aim = co.none ? null : A.setReps(y, co)[n]; let reps = to(String(y.reps).replace(/\s*(s|sec|secs|seconds)$/i, "")), rir = co.none ? A.rirT(y.rir) : co.t;
    if (/\d/.test(reps) && aim > 0 && (A.isDlRow(y) || aim < lo || aim > hi)) reps = String(aim);
    const b = n && boOk(y) && boOn(y) ? backoff(y) : null;
    if (b && !b.bad && !(b.stop && n > b.stop + 1)) { if (w === was) w = b.W; reps = String(b.bR); rir = b.bQ; }
    const bw = A.bwLift(y), unit = hold(y) || /\ds$|\d\s*sec/i.test(String(y.reps).replace(/\s+s$/i, "s")) ? " s" : "", load = w > 0 ? (bw ? "+" : A.unitOf(u) === "num" ? "number " : "") + A.fmtL(u, w) : bw && w === 0 ? "bodyweight" : "";
    const name = lift(y).replace(/\s*\(.*?\)/g, ""), short = name.length > 40 ? name.slice(0, 41).replace(/\s+\S*$/, "") : name;
    const fail = n === y.sets - 1 && !(b && !b.bad) && (/set F$/.test(y.rir) || A.failDue(y));
    return { title: `Rest over: ${load ? `${load} × ${reps}${unit}` : reps + (unit || " reps")}`,
      body: `${y === x ? "" : "Next: "}${short}, set ${n + 1} of ${y.sets}${bw && w > 0 ? ", added weight" : A.isAssist(u) && w > 0 ? ", assisted" : ""}${A.isUni(y) ? ", each side" : ""}${y === x ? `. ${fail ? "To failure" : "RIR " + (rir === A.rirT(y.rir) && /\d/.test(y.rir) ? to(String(y.rir).match(/\d+(\s*[-–]\s*\d+)?/)[0]) : A.fmtRir(rir))}` : ""}` };
  }
  const boOk = x => !S().hold && x.sets >= 2 && A.strOK(x) && !A.isTA(x) && !A.bwLift(x) && !["pin", "num"].includes(A.unitOf(A.mk(x)));
  const boFit = x => (S().styles || []).includes("power") && A.expLevel() !== "new" && ["squat", "bench", "deadlift"].includes((A.compOf(x.plain) || [])[0]);
  const boOn = x => !!(S().boff || {})[x.plain];   // opt-in only: no coach change, so no COACH_V bump
  const qOf = z => z.v === "str" ? 1 : z.rir === "" ? null : +z.rir;
  // K (assistK) = an assisted machine: the work of a set is K - the help, so a lighter set has more help. 0 = the load is the work
  const work = (x, z, K) => { const w = A.sLoad(x, z); return K && w != null && w >= 0 ? K - w : w; };
  const e1Of = (x, z, K) => { const w = work(x, z, K), r = +z.reps, q = qOf(z); return w > 0 && r >= A.e1Min() && r <= 10 && q != null && q <= 3 ? A.setE1(w, r, A.effQ(q), A.e1Kind(x.plain), null).e : 0; };
  function backoff(x) {
    const K = A.assistK(x), z = x.s[0], w = work(x, z, K), r = +z.reps, e1 = e1Of(x, z, K), fam = A.e1Kind(x.plain);
    if (!e1) return { bad: 1 };   // 5.6.1: not a valid top set (1-10 reps, RIR 0-3)
    const past = A.rows.filter(y => y !== x && A.mk(y) === A.mk(x) && A.tkey(y) < A.tkey(x) && A.loggedSets(y) && A.dIndexOf(x) - A.dIndexOf(y) <= 21)
      .sort((a, b) => A.tkey(b) - A.tkey(a)).slice(0, 3).map(y => e1Of(y, y.s[0], K)).filter(Boolean);
    const base = past.length ? past.reduce((a, v) => a + v, 0) / past.length : 0, down = base && e1 <= base * 0.95;
    const [, hi] = A.range(x.reps), bR = Math.max(hi, r), bQ = Math.max(down ? 2 : 0, A.rirT(x.rir), qOf(z) + 1);
    let W = A.loadFor(e1, A.countedReps(bR, bQ), fam);
    W = Math.min(W, bR >= r ? w * 0.97 : W); W = Math.max(W, w * 0.75);   // 5.6.5 guards
    const l0 = A.sLoad(x, z), st = A.stepFor(x, l0), snap = v => {
      if (K) { const s = A.snapFrom(K - v, l0, st, x); return K - (s < K - v - 1e-6 ? s + st : s); }   // rounded to more help
      const s = A.snapFrom(v, w, st, x); return s > v + 1e-6 ? s - st : s; };
    W = A.capTop(x, snap(W)); let n = x.sets - 1 - (down ? 1 : 0), stop = 0, note = "", easy = 0;
    for (let k = 1; k < x.sets && x.s[k] && x.s[k].reps !== ""; k++) {   // 5.6.6: adjust once from the back-off sets logged
      const b = x.s[k], q = qOf(b);
      if (+b.reps <= bR - 2 || (q === 0 && bQ >= 2)) { W = snap(W * 0.95); if (K) W = Math.min(W, work(x, b, K) - st); stop = k; note = `Your last back-off set was hard: ${K ? "HELP" : "5% off"}, and the next set is the last one.`; break; }
      if (q != null && q >= bQ + 2) easy = k;
      if (easy && !note) { W = K ? Math.max(W, snap(W * 1.025)) : snap(W * 1.025); note = `Your last back-off set was easy: ${K ? "HELP" : "2.5% on"} for the next one.`; }
      if (K) W = Math.max(W, Math.min(work(x, b, K), snap(w * 0.97)));   // a set that went well never asks for more help (with no bodyweight, K grows with the help logged)
    }
    if (easy && !stop && easy < A.loggedSets(x) - 1) note = note.replace("Your last", "An earlier");
    if (!K && note) { const d = A.capTop(x, Math.max(st, W)) - A.sLoad(x, x.s[A.loggedSets(x) - 1]);
      if (stop) { if (d > -0.06) note = note.replace("5% off, and ", d < 0.06 ? "keep this weight, and " : ""); }
      else if (d < 0.06) note = d < -0.06 ? "" : note.replace("2.5% on", "keep this weight"); }
    const top = num((S().mtop || {})[A.mk(x)]), help = K && Math.min(+(K - W).toFixed(9), top > 0 ? Math.max(top, l0) : Infinity);   // a maximum under the help already used is out of date
    if (K && help >= K) return { bad: 1 };   // help for the whole body: no set is left
    if (K && note) { const d = help - A.sLoad(x, x.s[A.loggedSets(x) - 1]); note = !stop && d > 0.06 ? "" : note.replace("HELP", d > 0.06 ? "more help" : d < -0.06 ? "a little less help" : "keep this help"); }
    return { W: A.capTop(x, K ? help : Math.max(st, W)), K, bR, bQ, n: Math.max(1, n), e1, down: down ? Math.round((1 - e1 / base) * 100) : 0, stop, note };
  }
  function boLine(x) {
    if (!boOk(x) || A.expLevel() === "new" && (S().boff || {})[x.plain] == null) return "";
    const z = x.s[0], logged = z && z.reps !== "", on = boOn(x), id = esc(x.plain);
    if (!on) return logged && (z.v === "str" || boFit(x) && (S().boff || {})[x.plain] == null) && A.loggedSets(x) < x.sets ? `<div class="wu sbo"><b>Back-off sets</b> Work out the weight of your next sets from this top set? <button type="button" class="linkbtn" data-sess="boon" data-p="${id}">Turn on</button></div>` : "";
    const off = ` <button type="button" class="linkbtn" data-sess="booff" data-p="${id}">Turn off</button>`;
    if (!logged) return `<div class="wu sbo"><b>Back-off sets</b> Set 1 is your top set. The weight of the sets after it comes from how set 1 went.${off}</div>`;
    const b = backoff(x), done = A.loggedSets(x);
    if (b.bad) return `<div class="wu sbo"><b>Back-off sets</b> Set 1 needs 1 to 10 reps at 0 to 3 reps in reserve${A.isAssist(A.mk(x)) ? ", with less help than your bodyweight," : ""} to set the back-off weight. Your coach line is used instead.${off}</div>`;
    if (done >= x.sets || (b.stop && done > b.stop + 1)) return "";
    x._bump = null;   // the back-off rule replaces the first-set "use more / less" box
    const W = A.fmtL(A.mk(x), b.W);
    return `<div class="wu sbo act"><b>Back-off sets</b> ${b.K ? "From today's top set:" : `Today's top set puts your estimated max at ${A.fmtL(A.mk(x), Math.round(b.e1 * 2) / 2)}, so`} do ${b.stop ? "1 more set" : `${b.n} back-off set${b.n > 1 ? "s" : ""}`} of ${b.bR} reps at ${W}${b.K ? " help" : ""}, ${b.bQ} reps in reserve.${b.down ? ` The top set was ${b.down}% under your last sessions, so that is one set fewer than planned.` : ""}${b.note ? " " + b.note : ""}
      <span class="sbtn"><button type="button" class="btn sm" data-sess="bouse" data-i="${A.rows.indexOf(x)}" data-w="${b.W}">Use ${esc(W)}</button>${off}</span></div>`;
  }
  // a slip in this file must never stop the Train screen from drawing: each part fails to an empty string
  const safe = f => x => { try { return f(x); } catch (e) { console.warn(e); return ""; } };
  // above the sets only the line that stands in for the coach line (back-off sets, turned on by the person); the rest goes under them
  const boUp = x => { const l = boLine(x); return l.includes("sbo act") ? l : ""; };
  const card = safe(boUp), under = safe(x => (boUp(x) ? "" : boLine(x)) + holdLine(x) + restLine(x));

  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-sess]"); if (!b) return; const a = b.dataset.sess;
    if (a === "hold") { holdOpen(+b.dataset.i); return; }
    if (a === "hgo") { if (H) { H.t0 = Date.now(); holdDraw(); } return; }
    if (a === "hstop") { if (H && Date.now() < H.t0) { clearInterval(H.iv); H = null; $("shold").hidden = true; return; }
      if (H && Date.now() - H.t0 < 1000) return;   // nothing held yet: the second tap of a fast double tap on "Start now" lands here
      holdStop(); return; }
    if (a === "boon" || a === "booff") { S().boff = Object.assign({}, S().boff, { [b.dataset.p]: a === "boon" ? 1 : 0 }); A.saveSettings(); A.render(); return; }
    if (a === "bouse") { const c = b.closest(".card"), ld = c && c.querySelector("[data-a=load]"); if (!ld) return;
      A.setBox(A.mk(A.rows[+c.dataset.i]), ld, +b.dataset.w); ld.dispatchEvent(new Event("input", { bubbles: true })); ld.dispatchEvent(new Event("change", { bubbles: true })); A.haptic("tap"); return; }
  });
  const full0 = () => { if (H) { clearInterval(H.iv); H = null; $("shold").hidden = true; } };
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") full0(); });
  addEventListener("hashchange", () => { if (!/^#train/.test(location.hash)) full0(); });   // Back or a link: the full-screen box does not stay over the next page

  const css = document.createElement("style"); css.textContent = `
.timer.over{background:#F2B33D;color:#0E0E0E}.timer.over .t{color:#0E0E0E}.timer.over button{color:#0E0E0E;border-color:#0E0E0E}
.timer .snx{order:10;flex:1 0 100%;font-size:13px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.wu .sbtn{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:6px}.wu .sbtn .btn{min-height:44px}
.card:has(.sbo.act) .coach{display:none}
.sfull{position:fixed;inset:0;z-index:300;background:var(--bg);color:var(--ink);display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));overflow:auto}
.sfull[hidden]{display:none}.sfull[data-k=work]{background:color-mix(in srgb,var(--grn) 22%,var(--bg))}.sfull[data-k=over]{background:light-dark(color-mix(in srgb,#F2B33D 40%,var(--bg)),color-mix(in srgb,#F2B33D 16%,var(--bg)))}
.sbox{width:100%;max-width:1100px;display:flex;flex-direction:column;gap:12px;text-align:center}
.sbig{font-size:clamp(64px,26vw,140px);font-weight:700;line-height:1}.slab{font-size:20px;font-weight:600;overflow-wrap:anywhere}.ssub{font-size:16px;color:var(--mut);margin:0}
.sbtns{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.sbtns .btn{min-height:56px;font-size:18px}.sbtns .btn[hidden]{display:none}`;
  document.head.append(css);
  /* Finished sets pair up, so after Save the next set's Save, or Add a set, can move under the finger. More taps on the same spot, each within a
     second of the one before, belong to the set that was tapped first. detail 0 = a key or a script, which has no spot. */
  let sv = null, from = null, op = null;   // op: the tap that opened a set. A second one on the same spot does nothing: the number, or another set, can be there now
  addEventListener("click", ev => {
    if (!ev.detail) { from = null; return; }
    const now = performance.now();
    if (op && now - op.at < 450 && Math.hypot(ev.clientX - op.x, ev.clientY - op.y) < 25) { ev.stopPropagation(); return; }
    op = ev.target.closest?.("#deck .fsl") ? { at: now, x: ev.clientX, y: ev.clientY } : null;
    const el = ev.target.closest?.("#deck .set .save")?.closest(".set"), on = el && el.querySelector(".rir .on"); if (el) from = on && on.getBoundingClientRect();
    const key = el && el.closest(".card").dataset.i + "|" + el.dataset.k, at = performance.now();
    if (sv && at - sv.at < 1000 && Math.hypot(ev.clientX - sv.x, ev.clientY - sv.y) < 25) { sv.at = at; if (el ? sv.key !== key : ev.target.closest?.(".mo-setab")) ev.stopPropagation(); return; }
    sv = el && { key, at, x: ev.clientX, y: ev.clientY };   // a tap somewhere else, such as RIR, starts afresh
  }, true);
  // a new "Heaviest": the load on the card and the load on offer, as they will be drawn, without taking a box or Save away
  const newTop = (c, html) => { const d = document.createElement("div"), L = "[data-a=load]"; d.innerHTML = html; c.querySelector(L).value = d.querySelector(L).value; const o = c.querySelector(".bump:has([data-w])"), b = d.querySelector(".bump:has([data-w])"); if (o) b ? o.replaceWith(b) : o.remove(); };
  // the box on a Train card that has the cursor. Not when the sheet was read again and the card's place now holds another lift: that card must go at once
  const typing = () => { const e = document.querySelector(".card[data-i] :is(input,select):focus"), c = e && e.closest(".card"), x = c && A.rows[c.dataset.i];
    return x && +c.dataset.r === x.r && c.querySelector(".h2btn").textContent === A.nice(x.plain) ? e : null; };
  /* The motion of a saved set, from Save at t0 (the card is drawn again in between). Phone (FS43): the chosen number jumps up into the line and
     stamps, the load is typed beside it, then the tick. An open row and a PC: the tick lands like a stamp. */
  function saved(i, k, t0) { try {
    const dt = Date.now() - t0, el = dt < 800 && document.querySelector(`.card[data-i="${i}"] .set[data-k="${k}"]`); if (!el) return;
    const box = el.querySelector(".fsl>u>.on");
    if (!box || !box.offsetWidth) { el.style.setProperty("--fxd", -dt + "ms"); el.classList.add("justsaved"); return; }
    const go = (e, f, duration, delay, easing = "ease-out") => { e.animate(f, { duration, delay, easing, fill: "backwards" }).currentTime = dt; };
    const r = box.getBoundingClientRect(), z = r.width / box.offsetWidth, dx = from ? (from.x + from.width / 2 - r.x - r.width / 2) / z : 0, dy = from ? (from.y + from.height / 2 - r.y - r.height / 2) / z : 0;
    go(box, Array.from({ length: 11 }, (_, n) => { const q = n / 10; return { transform: `translate(${dx * (1 - q)}px,${dy * (1 - q) - 280 * q * (1 - q)}px) scale(${1.35 - .35 * q})` }; }), 300, 0, "linear");
    go(box, [{ scale: "1" }, { scale: "1.45 .7", offset: .35 }, { scale: ".9 1.15", offset: .7 }, { scale: "1" }], 170, 300);
    for (const t of el.querySelectorAll(".fsl>b,.fsl>small")) go(t, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], 220, 330, "steps(9)");
    go(el.querySelector(".save"), [{ transform: "scale(0)" }, { transform: "scale(1.35)", offset: .6 }, { transform: "none" }], 240, 540);
  } catch (e) { console.warn(e); } }
  /* a set that makes a new best gets a sticker beside the Save button of that set, now a tick (Kyle 27 Dec), clear of the next set. The sticker sits above the page,
   so it stays when the card is drawn again. With reduced motion it shows and goes with no movement. */
  function pb(i, k, now) {
    const fold = () => { const e = document.querySelector(`.card[data-i="${i}"] .set[data-k="${k}"]`); return !!e?.querySelector(".fsl>u")?.offsetWidth; };
    if (!now && fold()) return void setTimeout(pb, 800, i, k, 1);   // FS43: after the motion of the set
    const el = document.createElement("div"); el.hidden = true;
    el.className = "pbstick"; el.setAttribute("role", "status"); el.textContent = "New best"; A.haptic("pb");
    document.body.append(el); A.haptic("ok");
    const at = () => {   // each frame: the card is drawn again and moves up after the save
      if (!el.isConnected) return; requestAnimationFrame(at);
      const b = document.querySelector(`.card[data-i="${i}"] .set[data-k="${k}"] .save`); if (!b || !b.offsetWidth) return;
      const row = b.closest(".set"), r = b.getBoundingClientRect(), z = row.getBoundingClientRect().width / row.offsetWidth;   // z: larger text zooms the page
      const first = el.hidden, side = fold(); el.hidden = false; el.style.cssText = side ? "width:min-content;padding:5px" : "";   // side: a finished set on a phone has the tag in two lines on its tick, so no number is covered
      el.style.right = (document.documentElement.clientWidth - r.left - r.width / 2) / z + (side ? -el.offsetWidth / 2 : b.offsetWidth / 2 + 6) + "px"; el.style.top = Math.max(70, (r.top + r.height / 2) / z - (side ? el.offsetHeight / 2 : 14)) + "px";
      if (first) A.celebrate(el, 18);
    };
    requestAnimationFrame(at);
    setTimeout(() => el.classList.add("off"), 2400); setTimeout(() => el.remove(), 2900);
  }
  return { saved, pb, card, under, newTop, typing, rest: (x, k, sec) => { try { rest(x, k, sec); } catch (e) { console.warn(e); } }, hold: safe(hold), backoff, holdOpen, restAlert: safe(restAlert) };
};
