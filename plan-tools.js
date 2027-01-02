/* Gym Nut: plan and coach tools (batch 5, built 22 Dec 2026 from Kyle's "yes" marks on the 200-features page).
   app.js loads this file the first time one of its places opens (ptLoad): Plan › Build, the end of a session for a user
   who turned on finishers or has the Mobility goal, a new lift's card, a rest day on Today, and Progress › Body.
   app.js passes its own names in G (its `let` values as getters, so a value app.js changes later is read fresh).
   AF21 ready plans, AF31 specialisation, AF30 fresh accessories and AF33 back-to-back check change the block builder's
   result (fix); AF34 small plates and the AF28 finisher switch sit under the builder; AF28 finisher and AF29 stretch block
   at the end of a session; AF209 working weight on a new lift's card; AF203 learn cards on a rest day; AF55 tape trend and
   AF153 mobility checks in Progress › Body. Storage: settings.ptFin, ptTape, ptMob, ptLearnOff (synced with the other
   settings) and three small localStorage keys (gl.ptLearn, gl.ptStr, gl.ptDay). */
"use strict";
window.GN_PT_V = "1.404.3";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_PT = G => {
  const { esc, num, nice, settings, ls, isoDay, today0, dayMs, fmtKg, hasGoal, u18, noFail, expLevel, calmMode, PB_GROUPS, PB_LOW, pbGcred } = G;
  const save = () => G.saveSettings(), go = () => G.render(), $ = id => document.getElementById(id);
  const andJ = l => l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0] || "";
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  const r1 = v => Math.round(v * 10) / 10;
  const GROUPS = Object.keys(PB_GROUPS);
  const credOf = n => { const e = G.libList().find(v => v.name === n) || G.catOf(n); return e ? e.cred : null; };
  const groupsOf = n => { const c = credOf(n); return c ? GROUPS.filter(g => pbGcred(c, g) >= 1) : []; };
  const restSec = G.restSec;

  { const st = document.createElement("style"); st.textContent = `
.ptt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
.ptt button{all:unset;box-sizing:border-box;cursor:pointer;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--card);display:flex;flex-direction:column;gap:2px;min-height:64px}
.ptt button b{font-size:15px}.ptt button span{font-size:12.5px;color:var(--mut);line-height:1.3}
.ptt button.on{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
.ptt button:focus-visible,.ptrow button:focus-visible{outline:2px solid var(--blu);outline-offset:2px}
.pttab{width:100%;border-collapse:collapse;font-size:14px;margin-top:8px}.pttab th,.pttab td{padding:6px 4px;border-top:1px solid var(--line);text-align:right;vertical-align:top}
.pttab th:first-child,.pttab td:first-child{text-align:left}.ptnw td{white-space:nowrap}.pttab th{font-size:12px;color:var(--mut);font-weight:500}
.ptrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.ptrow .btn{flex:1 1 140px}
.ptin{display:grid;grid-template-columns:minmax(0,1fr) 84px;gap:6px 10px;align-items:center;margin-top:8px}
.ptin input{height:40px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);font:inherit;padding:0 10px;min-width:0;text-align:right}
.ptin label{font-size:14px}

.ptlearn h2{margin-bottom:4px}.ptlearn .nutlabel{margin-bottom:2px}
.ptlight{margin-top:12px;border-top:1px solid var(--line)}.ptlight summary{list-style:none;cursor:pointer;display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:48px;padding-top:6px}
.ptlight summary::-webkit-details-marker{display:none}.ptlight summary b{font-weight:500}.ptlight summary span{color:var(--mut);font-size:14px}.ptlight summary span::after{content:" ›"}.ptlight[open] summary span::after{content:" ⌄"}
#view>.awtop{margin:14px 0 12px;padding-inline:max(4vw,14px)}.wkp .awtop{margin:0 0 10px}.swbtn+[data-pt=aw]{margin-top:8px}.dsk .swbtn+[data-pt=aw]{margin:6px 0 0 8px}
.ptlr{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:8px}.ptlr b{flex:1 0 76px;font-size:15px;font-weight:600;white-space:nowrap}
.ptlr button{flex:0 0 44px;height:44px;padding:0;border:1.5px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);font-size:15px;font-weight:600;line-height:1;font-family:inherit}.ptlr button:disabled{background:var(--ink);color:var(--card);opacity:1;transition:none}
.ptblk ol{list-style:none;margin:12px 0 8px;padding:0;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:0 clamp(2px,1.2vw,8px)}
@media (max-width:480px){.ptblk ol{grid-template-columns:repeat(var(--m),minmax(0,1fr));row-gap:10px}}
.ptblk li{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;font-size:12px;line-height:1.5;white-space:nowrap}
.ptblk li b{font-size:13px;font-variant-numeric:tabular-nums}.ptblk li i{width:100%;background:var(--ink);border-radius:3px 3px 0 0}
.ptblk li>span{width:100%;border-top:1.5px solid var(--ink);font-weight:600}.ptblk li em{font-style:normal;color:var(--mut)}
.ptblk .now i,.ptblk i.now{background:var(--red)}.ptblk .dl i,.ptblk i.dl{background:var(--grn)}.ptblk p span{white-space:nowrap}.ptblk p i{display:inline-block;width:.8em;height:.8em;border-radius:2px}.ptblk .now.dl i{background:linear-gradient(var(--grn) 50%,var(--red) 50%)}.ptblk .now>span{box-shadow:inset 0 -2px var(--ink)}
.ptend{text-align:left;margin:16px 0 12px;padding-top:14px;border-top:1px solid var(--line)}
.ptend h3{font-size:16px;margin:0 0 4px}.pttime{font-size:30px;font-weight:700;line-height:1.1;margin:8px 0 2px;font-variant-numeric:tabular-nums}
`; document.head.append(st); }

  // AF21 (Hypertrophy 1.6, 8.2; Training Types Strength): four ready plans. Each one is the block builder with set answers,
  // so it follows every builder rule and uses the person's equipment, training age, priority muscles and issues.
  const TPL = [["fb3", "Full body", "3 days. Each muscle 2 to 3 times a week.", { days: 3 }],
    ["ul4", "Upper and lower", "4 days. Each muscle twice a week.", { days: 4 }],
    ["ppl6", "Push, pull, legs", "6 days. Each muscle twice a week.", { days: 6 }],
    ["str4", "Strength", "4 days. Main lifts at 5–8 reps, 3 min rest.", { days: 4, tpl: "str" }]];
  const tplOf = o => (TPL.find(t => t[0] === o.tid && t[3].days === o.days) || [])[0];
  function tplCard() {
    const pb = G.pb, o = pb.o, on = tplOf(o);
    return `<section class="card" id="pttpl"><h2>Ready plans</h2><p class="sub">Our own plans, made by the builder on this page for your equipment, training age and priority muscles. Pick one and it opens on this page. Change any answer and build again to make it yours.</p>
      <div class="ptt">${TPL.map(([k, n, d]) => `<button type="button" data-pt="tpl" data-k="${k}" class="${on === k ? "on" : ""}" aria-pressed="${on === k}"><b>${n}</b><span>${d}</span></button>`).join("")}</div>
      ${o.tpl === "str" ? `<p class="hint">Strength ranges are on: main lifts at 5–8 reps with 2.5–3 min rest. <button type="button" class="linkbtn ptlk" data-pt="tploff">Use muscle-building ranges</button></p>` : ""}</section>`;
  }
  function block(bare) {   // bare: inside the phone's "Whole block" line, which has the title
    const W = G.maxWeek(), now = (G.planFor(today0()) || {}).week, adj = G.rirAdj(), wks = [];
    if (W < 2) return "";
    for (let w = 1; w <= W; w++) {
      const own = (settings.deloadW || []).includes(w), rir = {}; let n = 0;
      for (const x of G.rows) { if (x.week !== w || G.skipped(w, x.day)) continue; const b = x.setsBase ?? x.sets ?? 0, g = G.grpDl(x), cut = own || g, k = cut && b ? G.dlSets(x, b, g) : b; n += k;
        const r = cut ? "3–4" : G.shiftRir(String(x.rirBase ?? x.rir ?? "").split(",")[0].replace(/-/g, "–"), adj, adj < 0 && G.heavySBD(x.plain) ? 1 : 0); rir[r] = (rir[r] || 0) + k; }
      wks.push({ w, n, dl: G.isDl(w), rir: Object.keys(rir).sort((a, b) => rir[b] - rir[a])[0] || "" });
    }
    const top = Math.max(...wks.map(v => v.n)); if (!top) return "";
    const dl = wks.some(v => v.dl);
    return `<section class="${bare ? "" : "card "}ptblk">${bare ? "" : "<h2>Whole block</h2>"}<ol style="--n:${W};--m:${W > 9 ? Math.ceil(W / 2) : W}">${wks.map(v => `<li class="${v.w === now ? "now" : ""}${v.dl ? " dl" : ""}"><b>${v.n}<span class="vh"> hard sets</span></b><i style="height:${Math.round(110 * v.n / top)}px"></i><span${v.w === now ? ` aria-current="true"` : ""}><span class="vh">Week ${v.w}${v.dl ? ", deload" : ""}</span><span aria-hidden="true">W${v.w}</span></span><em>${v.rir ? `<span class="vh">Reps in reserve </span>${esc(v.rir)}` : "–"}</em></li>`).join("")}</ol>
      <p class="sub">Bar = hard sets that week.${now >= 1 && now <= W ? ` <span><i class="now"></i> This week.</span>` : ""}${dl ? ` <span><i class="dl"></i> Deload.</span>` : ""} Bottom line = the most common reps in reserve (RIR).</p></section>`;
  }
  // builder questions: AF31 specialisation (Hypertrophy 7.3, 1.1: ADV 25-35 sets for 1-3 muscles in a specialisation block,
  // others at a maintenance dose; NOV not a specialisation case) and AF30 fresh accessories (Hypertrophy 2.4; Attendance 3.10)
  const curNames = () => new Set(G.rows.filter(x => x.plain).map(x => x.plain));
  function bq() {
    const o = G.pb.o, chip = (key, v, l) => { const on = String(o[key] || (key === "spec" ? "none" : "keep")) === v; return `<button type="button" data-v="${v}" class="${on ? "on" : ""}" aria-pressed="${on}">${l}</button>`; };
    let h = "";
    if (o.exp !== "new" && !u18()) h += `<div class="pbq" data-needs="adult"><label>Specialise one muscle <span class="u">optional. That muscle gets more sets this block; other muscles give up the same number, so the weekly total stays the same.</span></label><div class="chips" data-pb="spec">${chip("spec", "none", "None")}${GROUPS.map(g => chip("spec", g, g)).join("")}</div></div>`;
    if (curNames().size) h += `<div class="pbq"><label>Accessories <span class="u">Main lifts stay the same, so their numbers carry on. Fresh accessories swap one isolation lift per muscle for a similar one you have not done this block.</span></label><div class="chips eq" style="--n:2" data-pb="rot">${chip("rot", "keep", "Keep them")}${chip("rot", "rot", "Fresh accessories")}</div></div>`;
    return h;
  }
  const est = s => 8 + s.ex.reduce((a, x) => a + x.peak * (restSec(x.rest) / 60 + 0.75), 0);
  const fract = (p, g) => p.ses.reduce((a, s) => a + s.ex.reduce((b, x) => b + x.peak * pbGcred(x.cred, g), 0), 0);
  const mainG = e => GROUPS.reduce((m, g) => pbGcred(e.cred, g) > pbGcred(e.cred, m) ? g : m, "Abs");
  const isComp = e => GROUPS.filter(g => pbGcred(e.cred, g) >= 0.5).length >= 2 && ["Chest", "Back", "Quads", "Hamstrings", "Glutes"].includes(mainG(e));
  const patt = n => n.toLowerCase().replace(/\b(db|dumbbell|barbell|cable|machine|one-arm|single-leg|seated|standing|smith)\b/g, "").replace(/\(.*?\)|[^a-z]/g, "");
  const pool = (o, g) => G.pbPool(o)[g].filter(e => mainG(e) === g && !isComp(e));   // the builder's own list and order (plan.js)
  const isoReps = g => PB_LOW.includes(g) ? "12-20" : "10-15";

  function strTpl(p) {   // the app's own strength rule (goalMode "strength"; Hypertrophy 1.4, 1.8: heavy loads, longer rests)
    p.ses.forEach(s => s.ex.forEach((x, k) => { if (!x.comp || x.sbd) return; x.reps = "5-8"; x.rest = k === 0 ? "3 min" : "2.5 min"; }));
    p.notes.unshift("Strength plan: " + (p.ses.some(s => s.ex.some(x => x.sbd)) ? "squat, bench press and deadlift stay at their own low reps, other main lifts" : "main lifts") + " at 5–8 reps with 2.5–3 min rest, because heavy loads build strength best. Accessories keep the muscle-building ranges.");
  }
  function spec(p, g) {
    const o = p.o, cap = o.exp === "adv" ? 30 : 24, before = fract(p, g);
    const want = Math.max(0, Math.min(cap, Math.max(Math.round(before) + 4, Math.round(before * 1.4))) - Math.round(before));
    if (!want) { p.notes.unshift(`Specialise ${g.toLowerCase()}: it already gets about ${Math.round(before)} sets a week, the top of the range for your training age, so nothing moved.`); return; }
    const inS = s => s.ex.reduce((a, x) => a + x.peak * pbGcred(x.cred, g), 0);
    let added = 0;
    for (let n = 60; n-- && added < want;) {   // max 4 sets an exercise and 11 for one muscle in a session (Hypertrophy 1.7)
      const s = p.ses.filter(s => inS(s) < 10.5).sort((a, b) => est(a) - est(b));
      const sx = s.find(s => s.ex.some(x => x.group === g && x.peak < 4)); if (sx) { sx.ex.find(x => x.group === g && x.peak < 4).peak++; added++; continue; }
      const tgt = s.find(s => s.ex.some(x => x.group === g)) || s[0]; if (!tgt) break;
      const used = new Set(p.ses.flatMap(s => s.ex.map(x => patt(x.name)))), e = pool(o, g).find(e => !used.has(patt(e.name))) || pool(o, g).find(e => !tgt.ex.some(x => patt(x.name) === patt(e.name)));
      if (!e) break;
      tgt.ex.push({ name: e.name, group: g, comp: false, cred: e.cred, peak: 2, reps: isoReps(g), rir: noFail() ? "1" : "0-1", rest: "90 s" }); added += 2;
      if (tgt.base && !tgt.base.has(g) && !tgt.ex.slice(0, -1).some(x => x.group === g)) tgt.name += (tgt.name.includes(" + ") ? " and " : " + ") + g.toLowerCase();   // the builder's own rule: the name says which muscle was added
    }
    // the same number of sets comes off other muscles: muscles outside the top 3 first, the one with the most sets first,
    // never below 2 sets an exercise and never below 6 sets a week (Hypertrophy 7.3: ~4-8 sets keep a muscle)
    const pri = new Set(p.priG), took = {};
    let cut = 0;
    for (let n = 200; n-- && cut < added;) {
      // a compound credits more than its own group (a row also trains biceps), so every muscle it credits must stay at 6+
      // and it must not credit the specialised muscle at all
      const c = p.ses.flatMap(s => s.ex).filter(x => x.peak > 2 && GROUPS.every(h => { const v = pbGcred(x.cred, h); return !v || (h !== g && fract(p, h) - v >= 6); }))
        .sort((a, b) => (pri.has(a.group) - pri.has(b.group)) || (a.comp - b.comp) || (fract(p, b.group) - fract(p, a.group)))[0];
      if (!c) break; c.peak--; cut++; took[c.group] = (took[c.group] || 0) + 1;
    }
    p.ses.forEach(s => { s.ex.forEach(x => x.top = x.peak); s.mins = Math.round(est(s)); if (s.mins > o.mins + 5) p.warn.push(`${s.name} needs about ${s.mins} min at the peak with the extra ${g.toLowerCase()} sets, more than the ${o.mins} min you picked.`); });
    if (!p.priG.includes(g)) p.priG.push(g);
    const from = Object.entries(took).sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h.toLowerCase()} ${n}`);
    p.notes.unshift(`Specialise ${g.toLowerCase()}: ${Math.round(before)} → ${Math.round(fract(p, g))} sets a week at the peak.${cut ? ` The sets came from ${andJ(from)}.` : ""}${added > cut ? ` The other muscles are already near their 6-set floor, so the weekly total is ${added - cut} set${added - cut === 1 ? "" : "s"} higher.` : " The weekly total stays the same."} Run it for this block, then go back to an even plan.`);
  }
  function rotate(p) {
    const cur = curNames(); if (!cur.size) return;
    const done = new Set(), out = [];
    p.ses.forEach(s => s.ex.forEach(x => {
      if (x.comp || !cur.has(x.name) || done.has(x.group)) return;
      // closest muscle credits first (a rear delt fly is swapped for another rear delt lift, not a lateral raise)
      const used = new Set(p.ses.flatMap(s => s.ex.map(y => patt(y.name)))), dist = e => e.cred.reduce((a, v, k) => a + Math.abs(v - (x.cred[k] || 0)), 0);
      const e = pool(p.o, x.group).filter(e => !cur.has(e.name) && !used.has(patt(e.name))).sort((a, b) => (a.r > 2) - (b.r > 2) || dist(a) - dist(b))[0];
      if (!e) return; done.add(x.group);
      const old = x.name; p.ses.forEach(t => t.ex.forEach(y => { if (y.name === old) { y.name = e.name; y.cred = e.cred; } }));
      out.push(`${nice(e.name)} in place of ${nice(old)}`);
    }));
    p.notes.unshift(out.length ? `Fresh accessories: ${out.join("; ")}. Your main lifts stay the same, so their numbers carry on from this block.` : "Fresh accessories: no similar lift fits your equipment, so the accessories stay the same.");
  }
  // AF33 (Recovery 1.5): 48 h between hard sessions for the same muscle, 72 h after 8 or more sets. A "hard day" for a muscle
  // here is 6 or more fractional sets in one session; two of them on days next to each other gets a note, not a stop.
  const WD = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  function b2b(p) {
    const n = p.ses.length; if (n < 2) return;
    const to = (() => { try { return G.trainOrder(n); } catch (e) { return null; } })(), days = to && to.length >= n ? to.slice(0, n) : (G.SPREAD[Math.min(6, n)] || []).map(d => d - 1);
    if (days.length < n) return;
    const per = p.ses.map(s => Object.fromEntries(GROUPS.map(g => [g, s.ex.reduce((a, x) => a + x.peak * pbGcred(x.cred, g), 0)])));
    const seen = new Set();
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i === j || (days[j] - days[i] + 7) % 7 !== 1) continue;
      const gs = GROUPS.filter(g => per[i][g] >= 6 && per[j][g] >= 6); if (!gs.length) continue;
      const k = [i, j].sort().join(); if (seen.has(k)) continue; seen.add(k);
      const pr = gs.filter(g => p.priG.includes(g));
      p.warn.push(`${p.ses[i].name} (${WD[days[i]]}) and ${p.ses[j].name} (${WD[days[j]]}) both give your ${andJ(gs.map(g => g.toLowerCase()))} 6 or more sets, on days next to each other. A muscle needs about 48 hours between hard sessions, and 72 hours after 8 or more sets. Train on days with a rest day between these two${pr.length ? `, or pick fewer priority muscles (each one trains 3 times a week)` : ", or fewer days a week"}.`);
    }
  }
  function fix(p) {
    if (!p || !p.ses) return p;
    const o = p.o;
    if (o.tpl === "str") strTpl(p);
    if (o.spec && PB_GROUPS[o.spec] && o.exp !== "new") spec(p, o.spec);
    if (o.rot === "rot") rotate(p);
    if (o.tpl === "str" || (o.spec && o.spec !== "none") || o.rot === "rot") { p.weeks = G.pbWeeks(p.o, p.ses); p.tot = Object.fromEntries(GROUPS.map(g => [g, fract(p, g)])); p.ses.forEach(s => s.mins = Math.round(est(s))); }
    b2b(p);
    return p;
  }
  const buildNow = () => { const pb = G.pb; ls.set("gl.pb", pb.o); pb.plan = fix(G.pbBuild(pb.o)); go(); setTimeout(() => document.querySelector(".pbvol")?.closest(".card")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };

  // AF34: small plates only change the size of each step. The forecast uses the lift's own e1RM trend (Epley with RIR,
  // the app's coach formula), turned into a working load at the same reps, and counts the whole steps that fit.
  let spLift = null;
  const STEPS = [[2.5, "1.25 kg"], [2, "1 kg"], [1, "0.5 kg"]];
  function barLifts() {
    const by = {};
    G.rows.filter(x => x.week > 0 && G.loggedSets(x) && G.eqOf(x.plain) === "bar").forEach(x => {
      const e = x.s.filter(z => z.reps !== "" && +z.reps > 0 && +z.reps <= 12).map(z => { const w = G.sLoad(x, z), q = z.rir === "" ? 2 : Math.min(4, +z.rir); return w ? { w, r: +z.reps, e: w * (1 + (+z.reps + q) / 30) } : null; }).filter(Boolean);
      if (!e.length) return; const b = e.sort((a, c) => c.e - a.e)[0], L = by[x.plain] || (by[x.plain] = { n: x.plain, wk: {}, last: null });
      L.wk[x.week] = Math.max(L.wk[x.week] || 0, b.e); if (!L.last || x.week >= L.last.week) L.last = { week: x.week, w: Math.max(...e.map(z => z.w)), r: b.r, reps: x.reps };
    });
    return Object.values(by).sort((a, b) => Object.keys(b.wk).length - Object.keys(a.wk).length).slice(0, 4);
  }
  function plateCard() {
    const L = barLifts(); if (!L.length) return "";
    const l = L.find(v => v.n === spLift) || L[0], w = l.last.w, r = l.last.r, ws = Object.keys(l.wk).map(Number).filter(k => k >= 3).sort((a, b) => a - b);   // weeks 1-2 find loads (calibration): not a trend
    let slope = null;
    if (ws.length >= 3) { const xs = ws, ys = ws.map(k => l.wk[k]), mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      slope = xs.reduce((a, x, k) => a + (x - mx) * (ys[k] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0); }
    const gain = slope > 0 ? slope * 12 / (1 + (r + 2) / 30) : 0;   // 12 weeks of the e1RM trend, as working load at the same reps and RIR 2
    return `<section class="card" id="ptplates"><h2>Small plates</h2><p class="sub">Small plates let a lift go up in smaller steps, so each jump costs fewer reps. They do not make you stronger faster; they let the bar follow your strength more closely.</p>
      ${L.length > 1 ? `<div class="chips sm" style="margin-top:8px">${L.map(v => `<button type="button" data-pt="sp" data-n="${esc(v.n)}" class="${v === l ? "on" : ""}" aria-pressed="${v === l}">${esc(nice(v.n))}</button>`).join("")}</div>` : ""}
      <p class="sub" style="margin-top:8px"><b>${esc(nice(l.n))}</b>: your last top set was ${fmtKg(w)} kg × ${r}.${slope != null ? slope > 0 ? ` If your trend since week 3 holds, it adds about ${fmtKg(r1(gain))} kg to that working weight over 12 weeks.` : " Your trend since week 3 is flat, so the 12-week column assumes no gain." : " Log this lift in 3 weeks from week 3 on to see a 12-week forecast."}</p>
      <table class="pttab ptnw"><tr><th>Plates a side</th><th>Step</th><th>Reps lost</th>${slope != null ? "<th>12 weeks</th>" : ""}</tr>
      ${STEPS.map(([s, pl]) => { const cost = s / w * (30 + r), n = Math.floor(gain / s + 1e-9); return `<tr><td>${pl}</td><td>+${fmtKg(s)} kg<br><span class="hint">${fmtKg(r1(100 * s / w))}%</span></td><td>about ${fmtKg(Math.max(0.5, Math.round(cost * 2) / 2))}</td>${slope != null ? `<td>+${fmtKg(n * s)} kg<br><span class="hint">${plural(n, "step")}</span></td>` : ""}</tr>`; }).join("")}</table>
      <p class="hint">A pair of 0.5 kg plates adds 1 kg; a pair of 1.25 kg plates adds 2.5 kg. Reps lost: how many fewer reps the heavier bar allows, from the same estimate the coach uses for your loads.</p></section>`;
  }
  // AF28 switch (App Feature Evidence 4.9, 4.V): opt-in; the switch only shows where the table lists a finisher for a goal
  const finFits = () => u18() ? hasGoal("sport") || (settings.styles || []).includes("body") : ["muscle", "fitness", "fatloss", "cardio", "sport"].some(hasGoal) || (settings.styles || []).some(s => /iron|grind|body|pump/.test(s));
  function extrasCard() {
    if (!finFits() && !hasGoal("mobility")) return "";
    return `<section class="card" id="ptextras"><h2>Session extras</h2>
      ${finFits() ? `<p class="sub">An optional 5–10 min finisher at the end of a session, ${u18() ? "with core work" : "picked for your goals: a drop set for muscle, short intervals for fitness, or core work for sport"}. It never shows the day before the same muscles train again, or in a deload week.</p>
      <div class="chips eq" style="--n:2;margin-top:8px">${[["0", "No finisher"], ["1", "Finisher on"]].map(([v, l]) => { const on = String(+!!settings.ptFin) === v; return `<button type="button" data-pt="fin" data-v="${v}" class="${on ? "on" : ""}" aria-pressed="${on}">${l}</button>`; }).join("")}</div>` : ""}
      ${hasGoal("mobility") ? `<p class="sub" style="margin-top:10px">Mobility goal: a 4-minute stretch block shows at the end of each session, for one area you trained. About 10 minutes a week of holds for an area improves its range. Stretching after a session does not speed up recovery, so other goals do not get it.</p>` : ""}</section>`;
  }

  const dayOff = n => { const t = today0(); t.setDate(t.getDate() + n); return t; };
  const rsGroups = rs => [...new Set(rs.flatMap(x => groupsOf(x.plain)))];
  function finisher(rs) {
    if (!settings.ptFin || settings.hold || !finFits() || !rs.length) return "";
    const w = rs[0].week; if (w === 0 || rs.some(G.isDlRow)) return "";   // a deload for the week or for one muscle of the day
    const hide = ls.get("gl.ptDay", {}); if (hide.fin === isoDay(today0())) return "";
    const tm = (() => { const p = G.planFor(dayOff(1)); return p && p.code && p.week ? rsGroups(G.dayRows(p.week, p.code)) : []; })();
    const legs = rsGroups(rs).some(g => ["Quads", "Hamstrings", "Glutes"].includes(g));
    let t = "", h = "Finisher";
    // 4.1, 4.2: set-extension for Muscle; not for under 18 (no failure methods), not for a new lifter's first 6 weeks,
    // not when the same muscle trains tomorrow, machines, cables and dumbbells only
    const iso = rs.slice().reverse().find(x => credOf(x.plain) && !isComp({ cred: credOf(x.plain) }) && G.eqOf(x.plain) !== "bar" && groupsOf(x.plain).length && !groupsOf(x.plain).some(g => tm.includes(g)));
    if (hasGoal("muscle") && !noFail() && !(expLevel() === "new" && w <= 6) && iso) { h = "Finisher: drop set";
      t = `On your last set of ${esc(nice(iso.plain))}, when you reach the target, take about 20–25% off the weight and keep going to about 1 rep left. Do that twice. Log it as one set; each drop counts as about half a set.`; }
    else if (!u18() && (["fitness", "fatloss", "cardio"].some(hasGoal) || (settings.styles || []).some(s => /iron|grind/.test(s)))) {
      // 4.4 rule 3: Strength goal, 1+ year of training, male or not given: no hard block after a lower-body day
      const easy = hasGoal("strength") && expLevel() !== "new" && settings.gender !== "female" && legs;
      h = "Finisher: intervals"; t = easy ? "5–10 min easy on a bike or rower, at a pace where you could talk in full sentences. After a leg day with a strength goal, hard intervals would cost leg strength." : "6 rounds on a bike or rower: 30 s hard, then 60 s easy (9 min). The minutes count toward your weekly cardio."; }
    else if (hasGoal("sport") || (settings.styles || []).includes("body")) { h = "Finisher: core"; t = "3 rounds: a 30 s plank, then 8 slow dead bugs a side. Rest 30 s between rounds."; }
    else return "";
    return `<div class="ptend" id="ptfin"><h3>${h}</h3><p class="sub">${t} Optional: skip it any day.</p><div class="ptrow"><button type="button" class="btn alt" data-pt="finhide">Not today</button></div></div>`;
  }
  // AF29 (App Feature Evidence 4.7, 4.8): no cool-down for recovery. Mobility goal only: about 4 min of static holds for one
  // area per session, after lifting (long holds before lifting cut strength), aiming at 10 min an area a week.
  const AREAS = { quads: ["Front of the thighs", "Half-kneeling hip and thigh stretch", ["Quads"]], hams: ["Back of the thighs and hips", "Standing hamstring stretch, heel on a low bench", ["Hamstrings", "Glutes"]],
    calves: ["Calves and ankles", "Wall calf stretch: 1 hold with the knee straight, 1 with it bent", ["Calves"]], chest: ["Chest and shoulders", "Doorway chest stretch, elbow at shoulder height", ["Chest", "Shoulders"]],
    lats: ["Lats and upper back", "Kneeling lat stretch, hands on a bench", ["Back"]] };
  const wkKey = () => { const t = today0(); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return isoDay(t); };
  const strWeek = () => { const s = ls.get("gl.ptStr", {}); return s.w === wkKey() ? s : { w: wkKey(), a: {}, s: {} }; };
  let hold = null;
  function stretch(rs) {
    if (!hasGoal("mobility") || !rs.length) return "";
    const gs = rsGroups(rs), wk = strWeek(), cand = Object.keys(AREAS).filter(k => AREAS[k][2].some(g => gs.includes(g)));
    if (!cand.length) return "";
    // one area a session: the one with the fewest minutes this week, kept for the whole session
    const sk = rs[0].week + "|" + rs[0].day, pick = wk.s && wk.s[sk], k = cand.includes(pick) ? pick : cand.sort((a, b) => (wk.a[a] || 0) - (wk.a[b] || 0))[0], [nm, how] = AREAS[k];
    if (pick !== k) { wk.s = Object.assign({}, wk.s, { [sk]: k }); ls.set("gl.ptStr", wk); }
    const done = Math.floor((wk.a[k] || 0) / 60);
    const run = hold && hold.k === k;
    return `<div class="ptend" id="ptstr"><h3>Stretch block: ${esc(nm.toLowerCase())}</h3><p class="sub">${esc(how)}. 4 holds of 60 s (2 a side), easy tension, no bouncing. These holds are for range of motion; they do not speed up recovery.</p>
      <div class="pttime" id="pthold" aria-live="polite">${run ? hold.left + " s" : "60 s"}</div><p class="hint">This week: ${done} of 10 min for this area.</p>
      <div class="ptrow"><button type="button" class="btn" data-pt="hold" data-k="${k}">${run ? "Stop" : "Start a 60 s hold"}</button></div></div>`;
  }
  function holdTick() {
    if (!hold) return; hold.left--; const el = $("pthold"); if (el) el.textContent = Math.max(0, hold.left) + " s";
    if (hold.left > 0) return;
    clearInterval(hold.t); const s = strWeek(); s.a[hold.k] = (s.a[hold.k] || 0) + 60; ls.set("gl.ptStr", s); hold = null; G.haptic && G.haptic("ok"); go();
  }
  const end = rs => { const h = finisher(rs) + stretch(rs); return h; };

  // Recovery 13.2: RIR guesses are usable at 12 reps or fewer and 3 or fewer in reserve, so the last ramp set must be one of
  // those. Load from it with the coach's formula (Epley with RIR). It is kept in settings.ptWW (not startW, which a
  // new plan file replaces) and only fills the load box until the lift has logged sets; coach() then works from those sets.
  const kgL = (x, v) => G.lbv(G.mk(x)) ? G.fmtL(G.mk(x), v) : fmtKg(v) + " kg";
  function wwBtn(x) {
    if (G.loggedSets(x) || x.last || G.lastBlockOf(x) || ["pin", "num", "lb"].includes(G.unitOf(G.mk(x))) || G.eqOf(x.plain) === "bw" || /assist/i.test(x.plain)) return "";   // bodyweight and assisted lifts have no working weight to find
    const sw = (settings.ptWW || {})[G.mk(x)];
    return `<div class="wu"><b>New lift</b> ${sw ? `Working weight found: ${kgL(x, G.capTop(x, sw))}. ` : "2 or 3 ramp sets find your working weight. "}<button type="button" class="linkbtn ptlk" data-pt="ww" data-r="${x.r}" data-n="${esc(x.plain)}">${sw ? "Find again" : "Find my working weight"}</button></div>`;
  }
  let wwX = null, wwQ = 2;
  function wwOpen(x) {
    wwX = x; wwQ = 2;
    let el = $("ptsheet"); if (!el) { el = document.createElement("div"); el.id = "ptsheet"; el.className = "sheet"; document.body.append(el); }
    const [lo, hi] = G.range(x.reps);
    el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-pt="close" aria-label="Close">✕</button><h2>Find my working weight</h2><span></span></div><div class="sheetbody">
      <section class="card"><h2>${esc(nice(x.plain))}</h2><p class="sub">Target: ${esc(x.reps)} reps at RIR ${esc(x.rir)}. These ramp sets are warm-ups; they are not logged.</p>
      <ol class="sub" style="padding-left:18px;margin:10px 0 0;display:grid;gap:6px"><li>A light weight you could lift about 15 times. Do 8 reps.</li><li>Add weight. Do 5 reps, stopping with about 4 left.</li><li>Add weight again, to a weight you think you can lift ${lo} to ${Math.min(hi, 12)} times. Stop with 1 to 3 reps left, and enter it below.</li></ol>
      <div class="ptin"><label for="ptwwW">Last ramp set, weight (${G.lbv(G.mk(x)) ? "lb" : "kg"})</label><input id="ptwwW" inputmode="decimal" autocomplete="off"><label for="ptwwR">Reps</label><input id="ptwwR" inputmode="numeric" autocomplete="off"></div>
      <div class="pq" style="margin-top:10px">Reps left in reserve</div><div class="chips eq" style="--n:4" data-ptq>${[1, 2, 3, 4].map(v => `<button type="button" data-pt="wwq" data-v="${v}" class="${v === wwQ ? "on" : ""}" aria-pressed="${v === wwQ}">${v === 4 ? "4+" : v}</button>`).join("")}</div>
      <div id="ptwwOut" class="sub" style="margin-top:12px" aria-live="polite"></div>
      <button type="button" class="btn full" data-pt="wwgo" style="margin-top:12px">Work it out</button></section></div>`;
    requestAnimationFrame(() => el.classList.add("on"));
  }
  function wwCalc() {
    // the same number rules as a set on Train: "-20" is not read as 20, and no lift is over SANE_KG
    const x = wwX, wt = x && $("ptwwW") ? G.setNum(G.boxKg(G.mk(x), $("ptwwW"))) : "", rt = G.setNum(($("ptwwR") || {}).value), w = +wt, r = +rt, out = $("ptwwOut"); if (!x || !out) return;
    if (wt && !/^\d*\.?\d+\.?$/.test(wt) || wt && !(w > 0) || w > G.SANE_KG || /^\d{1,3}\.\d{3}$/.test(wt)) { out.textContent = `Enter a weight between 1 and ${kgL(x, G.SANE_KG)}, for example 60 or 62.5.`; return; }
    if (rt && !/^\d{1,3}$/.test(rt)) { out.textContent = "Enter the reps as a whole number, for example 8."; return; }
    if (!w || !(r > 0)) { out.textContent = "Enter the weight and the reps of your last ramp set."; return; }
    if (r > 12 || wwQ >= 4) { out.textContent = "That set was too light to read: more than 12 reps or 4 or more left. Add weight and do one more ramp set."; return; }
    const [lo] = G.range(x.reps), t = G.rirT(x.rir), e1 = w * (1 + (r + G.effQ(wwQ)) / 30), st = G.stepFor(x, w), W = G.snapFrom(e1 / (1 + (lo + t) / 30), w, st, x), C = G.capTop(x, W);   // W is saved as measured; the card holds it to the heaviest setting, so a corrected maximum needs no new test
    out.innerHTML = `Your working weight: <b>${kgL(x, C)}</b>${C < W ? ", your heaviest setting," : ""} for ${lo} reps${C < W ? " or more" : ""} at RIR ${esc(x.rir)}. Saved as your starting weight: it fills the load box for your first session, and the coach works from your logged sets after that.`;
    const b = document.querySelector("[data-pt=wwgo]"); b.textContent = `Use ${kgL(x, C)}`; b.dataset.pt = "wwuse"; b.dataset.w = W;
  }

  // One idea each, about 30 seconds to read, from the research books. One card on a rest day, the same card all day; none
  // once every card is read; a switch turns them off (Attendance and Nudges: no repeats, no pressure, nothing outside the app).
  const LEARN = [
    ["Reps in reserve", "RIR is how many more reps you could have done. RIR 2 means you stopped with 2 left. Most lifters guess it within about 1 rep on sets of 12 reps or fewer; guesses get worse far from failure. That is why week 1 of a block runs at RIR 2: it finds your loads.", "Recovery 13.2"],
    ["Why squats get longer rests", "Rest long enough that the next set loses only 1 or 2 reps. For big lifts like squats and rows that is 2 to 3 minutes; for curls and raises 60 to 90 seconds is enough. Cutting rest on big lifts mostly costs reps, not time well spent.", "Hypertrophy 1.8"],
    ["Sets per muscle", "Weekly hard sets per muscle drive growth. In the first year about 8 to 12 a week works; after a few years, 15 to 25. Each extra set adds a little less than the one before.", "Hypertrophy 1.1"],
    ["Muscles grow between sessions", "A muscle usually needs about 48 hours between hard sessions, and about 72 hours after 8 or more hard sets. That is why the plan spreads each muscle over 2 or 3 days a week.", "Recovery 1.5"],
    ["Soreness is not a score", "Soreness fades as a lift gets familiar, while growth carries on. A session that leaves you sore did not work better. Your reps and loads over the weeks are the better sign.", "Hypertrophy 6.2"],
    ["Stretching and recovery", "Stretching after a session does not reduce soreness or help the next session. It does improve range of motion over weeks, and so does lifting through a full range.", "App Feature Evidence 4.7, 4.8"],
    ["Order of exercises", "Doing big lifts first or small lifts first builds about the same muscle. A lift gets stronger fastest when it comes first, so put the lift you care most about first.", "Hypertrophy 2.10"],
    ["What a deload is", "A deload week keeps your loads but cuts the sets by about half and stops 3 to 4 reps short. A one-week break does not lose muscle; it lets fatigue clear before the next block.", "Hypertrophy 7.2"],
    ["Main lifts and accessories", "Keep 1 or 2 main lifts per muscle for a whole block so you can see them progress. Swapping 1 or 2 accessories each block covers the muscle from other angles.", "Hypertrophy 2.4"],
    ["Full range", "Lifting through a full range builds as much muscle as anything, and the stretched part of a rep matters most. Short half reps near the top add the least.", "Hypertrophy 2.1"],
    ["Protein", "Most of the benefit comes at about 1.6 g of protein per kg of bodyweight a day, spread over 3 to 5 meals. The daily total matters more than the exact timing.", "Hypertrophy 5.2"],
    ["Sleep", "One night without sleep cut muscle building after a meal by 18% in a study. Aim for 7 hours or more. After a short night, the coach keeps loads steady instead of pushing them.", "Hypertrophy 5.8"]];
  function learn() {
    { const t = isoDay(today0()), p = G.awayL().find(q => t >= q.from && t < q.back); if (p) return `<section class="card"><h2>Plan paused</h2><p class="sub">Training starts again on ${dTxt(dN(p.back))}${p.ret ? " with a Return week" : ""}. These days do not count as missed.</p></section>`; }
    if (settings.ptLearnOff) return "";
    const L = ls.get("gl.ptLearn", { seen: [] }), t = isoDay(today0());
    if (L.d === t && L.hide) return "";
    let k = L.d === t ? L.k : LEARN.findIndex((_, i) => !L.seen.includes(i)); if (k == null || k < 0 || !LEARN[k]) return "";
    if (L.d !== t) { if (L.k != null && !L.seen.includes(L.k)) { L.seen.push(L.k); k = LEARN.findIndex((_, i) => !L.seen.includes(i)); if (k < 0) return ""; }   // shown once is enough: a new rest day shows the next card
      L.d = t; L.k = k; L.hide = 0; ls.set("gl.ptLearn", L); }
    const [h, b] = LEARN[k];
    return `<section class="card ptlearn"><div class="nutlabel">Tip for the day</div><h2>${h}</h2><p class="sub">${b}</p>
      <div class="ptrow"><button type="button" class="btn alt" data-pt="lgot">Got it</button><button type="button" class="linkbtn ptlk" data-pt="loff" style="flex:0 0 auto;align-self:center">Stop these cards</button></div></section>`;
  }

  // Mobility is not logged: as cardio minutes it would raise the food target and the cardio plan's count.
  const LIGHT = [["Walk", "Other"], ["Easy bike", "Bike"], ["Swim", "Other"], ["Light sport", "Other"]];
  let lightOn = false;
  document.addEventListener("toggle", ev => { if (ev.target.matches && ev.target.matches(".ptlight")) lightOn = ev.target.open; }, true);
  const light = () => `<details class="ptlight"${lightOn ? " open" : ""}><summary><b>Want something light?</b><span>Walk, mobility, more</span></summary>
    <p class="sub">Keep it easy enough to talk in full sentences. Pick the minutes to log it. A full rest day is fine too.</p>
    ${LIGHT.map(([n], k) => `<div class="ptlr" role="group" aria-label="${n}, minutes"><b>${n}</b>${[15, 30, 45].map(m => `<button type="button" data-pt="lightgo" data-k="${k}" data-m="${m}" aria-label="Log ${n.toLowerCase()}, ${m} minutes">${m}</button>`).join("")}</div>`).join("")}
    <p class="sub"><b>Mobility</b>: 10 minutes of slow, easy moves for the hips, ankles and shoulders. You do not need to log it.</p></details>`;
  async function lightLog(b) {
    const [n, t] = LIGHT[+b.dataset.k], m = +b.dataset.m;
    if (lightLog.busy) return; lightLog.busy = 1; b.disabled = true;
    try { if (await G.addCardio([isoDay(today0()), t, m, "easy", n, "", G.hhmm(new Date()), "", "", "", ""])) { lightOn = false; G.haptic("ok"); go(); G.quickMsg(`${n}, ${m} min logged. To remove it, open Cardio on Train.`, true); } }
    finally { lightLog.busy = 0; b.disabled = false; }
  }

  /* Holiday pause (FR7, Kyle: option B). A block week is a calendar week, in the app and in the sheet's formulas, so the open sessions
     move to later weeks of the Log tab. 14 or more days away also add a Return week: a lighter copy of the week that follows it
     (Rulebook P12: 28+ days = half the sets and 25% less, 14 to 27 = 1 set fewer and 10% less; the loads are gapLoad's).
     Copies go to the free rows at the end of the Log and keep a Prog idx, which a lift added by hand never has. */
  const dN = t => G.dailyIndexFor(new Date(t + "T00:00:00")) - 4, dAt = n => G.dateForIndex(n + 4), dTxt = n => G.fmtDate(dAt(n));
  const raw = x => G.D.log[x.r - 5] || [], done = L => L.some(G.loggedSets), isCopy = x => x.r >= G.ADD0 && !x.added;
  const awCur = G.awNow;
  function awPlan(from, to) {
    if (!from || !to) return { err: "" };
    const n0 = dN(from), n1 = dN(to), n = n1 - n0 + 1, ses = {};
    if (!(n > 0)) return { err: "The last day is before the first day." };
    if (n < 7) return { err: "For less than 7 days, skip or move the sessions with “Change days this week”. The plan stays as it is." };
    if (n0 < 0 || !done(G.rows.filter(x => x.week > 0))) return { err: "This block has no logged sets yet. Change Week 1 start in Me instead." };
    for (const x of G.rows) if (x.week > 0) (ses[x.week + "|" + x.day] = ses[x.week + "|" + x.day] || []).push(x);
    const L = Object.values(ses), open = L.filter(s => !done(s) && (s[0].week - 1) * 7 + G.dayOff(s[0].day, s[0].week) >= n0);
    if (!open.length) return { err: "Your block ends before you go. Start the next block when you are back." };
    const max = Math.max(...L.map(s => s[0].week)), gap = Array.from({ length: max }, (_, i) => i + 1).find(k => !L.some(s => s[0].week === k) && !G.awayL().some(q => k >= q.w && k < q.f));
    if (gap) return { err: `Week ${gap} has no sessions. If another device set a pause, open the app there first. Then try again.` };   // its rows can be here before its setting
    const w = Math.min(...open.map(s => s[0].week)), wk = L.filter(s => s[0].week === w).map(s => s.filter(x => !x.added)).filter(s => s.length), dy = s => G.dayOff(s[0].day);   // the plan's own day: days changed in week w stay with week w, so the moved sessions do not have them
    const wr = Math.floor((n1 + 1) / 7) + 1, off = (n1 + 1) % 7, light = n >= 14 && !G.isDl(w);
    const fits = light ? off < 4 && wk.some(s => dy(s) >= off) : open.every(s => s[0].week > w || dy(s) >= off);
    const first = fits ? wr : wr + 1, ret = light ? first : 0, f = light ? first + 1 : first, back = isoDay(dAt(fits ? n1 + 1 : first * 7 - 7)), sh = f - w;
    if (done(G.rows.filter(x => x.week >= first))) return { err: "You already logged a session after these dates." };
    if (L.some(s => s.some(x => { const t = String(raw(x)[47] || "").slice(0, 10); return G.loggedSets(x) && (t ? t >= from : (x.week - 1) * 7 + G.dayOff(x.day, x.week) >= n0); }))) return { err: "You already logged a session on or after your first day away. Choose a later first day." };
    const end = Math.max(...open.map(s => s[0].week)) + sh; if (end > 24) return { err: "The block would end after week 24, the last week the sheet has room for. Start a new block when you are back." };
    const free = []; for (let r = G.ADD0; r <= G.ADDN; r++) if (!String((G.D.log[r - 5] || [])[0] ?? "")) free.push(r);
    const lite = ret ? wk.filter(s => ret > wr || dy(s) >= off).flat() : [], again = ret ? wk.filter(s => !open.some(o => o[0].week === w && o[0].day === s[0].day)).flat() : [];
    if (lite.length + again.length > free.length) return { err: "The Log tab has no room for a Return week. Remove some lifts you added by hand." };
    const cut = v => n >= 28 ? Math.max(1, Math.round(v * 0.5)) : Math.max(1, v - 1), copy = (x, wn, l) => { const v = raw(x);
      return [wn, x.day, l ? v[2].replace(/\s*\[(LP|SH|DS|MR|RP|BFR)\]/g, "") : v[2], l ? cut(x.setsBase ?? (+v[3] || 1)) : v[3], v[4], l ? "3" : v[5], v[26], v[27] || 1, v[28] || 4]; };
    return { p: { b: isoDay(G.dateForIndex(4)), from, back, n, w, f, ret, dy: G.D.daily.slice(4 + (end - sh) * 7, 4 + end * 7).map(v => String((v || [])[5] ?? "")) }, last: end * 7 - 1, was: (end - sh) * 7 - 1,
      move: open.flat().map(x => [x.r, x.week + sh, raw(x)[3]]), add: lite.map(x => copy(x, ret, 1)).concat(again.map(x => copy(x, f))).map((v, i) => [free[i], v]) };
  }
  const dlMarks = () => new Set(Object.values(settings.deloadAt || {})).forEach(t => G.marksWrite(dN(t) + 4));   // the day mark in the sheet names the week too
  // the settings that name a week go with it. Each one as { week: value }
  const WKS = ["deloadW", "deloadAt", "deloadBase", "days"], WKK = /^(deload(W|At|Base)|days_w\d+)$/, wkDay = k => (/^days_w(\d+)$/.exec(k) || [])[1];
  const wkGet = g => g === "days" ? Object.fromEntries(Object.keys(settings).filter(k => wkDay(k) && settings[k]).map(k => [wkDay(k), settings[k]])) : g === "deloadW" ? Object.fromEntries((settings[g] || []).map(w => [w, 1])) : settings[g] || {};
  const wkPut = (g, o) => { if (g === "deloadW") settings[g] = Object.keys(o).map(Number).sort((a, b) => a - b); else if (g !== "days") settings[g] = o; else { for (const k in wkGet(g)) if (!o[k]) settings["days_w" + k] = ""; for (const k in o) settings["days_w" + k] = o[k]; } };
  // the weeks of g in L move by sh. A week that is there already keeps its own value
  const wkMove = (g, L, sh) => { const o = {}, m = {}; for (const [k, v] of Object.entries(wkGet(g))) (L.includes(+k) ? m : o)[L.includes(+k) ? +k + sh : k] = v; wkPut(g, { ...m, ...o }); };
  // moves the weeks from `from` on. Answers them, so that Remove can see later which settings still have to go back
  function awSets(from, sh) {
    const was = {}; for (const g of WKS) { const L = Object.keys(wkGet(g)).map(Number).filter(k => g === "days" ? k > from : k >= from); if (L.length) { was[g] = L; wkMove(g, L, sh); } }
    dlMarks(); return was;
  }
  // the sessions are back but a setting is not: it still names a week that only the pause can have made
  const awUndo = p => Object.keys(p.wk || {}).filter(g => { const sh = p.f - p.w, L = p.wk[g].map(k => k + sh), now = Object.keys(wkGet(g)).map(Number); if (!now.some(k => L.includes(k) && !p.wk[g].includes(k))) return false; wkMove(g, L, -sh); return true; });
  const runs = L => L.sort((a, b) => a[0] - b[0]).reduce((o, v) => { const q = o[o.length - 1]; q && q[q.length - 1][0] === v[0] - 1 ? q.push(v) : o.push([v]); return o; }, []);
  const kStr = v => G.keyJoin([0, 1, 2].map(k => v[k]).map(c => String(c ?? "").replace(/^'/, "")));
  // aw: for each row its week, day and lift before and after, and the settings that changed. awPlace reads the rows again just before the write goes
  function awWrite(move, add, i0, i1, dy, st) {
    const data = [], m = {}, old = {}, at0 = r => kStr(G.D.log[r - 5] || []); for (const v of move) { const o = at0(v[0]); m[v[0]] = [o, o.replace(/^[^|]*/, v[1])]; } for (const [r, v] of add) { m[r] = [at0(r), kStr(v)]; if (!String(v[2])) { const c = (G.D.log[r - 5] || []).map(c => String(c ?? "")); old[r] = [c.slice(0, 6), c.slice(26, 29)]; } }
    const lg = G.D.log, put = (r, c, v) => { const q = lg[r - 5] || (lg[r - 5] = []); while (q.length < 29) q.push(""); q[c] = String(v ?? ""); };
    for (const q of runs(move)) { const at = c => `Log!${c}${q[0][0]}:${c}${q[q.length - 1][0]}`;
      data.push({ range: at("A"), values: q.map(v => [v[1]]) }, { range: at("D"), values: q.map(v => [v[3] || v[2]]) }); q.forEach(v => { put(v[0], 0, v[1]); put(v[0], 3, v[2]); }); }   // D is written as a number: the template's formula reads the sets from the week number. Remove the pause writes the formula back (v[3])
    for (const q of runs(add)) { const a = q[0][0], b = q[q.length - 1][0], t = v => v.map(c => G.textSafe(String(c ?? "")));
      data.push({ range: `Log!A${a}:F${b}`, values: q.map(v => t(v[1].slice(0, 6))) }, { range: `Log!AA${a}:AC${b}`, values: q.map(v => t(v[1].slice(6))) });
      q.forEach(([r, v]) => v.forEach((c, i) => put(r, i < 6 ? i : 20 + i, c))); }
    G.digest(); ls.set("gl.cache", G.D); save();
    const day = []; for (let i = i0; i <= Math.min(i1, G.D.daily.length - 1); i++) { const p = G.planFor(G.dateForIndex(i)); day.push([p && p.over && dy ? dy[i - i1 - 1 + dy.length] ?? "Rest" : p && p.week > 0 && p.code || "Rest"]); }
    data.push({ range: `Daily!F${6 + i0}:F${5 + i0 + day.length}`, values: day });
    return G.enqueue(data, 0, { k: { _n: move.concat(add).map(v => "Log!" + v[0]) }, q: { aw: { m, old, st: Object.keys({ ...st, ...settings }).filter(k => JSON.stringify(st[k]) !== JSON.stringify(settings[k])).map(k => [k, st[k] ?? null, settings[k] ?? null]) } } });
  }
  // true = send it. Another phone can log a set in these rows, or change them, while the write waits for a signal: then its rows win, and the settings go back
  // skip = the person wants to drop it: it is dropped only when the sheet shows that it never landed
  async function awPlace(q, skip, queue) {
    const { m, st } = q.aw, ids = Object.keys(m), LR = `Log!A5:AV${G.ADDN}`, SR = "'App settings'!A2:C300", TR = "Targets!A1:B24"; let v, sv, tg;
    for (const L of G.setOn() ? [[LR, TR, SR], [LR, TR], [LR, SR], [LR]] : [[LR, TR], [LR]]) try { const a = await G.getRanges(L, 20000), at = r => a[L.indexOf(r)]; v = a[0]; tg = at(TR); sv = L.includes(SR) ? at(SR) : 0; break; } catch (e) { if (!(e && e.code === "http" && e.status === 400 && L[1])) throw e; }   // 400: no settings tab yet, or no tab with the name Targets (then the start is not known)
    if (!v || G.setOn() && sv === undefined) throw { code: "offline" };   // an answer with no ranges in it says nothing
    // a new block can start between the look at the block and this read: the start that came with these rows tells it
    const w1 = G.parseDay(((tg || []).find(v => String((v || [])[0] || "").startsWith("Week 1 start")) || [])[1]); if (q.st && !q.aw.end && w1 && G.isoDay(w1) !== q.st) await oldBlock(queue, q.st);
    if (sv) {   // the rows and the pause itself go in one write, so another phone never sees one without the other
      const J = x => JSON.stringify(x || []), [, a, b] = st.find(x => x[0] === "away"), s = shSet(sv, "away");
      if (J(s) === J(b)) return awIn(q);   // it landed and its answer was lost, or another phone made the same change
      G.setStamp(); G.setMerge(sv); if (J(settings.away) !== J(b) || J(s) !== J(a)) { awBack(q, sv); return false; }   // another phone set or removed a pause after this one
    }
    if (q.aw.end) { awBack(q, sv); return false; }   // the rows are of another block, also when they look the same
    const send = () => { if (sv) { const r = G.setRows(sv); q.data = q.data.filter(w => !/^'App settings'/.test(w.range)).concat(sv.length ? r.slice(1) : r); } return true; };
    const row = r => (v || [])[r - 5] || [], is = (r, k) => kStr(row(r)) === m[r][k];
    if (ids.every(r => is(r, 1))) return skip && !sv ? awIn(q) : send();
    if (ids.every(r => is(r, 0) && ![8, 10, 12, 14, 16].some(c => String(row(r)[c] ?? "") !== ""))) { if (!skip) return send(); awBack(q, sv, true); return false; }
    // every row is in its new week: the write landed and its answer was lost, then a lift got another name. The settings are right, so only the wait ends
    if (ids.every(r => kStr(row(r)).split("|")[0] === m[r][1].split("|")[0])) return awIn(q);
    awBack(q, sv); return false;
  }
  // two changes of the last block can stop one after the other: the banner keeps what it said about the first. blk = what it says until OK, also after an error of the sync took its place
  const blkShow = () => { const b = $("banner"), { n, m, p } = b.blk; b.dataset.kind = "block"; b.innerHTML = `<div class="msg warn"><b>${p === 2 ? "Nothing was replaced." : p ? "Your plan changed on another device." : "Your sheet has a new block."}</b> ${n ? `${n} change${n > 1 ? "s" : ""} from this phone ${n > 1 ? "were" : "was"} made for your ${p ? "old plan" : "last block"}, so ${n > 1 ? "they are" : "it is"} not in the new one. ${n > 1 ? "They are" : "It is"} kept in Me › App, under Parked changes. ` : ""}${m.join(" ")} <button type="button" data-act="quickok">OK</button></div>`; };
  const blkSay = (n, m, p, fn) => setTimeout(() => G.loadAll().then(() => { fn?.(); G.render(); }).catch(() => {}).then(() => { const b = $("banner"); b.blk = { p, n: p === 2 ? 0 : n + (b.blk?.n || 0), m: [...new Set([...(b.blk?.m || []), ...(m ? [m] : [])])] }; blkShow(); }), 0);
  // the full Library: its own box under the bar, so that no other message takes its place. It goes after 5 seconds in which a person can see it (not on a locked phone or above the screen)
  let libT = 0; const libFull = () => { const old = $("libfull"); if (old) old.remove(); clearInterval(libT); let n = 0;
    $("banner").insertAdjacentHTML("afterend", `<div id="libfull"><div class="msg warn">The Library tab of your sheet is full, so the new exercise counts for no muscle. Delete a row there you do not use, then add it again. <button type="button">OK</button></div></div>`);
    const e = $("libfull"), sid = G.cvSid(), end = () => { clearInterval(libT); e.remove(); }; e.querySelector("button").onclick = end;
    libT = setInterval(() => { if (!G.D || G.cvSid() !== sid) return end();   // signed out, or another sheet
      const r = e.getBoundingClientRect(); n = !document.hidden && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ? n + 1 : 0; if (n > 20) end(); }, 250); };
  // changes made for the old plan, for a lift that is not in the new one: kept under Parked changes, the writes of one row together, so that they do not hold back the later ones. A day that has no set then loses its mark
  function goneQ(bad, why) {
    G.qKeep(); const all = G.queue(), by = new Map(), days = []; for (const q of bad) { if (!all.includes(q)) continue;   // another window parked or sent it in the meantime
      const k = q.u ? q.u.r + q.k?.["Log!" + q.u.r] : q; by.set(k, [...(by.get(k) || []), q]); }
    for (const qs of by.values()) { const u = qs[0].u;   // the same id in each window of the app: a second window does not park it again, and does not replace a fuller one
      const it = { ...G.parkOf(qs, settings.sheetId, why || "It was made for your old plan. Another device saved a new plan."), id: "p" + qs[0].id, own: 1 }, had = G.parked().find(p => p.id === it.id);
      if (!(had && had.data.length >= it.data.length) && !G.parkAdd(it)) throw { code: "moved", own: "moved", q: qs[0], msg: "This phone's storage is full, so the app cannot keep the changes for your old plan. Free some storage, then try again." };
      if (u) days.push(u); qs.forEach(G.qDrop); }
    if (by.size) blkSay(why ? 0 : by.size, why ? "Your sheet has another entry in that place, so the app did not send your change. It is kept in Me › App, under Parked changes." : "", why ? 2 : 1, () => days.forEach(u => G.noDay(u.i, u.d)));
  }
  // "Send again" of a change that the person could not compare with the sheet (only): it goes to empty cells, or it is parked again. The same values = its answer was lost.
  // The time (AV) can be shown in another form. true = the row has another name than at the check of the names, so they are checked once more (again). Another name after that: parked
  async function takenQ(q, again) {
    const txt = v => String(v ?? "").replace(/^'/, "").replace(/,/g, ".").trim(), same = (a, b) => a === b || a !== "" && b !== "" && +a === +b, want = {}, has = {}, d = q.data.map(w => w.range).filter(r => /^Log!/.test(r)), ids = Object.keys(q.k || {}).filter(id => /^Log!/.test(id)), at = [...new Set([...d, ...ids.map(id => `Log!A${id.slice(4)}:C${id.slice(4)}`)])];
    const got = await Promise.all(at.map(r => G.getRanges([r], 20000).catch(e => { if (e?.status !== 400) throw e; return []; })));   // 400: a sheet without that column
    const put = (o, r, v) => { const g = G.RANGE1.exec(r), c = G.colIdx(g[2]); (v || []).forEach((x, n) => { if (x != null) o[g[3] + "|" + (c + n)] = txt(x); }); };
    at.forEach((r, i) => put(has, r, got[i][0]?.[0])); q.data.forEach(w => d.includes(w.range) && put(want, w.range, w.values[0]));
    const moved = ids.some(id => { const now = G.keyJoin([0, 1, 2].map(c => has[id.slice(4) + "|" + c])); return now !== txt(q.k[id]) && now !== txt(q.kn?.[id]); }); if (moved && !again) return true;
    if (moved || Object.keys(want).some(c => !c.endsWith("|47") && has[c] && !same(has[c], want[c]))) goneQ([q], "Your sheet has another entry in that place. Nothing was replaced.");
  }
  /* Another phone can start a new block while a change waits here, or while this phone still shows the old plan. Rows and days then belong to
     other lifts and dates, so the changes made for the old block (st = its Week 1 start) are parked. A Week 1 start that was only moved is
     the same block: the last "Block n" tabs must hold an ended block (blkRuns) that this phone did not know when the change was made (bn),
     or one that began on st (its Daily tab begins 4 days before). A holiday pause is not parked: awPlace drops it with its settings (end = the number of the last block that ended).
     The Daily dates are read as numbers: their shown form depends on the sheet's language. The start is read as digest() reads it, so that a shown form that the app misreads is not another start.
     true = parked, false = the sheet still has st, null = it has another start, but nothing here is for an ended block. */
  async function oldBlock(queue, st) {
    const day = v => G.parseDay(v) || G.parseDayText(v), raw = async r => ((await G.api("GET", `/values:batchGet?ranges=${encodeURIComponent(r)}&valueRenderOption=UNFORMATTED_VALUE`, null, 20000)).valueRanges || [])[0]?.values || [];
    const [tg = []] = await G.getRanges(["Targets!A1:B24"], 20000).catch(e => { if (e?.status !== 400) throw e; return []; }), w1 = tg.findIndex(v => String((v || [])[0] || "").startsWith("Week 1 start")), now = G.parseDay((tg[w1] || [])[1]); if (!now || G.isoDay(now) === st) return false;
    const n0 = Math.max(0, ...((await G.api("GET", "?fields=sheets.properties(title)", null, 20000)).sheets || []).map(z => +(/^Block (\d+) Log$/.exec(z.properties.title) || [])[1] || 0)); if (!n0) return false;
    const from = async n => { const d = day(((await raw(`'Block ${n} Daily'!A6:A6`).catch(e => { if (e?.status !== 400) throw e; return []; }))[0] || [])[0]); return d && G.isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4)); };
    let n1 = n0, at = await from(n0), runs = at === G.isoDay(now); if (!runs) { const [live, old] = await G.getRanges(["Log!A5:AV700", `'Block ${n0} Log'!A5:AV700`], 20000); runs = G.blkRuns(live, old, n0); }
    if (runs) { if (!--n1) return null; at = await from(n1); }   // a copy of the block that still runs: the one before it is the last that ended
    const its = queue.filter(q => q.st === st && (at === st || q.bn < n1)); its.forEach(q => { if (q.aw) q.aw.end = n1; });
    const mv = its.filter(q => !q.aw && q.data.some(w => /^'?(Log|Daily|Program|Weekly Review|Tape)'?!/.test(w.range) || w.range === `Targets!B${w1 + 1}`)), n = mv.filter(q => !q.fix).length; if (!mv.length) return null;
    for (const q of mv) { if (!q.fix && !G.parkAdd({ ...G.parkOf([q], settings.sheetId, "It was made for your last block, and your sheet has a new block now."), st, own: 1 })) throw { code: "moved", own: "moved", q, msg: "This phone's storage is full, so the app cannot keep the changes for your last block. Free some storage, then try again." }; G.qDrop(q); }
    if (n) blkSay(n);
    return true;
  }
  // takes what a waiting add writes to its row out of the queue (what it writes to a superset partner stays), and without q also the later writes of that row
  function unAdd(queue, r, q) {
    const own = q || queue.find(z => z.add === r && !z.sent); if (!own) return false;
    for (const z of q ? [q] : queue.slice(queue.indexOf(own))) {
      z.data = z.data.filter(w => !new RegExp(`^Log![A-Z]+${r}(:|$)`).test(w.range)); delete z.k?.["Log!" + r]; if (z.k?._n) z.k._n = z.k._n.filter(id => id !== "Log!" + r);
      if (!z.data.length) G.qDrop(z); else if (z === own) { G.qSent([z.id]); z.id = G.qid(); } }   // a new id: a second window of the app still has the write as it was
    delete own.add; return true;
  }
  /* An added lift takes the first free row that this phone knows, but another phone can have a lift there by the time the write goes out.
     Then this write and the later ones of that row move to a row that is free on both, or to the row that has this lift already (the same
     lift added on the other phone, or sent by a second window of the app). What a removed lift left in the row is emptied by a
     request of its own: in the waiting write, a second send (its answer was lost) would empty what another phone saved on this lift. */
  // a waiting change of row r goes to row n
  const toRow = (z, tab, r, n) => { const id = k => k === tab + "!" + r ? tab + "!" + n : k, cell = new RegExp(`^(${tab}![A-Z]+)${r}(?:(:[A-Z]+)${r})?$`);
    z.data.forEach(w => { w.range = w.range.replace(cell, (_, a, b) => a + n + (b ? b + n : "")); });
    for (const f of ["k", "kn", "aa"]) if (z[f]) z[f] = Object.fromEntries(Object.entries(z[f]).map(([k, x]) => [id(k), k === "_n" ? x.map(id) : x])); };
  async function addPlace(q, queue, moved) {
    let v; try { [v] = await G.getRanges([`Log!A${G.ADD0}:AV${G.ADDN}`], 20000); } catch (e) { if (e?.status !== 400) throw e; return true; }   // 400: a sheet with fewer columns
    if (!v) throw { code: "offline" };
    if (!queue.includes(q) || !q.add) return false;   // removed while the sheet was read
    const row = r => v[r - G.ADD0] || [], any = (r, a, b) => row(r).slice(a, b).some(c => String(c ?? "") !== ""), sets = r => [8, 10, 12, 14, 16].some(c => any(r, c, c + 1)), txt = c => String(c ?? "").replace(/^'/, "");
    const at = a => q.data.find(w => new RegExp(`^Log!${a}${q.add}(:|$)`).test(w.range)).values[0], me = at("A"), nm = at("AA")[0], r = q.add;
    const own = r => txt(row(r)[0]) === txt(me[0]) && txt(row(r)[1]) === txt(me[1]) && (txt(row(r)[2]) === txt(me[2]) || txt(row(r)[26]) === txt(nm));
    // the lift is in the sheet already: its name there (a badge of the other phone) stays, and the later writes look for that name
    const join = r => { const id = "Log!" + r, old = G.keyJoin(me.slice(0, 3).map(txt)), now = G.keyJoin(row(r).slice(0, 3));
      for (const z of queue.slice(queue.indexOf(q))) if (z.k?.[id] === old) z.k[id] = now;
      G.D.log[r - 5].splice(0, 6, ...Array.from({ length: 6 }, (_, i) => row(r)[i] ?? "")); unAdd(queue, r, q); moved(); return false; };
    if (own(r)) return join(r);
    if (any(r, 0, 3) || sets(r)) {
      const log = G.D.log, used = n => String(log[n - 5]?.[0] ?? "") !== "" || queue.some(z => z.data.some(w => new RegExp(`^Log![A-Z]+${n}(:|$)`).test(w.range)));
      let n = G.ADD0; while (n <= G.ADDN && (used(n) || !own(n))) n++;
      if (n > G.ADDN) { n = G.ADD0; while (n <= G.ADDN && (used(n) || any(n, 0, 3) || sets(n))) n++; }
      if (n > G.ADDN) throw { code: "moved", own: "moved", q, msg: "The sheet has no free rows for added exercises. Your exercise is kept on this phone." };
      for (const z of queue.slice(queue.indexOf(q))) {
        toRow(z, "Log", r, n); if (z.u?.r === r) z.u.r = n; if (z.add === r) z.add = n;
      }
      log[n - 5] = log[r - 5]; log[r - 5] = row(r); G.ls.set("gl.cache", G.D);
      G.rows.forEach(x => { if (x.r === r) x.r = n; }); document.querySelectorAll(`#view .card[data-r="${r}"]`).forEach(c => { c.dataset.r = n; });
      const ord = G.ls.get("gl.order", {}), day = ord[txt(me[0]) + "|" + txt(me[1])]; if (day) { day.splice(0, 99, ...day.map(x => x === r ? n : x)); G.ls.set("gl.order", ord); }
      if (own(n)) return join(n); moved();
    }
    if ((any(q.add, 7, 20) || any(q.add, 29, 48))) await G.api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [["H", "T", 13], ["AD", "AV", 19]].map(([a, b, n]) => ({ range: `Log!${a}${q.add}:${b}${q.add}`, values: [Array(n).fill("")] })) }, 20000);
    return true;
  }
  // The same for a new lift of the Library: to its row in the sheet when another phone added it too (that one stays as it is), else to a free row. What this phone changed on it next goes along
  async function libPlace(q, queue, moved) {
    const [v] = await G.getRanges([`Library!A${G.LIB0}:AL${G.LIBN}`], 20000), key = c => String(c ?? "").replace(/^'/, "").trim(), names = (v || []).map(x => key((x || [])[0]));
    if (!queue.includes(q)) return false;
    const r = q.lib, i = r - G.LIB0, me = key(q.data[0].values[0][0]), at = "Library!" + r; let last = me;
    if (q.sent && names[i] === me && q.data.slice(1).every((w, j) => w.values[0].every((c, k) => (num(c) || 0) === (num(v[i][(j ? 33 : 1) + k]) || 0)))) return true;   // its own row with its own muscles: the answer was lost
    const own = new Set([me]), later = queue.slice(queue.indexOf(q) + 1).filter(z => own.has(key(z.k?.[at])) && (z.data.forEach(w => w.range === "Library!A" + r && own.add(last = key(w.values[0][0]))), true));   // own: its names, this phone can have renamed it while it waits. last: the name it ends with
    const has = names.indexOf(last); if (has < 0 && !names[i]) return true;
    const drop = has >= 0 && v[has].some((c, k) => (k > 0 && k < 20 || k > 32) && num(c));   // the other phone added it too, and its row has its muscles
    const L = G.D?.lib || [], mine = L[i]; let n = has; if (n < 0) { n = 0; while (names[n] || queue.some(z => z.lib === G.LIB0 + n)) n++; }   // a row of another new lift of this phone is not free
    const to = G.LIB0 + n, full = to > G.LIBN; if (full) libFull();
    if (n !== i && own.has(key(mine?.[0]))) { L[i] = [names[i] || ""]; if (!full) { while (L.length < n) L.push([names[L.length] || ""]); L[n] = mine; } G.ls.set("gl.cache", G.D); }   // the next change on this phone finds the right row before the sheet is read again
    if (has >= 0 && own.size > 1) { q.data[0].values = [[G.textSafe(last)]]; for (const z of later) { z.k[at] = last; if (z.data.some(w => w.range === "Library!A" + r)) z.data = z.data.filter(w => !new RegExp(`^Library!(A${drop ? "|B|AH" : ""})${r}(:|$)`).test(w.range)); } }   // that row has the last name already: no name of this phone goes there, and no muscles when it has its own
    for (const z of later) { if (full) { z.data = z.data.filter(w => !new RegExp(`^Library![A-Z]+${r}(:|$)`).test(w.range)); delete z.k[at]; } else toRow(z, "Library", r, to); if (!z.data.length) G.qDrop(z); }
    if (full || drop) G.qDrop(q); else { toRow(q, "Library", r, to); q.lib = to; }
    moved(); return !full && !drop;
  }
  const shSet = (sv, k) => { const r = (sv || []).find(r => r && r[0] === k); try { return r ? JSON.parse(r[1]) : undefined; } catch (_) { return undefined; } };
  // a set from another phone can land in a row of the Return week just before or after this write empties it: the row gets its lift back
  const awLate = q => { const old = q.aw.old || {}, ids = Object.keys(old); if (ids.length) for (const ms of [0, 4000]) setTimeout(async () => { try {
    const [v] = await G.getRanges([`Log!A${G.ADD0}:AV${G.ADDN}`], 20000), row = r => v[r - G.ADD0] || [], hit = ids.filter(r => !row(r).slice(0, 3).join("") && [8, 10, 12, 14, 16].some(c => String(row(r)[c] ?? "") !== "")), t = L => [L.map(c => G.textSafe(c))];
    if (hit.length) { await G.enqueue(hit.flatMap(r => [{ range: `Log!A${r}:F${r}`, values: t(old[r][0]) }, { range: `Log!AA${r}:AC${r}`, values: t(old[r][1]) }])); await G.loadAll(); G.render(); }
  } catch (_) {} }, ms); };
  const awIn = q => { G.qDrop(q); awLate(q); setTimeout(() => G.loadAll().then(G.render).catch(() => {}), 0); return false; };
  // sv: the settings as the sheet has them. What another phone wrote there wins over the value from before this change
  function awBack(q, sv, skip) {
    const { st } = q.aw, n = i => ((st.find(x => x[0] === "away") || [])[i] || []).length, on = n(2) > n(1); G.qDrop(q);
    for (const [k, a0, b] of st) if (JSON.stringify(settings[k] ?? null) === JSON.stringify(b)) { const a = shSet(sv, k) ?? (q.aw.end && WKK.test(k) ? null : a0); if (a === null) delete settings[k]; else settings[k] = a; }
    // the phone that starts a block clears these a moment after the rows, with lastBlock: until then the sheet has them from the block that ended
    const lb = shSet(sv, "lastBlock"); if (q.aw.end && !(lb?.n >= q.aw.end && (lb.sid || settings.sheetId) === settings.sheetId)) for (const k of Object.keys(settings)) if (WKK.test(k)) delete settings[k];
    dlMarks(); save(); G.digest();
    if (q.aw.end) return blkSay(0, `The holiday pause that you ${on ? "set" : "removed"} on this phone was in your last block, so the new block stays as it is.`);
    setTimeout(() => G.loadAll().then(G.render).catch(() => {}).then(() => { const n = $("banner"); n.dataset.kind = "aw"; n.innerHTML = `<div class="msg warn"><b>${on ? "The pause was not set." : "The pause was not removed."}</b> ${skip ? "You skipped this change. Your plan stays as it is in your sheet." : `Another phone changed these sessions first. Its sets are kept. ${on ? "Check your week, then set the pause again." : "The plan stays as that phone shows it."}`}</div>`; }), 0);
  }
  // the Log's Sets cells as typed: a formula (template sheet) or a number
  const awFx = async () => (((await G.api("GET", "/values:batchGet?ranges=" + encodeURIComponent(`Log!D5:D${G.ADD0 - 1}`) + "&valueRenderOption=FORMULA")).valueRanges || [])[0] || {}).values || [];
  const isFx = v => /^=/.test(String((v || [])[0] ?? ""));
  function awOff(p, fx, st) {
    if (done(G.rows.filter(x => x.week >= (p.ret || p.f)))) return "You already logged a session after the pause, so it stays.";
    // this pause's own copies: its Return week, and in week f only the sessions that stayed behind in week w. Every other copy there came with an earlier pause and is part of the plan
    const left = new Set(G.rows.filter(x => !x.added && x.week === p.w).map(x => x.day)), cp = p.ret ? G.rows.filter(x => isCopy(x) && (x.week === p.ret || x.week === p.f && left.has(x.day) && !G.awayL().some(q => q !== p && q.ret === p.f))) : [];
    // the sessions that the pause moved away are back already, for example from another phone: a second move would double them
    const own = G.rows.filter(x => !x.added && !cp.includes(x)), aft = G.rows.filter(x => x.week >= p.f && !cp.includes(x)), here = own.filter(x => x.week >= p.w && x.week < p.f && !done(own.filter(y => y.week === x.week && y.day === x.day)));
    if (!aft.length || here.some(x => x.week > p.w || aft.some(y => !y.added && y.week === p.f && y.day === x.day))) {
      const L = awUndo(p); if (L.length) dlMarks();
      settings.away = settings.away.filter(q => q !== p); save(); return `Your sessions are back already, probably from another device. ${L.length ? "The pause was removed, and the deload week and changed days that had moved with it are back too." : "Only the pause was removed. Nothing was moved."}`; }
    const k = p.nf ? fx.findIndex(isFx) : -1, back = r => k >= 0 && r < G.ADD0 && !p.nf.includes(r) ? fx[k][0].replace(new RegExp(`(\\$A[BC]?)${k + 5}\\b`, "g"), "$1" + r) : "";
    if (p.nf && settings.revSets) { if (k >= 0) settings.revSets = { app: false, from: 1, sid: settings.sheetId }; else settings.revSets.aw = { b: p.b, w: p.w }; }
    const mv = G.rows.filter(x => x.week >= p.f && !cp.includes(x)).map(x => [x.r, x.week - p.f + p.w, raw(x)[3], back(x.r)]);
    const i1 = Math.max(...mv.map(v => v[1])) + p.f - p.w; settings.away = settings.away.filter(q => q !== p); awSets(p.f, p.w - p.f); awWrite(mv, cp.map(x => [x.r, Array(9).fill("")]), dN(p.from) + 4, 3 + 7 * i1, p.dy, st); return "";
  }
  const awLine = w => { if (G.noWrite() || !w) return ""; const p = awCur(); return `<button type="button" class="linkbtn swbtn" data-pt="aw">${p ? `Paused ${dTxt(dN(p.from))} to ${dTxt(dN(p.from) + p.n - 1)}` : "Going away? Pause the plan"}</button>`; };
  const awSay = p => `about ${p.n >= 28 ? "25% less weight and half the sets" : "10% less weight and 1 set fewer per lift"}`;
  function awTop(w) {
    const p = G.awayL().find(q => w === q.ret || w >= Math.floor(dN(q.from) / 7) + 1 && dN(q.back) > w * 7 - 7); if (!p) return "";
    return `<p class="sub awtop">${w === p.ret ? `<b>Return week:</b> ${awSay(p)}. Your plan carries on next week.` : `<b>Paused until ${dTxt(dN(p.back))}.</b>`}</p>`;
  }
  let awBusy = false;
  function awOpen() {
    let el = $("ptsheet"); if (!el) { el = document.createElement("div"); el.id = "ptsheet"; el.className = "sheet"; document.body.append(el); }
    const p = awCur(), f = (id, l) => `<label for="${id}">${l}</label><input id="${id}" type="date" min="${isoDay(G.dateForIndex(4))}">`;
    el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-pt="close" aria-label="Close">✕</button><h2>Pause the plan</h2><span></span></div><div class="sheetbody"><section class="card">
      ${p ? `<p class="sub">Away ${dTxt(dN(p.from))} to ${dTxt(dN(p.from) + p.n - 1)}. Training starts again on ${dTxt(dN(p.back))}${p.ret ? " with a Return week" : ""}. To change the dates, remove the pause and set it again.</p>`
        : `<p class="sub">Your open sessions move to after your holiday. The days away do not count as missed.</p><div class="ptin" style="grid-template-columns:minmax(0,1fr) 168px">${f("ptawA", "First day away")}${f("ptawB", "Last day away")}</div>`}
      <div id="ptawOut" class="sub" style="margin-top:12px" aria-live="polite"></div>
      <button type="button" class="btn full" data-pt="${p ? "awoff" : "awgo"}" style="margin-top:12px"${p ? "" : " disabled"}>${p ? "Remove the pause" : "Pause the plan"}</button></section></div>`;
    requestAnimationFrame(() => el.classList.add("on"));
  }
  function awShow() {
    const o = $("ptawOut"), a = awPlan($("ptawA").value, $("ptawB").value), p = a.p; document.querySelector("[data-pt=awgo]").disabled = !p;
    o.innerHTML = !p ? a.err : `${p.ret ? `<b>${dTxt(dN(p.back))}: Return week.</b> The same lifts as week ${p.w}, with ${awSay(p)}. The week after, week ${p.w} starts in full and the plan carries on.` : `<b>${dTxt(dN(p.back))}:</b> the plan carries on where you stopped.`}
      <br>The block ends ${dTxt(a.last)}, not ${dTxt(a.was)}. Week numbers follow the calendar, so week ${p.w} becomes week ${p.f}.`;
  }
  async function awDo(b) {
    if (awBusy) return; awBusy = true; const o = $("ptawOut"), v = ["ptawA", "ptawB"].map(k => ($(k) || {}).value), say = t => { awBusy = false; b.disabled = false; o.textContent = t; };
    b.disabled = true; o.textContent = "Saving…";
    let fx; try { await G.flush(); if (await Promise.race([G.loadSettingsTab().then(bad => bad || G.loadAll().then(() => 0)), new Promise(r => setTimeout(() => r(1), 20000))])) throw 0;   // settings first: the day marks add their deload weeks to what this phone has, and that must not be an old copy
      if (G.setNone()) { await G.setSync(true); if (G.setNone()) throw 0; }
      for (let i = 0; i < 4 && (!i || G.waits()); i++) { await G.flush(); fx = await awFx(); } if (G.waits()) return say("Other changes still wait to go to your sheet. Nothing was changed. Try again in a moment."); }   // a settings write that still waits would carry the pause before its rows
    catch (e) { return say("Your sheet did not answer. Nothing was changed. Try again when you are online."); }
    const p = awCur(), st = JSON.parse(JSON.stringify(settings)); let err;
    if (b.dataset.pt === "awoff") err = p ? awOff(p, fx, st) : "";
    else { const a = p ? { err: "Another device already set a pause. Close this and look at it first." } : awPlan(...v); err = a.err;
      if (a.p) { const at = a.move.map(v => v[0]), nf = at.filter(r => !isFx(fx[r - 5])); if (nf.length < at.length) { a.p.nf = nf; G.rvMark(true); settings.revSets.aw = { b: a.p.b, w: a.p.ret || a.p.f }; }
        settings.away = [...G.awayL(), a.p]; const wk = awSets(a.p.w, a.p.f - a.p.w); if (Object.keys(wk).length) a.p.wk = wk; awWrite(a.move, a.add, dN(a.p.from) + 4, a.last + 4, null, st); } }
    if (err) { say(err); if (p && b.dataset.pt === "awoff" && !G.awayL().includes(p)) { b.remove(); G.setSync(); go(); } return; } G.setSync(); awBusy = false; G.haptic && G.haptic("ok"); $("ptsheet").classList.remove("on"); go();
  }

  // AF55 (App Feature Evidence 7.3-7.5): adults who switch it on, never in calm mode or under 18. Arm, thigh and calf only
  // (chest girth mixes tissues); real change 1.0 / 1.5 / 1.0 cm; the first comparison from week 6 (early swelling); sets
  // shown beside the tape, never as the cause; nothing changes sets or volume.
  const SITES = [[/arm|bicep|tricep/i, "Arm", ["Biceps", "Triceps"], 1], [/thigh|quad|hamstring/i, "Thigh", ["Quads", "Hamstrings"], 1.5], [/calf|calves/i, "Calf", ["Calves"], 1]];
  const weekSets = (w, gs) => G.rows.filter(x => x.week === w && G.loggedSets(x)).reduce((a, x) => { const c = credOf(x.plain); return a + (c ? G.loggedSets(x) * Math.max(...gs.map(g => pbGcred(c, g))) : 0); }, 0);
  function tapeCard() {
    if (calmMode() || u18()) return "";
    const T = G.tapeRows().filter(t => G.tMean(t) != null);
    if (!settings.ptTape) return T.length ? `<section class="card" id="pttape" data-needs="body adult"><h2>Tape trend and sets</h2><p class="sub">Shows your arm, thigh and calf tape over the block, next to the weekly sets for that muscle. Off until you switch it on.</p><div class="ptrow"><button type="button" class="btn alt" data-pt="tape" data-v="1">Switch on</button></div></section>` : "";
    const rowsH = [];
    SITES.forEach(([re, lab, gs, mdc]) => {
      const sites = [...new Set(T.filter(t => re.test(t.site) && !/flex/i.test(t.site)).map(t => t.site))];   // relaxed only (7.3)
      sites.forEach(site => {
        const r = T.filter(t => t.site === site).sort((a, b) => a.week - b.week); if (!r.length) return;
        const a = r[0], z = r[r.length - 1], d = G.tMean(z) - G.tMean(a), ws = []; for (let w = Math.max(1, a.week); w <= z.week; w++) ws.push(weekSets(w, gs));
        const avg = ws.length ? ws.reduce((p, q) => p + q, 0) / ws.length : 0;
        const bw = t => t.date ? G.bwAt(G.dailyIndexFor(new Date(t.date + "T00:00:00"))) : null, b0 = bw(a), b1 = bw(z), fat = b0 && b1 && Math.abs(b1 - b0) / b0 >= 0.01 ? ` Your bodyweight changed by ${fmtKg(r1(100 * Math.abs(b1 - b0) / b0))}% in this time, so part of it may be fat or water.` : "";
        const read = r.length < 2 || a === z ? "One reading so far." : z.week < 6 ? "The first comparison is from week 6: early weeks show swelling from new training, not growth." : Math.abs(d) >= mdc ? `${d > 0 ? "+" : "−"}${fmtKg(Math.abs(d))} cm: a real change (${fmtKg(mdc)} cm or more).` : `${d >= 0 ? "+" : "−"}${fmtKg(Math.abs(d))} cm: within normal measuring spread.`;
        const readF = /cm:/.test(read) ? read + fat : read;
        rowsH.push(`<tr><td><b>${esc(site)}</b><br><span class="hint">${esc(readF)}</span></td><td>${fmtKg(G.tMean(a))} → ${fmtKg(G.tMean(z))}</td><td>${fmtKg(r1(avg))}<br><span class="hint">${esc(andJ(gs.map(g => g.toLowerCase())))}</span></td></tr>`);
      });
    });
    return `<section class="card" id="pttape" data-needs="body adult"><h2>Tape trend and sets</h2><p class="sub">Your tape trend and your sets. One tape cannot show which sets caused a change: growth differs along a muscle, and sleep, food and bodyweight change too.</p>
      ${rowsH.length ? `<table class="pttab"><tr><th>Site</th><th>First → latest, cm</th><th>Sets a week</th></tr>${rowsH.join("")}</table>` : `<p class="sub" style="margin-top:8px">No arm, thigh or calf readings yet. Measure in the morning, relaxed, at least 48 hours after training that muscle.</p>`}
      <p class="hint">Chest and waist are left out: they mix muscle, fat and breathing. Flexed readings are left out too. <button type="button" class="linkbtn ptlk" data-pt="tape" data-v="0">Switch off</button></p></section>`;
  }
  // AF153 (App Feature Evidence 6.1-6.3, 6.8): Mobility goal only. 3 self-run tests, best of 3; baseline = the mean of the
  // test days in the first 7 days; then 1 test day every 4 weeks (entry locked between, so nobody chases noise). Real
  // change: knee-to-wall 2 cm, toe-touch 5 cm, back-scratch 3 cm. A fall inside the band shows as "no change". Never read
  // as an injury or health sign.
  const MOB = [["kL", "Knee to wall, left", 2, "Face a wall, foot flat, knee over the toes. Slide the foot back until the knee only just touches the wall with the heel down. Toe-to-wall distance in cm."],
    ["kR", "Knee to wall, right", 2, ""],
    ["toe", "Toe-touch reach", 5, "Stand tall, knees straight, reach down slowly. cm past your toes (a minus number if you stop short)."],
    ["sL", "Back reach, left hand down", 3, "One hand over the shoulder, the other up the back. Gap between fingertips in cm, as a minus number; overlap as a plus number."],
    ["sR", "Back reach, right hand down", 3, ""]];
  let mobOpen = false;
  function mobCard() {
    if (!hasGoal("mobility")) return "";
    const E = (settings.ptMob || []).slice().sort((a, b) => a.d < b.d ? -1 : 1), t = isoDay(today0()), dd = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / dayMs);
    const base = E.filter(e => dd(E[0].d, e.d) < 7), late = E.filter(e => dd(E[0].d, e.d) >= 7), last = E[E.length - 1];
    const today = last && last.d === t, open = !E.length || (dd(E[0].d, t) < 7 && base.length < 2 && !today) || (last && dd(last.d, t) >= 28);
    const next = !E.length ? 0 : dd(E[0].d, t) < 7 && base.length < 2 ? 0 : 28 - dd(last.d, t);
    const mean = (L, k) => { const v = L.map(e => e[k]).filter(v => v != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const L = late[late.length - 1];
    const rowsH = MOB.map(([k, n, mdc]) => { const b = mean(base, k), z = L ? L[k] : null; if (b == null) return "";
      const d = z == null ? null : z - b, w = d == null ? "" : d >= mdc ? `+${fmtKg(r1(d))} cm, real change` : d <= -mdc ? `${fmtKg(r1(d))} cm` : "no change";
      return `<tr><td>${n}</td><td>${fmtKg(r1(b))}</td><td>${z == null ? "–" : fmtKg(z)}</td><td>${w || "–"}</td></tr>`; }).join("");
    return `<section class="card" id="ptmob"><h2>Mobility checks</h2><p class="sub">3 short tests every 4 weeks, to see if your range is changing. Same time of day, before training, no stretching in the 30 min before. Two warm-up tries, then enter your best of 3.</p>
      ${rowsH ? `<table class="pttab"><tr><th>Test</th><th>Start</th><th>Latest</th><th>Change</th></tr>${rowsH}</table><p class="hint">Start = the mean of your test days in week 1. A change counts as real at 2 cm (knee to wall), 5 cm (toe-touch) or 3 cm (back reach); smaller changes are measuring noise.</p>` : ""}
      ${open ? mobOpen ? `<div class="ptin">${MOB.map(([k, n, , how]) => `<label for="ptm${k}">${n}${how ? `<br><span class="hint">${how}</span>` : ""}</label><input id="ptm${k}" inputmode="decimal" autocomplete="off">`).join("")}</div>
        <div class="ptrow"><button type="button" class="btn" data-pt="mobsave">Save today's tests</button><button type="button" class="btn alt" data-pt="mob0">Cancel</button></div><div class="hint" id="ptmmsg" aria-live="polite"></div>`
        : `<div class="ptrow"><button type="button" class="btn" data-pt="mob1">${!E.length ? "Do the first tests" : base.length < 2 && dd(E[0].d, t) < 7 ? "Do the second start test" : "Do this month's tests"}</button></div>${!E.length ? `<p class="hint">Do the tests on 2 days in your first week; the app uses the mean as your start.</p>` : ""}`
        : `<p class="hint">${today ? "Saved for today." : ""} Next tests in ${plural(Math.max(1, next), "day")}. Testing more often only measures noise.</p>`}</section>`;
  }

  function click(b) {
    const a = b.dataset.pt, pb = G.pb;
    if (a === "tpl" && pb) { const t = TPL.find(t => t[0] === b.dataset.k); if (!t) return; pb.o = Object.assign(pb.o, { tpl: "", tid: t[0], spec: "none", rot: "keep" }, t[3]); G.haptic && G.haptic("tap"); return buildNow(); }   // a ready plan is even: no specialisation or rotation left over from an earlier build
    if (a === "tploff" && pb) { pb.o.tpl = ""; pb.o.tid = ""; return buildNow(); }
    if (a === "lightgo") return lightLog(b);
    if (a === "sp") { spLift = b.dataset.n; return go(); }
    if (a === "fin") { settings.ptFin = b.dataset.v === "1"; save(); return go(); }
    if (a === "finhide") { const h = ls.get("gl.ptDay", {}); h.fin = isoDay(today0()); ls.set("gl.ptDay", h); return go(); }
    if (a === "hold") { if (hold) { clearInterval(hold.t); hold = null; return go(); } hold = { k: b.dataset.k, left: 60 }; hold.t = setInterval(holdTick, 1000); G.haptic && G.haptic("tap"); return go(); }
    if (a === "ww") { const x = G.rows.find(y => String(y.r) === b.dataset.r && y.plain === b.dataset.n); if (x) wwOpen(x); return; }
    if (a === "wwq") { wwQ = +b.dataset.v; b.parentElement.querySelectorAll("button").forEach(c => { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); }); const u = document.querySelector("[data-pt=wwuse]"); if (u) { u.dataset.pt = "wwgo"; u.textContent = "Work it out"; } return; }
    if (a === "wwgo") return wwCalc();
    if (a === "wwuse") { settings.ptWW = Object.assign({}, settings.ptWW, { [G.mk(wwX)]: +b.dataset.w }); save(); $("ptsheet")?.classList.remove("on"); return go(); }
    if (a === "aw") return awOpen();
    if (a === "awgo" || a === "awoff") return awDo(b);
    if (a === "close") return $("ptsheet")?.classList.remove("on");
    if (a === "lgot") { const L = ls.get("gl.ptLearn", { seen: [] }); if (!L.seen.includes(L.k)) L.seen.push(L.k); L.hide = 1; ls.set("gl.ptLearn", L); return go(); }
    if (a === "loff") { settings.ptLearnOff = true; save(); return go(); }
    if (a === "tape") { settings.ptTape = b.dataset.v === "1"; save(); return go(); }
    if (a === "mob1" || a === "mob0") { mobOpen = a === "mob1"; return go(); }
    if (a === "mobsave") {
      const e = { d: isoDay(today0()) }; MOB.forEach(([k]) => { const v = num(($("ptm" + k) || {}).value); if (v != null && Math.abs(v) < 100) e[k] = v; });
      if (Object.keys(e).length < 2) { const m = $("ptmmsg"); if (m) m.textContent = "Enter at least one test result, in cm."; return; }
      settings.ptMob = [...(settings.ptMob || []).filter(x => x.d !== e.d), e]; save(); mobOpen = false; return go();
    }
  }
  document.addEventListener("input", ev => { if (/^ptaw/.test(ev.target.id)) return awShow(); if (ev.target.closest("#ptsheet")) { const b = document.querySelector("[data-pt=wwuse]"); if (b) { b.dataset.pt = "wwgo"; b.textContent = "Work it out"; } } });

  /* Two devices can save a set on the same lift within a second. Each reads the row before the other has written, and a write holds
     the whole row, so the last one goes over the first. So a moment after a set is in the sheet, its row is read again in the
     background. A set of this phone that is gone, because the other device wrote from its older copy, goes to a free place. What
     the person cleared or changed on the other device stays so: nobody can read, change and save a set there before the check.
     Later than LOG_LATE it could be on purpose, so nothing is put back then (the phone slept). */
  const LOG_LATE = 2e4, logs = new Map(), txt = v => String(v ?? "").replace(/^'/, ""), toks = v => txt(v).split(/\s+/).filter(Boolean);
  const slotsOf = (v, r) => { const V = Array.from(v, txt); return G.parseRow(V, r - 5).s.map(z => ({ ...z, load: z.reps && (z.load || V[7] || "") })); };
  // the sheet can show a number in another form ("2.0", or 61 for 61.235): the phone's own number, rounded to the decimals that are shown, is the same one
  const sameNum = (mine, shown) => { if (mine === shown) return true; const p = num(mine), q = num(shown), n = /^\d+(?:[.,](\d+))?$/.exec(shown); if (!n || !/^\d+([.,]\d+)?$/.test(mine)) return false;
    const f = 10 ** (n[1] || "").length; return Math.abs(p - q) < 0.005 || Math.abs(Math.round((p + 1e-9) * f) / f - q) < 1e-9; };
  const same = (mine, shown) => ["reps", "rir", "load"].every(c => sameNum(mine[c], shown[c])), exact = (a, c) => a.reps === c.reps && a.rir === c.rir && num(a.load) === num(c.load);
  // sets that were put back once. Never a second time: a form that sameNum does not know must not fill the row
  const putBack = new Set(), backKey = (r, z) => [G.cvSid(), r, z.reps, z.rir, num(z.load)].join("|"), marked = e => (e?.back || []).forEach(k => putBack.add(k));
  // after each write of a row's sets. b: the row before this phone's changes, o: as this phone wrote it, h: older values this phone had in each place
  function logSent(q, r, ms) {
    const O = Array.from(q.u.v || [], txt), was = slotsOf(O, r); let e = logs.get(r); marked(e);
    for (const w of q.data) { const g = G.RANGE1.exec(w.range || ""); if (g && g[1] === "Log" && +g[3] === r) w.values[0].forEach((v, j) => { if (v != null) O[G.colIdx(g[2]) + j] = txt(v); }); }
    const o = slotsOf(O, r);
    if (!e || e.sid !== G.cvSid() || performance.now() - e.at > LOG_LATE) { if (e) clearTimeout(e.t); e = { sid: G.cvSid(), b: was, h: was.map(z => z.reps === "" ? [] : [z]) }; logs.set(r, e); }
    else was.forEach((z, k) => { const p = e.o[k]; if (z.reps !== "" && !same(p, z)) { e.b[k] = z; e.h[k] = [z]; } else if (p.reps !== "" && !exact(p, o[k])) e.h[k].push(p); });   // a set taken in from the other device is not this phone's change
    Object.assign(e, { o, n: q.k?.["Log!" + r], back: null, at: performance.now(), d: Math.min(8000, 1500 + 2 * ms) }); logWait(r, e);
  }
  const logWait = (r, e) => { clearTimeout(e.t); e.t = setTimeout(() => logCheck(r, e).catch(() => { if (logs.get(r) === e) logWait(r, e); }), e.d); };
  /* j = Google's answer to the write of q, with the values of the row as they were at the write. Another lift's name there = the write went over
     that lift. True: q stays in the queue and is sent again to its own row. The other lift gets back what this phone knew of it (log = the phone's copy
     before the write). q.nm = the name that logPlace read and let pass (a name that was emptied). No name at all is an empty row, or an answer without
     values: the write goes once more, and the second time it counts as before this check (noName), so it can never repeat for ever. */
  let noName = 0;
  function logHit(q, r, j, log, queue) {
    const v = i => j?.responses?.[i]?.updatedData?.values?.[0] || [], name = l => G.keyJoin([0, 1, 2].map(c => (l || [])[c])), n = q.data.length, id = "Log!" + r, key = q.k?.[id], now = name(v(n));
    if (!j?.responses?.[n]?.updatedData || !key || now === key || now === q.nm || !queue.includes(q) || (q.hit = (q.hit || 0) + 1) > 5) return false;
    if (now === "||" && (noName || q.hit > 1)) { noName = 1; return false; }
    const own = q.pl != null && j.responses[n + 1] && String(v(n + 1)[0] ?? "") !== q.pl ? [q.u.v] : log.filter(l => name(l) === now), fix = [];   // fix: [column, what this write put there, what was there]
    if (own.length === 1) q.data.forEach((w, i) => { const c = G.colIdx(G.RANGE1.exec(w.range)[2]); w.values[0].forEach((x, k) => x != null && fix.push([c + k, txt(v(i)[k]), txt(own[0][c + k])])); });
    if (fix.some(f => f[1] !== f[2])) { const b = { fix, t: Date.now(), st: q.st, bn: q.bn, k: { [id]: now }, id: G.qid(), u: { ...q.u, r, v: own[0] } }; fixData(b, r, () => true); queue.unshift(b); }
    return true;
  }
  const fixData = (b, r, ok) => { const vs = Array(41).fill(null); b.fix.forEach(([c, w, o]) => { if (o !== w && ok(c, o)) vs[c - 7] = o && c > 33 ? "'" + o : G.textSafe(o); }); b.data = [{ range: `Log!H${r}:AV${r}`, values: [vs] }]; };
  // just before those values go back: only where the row still holds what the wrong write put there, and a set only as a whole and with the
  // same time in the row. So nothing that another device wrote later goes away. The load and the time stay when they can belong to a set of the other device
  function logFix(b, T) {
    const set = c => c > 7 && c < 18 ? (c - 8) >> 1 : c > 28 && c < 44 ? (c - 29) % 5 : -c, not = new Set(b.fix.filter(([c, w]) => txt(T[c]) !== w).map(f => set(f[0]))), at = b.fix.find(f => f[0] === 47), k = [0, 1, 2, 3, 4];
    if (at && ![at[1], at[2]].includes(txt(T[47]))) k.forEach(i => not.add(i));
    fixData(b, +/\d+/.exec(b.data[0].range), (c, o) => !not.has(set(c)) && (c !== 47 && c !== 7 || o || !k.some(i => not.has(i))));
  }
  // T = the row in the sheet, failAt = when a write last could not go. For each place: 1 = this phone's new set is gone, 2 = this phone's change was put back to an older value
  function logLost(r, T, failAt = 0) {
    const e = logs.get(r), out = []; if (!e || e.sid !== G.cvSid() || failAt > e.at || performance.now() - e.at > LOG_LATE) return out;
    if (e.n && G.stripTags(e.n) !== G.stripTags(G.keyJoin(T.slice(0, 3)))) return out;   // another lift has the row now
    const t = slotsOf(T, r), used = t.map((z, k) => same(e.o[k], z)), found = used.slice(), old = k => e.h[k].some(z => same(z, t[k]));
    e.o.forEach((z, k) => { if (found[k] || z.reps === "") return; const j = t.findIndex((y, i) => !used[i] && y.reps !== "" && same(z, y)); if (j >= 0) used[j] = found[k] = true; });
    const other = t.some((z, k) => !used[k] && z.reps !== "" && !old(k));   // a set that only the other device can have written
    e.o.forEach((z, k) => { if (found[k] || exact(z, e.b[k]) || putBack.has(backKey(r, z))) return;
      if (t[k].reps !== "" && !used[k] && old(k)) out[k] = 2;
      else if (e.b[k].reps === "" && /^\d+$/.test(z.reps) && /^\d*$/.test(t[k].reps) && other) out[k] = 1; });   // an empty place and no new set: it was cleared on purpose
    e.back = e.o.filter((_, k) => out[k]).map(z => backKey(r, z)); return out;
  }
  async function logCheck(r, e) {
    const mine = () => logs.get(r) === e && e.sid === G.cvSid() && !G.noWrite() && performance.now() - e.at < LOG_LATE;
    if (!mine()) { if (logs.get(r) === e) logs.delete(r); return; } if (G.logBusy(r)) return logWait(r, e);
    const [v] = await G.getRanges([`Log!A${r}:AV${r}`], 10000), T = Array.from((v || [])[0] || [], txt); if (!mine()) return; if (G.logBusy(r)) return logWait(r, e);
    const key = l => G.keyJoin((l || []).slice(0, 3)), x = G.rows.find(y => y.r === r), L = logLost(r, T);
    logs.delete(r); if (!x || !L.length || key(T) !== key(G.D.log[r - 5])) return; marked(e);
    // the row goes to the queue as if this phone had logged its set in an empty place: logPlace reads the row and gives the set, with its flag, a free place, or says that all are used
    while (T.length < 48) T.push(""); const y = G.parseRow(T, r - 5), s = slotsOf(T, r), lost = f => L[f.split("#")[1] - 1] === 1;
    L.forEach((how, k) => { s[k] = { ...e.o[k] }; if (how === 1) for (const c of [8 + 2 * k, 9 + 2 * k, 29 + k, 34 + k, 39 + k]) T[c] = ""; });
    const flag = [...toks(T[18]).filter(f => !lost(f)), ...toks(x.flag).filter(lost)].join(" ");
    G.D.log[r - 5] = T; Object.assign(x, { s, flag, notes: y.notes, at: y.at || x.at, vr: y.vr, ex: y.ex }); if (await G.writeLog(x, "all")) G.bothKept(x, 1);
  }
  const GROW_ROWS = 1000, GROW_MAX = 5000;
  async function growFor(data) {
    try {
      const m = await G.api("GET", "?fields=sheets.properties(sheetId,title,gridProperties)", null, 20000), need = {};
      for (const w of data || []) { const g = /^(?:'((?:[^']|'')+)'|([^!]+))!([A-Z]+)(\d+)/.exec(w.range || ""); if (!g) continue;
        const t = (g[1] || g[2]).replace(/''/g, "'"), vs = w.values || [], o = need[t] || (need[t] = { r: 0, c: 0 });
        o.r = Math.max(o.r, +g[4] + Math.max(1, vs.length) - 1); o.c = Math.max(o.c, G.colIdx(g[3]) + Math.max(1, ...vs.map(v => (v || []).length))); }
      const reqs = [];
      for (const t in need) { const p = (m.sheets || []).find(z => z.properties.title === t)?.properties; if (!p) return false;
        const r = need[t].r - p.gridProperties.rowCount, c = need[t].c - p.gridProperties.columnCount; if (r > GROW_MAX || c > 100) return false;
        if (r > 0) reqs.push({ appendDimension: { sheetId: p.sheetId, dimension: "ROWS", length: r + GROW_ROWS } });
        if (c > 0) reqs.push({ appendDimension: { sheetId: p.sheetId, dimension: "COLUMNS", length: c } }); }
      if (!reqs.length) return false;
      await G.api("POST", ":batchUpdate", { requests: reqs }, 20000); G.newGrid(); return true;
    } catch (_) { return null; }
  }
  return { growFor, goneQ, takenQ, logSent, logHit, logFix, logLost, fix, click, light, block, tpl: () => G.pb ? tplCard() : "", bq: () => G.pb ? bq() : "", tools: () => plateCard() + extrasCard(), end, ww: wwBtn, learn, aw: awLine, awTop, oldBlock, blkShow, addPlace, libPlace, unAdd, awPlace, awBack, awLate, body: () => tapeCard() + mobCard() };
};
