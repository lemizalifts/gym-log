/* Gym Nut: Progress parts that the first screen does not need (21 Dec, app.js was at its 345 KB size budget).
   The powerlifting section (plView and its cards) and the 14 review cards under the Sunday review (riCards).
   app.js loads this file the first time Progress opens (progLoad), not at app start, and passes
   its own names in G: constants and functions as they are, and app.js `let` values as getters (G.D, G.rows, G.plLift ...),
   so a value app.js changes later is read fresh. Write new Progress code here only if it uses no new app.js name,
   or add that name to progLoad in app.js. */
window.GN_PROG_V = "1.382.0";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_PROG = G => {
"use strict";
const { can, CV, noMax, minReps, plTop, BENCH_TNG, STR_WAVE, lbv, lbNum, plNext, strDay, strOfWeek, strSets, strShown, COMP_LV, bwKg, wAvg, DAYI, dayOff, wkDayNames, illDay, heldDay, offWhy, skipped, attGuard, attWd, attD0, attOwn, addD, dIndexOf, render, saveSettings, weekCodes, hiddenF, gyms, runOff, streaks, PAINLOC, PL_KEYS, PL_NAME, PL_STYLE, RV, RV_MF, baseStat, benchUnpaused, bodySVG, bwAt, calmMode, cardioPlan, coach, colIdx, compGem, compLadder, compPlace, dailyIndexFor, dateForIndex, dayMs, dayRows, deloadSug, dval, esc, fmtKg, goalMode, isDl, isPR, isoDay, liftTrend, loggedSets, ls, nice, nightH, num, plAtt, plCfg, plData, plEase, plFatigue, plForecast, plGoal, plKg, plLoadFor, plMeet, plN25, plPeak, plStyleK, plThisWk, plUp25, platesFor, prevDone, r7Support, reviewGroups, riI0, rv, rvEndIdx, rvMission, rvMissionNow, rvCounts, rvOk, rvVolOk, rvShow, rvmIcon, settings, soreFields, stdF, tMean, tapWord, tapeRows, tapeOk, tapeChange, tgt, today0, u18, wUnit } = G;
const plOdds = (w, e) => Math.max(2, Math.min(99, Math.round(100 / (1 + Math.exp((w / e * 100 - 100.8) / 2.1)))));
const PL_WU = [[0, 8, 24], [0.38, 5, 20], [0.55, 3, 16], [0.7, 2, 12], [0.82, 1, 8], [0.91, 1, 4]];
function plWuLadder(op) { return PL_WU.map(([f, r, at], i) => ({ w: i ? Math.max(25, plN25(op * f)) : 20, r, at })).filter((x, i, a) => !i || x.w < op && x.w > a[i - 1].w).concat([{ w: op, r: 1, at: 0, op: 1 }]); }
/* points */
const PL_DOTS = { m: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.0000010930], f: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706] };
const PL_WILKS = { m: [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-06, -1.291e-08], f: [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 4.731582e-05, -9.054e-08] };
const PL_GL = { m: [1199.72839, 1025.18162, 0.00921], f: [610.32796, 1045.59282, 0.03048] };   // classic (raw / sleeves)
const plPoly = (c, x) => c.reduce((a, k, i) => a + k * x ** i, 0), plClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plDotsK = (sx, bw) => 500 / plPoly(PL_DOTS[sx], plClamp(bw, 40, sx === "m" ? 210 : 150));
const plWilksK = (sx, bw) => 500 / plPoly(PL_WILKS[sx], sx === "m" ? plClamp(bw, 40, 201.9) : plClamp(bw, 26.51, 154.53));
const plGlK = (sx, bw) => { const [A, Bc, C] = PL_GL[sx]; return 100 / (A - Bc * Math.exp(-C * bw)); };
/* ===== D37 (Kyle 18 Dec 23:12: D30 v2 "Yes, build all 14"): 14 review cards under the Sunday review, phone and PC, from real data.
   RI1 week report, RI2 next week's loads (coach()), RI3 recovery trend (own normal = baseStat band), RI4 food week, RI5 planned
   sessions done (reason kept in settings.rvMiss; never a count of misses), RI6 pain check (log pain flags + Worst joint pain), RI7 deload check (the R7 signs, not a
   made-up score), RI8 goal progress (SBD goals + meet), RI9 block progress, RI10 focus for next week (settings.rvFocus, shown on Today),
   RI11 cardio week, RI12 photo and tape compare, RI13 month review (last Sunday of the month), RI14 past reviews. A card with no data
   says so in one plain line. */
const RI_WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const riCard = (k, t, sub, body, needs = "") => `<section class="card rix" data-ri="${k}" ${needs}><h2>${t}</h2>${sub ? `<p class="ris">${sub}</p>` : ""}${body}</section>`;
const riSign = (v, d = 1) => v == null || !isFinite(v) ? "" : (v > 0 ? "+" : v < 0 ? "−" : "") + (Math.round(Math.abs(v) * 10 ** d) / 10 ** d).toLocaleString("en-GB");
const riNf = v => v == null ? "–" : Math.round(v).toLocaleString("en-GB");
function riBars(a, b, lab) {
  const m = Math.max(1, ...a, ...(b || []));
  return `<svg viewBox="0 0 300 120" class="rich" role="img" aria-label="Bar chart">${a.map((x, i) => `${b ? `<rect x="${12 + i * 42}" y="${100 - 80 * b[i] / m}" width="14" height="${80 * b[i] / m}" class="rib"/>` : ""}<rect x="${28 + i * 42}" y="${100 - 80 * x / m}" width="14" height="${80 * x / m}" class="ria"/><text x="${28 + i * 42}" y="115" font-size="10" text-anchor="middle">${lab[i]}</text>`).join("")}</svg>`;
}
function riLine(ys, band, lab, unit) {
  const v = ys.filter(y => y != null); if (!v.length) return `<p class="rif">No readings this week.</p>`;
  const all = v.concat(band ? [band[0], band[1]] : []), mn = Math.min(...all), mx = Math.max(...all), pad = (mx - mn) * 0.15 || 1, lo = mn - pad, hi = mx + pad;
  const Y = y => 100 - (y - lo) / (hi - lo) * 85, X = i => 20 + i * (280 / Math.max(1, ys.length - 1));
  const pts = ys.map((y, i) => y == null ? null : [X(i), Y(y)]).filter(Boolean);
  return `<svg viewBox="0 0 310 120" class="rich" role="img" aria-label="Line chart">${band ? `<rect x="14" y="${Y(band[1])}" width="290" height="${Math.max(1, Y(band[0]) - Y(band[1]))}" class="riband"/>` : ""}<polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" class="rilin" stroke-width="2.5"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" class="ridot"/>`).join("")}${lab.map((l, i) => `<text x="${X(i)}" y="116" font-size="10" text-anchor="middle">${l}</text>`).join("")}${band ? `<text x="304" y="${Y(band[1]) - 3}" font-size="10" text-anchor="end" class="rimt">your normal${unit ? " · " + unit : ""}</text>` : ""}</svg>`;
}
const riRing = (p, t, s) => `<div class="riring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" class="ritrk" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" class="rilin" stroke-width="7" stroke-dasharray="${163.4 * Math.max(0, Math.min(1, p))} 200" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="14" font-weight="700">${Math.round(Math.min(1, p) * 100)}%</text></svg><b>${t}</b><span>${s}</span></div>`;
const riKpi = list => `<div class="rikpi">${list.map(([a, b, c, cl]) => `<div><span>${a}</span><b>${b}</b>${c ? `<i class="${cl || ""}">${c}</i>` : ""}</div>`).join("")}</div>`;
const RI_DAYS = ["D1", "D2", "D3", "D4", "D5", "D6"];
function riWeekStats(w) {
  const ds = RI_DAYS.filter(d => dayRows(w, d).length && !skipped(w, d)), wr = G.rows.filter(x => x.week === w), per = [0, 0, 0, 0, 0, 0, 0];
  ds.forEach(d => { per[dayOff(d, w)] += dayRows(w, d).reduce((a, x) => a + (num(x.hard) || 0), 0); });
  return { n: ds.length, done: ds.filter(d => dayRows(w, d).some(loggedSets)).length, hard: wr.reduce((a, x) => a + (num(x.hard) || 0), 0), pr: wr.filter(x => loggedSets(x) && isPR(x)).length, per, bw: num(rv(w, RV.bw)) };
}
/* Patterns P2-P6 (Attendance and Nudges 5.2). Each must pass in the whole record and in both blocks of the guard (attGuard). */
const hm = m => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
// P2 steady start time: 80%+ of done sessions start inside one 2-hour window, 20+ timed sessions (8+ in each block)
function attP2(Gd) { if (!Gd || !Gd.ok) return null;
  const win = (L, need) => { const m = L.filter(x => x.done && x.m != null).map(x => x.m).sort((a, b) => a - b); if (m.length < need) return null; let best = null;
    for (const a of m) { const d = m.filter(v => v >= a && v <= a + 120).length; if (!best || d > best.d) best = { a, d, n: m.length }; } return best && best.d / best.n >= 0.8 ? best : null; };
  const all = win(Gd.P, 20); if (!all || !Gd.segs.every(L => { const b = win(L, 8); return b && Math.abs(b.a - all.a) <= 60; })) return null;
  return { a: hm(all.a), b: hm(all.a + 120), d: all.d, n: all.n }; }
// P3 quick comeback: after an open planned day, a session within 2 days on 80%+ of 8+ occasions (4+ in each block)
function attP3(Gd) { if (!Gd || !Gd.ok) return null;
  const occ = L => { const o = []; L.forEach((x, j) => { if (!x.done && (j === 0 || L[j - 1].done) && x.k + 2 < settings.att.s.length) { const nx = L.slice(j + 1).find(y => y.done); o.push(!!nx && nx.k - x.k <= 2); } }); return o; };
  const ok = (o, need) => o.length >= need && o.filter(Boolean).length / o.length >= 0.8, all = occ(Gd.P);
  return ok(all, 8) && Gd.segs.every(L => ok(occ(L), 4)) ? { d: all.filter(Boolean).length, n: all.length } : null; }
// P4 short sessions grow: of 6+ short sessions (Daily H "Y" on a planned day), 50%+ ran the full plan or past 45 minutes. Shown only
// once the guard passes, but tested on this block's log alone: the session clock (gl.sess) starts again with each block.
function attP4(Gd) { if (!Gd || !Gd.ok) return null; const sess = ls.get("gl.sess", {}) || {}; let n = 0, d = 0;
  for (const x of [...new Set(G.rows.filter(y => y.week >= 1).map(y => y.week + "|" + y.day))]) { const [w, c] = x.split("|"), rs = dayRows(+w, c); if (!rs.some(loggedSets)) continue;
    const i = Math.min(...rs.filter(loggedSets).map(y => dIndexOf(y))); if (!/^y/i.test(String(dval(i, "H")))) continue; n++;
    const m = sess[x], full = rs.every(y => loggedSets(y) >= y.sets), long = m && m.end && m.start && (m.end - m.start) / 60000 > 45; if (full || long) d++; }
  return n >= 6 && d / n >= 0.5 ? { d, n } : null; }
// P6 own-behaviour link: planned days after 7+ hours in bed (Daily AB: typed, or filled by a sleep import; hidden when the person hides the box) against the rest, 15+ points higher, 8+ in each group
function attP6(Gd) { if (!Gd || !Gd.ok || hiddenF("AB")) return null; const d0 = attD0(settings.att), t = (L, need) => { const A = [], B = [];
    L.forEach(x => { const v = num(dval(dailyIndexFor(addD(d0, x.k)), "AB")); if (v == null) return; (v >= 7 ? A : B).push(x.done); });
    if (A.length < need || B.length < need) return null; const ra = A.filter(Boolean).length / A.length, rb = B.filter(Boolean).length / B.length; return ra - rb >= 0.15 ? { d: A.filter(Boolean).length, n: A.length } : null; };
  const all = t(Gd.P, 8); return all && Gd.segs.every(L => t(L, 4)) ? all : null; }
function riCards(w) {
  if (!G.D || w < 1) return [];
  const out = [], t0 = dailyIndexFor(today0()), i0 = riI0(w), dayIs = k => i0 + k, past = k => dayIs(k) <= t0, RI_WD = wkDayNames();   // the block week starts on their first session day
  const safe = (k, f) => { try { const h = f(); if (h) out.push(h); } catch (e) { console.warn("review card " + k, e); } };
  // RI1 week report
  safe(1, () => { const a = riWeekStats(w), b = w > 1 ? riWeekStats(w - 1) : null, d = (x, y) => b ? (x === y ? "same" : riSign(x - y, 0)) : "";
    return riCard(1, "Week report", b ? `Week ${w} against week ${w - 1}.` : `Week ${w}.`, riKpi([["Sessions", `${a.done} of ${a.n}`, d(a.done, b?.done), a.done >= (b?.done ?? 0) ? "up" : "dn"], ["Hard sets", riNf(a.hard), d(a.hard, b?.hard), ""], ["New bests", a.pr, d(a.pr, b?.pr), a.pr > (b?.pr ?? 0) ? "up" : ""], ...(calmMode() ? [] : [["Body weight", a.bw != null ? fmtKg(a.bw) + " kg" : "–", b && a.bw != null && b.bw != null ? riSign(a.bw - b.bw) + " kg" : "", ""]])])
      + riBars(a.per, b ? b.per : null, RI_WD.map(x => x[0])) + `<p class="rif">${b ? "Orange bars are hard sets this week. Grey bars are last week." : "Orange bars are hard sets this week."}</p>`); });
  // RI2 next week's loads
  safe(2, () => { const seen = new Set(), list = [];
    for (const d of RI_DAYS) for (const x of dayRows(w + 1, d)) { if (seen.has(x.plain)) continue; seen.add(x.plain); const p = prevDone(x); if (!p) continue; const c = coach(x); if (!c || c.none || c.load == null) continue;
      const f = p.s.find(z => z.reps !== ""), ld = (y, v) => wUnit() === "lb" ? loadT(mk(y), v) : fmtKg(v), was = `${ld(p, num(p.load))} × ${f ? f.reps : "–"}`, nx = `${ld(x, c.load)} × ${c.reps}`; list.push({ n: nice(x.plain), was, nx, why: c.why || "", chg: was !== nx }); }
    if (!list.length) return riCard(2, "Next week's loads", "", `<p class="rif">Next week's loads show here once week ${w + 1} has exercises you have done before.</p>`);
    const ch = list.filter(r => r.chg).length; list.sort((a, b) => b.chg - a.chg);
    return riCard(2, "Next week's loads", `${ch} of ${list.length} exercises change.`, `<table class="ritab"><tr><th>Exercise</th><th>Last time</th><th>Next week</th><th>Why</th></tr>${list.slice(0, 8).map(r => `<tr><td>${esc(r.n)}</td><td>${esc(r.was)}</td><td${r.chg ? ' class="chg"' : ""}>${esc(r.nx)}</td><td>${esc(r.why)}</td></tr>`).join("")}</table>${list.length > 8 ? `<p class="rif">${list.length - 8} more in Plan.</p>` : ""}`); });
  // RI3 recovery trend
  safe(3, () => { const sore = i => { const v = soreFields(i).map(f => num(dval(i, f[0]))).filter(v => v != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const S = [["HRV · ms", i => num(dval(i, "U")), 2, "ms"], ["Resting HR · bpm", i => num(dval(i, "V")), 2, "bpm"], ["Sleep · h", nightH, 0.3, "h"], ["Soreness · 1 to 5", sore, 0.5, ""]].slice(can("wearable") ? 0 : 2);
    let any = false; const parts = S.map(([l, get, floor, u]) => { const ys = RI_WD.map((_, k) => past(k) ? get(dayIs(k)) : null); if (ys.some(v => v != null)) any = true;
      const b = baseStat(Math.min(t0, i0 + 6), get, { floor, need: 7, bad: 1 }), band = b.ready ? [b.centre - b.sd, b.centre + b.sd] : null;
      return `<div><b class="ril">${l}</b>${riLine(ys, band, RI_WD.map(x => x[0]), u)}</div>`; });
    return riCard(3, "Recovery trend", any ? "Each line against your normal (shaded band, from your last 5 weeks)." : "", any ? `<div class="rig2">${parts.join("")}</div>` : `<p class="rif">No ${can("wearable") ? "HRV, resting heart rate, " : ""}sleep or soreness was logged this week.</p>`); });
  // RI4 food week
  safe(4, () => { const kt = calmMode() ? null : num(tgt("Calorie target, now")), pt = num(tgt("Protein target")), K = [], P = []; let kOk = 0, pOk = 0;
    for (let k = 0; k < 7; k++) { if (!past(k)) continue; const kc = calmMode() ? null : num(dval(dayIs(k), "K")), pr = num(dval(dayIs(k), "L")); if (kc != null) { K.push(kc); if (kt && Math.abs(kc - kt) <= kt * 0.1) kOk++; } if (pr != null) { P.push(pr); if (pt && pr >= pt * 0.9) pOk++; } }
    if (!K.length && !P.length) return riCard(4, "Food week", "", `<p class="rif">No food was logged this week.</p>`);
    const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, n = Math.max(K.length, P.length);
    return riCard(4, "Food week", `Days on target out of ${n} logged.${calmMode() ? "" : " Calories count within 10% of the target."} Protein counts at 90% of the target or more.`,
      `${kt || pt ? `<div class="rirings">${kt ? riRing(kOk / Math.max(1, K.length), "Calories", `${kOk} of ${K.length} days`) : ""}${pt ? riRing(pOk / Math.max(1, P.length), "Protein", `${pOk} of ${P.length} days`) : ""}</div>` : ""}`
      + riKpi([...(calmMode() ? [] : [["Average", riNf(av(K)) + " kcal", kt ? "target " + riNf(kt) : ""]]), ["Protein", riNf(av(P)) + " g", pt ? "target " + riNf(pt) : ""], ["Days logged", `${n} of 7`, ""]])); });
  // RI5 planned sessions (Attendance and Nudges 4.3, Conditioning 22.18, Kyle 13 Dec): the week shows how many planned sessions were
  // done, never a count of misses and never the word "missed". An open past day keeps its reason chips (they feed A7); "Not well" and
  // an I feel ill day leave the target, as in the weeks-on-target run. No red: an open day is a plain dashed outline.
  safe(5, () => { const why = settings.rvMiss || {}, any = G.rows.some(x => x.week >= 1 && loggedSets(x)), planned = RI_DAYS.filter(d => dayRows(w, d).length);
    const isDone = d => dayRows(w, d).some(loggedSets), open = !any ? [] : planned.filter(d => past(dayOff(d, w)) && dayIs(dayOff(d, w)) < t0 && !isDone(d) && !isDl(w) && !heldDay(dayIs(dayOff(d, w))) && !skipped(w, d));
    const off = d => !isDone(d) && (offWhy(w, d) || illDay(dayIs(dayOff(d, w))) || heldDay(dayIs(dayOff(d, w)))), n = planned.filter(d => !off(d)).length, done = planned.filter(isDone).length;
    const st = k => { const d = RI_DAYS.find(z => dayOff(z, w) === k); if (!d || !dayRows(w, d).length) return "rest"; if (isDone(d)) return "done"; return open.includes(d) ? "open" : ""; };
    const strip = `<div class="riweek">${RI_WD.map((nm, k) => `<span class="${st(k)}">${nm}</span>`).join("")}</div>`;
    const head = !any ? "Your planned sessions show here once you log the first one." : `${done} of ${n} planned ${n === 1 ? "session" : "sessions"} done this week.`;
    return riCard(5, "Planned sessions", head, open.map((d, i) => { const k = w + "|" + d, nm = String(G.sessNames[d] || d).split(" - ")[0];
      return `<div class="rimiss"><div><b>${RI_WD[dayOff(d, w)]} · ${esc(nm)}</b><span>Not logged.${i ? "" : " Tap what got in the way. It is kept with this week's review."}</span></div><div class="richips">${[["busy", "Busy"], ["tired", "Tired"], ["ill", "Not well"], ["travel", "Travel"], ["other", "Other"]].map(([v, l]) => `<button type="button" data-rimiss="${esc(k)}" data-v="${v}" class="${why[k] === v ? "on" : ""}" aria-pressed="${why[k] === v}">${l}</button>`).join("")}</div></div>`; }).join("") + strip); });
  // RI6 pain check
  safe(6, () => { const hits = [], side = { l: "left", r: "right", b: "both sides" };
    for (const d of RI_DAYS) for (const x of dayRows(w, d)) { const m = String(x.flag || "").match(/\bP(\d+)(?:@([\w-]+))?/); if (!m || +m[1] < 1) continue; const [loc, sd] = (m[2] || "").split("-"); hits.push({ v: +m[1], loc, sd, n: nice(x.plain), day: RI_WD[dayOff(d, w)] }); }
    let jp = null, jd = ""; for (let k = 0; k < 7; k++) { const v = past(k) ? num(dval(dayIs(k), "BF")) : null; if (v != null && v > 0 && (jp == null || v > jp)) { jp = v; jd = RI_WD[k]; } }
    if (!hits.length && jp == null) return riCard(6, "Pain check", "", `<p class="rif">No pain was logged this week.</p>`);
    hits.sort((a, b) => b.v - a.v); const top = hits[0], MAP = { shoulder: "Shoulders", elbow: "Triceps", wrist: "Forearms", neck: "Neck", back: "Lower back", hip: "Glutes", knee: "Quads" }, g = top && MAP[top.loc];
    const fig = g ? `<div class="ribody">${bodySVG(null, { nohit: true, sel: g }).replace(/(<path d="[^"]+" fill=")(?!url\(#gsh)[^"]*(" stroke="var\(--card\)" stroke-width="3"\/>)/g, "$1var(--red)$2")}</div>` : "";
    const head = top ? `${esc(top.loc ? PAINLOC[top.loc] || top.loc : "Pain")}${top.sd ? " (" + side[top.sd] + ")" : ""} · ${top.v} of 10 on ${top.day}` : `Worst joint pain ${jp} of 10 on ${jd}`;
    return riCard(6, "Pain check", `${hits.length ? hits.length + (hits.length === 1 ? " lift" : " lifts") + " had pain logged this week." : "Pain from your evening check-out."}`,
      `<div class="ripain${fig ? "" : " nofig"}">${fig}<div><b>${head}</b><ul>${hits.map(h => `<li>${esc(h.n)} on ${h.day}: pain ${h.v} of 10${h.loc ? ", " + esc((PAINLOC[h.loc] || h.loc).toLowerCase()) + (h.sd ? " " + side[h.sd] : "") : ""}</li>`).join("")}${jp != null && hits.length ? `<li>Worst joint pain at check-out: ${jp} of 10 on ${jd}</li>` : ""}</ul>${hits.some(h => h.v >= 4) ? `<p class="rif">Next time, the coach holds the load on a lift with pain 4 or more, or offers its first alternative.</p>` : ""}</div></div>`); });
  // RI7 deload check (the R7 signs)
  safe(7, () => { const cut = goalMode() === "cut", i = rvEndIdx(w), lifts = liftTrend(w, cut ? 0.05 : 0.025), sup = r7Support(i); let chk = 0; for (let k = i - 13; k <= i; k++) if (k >= 0 && num(dval(k, "AZ")) != null) chk++;
    const s1 = lifts.length >= 2, s2 = sup >= 7, met = s1 + s2, sug = deloadSug(w), nxt = [...Array(Math.max(0, ...G.rows.map(x => x.week)))].map((_, k) => k + 1).filter(v => v > w && isDl(v))[0];
    const arc = met / 2, ang = Math.PI * (1 - arc), ex = 100 + 80 * Math.cos(ang), ey = 100 - 80 * Math.sin(ang);
    return riCard(7, "Deload check", "A deload is suggested when 2 signs show together.", `<div class="rigauge"><svg viewBox="0 0 200 110" role="img" aria-label="${met} of 2 signs"><path d="M20 100 A80 80 0 0 1 180 100" fill="none" class="ritrk" stroke-width="16"/>${met ? `<path d="M20 100 A80 80 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" class="rilin" stroke-width="16"/>` : ""}<text x="100" y="92" text-anchor="middle" font-size="30" font-weight="700">${met}</text><text x="100" y="108" text-anchor="middle" font-size="10" class="rimt">of 2 signs</text></svg>
      <div><ul class="richk"><li class="${s1 ? "on" : ""}">Lifts down ${cut ? "5" : "2.5"}% or more: ${lifts.length} (2 needed)</li><li class="${s2 ? "on" : ""}">Low readiness or short sleep: ${sup} of 14 days (7 needed)</li><li class="${chk >= 10 ? "on" : ""}">Readiness check-ins: ${chk} of 14 days (10 needed)</li></ul>
      <p class="rif">${sug && sug.on ? `A deload is set for week ${sug.on}.` : sug ? `A deload is suggested for week ${sug.next}. Answer it in the Sunday review above.` : `No deload is suggested this week.`}${nxt && !(sug && (sug.on || sug.next) === nxt) ? ` Your next planned deload is week ${nxt}.` : ""}</p></div></div>`); });
  // RI8 goal progress
  safe(8, () => { if (u18()) return ""; const P = plData(), M = plMeet(), cfg = plCfg(), sw = num(tgt("Start bodyweight")), bw = wAvg(Math.min(t0, i0 + 6)) ?? bwKg(rv(w, RV.bw)), list = [];
    if (bw != null && !calmMode()) list.push(`<div data-needs="body"><span>Body weight</span><div class="rinb">${sw != null ? `Start ${fmtKg(sw)} kg · ${riSign(bw - sw)} kg` : ""}</div><b>${fmtKg(bw)} kg</b></div>`);
    if (!noMax()) for (const k of PL_KEYS) { const o = P[k]; if (!o) continue; const g = plGoal(o), p = Math.min(1, o.e1 / g); list.push(`<div><span>${PL_NAME[k]}</span><div class="ribar"><i style="width:${(p * 100).toFixed(1)}%"></i></div><b>${wUnit() === "lb" ? `${Math.round(o.e1 / LB)} of ${Math.round(g / LB)} lb` : `${plKg(o.e1)} of ${plKg(g)} kg`}</b></div>`); }
    if (!list.length && !M) return "";
    return riCard(8, "Goal progress", !noMax() && (P.squat || P.bench || P.deadlift) ? "Estimated max against your goal for each lift." : "", `<div class="rigoal">${list.join("")}</div>${M ? `<div class="rimeet"><b>${esc(cfg.name || "Your meet")}${cfg.fed ? " · " + esc(cfg.fed) : ""}</b><span>${M.date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · ${M.weeks} ${M.weeks === 1 ? "week" : "weeks"} left</span></div>` : noMax() ? "" : `<p class="rif"><a href="#progress/pl">Add a meet in SBD</a></p>`}`, 'data-needs="adult"'); });
  // RI9 block progress
  safe(9, () => { const N = Math.max(0, ...G.rows.map(x => x.week).filter(v => v >= 1)); if (!N) return ""; const left = N - w, dls = [...Array(N)].map((_, k) => k + 1).filter(v => v > w && isDl(v));
    return riCard(9, "Block progress", `Week ${w} of ${N}.`, `<div class="riblock" style="--n:${N}">${(bw => [...Array(N)].map((_, k) => { const v = k + 1; return `<span class="${v < w ? "done" : v === w ? "now" : ""}${isDl(v) ? " dl" : ""}${v === bw ? " mo-best" : ""}">${v === bw ? MO_CROWN : ""}W${v}</span>`; }).join(""))(moBestWk(w))}</div><p class="rif">${moBestWk(w) ? `The crown marks week ${moBestWk(w)}, the week with the most hard sets so far. ` : ""}${left > 0 ? `${left} ${left === 1 ? "week" : "weeks"} left in this block.` : "This is the last week of the block."}${dls.length > 1 ? ` Weeks ${dls.join(", ").replace(/, (\d+)$/, " and $1")} are deload weeks.` : dls.length ? ` Week ${dls[0]} is a deload week.` : ""}</p>`); });
  // RI10 focus for next week
  // Kyle 21 Dec: each weekly goal is a mission name and one exact line. The saved value stays the old text (rvMission reads both). No own-goal box (Kyle 21 Dec, Feedback); an own goal saved before stays on Today until a tile is picked.
  safe(10, () => { const cur = (settings.rvFocus || {})[w], cp = rvShow(cur) ? rvMissionNow(cur, w) : "", now = cp ? `<p class="rif">Mission for week ${w}, ${esc(rvMission(cur)[0])}: ${esc(cp)}</p>` : "";
    if (riI0(w + 1) <= t0) return now ? riCard(10, "Mission", "", now) : "";   // #315: the next week has started, so no mission is picked for it here
    const f0 = (settings.rvFocus || {})[w + 1], f = rvShow(f0) ? f0 : "", pt = num(tgt("Protein target")), opts = [pt ? `Protein: ${riNf(pt)} g a day` : "Protein every day", "Sleep 7 hours or more", "Log every set", "8,000 steps a day", ...(calmMode() ? [] : ["Weigh in every morning"]), ...rvExtra().filter(o => o !== "mf:volume" || rvVolOk(w + 1))], fm = f && rvMission(f);
    if (/^mf:/.test(f) && !opts.includes(f)) opts.push(f);   // a saved mission stays a tile after a goal change
    return riCard(10, "Mission for next week", "Pick one. Today shows it every day next week.", `<div class="rimsn">${opts.map(o => { const m = rvMission(o); return `<button type="button" data-rifoc="${w + 1}" data-v="${esc(o)}" class="${f === o ? "on" : ""}" aria-pressed="${f === o}" style="--mc:${m[3]}">${rvmIcon(m[2])}<b>${esc(m[0])}</b><small>${esc(m[1])}</small>${rvCounts(o) ? "" : `<small>The app cannot count this one. You keep count.</small>`}</button>`; }).join("")}</div>${f ? `<div class="riprev"><span>On Today next week</span><b>Mission: ${esc(fm[0])}</b>${fm[1] ? `<small>${esc(fm[1])}</small>` : ""}</div>` : ""}${now}`); });
  // RI11 cardio week
  safe(11, () => { const c = (() => { try { return cardioPlan(); } catch (e) { return null; } })(), mins = ww => RI_WD.map((_, k) => { const iso = isoDay(dateForIndex(riI0(ww) + k)); return Math.round((G.D.cardio || []).filter(r => r && r[0] === iso && num(r[2]) > 0).reduce((a, r) => a + num(r[2]), 0)); });
    const a = mins(w), b = w > 1 ? mins(w - 1) : null, tot = a.reduce((x, y) => x + y, 0); if (!tot && !c) return "";
    const isoA = isoDay(dateForIndex(i0)), isoB = isoDay(dateForIndex(i0 + 7)), hard = (G.D.cardio || []).filter(r => r && r[0] >= isoA && r[0] < isoB && r[3] === "hard" && num(r[2]) > 0).length;
    return riCard(11, "Cardio week", c ? "Against your cardio plan." : "", `${c ? `<div class="rirings">${riRing(tot / Math.max(1, c.lvl), "Minutes", `${tot} of ${c.lvl}`)}${c.hardOn ? riRing(hard / Math.max(1, c.hardN), "Hard sessions", `${hard} of ${c.hardN}`) : ""}</div>` : riKpi([["Minutes", tot, ""], ["Hard sessions", hard, ""]])}${riBars(a, b, RI_WD.map(x => x[0]))}<p class="rif">${b ? "Orange bars are minutes this week. Grey bars are last week." : "Orange bars are minutes this week."}</p>`); });
  // RI12 photo and tape compare
  safe(12, () => { if (calmMode()) return "";   // #266: calm mode hides body measuring and photos
    const T = u18() ? [] : tapeRows().filter(t => tapeOk(t) && tMean(t) != null && t.week <= w), wks = [...new Set(T.map(t => t.week))].sort((a, b) => a - b); if (!wks.length && !settings.drive) return "";
    const lw = wks[wks.length - 1], back = n => wks.filter(v => v <= lw - n).pop() ?? wks[0], ow = back((settings.goals || []).includes("muscle") && !(settings.goals || []).includes("fatloss") ? 8 : 4), at = (s, v) => T.find(t => t.site === s && t.week === v), sites = [...new Set(T.filter(t => t.week === lw).map(t => t.site))];
    const tab = wks.length > 1 && lw !== ow ? `<table class="ritab"><tr><th>Tape, cm</th><th>Week ${ow}</th><th>Week ${lw}</th><th>Change</th></tr>${sites.map(s => { const a = at(s, ow), z = at(s, lw); if (!a || !z) return ""; const c = tapeChange(s, [a, z]); return `<tr><td>${esc(s)}</td><td>${fmtKg(tMean(a))}</td><td>${fmtKg(tMean(z))}</td><td>${c ? `${riSign(c.d)}<br><small>${c.real ? "real" : "within spread"}</small>` : "<small>too soon</small>"}</td></tr>`; }).join("")}</table>` : u18() ? "" : `<p class="rif">${wks.length ? "One tape reading so far. The next one shows the change." : "No tape readings yet."} <a href="#progress/body">Measure</a></p>`;
    return riCard(12, u18() ? "Photo compare" : "Photo and tape compare", wks.length > 1 && lw !== ow ? `Week ${lw} against week ${ow}.` : "", `${settings.drive ? `<div class="chips eq" style="--n:3" data-ppose>${["front", "side", "back"].map(p => `<button type="button" data-v="${p}" class="${G.ppose === p ? "on" : ""}">${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}</div><div class="pcmp riphoto" id="pcmp"><div class="sk" style="height:220px"></div></div><p class="rif">First and latest photo.</p>` : ""}${tab}`, 'data-needs="body"'); });
  // RI13 month review: on the last Sunday of the month
  safe(13, () => { const sun = dateForIndex(i0 + 6), nx = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + 7); if (sun.getMonth() === nx.getMonth()) return "";
    const ws = []; for (let v = w; v >= 1; v--) { if (dateForIndex(riI0(v) + 6).getMonth() !== sun.getMonth()) break; ws.unshift(v); }
    const S = ws.map(riWeekStats), sum = f => S.reduce((a, s) => a + f(s), 0), bws = ws.map(v => num(rv(v, RV.bw))), bv = bws.filter(v => v != null), mon = sun.toLocaleDateString("en-GB", { month: "long" });
    return riCard(13, "Month review", `${mon}: weeks ${ws[0]} to ${ws[ws.length - 1]}.`, riKpi([["Sessions", `${sum(s => s.done)} of ${sum(s => s.n)}`], ["New bests", sum(s => s.pr)], ["Hard sets", riNf(sum(s => s.hard))], ...(calmMode() ? [] : [["Body weight", bv.length > 1 ? riSign(bv[bv.length - 1] - bv[0]) + " kg" : bv.length ? fmtKg(bv[0]) + " kg" : "–"]])])
      + (bv.length > 1 && !calmMode() ? riLine(bws, null, ws.map(v => "W" + v), "kg") + `<p class="rif">Weekly average body weight, ${mon}.</p>` : "")); });
  // RI14 past reviews
  safe(14, () => { const G = reviewGroups(), li = [];
    for (let v = w - 1; v >= 1 && li.length < 6; v--) { const ds = G.map(([g, , dec]) => [g, rv(v, dec)]).filter(([, d]) => d), note = rv(v, "BP"); if (!ds.length && !note) continue;
      li.push(`<li><button type="button" data-riwk="${v}"><b>Week ${v}${rv(v, 1) ? " · " + esc(rv(v, 1)) : ""}</b><span>${ds.map(([g, d]) => esc(String(d).toUpperCase()) + " " + esc(g)).join(" · ")}${note ? (ds.length ? ". " : "") + esc(note) : ""}</span><i aria-hidden="true">›</i></button></li>`); }
    return li.length ? riCard(14, "Past reviews", "Earlier weeks, newest first.", `<ul class="rilist">${li.join("")}</ul>`) : ""; });
  // RI15 plan next week (N1, N2, N7; Attendance and Nudges 3.1, 3.3, 3.11, 6.1). Each session gets a start time and, with 2+ gyms, a gym;
  // one tap keeps last week's slots. The time only sets the calendar reminder; it never decides whether a session counts (3.3).
  // N2 free route: a calendar file with an alarm 30 minutes before each session; the phone's own calendar reminds, the app sends
  // nothing (no push, no server). Under 18: no reminders outside the app (7.2), so no calendar file. N7: after 8 weeks on target in a
  // row or 26 weeks of training, ask once whether to keep the calendar button. Coping line: once a block (3.1).
  safe(15, () => { if (!attOwn()) return ""; const nw = w + 1, codes = RI_DAYS.filter(d => dayRows(nw, d).length).sort((x, y) => dayOff(x, nw) - dayOff(y, nw)); if (!codes.length) return "";
    const P = settings.attPlan || {}, cur = P[nw] || {}, prev = P[w] || {}, gy = gyms(), p2 = attP2(attGuard()), blk = ((settings.lastBlock || {}).n || 0) + 1, cope = (settings.attCope || {})[blk];
    const st = runOff() ? {} : streaks(), a = settings.att, age = a && a.s.indexOf("1") >= 0 ? (a.s.length - a.s.indexOf("1")) / 7 : 0, ask = settings.attKeep == null && (st.weeks >= 8 || age >= 26);
    const rowsH = codes.map(d => { const v = cur[d] || {}, nm = String(G.sessNames[d] || d).split(" - ")[0];
      return `<div class="attrow"><b>${RI_WD[dayOff(d, nw)]} · ${esc(nm)}</b><span class="lbbox${v.t ? "" : " none"}"><input type="time" data-attt="${nw}|${d}" value="${esc(v.t || "")}" aria-label="Start time for ${RI_WD[dayOff(d, nw)]}"></span>${gy.length > 1 ? `<select data-attg="${nw}|${d}" aria-label="Gym for ${RI_WD[dayOff(d, nw)]}"><option value="">Gym</option>${gy.map(g => `<option value="${esc(g.id)}"${v.g === g.id ? " selected" : ""}>${esc(g.name)}</option>`).join("")}</select>` : ""}</div>`; }).join("");
    const cal = u18() || settings.attKeep === false ? "" : `<button type="button" class="btn alt" data-needs="adult" data-act="attics" data-w="${nw}"${codes.some(d => (cur[d] || {}).t) ? "" : " disabled"}>Add to my calendar</button><p class="rif" data-needs="adult">Your phone's calendar reminds you 30 minutes before each session. Gym Nut sends nothing.</p>`;
    return riCard(15, "Plan next week", `When and where for each session in week ${nw}. A session counts whenever you do it.`, `<div class="attplan">${rowsH}</div>
      <div class="attbtns">${Object.keys(prev).length ? `<button type="button" class="linkbtn" data-act="attsame" data-w="${nw}">Same as week ${w}</button>` : ""}${p2 && codes.some(d => !(cur[d] || {}).t) ? `<button type="button" class="linkbtn" data-act="attp2" data-w="${nw}" data-v="${p2.a}">Use ${p2.a} for all</button>` : ""}</div>
      ${cal}${ask && !u18() ? `<div class="attask" data-needs="adult"><span>You have trained steadily for a while. Keep the calendar button here?</span><button type="button" class="linkbtn" data-act="attkeep" data-v="1">Keep it</button><button type="button" class="linkbtn" data-act="attkeep" data-v="0">Hide it</button></div>` : settings.attKeep === false && !u18() ? `<button type="button" class="linkbtn" data-act="attkeep" data-v="1">Show the calendar button</button>` : ""}
      <button type="button" class="attcope${cope ? " on" : ""}" data-act="attcope" data-v="${blk}" aria-pressed="${!!cope}">If something gets in the way, I will do the short session.</button>`); });
  // RI16 patterns (P1-P6, Attendance and Nudges 5.1, 5.2; Recovery 24.9). Only positive patterns, at most 3, own history with counts,
  // never a cause. The guard: 60 planned sessions over 12 weeks, and each pattern holds in the last two blocks. Under 18 or calm mode:
  // P1-P4 only (no run, no body link). P6 uses only a field the person fills in themselves (time in bed), never a wearable field.
  safe(16, () => { if (!attOwn()) return ""; const Gd = attGuard(), out2 = [];
    if (!Gd.ok) return riCard(16, "Your patterns", "", `<p class="rif">Patterns from your own record show after 60 planned sessions over 12 weeks. So far: ${Gd.n} planned ${Gd.n === 1 ? "session" : "sessions"} over ${Gd.wk} ${Gd.wk === 1 ? "week" : "weeks"}.</p>`);
    const p1 = attWd(1, Gd); if (p1) out2.push(`${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][p1.wd]}s are your most reliable day: ${p1.d} of ${p1.n} done.`);
    const p2 = attP2(Gd); if (p2) out2.push(`Most of your sessions start between ${p2.a} and ${p2.b}: ${p2.d} of ${p2.n}.`);
    const p3 = attP3(Gd); if (p3) out2.push(`After a day you did not train as planned, you were back within 2 days ${p3.d} of ${p3.n} times.`);
    const p4 = attP4(Gd); if (p4) out2.push(`${p4.d} of ${p4.n} short sessions turned into a full session.`);
    if (!runOff()) { const b = streaks().best; if (b >= 2) out2.push(`Your best run: ${b} weeks on target.`);
      const p6 = attP6(Gd); if (p6) out2.push(`On days after 7 or more hours in bed you trained on ${p6.d} of ${p6.n} planned days.`); }
    return riCard(16, "Your patterns", out2.length ? "From your own record. They describe what happened, not why." : "", out2.length ? `<ul class="attpat">${out2.slice(0, 3).map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="rif">No pattern is clear enough yet. Each one must show in your last two blocks.</p>`); });
  return out;
}
document.addEventListener("change", ev => { const t = ev.target, k = t.dataset && (t.dataset.attt || t.dataset.attg); if (!k) return;   // RI15 start time and gym per session
  const [w, d] = k.split("|"), P = settings.attPlan = Object.assign({}, settings.attPlan); P[w] = Object.assign({}, P[w]); P[w][d] = Object.assign({}, P[w][d], { [t.dataset.attt ? "t" : "g"]: t.value });
  saveSettings(); const ic = document.querySelector(`[data-act="attics"][data-w="${w}"]`); if (ic) ic.disabled = !Object.values(P[w]).some(x => x && x.t); });   // no redraw: it would take the focus off a time being typed
/* the buttons of RI15 "Plan next week" (ds = the button's data-*) */
let attTap = ["", 0];
function attAct(act, ds) { if (attTap[0] === act && Date.now() - attTap[1] < 450) return; attTap = [act, Date.now()];   // a fast double tap is one tap
  const w = +ds.w, P = settings.attPlan = Object.assign({}, settings.attPlan);
  if (act === "attsame") P[w] = JSON.parse(JSON.stringify(P[w - 1] || {}));
  if (act === "attp2") { P[w] = Object.assign({}, P[w]); weekCodes().filter(d => dayRows(w, d).length).forEach(d => { if (!(P[w][d] || {}).t) P[w][d] = Object.assign({}, P[w][d], { t: ds.v }); }); }
  if (act === "attkeep") settings.attKeep = ds.v === "1";
  if (act === "attcope") { const c = settings.attCope = Object.assign({}, settings.attCope); if (c[ds.v]) delete c[ds.v]; else c[ds.v] = 1; }
  if (act === "attics" && !u18()) { const e = v => String(v).replace(/[\\;,]/g, m => "\\" + m).replace(/\r\n|\r|\n/g, "\\n"), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Gym Nut//EN"], stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    for (const [d, v] of Object.entries(P[w] || {})) { if (!v || !/^\d\d:\d\d$/.test(v.t || "") || !dayRows(w, d).length || skipped(w, d)) continue; const st = isoDay(dateForIndex(riI0(w) + dayOff(d, w))).replace(/-/g, "") + "T" + v.t.replace(":", "") + "00", nm = String(G.sessNames[d] || d).split(" - ")[0], g = gyms().find(x => x.id === v.g);
      L.push("BEGIN:VEVENT", "UID:gn-" + w + "-" + d + "-" + st + "@gymnut", "DTSTAMP:" + stamp, "DTSTART:" + st, "DURATION:PT1H", "SUMMARY:" + e("Gym Nut: " + nm), ...(g ? ["LOCATION:" + e(g.name)] : []), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + e(nm + " in 30 minutes. 25 minutes counts."), "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT"); }
    L.push("END:VCALENDAR"); const f = document.createElement("a"); f.href = URL.createObjectURL(new Blob([L.join("\r\n") + "\r\n"], { type: "text/calendar" })); f.download = "gym-nut-week-" + w + ".ics"; document.body.append(f); f.click(); f.remove(); return; }
  saveSettings(); render(); attTap[1] = Date.now(); }   // the double-tap time starts after the redraw, which can take longer than 450 ms on a slow phone
const rvExtra = () => { const gs = settings.goals || []; return RV_MF.filter(m => rvOk(m[0]) && (!m[5] || m[5].some(g => gs.includes(g)))).map(m => "mf:" + m[0]); };
const MO_CROWN = `<svg class="mo-crown" viewBox="0 0 24 16" aria-hidden="true"><path d="M3 13 L2 4 L8 8 L12 2 L16 8 L22 4 L21 13 Z M3 15.5 H21"/></svg>`;
// PS9: the week up to this one with the most hard sets (the Week report's number); none until two weeks have hard sets
function moBestWk(w) { const H = [...Array(w)].map((_, k) => riWeekStats(k + 1).hard); if (H.filter(v => v > 0).length < 2) return 0; return H.indexOf(Math.max(...H)) + 1; }
const PL_BLK = { vol: ["Volume", "#2563EB"], str: ["Strength", "#E8B400"], peak: ["Peaking", "#FF5A1F"], tap: ["Taper", "#1F9D55"], wave: ["Heavy week", "#E8B400"], lite: ["Light week", "#1F9D55"], new: ["Sets of 8", "#2563EB"] };
/* D25/D34 (Kyle 18 Dec 22:35, option A): no meet data is copied into the app, because no calendar states free reuse terms.
   The app links to the federations' own calendars, and the user types the meet in (date, name, federation). */
const PL_FEDS = [["British Powerlifting", "https://www.britishpowerlifting.org/calendar", "IPF affiliate, tested"], ["BDFPA", "https://www.bdfpa.co.uk/competitions/", "Drug free"], ["IPF", "https://www.powerlifting.sport/championships/calendar", "International"]];
const plFind = () => `<div class="plfind plgap"><div class="nutlabel">Find a meet</div><p class="hint">These links open each federation's own calendar. Pick a meet there, then type its date, name and federation here.</p><div class="plfeds">${PL_FEDS.map(([n, u, d]) => `<a class="plfed" href="${u}" target="_blank" rel="noopener noreferrer"><b>${esc(n)}</b><span>${esc(d)}</span></a>`).join("")}</div></div>`;
const plStartForm = (ks, D0) => `<div class="plform plstart">${ks.map(k => `<label>${PL_NAME[k]} best, kg<input type="text" inputmode="decimal" autocomplete="off" data-plf="start:${k}" value="${esc((plCfg().start || {})[k] || "")}" placeholder="${noMax() ? "Optional" : k === "bench" ? "Paused, 1 rep" : "1 rep"}"></label>`).join("")}</div>
  <p class="hint">${noMax() ? "Only if you already know it." : "Type your best single, or a recent heavy single you are sure of."} Logged sets replace it as soon as you log that lift.</p>${plLbHint()}`;
const plLbHint = () => wUnit() === "kg" ? "" : `<p class="hint">This page works in kg. Type goals and bests in kg: 1 kg is 2.2 lb, so 450 lb is 204 kg.</p>`;   // #287
const plSex = () => stdF() ? "f" : "m";

/* part 2 helpers */
const plWkName = (o, wi) => o.wn && o.wn[wi] != null ? (o.wn[wi] === 0 ? "Intro" : "Week " + o.wn[wi]) : "Week of " + dateForIndex(wi * 7).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// Prilepin's chart: zone, reps a set, range and best count of reps (an old coaching rule, not research)
const PL_PRI = [[55, 70, "3–6", 18, 30, 24], [70, 80, "3–6", 12, 24, 18], [80, 90, "2–4", 10, 20, 15], [90, 999, "1–2", 4, 10, 7]];
const PL_TOOLS = { sl: ["Slingshot bench", "bench", "Full reps. The sling helps most at the chest."], rb: ["Reverse band bench", "bench", "Bands hang from the rack and help at the bottom."], wo: ["Squat walk-out", "squat", "Unrack, stand, rack. No squat."], rp: ["Rack pull", "deadlift", "The bar starts just below the knee."] };
function plWeight(meet) {
  if (calmMode()) return "";
  const tIdx = dailyIndexFor(today0()), pts = [], avg = [];
  G.D.daily.forEach((r, i) => { if (i > tIdx || i < tIdx - 41) return; const a = bwKg(r[colIdx("I")]), b = wAvg(i); if (a != null) pts.push([i, a]); if (b != null && pts.length) avg.push([i, b]); });
  const lad = compLadder("squat", bwAt()), cls = num(plCfg().cls) || (lad && lad[1]) || null, now = avg.length ? avg[avg.length - 1][1] : pts.length ? pts[pts.length - 1][1] : null;
  if (now == null) return `<section class="card plx plwt" data-needs="body"><h2>Weight class</h2><p class="sub">Log your morning weight on Today. This card then shows your 7-day average against your class limit.</p></section>`;
  if (!cls) return `<section class="card plx plwt" data-needs="body"><h2>Weight class</h2><p class="sub">You are in the open class at ${now.toFixed(1)} kg, so there is no limit to make. Set a class under "Change" to track one.</p></section>`;
  const need = now - cls, wk = meet ? meet.weeks : null, rate = need > 0 && wk ? need / now * 100 / wk : 0, st = need <= 0 ? 0 : !wk ? 4 : rate <= 0.5 ? 1 : rate <= 1 ? 2 : 3;
  const ST = [["In your class", "ok", "Hold your weight. Nothing to do."], ["Easy pace", "ok", "A small daily cut in food gets you there."], ["Firm pace", "warn", "It can be done with a steady plan. Start this week."], ["Too fast", "bad", "Do not chase it. Lift in the class above or pick a later meet."], ["Over the limit", "warn", "Set a meet date to get a weekly pace."]][st];
  const W = 340, H = 130, L = 34, R = 10, T = 10, B = 20, all = pts.concat(avg), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(tIdx, x0 + 6), ys = all.map(p => p[1]).concat([cls]), y0 = Math.floor(Math.min(...ys) - 0.5), y1 = Math.ceil(Math.max(...ys) + 0.5);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  let s = `<svg class="chart pltrend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Body weight against the ${cls} kg class limit">`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)" opacity=".35"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${yv.toFixed(1)}</text>`; }
  s += `<line x1="${L}" x2="${W - R}" y1="${Y(cls)}" y2="${Y(cls)}" stroke="var(--pink,#FF2E7E)" stroke-width="2" stroke-dasharray="5 4"/><text x="${W - R}" y="${Y(cls) + 12}" text-anchor="end" fill="var(--pink,#FF2E7E)">${cls} KG CLASS</text>`;
  s += pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="var(--mut)" opacity=".6"/>`).join("") + (avg.length > 1 ? `<polyline fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" points="${avg.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>` : "") + `</svg>`;
  return `<section class="card plx plwt" data-needs="body"><h2>Weight class</h2><div class="plrow"><div class="plnw"><span class="num plbig">${now.toFixed(1)}</span> <span class="plunit">kg</span><div class="sub">7-day average</div></div><div class="plright"><span class="plchip ${ST[1]}">${ST[0]}</span>${need > 0 && wk ? `<div class="plgap"><b class="num">${(need / wk).toFixed(2)} kg a week</b></div><div class="sub">${rate.toFixed(2)}% of body weight, ${wk} week${wk === 1 ? "" : "s"}</div>` : need > 0 ? `<div class="plgap"><b class="num">${need.toFixed(1)} kg over</b></div>` : ""}</div></div>
    ${s}<p class="sub plgap">${ST[2]}</p><p class="hint">Dots are morning weigh-ins, the line is the 7-day average. The app supports up to 1% of body weight a week by food. It does not plan water cuts.</p></section>`;
}
const plChips = (act, opts, cur) => `<div class="chips eq" style="--n:${opts.length}">${opts.map(([v, l]) => `<button type="button" data-pl="${act}" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join("")}</div>`;
const plPlates = w => { const p = platesFor((w - 20) / 2); return w > 20 ? "Each side: " + (p.out.join(" + ") || "–") + (p.left > 0.01 ? " (" + plKg(p.left) + " kg short with your plates)" : "") : "Bar only"; };
const PL_KIT = [["Singlet", 1], ["Belt", 1], ["Knee sleeves", 1], ["Wrist wraps", 1], ["Lifting shoes", 1], ["Long socks for the deadlift", 1], ["T-shirt, plain", 1], ["Membership card and ID", 0], ["Food and drink for the day", 0], ["Chalk and a towel", 0]];
const plOddCls = c => c > 80 ? "ok" : c > 50 ? "warn" : "bad";
function plMeetDay(D0, have, meet) {
  const cfg = plCfg(), sk = plStyleK(), full = have.length === 3, ord = PL_KEYS.filter(k => D0[k]);
  let h = `<h3 class="plhead">Meet day${meet ? ` · ${meet.days === 0 ? "today" : meet.days + " day" + (meet.days === 1 ? "" : "s") + " out"}` : ""}</h3>`;
  // attempt plan by meet style (WS1)
  const A = ord.map(k => ({ k, o: D0[k], att: plAtt(D0[k]) })), tot9 = A.reduce((a, x) => a + x.att[2], 0), PT = full ? compPlace("pl_total", tot9, bwAt()) : null;
  h += `<section class="card plx"><h2>Attempt plan</h2>${plChips("style", Object.entries(PL_STYLE).map(([k, v]) => [k, v[0]]), sk)}<p class="sub plgap">${PL_STYLE[sk][2]}</p>
    ${A.map(x => `<div class="plbox"><div class="plrow"><b class="num plmid">${PL_NAME[x.k]}</b><span class="sub">max ${plKg(x.o.e1)}</span></div><div class="platt">${x.att.map((w, i) => { const c = plOdds(w, x.o.e1); return `<div><span class="sub">${["Opener", "2nd", "3rd"][i]}</span><b class="num">${plKg(w)}</b><i class="plodd ${plOddCls(c)}"><i style="width:${c}%"></i></i><span class="sub">${c}% make</span></div>`; }).join("")}</div></div>`).join("")}
    ${full ? `<div class="plrow plgap"><div><div class="nutlabel">Total if 9 for 9</div><span class="num plbig">${plKg(tot9)}</span> <span class="plunit">kg</span></div>${PT ? `<div class="plright">${compGem(PT.k, 3)}<div class="sub">${esc(COMP_LV[PT.k][0])}</div></div>` : ""}</div>` : ""}
    <p class="hint">Make chance: our own rough curve from the percent of your estimated max (95% goes about 9 times in 10, 100% about 6 in 10). A guide, not research. Attempts round down to 2.5 kg.</p></section>`;
  // work back from a goal total (WS3)
  if (full) { const sum = A.reduce((a, x) => a + x.o.e1, 0), g = G.plGoalTot || A.reduce((a, x) => a + plGoal(x.o), 0), PG = compPlace("pl_total", g, bwAt());
    h += `<section class="card plx"><h2>Goal total</h2><label class="plrange"><span>Goal <b>${plKg(g)} kg</b>${PG ? " · " + esc(COMP_LV[PG.k][0]) : ""}</span><input type="range" data-plf="gtot" min="${plN25(Math.min(g, sum * 0.9))}" max="${plN25(Math.max(g, sum * 1.08))}" step="2.5" value="${g}" aria-label="Goal total"></label>
      <table class="t pltab"><tr><th>Lift</th><th>3rd needed</th><th>% max</th><th>Make</th></tr>${A.map(x => { const w = plUp25(x.o.e1 / sum * g), c = plOdds(w, x.o.e1); return `<tr><td><b>${PL_NAME[x.k]}</b></td><td class="n">${plKg(w)}</td><td class="n">${(w / x.o.e1 * 100).toFixed(0)}%</td><td class="n"><span class="plchip ${plOddCls(c)}">${c}%</span></td></tr>`; }).join("")}</table>
      <p class="sub plgap">${g <= sum * 0.985 ? "In reach today. Plan it as a Bank it meet." : g <= sum * 1.01 ? "A full day: every 3rd attempt at your max." : `You need about <b>${plKg(g - sum)} kg</b> more across the three lifts. That is a training block, not a meet-day jump.`}</p>
      <p class="hint">The goal is split across the lifts by your current maxes.</p></section>`; }
  // warm-up room: a rail moved by a lifter count (RX2)
  const wl = D0[G.plWuLift] ? G.plWuLift : ord[0], op = plAtt(D0[wl])[0], L = plWuLadder(op), out = Math.max(0, Math.min(30, ls.get("gl.plwu", 24))), cur = Math.max(0, L.filter(x => out <= x.at).length - 1);
  h += `<section class="card plx plwroom"><h2>Warm-up room</h2>${plChips("wul", ord.map(k => [k, PL_NAME[k]]), wl)}
    <div class="plwu"><div class="plbox"><span class="sub">Lifts out</span><b class="num plbig">${out}</b></div><button type="button" class="btn" data-pl="wu" data-v="-1">Lifter done</button><button type="button" class="btn alt" data-pl="wu" data-v="1" aria-label="Undo">↶</button></div>
    <div class="plrail">${L.map((x, i) => `<div class="${i < cur ? "done" : i === cur ? "now" : ""}"><span class="plat">${x.at}</span><i></i><div><b class="num">${plKg(x.w)} × ${x.r}${x.op ? " · opener" : ""}</b>${i === cur ? `<span class="plchip ok">${x.op && out === 0 ? "You are up" : "Now"}</span><div class="sub">${esc(plPlates(x.w))}</div>` : ""}</div></div>`).join("")}</div>
    <p class="hint">Left column: lifts before yours when the set starts. ${tapWord(1)} Lifter done each time someone in your flight lifts. Meets run late, so the count is the trigger, not the clock. ${out === 24 ? "" : `<button type="button" class="linkbtn" data-pl="wu" data-v="reset">Start again at 24</button>`}</p></section>`;
  // attempts: the plan holds (RW3). Only the referees' call moves the plan.
  if (full) { const cfgA = cfg.att && cfg.att.s === sk ? cfg.att : (cfg.att = { s: sk, res: [], take: 0 }), res = cfgA.res, W = [];
    for (let i = 0; i < 9; i++) { const li = Math.floor(i / 3), ai = i % 3, pl = A[li].att; W[i] = ai === 0 ? pl[0] : res[i - 1] === false ? W[i - 1] : pl[ai]; if (i === 8 && cfgA.take && (res[7] !== false)) W[i] = cfgA.take; }
    const i = res.length, done = i >= 9, best = l => Math.max(0, ...[0, 1, 2].map(a => res[l * 3 + a] ? W[l * 3 + a] : 0)), tot = best(0) + best(1) + best(2), PA = tot ? compPlace("pl_total", tot, bwAt()) : null;
    const need = !done && i === 8 && PA && PA.next != null ? plUp25(PA.cut[PA.next] - best(0) - best(1)) : 0;
    h += `<section class="card plx"><h2>On the platform</h2><table class="t pltab platt9"><tr><th></th><th>1st</th><th>2nd</th><th>3rd</th></tr>${PL_KEYS.map((k, l) => `<tr><td><b>${PL_NAME[k]}</b></td>${[0, 1, 2].map(a => { const j = l * 3 + a, r = res[j]; return `<td class="n${j === i ? " cur" : ""}${r === false ? " miss" : r == null && j !== i ? " todo" : ""}">${plKg(W[j])} ${r ? "✓" : r === false ? "✗" : ""}</td>`; }).join("")}</tr>`).join("")}</table>
      ${done ? `<div class="plbox"><div class="plrow"><span><b class="num plmid">${res.filter(Boolean).length} for 9 · ${plKg(tot)} kg</b></span>${PA ? compGem(PA.k, 3) : ""}</div></div>` : `<div class="plbox"><div class="plrow"><div class="nutlabel">${PL_NAME[PL_KEYS[Math.floor(i / 3)]]} · attempt ${i % 3 + 1}</div><span class="plchip">${i % 3 && res[i - 1] === false ? "Repeat after a no lift" : "As planned"}</span></div><div><span class="num plbig">${plKg(W[i])}</span> <span class="plunit">kg</span></div><div class="sub">${esc(plPlates(W[i]))}</div>
        ${need > W[i] && need <= D0.deadlift.e1 * 1.03 ? `<div class="sub plgap"><b>${plKg(need)} kg</b> would reach ${esc(COMP_LV[PA.next][0])}. <button type="button" class="linkbtn" data-pl="take" data-v="${need}">Use it</button></div>` : ""}
        <div class="chips eq" style="--n:2"><button type="button" data-pl="att" data-v="1">⚪⚪⚪ Good lift</button><button type="button" data-pl="att" data-v="0">🔴 No lift</button></div></div>`}
      <div class="plrow plgap"><span class="sub">Total so far <b class="num">${plKg(tot)} kg</b></span>${i ? `<button type="button" class="linkbtn" data-pl="attundo">Undo last</button>` : ""}${done ? `<button type="button" class="linkbtn" data-pl="attreset">Clear</button>` : ""}</div>
      <p class="hint">A good lift moves to your planned weight, a no lift repeats it. How a lift felt does not change the plan. You or your coach can still change a weight by hand at the table.</p></section>`; }
  // kit list (XT4)
  const kit = cfg.kit || [], nk = PL_KIT.filter((_, j) => kit.includes(j)).length;
  h += `<section class="card plx"><h2>Kit list</h2><div class="plrow"><span><b class="num plmid">${nk} of ${PL_KIT.length}</b> <span class="sub">packed</span></span>${nk === PL_KIT.length ? `<span class="plchip ok">Ready</span>` : ""}</div>
    <div class="plkit">${PL_KIT.map((x, j) => `<button type="button" data-pl="kit" data-v="${j}" class="${kit.includes(j) ? "on" : ""}" aria-pressed="${kit.includes(j)}"><span>${kit.includes(j) ? "✓" : ""}</span><span>${x[0]}</span>${x[1] ? `<i class="plchip">Checked</i>` : ""}</button>`).join("")}</div>
    <p class="hint">Checked = the referees look at it at kit check. Rules differ by federation: read yours.</p></section>`;
  return h;
}

// a milestone must beat the estimated max, not only the last load: the lightest load for 5, 3, 2 or 1 reps that does so, closest to a logged best first
/* US19 (Kyle 24 Dec): the three lifts side by side, phone only. A tap on a column picks the lift for the cards below. */
function plTri(D0, meet, n, nowWk) {
  const t0 = dailyIndexFor(today0()), bw = bwAt(), day = {};
  for (const y of G.rows) { const i = riI0(y.week) + dayOff(y.day, y.week); if (i < t0 || i > t0 + 13 || loggedSets(y) || skipped(y.week, y.day)) continue; const c = compOf(y.plain); if (c && !(day[c[0]] <= i)) day[c[0]] = i; }
  const spark = o => { const p = o.series.slice(-10), v = p.map(q => q[1]), lo = Math.min(...v), hi = Math.max(...v); return p.length < 2 ? "–" : `<svg viewBox="0 0 60 24" role="img" aria-label="From ${plKg(v[0])} to ${plKg(v[v.length - 1])} kg"><polyline fill="none" stroke="var(--red)" stroke-width="2.5" points="${p.map((q, i) => (2 + i * 56 / (p.length - 1)).toFixed(1) + "," + (hi > lo ? 21 - (q[1] - lo) / (hi - lo) * 18 : 12).toFixed(1)).join(" ")}"/></svg>`; };
  const at = meet ? meet.date : dateForIndex(t0 + n * 7), rows = [
    ["Best now", o => plKg(o.e1)],
    noMax() && !strShown() ? ["Top set", o => { const [r, q] = plTop(); return plKg(plN25(plLoadFor(o, o.e1, r, 10 - q))) + " × " + r; }] : ["Top set this week", o => { const w = plThisWk(o, n), r = (strShown() ? strOfWeek(o.key) : [])[0] || [], P = strDay(w, num(r[3]) || o.e1, r[4]), a = P.sets[0]; return !strShown() ? `${plKg(w.kg)} × ${w.reps}<small>${w.sets} set${w.sets > 1 ? "s" : ""}, ${w.eased ? "lighter" : PL_BLK[w.b][0].toLowerCase()}</small>` : !a ? "–<small>rest</small>" : `${plKg(a[1])} × ${a[2]}<small>${w.b === "wave" && !P.dl && !w.eased ? `week ${w.wi + 1} of 4` : `${P.sets.length} set${P.sets.length > 1 ? "s" : ""}, ${P.dl ? "deload" : w.eased ? "lighter" : PL_BLK[w.b][0].toLowerCase()}`}</small>`; }],
    ["Next day", (o, k) => day[k] == null ? "–" : day[k] === t0 ? "Today" : dateForIndex(day[k]).toLocaleDateString("en-GB", day[k] < t0 + 7 ? { weekday: "short" } : { day: "numeric", month: "short" })],
    ...(noMax() ? [] : [["Milestone", o => { const x = plNext(o); return `${plKg(x.t)} × ${x.r}`; }],
    ["To go", o => { const x = plNext(o); return x.cur ? "+" + plKg(x.t - x.cur) : "–"; }]]),
    ["Forecast " + at.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), o => { const F = plForecast(o, nowWk + n, nowWk); return F ? plKg(F.at) : "–"; }],
    ...(u18() || calmMode() || !bw ? [] : [["× body weight", o => (o.e1 / bw).toFixed(1)]]),
    ["Trend", spark]];
  return `<section class="card pltri"><table><tr><td>Estimated, kg</td>${PL_KEYS.map(k => `<th scope="col" class="${k === G.plLift ? "on" : ""}">${D0[k] ? `<button type="button" data-pl="lift" data-v="${k}" aria-pressed="${k === G.plLift}">${PL_NAME[k]}</button>` : PL_NAME[k]}</th>`).join("")}</tr>${rows.map(([l, f]) => `<tr><th scope="row">${l}</th>${PL_KEYS.map(k => `<td class="num${k === G.plLift ? " on" : ""}"${D0[k] ? ` data-pl="lift" data-v="${k}"` : ""}>${D0[k] ? f(D0[k], k) : "–"}</td>`).join("")}</tr>`).join("")}</table></section>`;
}
/* The cards under the table become lines with their answer. A redraw closes nothing: plOpen holds what the person opened or closed. */
const plOpen = new Map();
function plPhone(V) {
  if (!V.querySelector(".pltri")) return;
  const T = (s, q) => { const e = s.querySelector(q); return e ? e.textContent.trim() : ""; }, big = s => `${T(s, ".plbig")} ${T(s, ".plunit")}`.trim();
  const A = { "From your Strength tab": s => T(s, ".pl3 b"), "Today's top set": big, "Forecast": s => T(s, ".pl3>div:nth-child(2) b") && T(s, ".pl3>div:nth-child(2) b") + " kg", "Next milestone": big, "Fatigue check": s => s.querySelector(".plwarn") ? "1 flag" : s.querySelector("table") ? "no flag" : "", "Workload": s => T(s, ".plmid"), "Overload": big,
    "Weight class": s => T(s, ".plchip") || (/open class/.test(s.textContent) ? "open class" : ""), "Clubs and badges": s => s.querySelectorAll(".got").length + " earned", "Points": s => T(s, ".dk b") && T(s, ".dk b") + " DOTS", "Attempt plan": s => T(s, ".plbig") && big(s), "Goal total": s => T(s, ".plrange b"), "Warm-up room": s => T(s, ".plbig") + " lifts out", "On the platform": () => { const a = plCfg().att; return (a ? a.res.length : 0) + " of 9"; }, "Kit list": s => T(s, ".plmid") };
  const f = V.querySelector(".plhome>.plfind"), x = document.createElement("section");
  if (f && !G.plEdit) { x.className = "card plx"; x.innerHTML = "<h2>Find a meet</h2>"; f.firstChild.remove(); x.append(f); V.querySelector(".plhome").after(x); A["Find a meet"] = () => "3 calendars"; }
  for (const s of V.querySelectorAll(".plx:not(.plhome,.plroad)")) { const t = T(s, "h2"), d = stLine(s, A[t] ? A[t](s) || "not yet" : ""); d.dataset.plo = t; d.open = !!plOpen.get(t); }
}
document.addEventListener("toggle", ev => { const d = ev.target, t = d.dataset && d.dataset.plo; if (t && d.isConnected) plOpen.set(t, d.open); }, true);
function plView() {
  // Rulebook G2, P15 and OL10: under 18 and from 70 no meet, no peak plan, no 1-rep test and no load above the estimated max. From 70 the box for a known max stays, closed
  const D0 = plData(), have = PL_KEYS.filter(k => D0[k]), teen = noMax(), typed = PL_KEYS.filter(k => !D0[k] || D0[k].typed), known = u18() || !teen || !typed.length ? "" : `<section class="card"><details class="more"><summary>Known max</summary>${plStartForm(typed, D0)}</details></section>`;
  if (!have.length) return teen ? `<section class="card plx plempty"><h2>Squat, bench, deadlift</h2><p class="sub">${benchUnpaused() ? BENCH_TNG() : "Log a squat, a paused bench press or a deadlift. This page then shows your estimated max, a top set for today and your trend."}</p></section>${known}` : `<section class="card plx plempty"><h2>Squat, bench, deadlift</h2><p class="sub">Type your current best for each lift to start now, or log a squat, a paused bench press or a deadlift. This page then plans the road to your next best lift: a top set for today, blocks back from your meet date, a forecast and your next milestone.</p>${plStartForm(PL_KEYS, D0)}</section>`;
  if (!D0[G.plLift]) G.plLift = have[0];
  const o = D0[G.plLift], cfg = plCfg(), meet = plMeet(), goal = plGoal(o), nowWk = Math.floor(dailyIndexFor(today0()) / 7), n = meet ? Math.min(24, meet.weeks) : 12;
  // on Strength with no meet date the lift runs in 4-week waves (strWave in app.js), so the week moves on
  const thisWk = plThisWk(o, n), P = plPeak(o, n), wave = thisWk.b === "wave", isNew = thisWk.b === "new";
  if (wave || isNew) { P.W = isNew ? [Object.assign({ i: 0 }, thisWk)] : STR_WAVE.map(([pc, reps], i) => ({ i, b: i === 3 ? "lite" : "wave", reps, sets: 1, kg: i === thisWk.wi ? thisWk.kg : plN25(o.e1 * pc / 100), of: pc })); P.blocks = []; }
  else P.W = P.W.map((x, i) => { const kg = !i ? thisWk.kg : strShown() ? Math.min(x.kg, Math.floor(o.e1 / 2.5) * 2.5) : x.kg; return Object.assign({}, x, { kg, sets: i ? x.sets : thisWk.sets, of: kg / o.e1 * 100 }); });
  const perWk = (P.goal / o.e1 - 1) * 100 / n, okWk = perWk <= 0.35 ? 0 : perWk <= 0.7 ? 1 : 2;
  const wkR = strShown() ? strOfWeek(o.key) : [], wkMax = num((wkR[0] || [])[3]) || o.e1, wkP = strDay(thisWk, wkMax, (wkR[0] || [])[4]), [s1, s2] = wkP.sets;   // the same sets as Train › Strength
  const tot = have.length === 3 ? PL_KEYS.reduce((a, k) => a + D0[k].e1, 0) : null, goalTot = have.length === 3 ? PL_KEYS.reduce((a, k) => a + plGoal(D0[k]), 0) : null;
  const liftChips = plChips("lift", have.map(k => [k, PL_NAME[k]]), G.plLift);
  let h = "";
  // home: the meet drives the page
  const dsk = document.documentElement.classList.contains("dsk");
  if (!dsk) h += plTri(D0, meet, n, nowWk);
  if (!teen) h += `<section class="card plx plhome"><div class="plrow"><div class="nutlabel">${meet ? esc(cfg.name || "Your meet") + (cfg.fed ? " · " + esc(cfg.fed) : "") : "No meet date yet"}</div><button type="button" class="btn alt sm" data-pl="edit">${G.plEdit ? "Close" : meet ? "Change" : "Set meet and goals"}</button></div>${!dsk && tot ? `<div class="plrow pltot"><span class="nutlabel">Total now</span><b class="num plmid">${plKg(tot)} kg</b></div>` : ""}
    ${meet ? `<div class="plrow"><div><span class="num plbig">${meet.days}</span> <span class="plunit">day${meet.days === 1 ? "" : "s"}</span></div><div class="plright"><div class="sub">${meet.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</div>${goalTot ? `<div><b class="num">${plKg(goalTot)}</b> <span class="sub">goal total</span></div>` : ""}</div></div>` : `<p class="sub">${!strShown() ? "Add a meet date and the page counts back from it. With no date it plans a 12-week run-in." : "Add a meet date and the plan counts back from it. " + (isNew ? "With no date it stays on sets of 8 until you have a year of lifting." : "With no date it runs in 4-week waves.")}</p>`}
    ${G.plEdit ? `<div class="plform">${plLbHint()}<label>Meet date<input type="date" data-plf="date" value="${esc(cfg.date || "")}" min="${isoDay(today0())}"></label>${G.plDateOld ? `<p class="hint">That date has passed. Pick a date from today on.</p>` : ""}<label>Meet name<input type="text" data-plf="name" maxlength="40" value="${esc(cfg.name || "")}" placeholder="Optional"></label><label>Federation<input type="text" data-plf="fed" maxlength="40" list="plfeds" value="${esc(cfg.fed || "")}" placeholder="Optional"></label><datalist id="plfeds">${PL_FEDS.map(f => `<option value="${esc(f[0])}">`).join("")}</datalist>
      ${have.map(k => `<label>${PL_NAME[k]} goal, kg<input type="text" inputmode="decimal" autocomplete="off" data-plf="goal:${k}" value="${esc(cfg.goal[k] || "")}" placeholder="${plGoal(D0[k])}"></label>`).join("")}<label>Weight class limit, kg<input type="text" inputmode="decimal" autocomplete="off" data-plf="cls" value="${esc(cfg.cls || "")}" placeholder="From your body weight"></label><p class="hint">An empty goal means your estimated max plus 3%.</p></div>${PL_KEYS.some(k => D0[k] && D0[k].typed) ? `<div class="nutlabel plgap">Typed-in bests</div>${plStartForm(PL_KEYS.filter(k => D0[k] && D0[k].typed), D0)}` : ""}` : ""}${G.plEdit || !meet ? plFind() : ""}${PL_KEYS.some(k => !D0[k]) ? `<div class="nutlabel plgap">${!D0.bench && benchUnpaused() ? "Not counted yet" : "Not logged yet"}</div>${!D0.bench && benchUnpaused() ? `<p class="hint">${BENCH_TNG()}</p>` : ""}${plStartForm(PL_KEYS.filter(k => !D0[k]), D0)}` : ""}
    ${dsk && !strShown() ? `<div class="plnow"><div class="nutlabel">This week · ${thisWk.eased ? "Lighter week" : PL_BLK[thisWk.b][0]}</div><div class="plrow"><span><b class="num plmid">${PL_NAME[G.plLift]} ${plKg(thisWk.kg)} × ${thisWk.reps}</b></span><span class="sub">${thisWk.sets > 1 ? thisWk.sets + " sets" : "1 set"}</span></div></div>` : dsk ? `<div class="plnow"><div class="nutlabel">This week · ${wkP.rest ? (meet.days ? "Rest before the meet" : "Meet day") : wkP.dl ? "Deload week" : thisWk.eased ? "Lighter week" : wave ? `Strength, week ${thisWk.wi + 1} of 4` : PL_BLK[thisWk.b][0]}</div><div class="plrow"><span><b class="num plmid">${PL_NAME[G.plLift]}${s1 ? ` ${plKg(s1[1])} × ${s1[2]}` : ""}</b></span><span class="sub">${!s1 ? "No sets" : wave && s2 || s2 && s2[1] !== s1[1] ? `${Math.round(s1[1] / wkMax * 100)}%, then ${wkP.sets.length - 1} × ${s2[2]} at ${plKg(s2[1])}` : s2 ? wkP.sets.length + " sets" : "1 set"}</span></div></div>` : ""}
    ${(thisWk.miss || thisWk.climb) && wkP.why ? `<p class="sub plgap">${wkP.why}</p>` : ""}${strShown() && !CV() ? `<button type="button" class="btn full st-train" data-strgo="${o.key}">Train ${PL_NAME[o.key].toLowerCase()} on Strength ›</button>` : ""}</section>`;
  // what the Strength tab sent here this week
  if (wkR.length) { const S = wkR.flatMap(r => strSets(r).filter(z => z.reps !== "").map(z => ({ r, kg: num(z.load), n: z.reps, ok: +z.reps >= 1 }))), top = S.reduce((a, z) => !a || z.ok > a.ok || z.ok === a.ok && z.kg > a.kg ? z : a, null), dt = new Date(top.r[0] + "T00:00:00"), done = S.filter(z => z.ok).length, need = wkP.sets.length, m0 = num(wkR[0][3]), nm = PL_NAME[o.key].toLowerCase(), lb = lbv(top.r[1]), wt = v => lb ? lbNum(v) + " lb" : plKg(v), wtU = v => wt(v) + (lb ? "" : " kg"), off = wkR.every(r => /^bench/i.test(r[1]) && !/^y/i.test(r[2] || ""));
    h += `<section class="card plx plstr"><h2>From your Strength tab</h2><div class="pl3"><div><span class="sub">${top.r[0] === isoDay(today0()) ? "Today" : isNaN(dt) ? "This week" : esc(dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))}</span><b class="num">${wt(top.kg)} × ${esc(top.n)}</b></div><div><span class="sub">Felt</span><b class="num">${esc(top.r[4] || "–")}</b></div><div><span class="sub">Sets this week</span><b class="num">${done}${done <= need ? ` of ${need}` : ""}</b></div></div><p class="sub plgap">${off ? "These reps were not paused, so they do not change your bench max." : m0 > 0 && o.e1 > m0 + 0.4 ? `Your ${nm} max went from ${wt(m0)} to ${wtU(o.e1)}.` : `Your ${nm} max stays ${wtU(o.e1)}.`}</p></section>`; }
  const close = meet && meet.days <= 14; if (close) h += plMeetDay(D0, have, meet) + `<h3 class="plhead">Training</h3>`;
  // today's top set
  const [reps, rpe] = plTop(), tw = plN25(plLoadFor(o, o.e1, reps, 10 - rpe));
  h += `<section class="card plx"><h2>Today's top set</h2>${liftChips}${o.typed ? `<p class="hint">${PL_NAME[G.plLift]}: from the best you typed in (${plKg(o.e1)} kg). ${o.series.length ? "Your logged sets have not beaten it yet." : "Log a set of it to use your real numbers."}</p>` : ""}${D0.bench ? "" : `<p class="hint">Bench counts only paused reps, the competition standard. Mark a bench set as paused to see it here.</p>`}<div class="nutlabel plgap">Reps</div>${plChips("reps", (u18() ? [6, 7, 8] : teen ? [3, 5] : [1, 2, 3, 5]).map(r => [r, r]), reps)}<div class="nutlabel plgap">Reps left in the tank</div>${plChips("rpe", [[7, "3"], [8, "2"], [9, "1"], [10, "0"]].slice(0, teen ? 3 : 4), rpe)}
    <div class="plbox"><div><span class="num plbig">${plKg(tw)}</span> <span class="plunit">kg × ${reps}</span></div><div class="sub">${(tw / o.e1 * 100).toFixed(0)}% of your ${plKg(o.e1)} kg estimated max. ${esc(plPlates(tw))}</div></div>
    <div class="pl3"><div><span class="sub">Felt easy</span><b class="num">${plKg(tw + 2.5)}</b></div><div><span class="sub">As planned</span><b class="num">${plKg(tw)}</b></div><div><span class="sub">Felt heavy</span><b class="num">${plKg(plN25(tw * 0.96))}</b></div></div>
    ${o.tng ? `<p class="hint">Bench numbers come from touch-and-go sets, lowered 4% for a paused lift.</p>` : ""}</section>`;
  // peaking blocks
  const sel = P.W[Math.min(G.plWk == null ? (wave ? thisWk.wi : 0) : G.plWk, P.W.length - 1)];
  if (!teen) h += `<section class="card plx plroad"><h2>Road to ${plKg(P.goal)} kg</h2><div class="plrow"><span class="sub">${PL_NAME[G.plLift]} · ${plKg(o.e1)} kg now · ${P.goal > o.e1 ? "+" + plKg(P.goal - o.e1) + " kg" : "at your goal"} in ${n} week${n === 1 ? "" : "s"}${meet ? "" : " (no meet date)"}</span><span class="plchip ${["ok", "warn", "bad"][okWk]}">${["Realistic", "A stretch", "Too much"][okWk]}</span></div>
    <div class="plbar">${P.W.map(x => `<button type="button" data-pl="wk" data-v="${x.i}" aria-label="Week ${x.i + 1}, ${PL_BLK[x.b][0]}" aria-pressed="${x.i === sel.i}" class="${x.i === sel.i ? "on" : ""}" style="background:${PL_BLK[x.b][1]}">${x.i + 1}</button>`).join("")}</div>
    <div class="plkey">${P.blocks.map(([b, c]) => `<span><i style="background:${PL_BLK[b][1]}"></i>${PL_BLK[b][0]} ${c} wk</span>`).join("")}</div>
    <div class="plbox"><div class="nutlabel">Week ${sel.i + 1} · ${wave ? `${STR_WAVE[sel.i][2]}${sel.i === thisWk.wi ? " · this week" : ""}` : PL_BLK[sel.b][0] + (isNew ? "" : ` · ${n - sel.i - 1} week${n - sel.i - 1 === 1 ? "" : "s"} out`)}</div><div class="plrow"><span><b class="num plmid">${plKg(sel.kg)} kg × ${sel.reps}</b>${sel.sets > 1 ? ` <span class="sub">${sel.sets} sets</span>` : ""}</span><span class="sub">${sel.of.toFixed(0)}% of today's max</span></div>${sel.b === "tap" ? `<div class="sub">One single at your opener early in the week, then rest.</div>` : ""}</div>
    ${!P.blocks.length ? `<p class="hint">${isNew ? "Sets of 6 to 8 build the lift first. Heavy singles come later." : "Four weeks, then again from your max of that day. A few heavy sets a week above 80% keep a max going up. The max goes up when a logged set beats it. The order of the weeks is our choice, not research."}</p></section>` : `<p class="hint">Counted back from the end: taper 1 week, peaking 3, strength 4, and volume before that. The split and the "realistic" mark are our estimate, not research.</p></section>`}`;
  // trend and forecast
  const meetWk = nowWk + n, F = plForecast(o, meetWk, nowWk);
  h += `<section class="card plx plfore"><h2>Forecast</h2>${plTrend(o, teen ? null : goal, nowWk, meetWk, F)}
    ${F ? `<div class="pl3"${teen ? ' style="grid-template-columns:1fr 1fr"' : ""}><div><span class="sub">Max now</span><b class="num">${plKg(o.e1)}</b></div><div><span class="sub">${meet ? "Meet day" : "In " + n + " weeks"}</span><b class="num">${plKg(F.at)}</b></div>${teen ? "" : `<div class="dk"><span class="sub">Goal</span><b class="num">${plKg(goal)}</b></div>`}</div>
      ${teen ? "" : `<p class="sub plgap">${F.at >= goal ? `On this trend you have <b>${plKg(F.at - goal)} kg</b> in hand.` : `On this trend you land <b>${plKg(goal - F.at)} kg</b> short of your goal.`}</p>`}` : `<p class="sub">Three weeks with a logged ${PL_NAME[G.plLift].toLowerCase()} set of 10 reps or fewer draw the forecast.</p>`}
    <p class="hint">Each dot is the best estimated max of a week. The dashed line carries the rate of your last 8 weeks forward, held to 0.5% a week at most, because early jumps do not last. Our estimate, not research.</p></section>`;
  // milestones: the next one, and the ladder that fills itself
  const nx = plNext(o);
  const rungs = [[5, 0.25], [3, 0.5], [2, 0.75], [1, 1]].map(([r, f]) => { const e = o.e1 + (goal - o.e1) * f, w = r === 1 ? goal : plUp25(plLoadFor(o, e, r, 0)); return { r, w, done: (o.rep[r] || 0) >= w }; });
  if (!teen) h += `<section class="card plx"><h2>Next milestone</h2><div class="plbox"><div class="plrow"><span><span class="num plbig">${plKg(nx.t)}</span> <span class="plunit">kg × ${nx.r}</span></span>${nx.cur ? `<span class="plchip ok">+${plKg(nx.t - nx.cur)} kg on your best</span>` : ""}</div><div class="sub">${nx.cur ? `Your heaviest set of ${nx.r === 1 ? "1 rep" : nx.r + " reps"} or more is ${plKg(nx.cur)} kg.` : `No set of ${nx.r} or more logged yet.`} This one beats your estimated max. The app ticks it when you log the set.</div></div>
    <details class="more"><summary>Ladder to ${plKg(goal)} kg</summary><div class="plrungs">${rungs.slice().reverse().map(g => `<div class="${g.done ? "done" : ""}"><i></i><b class="num">${plKg(g.w)} × ${g.r}</b><span class="sub">${g.done ? "Done" : g.r === 1 ? (meet ? "Meet day" : "The goal") : (o.rep[g.r] ? "Best so far " + plKg(o.rep[g.r]) : "Not logged yet")}</span></div>`).join("")}</div></details></section>`;
  // fatigue check: planned against logged effort (RW6) and a fall of the estimated max (RW7). The app offers, the lifter decides.
  const FT = plFatigue(o), ease = (cfg.ease || {})[o.key], asked = ease && ease.wk === FT.wk;
  h += `<section class="card plx"><h2>Fatigue check</h2>${FT.rows.length ? `<table class="t pltab"><tr><th>${PL_NAME[G.plLift]} top set</th><th>Planned</th><th>Logged</th><th></th></tr>${FT.rows.map(r => `<tr><td>${plWkName(o, r.w)}</td><td class="n">${r.felt ? "As planned" : r.plan}</td><td class="n"><b>${r.felt || r.got}</b></td><td class="n"><span class="plchip ${r.hard ? "warn" : "ok"}">${r.hard ? "Harder" : "As planned"}</span></td></tr>`).join("")}</table><p class="hint">Reps left in the tank on the heaviest set of the week${strShown() ? ", or how it felt on Strength" : ""}.</p>` : `<p class="sub">Log reps left in the tank on your ${PL_NAME[G.plLift].toLowerCase()} sets to compare them with the plan.</p>`}
    ${FT.flag ? `<div class="plbox plwarn"><b>${FT.run && FT.dip ? "Two hard weeks, and your estimated max fell twice." : FT.run ? "Two weeks ran harder than planned." : "Your estimated max fell two weeks in a row."}</b><div class="sub">${teen ? "Take your top sets about 5% lighter for one week, then go on." : "Offer: top sets 5% lighter for one week, then back to the plan."}</div></div>
      ${teen ? "" : plChips("ease", [["y", "Take the lighter week"], ["n", "Keep the plan"]], asked ? ease.pick : "") + `<p class="hint">${asked && ease.pick === "y" ? "Done. This week's top set is 5% lighter." : asked ? "Plan kept. The app asks again only if next week also flags." : "The app never changes the plan without your tap."}</p>`}` : `<p class="sub plgap">${FT.rows.length || o.series.length >= 3 ? "No flag. One hard or down week is normal." : ""}</p>`}</section>`;
  // workload: Prilepin table for the latest logged week (IN2) and tonnage by week (IN3)
  const wkAll = [...new Set(have.flatMap(k => Object.keys(D0[k].sets).map(Number)))].sort((a, b) => a - b).slice(-8), lastW = Object.keys(o.sets).map(Number).sort((a, b) => b - a)[0];
  const ton = wkAll.map(w => { let t = 0, pw = 0; have.forEach(k => (D0[k].sets[w] || []).forEach(z => { t += z.w * z.r; pw += z.w * z.r * (z.w / D0[k].e1 * 100); })); return { w, t, pc: t ? pw / t : 0 }; }), tsel = ton.find(x => x.w === G.plTon) || ton[ton.length - 1], tmax = Math.max(1, ...ton.map(x => x.t));
  if (tsel) h += `<section class="card plx"><h2>Workload</h2><div class="sub">${PL_NAME[G.plLift]}, latest logged week, against Prilepin's chart.</div><table class="t pltab"><tr><th>Zone</th><th>Reps a set</th><th>Your reps and the range</th></tr>${PL_PRI.slice(0, teen ? 3 : 4).map(([lo, hi, rs, mn, mx, opt]) => { const mine = (o.sets[lastW] || []).filter(z => z.w / o.e1 * 100 >= lo && z.w / o.e1 * 100 < hi).reduce((a, z) => a + z.r, 0), X = v => Math.min(100, v / 36 * 100), st = !mine ? "" : mine < mn ? "under the range" : mine > mx ? "over the range" : "in range";
      return `<tr><td><b>${hi > 100 ? "90%+" : lo + "–" + (hi - 1) + "%"}</b></td><td class="n">${u18() ? rs : minReps(rs)}</td><td><div class="plpri"><i class="rg" style="left:${X(mn)}%;width:${X(mx) - X(mn)}%"></i><i class="op" style="left:${X(opt)}%"></i>${mine ? `<i class="me${st === "in range" ? "" : " off"}" style="left:${X(mine)}%"></i>` : ""}</div><span class="sub">${mine ? mine + " reps · " + st : "none"} (${mn}–${mx})</span></td></tr>`; }).join("")}</table>
    <div class="plrow plgap"><div><div class="nutlabel">Squat + bench + deadlift</div><span class="num plmid">${(tsel.t / 1000).toFixed(1)} tonnes</span></div><div class="plright"><b class="num">${tsel.pc.toFixed(0)}%</b><div class="sub">average of max</div></div></div>
    <div class="plton">${ton.map(x => `<button type="button" data-pl="ton" data-v="${x.w}" class="${x === tsel ? "on" : ""}" aria-pressed="${x === tsel}" aria-label="${(x.t / 1000).toFixed(1)} tonnes"><i style="height:${Math.max(4, x.t / tmax * 100)}%"></i></button>`).join("")}</div>
    <p class="hint">Green band: the chart's range. Dashed line: its best number. Bar: you. Prilepin's chart is an old coaching rule from weightlifting, not research, so it is a hint and never changes your plan. Percent uses today's estimated max.</p></section>`;
  // overload dial (OL3)
  const tools = Object.entries(PL_TOOLS).filter(([, t]) => D0[t[1]]);
  if (tools.length && !teen) { const tk = PL_TOOLS[G.plTool] && D0[PL_TOOLS[G.plTool][1]] ? G.plTool : tools[0][0], t = PL_TOOLS[tk], oo = D0[t[1]], w = Math.floor(oo.e1 * G.plOver / 100 / 2.5 + 1e-9) * 2.5;
    h += `<section class="card plx"><h2>Overload</h2><div class="chips">${tools.map(([k, v]) => `<button type="button" data-pl="tool" data-v="${k}" class="${k === tk ? "on" : ""}" aria-pressed="${k === tk}">${v[0]}</button>`).join("")}</div>
      <label class="plrange"><span><b>${G.plOver}%</b> of your max</span><input type="range" data-plf="over" min="100" max="110" step="0.5" value="${G.plOver}" aria-label="Percent of your max"></label>
      <div class="plbox"><div><span class="num plbig">${plKg(w)}</span> <span class="plunit">kg</span></div><div class="sub">${esc(plPlates(w))}. ${t[2]} ${plKg(Math.max(0, w - oo.e1))} kg above your ${plKg(oo.e1)} kg max.</div></div><p class="hint">The dial stops at 110%. Keep these to 1 to 3 reps, in the strength and peaking blocks.</p></section>`; }
  h += plWeight(meet);
  h += known;
  // clubs and badges (XT5). Decision B11: a badge is earned only from logged true singles; an estimate shows "est."
  // U4: under 18, no clubs and no points: both compare a total with other lifters
  if (!teen) { const bw = bwAt(), proven = have.length === 3 && PL_KEYS.every(k => D0[k].single) ? PL_KEYS.reduce((a, k) => a + D0[k].single, 0) : 0, B = [];
    if (tot) { const c0 = Math.max(100, Math.floor(tot / 100) * 100); [c0, c0 + 100].forEach(c => B.push([c + " club", proven >= c, tot >= c, proven >= c ? "Total " + plKg(proven) + " kg from singles" : tot >= c ? "Total about " + plKg(tot) + " kg. Prove it with singles." : plKg(c - tot) + " kg to go"])); }
    [["squat", 2], ["bench", 1.5], ["deadlift", 2.5]].forEach(([k, m]) => { if (!D0[k] || calmMode()) return; const t = bw * m; B.push([m + "× body weight " + PL_NAME[k].toLowerCase(), D0[k].single >= t, D0[k].e1 >= t, D0[k].single >= t ? plKg(D0[k].single) + " kg single" : D0[k].e1 >= t ? "Prove it with a single of " + plKg(plUp25(t)) + " kg." : plKg(plUp25(t)) + " kg needed"]); });
    h += `<section class="card plx"><h2>Clubs and badges</h2><div class="plbadges">${B.map(b => `<div class="${b[1] ? "got" : b[2] ? "est" : ""}"><b>${esc(b[0])}</b><span class="sub">${b[1] ? "Earned · " : b[2] ? "est. · " : ""}${esc(b[3])}</span></div>`).join("")}</div><p class="hint">A badge is earned by logged singles (1 rep). An estimate from heavier reps shows as est. until then.</p></section>`; }
  // points
  if (tot && !u18()) { const sx = plSex(), bw = bwAt(), dk = plDotsK(sx, bw), dots = tot * dk, g = G.plDotsGoal || Math.ceil((dots + 1) / 25) * 25, need = g / dk;
    h += `<section class="card plx plpts" data-needs="adult"><h2>Points</h2><div class="sub">Total ${plKg(tot)} kg${calmMode() ? "" : ` at ${bw.toFixed(1)} kg body weight`}, ${sx === "f" ? "women" : "men"}.</div>
      <div class="pl3"><div class="dk"><span class="sub">DOTS</span><b class="num">${dots.toFixed(1)}</b></div><div><span class="sub">IPF GL</span><b class="num">${(tot * plGlK(sx, bw)).toFixed(2)}</b></div><div><span class="sub">Wilks</span><b class="num">${(tot * plWilksK(sx, bw)).toFixed(1)}</b></div></div>
      <label class="plrange"><span>What total for <b>${g}</b> DOTS?</span><input type="range" data-plf="dots" min="200" max="600" step="5" value="${g}" aria-label="DOTS goal"></label>
      <div class="plbox"><div class="plrow"><span><b class="num plmid">${plKg(plUp25(need))} kg total</b></span><span class="sub">${need > tot ? plKg(plUp25(need - tot)) + " kg to go" : "You have it"}</span></div>${calmMode() ? "" : `<div class="sub">One more kg of body weight costs about ${(g / plDotsK(sx, bw + 1) - need).toFixed(1)} kg of total for the same score.</div>`}</div>
      <p class="hint">IPF GL uses the classic (raw, sleeves) numbers. DOTS and Wilks are the same in every division, so compare scores only inside one division.</p></section>`; }
  else if (!u18()) h += `<section class="card plx plpts" data-needs="adult"><h2>Points</h2><p class="sub">DOTS, IPF GL and Wilks need a total. Still to log: ${PL_KEYS.filter(k => !D0[k]).map(k => PL_NAME[k].toLowerCase()).join(" and ")}.</p></section>`;
  if (!close && !teen) h += plMeetDay(D0, have, meet);
  return h;
}
function plTrend(o, goal, nowWk, meetWk, F) {
  const p = o.series.slice(-10); if (!p.length) return "";
  const W = 340, H = 150, L = 34, R = 10, T = 12, B = 22, ys = p.map(q => q[1]).concat(goal ? [goal] : [], F ? [F.at] : []), y0 = Math.floor((Math.min(...ys) - 2) / 5) * 5, y1 = Math.ceil((Math.max(...ys) + 2) / 5) * 5, x0 = p[0][0], x1 = Math.max(meetWk, x0 + 1);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  let s = `<svg class="chart pltrend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${PL_NAME[o.key]} estimated max by week${goal ? `, with your goal of ${plKg(goal)} kg` : ""}">`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)" opacity=".35"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${Math.round(yv)}</text>`; }
  if (goal) s += `<line x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="var(--pink,#FF2E7E)" stroke-width="2" stroke-dasharray="5 4"/><text x="${L + 4}" y="${Y(goal) - 4}" fill="var(--pink,#FF2E7E)">GOAL ${plKg(goal)}</text>`;
  if (F) s += `<line x1="${X(F.from[0])}" y1="${Y(F.from[1])}" x2="${X(meetWk)}" y2="${Y(F.at)}" stroke="var(--red)" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round"/><circle cx="${X(meetWk)}" cy="${Y(F.at)}" r="4" fill="none" stroke="var(--red)" stroke-width="2"/>`;
  if (p.length > 1) s += `<polyline fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" points="${p.map(q => X(q[0]) + "," + Y(q[1])).join(" ")}"/>`;
  s += p.map((q, i) => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="${i === p.length - 1 ? 4.5 : 3}" fill="${i === p.length - 1 ? "var(--red)" : "var(--card)"}" stroke="var(--ink)" stroke-width="2"/>`).join("");
  return s + `<text x="${L}" y="${H - 4}">${p.length} wk logged</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${plMeet() ? "MEET" : "+" + (meetWk - nowWk) + " WK"}</text></svg>`;
}
/* ===== AF build batch 1 (Kyle's yes marks on the 200-features page; thread "Resume buildable roadmap items", 22 Dec):
   cards for Progress › Strength. AF39 this year's bests + AF202 fresh start for bests (Records), AF56 effort trend (Lifts),
   AF58 sets per muscle per month, AF43 push and pull sets, AF44 block against block (Totals). stCards() returns [tab, html]. */
const { vrows, sLoad, trueLoad, keyOf, vk, libList, catList, catOf, PB_GROUPS, pbGcred, hardLocal, compOf } = G;
const stMon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const stDd = i => { const d = dateForIndex(i); return d.getDate() + " " + stMon[d.getMonth()] + (d.getFullYear() !== today0().getFullYear() ? " " + d.getFullYear() : ""); };
const stAll = () => [...G.hrows.map(y => G.saneRow(y)), ...G.rows].filter(y => y && y.s && loggedSets(y));   // real rows: one per exercise row, earlier blocks first
const stHard = y => { const v = num(y.hard); return y.hard !== "" && v != null ? v : hardLocal(y); };
let stCr = new Map();   // one look-up per lift per draw: the lists hold about 1,000 names (PR 434 made Progress fast)
const stCred = n => { if (!stCr.has(n)) stCr.set(n, (libList().find(e => e.name === n) || catList().find(e => e.name === n) || catOf(n) || {}).cred || []); return stCr.get(n); };
// best set of a row by estimated max; an assisted lift counts less help as more and a bodyweight lift counts the body (capOf's rules); a pin or step machine ranks by its own number
const stUp = (e, r, a) => e > a.e || (e === a.e && r > a.r);   // the same estimate: more reps wins
const stTop = y => { const K = G.assistK(y), B = !K && G.bwLift(y) ? bwAt(dIndexOf(y)) || 0 : 0; return y.s.reduce((a, z) => { if (z.reps === "" || !(+z.reps >= 1)) return a; const w = sLoad(y, z); if (w == null) return a;
  const e = (K ? Math.max(0.5, K - w) : (trueLoad(y, w) ?? w) + B) * (1 + Math.min(B ? 30 : 12, +z.reps) / 30); return !a || stUp(e, +z.reps, a) ? { w, r: +z.reps, e } : a; }, null); };
// AF39 + AF202: best set ever and best set this year, per lift (and variant); the bests-from date starts new bests
function yearBest() {
  const yr = today0().getFullYear(), bf = settings.bestFrom, by = new Map();
  for (const y of vrows()) { if (!loggedSets(y) || num(y.load) == null) continue; const t = stTop(y); if (!t) continue;
    const k = keyOf(y) + "|" + vk(y), i = dIndexOf(y), o = by.get(k) || { y, n: 0, all: null, yr: null }; o.n++;
    if (!o.all || stUp(t.e, t.r, o.all)) o.all = Object.assign({ i }, t);
    if (dateForIndex(i).getFullYear() === yr && (!o.yr || stUp(t.e, t.r, o.yr))) o.yr = Object.assign({ i }, t);
    by.set(k, o); }
  const L = [...by.values()].filter(o => o.yr).sort((a, b) => b.n - a.n), st = (t, o) => `<span style="white-space:nowrap">${esc(G.fmtL(G.mk(o.y), t.w))} × ${t.r}</span><br><span class="sub">${stDd(t.i)}</span>`;
  const row = o => `<tr><td>${esc(nice(keyOf(o.y)))}${vk(o.y) ? ` <span class="sub">${esc(vk(o.y))}</span>` : ""}</td> <td>${st(o.yr, o)}</td> <td>${o.all.e > o.yr.e * 1.005 ? st(o.all, o) : `<b>This year</b>`}</td> </tr>`;
  const head = `<tr><th>Lift</th> <th>Best in ${yr}</th> <th>Best ever</th> </tr>`;
  return `<section class="card stybest"><h2>This year's bests</h2><p class="sub">Your best set of each lift in ${yr}, next to your best ever. Best = the set with the highest estimated max.</p>
    ${L.length ? `<table class="t">${head}${L.slice(0, 8).map(row).join("")}</table>${L.length > 8 ? `<details class="more"><summary>${L.length - 8} more lifts</summary><table class="t">${head}${L.slice(8).map(row).join("")}</table></details>` : ""}` : `<p class="sub">Nothing logged in ${yr} yet.</p>`}
    <div class="grp"><b>Start new bests</b><p class="sub">${bf ? `New bests count from ${stDd(G.dailyIndexFor(new Date(bf + "T00:00:00")))}. Sets before that date stay in your history, and they do not count when the app looks for a new best.` : "After a long break or a move to a new gym, new bests can count from today. Your old bests stay in your history."}</p>
    <button type="button" class="btn alt" data-act="bestfrom" data-v="${bf ? "" : isoDay(today0())}">${bf ? "Count all bests again" : "Start new bests from today"}</button></div></section>`;
}
// AF56: average reps in reserve you typed per lift per week, the last 4 weeks of this block with a typed value (G.rows: this block only)
function effort() {
  const by = {}; for (const y of G.rows.filter(loggedSets)) { for (const z of y.s) { if (z.reps === "" || z.rir === "" || String(z.v || "").trim() === "str") continue; const v = num(z.rir); if (v == null || v < 0 || v > 10) continue;
    const o = by[y.plain] = by[y.plain] || {}, w = o[y.week] = o[y.week] || [0, 0]; w[0] += v; w[1]++; } }
  const wks = [...new Set(Object.values(by).flatMap(o => Object.keys(o).map(Number)))].sort((a, b) => a - b).slice(document.documentElement.classList.contains("dsk") ? -4 : -6);
  const L = Object.entries(by).map(([n, o]) => ({ n, o, c: wks.reduce((a, w) => a + (o[w] ? o[w][1] : 0), 0) })).filter(x => x.c && wks.filter(w => x.o[w]).length >= 2).sort((a, b) => b.c - a.c).slice(0, 8);
  if (!L.length || wks.length < 2) return `<section class="card steff"><h2>How close to failure</h2><p class="sub">Shows once a lift has reps in reserve (RIR) typed in 2 different weeks.</p></section>`;
  const wl = w => w === 0 ? "Intro" : "Wk " + w;
  return `<section class="card steff"><h2>How close to failure</h2><p class="sub">The average reps in reserve (RIR) you typed for each lift, by week. A lower number means your sets were closer to failure.</p>
    <div class="stx"><table class="t"><tr><th>Lift</th> ${wks.map(w => `<th class="n">${wl(w)}</th> `).join("")}</tr>${L.map(x => `<tr data-p="${esc(x.n)}"><td>${esc(nice(x.n))}</td> ${wks.map(w => `<td class="n">${x.o[w] ? (Math.round(x.o[w][0] / x.o[w][1] * 10) / 10).toLocaleString("en-GB") : "–"}</td> `).join("")}</tr>`).join("")}</table></div>
    <p class="hint">Only the RIR you typed counts. A set saved with the plan's RIR does not.</p></section>`;
}
// AF58: hard sets per muscle group per calendar month, last 4 months; indirect work counts half (the plan builder's rule)
function monthSets() {
  const t0 = today0(), ms = [...Array(4)].map((_, k) => { const d = new Date(t0.getFullYear(), t0.getMonth() - 3 + k, 1); return d.getFullYear() * 12 + d.getMonth(); });
  const gs = Object.keys(PB_GROUPS), S = {}; gs.forEach(g => S[g] = ms.map(() => 0));
  for (const y of stAll()) { const d = dateForIndex(dIndexOf(y)), j = ms.indexOf(d.getFullYear() * 12 + d.getMonth()); if (j < 0) continue; const h = stHard(y); if (!h) continue; const c = stCred(y.plain); gs.forEach(g => { S[g][j] += h * pbGcred(c, g); }); }
  if (!gs.some(g => S[g].some(Boolean))) return "";
  return `<section class="card stmon"><h2>Sets per muscle by month</h2><p class="sub">Hard sets in each calendar month. A muscle that works without being the target counts half a set.</p>
    <table class="t"><tr><th>Muscle</th> ${ms.map(m => `<th class="n">${stMon[m % 12]}</th> `).join("")}</tr>${gs.map(g => `<tr><td>${esc(g)}</td> ${S[g].map(v => `<td class="n">${v ? Math.round(v) : "–"}</td> `).join("")}</tr>`).join("")}</table>
    <p class="hint">${stMon[ms[3] % 12]} is not over yet.</p></section>`;
}
/* AF43 (App Feature Evidence 8.4): weekly hard sets as plain counts, never a ratio, a score or a warning colour. A lift counts for
   a group when it trains that group directly: push = chest or front delts, pull = lats or upper back, front of thigh = quads,
   back of thigh and glutes = hamstrings or glutes with no quads. Shows after 2 logged weeks with a lift in each group. */
function balance() {
  const D1 = (c, ks) => ks.some(k => (c[k] || 0) >= 1), wk = {};
  for (const y of G.rows.filter(loggedSets)) { const c = stCred(y.plain), h = stHard(y); if (!h) continue; const o = wk[y.week] = wk[y.week] || [0, 0, 0, 0], q = D1(c, [2, 3]);
    if (D1(c, [0, 1, 8])) o[0] += h; if (D1(c, [11, 12])) o[1] += h; if (q) o[2] += h; else if (D1(c, [4, 6])) o[3] += h; }
  const ws = Object.keys(wk).map(Number).sort((a, b) => a - b), tot = [0, 1, 2, 3].map(k => ws.reduce((a, w) => a + wk[w][k], 0));
  if (ws.length < 2 || tot.some(v => !v)) return "";
  const nm = ["Push", "Pull", "Front of thigh", "Back of thigh and glutes"];
  return `<section class="card stbal"><h2>Balance of your week</h2><p class="sub">Hard sets for pushing and pulling lifts, and for the front and back of the thigh, in your last 4 weeks.</p>
    <table class="t"><tr><th>Week</th> ${nm.map(n => `<th class="n">${n}</th> `).join("")}</tr>${ws.slice(-4).reverse().map(w => `<tr><td>${w === 0 ? "Intro" : "Week " + w}</td> ${wk[w].map(v => `<td class="n">${Math.round(v * 10) / 10}</td> `).join("")}</tr>`).join("")}</table>
    <p class="hint">These are set counts, not targets. If a muscle is one of your goals and it gets few sets, add a lift for it.</p></section>`;
}
// AF44: any two blocks side by side: sessions, sets, hard sets and the best estimated max of each lift both blocks have
let bvA = null, bvB = null;
function blockVs() {
  const all = stAll(), ns = [...new Set(all.map(y => y.arch || 0))].sort((a, b) => (a || 1e9) - (b || 1e9));   // 0 = this block
  if (ns.length < 2) return `<section class="card stbvs"><h2>Block against block</h2><p class="sub">Shows once you have finished a block and started the next one.</p></section>`;
  if (!ns.includes(bvA)) bvA = ns[ns.length - 2]; if (!ns.includes(bvB)) bvB = ns[ns.length - 1];
  const nm = n => n ? "Block " + n : "This block", of = n => all.filter(y => (y.arch || 0) === n);
  const key = {}, sum = ys => { const e = {}; ys.forEach(y => { const t = stTop(y); if (t) key[y.plain] = mk(y); if (t) e[y.plain] = Math.max(e[y.plain] || 0, t.e); });
    return { ses: new Set(ys.map(y => y.week + y.day)).size, sets: ys.reduce((a, y) => a + loggedSets(y), 0), hard: ys.reduce((a, y) => a + stHard(y), 0), e, n: ys.reduce((o, y) => (o[y.plain] = (o[y.plain] || 0) + loggedSets(y), o), {}) }; };
  const A = sum(of(bvA)), B = sum(of(bvB)), both = Object.keys(A.e).filter(n => B.e[n]).sort((a, b) => (B.n[b] + A.n[b]) - (B.n[a] + A.n[a])).slice(0, 8);
  const sel = (k, v) => `<select data-bvs="${k}" aria-label="${k === "a" ? "First" : "Second"} block">${ns.map(n => `<option value="${n}"${n === v ? " selected" : ""}>${nm(n)}</option>`).join("")}</select>`;
  const r = (l, a, b) => `<tr><td>${l}</td> <td class="n">${a}</td> <td class="n">${b}</td> </tr>`, pc = (a, b) => { const p = (b / a - 1) * 100; return `<span class="${p > 0 ? "up" : p < 0 ? "down" : ""}">${p > 0 ? "+" : ""}${p.toFixed(1)}%</span>`; };
  return `<section class="card stbvs"><h2>Block against block</h2><div class="stbsel">${sel("a", bvA)}<span>against</span>${sel("b", bvB)}</div>
    <table class="t"><tr><th></th> <th class="n">${nm(bvA)}</th> <th class="n">${nm(bvB)}</th> </tr>${r("Sessions", A.ses, B.ses)}${r("Sets logged", A.sets, B.sets)}${r("Hard sets", Math.round(A.hard), Math.round(B.hard))}</table>
    ${both.length ? `<div class="nutlabel plgap">Best estimated max, ${wUnit() === "lb" ? "lb" : "kg"}</div><table class="t"><tr><th>Lift</th> <th class="n">${nm(bvA)}</th> <th class="n">${nm(bvB)}</th> <th class="n">Change</th> </tr>${both.map(n => `<tr><td>${esc(nice(n))}${kgMk(key[n]) ? " (kg)" : ""}</td> <td class="n">${eMax(key[n], A.e[n])}</td> <td class="n">${eMax(key[n], B.e[n])}</td> <td class="n">${pc(A.e[n], B.e[n])}</td> </tr>`).join("")}</table>` : `<p class="sub">These blocks have no lift in common.</p>`}
    ${bvB === 0 || bvA === 0 ? `<p class="hint">This block is not finished yet.</p>` : ""}</section>`;
}
document.addEventListener("change", ev => { const s = ev.target.closest("[data-bvs]"); if (!s) return; if (s.dataset.bvs === "a") bvA = +s.value; else bvB = +s.value; render(); });
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=bestfrom]"); if (!b) return; if (b.dataset.v) settings.bestFrom = b.dataset.v; else delete settings.bestFrom; saveSettings(); render(); });
const stCards = () => (stCr = new Map(), 0) || [["records", yearBest()], ["lifts", effort()], ["totals", monthSets()], ["totals", balance()], ["totals", blockVs()]];
// the other cards of Progress › Strength (they were in app.js until the texts in lb, reports #699 and #694)
const { rowE1, sessE1, fmtDM, isDsk, moBand, records, unitOf, LB, mk, lbE, eMax, eU, loadT } = G;
const kgMk = k => wUnit() === "lb" && !lbE(k) && unitOf(k) === "kg";   // a machine marked kg in a table whose heading says lb
function strengthMore() {
  const out = {}, done = G.rows.filter(y => loggedSets(y)), t0 = today0(), nowI = dailyIndexFor(t0), nowWk = Math.floor(nowI / 7);
  const lb = wUnit() === "lb", U = lb ? "lb" : "kg", wt = v => lb ? Math.round(v / LB).toLocaleString() : plKg(v), wt25 = v => wt(lb ? v : plN25(v));   // kg stays in 2.5 kg steps, lb in whole pounds
  const dOf = y => dateForIndex(dIndexOf(y)), dd = fmtDM;
  const e1Row = y => { try { return sessE1(y, { bw: false }, bwAt(dIndexOf(y))).e1 || 0; } catch (e) { return rowE1(y); } };
  // DS16 anchor lifts: the first lift of each plan day, best estimated max per week from the log
  { const w = Math.max(1, ...done.map(y => y.week)), codes = weekCodes(), wks = [...Array(isDsk() ? 4 : 6)].map((_, k, a) => w - a.length + 1 + k).filter(k => k >= 1);
    const lines = codes.map(c => { const x = dayRows(w, c)[0] || dayRows(1, c)[0]; if (!x) return null;
      const v = wks.map(k => { const ys = G.rows.filter(y => y.week === k && y.plain === x.plain && loggedSets(y) && num(y.load) != null); return ys.length ? Math.max(...ys.map(e1Row)) : null; });
      const f = v.find(n => n), l = [...v].reverse().find(n => n); return { n: nice(x.plain), p: x.plain, k: mk(done.filter(y => y.plain === x.plain).pop() || x), c, v, ch: f && l && f !== l ? (l / f - 1) * 100 : null }; }).filter(Boolean);
    const nm = [...new Set(lines.map(r => r.n))];   // W1: before any log, name the person's own anchor lifts, never a fixed list
    if (lines.length && !lines.some(r => r.v.some(Boolean))) out.anchors = `<section class="card dsanch"><h2>Anchor lifts</h2><p class="sub">Anchor lifts are the first lift of each plan day: ${esc(nm.length > 1 ? nm.slice(0, -1).join(", ") + " and " + nm[nm.length - 1] : nm[0])}. Their estimated max shows here by week once you have logged them.</p></section>`;
    else if (lines.length) out.anchors = `<section class="card dsanch"><h2>Anchor lifts, ${U}</h2><div class="sub">Estimated max by week, from your log. The first lift of each plan day.</div><table class="t"><tr><th>Lift</th>${wks.map(k => `<th class="n">Wk ${k}</th>`).join("")}<th class="n">Change</th></tr>
      ${lines.map(r => { const li = r.v.map(Boolean).lastIndexOf(true), B = li < 0 ? null : moBand(r.p, nowI); return `<tr data-p="${esc(r.p)}"><td>${esc(r.n)} <span class="sub">(${esc(r.c)}${kgMk(r.k) ? ", kg" : ""})</span></td>${r.v.map((n, j) => `<td class="n">${n ? eMax(r.k, n) : "–"}${j === li && B ? `<i class="mo-band" style="--bw:${B.f.toFixed(3)}" title="Range ${eMax(r.k, Math.round(B.lo))} to ${eMax(r.k, Math.round(B.hi))} ${eU(r.k)}"></i>` : ""}</td>`).join("")}<td class="n ${r.ch > 0 ? "up" : r.ch < 0 ? "down" : ""}">${r.ch == null ? "–" : (r.ch > 0 ? "+" : "") + r.ch.toFixed(1) + "%"}</td></tr>`; }).join("")}</table><p class="hint">The bar under the newest number shows the estimate's range. It is narrower when your sets end close to failure with few reps.</p></section>`; }
  // DS4 plateau finder: no new best for 3 weeks or more, still trained in the last 14 days
  let recs = []; try { recs = records(); } catch (e) {}
  { const by = {}; for (const y of done.filter(y => num(y.load) != null)) { const k = keyOf(y) + "|" + vk(y); (by[k] = by[k] || { ys: [], best: null }).ys.push(y); }
    recs.filter(r => r.kind === "best").forEach(r => { const k = keyOf(r.y) + "|" + vk(r.y); if (by[k] && (!by[k].best || dIndexOf(r.y) > dIndexOf(by[k].best))) by[k].best = r.y; });
    const pl = Object.values(by).map(o => { const ys = o.ys.sort((a, b) => dIndexOf(a) - dIndexOf(b)), ref = o.best || ys[0], last = ys[ys.length - 1], after = ys.filter(y => dIndexOf(y) > dIndexOf(ref)).length;
      return { ref, last, after, wks: Math.floor((nowI - dIndexOf(ref)) / 7), hasBest: !!o.best }; })
      .filter(o => o.wks >= 3 && o.after >= 2 && nowI - dIndexOf(o.last) <= 14).sort((a, b) => b.wks - a.wks).slice(0, 5);
    out.plateau = `<section class="card dsplat"><h2>Plateau finder</h2><div class="sub">Lifts with no new best for 3 weeks or more that you still train.</div>${pl.length ? pl.map(o => { const top = o.ref.s.filter(z => z.reps !== "").map(z => +z.reps), r = top.length ? Math.max(...top) : 10;
      const tip = r >= 12 ? "Try 6 to 10 reps for 2 weeks." : r <= 6 ? "Try 10 to 15 reps for 2 weeks." : "Add one set for 2 weeks, or swap to a variant for one block.";
      return `<div class="dsrow"><b>${esc(nice(o.ref.plain))}</b><span class="tag">${o.wks} weeks</span><span class="sub">${o.hasBest ? "Last best" : "First session"}: ${dd(dOf(o.ref))}, ${esc(loadT(mk(o.ref), num(o.ref.load)))}. ${o.after} sessions since. ${tip}</span></div>`; }).join("") : `<p class="sub">No plateau: every lift you trained in the last 14 days has a new best in the last 3 weeks, or too few sessions to tell.</p>`}</section>`; }
  // DS9 records calendar: days with a new best, last 16 weeks
  { const days = {}; recs.forEach(r => { const i = dIndexOf(r.y); days[i] = (days[i] || 0) + 1; });
    const mon = nowI - ((t0.getDay() + 6) % 7), first = mon - 15 * 7, mx = Math.max(1, ...Object.values(days));
    const cols = [...Array(16)].map((_, c) => `<div class="dscalc">${[...Array(7)].map((_, d) => { const i = first + c * 7 + d, n = days[i] || 0; return `<i class="${i > nowI ? "fut" : ""}" style="--a:${n ? 0.25 + 0.75 * n / mx : 0}" title="${dd(dateForIndex(i))}: ${n} record${n === 1 ? "" : "s"}"></i>`; }).join("")}</div>`).join("");
    const inWin = Object.entries(days).filter(([i]) => +i >= first), tot = inWin.reduce((a, [, n]) => a + n, 0), top = inWin.sort((a, b) => b[1] - a[1])[0];
    out.cal = `<section class="card dscal"><h2>Records calendar</h2><div class="sub">Days with a new best or a best on a hard day, last 16 weeks. Darker = more records.</div><div class="dscalg"><div class="dscald">${["M", "T", "W", "T", "F", "S", "S"].map(d => `<span>${d}</span>`).join("")}</div>${cols}</div><p class="hint">${tot ? `${tot} records on ${inWin.length} days.${top ? ` Most in one day: ${top[1]}, on ${dd(dateForIndex(+top[0]))}.` : ""}` : "No records in the last 16 weeks."}</p></section>`; }
  // DS11 forecast + DS17 competition place: squat, bench, deadlift
  let P = {}; try { P = plData(); } catch (e) {}
  { const ks = PL_KEYS.filter(k => P[k] && !P[k].typed && P[k].series.length >= 3);
    if (ks.length) out.fore = `<section class="card dsfore"><h2>Forecast</h2><div class="sub">Estimated max${lb ? " in lb" : ""} if the trend of the last 8 weeks holds. The weekly rate is held between −1% and +0.5% of your max, because early jumps do not last.</div><table class="t"><tr><th>Lift</th><th class="n">Now</th><th class="n">In 4 weeks</th><th class="n">In 8 weeks</th></tr>
      ${ks.map(k => { const o = P[k], f = n => { const F = plForecast(o, nowWk + n, nowWk); if (!F) return "–"; const r = o.e1 * (0.01 + 0.005 * n); return `${wt25(F.at - r)}–${wt25(F.at + r)}`; }; return `<tr><td>${PL_NAME[k]}</td><td class="n">${wt(o.e1)}</td><td class="n">${f(4)}</td><td class="n">${f(8)}</td></tr>`; }).join("")}</table><p class="hint">A forecast, not a promise. Lifts need 3 weeks with a logged set to show here.</p></section>`;
    if (PL_KEYS.every(k => P[k]) && !u18()) { const tot = PL_KEYS.reduce((a, k) => a + P[k].e1, 0), bw = bwAt(), L = compLadder("pl_total", bw);
      if (L) { const tiers = [[2, "Local"], [3, "Regional"], [4, "National"], [6, "Continental"]];
        out.place = `<section class="card dsplace" data-needs="adult"><h2>Competition place</h2><div class="sub">${stdF() ? "Women" : "Men"}, ${esc(L[0])} kg class, raw. Your estimated total: <b>${wt25(tot)} ${U}</b>${PL_KEYS.some(k => P[k].typed) ? " (part typed in)" : ""}.</div><table class="t"><tr><th>Meet</th><th class="n">Typical winning total</th><th class="n">You</th></tr>
          ${tiers.map(([i, n]) => { const v = L[2][i], gap = tot - v; return `<tr><td>${n}</td><td class="n">${wt(v)}</td><td class="n ${gap >= 0 ? "up" : ""}">${gap >= 0 ? "Would win" : wt25(-gap) + ` ${U} short`}</td></tr>`; }).join("")}</table>
          <p class="hint">Typical winning total = the middle winner's total at meets of that level in your class, from open meet results. A full placing needs every lifter's total, which the app does not hold.</p></section>`; } } }
  // DS15 variants and gyms
  { const by = {}, key = {}; for (const y of done.filter(y => num(y.load) != null)) { const v = vk(y) || "Standard", e = e1Row(y); if (!e) continue; const o = by[y.plain] = by[y.plain] || {}; o[v] = Math.max(o[v] || 0, e); key[y.plain + "|" + v] = mk(y); }
    const ls = Object.entries(by).filter(([, o]) => Object.keys(o).length >= 2).sort((a, b) => Math.max(...Object.values(b[1])) - Math.max(...Object.values(a[1]))).slice(0, 8);
    if (ls.length) out.vars = `<section class="card dsvar"><h2>Variants and gyms</h2><div class="sub">Best estimated max of the same lift on each machine, gym or variant.</div>${ls.map(([n, o]) => { const st = o.Standard || Math.max(...Object.values(o));
      return `<div class="dsrow"><b>${esc(nice(n))}</b><span class="sub">${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([v, e]) => `${esc(v)} ${eMax(key[n + "|" + v], e)}${lb ? " " + eU(key[n + "|" + v]) : ""}${v !== "Standard" && o.Standard ? ` (${Math.round(e / st * 100)}%)` : ""}`).join(" · ")}</span></div>`; }).join("")}<p class="hint">Machines differ between gyms, so their numbers are not compared with each other.</p></section>`; }
  // DS13 lifetime totals
  { let kg = 0, reps = 0; const per = {};
    for (const y of done) for (const z of y.s) { if (z.reps === "" || !(+z.reps > 0)) continue; const w = (lb ? trueLoad(y, sLoad(y, z)) : num(sLoad(y, z))) || 0; kg += w * +z.reps; reps += +z.reps; const p = per[y.plain] = per[y.plain] || { kg: 0, sets: 0 }; p.kg += w * +z.reps; p.sets++; }
    const hard = done.reduce((a, y) => a + (num(y.hard) || 0), 0), sess = new Set(done.map(y => y.week + "|" + y.day)).size, best = recs.filter(r => r.kind === "best").length;
    const nf = v => Math.round(v).toLocaleString("en-GB"), vol = v => nf(lb ? v / LB : v), top = Object.entries(per).sort((a, b) => b[1].kg - a[1].kg).slice(0, 5);
    out.tot = `<section class="card dstot"><h2>Lifetime totals</h2><div class="sub">Everything logged in this sheet.</div><div class="kpis dskp"><div class="kpi"><div class="v">${vol(kg)}</div><div class="l">${U} lifted</div></div><div class="kpi"><div class="v">${nf(hard)}</div><div class="l">Hard sets</div></div><div class="kpi"><div class="v">${nf(reps)}</div><div class="l">Reps</div></div><div class="kpi"><div class="v">${sess}</div><div class="l">Sessions</div></div><div class="kpi"><div class="v">${best}</div><div class="l">New bests</div></div></div>
      ${top.length ? `<table class="t"><tr><th>Lift</th><th class="n">${U} lifted</th><th class="n">Sets</th></tr>${top.map(([n, p]) => `<tr><td>${esc(nice(n))}</td><td class="n">${vol(p.kg)}</td><td class="n">${p.sets}</td></tr>`).join("")}</table>` : ""}</section>`; }
  return out;
}
/* US16 (Kyle 24 Dec): Strength on the phone. The two week tables become colour grids and every other Lifts card becomes one line
   with its answer, which opens to the same card. The PC keeps the cards. */
const stLine = (s, ans, h = s.querySelector("h2")) => { const d = document.createElement("details"), b = document.createElement("div");
  d.className = "stl"; d.innerHTML = `<summary><h2>${esc(h.textContent)}</h2><span>${esc(ans)}</span></summary>`; b.className = "stlb"; h.remove(); b.append(...s.childNodes); d.append(b); s.replaceChildren(d); s.classList.add("stln"); return d; };
function stPhone(V, tab) {
  const lifts = [...V.querySelectorAll('[data-stt="lifts"]')], tabs = V.querySelector("[data-sttabs]");
  const val = td => parseFloat(td.textContent);
  for (const t of V.querySelectorAll(".dsanch table.t, .steff table.t")) {
    const rir = !!t.closest(".steff"); t.closest("section").classList.add("stg");
    if (!rir) t.querySelector("tr").lastElementChild.remove();
    for (const tr of [...t.rows].slice(1)) {
      tr.dataset.hist = tr.dataset.p; tr.cells[0].insertAdjacentHTML("afterbegin", `<button type="button" data-hist="${esc(tr.dataset.p)}"></button>`); tr.cells[0].firstChild.append(tr.cells[0].childNodes[1]);
      const c = [...tr.cells], td = c.slice(1, rir ? undefined : -1), nm = c[0]; let last = null;
      if (!rir) { const ch = c[c.length - 1], cd = nm.querySelector(".sub"), g = ch.textContent; cd.textContent = cd.textContent.replace(/[()]/g, "") + (g === "–" ? "" : " · " + g); ch.remove(); }
      for (const x of td) { const v = val(x); if (isNaN(v)) { x.classList.add("no"); continue; }
        if (rir) x.style.setProperty("--k", Math.max(0, 1 - v / 3).toFixed(2)); else if (last != null && v !== last) x.classList.add(v < last ? "dn" : v / last > 1.01 ? "up2" : "up1");
        last = v; }
    }
  }
  const n = (s, q) => s.querySelectorAll(q).length, lift = k => k + (k === 1 ? " lift" : " lifts");
  for (const s of lifts) {
    if (s.classList.contains("stg")) continue;
    const h = s.querySelector("h2"), sub = s.querySelector("summary .sub"), rows = n(s, ".dsrow, .plist button, .valrow"), nx = /^Next: (.+)\.$/.exec(sub ? sub.textContent : "");
    const ans = s.matches(".techcard") ? (nx ? nx[1] : "all used") : s.matches(".dsplat") ? (rows ? lift(rows) : "none") : s.matches(".dsfore") ? lift(n(s, "tr") - 1) : s.matches(".dsanch, .steff") ? "not yet" : s.querySelector(".exgrid") ? String(rows) : lift(rows);
    const old = s.querySelector("details.more"); if (old) { if (s.querySelector(".exgrid")) sub.remove(); else old.before(sub); old.querySelector("summary").remove(); old.replaceWith(...old.childNodes); }
    keep(stLine(s, ans, h), "st " + h.textContent, s.matches(".dsanch"));
  }
  const g = V.querySelector(".dsanch.stg"), e = V.querySelector(".steff");
  if (g) { g.querySelector(".hint").innerHTML = `<i class="up2"></i>Up <i class="dn"></i>Down <i></i>Same. Tap a row for its sets. The line under the newest number shows the estimate's range.`; }
  if (g) g.querySelector(".sub").textContent = "Estimated max by week. The first lift of each plan day.";
  if (e && e.matches(".stg")) e.querySelector(".sub").textContent = "Average reps in reserve (RIR) you typed. A lower number is closer to failure.";
  if (tab !== "lifts") return;
  if (tabs) V.append(tabs);
  const f = lifts.find(s => s.matches(".dsanch")); if (f) { (V.querySelector(".badsets") || { after: x => V.prepend(x) }).after(f); if (e) f.after(e); }
}
const el = (tag, cls, html = "") => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const keep = (d, k, open) => { d.dataset.plo = k; d.open = !!(plOpen.get(k) ?? open); return d; };
const wkHead = w => { const d = dailyIndexFor(today0()) - G.riI0(w); return d >= 0 && d < 7 ? "This week" : w === 0 ? "Intro" : "Week " + w; };
/* US46 (Kyle 24 Dec): Overview on the phone: the score and a large muscle map, then This week beside All time, then lines.
   The cards are drawn first and their parts move here, so the PC keeps the cards. */
function ovPhone(V, w) {
  const q = s => V.querySelector(s);
  const S = q(".sscore"), W = q(".stwin"), B = q(".strk"), R = q(".rc-entry"), rec = q(".recstrip"), nut = [...V.children].find(s => /in a nutshell/.test(s.firstElementChild?.textContent || "") && !s.matches(".sscore"));
  const share = q("[data-act=shareStrength]"), cmp = q("[data-act=compare]"), sg = q(".sglist"), all = [...sg.children], cols = el("div", "ovcols");
  if (share) { share.className = "linkbtn"; q(".ssh").append(share); q(".ssbtns").remove(); }
  const chips = q("[data-swin]"); if (chips) q(".bodywrap").after(chips);
  if (W || nut) {
    const L = el("section", "ovc", `<h2>${wkHead(w)}</h2>`), row = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`; let sum = "";
    if (W) { const hs = /· (.+) of (.+) hard/.exec(W.querySelector(".ststrip b").textContent); L.append(W.querySelector(".stgrp")); if (hs) sum = row("All muscles", hs[1] + "/" + hs[2]); }
    if (nut) sum += [...nut.querySelectorAll(".kpi")].map(k => row(k.querySelector(".l").textContent, k.querySelector(".v").textContent)).join("");
    L.append(el("div", "ovsum", sum)); if (W) L.append(el("p", "sub", W.querySelector(".ststrip span").innerHTML + ". " + W.lastElementChild.textContent)); cols.append(L);
  }
  const A = el("section", "ovc ova" + (S.matches(".ssempty") ? " ssempty" : ""), "<h2>All time</h2>"); A.append(sg);
  if (all.length > 10) { const d = keep(el("details", "ovall", `<summary>All ${all.length} muscles</summary><div class="sglist"></div>`), "sg"); d.lastChild.append(...all.slice(9)); A.append(d); }
  if (cmp) { cmp.className = "ovcmp"; A.append(cmp); }
  cols.append(A); W?.remove(); nut?.remove();
  const h2 = t => el("h2", "", t), k = [...B.querySelectorAll(".kpi .v")].pop().textContent, nw = B.querySelectorAll(".bdtile.new").length;
  keep(stLine(B, nw ? nw + " new" : k, h2("Badges")), "bd", !!nw);
  if (R) keep(stLine(R, /goals: (.+ done)/.exec(R.textContent)?.[1] || ""), "rc");
  V.replaceChildren(...[S, cols, rec, B, R].filter(Boolean));
}
/* US23 (Kyle 24 Dec): Body on the phone: the weight chart first, then a tape band, a food and recovery grid, and one line per card. */
function boPhone(V, w) {
  const T = s => (s.querySelector("h2") || {}).textContent, all = [...V.children], by = t => all.find(s => T(s) === t), txt = (s, q) => (s.querySelector(q) || {}).textContent || "";
  const W = by("Body weight"), tape = V.querySelector(".tapec"), food = by("Recovery and food"), sites = n => n + (n === 1 ? " site" : " sites"), band = (t, r = "") => `<div class="bobar"><h2>${t}</h2>${r}</div>`;
  if (W) {
    const k = [...W.querySelectorAll(".kpi")].map(x => [x.querySelector(".v").textContent, x.querySelector(".l").textContent]);
    W.classList.add("bowt"); W.querySelector("h2").className = "vh";
    if (k.length > 2) W.querySelector(".kpis").replaceWith(el("div", "bonow", `<b class="num">${k[0][0]}</b><div><span>${k[0][1].replace("7-day avg ", "")}, 7-day average</span><b>${k[1][0] === "–" ? "No 4-week trend yet" : k[1][0] + k[1][1].replace("4-week trend,", "")}</b></div><div><span>Since start</span><b>${k[2][0]}</b></div>`));
    const how = W.querySelector("svg ~ .hint"), d = keep(el("details", "bohow", "<summary>How to read this chart</summary>"), "how"); if (how) { how.replaceWith(d); d.append(how); }
    const m = how && /Target (?:gain |loss |)from week 3.+$/.exec(how.lastChild.data || ""); if (m) { how.lastChild.data = how.lastChild.data.slice(0, m.index); d.before(el("p", "sub", esc(m[0]))); }
  }
  if (tape) {
    const b = tape.querySelector("[data-act=tape]"), t = tape.querySelector("table"), sub = tape.querySelector(".ch .sub"); tape.classList.add("bosec");
    tape.querySelector(".ch").replaceWith(el("div", "bobar", "<h2>Measurements</h2>")); b.className = "linkbtn"; b.textContent = "Measure ›"; tape.firstElementChild.append(b);
    if (t) {
      const tr = [...t.rows].slice(1), two = [tr.find(x => /waist/i.test(x.textContent)), tr.find(x => /^arm/i.test(x.textContent))].filter(Boolean), pick = two.length > 1 ? two : tr.slice(0, 2);
      t.before(el("div", "bogrid two", pick.map(x => `<div><span>${x.cells[0].innerHTML}</span><b>${x.cells[2].textContent} cm${x.cells[3].querySelector("br") ? ` <i>${x.cells[3].firstChild.data}</i>` : ""}</b><small>${txt(x.cells[3], "small")}</small></div>`).join("")));
      const d = keep(el("details", "stl", `<summary><h2>All measurements</h2><span>${sites(tr.length)}</span></summary><div class="stlb"></div>`), "tape"); t.replaceWith(d); d.lastChild.append(sub, t);
    } else tape.append(sub);
  }
  if (food) {
    const r = [...food.querySelectorAll("tr")].slice(1).map(x => [...x.cells].map(c => c.textContent)); food.classList.add("bosec");
    food.innerHTML = band("Food and recovery", `<span>${wkHead(w)}</span>`) + `<div class="bogrid">${r.map(([l, a, b]) => `<div><b>${b}</b><span>${l}</span><small>${wkHead(w) === "This week" ? "last wk" : "wk before"} ${a}</small></div>`).join("")}</div><p class="sub">Weekly averages from your daily check-ins.</p>`;
  }
  const A = { "Weigh-in calendar": s => s.querySelectorAll("rect > title").length - (s.textContent.match(/no weigh-in/g) || []).length + 1 + " weigh-ins", "Sleep and HRV": s => (/About (\S+) ms/.exec(s.textContent) || [])[1] ? "+" + /About (\S+) ms/.exec(s.textContent)[1] + " ms an hour" : "no clear link",
    "Food against target": s => (/(\d+ of \d+) logged/.exec(s.textContent) || ["", "14 days"])[1] + (/logged/.test(s.textContent) ? " days" : ""), "Training load and recovery": s => s.querySelectorAll("rect").length + " weeks", "Tape: change per site": s => sites(s.querySelectorAll("rect").length),
    "Tape trend and sets": s => /Switch on/.test(s.textContent) ? "off" : "on", "Recovery trends": () => "14 days", "Progress photos": s => s.querySelector("[data-act=pconnect]") ? "not connected" : "", "Mobility checks": s => txt(s, ".btn") ? "test due" : "" };
  const line = s => { const t = T(s); if (t && !s.matches(".bowt,.bosec,.stln")) keep(stLine(s, A[t] ? A[t](s) : ""), t); };
  V.replaceChildren(...[W, tape, food, ...all.filter(s => ![W, tape, food].includes(s))].filter(Boolean)); [...V.children].forEach(line);
  if (V.querySelector("#pt-body")) new MutationObserver((_, o) => { o.disconnect(); if (V.querySelector(".bosec")) V.querySelectorAll("#pttape,#ptmob").forEach(line); }).observe(V, { childList: true });   // plan-tools.js puts its cards in later
}
/* US26 (Kyle 24 Dec): Review on the phone: the week as a sheet, This week beside Coach says, then one line per card. */
function rePhone(V, w) {
  const card = k => V.querySelector(`[data-ri="${k}"]`), sun = V.querySelector(".sunrv"), txt = (s, q) => (s && s.querySelector(q) || {}).textContent || ""; if (!card(1)) return;
  const i0 = riI0(w), t0 = dailyIndexFor(today0()), st = riWeekStats(w), nm = wkDayNames(), kg = wUnit() === "kg", day = f => nm.map((_, k) => i0 + k > t0 ? "" : f(i0 + k, k) ?? ""), one = v => v == null ? "" : String(Math.round(v * 10) / 10);
  const at = RI_DAYS.reduce((a, d) => { if (dayRows(w, d).length) a[dayOff(d, w)] = d; return a; }, []), done = nm.map((_, k) => !!at[k] && dayRows(w, at[k]).some(loggedSets));
  const code = d => { const n = String(G.sessNames[d] || d).split(" - ")[0].trim(), p = n.split(/\s+/); return `<span aria-hidden="true">${esc(p.length > 1 ? p.map(x => /^\d+/.exec(x) || x[0]).join("").slice(0, 3).toUpperCase() : n.slice(0, 4))}</span><span class="vh">${esc(n)}</span>`; };
  const pain = nm.map((_, k) => at[k] ? Math.max(-1, ...dayRows(w, at[k]).map(x => +(/\bP(\d+)/.exec(x.flag || "") || [0, -1])[1])) : -1);
  const rows = [["Session", "", nm.map((_, k) => at[k] ? code(at[k]) : "–")], ["Hard sets", "", nm.map((_, k) => done[k] ? one(st.per[k]) : "")],
    !calmMode() && ["Weight", kg ? "kg" : "lb", day(i => { const v = bwKg(dval(i, "I")); return v == null ? "" : one(kg ? v : v / 0.45359237); }), "I"], ["Sleep", "hours", day(i => one(nightH(i)))],
    ["Protein", "g", day(i => { const v = num(dval(i, "L")); return v == null ? "" : riNf(v); }), "L"], ["Pain", "0 to 10", day((i, k) => { const v = Math.max(num(dval(i, "BF")) ?? -1, pain[k]); return v < 0 ? "" : one(v); }), "BF"]].filter(r => r && !(r[3] && hiddenF(r[3]) && !r[2].some(Boolean)));
  const sheet = el("section", "card rewk", `<h2 class="vh">Week ${w}, day by day</h2><table><tr><td></td>${nm.map((d, k) => `<th scope="col"${i0 + k === t0 ? ' class="on" aria-current="date"' : ""}><span aria-hidden="true">${d[0]}</span><span class="vh">${d}</span></th>`).join("")}</tr>${rows.map(([l, u, v], j) => `<tr><th scope="row">${l}${u ? `<small>${u}</small>` : ""}</th>${v.map((x, k) => `<td class="${j < 2 ? done[k] ? "done" : "" : x === "" ? "" : "has"}">${x}</td>`).join("")}</tr>`).join("")}</table>`);
  const ld = /^(\d+) of (\d+)/.exec(txt(card(2), ".ris")), dl = deloadSug(w), N = Math.max(...G.rows.map(x => x.week)), grp = [...sun.querySelectorAll("[data-dec]")], ch = grp.filter(g => /ADD|CUT|DELOAD/.test(txt(g, ".on") || txt(g, ".sug"))).length, ask = [...sun.querySelectorAll(".dec")].filter(g => !g.querySelector(".on")).length;
  const n = (k, a, b = a + "s") => `${k} ${k === 1 ? a : b}`, half = (t, L) => `<div><h2>${t}</h2>${L.map(x => `<p>${x}</p>`).join("")}</div>`;
  const two = el("section", "card retwo", half(wkHead(w), [n(Math.round(st.hard), "hard set"), n(st.pr, "new best"), `Week ${w} of ${N}`]) + half("Coach says", [ld ? n(+ld[1], "load changes", "loads change") : "No loads yet", dl ? `Deload week ${dl.on || dl.next}` : "No deload", ch ? n(ch, "set change") : "Same sets"]));
  const none = (s, a) => s.querySelector(".rif") && !s.querySelector("svg,.rikpi,ul") ? "nothing logged" : a, big = (s, q = "b") => txt(s, q);
  const A = { 1: s => big(s) + " sessions", 2: () => ld ? `${ld[1]} of ${ld[2]}` : "not yet", 3: s => none(s, "against your normal"), 4: s => none(s, (/out of (\d+) logged/.exec(s.textContent) || [])[1] + " of 7 logged"), 5: s => ((/^\d+ of \d+/.exec(txt(s, ".ris")) || ["not yet"])[0]) + ([...s.querySelectorAll(".richips")].some(c => !c.querySelector(".on")) ? " · add a reason" : ""),
    6: s => s.querySelector(".ripain") ? (/\d+ of 10/.exec(big(s)) || [""])[0] : "none", 7: s => big(s, "svg text") + " of 2 signs", 8: s => big(s), 9: () => `${w} of ${N}`, 10: s => big(s, "[data-rifoc].on b") || (s.querySelector("[data-rifoc]") ? "pick one" : "this week"), 11: s => /Minutes(\d+)/.exec(s.textContent)?.[1] ? /Minutes(\d+)/.exec(s.textContent)[1] + " min" : "",
    12: s => s.querySelector("table") ? n(s.querySelectorAll("tr").length - 1, "site") : "", 13: s => txt(s, ".ris").split(":")[0], 14: s => n(s.querySelectorAll("li").length, "week"), 15: s => n(s.querySelectorAll(".attrow").length, "day"), 16: s => s.querySelector("li") ? n(s.querySelectorAll("li").length, "pattern") : "not yet" };
  const L = [2, 10, 15, 5, 1, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16].map(card).filter(Boolean);
  keep(stLine(sun, ask ? n(ask, "decision") + " to make" : grp.length ? "done" : sun.querySelector(".rvautol") ? `week ${w - 1} applied for you` : "no suggestions"), "sun" + w, ask);
  for (const s of L) { const k = s.dataset.ri; keep(stLine(s, A[k](s)), "ri" + k); }
  V.replaceChildren(sheet, two, sun, ...L);
}
const phone = (sub, V, tab, w) => sub === "overview" ? ovPhone(V, w) : sub === "body" ? boPhone(V, w) : sub === "review" ? rePhone(V, w) : sub === "strength" && stPhone(V, tab);
return { riCards, plView, plPhone, stCards, strengthMore, phone, attAct, plDotsK, plWilksK, plGlK, plOdds, plWuLadder };
};
