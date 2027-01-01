/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (pgApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_PG_V = "1.401.13";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_PG = G_ => {
"use strict";
const { $, CAT, MUSC, PAST_FAILURE, PL_KEYS, PL_NAME, RARITY, RARITY_N, RV, TAPE_SITES, ageNow, animateIn, badCard, badges, bdLevel, blendE1, bwAt, bwKg, bwNum, bwU, calAdvice, calmMode, can, cardioNote, catMatch, cdApiLoad, colIdx, compCard, compLadder, credText, dIndexOf, dailyIndexFor, dateForIndex, dayRows, decOf, drawPhotos, dval, esc, everDone, exInfo, featOn, fmtDM, fmtKg, fmtL, fmtMon, gemsOn, healthCard, hiddenF, hideOff, hoursIn, isDlRow, isDsk, isPR, keyOf, kgText, lazyPage, loggedSets, ls, lsBlk, mk, moGo, moIO, modOk, modsOf, nice, noAdvice, noFail, num, photoCard, plData, plForecast, plKg, plN25, progLoad, progSubs, pt, r4Week, rarityCol, rarityPat, recCard, recEntry, recReviewHTML, recStrip, records, render, reviewGroups, rowE1, rowSets, rsLoad, runOff, rv, rvAutoLine, rvHasData, sLoad, sessE1, sessN, settings, shortName, sideGap, skipped, softTxt, ssOf, statusCard, stdF, streakFire, streaks, strengthCard, sugOf, tapWord, tapeCard, tapeChange, tapeLbl, tapeLimb, tapeOk, tapeRows, tgt, tkey, today0, ttLoad, ttWait, u18, vk, wAvg, weekCodes, wkIdx, wtRate } = G_;
/* K5 (9.2.3): projected body weight = the 28-day trend (wtRate) drawn 14 days ahead from the last 7-day average, as a
   cone (rate ± its 95% band). No projection while wtRate is null. In the person's unit (SG1). */
function bwProjection(avg, tIdx) {
  const r = wtRate(tIdx), last = avg[avg.length - 1]; if (r.rate == null || !last) return null;
  const k = bwNum(r.rate) / 7, hw = bwNum(r.hw) / 7;
  return { from: last, to: [last[0] + 14, last[1] + k * 14], lo: last[1] + (k - hw) * 14, hi: last[1] + (k + hw) * 14, rate: k * 7, hw: hw * 7 };
}
// "Since start" (9.2.3): the first 7-day average with 4+ weigh-ins, not one typed start weight
function wtFirstAvg(endIdx) {
  for (let i = 6; i <= endIdx; i++) { const v = []; for (let j = i - 6; j <= i; j++) { const x = bwKg(dval(j, "I")); if (x != null) v.push(x); } if (v.length >= 4) return v.reduce((a, b) => a + b, 0) / v.length; }
  return null;
}
function lineChart(pts, avg, proj, band) {
  const W = 340, H = 140, L = 30, R = 8, T = 10, B = 22;
  const all = [...pts, ...avg, ...(proj ? [proj.to, [0, proj.lo], [0, proj.hi]] : [])].map(p => p[1]); if (!all.length) return `<div class="empty" style="padding:20px">No weigh-ins yet.</div>`;
  const xs = [...pts, ...avg, ...(proj ? [proj.to] : [])].map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 6);
  let y0 = Math.floor(Math.min(...all) - .5), y1 = Math.ceil(Math.max(...all) + .5);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  const lblS = d => { const dt = dateForIndex(d); return dt.getDate() + " " + fmtMon(dt); };
  const sp = avg.map(p => [+X(p[0]).toFixed(1), +Y(p[1]).toFixed(1), lblS(p[0]) + " · " + p[1].toFixed(1) + " kg"]);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Body weight chart" data-mokey="${avg.length}|${avg.length ? avg[avg.length - 1].join("|") : ""}|${pts.length}"${sp.length > 1 ? ` data-scrub='${esc(JSON.stringify(sp))}'` : ""}>`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${yv.toFixed(1)}</text>`; }
  s += pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="var(--mut)" opacity=".6"/>`).join("");
  if (avg.length > 1) {   // RW99 (CH6): a light band from the lowest to the highest weigh-in of the 7 days up to each point of the average
    const bd = avg.map(([x]) => { const w = pts.filter(p => p[0] <= x && p[0] > x - 7).map(p => p[1]); return w.length ? [X(x).toFixed(1), Y(Math.min(...w)).toFixed(1), Y(Math.max(...w)).toFixed(1)] : null; }).filter(Boolean);
    if (bd.length > 1) s += `<path class="mo-wband" d="M${bd.map(b => b[0] + "," + b[1]).join(" L")} L${bd.slice().reverse().map(b => b[0] + "," + b[2]).join(" L")}Z"/>`; }
  if (avg.length > 1) s += `<polyline fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round" points="${avg.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>`;
  const endL = (x, y, t, col, an) => `<text class="mo-endl" x="${Math.max(L + 2, Math.min(W - R, x)).toFixed(1)}" y="${Math.max(T + 8, Math.min(H - B - 2, y)).toFixed(1)}" text-anchor="${an}" style="fill:${col}">${t}</text>`;   // RW98 (CH2): each line says its name at its end
  let ends = "";   // drawn last, on top of the goal band and the dashed line
  if (avg.length > 1) { const e = avg[avg.length - 1], ex = X(e[0]), room = ex + 62 < W - R; ends += endL(room ? ex + 5 : ex, Y(e[1]) + (proj && proj.to[1] < proj.from[1] ? -8 : 15), "7-day avg", "var(--red)", room ? "start" : "end"); }
  if (proj) ends += endL(X(proj.to[0]) - 2, Y(proj.to[1]) + (proj.to[1] < proj.from[1] ? 15 : -9), `Trend ${proj.rate >= 0 ? "+" : "−"}${Math.abs(proj.rate).toFixed(2)} ±${proj.hw.toFixed(2)} ${bwU()} a week`, "color-mix(in srgb,var(--cyan,#19D3DA) 65%,var(--ink))", "end");   // a falling line: the label sits under its end, clear of the line and of 7-day avg
  if (proj && band && band.lo != null && band.hi != null) { const wk = (proj.to[0] - proj.from[0]) / 7, f = proj.from;   // DY1: goal range, from today at the target gain rates
    const yl = f[1] + band.lo * wk, yh = f[1] + band.hi * wk; s += `<polygon class="goalband" points="${X(f[0])},${Y(f[1])} ${X(proj.to[0])},${Y(Math.min(yh, y1))} ${X(proj.to[0])},${Y(Math.max(yl, y0))}" fill="color-mix(in srgb,var(--grn) 18%,transparent)"/>`; }
  if (proj && proj.lo != null) s += `<polygon class="projcone" points="${X(proj.from[0])},${Y(proj.from[1])} ${X(proj.to[0])},${Y(proj.hi)} ${X(proj.to[0])},${Y(proj.lo)}" fill="color-mix(in srgb,var(--cyan,#19D3DA) 16%,transparent)"/>`;   // K5: the 95% range of the 4-week trend
  if (proj) s += `<line class="proj" x1="${X(proj.from[0])}" y1="${Y(proj.from[1])}" x2="${X(proj.to[0])}" y2="${Y(proj.to[1])}" stroke="var(--cyan,#19D3DA)" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/><circle cx="${X(proj.to[0])}" cy="${Y(proj.to[1])}" r="3" fill="none" stroke="var(--cyan,#19D3DA)" stroke-width="2"/><line x1="${X(proj.from[0])}" x2="${X(proj.from[0])}" y1="${T}" y2="${H - B}" stroke="var(--line)" stroke-dasharray="2 3"/><text x="${X(proj.from[0]) + 3}" y="${T + 8}">Today</text>`;
  const lbl = d => { const dt = dateForIndex(d); return dt.getDate() + " " + fmtMon(dt); };
  s += `<text x="${L}" y="${H - 6}">${lbl(x0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${lbl(x1)}</text>${ends}</svg>`;
  return s;
}
function progBody(sub, w) {
  if (!G_.progApi) { const was = G_.progFail; progLoad().then(ok => { if (G_.route === "progress" && !["cardio", "tt"].includes(progSubs().some(x => x[0] === G_.subRoute) ? G_.subRoute : progSubs()[0][0]) && (ok || !was)) { render(); if (ok) animateIn("fade"); } }); }   // prog.js: once, the first time Progress opens; a failed load redraws once to say so
  if (sub === "cardio") { if (G_.cdApi) $("view").innerHTML = G_.cdApi.progCardioView(); else lazyPage(cdApiLoad); moProg(); return; }
  if (sub === "tt") { $("view").innerHTML = G_.ttApi ? G_.ttApi.prog() : ttWait(); if (!G_.ttApi) ttLoad(); return; }   // TT14: Skills, Hybrid or Work part (tt.js)
  if (!G_.progApi && (sub === "pl" || (!isDsk() && !G_.progFail))) { $("view").innerHTML = G_.progFail ? `<p class="hint">This part of Progress could not load. Check your connection, then open it again.</p>` : `<div class="card"><div class="sk" style="width:60%;height:18px"></div></div>`; moProg(); return; }
  if (sub === "pl") { $("view").innerHTML = G_.progApi.plView(); hideOff($("view")); G_.progApi.plPhone($("view")); gemsOn($("view")); moProg(); return; }   // powerlifting section, part 1
  // only the parts of the open sub-tab are worked out (all four were, for each draw)
  let h = "";
  const S = {}, ov = sub === "overview", bo = sub === "body", sr = sub === "strength";
  // week in a nutshell
  if (ov && w >= 1) {
    const wr = G_.rows.filter(x => x.week === w), hardW = wr.reduce((a, x) => a + (num(x.hard) || 0), 0), prW = wr.filter(isPR).length;
    const ds = ["D1","D2","D3","D4","D5","D6"].filter(d => dayRows(w, d).length && !skipped(w, d)), daysDone = ds.filter(d => dayRows(w, d).some(loggedSets)).length;
    h += `<section class="card"><div class="nutlabel">Week ${w} in a nutshell</div><div class="kpis">
      <div class="kpi"><div class="v">${daysDone}<small>/${ds.length}</small></div><div class="l">Sessions</div></div>
      <div class="kpi"><div class="v">${Math.round(hardW)}</div><div class="l">Hard sets</div></div>
      <div class="kpi"><div class="v">${prW}</div><div class="l">New bests</div></div></div></section>`;
  }
  S.nut = h; h = "";
  // Sunday review
  // #268: no suggestion, index or decision yet for this week = nothing to decide: one sentence, no buttons
  if (sub === "review") {
  const pa = (lsBlk("gl.rvauto")[w - 1] || {}).got || [], paL = w > 1 && pa.length ? `<p class="sub rvautol">The week ${w - 1} review was applied for you at 04:00, because no decision was made: ${pa.map(([g, o]) => esc(g) + " " + o).join(", ")}. <button type="button" class="linkbtn" data-riwk="${w - 1}">See or change week ${w - 1}</button></p>` : "";
  if (w >= 1 && !rvHasData(w)) h += `<section class="card sunrv"><h2>Sunday review</h2>${paL}<p class="sub">No suggestions for week ${w} yet. The review needs a full week of logged sessions before it can suggest more or fewer sets. Until then your plan keeps the same sets.</p></section>`;
  else if (w >= 1) {
    h += `<section class="card sunrv"><div class="ch"><div><h2>Sunday review</h2><div class="sub">Your decision sets the sets for week ${w + 1}. Blue outline = the plan's suggestion. A group you leave blank gets that suggestion at 04:00 on the first day of next week, or holds if it has none. Groups = your top 3 muscles from your setup ranking.</div></div></div>${paL}`;
    if (G_.rsApi) h += G_.rsApi.work(w); else rsLoad();
    const r4 = r4Week(w);
    if (r4.length) h += `<div class="grp"><div class="tr"><b>First set under par, 2 sessions in a row</b></div><div class="sub">${r4.map(y => esc(nice(y.plain))).join(" · ")}. Hold the sets for ${r4.length > 1 ? "these lifts" : "this lift"} this week and look at your sleep and food before you add more.</div></div>`;
    h += recReviewHTML(w) + rvAutoLine(w);
    for (const [k, [g, , dec]] of reviewGroups().entries()) {
      const s = sugOf(w, k), d = decOf(rv(w, dec));
      h += `<div class="grp"><div class="tr"><b>${g}</b><span class="sub">${G_.rsApi ? G_.rsApi.line(w, k) : ""}</span></div>
        <div class="sub">Suggested: <b>${esc(s || "–")}</b></div>${G_.rsApi ? G_.rsApi.why(w, k) : ""}
        <div class="dec" data-dec="${dec}">${["ADD","HOLD","CUT","DELOAD"].map(o => `<button type="button" data-v="${o}" class="${d === o ? "on" : ""} ${String(s).toUpperCase().startsWith(o) ? "sug" : ""}">${o}</button>`).join("")}</div></div>`;
    }
    h += `<button type="button" class="btn alt full" data-act="acceptall" style="margin-top:12px">Accept all suggestions</button>`;
    h += `${cardioNote() ? `<p class="sub" id="rvcardio"><b>Cardio</b> ${esc(cardioNote())}</p>` : ""}<div class="notes"><input placeholder="Review note" value="${esc(rv(w, "BP"))}" data-act="rnote" aria-label="Review note"></div></section>`;
  } else h += `<section class="card sunrv"><h2>Sunday review</h2><p class="sub">The first review is on the Sunday of week 1. Use ‹ › to pick a week.</p></section>`;
  S.review = h; h = "";
  }
  const tIdx = dailyIndexFor(today0());
  if (bo) {
  // body weight
  const pts = [], avg = [];
  // only up to today: the sheet's 7-day average formula repeats the last value on days that have not happened yet
  G_.D.daily.forEach((r, i) => { if (i > tIdx) return; const a = bwKg(r[colIdx("I")]), b = wAvg(i); if (a != null) pts.push([i, bwNum(a)]); if (b != null && pts.length) avg.push([i, bwNum(b)]); });   // SG1: in the person's unit; H5: 9999, 0, -5 or "around 80" is not a weigh-in
  /* K4 (Body Composition Measures 9.2.3): no up/down colours; "Change this week" only past 0.5% of body weight;
     "Since start" from the first 7-day average with 4+ weigh-ins; the 4-week trend from wtRate. Under 18 with calm mode
     off: the 4-week trend only (9.3). */
  const lastAvg = avg.length ? avg[avg.length - 1][1] : null, f0 = wtFirstAvg(tIdx), sw = f0 == null ? null : Math.round(bwNum(f0) * 10) / 10, wr = wtRate(tIdx);
  const chg = num(rv(w, RV.chg)), chgOk = chg != null && lastAvg != null && Math.abs(bwNum(chg)) > lastAvg * 0.005;
  const trendKpi = `<div class="kpi"><div class="v">${wr.rate == null ? "–" : (wr.rate >= 0 ? "+" : "−") + Math.abs(bwNum(wr.rate)).toFixed(2)}</div><div class="l">${wr.rate == null ? "4-week trend: not enough weigh-ins yet" : `4-week trend, ${bwU()} a week`}</div></div>`;
  if (u18()) h += `<section class="card" data-needs="body"><h2>Body weight</h2><div class="kpis">${trendKpi}</div><div class="hint">Weigh in on 4 or more mornings a week. The trend uses the last 4 weeks.</div></section>`;
  else h += `<section class="card" data-needs="body adult"><h2>Body weight</h2><div class="kpis">
    <div class="kpi"><div class="v">${lastAvg != null ? lastAvg.toFixed(1) : "–"}</div><div class="l">7-day avg ${bwU()}</div></div>
    ${trendKpi}
    <div class="kpi"><div class="v">${lastAvg != null && sw != null ? (lastAvg - sw >= 0 ? "+" : "−") + Math.abs(lastAvg - sw).toFixed(1) : "–"}</div><div class="l">Since start${sw != null ? ` (${sw} ${bwU()})` : ""}</div></div></div>
    ${(() => { const pr = bwProjection(avg, tIdx), q = noAdvice(), r2 = v => Math.round(v * 100) / 100, bd = { lo: (v => v == null || q ? null : bwNum(v))(num(tgt("Target gain, low"))), hi: (v => v == null || q ? null : bwNum(v))(num(tgt("Target gain, high"))) }; return lineChart(pts, avg, pr, bd) + `<div class="hint">Dots = morning weigh-ins.${avg.length > 1 ? " The light red band runs from your lowest to your highest weigh-in over the last 7 days." : ""}${pr ? ` The dashed line is your 4-week trend, 14 days ahead; the shaded cone is its likely range. Not a weigh-in.${bd.lo != null && bd.hi != null ? ` <span class="dyk" style="--k:color-mix(in srgb,var(--grn) 30%,var(--card))"></span> = your goal range at the target rate.` : ""}` : ""}${q ? "" : bd.lo < 0 && bd.hi > 0 ? (bd.lo === -bd.hi ? ` Target from week 3: a steady weight, within ${r2(num(tgt("Target gain, high")))} kg a week up or down.` : ` Target from week 3: between ${r2(-num(tgt("Target gain, low")))} kg down and ${r2(num(tgt("Target gain, high")))} kg up a week.`) : bd.lo < 0 ? ` Target loss from week 3: ${fmtKg(-num(tgt("Target gain, high")))}–${fmtKg(-num(tgt("Target gain, low")))} kg a week.` : ` Target gain from week 3: ${esc(tgt("Target gain, low"))}–${esc(tgt("Target gain, high"))} kg a week.`}`; })()}</div>
    ${chg == null ? "" : `<div class="hint">Change this week: ${chgOk ? esc(rv(w, RV.chg)) + " kg" : "within normal day-to-day spread"}.</div>`}
    ${calAdvice(tIdx) ? `<div class="hint">${esc(calAdvice(tIdx))}</div>` : ""}</section>`;
  S.weight = calmMode() ? "" : kgText(h); h = "";   // SG1
  // recovery
  const prev = w > 0 ? w - 1 : null;
  const WN = ' data-needs="wearable"', rec = [["Sleep h", RV.sleep],["Restorative h", RV.rest, WN],["Recovery %", RV.rec, WN],["HRV ms", RV.hrv, WN],["RHR bpm", RV.rhr, WN],["Calories", RV.kcal, ' data-needs="body"'],["Protein g", RV.prot],["Steps", RV.steps]].filter(r => (r[2] !== WN || can("wearable")) && !(calmMode() && r[0] === "Calories"));   // the phone page copies the text of these rows: a tag alone is not enough
  h += `<section class="card"><h2>Recovery and food</h2><div class="sub">Weekly averages from your daily check-ins.</div><table class="t"><tr><th></th><th style="text-align:right">Last wk</th><th style="text-align:right">This wk</th></tr>
    ${rec.map(([l, c, needs = ""]) => `<tr${needs}><td>${l}</td><td class="n" style="color:var(--mut)">${prev != null ? esc(rv(prev, c) || "–") : "–"}</td><td class="n">${esc(rv(w, c) || "–")}</td></tr>`).join("")}</table></section>`;
  S.recovery = h;
  }
  if (sr) { const ever = everDone(), exs = [...new Set(ever.map(x => x.plain))].sort();
  S.exlist = `<section class="card"><details class="more big"><summary><h2>Every exercise</h2><span class="sub">${exs.length} · ${tapWord()} one for its history</span></summary><div class="plist exgrid">${exs.map(n => `<button type="button" data-hist="${esc(n)}"><b>${esc(nice(n))}</b><span>${(k => k + (k === 1 ? " session" : " sessions"))(sessN(ever.filter(y => y.plain === n)))}</span></button>`).join("") || `<p class="sub">Nothing logged yet.</p>`}</div></details></section>`; }
  if (ov) { const st = streaks(), bd = badges(), bdNew = ls.get("gl.badgesNew", []) || [], bdWhen = ls.get("gl.badgeWhen", {}) || {};
  S.streak = `<section class="card strk"><div class="kpis"${hiddenF("I") ? ' style="grid-template-columns:repeat(2,1fr)"' : ""}>${!runOff() && st.weeks >= 2 ? `<div class="kpi kfire">${streakFire(st.weeks)}<div class="v">${st.weeks}</div><div class="l">Weeks on target</div></div>` : `<div class="kpi"><div class="v">${st.sessions}</div><div class="l">Sessions</div></div>`}${hiddenF("I") ? "" : `<div class="kpi"><div class="v">${st.checks}</div><div class="l">Check-ins</div></div>`}<div class="kpi"><div class="v">${bd.filter(b => b[2]).length}<small>/${bd.length}</small></div><div class="l">Badges</div></div></div>
    ${bdTiles(bd, bdNew)}<details class="bdall"${bd.some(x => x[2] && bdNew.includes(x[1])) ? " open" : ""}><summary>See every badge</summary>
    ${[...new Set(bd.map(b => b[0]))].map(f => { const fb = bd.filter(b => b[0] === f), lv = bdLevel(f, fb);
      return `<div class="bdfam"><b>${f}${lv.k ? ` <em class="bdlv lv${lv.k}${lv.up ? " up" : ""}">${lv.n}</em>` : ""}</b><div class="badges">${fb.map(([, n, ok, r, p, how]) => { const nw = ok && bdNew.includes(n), back = (ok ? "Earned" + (bdWhen[n] ? " " + fmtDM(new Date(bdWhen[n] + "T12:00:00")) : "") + " · " : "") + how;
        const owl = ok && n === "Night owl";
        const cnt = /(\d[\d.,]*) of (\d[\d.,]*)/.exec(how || ""), day = bdWhen[n] ? " " + fmtDM(new Date(bdWhen[n] + "T12:00:00")) : "";
        const rs = `<u class="rs" aria-hidden="true"><span>${ok ? "✓" + day : cnt ? cnt[1] + " / " + cnt[2] : Math.round((+p || 0) * 100) + "%"}</span>${ok ? "" : "<i><b></b></i>"}</u>`;   // RW89: short right side of the row
        return `<span class="badge ${ok ? "ok" : "lock"}${rarityPat(r) ? " rp" : ""}${nw ? " bnew" : ""}${owl ? " owl" : ""}" ${nw ? `data-bnew="${esc(n)}" role="button" tabindex="0" aria-label="New badge: ${esc(n)}. Tap to collect."` : how ? `data-bflip role="button" tabindex="0" aria-label="${esc(n)}. Tap to see how it is earned."` : ""} style="--rc:${rarityCol(r)};--p:${(+p || 0).toFixed(2)}" title="${RARITY_N[r]}">${owl ? `<canvas class="bdsky" data-pfx="weather/shooting-stars||.6" data-loop="1" aria-hidden="true"></canvas>` : ""}<i class="bf">${ok ? "✓ " : ""}${esc(n)}</i>${how ? `<i class="bb">${esc(back)}</i>` : ""}${rs}</span>`; }).join("")}</div></div>`; }).join("")}
    </details>
    <div class="rlegend">${RARITY.map((_, k) => `<span><i class="${rarityPat(k) ? "rp" : ""}" style="background:${rarityCol(k)}"></i>${RARITY_N[k]}</span>`).join("")}</div></section>`; }
  const pick = { overview: () => [recStrip(records(), w), statusCard(w), recEntry(0), strengthCard(), S.nut, S.streak, recEntry(1)], strength: () => { const M = strengthMore(); return [badCard(), stTag("compete", compCard()), stTag("compete", M.place), stTag("lifts", M.fore), stTag("lifts", M.plateau), stTag("lifts", M.anchors), stTag("lifts", M.vars), stTag("lifts", asymCard()), stTag("lifts", valueCard()), stTag("records", recCard()), stTag("records", M.cal), stTag("records", dexCard()), stTag("lifts", techCard()), stTag("totals", M.tot), ...(G_.progApi && sub === "strength" ? G_.progApi.stCards().map(([t, h]) => stTag(t, h)) : []), stTag("lifts", S.exlist)]; }, body: () => [S.weight, bodyCharts(tIdx), calmMode() ? "" : tapeCard(), pt("body"), calmMode() ? "" : photoCard(), healthCard(), S.recovery], review: () => [S.review, ...(G_.progApi ? G_.progApi.riCards(w) : [])] }[sub]();
  if (u18() && G_.stTab === "compete") G_.stTab = "lifts";   // U4: under 18, no comparison with other lifters, so no Compete tab
  const stTabs = sub === "strength" ? `<div class="chips eq sttabs" style="--n:${u18() ? 3 : 4}" data-sttabs>${[["lifts", "Lifts"], ["records", "Records"], ...(u18() ? [] : [["compete", "Compete"]]), ["totals", "Totals"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${G_.stTab === v ? "on" : ""}" aria-pressed="${G_.stTab === v}">${l}</button>`).join("")}</div>` : "";
  $("view").innerHTML = stTabs + pick.join(""); hideOff($("view"));
  if (G_.progApi && !isDsk()) G_.progApi.phone(sub, $("view"), G_.stTab, w);
  if (sub === "strength") $("view").dataset.stt = G_.stTab; else delete $("view").dataset.stt;
  if (sub === "strength") gemsOn($("view"));
  moProg();
  if ((sub === "body" || sub === "review") && settings.drive) drawPhotos();
}
/* D15 = DB3 (Kyle 16 Dec): badges as family tiles. One tile per family: tier word, a dot per tier (up to 12 shown), the next
   badge to earn. Every single badge stays in the "See every badge" fold below (tap to flip, tap to collect a new one). */
function bdTiles(bd, bdNew) {
  return `<div class="bdtiles">${[...new Set(bd.map(b => b[0]))].map(f => {
    const fb = bd.filter(b => b[0] === f), lv = bdLevel(f, fb), k = fb.filter(b => b[2]).length, nx = fb.find(b => !b[2]), last = [...fb].reverse().find(b => b[2]);
    const a = Math.max(0, Math.min(k - 5, fb.length - 12)), win = fb.slice(a, a + 12), nwb = fb.filter(b => b[2] && bdNew.includes(b[1])), nw = nwb.length > 0, nxt = nx ? "Next: " + esc(nx[1]) : "All earned";
    return `<button type="button" class="bdtile${nw ? " new" : ""}" data-bdfam="${esc(f)}" data-next="${nxt}" style="--rc:${last ? rarityCol(last[3]) : "var(--line)"}" ><b>${esc(f)}</b><span class="vh">: ${k} of ${fb.length} earned. Show these badges. </span><span class="bdtw">${lv.k ? esc(lv.n) : k ? k + " earned" : "Not started"}</span><span class="bddots">${win.map(x => `<i class="${x[2] ? "on" : ""}" style="--rc:${rarityCol(x[3])}"></i>`).join("")}</span><span class="bdtn">${nw ? "New: " + esc(nwb.map(x => x[1]).join(", ")) + ". " + tapWord(true) + " to collect" : nxt}</span></button>`; }).join("")}</div>`;
}
function strengthMore() {
  const out = {}, done = G_.rows.filter(y => loggedSets(y)), t0 = today0(), nowI = dailyIndexFor(t0), nowWk = wkIdx(nowI);
  const dOf = y => dateForIndex(dIndexOf(y)), dd = fmtDM;
  const e1Row = y => { try { return sessE1(y, { bw: false }, bwAt(dIndexOf(y))).e1 || 0; } catch (e) { return rowE1(y); } };
  // DS16 anchor lifts: the first lift of each plan day, best estimated max per week from the log
  { const w = Math.max(1, ...done.map(y => y.week)), codes = weekCodes(), wks = [...Array(isDsk() ? 4 : 6)].map((_, k, a) => w - a.length + 1 + k).filter(k => k >= 1);
    const lines = codes.map(c => { const x = dayRows(w, c)[0] || dayRows(1, c)[0]; if (!x) return null;
      const v = wks.map(k => { const ys = G_.rows.filter(y => y.week === k && y.plain === x.plain && loggedSets(y) && num(y.load) != null); return ys.length ? Math.max(...ys.map(e1Row)) : null; });
      const f = v.find(n => n), l = [...v].reverse().find(n => n); return { n: nice(x.plain), p: x.plain, c, v, ch: f && l && f !== l ? (l / f - 1) * 100 : null }; }).filter(Boolean);
    const nm = [...new Set(lines.map(r => r.n))];   // W1: before any log, name the person's own anchor lifts, never a fixed list
    if (lines.length && !lines.some(r => r.v.some(Boolean))) out.anchors = `<section class="card dsanch"><h2>Anchor lifts</h2><p class="sub">Anchor lifts are the first lift of each plan day: ${esc(nm.length > 1 ? nm.slice(0, -1).join(", ") + " and " + nm[nm.length - 1] : nm[0])}. Their estimated max shows here by week once you have logged them.</p></section>`;
    else if (lines.length) out.anchors = `<section class="card dsanch"><h2>Anchor lifts</h2><div class="sub">Estimated max by week, from your log. The first lift of each plan day.</div><table class="t"><tr><th>Lift</th>${wks.map(k => `<th class="n">Wk ${k}</th>`).join("")}<th class="n">Change</th></tr>
      ${lines.map(r => { const li = r.v.map(Boolean).lastIndexOf(true), B = li < 0 ? null : moBand(r.p, nowI); return `<tr data-p="${esc(r.p)}"><td>${esc(r.n)} <span class="sub">(${esc(r.c)})</span></td>${r.v.map((n, j) => `<td class="n">${n ? fmtKg(Math.round(n * 2) / 2) : "–"}${j === li && B ? `<i class="mo-band" style="--bw:${B.f.toFixed(3)}" title="Range ${fmtKg(Math.round(B.lo))} to ${fmtKg(Math.round(B.hi))} kg"></i>` : ""}</td>`).join("")}<td class="n ${r.ch > 0 ? "up" : r.ch < 0 ? "down" : ""}">${r.ch == null ? "–" : (r.ch > 0 ? "+" : "") + r.ch.toFixed(1) + "%"}</td></tr>`; }).join("")}</table><p class="hint">The bar under the newest number shows the estimate's range. It is narrower when your sets end close to failure with few reps.</p></section>`; }
  // DS4 plateau finder: no new best for 3 weeks or more, still trained in the last 14 days
  let recs = []; try { recs = records(); } catch (e) {}
  { const by = {}; for (const y of done.filter(y => num(y.load) != null)) { const k = keyOf(y) + "|" + vk(y); (by[k] = by[k] || { ys: [], best: null }).ys.push(y); }
    recs.filter(r => r.kind === "best").forEach(r => { const k = keyOf(r.y) + "|" + vk(r.y); if (by[k] && (!by[k].best || dIndexOf(r.y) > dIndexOf(by[k].best))) by[k].best = r.y; });
    const pl = Object.values(by).map(o => { const ys = o.ys.sort((a, b) => dIndexOf(a) - dIndexOf(b)), ref = o.best || ys[0], last = ys[ys.length - 1], after = ys.filter(y => dIndexOf(y) > dIndexOf(ref)).length;
      return { ref, last, after, wks: Math.floor((nowI - dIndexOf(ref)) / 7), hasBest: !!o.best }; })
      .filter(o => o.wks >= 3 && o.after >= 2 && nowI - dIndexOf(o.last) <= 14).sort((a, b) => b.wks - a.wks).slice(0, 5);
    out.plateau = `<section class="card dsplat"><h2>Plateau finder</h2><div class="sub">Lifts with no new best for 3 weeks or more that you still train.</div>${pl.length ? pl.map(o => { const top = o.ref.s.filter(z => z.reps !== "").map(z => +z.reps), r = top.length ? Math.max(...top) : 10;
      const tip = r >= 12 ? "Try 6 to 10 reps for 2 weeks." : r <= 6 ? "Try 10 to 15 reps for 2 weeks." : "Add one set for 2 weeks, or swap to a variant for one block.";
      return `<div class="dsrow"><b>${esc(nice(o.ref.plain))}</b><span class="tag">${o.wks} weeks</span><span class="sub">${o.hasBest ? "Last best" : "First session"}: ${dd(dOf(o.ref))}, ${esc(fmtKg(num(o.ref.load)))} kg. ${o.after} sessions since. ${tip}</span></div>`; }).join("") : `<p class="sub">No plateau: every lift you trained in the last 14 days has a new best in the last 3 weeks, or too few sessions to tell.</p>`}</section>`; }
  // DS9 records calendar: days with a new best, last 16 weeks
  { const days = {}; recs.forEach(r => { const i = dIndexOf(r.y); days[i] = (days[i] || 0) + 1; });
    const mon = nowI - ((t0.getDay() + 6) % 7), first = mon - 15 * 7, mx = Math.max(1, ...Object.values(days));
    const cols = [...Array(16)].map((_, c) => `<div class="dscalc">${[...Array(7)].map((_, d) => { const i = first + c * 7 + d, n = days[i] || 0; return `<i class="${i > nowI ? "fut" : ""}" style="--a:${n ? 0.25 + 0.75 * n / mx : 0}" title="${dd(dateForIndex(i))}: ${n} record${n === 1 ? "" : "s"}"></i>`; }).join("")}</div>`).join("");
    const inWin = Object.entries(days).filter(([i]) => +i >= first), tot = inWin.reduce((a, [, n]) => a + n, 0), top = inWin.sort((a, b) => b[1] - a[1])[0];
    out.cal = `<section class="card dscal"><h2>Records calendar</h2><div class="sub">Days with a new best or a best on a hard day, last 16 weeks. Darker = more records.</div><div class="dscalg"><div class="dscald">${["M", "T", "W", "T", "F", "S", "S"].map(d => `<span>${d}</span>`).join("")}</div>${cols}</div><p class="hint">${tot ? `${tot} records on ${inWin.length} days.${top ? ` Most in one day: ${top[1]}, on ${dd(dateForIndex(+top[0]))}.` : ""}` : "No records in the last 16 weeks."}</p></section>`; }
  // DS11 forecast + DS17 competition place: squat, bench, deadlift
  let P = {}; try { P = plData(); } catch (e) {}
  { const ks = PL_KEYS.filter(k => P[k] && !P[k].typed && P[k].series.length >= 3);
    if (ks.length) out.fore = `<section class="card dsfore"><h2>Forecast</h2><div class="sub">Estimated max if the trend of the last 8 weeks holds. The weekly rate is held between −1% and +0.5% of your max, because early jumps do not last.</div><table class="t"><tr><th>Lift</th><th class="n">Now</th><th class="n">In 4 weeks</th><th class="n">In 8 weeks</th></tr>
      ${ks.map(k => { const o = P[k], f = n => { const F = plForecast(o, nowWk + n, nowWk); if (!F) return "–"; const r = o.e1 * (0.01 + 0.005 * n); return `${plKg(plN25(F.at - r))}–${plKg(plN25(F.at + r))}`; }; return `<tr><td>${PL_NAME[k]}</td><td class="n">${plKg(o.e1)}</td><td class="n">${f(4)}</td><td class="n">${f(8)}</td></tr>`; }).join("")}</table><p class="hint">A forecast, not a promise. Lifts need 3 weeks with a logged set to show here.</p></section>`;
    if (PL_KEYS.every(k => P[k]) && !u18()) { const tot = PL_KEYS.reduce((a, k) => a + P[k].e1, 0), bw = bwAt(), L = compLadder("pl_total", bw);
      if (L) { const tiers = [[2, "Local"], [3, "Regional"], [4, "National"], [6, "Continental"]];
        out.place = `<section class="card dsplace" data-needs="adult"><h2>Competition place</h2><div class="sub">${stdF() ? "Women" : "Men"}, ${esc(L[0])} kg class, raw. Your estimated total: <b>${plKg(plN25(tot))} kg</b>${PL_KEYS.some(k => P[k].typed) ? " (part typed in)" : ""}.</div><table class="t"><tr><th>Meet</th><th class="n">Typical winning total</th><th class="n">You</th></tr>
          ${tiers.map(([i, n]) => { const v = L[2][i], gap = tot - v; return `<tr><td>${n}</td><td class="n">${plKg(v)}</td><td class="n ${gap >= 0 ? "up" : ""}">${gap >= 0 ? "Would win" : plKg(plN25(-gap)) + " kg short"}</td></tr>`; }).join("")}</table>
          <p class="hint">Typical winning total = the middle winner's total at meets of that level in your class, from open meet results. A full placing needs every lifter's total, which the app does not hold.</p></section>`; } } }
  // DS15 variants and gyms
  { const by = {}; for (const y of done.filter(y => num(y.load) != null)) { const v = vk(y) || "Standard", e = e1Row(y); if (!e) continue; const o = by[y.plain] = by[y.plain] || {}; o[v] = Math.max(o[v] || 0, e); }
    const ls = Object.entries(by).filter(([, o]) => Object.keys(o).length >= 2).sort((a, b) => Math.max(...Object.values(b[1])) - Math.max(...Object.values(a[1]))).slice(0, 8);
    if (ls.length) out.vars = `<section class="card dsvar"><h2>Variants and gyms</h2><div class="sub">Best estimated max of the same lift on each machine, gym or variant.</div>${ls.map(([n, o]) => { const st = o.Standard || Math.max(...Object.values(o));
      return `<div class="dsrow"><b>${esc(nice(n))}</b><span class="sub">${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([v, e]) => `${esc(v)} ${fmtKg(Math.round(e * 2) / 2)}${v !== "Standard" && o.Standard ? ` (${Math.round(e / st * 100)}%)` : ""}`).join(" · ")}</span></div>`; }).join("")}<p class="hint">Machines differ between gyms, so their numbers are not compared with each other.</p></section>`; }
  // DS13 lifetime totals
  { let kg = 0, reps = 0; const per = {}, ever = everDone();
    for (const y of ever) for (const z of y.s) { if (z.reps === "" || !(+z.reps > 0)) continue; const w = num(sLoad(y, z)) || 0; kg += w * +z.reps; reps += +z.reps; const p = per[y.plain] = per[y.plain] || { kg: 0, sets: 0 }; p.kg += w * +z.reps; p.sets++; }
    const hard = ever.reduce((a, y) => a + (num(y.hard) || 0), 0), sess = sessN(ever), best = recs.filter(r => r.kind === "best").length;
    const nf = v => Math.round(v).toLocaleString("en-GB"), top = Object.entries(per).sort((a, b) => b[1].kg - a[1].kg).slice(0, 5);
    out.tot = `<section class="card dstot"><h2>Lifetime totals</h2><div class="sub">Everything logged in this sheet.</div><div class="kpis dskp"><div class="kpi"><div class="v">${nf(kg)}</div><div class="l">kg lifted</div></div><div class="kpi"><div class="v">${nf(hard)}</div><div class="l">Hard sets</div></div><div class="kpi"><div class="v">${nf(reps)}</div><div class="l">Reps</div></div><div class="kpi"><div class="v">${sess}</div><div class="l">Sessions</div></div><div class="kpi"><div class="v">${best}</div><div class="l">New bests</div></div></div>
      ${top.length ? `<table class="t"><tr><th>Lift</th><th class="n">kg lifted</th><th class="n">Sets</th></tr>${top.map(([n, p]) => `<tr><td>${esc(nice(n))}</td><td class="n">${nf(p.kg)}</td><td class="n">${p.sets}</td></tr>`).join("")}</table>` : ""}</section>`; }
  return out;
}
const stTag = (t, h) => h ? h.replace("<section ", `<section data-stt="${t}" `) : "";
function moSeen(el, fn) { if (!el || !moGo()) return; el.classList.add("mo-wait"); el.moRun = fn; moIO.observe(el); }
// PS16: the app's own range for a lift (blendE1 over every logged set: +-1 spread; more sessions narrow it down to the spread of the
// best single set, and sets near failure with few reps are tighter). Full cell width = +-10% of the estimate.
function moBand(n, now) {
  const L = []; for (const y of G_.rows) if (y.plain === n && loggedSets(y) && num(y.load) != null) L.push(...rowSets(y, { bw: false }, bwAt(dIndexOf(y)), null));
  const b = blendE1(L, now); if (!b || !b.e1) return null;
  return { lo: b.lo, hi: b.hi, f: Math.min(1, Math.max(0.04, (b.hi - b.lo) / (b.e1 * 0.2))) };
}
let moEmbKey = "", moRecKey = ls.get("gl.moRecTop", ""), moRecSeen = ls.get("gl.moRecSeen", []) || [], moCrKey = "", moBandKey = "";
function moProg() {
  const V = $("view"); if (!V) return;
  $("top").insertAdjacentHTML("beforeend", `<i class="mo-plates" aria-hidden="true"></i>`);   // BG3
  // GL2: shield, rim, marks, star: each part of the rank emblem comes in after the one before (again only when the emblem changes)
  const emb = V.querySelector(".sscore .ssb svg"), ek = emb && emb.innerHTML;
  if (emb && ek !== moEmbKey) { moEmbKey = ek; moSeen(emb, () => [...emb.children].flatMap(c => c.tagName === "g" ? [...c.children] : [c]).forEach((p, i) =>
    p.animate(p.hasAttribute("transform") ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { opacity: 1, transform: "none" }], { duration: 320, delay: 120 + i * 90, easing: "cubic-bezier(.3,1.2,.5,1)", fill: "backwards" }))); }
  // PS2: a record newer than the last one seen on this phone slides in at the top and its date stamp thuds on
  const nb = !G_.recGym && V.querySelector("#reca [data-rk]");
  if (nb) { if (moRecKey && nb.dataset.rk !== moRecKey && !moRecSeen.includes(nb.dataset.rk)) { nb.classList.add("mo-recnew"); nb.insertAdjacentHTML("beforeend", `<i class="mo-stamp">${esc(nb.dataset.rd)}</i>`);
      moSeen(nb, () => { nb.animate([{ maxHeight: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px" }, { maxHeight: nb.offsetHeight + "px", opacity: 1, paddingTop: "12px", paddingBottom: "12px" }], { duration: 380, easing: "cubic-bezier(.2,.8,.3,1)" });
        nb.querySelector(".mo-stamp").animate([{ opacity: 0, transform: "scale(2.2) rotate(-14deg)" }, { opacity: 1, transform: "rotate(-6deg)" }], { duration: 240, delay: 420, easing: "cubic-bezier(.5,0,.9,.4)", fill: "backwards" }); }); }
    if (nb.dataset.rk !== moRecKey) { moRecKey = nb.dataset.rk; ls.set("gl.moRecTop", moRecKey); if (!moRecSeen.includes(moRecKey)) { moRecSeen = moRecSeen.concat(moRecKey).slice(-40); ls.set("gl.moRecSeen", moRecSeen); } } }
  // PS9: the crown rises and settles
  const cr = V.querySelector(".riblock .mo-crown"), crK = cr ? cr.parentElement.textContent : "";
  if (crK !== moCrKey && cr) moSeen(cr, () => { moCrKey = crK; cr.animate([{ opacity: 0, transform: "translate(-50%,14px)" }, { opacity: 1, transform: "translate(-50%,-4px)", offset: 0.7 }, { opacity: 1, transform: "translate(-50%,0)" }], { duration: 650, easing: "cubic-bezier(.3,1.3,.5,1)" }); });
  // PS16: each band starts wide and narrows to the lift's real range
  const bands = [...V.querySelectorAll(".dsanch .mo-band")], bK = bands.map(b => b.style.getPropertyValue("--bw")).join();
  if (bK !== moBandKey) bands.forEach(b => moSeen(b, () => { moBandKey = bK; b.animate([{ width: "100%", opacity: 0.35 }, { width: "calc(var(--bw) * 100%)", opacity: 1 }], { duration: 1200, easing: "cubic-bezier(.2,.7,.2,1)" }); }));
}
/* D18 = DY1-DY6 (Kyle 16 Dec, phone and PC): more Body charts, own SVG (no chart library). Each card shows only when it has data. */
function bodyCharts(tIdx) {
  const W = 340, H = 150, L = 34, R = 34, T = 12, B = 24, n = v => num(v);
  const ax = (x0, x1, y0, y1) => ({ X: x => L + (x - x0) / ((x1 - x0) || 1) * (W - L - R), Y: y => T + (y1 - y) / ((y1 - y0) || 1) * (H - T - B) });
  const lb = i => { const d = dateForIndex(i); return d.getDate() + " " + fmtMon(d); };
  const card = (needs, t, sub, svg, hint) => `<section class="card dych" ${needs}><h2>${t}</h2><div class="sub">${sub}</div>${svg}${hint ? `<div class="hint">${hint}</div>` : ""}</section>`;
  let out = "";
  // DY2 weigh-in calendar: last 5 weeks, filled = weighed in (K2)
  if (!calmMode() && !u18()) { const end = tIdx, start = Math.max(0, end - 34), cells = []; let any = 0;
    for (let i = start; i <= end; i++) { const v = bwKg(dval(i, "I")); cells.push([i, v]); if (v != null) any++; }
    if (any >= 3) { const off = (dateForIndex(start).getDay() + 6) % 7, cw = 40, ch = 22;
      const col = v => v == null ? "none" : "color-mix(in srgb,var(--cyan,#19D3DA) 75%,var(--card))";   // K2 (9.2.4): filled = weighed in, empty = no weigh-in; day-to-day change is noise, so one colour for every weigh-in, none for lighter or heavier
      const rowsN = Math.ceil((cells.length + off) / 7), svgH = rowsN * (ch + 4) + 18;
      let g = `<svg class="chart dycal" viewBox="0 0 ${7 * (cw + 4)} ${svgH}" role="img" aria-label="Weigh-in calendar">` + "MTWTFSS".split("").map((d, k) => `<text x="${k * (cw + 4) + cw / 2}" y="11" text-anchor="middle">${d}</text>`).join("");
      cells.forEach(([i, v], k) => { const q = k + off, x = (q % 7) * (cw + 4), y = 16 + Math.floor(q / 7) * (ch + 4); g += `<rect x="${x + .5}" y="${y + .5}" width="${cw - 1}" height="${ch - 1}" rx="4" fill="${col(v)}" stroke="var(--line)"><title>${lb(i)}${v != null ? " · " + v.toFixed(1) + " kg" : " · no weigh-in"}</title></rect>${i === end ? `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="4" fill="none" stroke="var(--ink)" stroke-width="2"/>` : ""}`; });
      out += card('data-needs="body adult"', "Weigh-in calendar", "Last 5 weeks. Each square is one day.", g + "</svg>", `<span class="dyk" style="--k:color-mix(in srgb,var(--cyan,#19D3DA) 75%,var(--card))"></span> weighed in. An empty square = no weigh-in. The square with the thick outline is today. 4 or more a week is enough for your trend.`); } }
  // DY3 hard sets per week against weekly HRV
  { const wk = []; for (let w = 1; w < (G_.D.review || []).length; w++) { const sets = Array.from({ length: 19 }, (_, k) => n(rv(w, 24 + k)) || 0).reduce((a, b) => a + b, 0), hrv = n(rv(w, RV.hrv)); if (sets || hrv != null) wk.push([w, sets, hrv]); }
    const last = wk.slice(-8); if (last.filter(x => x[1]).length >= 2) { const sm = Math.max(...last.map(x => x[1]), 10), hv = last.map(x => x[2]).filter(v => v != null), h0 = hv.length ? Math.min(...hv) - 3 : 0, h1 = hv.length ? Math.max(...hv) + 3 : 1;
      const bw = (W - L - R) / last.length, Yb = v => H - B - v / sm * (H - T - B), Yh = v => T + (h1 - v) / ((h1 - h0) || 1) * (H - T - B);
      let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Hard sets and HRV by week">`;
      last.forEach(([w, st], k) => { g += `<rect x="${L + k * bw + bw * .18}" y="${Yb(st)}" width="${bw * .64}" height="${H - B - Yb(st)}" fill="color-mix(in srgb,var(--mut) 45%,var(--card))"/><text x="${L + k * bw + bw / 2}" y="${H - 8}" text-anchor="middle">W${w}</text>`; });
      const hp = last.map(([, , v], k) => v != null ? [L + k * bw + bw / 2, Yh(v)] : null).filter(Boolean);
      if (hp.length > 1) g += `<polyline fill="none" stroke="var(--red)" stroke-width="2.5" points="${hp.map(p => p.join(",")).join(" ")}"/>` + hp.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--red)"/>`).join("");
      g += `<text x="${L - 4}" y="${T + 8}" text-anchor="end">${Math.round(sm)}</text>${hv.length ? `<text x="${W - R + 4}" y="${T + 8}">${Math.round(h1)}</text><text x="${W - R + 4}" y="${H - B}">${Math.round(h0)}</text>` : ""}</svg>`;
      out += card('data-needs="wearable"', "Training load and recovery", "Hard sets each week against your average HRV that week.", g, "Grey bars = hard sets (left axis). Red line = average HRV in ms (right axis). A drop in HRV after a heavy week is the signal to watch."); } }
  // DY4 sleep against next-day HRV
  { const pts = []; for (let i = Math.max(0, tIdx - 90); i < tIdx; i++) { const sl = n(hoursIn(dval(i + 1, "AC"))), hv = n(dval(i + 1, "U")); if (sl != null && sl > 0 && hv != null) pts.push([sl, hv]); }
    if (pts.length >= 5) { const x0 = Math.floor(Math.min(...pts.map(p => p[0]))), x1 = Math.ceil(Math.max(...pts.map(p => p[0]))), y0 = Math.min(...pts.map(p => p[1])) - 3, y1 = Math.max(...pts.map(p => p[1])) + 3, A = ax(x0, x1, y0, y1);
      const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length, sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0), b = sxx ? pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx : 0;
      let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sleep against HRV">` + pts.map(p => `<circle cx="${A.X(p[0])}" cy="${A.Y(p[1])}" r="3.5" fill="var(--mut)" opacity=".6"/>`).join("");
      g += `<line x1="${A.X(x0)}" y1="${A.Y(my + b * (x0 - mx))}" x2="${A.X(x1)}" y2="${A.Y(my + b * (x1 - mx))}" stroke="var(--red)" stroke-width="2.5"/>${(y => `<text class="mo-endl" x="${A.X(x1)}" y="${y < T + 10 ? y + 16 : y - 8}" text-anchor="end" style="fill:var(--red)">Trend</text>`)(A.Y(my + b * (x1 - mx)))}<text x="${L}" y="${H - 6}">${x0} h</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${x1} h</text><text x="${L - 4}" y="${T + 8}" text-anchor="end">${Math.round(y1)}</text><text x="${L - 4}" y="${H - B}" text-anchor="end">${Math.round(y0)}</text></svg>`;
      out += card('data-needs="wearable"', "Sleep and HRV", `${pts.length} nights. Hours of sleep against HRV the next morning.`, g, `${b > 0.3 ? `About ${b.toFixed(1)} ms more HRV for each extra hour of sleep.` : b < -0.3 ? "Your HRV did not rise with longer sleep in these nights." : "No clear link between sleep length and HRV in these nights."}`); } }
  // DY5 calories against target, protein as dots
  if (!calmMode()) { const days = []; for (let i = Math.max(0, tIdx - 13); i <= tIdx; i++) days.push([i, n(dval(i, "K")), n(dval(i, "L"))]);
    const kt = n(tgt("Calorie target, now")), pt = n(tgt("Protein target")); if (days.filter(d => d[1] != null).length >= 3) {
      const km = Math.max(...days.map(d => d[1] || 0), kt || 0) * 1.1, pm = Math.max(...days.map(d => d[2] || 0), pt || 0) * 1.15 || 1, bw = (W - L - R) / days.length, Yk = v => H - B - v / km * (H - T - B), Yp = v => H - B - v / pm * (H - T - B);
      let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Calories and protein, last 14 days">`;
      days.forEach(([i, k, pr], j) => { if (k != null) g += `<rect x="${L + j * bw + bw * .15}" y="${Yk(k)}" width="${bw * .7}" height="${H - B - Yk(k)}" fill="${kt && Math.abs(k - kt) <= kt * .1 ? "color-mix(in srgb,var(--grn) 60%,var(--card))" : "color-mix(in srgb,var(--mut) 45%,var(--card))"}"/>`; if (pr != null) g += `<circle cx="${L + j * bw + bw / 2}" cy="${Yp(pr)}" r="3.5" fill="var(--red)"/>`; });
      if (kt) g += `<line x1="${L}" x2="${W - R}" y1="${Yk(kt)}" y2="${Yk(kt)}" stroke="var(--ink)" stroke-dasharray="4 3"/><text x="${L - 4}" y="${Yk(kt) + 4}" text-anchor="end">${Math.round(kt)}</text>`;
      g += `<text x="${L}" y="${H - 6}">${lb(days[0][0])}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${lb(days[days.length - 1][0])}</text><text x="${W - R + 4}" y="${T + 8}">${Math.round(pm)} g</text></svg>`;
      const on = days.filter(d => d[1] != null && kt && Math.abs(d[1] - kt) <= kt * .1).length, logged = days.filter(d => d[1] != null).length;
      out += card('data-needs="body"', "Food against target", `Last 14 days. ${kt ? `${on} of ${logged} logged days within 10% of ${Math.round(kt)} kcal.` : ""}`, g, `Bars = calories (<span class="dyk" style="--k:var(--grn)"></span> within 10% of the target, dashed line). Red dots = protein in grams (right axis)${pt ? `, target ${Math.round(pt)} g` : ""}.`); } }
  // DY6 tape change per site (K6): site order, one colour (teal) for up and down, each bar says if the change is real
  if (!calmMode() && !u18()) { const Tp = typeof tapeRows === "function" ? tapeRows().filter(tapeOk) : [];
    const ch = TAPE_SITES.map(st => { const c = tapeChange(st, Tp); return c ? [st, c] : null; }).filter(Boolean);
    if (ch.length) { const m = Math.max(...ch.map(c => Math.abs(c[1].d)), 0.5), rh = 22, Hh = ch.length * rh + 8, mid = 126, sc = 42 / m;
      let g = `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Tape change per site"><line x1="${mid}" x2="${mid}" y1="0" y2="${Hh}" stroke="var(--line)"/>`;
      ch.forEach(([st, c], k) => { const d = c.d, y = 4 + k * rh, w = Math.abs(d) * sc; g += `<text x="${mid - 6 - (d < 0 ? w : 0)}" y="${y + 14}" text-anchor="end">${esc(st)}</text><rect x="${d < 0 ? mid - w : mid}" y="${y + 3}" width="${Math.max(1, w)}" height="${rh - 8}" rx="3" fill="color-mix(in srgb,var(--cyan,#19D3DA) ${c.real ? 90 : 25}%,var(--card))" stroke="color-mix(in srgb,var(--cyan,#19D3DA) 75%,var(--ink))"/><text x="${(d < 0 ? mid : mid + w) + 4}" y="${y + 14}">${esc(tapeLbl(c))}</text>`; });
      const lim = ch.filter(([st, c]) => tapeLimb(st) && c.real), bwA = wAvg, t0 = lim.length ? lim[0][1].a : null, bw0 = t0 ? bwA(Math.max(0, Math.min(tIdx, /^\d{4}-\d\d-\d\d$/.test(t0.date) ? dailyIndexFor(new Date(t0.date + "T00:00:00")) : 4 + (t0.week - 1) * 7))) : null, bw1 = bwA(tIdx);
      const fat = lim.length && bw0 && bw1 && Math.abs(bw1 - bw0) / bw0 >= 0.01;   // App Feature Evidence 7.2: limb change while body weight moved 1%+
      out += card('data-needs="body adult"', "Tape: change per site", "Change since your first measurement, in cm. Arms, thighs and calves: the last entry in each 4 weeks counts.", g + "</svg>", `Solid bar = a real change (bigger than your measuring spread). Pale bar = within measuring spread.${fat ? " Body weight also changed, so part of the arm, thigh or calf change may be fat or water." : ""}`); } }
  return out;
}
/* One side behind (1.46.0, roadmap item 7): Progress > Strength lists each one-side lift where the same side was over 10%
   behind in the last 3 logged weeks in a row (the Train card's +1 set rule uses the same test, sideInfo). Reads the
   left/right reps already logged; no new field. No such lift = no card. */
function asymList() {
  const out = [];
  for (const n of [...new Set(G_.rows.filter(y => y.s.some(z => String(z.side || "").includes("/"))).map(y => y.plain))]) {
    const hist = G_.rows.filter(y => y.plain === n && loggedSets(y)).sort((a, b) => tkey(b) - tkey(a)).map(y => ({ week: y.week, g: sideGap(y) })).filter(h => h.g);
    const byWeek = []; hist.forEach(h => { if (!byWeek.some(b => b.week === h.week)) byWeek.push(h); });
    const l3 = byWeek.slice(0, 3), weak = l3[0] && l3[0].g.weak;
    if (l3.length === 3 && weak && l3.every(h => h.g.weak === weak && h.g.gap > 0.10) && l3[0].week - l3[2].week === 2) out.push({ name: n, weak, gap: l3.reduce((a, h) => a + h.g.gap, 0) / 3, week: l3[0].week });
  }
  return out.sort((a, b) => b.gap - a.gap);
}
/* GC14 best value lifts (Kyle 17 Dec 22:11 ✅): for each muscle group, lifts ranked by estimated 1RM gain per 10 hard
   sets over this block. A lift shows after 6 logged sessions. The estimate uses the best set of each session
   (load × (1 + reps / 30), sets of 1-12 reps, strength sets included). Gains can come from technique as well as muscle. */
const VAL_MIN = 6;
function valueList() {
  const by = new Map();
  for (const y of G_.rows) { if (!loggedSets(y) || isDlRow(y)) continue; const k = y.plain + "|" + vk(y); (by.get(k) || by.set(k, []).get(k)).push(y); }
  const out = [];
  for (const [, ys] of by) {
    const ss = ys.filter(y => rowE1(y) > 0).sort((a, b) => tkey(a) - tkey(b)); if (ss.length < VAL_MIN) continue;
    const hard = ss.reduce((a, y) => a + (num(y.hard) || 0), 0), e0 = rowE1(ss[0]), e1 = rowE1(ss[ss.length - 1]); if (!(hard > 0) || !(e0 > 0)) continue;
    out.push({ x: ss[ss.length - 1], g: exInfo(ss[0]).group || "Other", n: ss.length, hard, gain: (e1 - e0) / e0, per10: (e1 - e0) / e0 / hard * 10 });
  }
  return out;
}
function valueCard() {
  const L = valueList(); if (!L.length) return "";
  const gs = [...new Set(L.map(o => o.g))].sort();
  const pct = v => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + "%";
  return `<section class="card valcard"><details class="more"><summary><h2>Best value lifts</h2><span class="sub">Strength gained for each 10 hard sets this block. A lift shows after ${VAL_MIN} sessions.</span></summary>
    ${gs.map(g => `<div class="valg"><h3>${esc(g)}</h3>${L.filter(o => o.g === g).sort((a, b) => b.per10 - a.per10).map((o, k) => `<div class="valrow"><span>${k + 1}. ${esc(shortName(o.x))}</span><b>${pct(o.per10)}</b><small>${o.n} sessions, ${Math.round(o.hard)} hard sets, ${pct(o.gain)} in all</small></div>`).join("")}</div>`).join("")}
    <p class="sub">Short blocks are noisy, and early gains are partly technique. Use this to compare lifts for the same muscle, not as a verdict.</p></details></section>`;
}
/* BS27 exercise dex with BS71 mastery (Kyle 17 Dec 22:11 ✅): every catalogue exercise is an entry that fills in as you
   use it. 1 session = Found (muscles show), 5 = Practised (your best set shows), 20 = Mastered (your latest note shows).
   Unfound entries show as a count per muscle group, not by name. Lifts not in the catalogue are listed as your own. */
const DEX_LV = [[1, "Found"], [5, "Practised"], [20, "Mastered"]];
function dexData() {
  const by = new Map();
  for (const y of everDone()) { const c = catMatch(y.plain), k = c ? c.name : y.plain; const e = by.get(k) || by.set(k, { name: k, cat: c, ys: [] }).get(k); e.ys.push(y); }
  return [...by.values()].map(e => { const n = sessN(e.ys), lv = DEX_LV.filter(([m]) => n >= m).length; return Object.assign(e, { n, lv }); });
}
function dexCard() {
  const F = dexData(); if (!F.length) return "";
  const found = F.filter(e => e.cat), own = F.filter(e => !e.cat), tot = CAT.length;
  const mainOf = c => { let k = c.cred.indexOf(1); if (k < 0) k = c.cred.findIndex(v => v > 0); return k < 0 ? "Other" : String(MUSC[k]).split(" - ")[0]; };   // group = first fully credited muscle
  const grpOf = e => e.cat ? mainOf(e.cat) : "Other";
  const left = {}; const have = new Set(found.map(e => e.name)); CAT.forEach(c => { if (!have.has(c.name)) { const g = mainOf(c); left[g] = (left[g] || 0) + 1; } });
  const ent = e => { const y = e.ys.slice().sort((a, b) => (b.arch || 1e9) - (a.arch || 1e9) || tkey(b) - tkey(a)), lvN = (DEX_LV[e.lv - 1] || [, ""])[1];
    const best = e.lv >= 2 ? y.flatMap(r => r.s.filter(z => +z.reps > 0).map(z => ({ L: sLoad(r, z) || 0, r: +z.reps, x: r }))).sort((a, b) => b.L * (1 + b.r / 30) - a.L * (1 + a.r / 30))[0] : null;
    const note = e.lv >= 3 ? (y.find(r => r.notes) || {}).notes : "";
    const next = DEX_LV[e.lv] ? `${DEX_LV[e.lv][0] - e.n} more session${DEX_LV[e.lv][0] - e.n === 1 ? "" : "s"} to ${DEX_LV[e.lv][1]}.` : "";
    return `<div class="dexe lv${e.lv}" data-q="${esc((e.name + " " + (e.cat?.al || "")).toLowerCase())}"><b>${esc(nice(e.name))}</b><span class="dexlv">${lvN} · ${e.n} session${e.n === 1 ? "" : "s"}</span>
      ${e.cat ? `<small>${esc(credText(e.cat.cred))}</small>` : ""}${best && best.L ? `<small>Best set: ${esc(fmtL(mk(best.x), best.L))} × ${best.r}</small>` : ""}${note ? `<small>Your note: ${esc(note)}</small>` : ""}${next ? `<small class="dexnext">${next}</small>` : ""}</div>`; };
  const groups = [...new Set([...found.map(grpOf), ...Object.keys(left)])].sort();
  return `<section class="card dexcard" id="dexc"><details class="more"><summary><h2>Exercise dex</h2><span class="sub">${found.length} of ${tot.toLocaleString("en-GB")} found. ${found.filter(e => e.lv >= 3).length} mastered.</span></summary>
    <p class="sub">An entry fills in as you use the lift: 1 session shows the muscles, 5 show your best set, 20 show your latest note.</p>
    <input type="search" maxlength="100" class="txt" data-dexq placeholder="Search your dex" aria-label="Search your dex" value="${esc(G_.dexQ)}">
    ${groups.map(g => { const fs = found.filter(e => grpOf(e) === g).sort((a, b) => b.lv - a.lv || b.n - a.n); return `<div class="dexg"><h3>${esc(g)} <span>${fs.length} found${left[g] ? `, ${left[g]} still to find` : ""}</span></h3>${fs.map(ent).join("")}</div>`; }).join("")}
    ${own.length ? `<div class="dexg"><h3>Your own <span>${own.length}</span></h3>${own.map(ent).join("")}</div>` : ""}</details></section>`;
}
/* BS26 technique tree (Kyle 17 Dec: suggest only, nothing locked). Order and grades from the Hypertrophy book 2026.1:
   Part 9 training age (NOV: low volume, RIR is inaccurate; INT: volume and long-length selection; ADV: specialization),
   table row "Hard/effective sets" A, "ROM / long length" A-B, 8.2 antagonist supersets B, 3.3 drop sets B (22 Dec audit: 12 small trials) / rest-pause B
   (similar growth to straight sets, mainly less time), 3.4 lengthened partials B-C, stretch holds C.
   The month marks (0, 3, 6, 12, 36) are OUR spacing of the book's novice / intermediate / advanced stages, not study numbers. */
const TECHTREE = [
  { k: "hard", m: 0, g: "A", name: "Hard straight sets", how: "Take each set to 0 to 3 reps short of failure with full range. Most of your growth comes from these." },
  { k: "long", m: 0, g: "A-B", name: "Lifts that load the stretch", how: "Pick lifts that are hardest where the muscle is longest, such as incline curls and Romanian deadlifts." },
  { k: "SS", m: 3, g: "B", name: "Antagonist supersets", how: "Pair two lifts for opposite muscles and rest after both. Use it when time is short." },
  { k: "DS", m: 6, g: "B", name: "Drop sets", how: "On the last set of an isolation lift, take about 25% off and go again. In small studies, growth was about the same as straight sets in less time, but the sets felt harder." },
  { k: "RP", m: 6, g: "B", name: "Rest-pause", how: "On the last isolation set, rest 20 seconds and go again with the same load. In small studies, growth was about the same as straight sets in less time." },
  { k: "LP", m: 12, g: "B-C", name: "Lengthened partials", how: "After the last full rep, do 3 to 6 half reps in the stretched part of the range." },
  { k: "SH", m: 12, g: "C", name: "Stretch holds", how: "After the last rep, hold the stretched position for 5 to 30 seconds." },
  { k: "spec", m: 36, g: "B", name: "Specialization blocks", how: "For one block, give one or two lagging muscles more sets and hold the rest at maintenance." }
];
const EXP_MO = { start: 0, lt1: 6, "1to3": 24, "3plus": 48 };
function techMonths() {   // months of training: the setup answer plus the weeks logged in this app since
  const wk = new Set(everDone().map(y => [y.arch, y.week] + "")).size;
  return (EXP_MO[settings.exp] ?? 0) + Math.floor(wk / 4.33);
}
function techUsed() {
  const u = new Set(); let near = 0, all = 0;
  for (const y of everDone()) { all++;
    modsOf(y.name).forEach(k => u.add(k)); if (y.name && ssOf(y)) u.add("SS");
    for (const t of String(y.flag || "").split(/[\s,]+/)) { const m = t.match(/^(RP|LP|SH)\d*$/); if (m) u.add(m[1]); }
    if (y.s.some(z => z.reps !== "" && z.rir !== "" && z.rir != null && +z.rir <= 3)) near++; }
  if (all && near / all >= 0.5) u.add("hard");
  return u;
}
function techCard() {
  if (!featOn("techTree")) return "";
  if (!G_.rows.some(loggedSets)) return "";
  const mo = techMonths(), u = techUsed(), tree = TECHTREE.filter(t => modOk(t.k) && !(noFail() && PAST_FAILURE.includes(t.k) && !u.has(t.k) && (ageNow() >= 60 || t.m <= mo)) && !(t.k === "spec" && u18())), next = tree.find(t => t.m <= mo && t.k !== "long" && !u.has(t.k));   // "long" cannot be seen in the log, so it is never the "Next" line
  const row = t => { const st = u.has(t.k) ? "Used" : t.m <= mo ? "Suggested now" : `Suggested from month ${t.m}`;
    return `<div class="tech ${u.has(t.k) ? "used" : t.m <= mo ? "now" : "later"}"><b>${esc(t.name)}</b><span class="techst">${st} · evidence ${t.g}</span><small>${esc(softTxt(t.how))}</small></div>`; };
  return `<section class="card techcard" id="techc"><details class="more"><summary><h2>Techniques to try</h2><span class="sub">${next ? `Next: ${esc(next.name)}.` : "You have used every technique suggested for your training age."}</span></summary>
    <p class="sub">You have trained for about ${mo} month${mo === 1 ? "" : "s"}. The list is in the order the research suggests. Nothing is locked: you can use any of them now.</p>
    ${tree.map(row).join("")}</details></section>`;
}
function asymCard() {
  const a = asymList(); if (!a.length) return "";
  return `<section class="card" id="asymcard"><h2>One side behind</h2><p class="sub">Same side over 10% behind for 3 weeks in a row. Start each set with that side and let it set the reps for both. Check that the seat, the handle and the range are the same on both sides.</p><div class="plist">${a.map(x => `<button type="button" data-hist="${esc(x.name)}"><b>${esc(nice(x.name))}</b><span>${x.weak} side · ${Math.round(x.gap * 100)}% fewer reps · weeks ${x.week - 2}–${x.week}</span></button>`).join("")}</div></section>`;
}
return { progBody };
};
