/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (plApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_PLAN_V = "1.394.22";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_PLAN = G_ => {
"use strict";
const { bwNow, tgt, pbLen, planDl, minReps, draftMove, $, ADD0, ADDN, CAT, COMP_LIFTS, D0, DLAST, EQTAGS, HEAD_ROWS, IMP_FAIL, INTRO, KITS, LIB0, LIBN, LOADH, LOG_ROWS, MUSC, NOT_EX, OB_MUSCLES, PB_GROUPS, PB_INJ, PB_LOW, PE_REPS, PE_REST, PE_RIR, planNew, PLAN_MAXROWS, REPS, ROWKEY, SPLITS, SPREAD, SS, STAGE_G, UNITS, VSEP, WDAYS, WDN3, WEEKH, addD, api, backupSheet, baseOf, catList, catMatch, catOf, codeDays, colName, credText, dailyIndexFor, dateForIndex, dayMs, dayOff, dayRows, digest, enqueue, ensureLibrary, eqOf, errSay, esc, exName, flush, fmtDate, fmtKg, getRanges, goalMode, guessGroup, haptic, importOwnTabs, isAdmin, isOwnSheet, isoDay, isoOf, issuesHTML, keyJoin, kgOf, kitHas, libCredRanges, libCredSet, libList, libMatch, libRowOf, loadAll, loggedSets, lowerLead, ls, machFull, machOf, machRow, mk, nb, nbFinish, nbSettle, newDayName, nice, normQ, num, offTxt, painIssues, blkRuns, blkDone, lastBn, parseDay, pbDefaults, pbGcred, pbPri, pickSheet, planFor, planOf, planStr, pt, qHit, quickMsg, refresh, render, restSec, retryable, saveSettings, rvMark, setsText, settings, shareName, sheetIdOf, sheetsCall, sidesPick, simil, skipped, sqName, stripTags, swBtn, swHas, tagsOf, tapWord, teenRir, textSafe, tgtRow, tkey, today0, topField, trainOrder, u18, wdName, weekCodes, wkDays, wkKey, wkReset, words, fmtL, variantsOf, ISSUES, freshRows, gymBy, libCredOf, migCred, noFail, planIsTemplate, vrows, saveMach, sessionsOf, saving, setOnly } = G_;
const libEdBtn = n => libRowOf(n) >= 0 ? `<button type="button" class="linkbtn libedbtn" data-libedit="${esc(n)}">Edit name and muscles</button>` : "";
function machRowHTML(n) {
  const p = G_.prog[n] || {}, base = baseOf(n), isV = base !== n;
  const li = libRowOf(base), ta = li >= 0 && String(G_.D.lib[li][20] || "") === "TA";
  const mp = machOf(n), mi = machRow(n), raw = (G_.D.mach || [])[mi] || [], T = tagsOf(n), has = (...z) => z.some(t => T.includes(t));
  const stack = has("pin", "cable"), plates = has("plate", "smith", "bar");
  // only the fields that can apply to how this lift is done (a barbell bench has no pulley or torque arm). No sled / start kg field:
  // the sled is not counted in the load (1.36.0); a scale reading (Measure) is the only thing that adds a start weight
  const f = [
    stack && `<label>Pulley<select data-pf="1">${[["1", "1:1"], ["0.5", "2:1"], ["0.333", "3:1"], ["0.25", "4:1"]].map(([v, l]) => `<option value="${v}" ${String(mp.ratio) === v ? "selected" : ""}>${l}</option>`).join("")}${[1, 0.5, 0.333, 0.25].includes(mp.ratio) ? "" : `<option value="${mp.ratio}" selected>× ${mp.ratio} measured</option>`}</select></label>`,
    stack && `<label>Unit<select data-pf="9">${UNITS.map(([v, l]) => `<option value="${v}" ${(mp.unit || "kg") === v ? "selected" : ""}>${v === "num" ? "Number" : v === "pin" ? "Pin" : l}</option>`).join("")}</select></label>`,
    !has("bw", "band") || stack || plates || has("free") ? `<label>Step<input inputmode="decimal" data-pf="3" value="${esc(raw[3] ?? "")}" placeholder="${has("free") ? "2" : "2.5"}"></label>` : "",
    plates && `<label>${has("bar") ? "Bar kg" : "Empty kg"}<input inputmode="decimal" data-pf="4" value="${esc(raw[4] ?? "")}" placeholder="${has("bar") ? "20" : "0"}"></label>`,
    (stack || plates) && topField(n),
    isV && `<label>Gym<input type="text" data-pf="11" value="${esc(raw[11] ?? "")}" placeholder="optional"></label>`].filter(Boolean).join("");
  return `<div class="mrow" data-mname="${esc(normQ(n))}"><b>${esc(isV ? nice(base) + " · " + n.slice(base.length + VSEP.length) : nice(n))}</b>${isV ? `<p class="sub">Saved machine. Its own settings and coach history.</p>` : G_.prog[n] ? `<input type="text" class="txt" data-mach="${esc(n)}" value="${esc(p.machine || "")}" placeholder="Machine, seat, settings">` : `<p class="sub">Swapped in. Seat and pin notes go in the card's Notes.</p>`}
    <div class="chips sm eqtags" data-eqkey="${esc(n)}">${EQTAGS.map(([t, l]) => `<button type="button" data-mtag="${t}" class="${T.includes(t) ? "on" : ""}" aria-pressed="${T.includes(t)}">${l}</button>`).join("")}</div>
    <div class="mprof" data-prof="${esc(n)}">${f}</div>
    ${has("plate") && !has("uni") ? sidesPick(n, "data-meach") : ""}
    ${!isV && isAdmin() ? `<input type="url" class="txt" data-pf="5" data-profurl="${esc(n)}" value="${esc(mp.demo)}" placeholder="Demo video link (YouTube)">` : ""}${!isV && has("plate") ? `<button type="button" class="tatog ${ta ? "on" : ""}" data-taplain="${esc(n)}" role="switch" aria-checked="${ta}"><span class="trk"><i></i></span>Torque arm</button>` : ""}
    ${stack ? `<div class="calrow"><span>${mp.cal === "scale" ? `Measured: stack × ${mp.ratio}${mp.start ? (mp.start > 0 ? " + " : " − ") + fmtKg(Math.abs(mp.start)) + " kg" : ""} at the handles` : "Not measured. The strength score uses the number on the stack."}</span><button type="button" class="btn alt" data-cal="${esc(n)}">${mp.cal === "scale" ? "Measure again" : "Measure"}</button></div>` : ""}</div>`;
}
const exForm = n => machRowHTML(n) + libEdBtn(n) + variantsOf(n).map(v => machRowHTML(n + VSEP + v.name)).join("");
/* US34 (Kyle 24 Dec): Plan > Exercises on the phone: the groups in a column at the left, one group's lifts at the right. "Mine" = the lifts
   in the plan or the log. A search looks through every group. The PC keeps its card. */
let exGrp = "", exL = null;
const exLine = n => { const inPlan = !!G_.prog[n], load = exL.last.get(n), mine = exL.used.has(n);
  return `<details class="mrow mlite${mine ? " mine" : ""}" data-mname="${esc(normQ(n))}" data-lite="${esc(n)}"><summary><b>${esc(nice(n))}</b><span class="sub">${esc(mine ? [load != null ? fmtL(n, load) : "", inPlan ? "in your plan" : "in your log"].filter(Boolean).join(" · ") : exL.cred(n))}</span></summary></details>`; };
function exListHTML(q) {
  const { groups } = exL;
  if (!q) return groups.get(exGrp).map(exLine).join("");
  return [...groups].filter(([g]) => g !== "Mine").map(([g, ns]) => { const hit = ns.filter(n => qHit(n, q)); return hit.length ? `<h3 class="exh">${esc(g)} <span>${hit.length}</span></h3>${hit.map(exLine).join("")}` : ""; }).join("") || `<div class="empty">No match.</div>`;
}
function exPhone(names, used, cred, grpOf, q) {
  const groups = new Map(), last = new Map(), mine = names.filter(n => used.has(n));
  for (const y of G_.rows) if (loggedSets(y) && num(y.load) != null) last.set(y.plain, num(y.load));
  if (mine.length) groups.set("Mine", mine);
  for (const n of names) { const g = grpOf(n); groups.has(g) || groups.set(g, []); groups.get(g).push(n); }
  const keys = [...groups.keys()].sort((a, b) => (b === "Mine") - (a === "Mine") || (a === "Other") - (b === "Other") || a.localeCompare(b));
  exL = { groups: new Map(keys.map(k => [k, groups.get(k)])), last, used, cred }; if (!groups.has(exGrp)) exGrp = keys[0];
  document.documentElement.style.setProperty("--extop", $("top").offsetHeight + "px");
  return `<div class="exs"><input id="machSearch" type="search" maxlength="100" class="search" placeholder="Search ${names.length.toLocaleString("en-GB")} exercises" aria-label="Search exercises" autocomplete="off" value="${esc(q)}"></div>
    <div class="exw${q ? " find" : ""}"><nav class="exr" aria-label="Muscle groups">${keys.map(k => `<button type="button" data-exg="${esc(k)}" aria-pressed="${k === exGrp}"><b>${esc(k)}</b><span>${groups.get(k).length}</span></button>`).join("")}</nav><div class="exm" id="exList">${exListHTML(q)}</div></div>
    <p class="hint">${names.length.toLocaleString("en-GB")} exercises. ${tapWord(1)} one for its machine settings.</p>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-exg]"); if (!b || !exL) return;
  exGrp = b.dataset.exg; haptic("tap"); b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
  const w = b.closest(".exw"), l = $("exList"); l.innerHTML = exListHTML(""); const over = $("top").getBoundingClientRect().bottom - w.getBoundingClientRect().top; if (over > 0) scrollBy(0, -over); });
document.addEventListener("input", ev => { const l = $("exList"); if (ev.target.id !== "machSearch" || !l || !exL) return; const q = ev.target.value.trim(); l.parentNode.classList.toggle("find", !!q); l.innerHTML = exListHTML(q); });
function libHTML(q) {
  q = q.toLowerCase();
  return libList().filter(e => qHit(e.name, q)).map(e => `<button type="button" data-libedit="${esc(e.name)}"><b>${esc(nice(e.name))}</b><span>${esc(credText(e.cred))}</span></button>`).join("") || `<div class="empty">No match.</div>`;
}
/* Plan › Library: tap an exercise to edit it in one place: name, muscle credit, and the machine fields (same as Plan › Exercises) */
let led = null;
function openLibEdit(n) {
  const e = libList().find(z => z.name === n); if (!e) return;
  led = { orig: n, name: n, cred: e.cred.slice() };
  let el = $("libedit"); if (!el) { el = document.createElement("div"); el.id = "libedit"; el.className = "sheet"; document.body.append(el); }
  drawLibEdit(); requestAnimationFrame(() => el.classList.add("on"));
}
function drawLibEdit() {
  const el = $("libedit"); if (!el || !led) return; const n = led.orig;
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="ledclose" aria-label="Close">✕</button><h2>Edit exercise</h2><span></span></div><div class="sheetbody">
    <div class="f wide"><label for="ledName">Name<span class="u">A new name moves its history, plan and machine with it.</span></label><input id="ledName" type="text" class="txt" value="${esc(led.name)}" autocomplete="off"></div>
    <div class="f wide"><label>Muscles it trains<span class="u">Tap once = main muscle (1 set). Twice = helper (½ set). Three times = off.</span></label>
    <div class="chips musc">${MUSC.map((m, k) => `<button type="button" data-ledmc="${k}" class="${led.cred[k] === 1 ? "on" : led.cred[k] ? "half" : ""}">${esc(m)}${led.cred[k] === 0.5 ? " ½" : ""}</button>`).join("")}</div></div>
    <button type="button" class="btn full" data-act="ledsave" style="margin:12px 0">Save name and muscles</button>
    <section class="card"><h2>Machine</h2><p class="sub">Saves as you change it.</p>${machRowHTML(n)}</section>
    <button type="button" class="btn alt full" data-hist="${esc(n)}">History</button></div>`;
}
async function libClick(ev) {
  const o = ev.target.closest("[data-libedit]"); if (o) { openLibEdit(o.dataset.libedit); return; }
  const b = ev.target.closest("#libedit button"); if (!b || !led) return;
  if (b.dataset.act === "ledclose") { $("libedit").classList.remove("on"); led = null; render(); return; }
  if (b.dataset.ledmc != null) { const k = +b.dataset.ledmc, c = led.cred; led.name = $("ledName").value; c[k] = c[k] === 0 ? 1 : c[k] === 1 ? 0.5 : 0; drawLibEdit(); return; }
  if (b.dataset.act === "ledsave") {
    const nn = $("ledName").value.trim(); if (!nn) { $("ledName").focus(); return; }
    if (!led.cred.some(Boolean)) { b.textContent = "Pick at least one muscle"; return; }
    if (nn !== led.orig && libList().some(e => e.name.toLowerCase() === nn.toLowerCase() && e.name !== led.orig)) { b.textContent = "That name is taken"; return; }
    const p = renameLift(led.orig, nn, led.cred); led.orig = led.name = nn; drawLibEdit(); const sb = document.querySelector("#libedit [data-act=ledsave]"); if (sb) sb.textContent = "Saved ✓"; await p;
  }
}
/* rename everywhere the app keys on the name: Library A (+ credit), Machines A, Log AA and the planned name in Log C,
   Program D (keeps its tags) and Q. One batch, so the sheet never holds half a rename. */
async function renameLift(from, to, cred) {
  const key = (tab, r) => { const t = ROWKEY[tab]; return keyJoin(((G_.D[t[4]] || [])[r - t[0]] || []).slice(t[2], t[3] + 1)); };
  const data = [], k = {}, kn = {}, rep = v => String(v || "").replace(from, to), mi = to !== from ? machRow(from) : -1;
  const li = libRowOf(from); if (li >= 0) { const v = G_.D.lib[li]; k["Library!" + (LIB0 + li)] = from; v[0] = to; libCredSet(v, cred); data.push({ range: `Library!A${LIB0 + li}`, values: [[textSafe(to)]] }, ...libCredRanges(LIB0 + li, cred)); }
  if (to !== from) {
    if (mi >= 0) { G_.D.mach[mi][0] = to; data.push({ range: `Machines!A${mi + 2}`, values: [[textSafe(to)]] }); }
    (G_.D.log || []).forEach((v, i) => { if (!v) return; const r = i + 5; if (v[26] === from || stripTags(v[2]) === from) k["Log!" + r] = key("Log", r);
      if (v[26] === from) { v[26] = to; data.push({ range: `Log!AA${r}`, values: [[textSafe(to)]] }); }
      if (stripTags(v[2]) === from) { v[2] = rep(v[2]); data.push({ range: `Log!C${r}`, values: [[textSafe(v[2])]] }); } });
    (G_.D.prog || []).forEach((v, i) => { if (!v) return; const r = i + 5; if (v[16] === from) k["Program!" + r] = key("Program", r);
      if (v[16] === from) { v[16] = to; data.push({ range: `Program!Q${r}`, values: [[textSafe(to)]] }); if (stripTags(v[3]) === from) { v[3] = rep(v[3]); data.push({ range: `Program!D${r}`, values: [[textSafe(v[3])]] }); } } });
  }
  ls.set("gl.cache", G_.D); draftMove(digest);
  for (const id in k) kn[id] = key(...id.split("!"));   // each row's name before (k) and after (kn) the rename: the row is found by either (see rowsCheck)
  if (data.length) await enqueue(data, null, { k, q: { kn, ...(mi >= 0 ? { was: from, full: machFull(G_.D.mach[mi]) } : {}) } });
  if (to !== from) for (const [i, v] of (G_.D.mach || []).entries()) if (v && String(v[0] || "").startsWith(from + VSEP)) { const was = v[0]; v[0] = to + was.slice(from.length); G_.tagMemo = null; ls.set("gl.cache", G_.D); await enqueue([{ range: `Machines!A${i + 2}`, values: [[textSafe(v[0])]] }], null, { q: { was, full: machFull(v) } }); }   // its other machines go with it
}
/* ================= EDIT YOUR PLAN (Program tab) ================= */
function openPlanEdit(code, plain) {
  const i = (G_.D.prog || []).findIndex(v => v && v[0] === code && v[16] === plain); if (i < 0) return;
  const v = G_.D.prog[i]; while (v.length < 17) v.push("");
  let el = $("planedit"); if (!el) { el = document.createElement("div"); el.id = "planedit"; el.className = "sheet"; document.body.append(el); }
  const st = (k, l) => `<label class="pe"><span>${l}</span><span class="row"><button class="step" type="button" data-pe="${k}" data-d="-1">−</button><input inputmode="numeric" data-pk="${k}" value="${esc(v[k])}"><button class="step" type="button" data-pe="${k}" data-d="1">+</button></span></label>`;
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="peclose" aria-label="Close">✕</button><h2>${esc(nice(plain))}</h2><span></span></div><div class="sheetbody" data-pi="${i}">
    <section class="card"><h2>Sets per block</h2><p class="sub">Your Sunday review still adds or cuts on top of this.</p><div class="pegrid">${st(6, "Wk 1–2")}${st(7, "Wk 3–4")}${st(8, "Wk 5–6")}${st(9, "Wk 7–8")}${st(10, "Deload")}</div></section>
    <section class="card"><div class="pegrid2"><label class="pe"><span>Reps</span><input data-pk="11" value="${esc(v[11])}" placeholder="8-12"></label><label class="pe"><span>RIR</span><input data-pk="12" value="${esc(v[12])}" placeholder="1-2"></label><label class="pe"><span>Rest</span><input data-pk="13" value="${esc(v[13])}" placeholder="2 min"></label></div>
      <label class="pe wide"><span>Cue</span><textarea data-pk="14" rows="3">${esc(v[14])}</textarea></label>
      <p class="hint">Reps and RIR change from this week on. Logged sessions stay as they are.</p>
      <div class="msg bad" data-peerr hidden></div>
      <button type="button" class="btn full" data-act="pesave">Save to plan</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
function peBad(val, v) {
  const ok = (k, f) => val[k] === undefined || val[k] === String(v[k] ?? "").trim() || f(val[k]);
  if (![6, 7, 8, 9, 10].every(k => ok(k, t => /^\d$/.test(t) && +t <= REPS.length))) return "Enter sets from 0 to 5 in each box. The Log has room for 5 sets an exercise.";
  if (!ok(11, t => { const m = t.match(PE_REPS); return m && (!m[3] || +m[3] >= +m[1]); })) return "Enter reps as one number or a range, for example 10 or 8-12, from 1 to 99.";
  if (!ok(12, t => { const m = t.match(PE_RIR); return m && (!m[3] || +m[3] >= +m[1]); })) return "Enter RIR as one number or a range from 0 to 5, for example 2 or 1-2.";
  // 22 Dec: Rest took anything ("99999 min" ran the rest timer for 69 days and made the session 2 million minutes long)
  if (!ok(13, t => !t || (PE_REST.test(t) && restSec(t) <= 900 && /\d/.test(t)))) return "Enter rest as seconds or minutes, for example 90 s or 2 min, up to 15 min.";
  if ((val[14] || "").length > 500) return "Keep the cue under 500 letters.";
  return "";
}
async function peClick(ev) {
  const b = ev.target.closest("[data-pedit],[data-pe],[data-act=peclose],[data-act=pesave]"); if (!b) return;
  if (b.dataset.pedit) { const [c, p] = b.dataset.pedit.split("|"); return openPlanEdit(c, p); }
  if (b.dataset.pe) { const inp = b.closest(".pe").querySelector("input"); inp.value = Math.max(0, Math.min(REPS.length, (parseInt(inp.value) || 0) + +b.dataset.d)); return; }
  if (b.dataset.act === "peclose") return $("planedit")?.classList.remove("on");
  if (b.dataset.act === "pesave") {
    const body = b.closest("[data-pi]"), i = +body.dataset.pi, v = G_.D.prog[i], old = [v[11], v[12]], val = {};
    body.querySelectorAll("[data-pk]").forEach(inp => val[inp.dataset.pk] = inp.value.trim());
    const bad = peBad(val, v), er = body.querySelector("[data-peerr]"); er.textContent = bad; er.hidden = !bad; if (bad) return;
    for (const k in val) v[+k] = val[k];
    const data = [{ range: `Program!G${5 + i}:O${5 + i}`, values: [v.slice(6, 15).map(x => textSafe(String(x)))] }];
    if (old[0] !== v[11] || old[1] !== v[12]) {
      const cur = planFor(today0()), cw = cur ? cur.week : 0, name = stripTags(v[3]);
      for (const x of G_.rows) if (x.day === v[0] && x.orig === name && x.week >= Math.max(1, cw) && !loggedSets(x)) { x.reps = minReps(v[11]); x.rir = teenRir(v[12]); const L = G_.D.log[x.r - 5]; if (L) { L[4] = v[11]; L[5] = v[12]; } data.push({ range: `Log!E${x.r}:F${x.r}`, values: [[textSafe(v[11]), textSafe(v[12])]] }); }
    }
    if (G_.prog[v[16]]) { G_.prog[v[16]].rest = v[13]; G_.prog[v[16]].cue = v[14]; }
    ls.set("gl.cache", G_.D); $("planedit")?.classList.remove("on"); render();
    if (await enqueue(data)) refresh(false);
  }
}
function dayDeck(w, codes) {   // US31 (Kyle 24 Dec): the whole week on one page, two days side by side, today tinted
  const p0 = planFor(today0()), tc = codes.find(c => p0 && p0.code === c && p0.week === w);
  const li = x => `<li><button type="button" class="dkx" data-dkx="${x.r}" data-hist="${esc(x.plain)}">${esc(nice(x.plain))}</button><span>${x.sets} × ${esc(String(x.reps))}</span></li>`;
  return `<div class="dkwk">${codes.map(c => { const rs = dayRows(w, c), sets = rs.reduce((a, x) => a + (x.sets || 0), 0), mins = Math.round((8 + rs.reduce((a, x) => a + (x.sets || 0) * (restSec(planOf(x).rest) / 60 + 0.75), 0)) / 5) * 5, wd = w === 0 ? INTRO[c][0] : wdName(c, w), nm = (w === 0 ? INTRO[c][1] : (G_.sessNames[c] || c)).split(" - ")[0];
    return `<section class="dkc${c === tc ? " today" : ""}" data-dkc="${esc(c)}" aria-label="${esc(wd)}, ${esc(nm)}"><div class="dkh"><b class="dkd">${wd}</b><span class="dks">${esc(nm)}${skipped(w, c) ? " · " + offTxt(w, c).toLowerCase() : c === tc ? " · today" : ""}</span></div>
      <ol>${rs.map(li).join("")}</ol><p class="dkf">${rs.length} lifts · ${sets} sets · ~${mins} min</p></section>`; }).join("")}</div>`;
}
function dkMoveOpen(r) {
  const x = G_.rows.find(y => y.r === r); if (!x) return; G_.dkMove = { r, from: x.day, name: x.plain };
  let el = $("dkmove"); if (!el) { el = document.createElement("div"); el.id = "dkmove"; el.className = "dkmv"; document.body.append(el); }
  const codes = weekCodes(), L = pedLocked(), w = Math.max(1, (planFor(today0()) || {}).week || 1), sn = c => String(G_.sessNames[c] || c).split(" - ")[0];
  const row = c => { const rs = dayRows(w, c), n = rs.reduce((a, y) => a + (y.sets || 0), 0), cur = c === x.day;
    return `<div class="dkmrow${cur ? " cur" : ""}"><b>${esc(wdName(c))}</b><span>${esc(sn(c))}<small>${rs.length} exercises · ${n} sets</small></span>${cur ? "<small>Now</small>" : `<button type="button" data-dkto="${esc(c)}">Move here</button>`}</div>`; };
  el.innerHTML = `<div class="dkmbg" data-act="dkmclose"></div><div class="dkmsh" role="dialog" aria-modal="true" aria-labelledby="dkmh"><div class="dkmgrab"></div>
    <h2 id="dkmh">Move ${esc(nice(x.plain))}</h2><p class="dkmfrom">${esc(wdName(x.day))} · ${esc(sn(x.day))} · ${x.sets} × ${esc(String(x.reps))}</p>
    ${L ? `<div class="dkmlock"><i aria-hidden="true">🔒</i><p><b>This block has started.</b><br>Each exercise keeps its day until your next block, so your weeks stay comparable.</p></div><button type="button" class="dkmok" data-act="dkmclose">OK</button>`
      : `<p class="dkmsr">Pick the day. The exercise moves in every week of this block.</p>${codes.map(row).join("")}`}</div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
async function dkMoveTo(to) {
  if (!G_.dkMove || G_.dkMove.saving || pedLocked()) return; const { from, name } = G_.dkMove;
  pedBuild();
  const A = G_.ped.sessions.find(S => S.code === from), B = G_.ped.sessions.find(S => S.code === to); if (!A || !B) { G_.ped = null; return; }
  const i = A.ex.findIndex(e => stripTags(e.name) === name); if (i < 0) { G_.ped = null; return; }
  B.ex.push(A.ex.splice(i, 1)[0]); G_.dkMove.saving = true;   // the sheet stays open until the move is saved (T22)
  try { await savePlanEditor(); $("dkmove")?.classList.remove("on"); render(); }
  catch (e) { $("dkmove").querySelector(".dkmsh").insertAdjacentHTML("beforeend", `<div class="msg bad">${esc(errSay(e, "The exercise was not moved."))}</div>`); }
  G_.ped = null; G_.dkMove = null;
}
const pedLocked = () => G_.rows.some(x => x.week > 0 && loggedSets(x));
function openPlanEditor(kept) {
  if (kept) G_.ped = Object.assign(kept, { err: "", auth: false, saving: false }); else pedBuild();
  let el = $("pled"); if (!el) { el = document.createElement("div"); el.id = "pled"; el.className = "sheet"; document.body.append(el); }
  drawPlanEditor(); requestAnimationFrame(() => el.classList.add("on"));
}
// SH14: which session, day and exercise each Program row holds. The editor keeps row numbers, so it may save only onto the plan it was opened on
const pedSig = v => (v || []).slice(0, PLAN_MAXROWS).map(x => [x?.[0], x?.[1], x?.[3]].map(c => String(c ?? "").trim()).join("|")).join("\n").replace(/[|\n]+$/, "");
function pedBuild() {   // the editor's model of the plan, without the sheet (BS74 day-card moves use it too)
  const ss = {}, m = codeDays() || {};
  (G_.D.prog || []).forEach((v, i) => { const c = String(v?.[0] || "").trim(); if (!/^D[1-6]$/.test(c) || !v[3]) return;
    const S = ss[c] || (ss[c] = { code: c, name: G_.sessNames[c] || c, day: m[c] ?? WDN3.findIndex(d => d === wdName(c)), ex: [] }); S.ex.push({ name: v[3], src: i }); });
  G_.ped = { sessions: Object.values(ss).sort((a, b) => a.day - b.day), locked: pedLocked(), err: "", sig: pedSig(G_.D.prog) };
  G_.ped.sessions.forEach(S => { if (S.day < 0) S.day = +S.code.slice(1) - 1; });
}
function drawPlanEditor() {
  const el = $("pled"); if (!el || !G_.ped) return; const L = G_.ped.locked;
  const names = [...new Set([...libList(), ...catList()].map(e => e.name))].sort((a, b) => a.localeCompare(b));
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="pedclose" aria-label="Close">✕</button><h2>Edit plan</h2><span></span></div><p class="vh" role="status" id="pedSay"></p><div class="sheetbody">
    <p class="sub"><b>A day you change here changes in every week.</b> A week with its own days keeps them.</p>${swBtn(Math.max(1, (planFor(today0()) || {}).week || 1), "Change this week only", " swfull")}
    <p class="sub">${L ? "Your block has started. You can move days and swap exercises from this week on. Adding, removing or reordering exercises comes with your next block." : "Your block has not started, so you can change anything. Sets, reps and RIR per exercise: " + tapWord() + " Edit in Program."}</p>
    <datalist id="pedNames">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
    ${G_.ped.sessions.map((S, si) => `<section class="card pedsess"><div class="pedhead"><b>${esc(S.name)}</b><select data-pedday="${si}" aria-label="Day for ${esc(S.name)}">${WDN3.map((d, k) => `<option value="${k}" ${S.day === k ? "selected" : ""}>${d}</option>`).join("")}</select></div>
      ${S.ex.map((x, xi) => `<div class="pedex"><span>${esc(nice(stripTags(x.name)))}${x.src < 0 ? ` <i class="tag g">New</i>` : x.was ? ` <i class="tag">was ${esc(nice(stripTags(x.was)))}</i>` : ""}</span>
        ${L ? "" : `<button type="button" class="iconbtn sm" data-ped="up" data-s="${si}" data-x="${xi}" aria-label="Move up" ${xi ? "" : "disabled"}>↑</button><button type="button" class="iconbtn sm" data-ped="dn" data-s="${si}" data-x="${xi}" aria-label="Move down" ${xi < S.ex.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="iconbtn sm" data-ped="rm" data-s="${si}" data-x="${xi}" aria-label="Remove">✕</button>`}
        <button type="button" class="linkbtn" data-ped="sw" data-s="${si}" data-x="${xi}">Swap</button></div>`).join("")}
      ${G_.ped.pick && G_.ped.pick.s === si ? `<div class="pedpick"><input type="text" class="txt" list="pedNames" id="pedIn" placeholder="${G_.ped.pick.x != null ? "Swap to…" : "Add exercise…"}" autocomplete="off"><button type="button" class="btn alt" data-ped="ok">${G_.ped.pick.x != null ? "Swap" : "Add"}</button><button type="button" class="linkbtn" data-ped="cx">Cancel</button></div>`
        : L ? "" : `<button type="button" class="linkbtn" data-ped="add" data-s="${si}">＋ Add exercise</button>`}</section>`).join("")}
    ${G_.ped.err ? `<div class="msg bad">${esc(G_.ped.err)}</div>` : ""}
    <button type="button" class="btn full" data-act="${G_.ped.auth ? "reauth" : "pedsave"}">${G_.ped.auth ? "Sign in again" : "Save plan"}</button></div>`;
  if (G_.ped.pick) setTimeout(() => $("pedIn")?.focus(), 30);
}
async function pedClick(ev) {
  const b = ev.target.closest("[data-act=pled],[data-act=pedclose],[data-act=pedsave],[data-ped]"); if (!b) return;
  ev.stopImmediatePropagation();
  const a = b.dataset.act;
  if (a === "pled") return openPlanEditor();
  // T22: Close during a save lost the edit. The editor stays until the save ends (every wait in it has a time limit), so no set or second edit can land on the old plan
  if (a === "pedclose" && G_.ped?.saving) { $("pled").querySelector("[data-act=pedsave]").textContent = "Saving… this closes when it is done"; $("pedSay").textContent = "Still saving. This closes when it is done."; return; }
  if (a === "pedclose") { $("pled")?.classList.remove("on"); G_.ped = null; ls.del("gl.pedKeep"); return; }
  if (!G_.ped) return;
  if (a === "pedsave") { if (G_.ped.saving) return; G_.ped.saving = true; b.disabled = true; b.textContent = "Saving…"; $("pled").querySelectorAll(".sheetbody button, .sheetbody select, .sheetbody input").forEach(e => e.disabled = true); $("pedSay").textContent = "Saving the plan"; try { await savePlanEditor(); G_.ped = null; await moSheetPrint(b); $("pled")?.classList.remove("on"); render(); } catch (e) { if (!G_.ped) return; G_.ped.saving = false; G_.ped.auth = e.code === "auth"; G_.ped.err = G_.ped.auth ? "Your Google sign-in ran out. Sign in again: your changes are kept, then tap Save plan." : errSay(e, "Could not save the plan.");
    if (G_.ped.auth) { ls.set("gl.pedKeep", { ped: G_.ped, sid: settings.sheetId, at: Date.now() }); history.replaceState(null, "", location.pathname + "#plan/week"); } drawPlanEditor(); } return; }
  const k = b.dataset.ped, S = G_.ped.sessions[+b.dataset.s], xi = +b.dataset.x; let fl = null;
  const pk = G_.ped.pick && G_.ped.pick.s === +b.dataset.s && G_.ped.pick.x != null ? G_.ped.pick : null;   // an open Swap follows its exercise when the list changes
  if (pk && k === "rm") { if (pk.x === xi) G_.ped.pick = null; else if (pk.x > xi) pk.x--; }
  if (pk && (k === "up" || k === "dn")) { const j = xi + (k === "up" ? -1 : 1); if (pk.x === xi) pk.x = j; else if (pk.x === j) pk.x = xi; }
  if (k === "up" || k === "dn") { const j = xi + (k === "up" ? -1 : 1); [S.ex[xi], S.ex[j]] = [S.ex[j], S.ex[xi]];
    fl = { s: +b.dataset.s, a: xi, b: j, top: [...b.closest(".pedsess").querySelectorAll(".pedex")].map(r => r.getBoundingClientRect().top) }; }
  else if (k === "rm") S.ex.splice(xi, 1);
  else if (k === "sw") G_.ped.pick = { s: +b.dataset.s, x: xi };
  else if (k === "add") G_.ped.pick = { s: +b.dataset.s, x: null };
  else if (k === "cx") G_.ped.pick = null;
  else if (k === "ok") { const n = exName($("pedIn")?.value); if (!n) return; const P = G_.ped.sessions[G_.ped.pick.s];
    if (G_.ped.pick.x != null && !P.ex[G_.ped.pick.x]) { G_.ped.pick = null; return drawPlanEditor(); }
    if (NOT_EX.test(n)) { G_.ped.err = "Type the name of an exercise, for example Leg press. To drop one, " + tapWord() + " ✕ next to it."; return drawPlanEditor(); }
    if (G_.ped.pick.x != null) { const x = P.ex[G_.ped.pick.x], tags = String(x.name).slice(stripTags(x.name).length); if (!x.was) x.was = x.name; x.name = n + (G_.ped.locked ? "" : tags); }
    else if (P.ex.length >= 10) { G_.ped.pick = null; G_.ped.err = "Up to 10 exercises a session."; return drawPlanEditor(); } else P.ex.push({ name: n, src: -1 });
    G_.ped.pick = null; }
  G_.ped.err = ""; drawPlanEditor(); if (fl) moTiles(fl);
}
/* PL2 (lab 2): a reordered exercise slides to its new place like a sliding tile (FLIP) and lands with a small squash;
   the one it swapped with slides the other way. */
function moTiles(f) {
  if (G_.reduceMotion) return;
  const rs = $("pled")?.querySelectorAll(".pedsess")[f.s]?.querySelectorAll(".pedex"); if (!rs || !rs[f.b] || !rs[f.a] || !rs[f.b].animate) return;
  const d = (r, y) => y - r.getBoundingClientRect().top;
  rs[f.b].animate([{ transform: `translateY(${d(rs[f.b], f.top[f.a])}px) scale(1.03)` }, { transform: "scale(1.02,.94)", offset: .85 }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
  rs[f.a].animate([{ transform: `translateY(${d(rs[f.a], f.top[f.b])}px)` }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.3,1)" });
}
/* PN6 (lab 3): after the plan is saved, small rows print into a sheet icon one by one, then it ticks (under 1.2 s).
   Only called after the save went through. With less motion: the ticked icon at once. */
function moSheetPrint(b, txt = "Saved") {
  b.classList.add("mo-shpb"); b.innerHTML = `<span class="mo-shp" aria-hidden="true"><i></i><i></i><i></i><i></i><svg viewBox="0 0 12 12"><path d="M2.5 6.4l2.3 2.3 4.7-5"/></svg></span>${txt}`;
  return G_.reduceMotion ? Promise.resolve() : new Promise(r => setTimeout(r, 950));
}
async function savePlanEditor() {   // T22: a "+1 set" shortcut logs nothing while the plan's rows are rewritten; the set could land on the wrong exercise
  G_.planSaving = true; try { await savePlan0(); } finally { G_.planSaving = false; if (G_.quickHeld) { G_.quickHeld = false; quickMsg("Your plan was saving, so the shortcut did not log a set. Use the shortcut again."); } }
}
// a new sheet's Library takes its credits from the plan rows by name (a formula): a lift that leaves the plan would lose them, so there they become numbers
async function libFml() {
  await freshRows("Library", LIB0, LIBN, "AL");   // rows and credits that another phone changed since this copy was read
  try { return (await api("GET", `/values:batchGet?ranges=${encodeURIComponent(`Library!B${LIB0}:B${LIBN}`)}&valueRenderOption=FORMULA`, null, 6000)).valueRanges[0].values || []; } catch (_) { return []; } }
const libKept = (fml, stay) => (G_.D.lib || []).flatMap((v, i) => { const c = libCredOf(v); return v && v[0] && /^=/.test(String((fml[i] || [])[0])) && c.some(Boolean) && !stay.has(v[0].toLowerCase()) ? [libCredRanges(LIB0 + i, c)[0]] : []; });
async function savePlan0() {
  const t0 = Date.now();
  if (!G_.ped.locked && pedLocked()) throw { msg: "A set was logged after you opened this, so your block has started. Close this and open Edit plan again." };   // a full rewrite now would move that set to another exercise
  const days = G_.ped.sessions.map(S => S.day); if (new Set(days).size !== days.length) throw { msg: "Two sessions are on the same day. Give each its own day." };
  if (G_.ped.sessions.some(S => !S.ex.length)) throw { msg: "Each session needs at least one exercise." };
  const slots = G_.ped.sessions.reduce((a, S) => a + S.ex.length, 0); if (slots > PLAN_MAXROWS) throw { msg: `The plan holds up to ${PLAN_MAXROWS} exercises a week. This has ${slots}.` };
  // SH14: another device may have changed the plan or logged a set since this screen opened, and the save below rewrites both tabs from the phone's copy
  const waits = () => G_.queue.some(q => q.data.some(w => /^Program!/.test(w.range))); if (waits()) await flush();
  if (waits()) throw { msg: "An earlier change to your plan is not in your sheet yet. Nothing was saved. Wait until it is saved, then try again." };
  const kept = libKept(await libFml(), new Set(G_.ped.sessions.flatMap(S => S.ex.map(x => stripTags(x.name).toLowerCase())))); if (kept.length) await enqueue(kept);   // before the check below: a set of another phone must not come in between that and the plan write
  if (await Promise.race([loadAll().then(() => 0), new Promise(r => setTimeout(() => r(1), 20000))])) throw { msg: "Your sheet did not answer. Nothing was saved. Try again." };   // T22: every wait in a plan save has a time limit
  const stale = pedSig(G_.D.prog) && pedSig(G_.D.prog) !== G_.ped.sig ? "The plan in your sheet changed after you opened this screen (on another device or in the sheet)." : pedLocked() && !G_.ped.locked ? "A set was logged after you opened this screen, so your block has started." : "";
  if (stale) { render(); throw { msg: stale + " Nothing was saved. Close this, look at the plan, then make your change again." }; }
  const [full] = await getRanges(["Program!A5:AM45"], 20000), lib = [...libList(), ...catList()], data = [];
  const order = G_.ped.sessions.slice().sort((a, b) => a.day - b.day);
  // C39 (22 Dec): "Lat pull down" or "Leg  press" (autocorrect, a double space) found no lift, so it counted for no muscle at all
  const sq = sqName, credOf = n => { const e = lib.find(v => v.name.toLowerCase() === n.toLowerCase()) || lib.find(v => sq(v.name) === sq(n)); return e ? e.cred : null; };
  for (const S of order) for (const x of S.ex) { const pl = stripTags(x.name); if (!libList().some(e => e.name === pl)) { const c = credOf(pl); if (c) { if (Date.now() - t0 > 30000) throw { msg: "Google is slow to answer, so the plan is not saved yet. Your changes are still here. Try again in a moment." };   // nothing of the plan is changed before this point
      await ensureLibrary(pl, c); } } }
  if (G_.ped.locked) {
    // same rows; new weekday in col B, swapped names in D/Q and in this and later weeks' unlogged Log rows
    const cw = Math.max(1, planFor(today0())?.week || 1), own = planStr(), moved = G_.ped.sessions.some(S => S.day !== ((G_.start.getDay() + 6) % 7 + dayOff(S.code)) % 7);
    if (moved) { for (let w = 1; w < cw; w++) settings[wkKey(w)] = isoDay(G_.start) + "|" + (wkDays(w) || own);   // past weeks keep the days they were trained on
      if (!wkDays(cw)) { const a = Array(7).fill("-"), s0 = (G_.start.getDay() + 6) % 7; for (const S of G_.ped.sessions) a[(S.day - s0 + 7) % 7] = S.code[1];
        for (const S of G_.ped.sessions) if (swHas(cw, S.code)) { const i = own.indexOf(S.code[1]), j = a.indexOf(S.code[1]); a[j] = a[i]; a[i] = S.code[1]; }   // so do this week's sessions with logged sets: the two days swap
        settings[wkKey(cw)] = isoDay(G_.start) + "|" + a.join(""); }
      saveSettings(); }
    let lifts = 0; for (const S of order) for (const x of S.ex) { const v = G_.D.prog[x.src]; if (!v) continue; const r = x.src + 5; v[1] = WDN3[S.day]; data.push({ range: `Program!B${r}`, values: [[v[1]]] });
      if (x.was) { if (!lifts++) data.push(planNew()); const from = stripTags(v[3]), to = stripTags(x.name);
        v[3] = x.name; v[16] = to; data.push({ range: `Program!D${r}`, values: [[textSafe(x.name)]] }, { range: `Program!Q${r}`, values: [[textSafe(to)]] });
        for (const y of G_.rows) if (y.day === S.code && y.orig === from && y.week >= cw && !loggedSets(y)) { const L = G_.D.log[y.r - 5]; if (L) { L[2] = x.name; L[26] = to; } data.push({ range: `Log!C${y.r}`, values: [[textSafe(x.name)]] }, { range: `Log!AA${y.r}`, values: [[textSafe(to)]] }); } } }
  } else {
    // rewrite Program (kept rows keep every column) and the Log from the first week-1 row
    const prog = [], codeOf = new Map();
    order.forEach((S, si) => { const code = "D" + (si + 1); codeOf.set(S, code); S.ex.forEach((x, xi) => {
      const pl = stripTags(x.name), old = x.src >= 0 ? (full[x.src] || []).slice() : null, g = guessGroup(pl), cred = credOf(pl);
      let v;
      if (old && !x.was) { v = old; while (v.length < 39) v.push(""); }
      else { v = Array(39).fill(""); if (old) { for (const c of [6, 7, 8, 9, 10, 11, 12, 13]) v[c] = old[c] ?? ""; } else { v[6] = v[7] = 3; v[8] = v[9] = 4; v[10] = 2; v[11] = "8-12"; v[12] = "1-2"; v[13] = "2 min"; }
        v[17] = g; (cred || MUSC.map((_, c) => (PB_GROUPS[g] || []).includes(c) ? 1 : "")).slice(0, 19).forEach((c, k) => v[20 + k] = c || ""); }
      v[0] = code; v[1] = WDN3[S.day]; v[2] = xi === 0 ? S.name : ""; v[3] = x.name; v[16] = pl; prog.push(v); }); });
    while (prog.length < PLAN_MAXROWS) prog.push(Array(39).fill(""));
    const w1 = G_.rows.filter(x => x.week > 0).map(x => x.r), w0 = G_.rows.filter(x => x.week === 0).map(x => x.r);
    const r0 = w1.length ? Math.min(...w1) : w0.length ? Math.max(...w0) + 1 : 5, W = Math.max(1, ...G_.rows.map(x => x.week)), dl = planDl(), log = [], logX = [];
    const oldSets = (w, S, x) => { const y = G_.rows.find(z => z.week === w && z.day === S.code && z.orig === stripTags(x.was || x.name)); return y ? [(G_.D.log[y.r - 5] || [])[3] || y.sets || "", y.reps, (G_.D.log[y.r - 5] || [])[5] || y.rir] : null; };
    for (let w = 1; w <= W; w++) { let k = 0; order.forEach(S => S.ex.forEach(x => { const v = prog[k++], ph = w <= 2 ? 6 : w <= 4 ? 7 : w <= 6 ? 8 : w < W || !dl ? 9 : 10, o = x.src >= 0 ? oldSets(w, S, x) : null;
      log.push([w, codeOf.get(S), x.name, (o && o[0]) || v[ph], (o && o[1]) || v[11], (o && o[2]) || v[12]]); logX.push([stripTags(x.name), k, STAGE_G[v[17] || guessGroup(x.name)] || 4]); })); }
    const room = 398 - r0 + 1; if (log.length > room) throw { msg: `The sheet has room for ${room} rows of weeks; this plan needs ${log.length}. Remove some exercises.` };
    while (log.length < room) { log.push(Array(6).fill("")); logX.push(Array(3).fill("")); }
    wkReset(); saveSettings();   // the sessions get new numbers, so the old day changes do not fit
    data.push(planNew(), { range: "Program!A5:AM45", values: prog.map(v => v.map(c => textSafe(String(c ?? "")))) }, { range: `Log!A${r0}:F398`, values: log.map(v => v.map(c => textSafe(String(c ?? "")))) }, { range: `Log!AA${r0}:AC398`, values: logX.map(r => r.map(textSafe)) });
    G_.D.prog = prog.map(v => v.slice(0, 17));
  }
  G_.cdCache = null; ls.set("gl.cache", G_.D); G_.ped.locked ? draftMove(digest) : digest();
  // Daily F: the session code of every day from today on, by the new weekdays
  const i0 = Math.max(4, dailyIndexFor(today0())), daily = [];
  for (let i = i0; i < (G_.D.daily || []).length; i++) { const q = planFor(dateForIndex(i)); daily.push([q && q.week > 0 && q.code ? q.code : "Rest"]); }
  if (daily.length) data.push({ range: `Daily!F${6 + i0}:F${5 + i0 + daily.length}`, values: daily });
  G_.rsApi?.again(); await enqueue(data); await Promise.race([refresh(true), new Promise(r => setTimeout(r, 20000))]);   // the edit is saved or queued by now; a read that never answers must not hold the editor
}
function planDays(sessions) {   // -> weekday number (1 = Mon) per session; with their own week: session order
  const to = trainOrder(sessions.length); if (to) return sessions.map((_, i) => Math.min(i, to.length - 1) + 1);
  const named = sessions.map(s => { const m = String(s.day || s.name || "").toLowerCase().match(/\b(mon|tue|wed|thu|fri|sat)/); return m ? WDAYS.indexOf(m[1]) + 1 : 0; });
  if (named.every(Boolean) && new Set(named).size === named.length) return named;
  return SPREAD[Math.min(6, sessions.length)];
}
function planCheck(plan, force) {
  const warn = [], base = plan.weeks[0]; if (!base) return { err: "The plan has no weeks." };
  if (base.sessions.length > 6) return { err: "The app runs up to 6 sessions a week, with one rest day. This plan has " + base.sessions.length + "." };
  const wd = force && settings.wdaysNext && settings.wdaysNext.length ? settings.wdaysNext : settings.wdays, n = base.sessions.length, to = wd && wd.length && G_.start ? wd.slice(0, 6) : null;   // every free day counts here
  if (to && n > to.length) return { err: `This plan has ${n} sessions a week, but you train ${to.length} days a week. Use a plan with ${to.length} sessions or fewer, or pick more training days in Me › App and account › Intro › Replay.` };
  const slots = base.sessions.reduce((a, s) => a + s.ex.length, 0); if (!slots) return { err: "The plan has no exercises." };
  if (slots > PLAN_MAXROWS) return { err: `The app holds up to ${PLAN_MAXROWS} exercises a week. This plan has ${slots}.` };
  let weeks = plan.weeks.length; if (weeks * slots > LOG_ROWS) { weeks = Math.floor(LOG_ROWS / slots); warn.push(`Only the first ${weeks} weeks fit.`); }
  if (!force && G_.rows.some(x => x.week > 0 && loggedSets(x))) return { err: "You have already logged sets in this block. Finish it first; a new plan starts a new block." };
  // 22 Dec: a plan written into a block that started long ago was "set", but its weeks were already over, so Plan showed only rest days
  if (!force && blockWeekNow() > weeks) return { err: `Your block started on ${fmtDate(G_.start)}, so this plan's ${weeks} weeks would already be over. A new plan starts a new block.` };
  // Hypertrophy 2026.1 §1.1: practical ranges top out at 25-35 sets for a priority muscle; 40-52 have not reliably beaten ~30
  const top = {}; plan.weeks.forEach(W => { const t = {}; W.sessions.forEach(s => s.ex.forEach(x => { const g = x.group || guessGroup(x.name); t[g] = (t[g] || 0) + (+x.sets || 0); })); for (const g in t) top[g] = Math.max(top[g] || 0, t[g]); });
  for (const g in top) if (g !== "Other" && top[g] > 35) warn.push(`${g} gets ${top[g]} sets a week. The research ranges go up to 35 sets a week for one muscle, and more has not been shown to build more muscle.`);
  return { warn, weeks, slots };
}
const planClean = plan => ({ weeks: (plan.weeks || []).map(W => Object.assign({}, W, { sessions: (W.sessions || []).map(s => Object.assign({}, s, { name: exName(s.name).slice(0, 40) || "Session",
  ex: (s.ex || []).filter(x => exName(x.name)).map(x => Object.assign({}, x, { name: exName(x.name), sets: Math.max(1, Math.min(REPS.length, parseInt(x.sets) || 1)) })) })) })) });
async function writePlan(plan, opt) {   // opt (Start next block): force = sets are logged, extra = more ranges for the same write, as() = the phone's copy as it is in the new block, only while the rows are worked out (it returns the way back), last() = called just before the write, done() = called when the write is in
  opt = opt || {}; const pbo = plan.o; plan = planClean(plan); const chk = planCheck(plan, opt.force); if (chk.err) throw { code: "plan", msg: chk.err };
  // waiting writes name Log rows by number: they go first, or they would land on the new plan's rows
  if (G_.queue.length && (!(await flush()) || G_.queue.length)) throw { code: "plan", msg: `${G_.queue.length} change${G_.queue.length > 1 ? "s are" : " is"} still saving to your sheet. Try again when you are online.` };
  const fml = await libFml();
  const free = async () => {   // a set logged since this copy was read, on another phone or here: its row would get another lift. There is no wait from here to the write
    const [live] = await getRanges(["Log!A5:R700"], 20000);
    if ((live || []).some(v => num(v[0]) > 0 && [8, 10, 12, 14, 16].some(c => String(v[c] ?? "") !== "")) || impLogged()) { refresh(true); throw { code: "plan", stay: 1, msg: "This block already has a logged set, so nothing was changed. Finish this block first; a new plan starts a new block." }; }
    if (saving.size || G_.queue.some(q => !setOnly(q))) throw { code: "plan", msg: "A change from this phone is still saving to your sheet, so nothing was changed. Try again." }; };
  if (!opt.last) await free();
  const back = opt.as && opt.as();   // no await until back(): a set saved in between would belong to the new block
  const base = plan.weeks[0], days = planDays(base.sessions), lib = libList(), pd0 = settings.planDays, wk0 = wkReset(undefined, !opt.force);   // a new block keeps them for its archive (rvMiss in opt.done)
  settings.planDays = base.sessions.length;   // day names below (wdName) follow the new plan's session count
  const slots = []; base.sessions.forEach((s, si) => s.ex.forEach((x, xi) => slots.push({ si, xi, s, x, code: "D" + days[si] })));
  const order = slots.slice().sort((a, b) => days[a.si] - days[b.si] || a.xi - b.xi);
  const at = w => plan.weeks[Math.min(plan.weeks.length, w) - 1];
  const setsAt = (w, sl) => { const s = at(w).sessions[sl.si], x = s && s.ex[sl.xi]; return x ? x.sets : sl.x.sets; };
  const lastW = plan.weeks.length, dl = plan.weeks[lastW - 1].deload ? lastW : 0;
  const prog = [], log = [], logX = [];
  /* two quick swaps per lift (Program E:F, the Swap menu on the card): the closest muscle match in the Library that is not
     in the same session, fits the builder's equipment and is not on the never-suggest list. An owner's plan names its own. */
  const swapOk = pbFits({ kit: pbo && pbo.kit, inj: pbo ? pbo.inj : settings.issues }), hard = v => pbo && (pbo.exp === "new" || noFail()) && PB_HARD.test(v.name) && !PB_EASY.test(v.name);
  // the Library first; where it has too few, the app's well-known lifts
  const inLib = new Set(lib.map(v => v.name)), more = pbo ? Object.values(pbPool(pbo)).flat().filter((v, i, a) => v.r <= 1 && !inLib.has(v.name) && a.findIndex(w => w.name === v.name) === i) : [];
  const altsFor = (e, ses) => { if (!e) return ["", ""]; const inS = new Set(ses.ex.map(y => stripTags(y.name)));
    return [...lib, ...more].filter(v => v.name !== e.name && !inS.has(v.name) && swapOk(v) && !hard(v)).map(v => [v.name, simil(e.cred, v.cred)])
      .filter(v => v[1] > 0.8).sort((a, b) => inLib.has(b[0]) - inLib.has(a[0]) || b[1] - a[1]).slice(0, 2).map(v => v[0]).concat(["", ""]).slice(0, 2); };
  order.forEach((sl, k) => {
    const x = sl.x, plain = stripTags(x.name), g = x.group || guessGroup(x.name), e = lib.find(v => v.name.toLowerCase() === plain.toLowerCase()) || catOf(plain) || lib.find(v => v.name === libMatch(plain));
    const cred = e ? e.cred.slice(0, 19) : Array.from({ length: 19 }, (_, c) => (PB_GROUPS[g] || []).includes(c) ? 1 : "");
    prog.push([sl.code, newDayName(sl.code, base.sessions.length), k === 0 || order[k - 1].code !== sl.code ? sl.s.name : "", x.name, ...(x.alts ? [...new Set(x.alts.concat(altsFor(e, sl.s)))].filter(Boolean).concat(["", ""]).slice(0, 2) : altsFor(e, sl.s)), setsAt(1, sl), setsAt(3, sl), setsAt(5, sl), setsAt(7, sl), dl ? setsAt(dl, sl) : Math.max(1, Math.ceil(setsAt(lastW, sl) / 2)),
      String(x.reps), String(x.rir ?? ""), x.rest || "", "", "", plain, g, "", "", ...cred.map(v => v === 0 ? "" : v)]);
  });
  for (let w = 1; w <= chk.weeks; w++) order.forEach((sl, k) => {
    const s = at(w).sessions[sl.si], x = (s && s.ex[sl.xi]) || sl.x;
    log.push([w, sl.code, x.name, x.sets, String(x.reps), String(x.rir ?? "")]); logX.push([stripTags(x.name), k + 1, STAGE_G[x.group || guessGroup(x.name)] || 4]);
  });
  const libRows = [], have = new Set(lib.map(e => e.name.toLowerCase())); let li = 0;
  for (const sl of order) { const plain = stripTags(sl.x.name); if (have.has(plain.toLowerCase())) continue; have.add(plain.toLowerCase());
    while ((G_.D.lib || [])[li] && G_.D.lib[li][0]) li++; if (LIB0 + li > LIBN) break;
    const g = sl.x.group || guessGroup(sl.x.name), m = catMatch(plain) || lib.find(v => v.name === libMatch(plain));
    libRows.push([li++, plain, m ? m.cred.slice() : MUSC.map((_, c) => (PB_GROUPS[g] || []).includes(c) ? 1 : 0)]); }
  const stay = new Set(order.map(sl => stripTags(sl.x.name).toLowerCase()));
  const kept = libKept(fml, stay);
  while (prog.length < PLAN_MAXROWS) prog.push(Array(39).fill(""));
  while (log.length < LOG_ROWS) { log.push(Array(6).fill("")); logX.push(Array(3).fill("")); }
  const used = new Set(order.map(sl => sl.code));
  const daily = (G_.D.daily || []).map((_, i) => { if (i < 4) return ["Rest"]; const q = planFor(dateForIndex(i)); return [q && q.week > 0 && used.has(q.code) ? q.code : "Rest"]; });
  if (back) { back(); settings.planDays = pd0; }
  // shared plans are someone else's text: a cell that starts with = would run as a formula in this sheet (audit 21 Dec M2)
  const safe = rows => rows.map(r => r.map(textSafe));
  try {
  if (opt.last) await opt.last();
  const send = mark => api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data: [...(opt.extra || []), ...mark,
    { range: "Program!A5:AM45", values: safe(prog) }, { range: "Log!A5:F398", values: safe(log) }, { range: "Log!AA5:AC398", values: safe(logX) }, { range: `Daily!F6:F${5 + daily.length}`, values: daily },
    ...libRows.flatMap(([i, n, c]) => [{ range: `Library!A${LIB0 + i}`, values: [[textSafe(n)]] }, ...libCredRanges(LIB0 + i, c)]), ...kept] });
  await send([planNew()]).catch(async e => { if (!/protected/i.test(e?.msg)) throw e; await (opt.last || free)(); return send([]); });   // a sheet that protects this cell still gets the plan, after the same checks
  } catch (e) { settings.planDays = pd0; Object.assign(settings, wk0); throw e; }
  for (const [i, n, c] of libRows) { const v = [n]; libCredSet(v, c); (G_.D.lib = G_.D.lib || [])[i] = v; }
  { const sw = {}; base.sessions.forEach(s => s.ex.forEach(x => { if (x.start) sw[stripTags(x.name)] = x.start; })); if (Object.keys(sw).length) settings.startW = sw; else delete settings.startW; if (settings.ptWW) Object.keys(sw).forEach(k => delete settings.ptWW[k]); }   // first loads from a plan file; any other plan clears them. Weights found with Find my working weight (ptWW) stay unless this file sets that lift
  rvMark(!!opt.built, !!opt.force);
  settings.planDays = base.sessions.length; saveSettings(); if (opt.done) opt.done();
  G_.rsApi?.again();   // the Log sets are plain numbers now: read which kind of sheet this is again
  await loadAll();
  return chk.warn;
}
/* read the plan tabs found by "Read my own tabs" (settings.planTabs, columns from settings.colMap) */
async function readPlanTabs() {
  const src = settings.sheetFrom || settings.sheetId, tabs = settings.planTabs || [];
  if (!tabs.length) return null;
  const j = await sheetsCall("GET", SS + "/" + encodeURIComponent(src) + "/values:batchGet?" + tabs.map(t => "ranges=" + encodeURIComponent(`'${t.replace(/'/g, "''")}'!A1:Z400`)).join("&") + "&valueRenderOption=FORMATTED_VALUE");
  return planFromTabs((j.valueRanges || []).map((vr, k) => ({ name: tabs[k], rows: vr.values || [], map: (settings.colMap || {})[tabs[k]] || {} })), settings.planSched);
}
/* a plan file is someone's own typing: the same limits as the plan editor and a shared session link (#345). Reps like 10 or
   8-12 (1 to 99); a number inside words is kept ("about 8 or so" is 8); words with no number ("AMRAP") stay; else 8-12. */
// a letter typed for a digit: "1O" is 10 and "8-l2" is 8-12 (only when the cell holds nothing but digits, O, l, I and a dash)
const olNum = t => { t = String(t ?? "").trim(); return /\d/.test(t) && /^[\doOlI\s\-–]+$/.test(t) ? t.replace(/[oO]/g, "0").replace(/[lI]/g, "1") : t; };
const repsOk = t => { t = olNum(String(t ?? "").replace(/[\u0000-\u001f]/g, " ")); if (PE_REPS.test(t)) return t;
  if (/^\d{1,3}(\s*[-–]\s*\d{1,3})?\s*(s|secs?|seconds?|mins?|minutes?)$/i.test(t)) return t;   // a timed hold ("30s", "1-2 min") stays as written
  const r = t.match(/(\d+)\s*[-–]\s*(\d+)/), n = t.match(/\d+/), lo = r ? +r[1] : n ? +n[0] : 0, hi = r ? +r[2] : lo;
  if (lo >= 1 && hi <= 99 && hi >= lo) return r ? lo + "-" + hi : String(lo);
  return !/\d/.test(t) && t.length <= 20 ? t : ""; };
const rirOk = t => { t = String(t ?? "").trim(); if (PE_RIR.test(t)) return t; const m = t.match(/^(\d+)/); return m && +m[1] <= 5 ? m[1] : ""; };
function planFromTabs(tabs, sched) {
  const sessions = [];
  tabs.forEach(({ name: tab, rows: v, map }) => {
    let hi = -1; for (let r = 0; r < Math.min(HEAD_ROWS, v.length); r++) if ((v[r] || []).some(h => map[String(h || "").trim()] === "ex")) { hi = r; break; }
    if (hi < 0) return;
    const H = v[hi].map((h, c) => String(h || "").trim() || "Column " + colName(c)), ci = f => H.findIndex(h => map[h] === f);
    const cEx = ci("ex"), cWo = ci("wo"), cSet = ci("set"), cReps = ci("reps"), cRir = ci("rir"), cRpe = ci("rpe");
    // a "Week" column of numbers (one row per lift per week, the long layout) splits the rows into weeks
    const cWk = H.findIndex((h, c) => /^(week|wk)\.?$/i.test(h) && !["ex", "w"].includes(map[h]) && v.slice(hi + 1).some(r => /^\d{1,2}$/.test(String((r || [])[c] ?? "").trim())));
    const cW = H.map((h, c) => map[h] === "w" || (!map[h] || map[h] === "skip") && LOADH.test(h) ? c : -1).filter(c => c >= 0);
    let cur = null;
    for (const r of v.slice(hi + 1)) {
      const name = exName(r[cEx]), wo = cWo >= 0 ? String(r[cWo] ?? "").trim() : "", wk = cWk >= 0 ? (n => n >= 1 && n <= 52 ? n : cur ? cur.wk : 1)(parseInt(r[cWk])) : 1;
      if (wo || !cur || cur.wk !== wk) { const label = wo || (cur && cur.wk !== wk && cWo >= 0 ? cur.name : tab); cur = sessions.find(s => s.name === label && s.tab === tab && s.wk === wk) || (sessions.push({ name: label, tab, wk, ex: [] }), sessions[sessions.length - 1]); }
      if (!name || map[name] === "ex" || NOT_EX.test(name)) continue;
      // people type what they mean: "4", "3-4", "maybe 3?" all start with the number of sets
      let sets = (olNum(r[cSet]).match(/\d+/) || [])[0], reps = cReps >= 0 ? String(r[cReps] ?? "").trim() : "";
      sets = sets != null ? +sets : null;
      const sx = reps.match(/^(\d+)\s*(?:[x×*]|sets?\s*(?:of|x|×)?)\s*(\d+(?:\s*[-–]\s*\d+)?)(?:\s*reps?)?$/i); if (sx) { sets = sets || +sx[1]; reps = sx[2]; }   // "4x4-6" with Sets 4 is 4 x 4-6, not 4 x "4x4-6"; "3 sets of 10"
      if (/\d/.test(reps) || sets != null) cur.given = true;   // "AMRAP" or blank reps with a Sets number is still a training day
      reps = repsOk(reps);
      const rpe = cRpe >= 0 ? num(r[cRpe]) : null, rir = cRir >= 0 ? rirOk(r[cRir]) : rpe != null && rpe >= 4 && rpe <= 10 ? String(Math.max(0, Math.round(10 - rpe))) : "";
      // a week column holds reps or seconds as often as weight: there a cell needs its unit ("36kg"); "3x8" is never a weight
      const wc = cW.slice().reverse().map(c => [String(r[c] ?? "").trim(), WEEKH.test(H[c]) && map[H[c]] !== "w"]).find(([t, wk]) => /^\d+([.,]\d+)?\s*(kg|kgs|lb|lbs)(\s*[x×]\s*\d+)?$/i.test(t) || !wk && /^\d+([.,]\d+)?$/.test(t)), wc0 = wc && wc[0].replace(/^(\d{1,3}),(\d{3})(?!\d)/, "$1$2"), start = wc0 ? kgOf(wc0.match(/^[\d.,]+/)[0], /lb/i.test(wc0) ? "lb" : settings.histUnit || "kg") : null;   // "80kg x8" is 80 kg; "82,5kg" is 82.5 kg
      cur.ex.push({ name, sets: Math.max(1, Math.min(REPS.length, Math.round(sets || 3))), reps: reps || "8-12", rir: rir || "1-2", group: guessGroup(name), ...(start > 0 ? { start } : {}) });
    }
  });
  // a block with no sets or reps under a day label (a swap list, a muscle table below the plan) is not a training day
  // a weekday label is a written-out week only when no sets or reps sit under it ("Monday | Bench | 3 | 8" is a training day)
  const isDay = s => (s.given || !sessions.some(x => x.tab === s.tab && x.given)) && !(sched && sched[""] && !s.given && /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i.test(s.name)), days = sessions.filter(s => s.ex.length && isDay(s));
  if (!days.length) return null;
  /* weeks: a Week column, or one tab per week with the same day labels ("Week 1", "Week 2" tabs). Week 1 gives the days;
     a later week gives each day's sets, reps and lifts by position, and its weights are the newest start loads. */
  // tabs count as weeks only when named so ("Week 2", "Wk 3", "W4"); a Home and a Gym tab with the same day names are two plans' days
  const wkN = t => +(String(t).match(/^\s*(?:week|wk|w)\s*(\d{1,2})\s*$/i) || [])[1] || 0, lab = t => days.filter(s => s.tab === t && s.wk === 1).map(s => s.name.toLowerCase()).join("|");
  const tabsW = [...new Set(days.map(s => s.tab))].filter(t => wkN(t) >= 1 && wkN(t) <= 52);
  if (tabsW.length > 1 && tabsW.every(t => lab(t) === lab(tabsW[0]))) { for (let i = days.length - 1; i >= 0; i--) if (!tabsW.includes(days[i].tab)) days.splice(i, 1); const w0 = Math.min(...tabsW.map(wkN)) - 1; days.forEach(s => s.wk = wkN(s.tab) - w0); }
  const wk0 = Math.min(...days.map(s => s.wk)) - 1; days.forEach(s => s.wk -= wk0);   // a Week column that starts at 5 is a plan from week 1, as with tabs
  const nW = Math.max(...days.map(s => s.wk)), ses = days.filter(s => s.wk === 1);
  const weekOf = k => ses.map(b => days.find(s => s.wk === k && s.name.toLowerCase() === b.name.toLowerCase()) || b);
  if (nW > 1) ses.forEach(b => b.ex.forEach((x, xi) => { for (let k = nW; k > 1; k--) { const y = weekOf(k)[ses.indexOf(b)].ex[xi]; if (y && y.start && words(y.name).join() === words(x.name).join()) { x.start = y.start; break; } } }));
  // that kind of block named for a muscle ("Chest: DB bench press / chest press machine") gives the Swap options of that muscle's lifts
  const swaps = {}; sessions.filter(s => !isDay(s)).forEach(s => { const g = Object.keys(PB_GROUPS).find(k => s.name.toLowerCase().startsWith(k.toLowerCase())) || guessGroup(s.name); if (g !== "Other") swaps[g] = (swaps[g] || []).concat(s.ex.flatMap(x => x.name.split(/\s+\/\s+|\s*;\s*/)).map(t => t.trim()).filter(Boolean)); });
  const near = (a, b) => { const A = words(a); return words(b).filter(w => A.includes(w)).length; }, same = (a, b) => words(a).join(" ") === words(stripTags(b)).join(" ");
  ses.forEach(s => {
    const day = (sched || {})[s.name.toLowerCase()]; if (day) s.day = day;
    // "(SS B)", "(superset B)", "SS-b" -> the app's (SS-B) tag, when two lifts of the day share the letter
    const ssL = x => (x.name.match(/\(\s*(?:ss|superset)\s*-?\s*([a-z])\s*\)/i) || [])[1], n = {}; s.ex.forEach(x => { const l = ssL(x); if (l) n[l.toUpperCase()] = (n[l.toUpperCase()] || 0) + 1; });
    s.ex.forEach(x => { const l = ssL(x); if (l && n[l.toUpperCase()] > 1) x.name = x.name.replace(/\s*\(\s*(?:ss|superset)\s*-?\s*[a-z]\s*\)/i, "") + ` (SS-${l.toUpperCase()})`;
      // only options that share a word with the lift ("DB lateral raise" for "Lateral raises", not "Seated DB shoulder press" for "Face pulls")
      const o = (swaps[x.group] || []).filter(t => !same(t, x.name)).map((t, k) => [t, near(t, x.name), -k]).filter(t => t[1] > 0); if (o.length) x.alts = o.sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, 2).map(t => t[0]); });
  });
  if (nW < 2) return { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: ses })) };
  const tot = k => weekOf(k).reduce((a, s) => a + s.ex.reduce((b, x) => b + x.sets, 0), 0);
  return { weeks: Array.from({ length: nW }, (_, i) => ({ w: i + 1, deload: i > 0 && tot(i + 1) <= tot(1) * 0.7, sessions: i ? weekOf(i + 1) : ses })) };
}
/* Kyle 19 Dec 19:29: a plan with more sessions than the app can place (over 6, or over their training days) was a dead end on the
   import screen. planFold puts the exercises of each extra session into the session with the fewest exercises (picked from week 1, the
   same in every week), so the weekly sets stay the same. The 6-session limit stays: Hypertrophy 1.6, a 7th day adds no growth at equal sets. */
const planMax = () => Math.min(6, settings.wdays && settings.wdays.length && G_.start ? settings.wdays.length : 6);
function planFold(plan, max) {
  const base = plan.weeks[0].sessions; if (base.length <= max) return plan;
  const n = base.slice(0, max).map(s => s.ex.length), into = [];
  for (let i = max; i < base.length; i++) { const k = n.indexOf(Math.min(...n)); into.push(k); n[k] += base[i].ex.length; }
  return Object.assign({}, plan, { weeks: plan.weeks.map(W => { const ss = W.sessions.slice(0, max).map(x => Object.assign({}, x, { ex: x.ex.slice() }));
    W.sessions.slice(max).forEach((x, j) => { const h = ss[into[j]]; if (!h) return;
      // the same lift on both days: one row with the sets added (a row holds up to REPS.length sets), else a row of its own
      for (const e of x.ex) { const k = h.ex.findIndex(y => y.name === e.name); if (k >= 0 && (+h.ex[k].sets || 0) + (+e.sets || 0) <= REPS.length) h.ex[k] = Object.assign({}, h.ex[k], { sets: (+h.ex[k].sets || 0) + (+e.sets || 0) }); else h.ex.push(e); }
      h.name = h.name + " + " + x.name; });
    return Object.assign({}, W, { sessions: ss }); }) });
}
function viewImport() {
  const own = isOwnSheet();
  { const k = ls.get("gl.impKeep"); if (k) { ls.del("gl.impKeep"); if (!G_.imp && k.plan && Date.now() - k.at < 864e5) G_.imp = { plan: k.plan, msg: "", built: k.built }; } }   // SH7: back from the sign-in
  if (!G_.imp && own && (settings.planTabs || []).length) { G_.imp = { msg: "Reading your plan…" }; readPlanTabs().then(p => { G_.imp = { plan: p, msg: p ? "" : "No exercises found in your plan tabs." }; if (G_.route === "plan" && G_.subRoute === "import") render(); }).catch(e => { G_.imp = { msg: errSay(e, "Could not read your sheet.") }; render(); }); }
  const p = G_.imp && G_.imp.plan, chk = p ? planCheck(p) : null;
  if (G_.imp && G_.imp.file) return `<section class="card"><h2>Your plan from ${esc(G_.imp.file)}</h2><p class="sub">Your days, exercises, sets and reps${p && p.weeks.length < 9 ? `, over the file's ${p.weeks.length} weeks` : ", the same every week"}.${p && p.weeks[0].sessions.some(s => s.ex.some(x => x.start)) ? " Your latest weights are each lift's first load." : ""} You can change anything later in Plan.</p></section>` + impPreview(p, chk);
  if (G_.imp && G_.imp.inv) return `<section class="card"><h2>A starter plan from a friend</h2><p class="sub">A friend sent you their plan: sessions, exercises, sets, reps and reps in reserve. No name, loads or history came with it. The same every week. You can change anything later in Plan.</p><button type="button" class="btn alt full" data-act="invkeep">Keep my own plan</button></section>` + impPreview(p, chk);
  if (G_.imp && G_.imp.src) return `<section class="card"><h2>Your plan from ${esc(G_.imp.src)}</h2><p class="sub">Made from your last 4 weeks: each workout, its exercises in your usual order, and your usual sets and reps. The same every week. You can change anything later in Plan.</p></section>` + impPreview(p, chk);
  return `<section class="card"><h2>Bring in your own plan</h2>
    ${!own ? `<p class="sub">Pick your plan file (.xlsx, .ods or .csv) in <a href="#me">Me › Import</a>, or build a plan in Build.</p>` :
      !(settings.planTabs || []).length ? `<p class="sub">No plan tabs found yet. A plan tab has an Exercise column (and usually Day, Sets and Reps). Read your sheet again after you add one, or pick a plan file (.xlsx, .ods or .csv) in <a href="#me">Me › Import</a>.</p>` :
      `<p class="sub">From your tab${settings.planTabs.length > 1 ? "s" : ""}: ${esc(settings.planTabs.join(", "))}. Same sets every week; change anything later in Plan.</p>`}
    ${own ? `<button type="button" class="btn alt full" data-act="impscan">Read my sheet again</button>` : ""}
    ${G_.imp && G_.imp.msg ? `<p class="fx">${esc(G_.imp.msg)}</p>` : ""}</section>
    ${impPreview(p, chk)}`;
}
/* Friend 21 Dec: a 5-day plan file met the 3 or 4 training days picked at setup, and the import stopped at "you train N days"
   with only "Fit it into N days" (which merges his days). Offer that many training days instead: the weekdays the file wrote
   out, or the app's usual spread. Sessions still follow the order from the block's first day. With sets logged, the days are
   kept for the new block (wdaysNext, applied by Start the next block), so this block's days do not move. */
const impLogged = () => G_.rows.some(x => x.week > 0 && loggedSets(x));
function impDaysFix(p) {
  const ses = p.weeks[0].sessions, n = ses.length, lg = impLogged(), to = (lg && settings.wdaysNext) || settings.wdays || [];
  if (!to.length || n <= to.length || n > 6) return null;
  const own = ses.map(s => WDAYS.indexOf(String(s.day || ""))), d = own.every(i => i >= 0) && new Set(own).size === n ? own : SPREAD[n].map(x => x - 1);
  return d.slice().sort((a, b) => a - b);
}
const blockWeekNow = () => G_.start ? Math.max(0, Math.floor(Math.round((today0() - G_.start) / dayMs) / 7) + 1) : 0;   // 0 before week 1
const planOver = p => { const c = planCheck(p, true); return !c.err && blockWeekNow() > c.weeks; };   // the plan's weeks (as many as fit) are already behind today
const impNewBlock = p => (impLogged() || planOver(p)) && !planCheck(p, true).err;
const listAnd = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "";
const impPreview = (p, chk) => p ? `${p.weeks[0].sessions.map((s, si) => `<section class="card"><h3>${esc(si >= planMax() ? "Extra day" : newDayName("D" + planDays(p.weeks[0].sessions)[si], p.weeks[0].sessions.length))} · ${esc(s.name)}</h3><div class="plist">${s.ex.map(x => `<div><b>${esc(x.name)}</b> <span>${x.sets} × ${esc(x.reps)} · RIR ${esc(teenRir(x.rir))}${x.start ? " · start " + fmtKg(x.start) + " kg" : ""}</span></div>`).join("")}</div></section>`).join("")}
      <section class="card">${chk.err ? `<p class="msg warn">${esc(impNewBlock(p) ? (impLogged() ? "You have logged sets in this block, so this plan starts a new block." : `Your block started on ${fmtDate(G_.start)}, so this plan starts a new block.`) + " Your current block is kept in your sheet." : chk.err)}</p>${(d => d ? `<button type="button" class="btn full" data-act="impdays" data-d="${d.join(",")}">Train on ${esc(listAnd(d.map(i => WDN3[i])))}</button><p class="sub">${impLogged() ? "These days start with the new block. Your current block keeps its days." : "Your training days change to fit this plan. Nothing is logged in this block yet, so nothing moves."}</p>` : "")(impDaysFix(p))}${impNewBlock(p) ? `<button type="button" class="btn full" data-act="impnb">Start a new block with this plan</button><p class="sub">Your current block is copied to "Block" tabs in your sheet first, so nothing is lost. You confirm on the next screen.</p>` : ""}${p.weeks[0].sessions.length > planMax() ? `<p class="sub">The app can add the exercises of the extra day${p.weeks[0].sessions.length - planMax() > 1 ? "s" : ""} to the day with the fewest exercises. Your weekly sets stay the same.</p><button type="button" class="btn full" data-act="impfold">Fit it into ${planMax()} day${planMax() > 1 ? "s" : ""}</button>` : ""}` : `${chk.warn.map(t => `<p class="msg warn">${esc(t)}</p>`).join("")}<button type="button" class="btn full" data-act="impuse">Use this plan</button>`}<div class="fx" id="impmsg"></div></section>`  : "";
async function impClick(ev) {
  const nbb = ev.target.closest("[data-act=impnb],[data-act=pbnb]"); if (nbb) { ev.stopImmediatePropagation(); const pl = nbb.dataset.act === "pbnb" ? G_.pb && G_.pb.plan : G_.imp && G_.imp.plan; if (pl) nbFromImport(pl, nbb.dataset.act === "pbnb" || !!(G_.imp && G_.imp.built)); return; }
  const dd = ev.target.closest("[data-act=impdays]"); if (dd) { ev.stopImmediatePropagation(); const d = dd.dataset.d.split(",").map(Number); if (impLogged()) settings.wdaysNext = d; else { settings.wdays = d; settings.days = d.length; } saveSettings(); haptic("tap"); render(); return; }
  const f = ev.target.closest("[data-act=impfold]"); if (f) { ev.stopImmediatePropagation(); if (G_.imp && G_.imp.plan) { G_.imp.plan = planFold(G_.imp.plan, planMax()); haptic("tap"); render(); } return; }
  const b = ev.target.closest("[data-act=impscan],[data-act=impuse],[data-act=pbuse]"); if (!b) return; ev.stopImmediatePropagation();
  if (b.dataset.act === "impscan") { G_.imp = { msg: "Reading your sheet…" }; render(); await importOwnTabs(); G_.imp = G_.impApi ? null : { msg: IMP_FAIL }; return render(); }
  const plan = b.dataset.act === "pbuse" ? G_.pb && G_.pb.plan : G_.imp && G_.imp.plan, built = b.dataset.act === "pbuse" || !!(G_.imp && G_.imp.built), out = $(b.dataset.act === "pbuse" ? "pbmsg" : "impmsg"); if (!plan) return;
  const first = b.dataset.act === "pbuse" && pbFirst(); if (first) G_.pb.first = true;   // the page stays while the sheet is read again
  if (G_.pb) delete G_.pb.msg;
  b.disabled = true; b.textContent = "Saving…"; const from = location.hash;   // T25: Back during the save leaves the person where they went
  try { const warn = await writePlan(plan, { built });
    { const add = b.dataset.act !== "pbuse" || !G_.pb ? "" : G_.pb.o.style === "body" ? "body" : settings.trMode === "str" ? "power" : "" /* #283: built from the Strength card */; if (b.dataset.act === "pbuse" && add && !(settings.styles || []).includes(add)) { settings.styles = [...(settings.styles || []), add]; saveSettings(); } } haptic && haptic("ok"); out.textContent = "Your plan is set. " + (warn || []).join(" "); b.textContent = "Saved ✓"; setTimeout(() => { G_.imp = null; if (first && G_.pb) delete G_.pb.first; if (location.hash === from) location.hash = first ? "#today" : "#plan/week"; }, 900); }
  catch (e) {
    if (e && e.code === "auth") {   // SH7: the sign-in ran out on this screen ("Could not save: auth", and Try again failed the same way). The plan is kept through the sign-in.
      ls.set("gl.impKeep", { plan, built, at: Date.now() }); out.textContent = "Your Google sign-in ran out. Sign in again: your plan is kept, and you save it with one tap after."; b.disabled = false; b.textContent = "Sign in again";
      b.dataset.act = "reauth"; history.replaceState(null, "", location.pathname + "#plan/import"); return; }
    out.textContent = errSay(e, "Could not save your plan."); b.disabled = false; b.textContent = "Try again"; if (e?.stay && G_.pb) G_.pb.msg = out.textContent; }   // the sheet is read again and draws the page
}
const PB_VOL = { new: { pri: 12, grow: 9, low: 4 }, int: { pri: 18, grow: 12, low: 5 }, adv: { pri: 24, grow: 14, low: 5 } };   // weekly fractional sets at the peak
const PB_SPLITS = {
  1: [["Full body", ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Glutes", "Biceps", "Triceps", "Calves", "Abs"]]],
  2: [["Full body A", ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Biceps", "Calves"]], ["Full body B", ["Back", "Chest", "Glutes", "Quads", "Shoulders", "Triceps", "Abs"]]],
  3: [["Full body A", ["Chest", "Back", "Quads", "Shoulders", "Biceps", "Calves"]], ["Full body B", ["Back", "Hamstrings", "Chest", "Triceps", "Shoulders", "Abs"]], ["Full body C", ["Quads", "Glutes", "Chest", "Back", "Shoulders", "Biceps", "Triceps"]]],
  4: [["Upper 1", ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]], ["Lower 1", ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"]], ["Upper 2", ["Back", "Chest", "Shoulders", "Triceps", "Biceps"]], ["Lower 2", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]]],
  5: [["Upper", ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]], ["Lower", ["Quads", "Hamstrings", "Glutes", "Calves"]], ["Push", ["Chest", "Shoulders", "Triceps"]], ["Pull", ["Back", "Biceps", "Shoulders"]], ["Legs", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]]],
  "5P": [["Push", ["Chest", "Shoulders", "Triceps"]], ["Pull", ["Back", "Biceps", "Shoulders"]], ["Legs", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]], ["Upper", ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]], ["Lower", ["Quads", "Hamstrings", "Glutes", "Calves"]]],
  "5L": [["Lower 1", ["Quads", "Glutes", "Hamstrings", "Calves", "Abs"]], ["Upper 1", ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]], ["Lower 2", ["Glutes", "Hamstrings", "Quads", "Calves"]], ["Upper 2", ["Back", "Chest", "Shoulders", "Triceps", "Biceps"]], ["Lower 3", ["Quads", "Glutes", "Hamstrings", "Abs"]]],
  6: [["Push 1", ["Chest", "Shoulders", "Triceps"]], ["Pull 1", ["Back", "Biceps", "Shoulders"]], ["Legs 1", ["Quads", "Hamstrings", "Glutes", "Calves"]], ["Push 2", ["Chest", "Shoulders", "Triceps", "Abs"]], ["Pull 2", ["Back", "Biceps", "Shoulders"]], ["Legs 2", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]]]
};
// 5-day split: the one picked in setup or in the builder, else lower-led priorities give LULUL (Kyle 21 Dec: a friend who
// set up before the split page could not change it after)
const PB_LAYS = [["ulppl5", "ULPPL"], ["pplul5", "PPLUL"], ["lul5", "LULUL"]];
const pbLay = o => PB_LAYS.some(l => l[0] === o.lay) ? o.lay : lowerLead(pbPri(o.pri)) ? "lul5" : "ulppl5";
/* The builder may use the app's whole exercise list (Kyle 24 Dec), not only the Library tab. PB_KNOWN = the well-known lifts of each
   muscle, in the order the builder tries them: steady machines and cables first, then free weights, then bodyweight. A lift the person
   already logs goes before all of these. The other lifts of exercises.js are the reserve, for a person whose equipment, pain or
   "Not available" list leaves a muscle short. Names are the names in exercises.js; a Library name counts through its other names. */
const PB_KNOWN = {
  Chest: "Machine chest press|Incline DB press (30 deg)|Machine incline chest press|Flat DB press|Barbell bench press|Incline barbell bench press (30 deg)|Plate-loaded chest press|Plate-loaded incline press|Smith machine incline press|Smith machine bench press|Converging machine chest press|Push-up|Feet-elevated push-up|Incline push-up (hands elevated)|Wide push-up|Knee push-up|Chest dip (parallel bars, forward lean)|Machine fly|Seated cable fly (cable pec fly machine)|Cable fly (mid height)|Low-to-high cable fly|DB fly|Incline DB fly",
  Back: "Seated row|Lat pulldown (close neutral V-bar)|Lat pulldown (wide overhand)|Machine row (neutral grip)|Chest-supported T-bar row|One-arm DB row (bench-supported)|Chest-supported DB row|Bent-over DB row (two-arm)|Barbell row (overhand)|Machine pulldown|Assisted pull-up machine|Pull-up|Inverted row|Chin-up|Neutral-grip pull-up|Inverted row (underhand)|Feet-assisted pull-up|Straight-arm cable pulldown|DB pullover",
  Quads: "Leg press (feet mid)|Hack squat (machine)|Leg press (feet low and narrow)|High-bar back squat|Smith machine squat|Goblet squat|Bulgarian split squat (DB)|Split squat (DB)|Horizontal leg press|Pendulum squat|Belt squat (plate-loaded)|Walking lunge (DB)|Reverse lunge (DB)|Step-up (DB)|Front squat|Bodyweight squat|Pistol squat (assisted)|Pistol squat|Leg extension|Leg extension (reclined seat)|Single-leg leg extension|Sissy squat|Reverse Nordic",
  Hamstrings: "Romanian deadlift|Dumbbell Romanian deadlift|Smith machine Romanian deadlift|Seated leg curl|Lying leg curl|Dumbbell lying leg curl|Standing single-leg curl|Single-leg seated leg curl|Single-leg Romanian deadlift (DB)|45-deg back extension|Stiff-leg deadlift|Single-leg hamstring bridge (heel on box)|Sliding leg curl|Hamstring bridge walkout|Nordic curl",
  Glutes: "Hip thrust machine|Barbell hip thrust|Smith machine hip thrust|Cable pull-through|Hip abduction machine|Cable hip abduction|Glute kickback machine|Cable glute kickback|B-stance hip thrust|Single-leg hip thrust|Single-leg glute bridge|Side-lying hip abduction|Glute bridge (bodyweight)|Sumo squat (DB)",
  Shoulders: "Single-arm cable lateral raise|Reverse pec deck|Standing DB lateral raise|Cable reverse fly|Machine lateral raise|Bent-over DB reverse fly|Seated DB lateral raise|Face pull|Single-arm DB lateral raise|Seated bent-over DB reverse fly|Incline prone DB reverse fly|Suspension rear delt fly|Suspension high row",
  Biceps: "Machine curl|Cable curl (straight bar)|Incline DB curl|DB hammer curl|EZ-bar curl|Standing DB curl|Cable rope hammer curl|Seated alternating DB curl|Barbell curl|DB preacher curl|Bayesian cable curl|Barbell preacher curl|Concentration curl|Bodyweight biceps curl (inverted, bar or rings)",
  Triceps: "Rope pushdown|Overhead rope extension|Straight-bar pushdown|Machine triceps extension|Two-hand DB overhead extension|EZ-bar skull crusher|DB skull crusher|Cross-body cable triceps extension|Single-arm cable pushdown|Machine dip (seated)|Single-arm DB overhead extension|DB kickback|Close-grip push-up|Diamond push-up|Triceps dip (parallel bars, upright)|Bench dip|Bodyweight triceps extension",
  Calves: "Standing calf raise (machine)|Seated calf raise|Leg press calf raise|Smith machine calf raise|Single-leg DB calf raise|Seated dumbbell calf raise|Single-leg bodyweight calf raise (step)",
  Abs: "Cable crunch (kneeling)|Machine crunch|Hanging knee raise|Cable woodchopper|Weighted crunch (plate)|Reverse crunch|Crunch (floor)|Ab wheel rollout|Hanging leg raise|Bicycle crunch|Sit-up (bent-knee)|Dead bug"
};
Object.keys(PB_KNOWN).forEach(g => PB_KNOWN[g] = new Map(PB_KNOWN[g].split("|").map((n, i) => [n, i])));
const PB_STARTER = ["Atlantis standing lateral raise machine", "Seated tricep pushdown"];   // in every new sheet's Library, so not a sign that the person uses them
// never picked for a person who does not already log it: gymnastic skills, holds and carries (the plan counts reps), jumps, Olympic and strongman
// lifts, bands, rehab drills, part-range and overload versions
const PB_NOT = /planche|maltese|lever|\bflag\b|muscle[- ]up|iron cross|handstand|\bring\b|climb|carry|\bhold\b|\bhang\b|plank|(neck|back|wrestler's) bridge|[lv]-sit|wall sit|jump|\bhop|bound|plyo|kipping|butterfly|typewriter|one-arm p|explosive|chain|\bband|board press|slingshot|pin press|lockout|behind.the.neck|behind-neck|guillotine|partial|half squat|negative|21s|cheat|clean|snatch|jerk|stone|axle|sandbag|keg|kettlebell|sled|swing|jefferson|zercher|anderson|reeves|dimel|deficit|rotation|isometric|eccentric|swiss|stability ball|windshield|toes-to-bar|soleus push|ghd|knee extension|straight-leg raise|deadlift with|car deadlift|block pull|hindu|archer|frenchies|commando|towel|jumping|scapular|cobra/i;
// a new lifter, a person under 18 or from 60 gets none of these: they need strength or skill first
const PB_HARD = /pull[- ]?up|chin[- ]?up|\bdips?\b|pistol|shrimp|nordic|sissy|good morning|single-leg romanian|razor|feet-elevated push|bodyweight triceps|ab wheel|hanging leg|rollout/i, PB_EASY = /assist|machine|bench dip/i;
// small back lifts: they follow the rows and pulldowns, also when the person logs them
const PB_SMALL = /face pull|pullover|straight-arm|raise|\bfly\b|rear delt|shrug|pull-apart/i;
// lifts that load a sore joint and whose names PB_INJ does not hold (it was written for the shorter Library list)
const PB_OHP = /shoulder press|arnold|pike push|javelin/i, PB_SORE = {
  // Equipment book E02, E03, E05, E06: a straight bar, a wide grip, an arm fully overhead and an incline or lying curl go. Dumbbell presses at 0 to 30 deg and lying extensions stay
  shoulder: /shoulder press|arnold|pike push|javelin|pullover|(incline|lying)(?!.*(leg|ham(?!mer))).*curl|wide (over|under)hand|wide[- ]grip|^wide push-up|wide.*chest press|incline.*press.*45|^(?!.*(\bdbs?\b|dumb+ell|machine|smith|football|close|neutral)).*(bench press|\bbench(\||$)|barbell.*press|larsen|spoto|floor press)/i,
  neck: PB_OHP, collarbone: PB_OHP, knee: /pistol|shrimp|nordic/i,
  // E04, E08: a bar on the back and free bent-over rows go. Front, goblet, belt and machine squats stay
  back: /back extension|hyperextension|pendlay|yates|kroc|meadows|gorilla|^(?!.*(front|goblet|belt|hack|machine|smith|pendulum|split|bulgarian|pistol|shrimp|sissy|body ?weight|\bbw\b|air|\bdbs?\b|dumb+ell|v-squat|landmine|cossack|hindu|sumo|assist)).*squat/i, elbow: /lying.*extension|(bodyweight|suspension|rolling|decline).*(triceps|skull)|tate|jm press|pjr|california|sphinx|katana/i };
/* The movements that each week has when equipment, pain and time let it: name, muscle, how the name reads. Before 24 Dec, 72 of 72 tested
   first-year plans had no pulldown and no overhead press: all back sets were rows, and no muscle here counts the front delts. */
const PB_MOVES = [["squat or leg press", "Quads", /squat|leg press|lunge|step-up/i], ["hip hinge", "Hamstrings", /romanian|deadlift|good morning|back extension|pull-through|hamstring bridge/i], ["chest press", "Chest", /press|push-up|\bdip/i],
  ["row", "Back", /\brow\b/i], ["pulldown or pull-up", "Back", /^(?!.*straight-arm).*(pulldown|pull[- ]?up|chin[- ]?up)/i], ["overhead press", "Press", /(overhead|shoulder|arnold) press|pike push-up/i]];
const PB_PRESS = "Machine shoulder press|Seated DB shoulder press|Plate-loaded shoulder press|Smith machine shoulder press|Barbell overhead press|Standing DB shoulder press|Cable shoulder press|Pike push-up".split("|");
const PB_SQM = /leg press|hack squat|pendulum|belt squat|v-squat|smith machine squat|squat machine/i;   // one of these a session is enough: the next quad lift is another movement
const PB_FIRST = /^incline push-up|^knee push-up|feet-assisted|^bodyweight squat|^pistol squat \(assisted|^assisted pull-up/i;   // first steps: a trained person gets the harder step before these
const pbKey = n => (catMatch(n) || { name: n }).name;
// what no plan may hold: other equipment, "Not available" (also at the main gym), a lift that loads a place with active pain
function pbFits(o) {
  const avoid = new Set((settings.avoid || []).flatMap(n => [n, pbKey(n)])), pain = painIssues(o.inj), gone = (gymBy(settings.gymMain) || {}).has || {}, sore = pain.map(p => PB_SORE[p]).filter(Boolean);
  return e => { const n = e.name, k = pbKey(n); return kitHas(o.kit, eqOf(n)) && !avoid.has(n) && !avoid.has(k) && gone[n] !== false && gone[k] !== false && !pain.some(p => PB_INJ[p] && (PB_INJ[p].test(n) || PB_INJ[p].test(k))) && !sore.some(p => p.test(n + "|" + k)); };
}
/* The exercises the builder may use, best first, per muscle. r: 0 = the person's own, 1 = well known, 2 = in their Library, 3 = the reserve */
function pbPool(o) {
  const lib = libList(), fits = pbFits(o), have = new Set(lib.filter(e => e.cred.some(Boolean)).map(e => pbKey(e.name))), logged = new Set(vrows().filter(loggedSets).map(x => pbKey(x.plain)));
  const easy = o.exp === "new" || noFail(), bare = o.kit === "bw" || o.kit === "db";
  const did = e => logged.has(pbKey(e.name)), own = e => did(e) || (!catMatch(e.name) && !PB_STARTER.includes(e.name));   // a name that they typed themselves is theirs too, but only a logged lift skips the rules below
  const ok = e => { const n = e.name + "|" + pbKey(e.name);
    return fits(e) && (did(e) || !(PB_NOT.test(n) || (easy && PB_HARD.test(n) && !PB_EASY.test(n)) || (bare && /back extension|hyperextension|glute-ham|captain|decline|machine/i.test(n)) || (o.kit === "bw" ? /weighted/i : bare ? /pistol|bodyweight squat/i : /pistol|bodyweight squat|hamstring bridge|sliding leg curl/i).test(n))); };
  const main = e => Object.keys(PB_GROUPS).reduce((m, g) => pbGcred(e.cred, g) > pbGcred(e.cred, m) ? g : m, "Abs"), stab = e => ({ machine: 0, cable: 0, bar: 1, db: 2, bw: 3 })[eqOf(e.name)] ?? 1;
  const all = [...lib.map(e => [e, 2]), ...CAT.filter(e => !have.has(e.name)).map(e => [e, 3])].filter(([e]) => ok(e));
  const press = [...all.map(([e]) => e).filter(e => did(e) && PB_MOVES[5][2].test(pbKey(e.name))), ...PB_PRESS.map(catOf).filter(e => e && ok(e))];
  return Object.fromEntries([["Press", press], ...Object.keys(PB_GROUPS).map(g => { const known = PB_KNOWN[g], big = ["Chest", "Back", "Quads"].includes(g);
    return [g, all.filter(([e]) => pbGcred(e.cred, g) >= 1).map(([e, r]) => { const i = known.get(pbKey(e.name));
      const lead = main(e) === g; return { ...e, r: own(e) && (lead || g !== "Shoulders") ? 0 : i != null ? 1 : r, i: (i ?? 99) + (o.kit === "db" && /pull-up|chin-up|\bdip|inverted|hanging/i.test(e.name) ? 50 : 0) + (!easy && PB_FIRST.test(pbKey(e.name)) ? 50 : 0), lead, iso: big && !(lead && !(g === "Back" && PB_SMALL.test(pbKey(e.name))) && Object.keys(PB_GROUPS).filter(h => pbGcred(e.cred, h) >= 0.5).length >= 2), s: stab(e) }; })
      .sort((a, b) => (a.r > 2) - (b.r > 2) || a.iso - b.iso || a.r - b.r || a.i - b.i || b.lead - a.lead || a.s - b.s)]; })]);
}
// PZ7 (Rulebook P6): the last week is a deload only for a trained lifter in a block of 8 weeks or more. A new lifter and a short block get none.
const pbDlEnd = o => u18() || (o.exp !== "new" && o.weeks >= 8);   // plans for ages 13 to 17 stay as they were
// weeks: start at 65% of the peak and reach it in the last training week; week 1 at RIR 2 (calibration)
function pbWeeks(o, ses) {
  const W = o.weeks, end = W - (pbDlEnd(o) ? 1 : 0), weeks = [];
  for (let w = 1; w <= W; w++) {
    const deload = w > end, f = deload ? 0.5 : W <= 2 ? 1 : 0.65 + 0.35 * Math.min(1, (w - 1) / Math.max(1, end - 1));
    weeks.push({ w, deload, sessions: ses.map(s => ({ code: s.code, name: s.name, ex: s.ex.map(x => ({ name: x.name, group: x.group, sets: Math.max(deload ? 1 : 2, Math.round(x.peak * f)), reps: x.reps, rir: deload ? "3-4" : w === 1 ? "2" : x.rir, rest: x.rest, comp: x.comp })) })) });
  }
  return weeks;
}
function pbBuild(o) {
  if (u18()) o = Object.assign({}, o, { exp: "new" });   // Rulebook G2: new-lifter rules under 18, whatever the training age
  const lib = libList(), warn = [];
  const pri = pbPri(o.pri), priG = new Set(pri), rk = g => priG.has(g) ? pri.indexOf(g) : 9;
  const vol = PB_VOL[o.exp];
  const peak = Object.fromEntries(Object.keys(PB_GROUPS).map(g => [g, priG.has(g) ? vol.pri : PB_LOW.includes(g) ? vol.low : vol.grow]));
  // sessions; priority groups to 3x a week on 4+ days, 2x on 2-3 days (§1.6: 2-3 sessions for 12-24 weekly sets)
  const ses = PB_SPLITS[o.days === 5 ? { lul5: "5L", pplul5: "5P" }[pbLay(o)] || 5 : o.days].map(([n, gs]) => ({ name: n, groups: gs.slice(), base: new Set(gs) }));
  // §1.6: frequency spreads the weekly sets: 1-2 sessions for up to ~12 weekly sets, 2-3 for 12-24, so 3x only above 12
  for (const g of priG) {
    let f = ses.filter(s => s.groups.includes(g)).length;
    while (f < (o.days >= 4 && peak[g] > 12 ? 3 : Math.min(2, o.days))) {
      const cand = ses.filter(s => !s.groups.includes(g)).sort((a, b) => a.groups.length - b.groups.length)[0]; if (!cand) break;
      cand.groups.unshift(g); f++;
    }
  }
  ses.forEach(s => s.groups.sort((a, b) => rk(a) - rk(b)));
  // compound = real work for 2+ muscle groups, led by a big one (a rear delt fly that touches the upper back stays isolation)
  const mainG = e => Object.keys(PB_GROUPS).reduce((m, g) => pbGcred(e.cred, g) > pbGcred(e.cred, m) ? g : m, "Abs");
  const isComp = e => Object.keys(PB_GROUPS).filter(g => pbGcred(e.cred, g) >= 0.5).length >= 2 && ["Chest", "Back", "Quads", "Hamstrings", "Glutes"].includes(mainG(e));
  const patt = n => pbKey(n).toLowerCase().replace(/seated( dumbbell)? calf raise/, "soleus raise").replace(/\b(bodyweight|db|dumbbell|barbell|cable|machine|one-arm|single-leg|seated|standing|smith)\b/g, "").replace(/\(.*?\)|[^a-z]/g, "");   // same movement, other tool
  const pool = pbPool(o), ok = pbFits(o);
  // a ranked muscle leads with exercises where it is the main muscle (§2.4 anchors per muscle)
  priG.forEach(g => { pool[g] = [...pool[g].filter(e => e.lead), ...pool[g].filter(e => !e.lead)]; });
  // Equipment 9.5 and 10.7: squats and hinges grow glute max about as much as hip thrusts (Plotkin 2023, 34 beginners) but grow the side glutes (medius, minimus) little;
  // hip abduction grew the upper glutes most (Attarieh 2026). Ranked glutes get one abduction lift when the compounds already cover glute max
  const abd = e => /abduct/i.test(e.name);
  Object.entries(pool).forEach(([g, p]) => { if (!p.length && peak[g] > 0) warn.push(`No ${g.toLowerCase()} exercise in your exercise list fits this equipment. Add one in Plan › Exercises.`); });
  // allocate peak-week sets, big groups first; each group only gets what its earlier compounds have not already given it
  // (indirect work counts at its Library credit, so squats feed glutes and rows feed biceps); max 4 sets an exercise, 11 a group a session
  const uses = {};   // the best exercises repeat (plan: anchors stay the same all block), at most twice a week each
  // sore knees: one quad lift a session; else one squat machine and one leg curl a session, unless nothing else is left
  const knee = painIssues(o.inj).includes("knee"), CURL = /leg curl|single-leg curl/i, mach2 = (s, e) => [PB_SQM, CURL].some(t => t.test(e.name) && s.ex.some(x => t.test(x.name)));
  const pick = (g, s, f, dry) => { if (g === "Quads" && knee && s.ex.some(x => x.group === g)) return null;
    if (g === "Quads" && !f && !dry && (o.exp === "new" || noFail()) && s.ex.some(x => x.group === g)) { const e = pick(g, s, e => /leg extension/i.test(e.name)); if (e) return e; }   // a new lifter learns one squat a day
    for (const lvl of [0, 1, 2]) for (const e of pool[g]) { if ((lvl < 2 && e.r > 2) || (f && !f(e)) || (uses[e.name] || 0) >= 2 || (!lvl && mach2(s, e)) || s.ex.some(x => x.name === e.name || patt(x.name) === patt(e.name))) continue; if (dry) return e; uses[e.name] = (uses[e.name] || 0) + 1; return e; } return null; };
  const credOf = (g, list) => list.reduce((a, x) => a + x.peak * pbGcred(x.cred, g), 0);
  const all = () => ses.flatMap(s => s.ex);
  ses.forEach(s => s.ex = []);
  // Strength style: squat, paused bench and deadlift open their days (Periodisation 4.2 and PZ4: a heavy top set for each main lift every
  // week; Hypertrophy 2.10: strength rises most in the lift done first). A Library name first, so its sets count on Progress › SBD
  if (o.style === "power") [["squat", ["Quads"], "Low-bar back squat"], ["bench", ["Chest"], "Paused bench press"], ["deadlift", ["Hamstrings", "Glutes"], "Conventional deadlift"]].forEach(([k, gs, cat]) => {
    const is = COMP_LIFTS.find(l => l[0] === k)[2], e = lib.find(v => is(v.name) && (k !== "bench" || /paus/i.test(v.name)) && ok(v)) || [catOf(cat)].find(v => v && ok(v));
    const on = s => gs.some(g => s.base.has(g)), s = (k === "deadlift" && ses.find(s => on(s) && !s.ex.length)) || ses.find(on);   // the deadlift gets a day of its own when one is free
    if (e && s) s.ex.push({ name: e.name, group: gs.find(g => s.base.has(g)), comp: true, sbd: true, cred: e.cred, peak: 3 }); });
  const ORDER = ["Chest", "Back", "Quads", "Hamstrings", "Glutes", "Shoulders", "Triceps", "Biceps", "Calves", "Abs"].sort((a, b) => rk(a) - rk(b));
  // glutes after quads and hamstrings: squats and Romanian deadlifts are direct glute sets (Hypertrophy 1.2), so glutes only get what those leave
  ORDER.splice(ORDER.indexOf("Glutes"), 1); ORDER.splice(Math.max(ORDER.indexOf("Quads"), ORDER.indexOf("Hamstrings")) + 1, 0, "Glutes");
  const covered = {};
  for (const g of ORDER) {
    const sg = ses.filter(s => s.groups.includes(g)).sort((a, b) => b.base.has(g) - a.base.has(g)); if (!sg.length || !pool[g].length) continue;
    covered[g] = credOf(g, all()) >= peak[g];
    // a top-3 muscle keeps at least 4 direct sets however much compounds give it (§7.3: never below a maintenance dose)
    const need = Math.max(Math.round(peak[g] - credOf(g, all())), rk(g) < 3 ? 4 : 0); if (need < 2) continue;
    const nS = Math.max(1, Math.min(sg.length, Math.floor(need / 2)));
    sg.slice(0, nS).forEach((s, i) => {
      const sets = Math.min(11, Math.max(2, Math.round(need / nS + (i < need % nS ? 0.5 : 0)) - Math.floor(credOf(g, s.ex))));
      if (sets < 2) return;
      const nEx = Math.ceil(sets / 4);
      for (let k = 0; k < nEx; k++) { const e = (g === "Glutes" && covered[g] && pick(g, s, abd)) || pick(g, s); if (!e) break; s.ex.push({ name: e.name, group: g, comp: isComp(e), cred: e.cred, peak: Math.floor(sets / nEx) + (k < sets % nEx ? 1 : 0) }); }
    });
  }
  const fract = () => { const t = {}; Object.keys(PB_GROUPS).forEach(g => t[g] = credOf(g, all())); return t; };
  // §1.1, §7.3: a top-3 muscle gets at least the sets planned for any muscle ranked below it (isolation top-up, 3rd first). Sets from
  // other muscles' lifts (squats feed glutes) are not matched: that would pass the ~30-35 weekly sets where §1.1 finds no added benefit
  const solo = g => e => Object.keys(PB_GROUPS).every(h => h === g || pbGcred(e.cred, h) < 1);
  const own = h => credOf(h, all().filter(x => x.group === h)), under = g => Object.keys(PB_GROUPS).filter(h => rk(h) > rk(g));
  pri.slice(0, 3).reverse().forEach(g => { const sg = ses.filter(s => s.groups.includes(g));
    for (let n = 40; n-- && Math.round(credOf(g, all())) < Math.round(Math.max(...under(g).map(own))); ) {
      const s = sg.find(s => credOf(g, s.ex) < 11 && (s.ex.some(x => x.group === g && x.peak < 4 && solo(g)(x)) || pick(g, s, solo(g), true))); if (!s) break;
      const x = s.ex.find(x => x.group === g && x.peak < 4 && solo(g)(x)), e = !x && pick(g, s, solo(g));
      if (x) x.peak++; else s.ex.push({ name: e.name, group: g, comp: isComp(e), cred: e.cred, peak: 2 }); } });
  // a movement that is missing: it takes the place of a lift of the same muscle whose movement the week has twice; the overhead press comes in as an extra lift
  const moves = PB_MOVES.map(m => o.kit === "db" && m[0] === "pulldown or pull-up" ? [m[0], m[1], /pulldown|pull[- ]?up|chin[- ]?up|pullover/i] : m);   // dumbbells and a bench: no bar is promised, so the pullover takes this place
  const moveOf = x => moves.find(m => (m[1] === "Press" ? "Shoulders" : m[1]) === x.group && m[2].test(pbKey(x.name))), gone = m => !all().some(x => m[2].test(pbKey(x.name)));
  const only = x => { const m = moveOf(x); return !!m && pbGcred(x.cred, x.group) > 0 && all().filter(y => m[2].test(pbKey(y.name))).length < 2; };
  moves.forEach(m => { if (!gone(m)) return; const g = m[1], fit = s => pool[g].find(e => m[2].test(pbKey(e.name)) && !(o.kit === "db" && e.r > 0 && /pull-up|chin-up/i.test(e.name)) && !s.ex.some(x => patt(x.name) === patt(e.name)));
    if (g === "Press") { const s = ses.filter(s => s.groups.includes("Shoulders") && fit(s)).sort((a, b) => b.base.has("Chest") - a.base.has("Chest") || a.ex.length - b.ex.length)[0], e = s && fit(s);
      if (e) s.ex.push({ name: e.name, group: "Shoulders", comp: true, cred: e.cred, peak: o.exp === "new" ? 2 : 3 }); return; }
    const x = all().filter(x => x.group === g && !x.sbd && !only(x) && fit(ses.find(s => s.ex.includes(x)))).pop(), s = x && ses.find(s => s.ex.includes(x)); if (!s) return;
    const e = fit(s); Object.assign(x, { name: e.name, comp: isComp(e), cred: e.cred }); });
  let tot = fract();
  // order: priority first, then compounds before isolation; reps, RIR and rest from the plan rules
  const strong = goalMode() === "strength";   // goal rule: heavier compounds, longer rests (see goalMode)
  ses.forEach((s, si) => {
    const rkx = x => x.comp && pbGcred(x.cred, "Glutes") >= 1 ? Math.min(rk(x.group), rk("Glutes")) : rk(x.group);   // squats and hinges are glute prime movers (Hypertrophy 1.2): they lead a glutes-first day
    const rank = x => x.sbd ? -1 : Math.min(rkx(x), 3) * 2 + (x.comp ? 0 : 1);   // §2.10: the muscle ranked first goes first, then by rank; compounds first within each
    s.ex.sort((a, b) => rank(a) - rank(b));
    s.code = "B" + (si + 1);
    s.ex.forEach((x, k) => {
      const first = k === 0 && x.comp, low = PB_LOW.includes(x.group);
      x.reps = x.sbd ? (o.exp === "new" ? "6-8" : minReps("2-5")) : x.comp ? (strong ? "5-8" : first ? "6-10" : "8-12") : low ? "12-20" : "10-15";   // PZ3 and PZ4: new lifters 6-8, trained a top set of 2-5
      x.rir = x.comp ? (/romanian|\bRDL\b|deadlift/i.test(x.name) ? "2" : "1-2") : teenRir("0-1");
      x.rest = (strong || x.sbd) && x.comp ? (first ? "3 min" : "2.5 min") : first ? "2.5 min" : x.comp ? "2 min" : "90 s";
    });
    // time cap at the peak: trim sets (never below 2) from muscles outside the top 3 first (§7.3), isolation first, then report
    const est = () => 8 + s.ex.reduce((a, x) => a + x.peak * (restSec(x.rest) / 60 + 0.75), 0);
    s.ex.forEach(x => x.top = x.peak);
    let guard = 60; while (est() > o.mins && guard-- > 0) { const c = [x => rk(x.group) > 2 && !x.comp, x => rk(x.group) > 2, x => !x.comp, () => true].reduce((c, f) => c || s.ex.slice().reverse().find(x => x.peak > 2 && f(x)), null); if (!c) break; c.peak--; }
    const g0 = new Set(s.ex.map(x => x.group));
    // still too long: drop the last exercise of a muscle outside the top 3 that another session also trains (§7.3: 1 session a week maintains)
    while (est() > o.mins && guard-- > 0) { const d = s.ex.slice().reverse().find(x => !x.sbd && !only(x) && rk(x.group) > 2 && ses.some(t => t !== s && t.ex.some(y => y.group === x.group))); if (!d) break; s.ex.splice(s.ex.indexOf(d), 1); }
    // still too long (1-2 day plans): one exercise per muscle before any muscle goes (§8.2 full body, §7.3 1-3 sets a week keep a muscle).
    // A muscle's extra exercise goes first, lowest rank first, and its sets move to the exercise kept (at most 4)
    const twin = x => s.ex.find(y => y !== x && y.group === x.group);
    while (est() > o.mins) { const c = s.ex.slice().reverse().filter(x => !x.sbd && twin(x)).sort((a, b) => (pbGcred(a.cred, a.group) > 0) - (pbGcred(b.cred, b.group) > 0) || only(a) - only(b) || rk(b.group) - rk(a.group))[0]; if (!c) break; const k = twin(c); k.top = Math.min(4, k.top + c.top); s.ex.splice(s.ex.indexOf(c), 1); }
    // then a muscle outside the top 3 goes: calves and abs first, then the one the other lifts already train most (presses feed triceps)
    const fed = x => credOf(x.group, s.ex.filter(y => y !== x));
    while (est() > o.mins) { const c = s.ex.filter(x => !x.sbd && rk(x.group) > 2).sort((a, b) => (PB_LOW.includes(b.group) - PB_LOW.includes(a.group)) || (fed(b) - fed(a)) || (a.comp - b.comp))[0]; if (!c) break; s.ex.splice(s.ex.indexOf(c), 1); }
    // then give sets back while they fit
    for (let x; (x = s.ex.find(y => y.peak < y.top)) && est() + restSec(x.rest) / 60 + 0.75 <= o.mins;) x.peak++;
    const lost = [...g0].filter(g => !s.ex.some(x => x.group === g) && !ses.some(t => t !== s && t.ex.some(y => y.group === g))).map(g => g.toLowerCase());
    if (lost.length) warn.push(`To fit ${o.mins} min, ${s.name} has no ${lost.length > 1 ? lost.slice(0, -1).join(", ") + " or " + lost[lost.length - 1] : lost[0]} exercise. Add a day or pick a longer session to train ${lost.length > 1 ? "them" : "it"}.`);
    s.mins = Math.round(est()); if (s.mins > o.mins + 5) warn.push(`${s.name} needs about ${s.mins} min at the peak, more than the ${o.mins} min you picked. Add a day or pick fewer priorities.`);
  });
  // then a lower-ranked muscle's own sets come down to the ranked muscle's weekly sets (the time cap may have cut those);
  // with every exercise at 2 sets its last exercise goes, keeping one for the muscle and one for each session
  pri.slice(0, 3).forEach(g => under(g).forEach(h => { for (let n = 60; n-- && Math.round(own(h)) > Math.round(credOf(g, all())); ) { const hs = all().filter(x => x.group === h), x = hs.filter(x => x.peak > 2).pop(); if (x) { x.peak--; continue; }
    const s = hs.length > 1 && ses.filter(s => s.ex.length > 1 && s.ex.some(x => x.group === h)).pop(); if (!s) break; const d = s.ex.filter(x => x.group === h && !x.sbd).sort((a, b) => only(b) - only(a)).pop(); if (!d) break; s.ex.splice(s.ex.indexOf(d), 1); } }));
  // a movement that the week still does not have is named, with the reason
  const none = moves.filter(gone), noFit = none.filter(m => !pool[m[1]].some(e => m[2].test(pbKey(e.name)) && !(o.kit === "db" && /(pull|chin)[- ]?up/i.test(e.name)))), noTime = none.filter(m => !noFit.includes(m)), orJ = l => l.map(m => m[0]).join(" and no ");
  if (noFit.length) warn.push(`No ${orJ(noFit)}: none fits your equipment${painIssues(o.inj).length ? " and the pain you marked" : ""}.`);
  if (noTime.length) warn.push(`No ${orJ(noTime)}: the week has no room for ${noTime.length > 1 ? "them" : "it"}. Add a day or pick a longer session.`);
  // a day that took a ranked muscle from outside its split says so in its name, so Today, Train and Cardio describe the same day
  ses.forEach(s => { const add = [...new Set(s.ex.filter(x => !s.base.has(x.group)).map(x => x.group.toLowerCase()))]; if (add.length) s.name += " + " + add.join(" and "); });
  // TT14A (Training Types 4.2): no skill hold in every session. A skill block opens Train only for a person who picked a skill (tt.js).
  tot = fract();
  // a muscle the compounds already cover: say which lifts train it and how to add more (Kyle 19 Dec: the person should see why)
  const notes = [], feeders = g => [...new Set(all().filter(x => x.group !== g && pbGcred(x.cred, g) >= 0.5).sort((a, b) => pbGcred(b.cred, g) * b.peak - pbGcred(a.cred, g) * a.peak).map(x => nice(stripTags(x.name))))].slice(0, 3);
  const andJ = l => l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0] || "";
  if (knee) { const q = andJ([...new Set(all().filter(x => x.group === "Quads").map(x => nice(stripTags(x.name))))]); if (q) notes.push(`You marked knee pain, so no session has more than one lift that loads the knee hard: ${q}. If it hurts, use Swap on Train.`); }
  if (o.style === "body") notes.push("Each exercise shows its ladder step on Train. Skills such as the handstand or front lever are picked on Train under Calisthenics, and come first in the session.");
  Object.keys(PB_GROUPS).forEach(g => { const f = andJ(feeders(g)), gl = g.toLowerCase();
    if (g === "Glutes" && priG.has(g) && covered[g] && f) notes.push(`Your ${f} already give your glutes about ${Math.round(tot[g])} sets a week, more than the target of ${peak[g]}. In a 9-week study of 34 beginners, squats and hip thrusts grew the glutes by a similar amount, and squats grew the front and inner thighs more. Neither grew the side glutes much, so the plan adds hip abduction for them. You can still add hip thrusts with Edit plan in Plan › Program.`);
    else if (tot[g] > peak[g] * 1.3 && !all().some(x => x.group === g) && f) notes.push(`Your ${f} already give your ${gl} about ${Math.round(tot[g])} sets a week, more than the target of ${peak[g]}, so the plan has no separate ${gl} exercise. You can add one with Edit plan in Plan › Program.`); });
  const weeks = pbWeeks(o, ses);
  return { o, ses, weeks, tot, peak, priG: [...priG], warn, notes };
}
function pbWeekly(plan, w) { const t = {}; Object.keys(PB_GROUPS).forEach(g => t[g] = 0); plan.weeks[w - 1].sessions.forEach(s => s.ex.forEach(x => { const e = libList().find(v => v.name === x.name) || catOf(x.name); Object.keys(PB_GROUPS).forEach(g => t[g] += x.sets * (e ? pbGcred(e.cred, g) : (x.group === g ? 1 : 0))); })); return t; }
/* US40 (Kyle 24 Dec), phone: the week your answers make stays in view above them. It is the plan "Build the block" makes; nothing is kept until that tap. */
const pbOpen = new Map();
document.addEventListener("toggle", ev => { const d = ev.target; if (d.matches?.("[data-pbl]") && d.isConnected) pbOpen.set(d.dataset.pbl, d.open); }, true);
const pbLine = (k, t, ans, body, open, needs) => body ? `<details class="stl pbln" data-pbl="${k}"${needs || ""}${open || pbOpen.get(k) ? " open" : ""}><summary><h2>${t}</h2><span>${ans}</span></summary><div class="stlb">${body}</div></details>` : "";
function pbLive(o, lab) {
  const p = G_.pb.plan || (G_.ptApi ? G_.ptApi.fix : p => p)(pbBuild(o)), to = trainOrder(p.ses.length), days = planDays(p.weeks[0].sessions).map(d => WDN3[to ? to[d - 1] : d - 1]), all = p.ses.flatMap(s => s.ex), tot = g => all.reduce((a, x) => a + x.peak * pbGcred(x.cred || (catOf(x.name) || {}).cred || {}, g), 0);
  const names = Object.keys(PB_GROUPS), pri = p.priG.slice(0, 3), rest = names.filter(g => !pri.includes(g)), rows = [...pri.map(g => [g, tot(g)]), [pri.length ? "Others, each" : "Each muscle", rest.reduce((a, g) => a + tot(g), 0) / rest.length]], top = Math.max(1, ...rows.map(r => r[1]));
  const short = s => s.name.split(" + ")[0].replace("Full body", "Full");
  return `<section class="pblive"><div class="cl-lab">${lab || "Your next block, live"}</div>
    <div class="pbwk">${WDN3.map(d => { const s = p.ses[days.indexOf(d)]; return `<div class="${s ? /leg|lower/i.test(short(s)) ? "on low" : "on" : ""}"><b>${s ? esc(short(s)) : "–"}</b><small>${d}</small></div>`; }).join("")}</div>
    <div class="pbsum"><span><b>${all.reduce((a, x) => a + x.peak, 0)}</b> sets, top week</span><span><b>${new Set(all.map(x => x.name)).size}</b> lifts</span><span><b>${o.weeks}</b> weeks</span></div>
    ${rows.map(([g, v]) => `<div class="pbmus"><span>${g}</span><i><u style="width:${Math.round(100 * v / top)}%"></u></i><b>${Math.round(v)}</b></div>`).join("")}</section>`;
}
function pbPhone(o, ch, res) {
  const row = (t, h, needs) => `<div class="pbrow"${needs || ""}><span>${t}</span>${h}</div>`, bq = pt("bq"), [plates, extras] = pt("tools").split(/(?=<section class="card" id="ptextras")/).reduce((a, h) => { a[+h.includes('id="ptextras"')] = h; return a; }, ["", ""]), iss = (settings.issues || []).length;
  return `${pbLive(o)}<section class="pbqs">
    ${row("Days a week", ch("days", [1, 2, 3, 4, 5, 6].map(n => [n, n])))}
    ${o.days === 5 ? row("Split", `<div class="chips eq" style="--n:3" data-pb="lay">${PB_LAYS.map(([v, l]) => `<button type="button" data-v="${v}" class="${pbLay(o) === v ? "on" : ""}" aria-pressed="${pbLay(o) === v}">${l}</button>`).join("")}</div>`) + `<p class="hint">${esc(SPLITS[pbLay(o)].name)}. ${esc(SPLITS[pbLay(o)].why)}</p>` : ""}
    ${row("Minutes", ch("mins", [45, 60, 75, 90].map(n => [n, n])))}
    ${row("Weeks", ch("weeks", [6, 8, 9, 12].map(n => [n, n])))}
    ${u18() ? `<p class="hint" data-needs="!adult">Under 18, each block uses the new-lifter plan: fewer sets a week, and no sets under 5 reps.</p>` : row("Training age", ch("exp", [["new", "Under 1 yr"], ["int", "1–3 yrs"], ["adv", "3+ yrs"]]), ' data-needs="adult"')}</section>
    ${pbLine("kit", "Equipment", KITS[o.kit], ch("kit", Object.entries(KITS), false, 2))}
    ${pbLine("pri", "Priority muscles", o.pri.join(", ") || "none", `<p class="hint">Up to 3, in the order you pick them.</p>${ch("pri", OB_MUSCLES.map(m => [m, o.pri.includes(m) ? `${o.pri.indexOf(m) + 1}. ${m}` : m]), true)}`)}
    ${pbLine("iss", "Existing issues", iss || "none", `<p class="hint">Pick the kind of issue, then where. Active pain: the block leaves out lifts that load it. Change it any time in Me › Profile.</p>${issuesHTML()}`)}
    ${pbLine("spec", bq.includes('data-pb="spec"') ? bq.includes('data-pb="rot"') ? "Specialise, accessories" : "Specialise one muscle" : "Accessories", o.spec && o.spec !== "none" ? esc(o.spec) : o.rot === "rot" ? "fresh" : "no change", bq, false, bq.includes('data-pb="rot"') ? "" : ' data-needs="adult"')}
    <div class="pbgow"><button type="button" class="btn full pbgo" data-act="pbbuild">Build the block</button></div>${res}
    ${pbLine("tpl", "Ready plans", "4", pt("tpl"))}
    ${pbLine("nb", "Start the next block", nb.st === "done" ? "set" : nb.plan ? "check it" : "", nbCard(), nb.st || nb.plan || nb.msg)}
    ${pbLine("shp", "Share a plan", "", sharePlanCard(), shp.msg)}
    ${pbLine("plates", "Small plates", "", plates)}${pbLine("extras", "Session extras", settings.ptFin ? "on" : "", extras)}`;
}
/* The end of setup for a new person: their plan on one page, and one tap puts it in the sheet. Before 24 Dec the tap came after two more
   buttons, 1,600 px down, and until then the sheet kept the example plan. "Change something" opens the full builder with the same answers. */
const pbFirst = () => !!G_.pb && !G_.pb.edit && (G_.pb.first || (planIsTemplate() && !!SPLITS[settings.split] && !!ls.get("gl.pb") && !planOver(G_.pb.plan || (G_.pb.plan = pbFix(pbBuild(G_.pb.o))))));
const pbFix = p => G_.ptApi ? G_.ptApi.fix(p) : p;
function pbFirstView() {
  const o = G_.pb.o, p = G_.pb.plan = pbFix(pbBuild(o)), pain = painIssues(o.inj).map(k => (ISSUES.find(i => i[0] === k) || [, k])[1].toLowerCase());
  const line = (l, v) => `<div class="pb1"><span>${l}</span><b>${esc(v)}</b><button type="button" class="linkbtn" data-act="pbedit" aria-label="Change ${l.toLowerCase()}">Change</button></div>`;
  return `${pbLive(o, "Your plan")}<section class="card"><p class="sub">It starts on ${esc(fmtDate(G_.start))}. Week 1 has fewer sets, so you can find your loads.</p>${line("Equipment", KITS[o.kit])}${line("Pain", pain.join(", ") || "none marked")}
    ${p.warn.map(t => `<p class="msg warn">${esc(t)}</p>`).join("")}</section>
    <section class="card"><h2>Your sessions</h2><p class="sub">Sets in week 1 → top week, then reps.</p>${pbSesHTML(p, true)}</section>
    ${p.notes.length ? `<section class="card" id="pbnotes"><h2>Why these exercises</h2>${p.notes.map(t => `<p class="sub">${esc(t)}</p>`).join("")}</section>` : ""}
    <section class="card"><button type="button" class="btn alt full" data-act="pbedit">Change something</button></section>
    <div class="pbuse1"><button type="button" class="btn full" data-act="pbuse">Use this plan</button><div class="fx" id="pbmsg" role="status">${esc(impLogged() && G_.pb.msg || "")}</div></div>`;
}
const pbSesHTML = (p, open) => p.ses.map((s, si) => `<details class="pbs"${open ? " open" : ""}><summary><b>${esc(s.code)} · ${esc(s.name)}</b><span>${s.ex.length} exercises · ~${s.mins} min</span></summary><div class="plist">${s.ex.map((x, k) => `<div class="pbx"><b>${esc(nice(x.name))}</b><span>${p.weeks[0].sessions[si].ex[k].sets}→${x.peak} × ${esc(x.reps)} · RIR ${esc(x.rir)} · ${esc(x.rest)}</span></div>`).join("")}</div></details>`).join("");
function viewBuilder() {
  if (!G_.pb) G_.pb = { o: pbDefaults(), plan: null };
  if (pbFirst()) return pbFirstView();
  const o = G_.pb.o, ch = (key, opts, multi, cols) => `<div class="chips ${multi ? "" : "eq"}" ${multi ? "" : `style="--n:${cols || opts.length}"`} data-pb="${key}" ${multi ? 'data-multi="1"' : ""}>${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${(multi ? o[key].includes(v) : String(o[key]) === String(v)) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  let h = `<section class="card"><h2>Build a new block</h2><p class="sub">Your answers build a full block: weekly sets per muscle, exercises from Plan › Exercises and the app's full exercise list, a ramp to the peak${pbDlEnd(o) ? " and a deload" : ""}.${G_.rows.length ? " Same rules as your current plan." : ""}</p>
    <div class="pbq"${u18() ? "" : ' data-needs="adult"'}><label>Training age</label>${u18() ? `<p class="hint" data-needs="!adult">Under 18, each block uses the new-lifter plan: fewer sets a week, and no sets under 5 reps.</p>` : ch("exp", [["new", "Under 1 yr"], ["int", "1–3 yrs"], ["adv", "3+ yrs"]])}</div>
    <div class="pbq"><label>Days a week</label>${ch("days", [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]])}</div>
    ${o.days === 5 ? `<div class="pbq"><label>Split <span class="u">${esc(SPLITS[pbLay(o)].name)}. ${esc(SPLITS[pbLay(o)].why)}</span></label><div class="chips eq" style="--n:3" data-pb="lay">${PB_LAYS.map(([v, l]) => `<button type="button" data-v="${v}" class="${pbLay(o) === v ? "on" : ""}" aria-pressed="${pbLay(o) === v}">${l}</button>`).join("")}</div></div>` : ""}
    <div class="pbq"><label>Minutes a session</label>${ch("mins", [[45, "45"], [60, "60"], [75, "75"], [90, "90"]])}</div>
    <div class="pbq"><label>Equipment</label>${ch("kit", Object.entries(KITS), false, 2)}</div>
    <div class="pbq"><label>Priority muscles <span class="u">up to 3, in the order you pick them</span></label>${ch("pri", OB_MUSCLES.map(m => [m, o.pri.includes(m) ? `${o.pri.indexOf(m) + 1}. ${m}` : m]), true)}</div>
    <div class="pbq"><label>Any existing issues? <span class="u">Pick the kind of issue, then where. Active pain: the block leaves out lifts that load it. Change it any time in Me › Profile.</span></label>${issuesHTML()}</div>
    <div class="pbq"><label>Block length <span class="u">weeks${pbDlEnd(o) ? ", deload included" : ""}</span></label>${ch("weeks", [[6, "6"], [8, "8"], [9, "9"], [12, "12"]])}</div>
    ${pt("bq")}<button type="button" class="btn full pbgo" data-act="pbbuild">Build the block</button></section>`;
  const p = G_.pb.plan; let res = "";
  if (p) {
    const dl = p.weeks[p.weeks.length - 1].deload, w1 = pbWeekly(p, 1), wp = pbWeekly(p, Math.max(1, p.weeks.length - (dl ? 1 : 0))), wd = pbWeekly(p, p.weeks.length);
    const gm = goalMode(), pbLogged = G_.rows.some(x => x.week > 0 && loggedSets(x)), pbOver = !pbLogged && planOver(p), pbUse = isOwnSheet() && !pbLogged && !pbOver;   // writePlan refuses while the block has logged sets, or when the plan's weeks are already over
    res = `${gm ? `<section class="card" id="pbgoal"><h2>Your goal</h2><p class="sub">${gm === "strength" ? "You picked Get stronger without Build muscle, so compound lifts are at 5–8 reps with 2.5–3 min rest. Heavy loads build strength best. Accessory lifts keep the muscle-building ranges." : "You picked Lose fat without Build muscle. The plan keeps its sets and effort; in the Sunday review the coach will hold sets, not add them, while you are in a deficit. Your loads still go up when your reps allow."}</p></section>` : ""}${p.warn.length ? `<section class="card warnc">${p.warn.map(t => `<p>${esc(t)}</p>`).join("")}</section>` : ""}${(p.notes || []).length ? `<section class="card" id="pbnotes"><h2>Why these exercises</h2>${p.notes.map(t => `<p class="sub">${esc(t)}</p>`).join("")}</section>` : ""}
      <section class="card"><h2>Weekly sets per muscle</h2><p class="sub">Fractional sets (indirect work counts half). Week 1 → peak${dl ? " → deload" : ""}.</p><div class="pbvol">${Object.keys(PB_GROUPS).map(g => `<div class="${p.priG.includes(g) ? "pri" : ""}"><b>${g}</b><span>${Math.round(w1[g])} → ${Math.round(wp[g])}${dl ? ` → ${Math.round(wd[g])}` : ""}</span></div>`).join("")}</div></section>
      <section class="card"><h2>Sessions</h2><p class="sub">Sets shown as week 1 → peak. Week 1 is at RIR 2 to find your loads.</p>${pbSesHTML(p)}</section>
      <section class="card"><h2>Use it</h2><p class="sub">${isOwnSheet() ? (pbLogged ? "Your current block has logged sets, so this block cannot replace it. " : pbOver ? `Your block started on ${fmtDate(G_.start)}, so this block's weeks would already be over. Start a new block with it instead. ` : G_.rows.length ? `Use as my plan puts this block in place of the plan you have now. ${planIsTemplate() ? "That is the example plan that came with your sheet. Nothing is logged in that plan yet, so nothing is lost. " : "Nothing is logged in it yet, but changes you made to it are replaced too. "}` : "Use as my plan makes this block your plan now. ") : ""}Save to my sheet writes the whole block, week by week, to a \"Next block\" tab.${G_.rows.length ? " It does not touch your current plan." : ""} When this block is finished, \"Start the next block\" on this page puts that tab in place.</p>
      ${pbUse ? `<button type="button" class="btn full" data-act="pbuse">Use as my plan</button>` : isOwnSheet() && pbOver ? `<button type="button" class="btn full" data-act="pbnb">Start a new block with this plan</button>` : ""}<button type="button" class="btn ${pbUse ? "alt " : ""}full" data-act="pbsave"${pbUse ? ' style="margin-top:8px"' : ""}>Save to my sheet</button><div class="fx" id="pbmsg">${esc(impLogged() && G_.pb.msg || "")}</div></section>`;
  }
  return document.documentElement.classList.contains("dsk") ? pt("tpl") + h + pt("tools") + nbCard() + sharePlanCard() + res : pbPhone(o, ch, res);
}
async function pbSave(btn) {
  const p = G_.pb.plan; if (!p) return; delete G_.pb.msg;
  const title = "Next block", rows = [["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Muscle"]];
  p.weeks.forEach(w => w.sessions.forEach(s => s.ex.forEach(x => rows.push([w.w + (w.deload ? " (deload)" : ""), s.code, s.name, x.name, x.sets, x.reps, x.rir, x.rest, x.group]))));
  const o = p.o, note = [`Built ${isoDay(new Date())} · ${u18() ? "new-lifter plan" : ({ new: "under 1 yr", int: "1–3 yrs", adv: "3+ yrs" })[o.exp]} · ${o.days} days · ${o.mins} min · ${KITS[o.kit]} · priority: ${o.pri.join(", ") || "none"}${painIssues(o.inj).length ? " · avoid: " + painIssues(o.inj).join(", ") : ""}${settings.issueNote ? " · note: " + settings.issueNote : ""}`];
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    const meta = await api("GET", "?fields=sheets.properties.title");
    if (!(meta.sheets || []).some(s => s.properties.title === title)) await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title, gridProperties: { rowCount: Math.max(400, rows.length + 10), columnCount: 9, frozenRowCount: 3 } } } }] });
    await api("POST", "/values/" + encodeURIComponent(`'${title}'!A1:I2000`) + ":clear", {});
    await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: `'${title}'!A1`, values: [note, [], ...rows] }] });
    $("pbmsg").textContent = `Saved: ${rows.length - 1} rows in the "${title}" tab.`; moSheetPrint(btn);
  } catch (e) { $("pbmsg").textContent = errSay(e, "Could not save your plan."); btn.disabled = false; btn.textContent = "Save to my sheet"; }
}
function pbClick(ev) {
  const b = ev.target.closest("[data-pb] button,[data-act=pbbuild],[data-act=pbsave],[data-act=pbedit]"); if (!b || !G_.pb) return;
  ev.stopImmediatePropagation();
  if (b.dataset.act === "pbedit") { G_.pb.edit = true; haptic("tap"); render(); scrollTo(0, 0); return; }
  if (b.dataset.act === "pbbuild") { migCred();   // still waiting when an earlier read failed; it takes a lift that a plan adds as the sign that it already ran
    ls.set("gl.pb", G_.pb.o); G_.pb.plan = (G_.ptApi ? G_.ptApi.fix : p => p)(pbBuild(G_.pb.o)); render(); setTimeout(() => document.querySelector(".pbvol")?.closest(".card")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); return; }
  if (b.dataset.act === "pbsave") return pbSave(b);
  const g = b.parentElement, key = g.dataset.pb, v = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
  if (g.dataset.multi) { const a = new Set(G_.pb.o[key]); a.has(v) ? a.delete(v) : a.add(v); if (key === "pri" && a.size > 3) return; G_.pb.o[key] = [...a]; if (key === "inj") { settings.issues = [...a]; saveSettings(); } }
  else G_.pb.o[key] = v;
  if (key === "weeks") G_.pb.len = true; else if (key === "exp" && !G_.pb.len && !ls.get("gl.pb", {}).weeks) G_.pb.o.weeks = pbLen(v);
  G_.pb.plan = null; render();
}
/* ================= Start the next block (1.103.0) =================
   Takes the plan in the "Next block" tab (the block builder's "Save to my sheet") and makes it the running plan.
   Order, so that nothing is lost when a step fails:
   1. read and check the "Next block" tab, and make sure nothing waits in the write queue
   2. archive: copy Log, Program, Daily, Weekly Review and Tape to tabs "Block N ..." as plain values (one request, all or nothing)
   3. compare each of the five copies with its live tab, just before the write; stop when they differ
   4. one write: empty the logged cells, put the new plan in, set the new week 1 start
   A second press after a failed step 4 finds the archive that matches the live Log and does not make it again.
   The best set of each lift is kept in settings.lastBlock, so the first card of the new block shows "Last block: ...". */
const NB_TAB = "Next block", NB_ARCH = ["Log", "Program", "Daily", "Weekly Review", "Tape"];
const nbBlank = (r, c) => Array.from({ length: r }, () => Array(c).fill(""));
function nbFirstDay() { const t = today0(); return isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() + (8 - t.getDay()) % 7)); }   // today when it is a Monday, else the next Monday
function nbParse(v) {
  const hi = (v || []).findIndex(r => r && r[0] === "Week" && r[3] === "Exercise"); if (hi < 0) return null;
  const weeks = [];
  for (const r of v.slice(hi + 1)) {
    const w = parseInt(r[0]), name = String(r[3] || "").trim(); if (!w || !name) continue;
    let W = weeks.find(z => z.w === w); if (!W) weeks.push(W = { w, deload: /deload/i.test(String(r[0])), sessions: [] });
    const code = String(r[1] || "").trim() || "D1"; let S = W.sessions.find(z => z.code === code); if (!S) W.sessions.push(S = { code, name: String(r[2] || code).trim(), ex: [] });
    S.ex.push({ name, sets: Math.max(1, Math.min(REPS.length, parseInt(r[4]) || 1)), reps: String(r[5] ?? "").trim(), rir: String(r[6] ?? "").trim(), rest: String(r[7] || "").trim(), group: String(r[8] || "").trim() || undefined });
  }
  weeks.sort((a, b) => a.w - b.w);
  if (!weeks.length || weeks.some((W, i) => W.w !== i + 1)) return null;
  return { weeks };
}
function nbTops() {   // the last logged session of each lift in this block, as the card shows it
  const best = {};
  for (const y of G_.rows) if (loggedSets(y) && num(y.load) != null) { const k = mk(y); if (!best[k] || tkey(y) > tkey(best[k])) best[k] = y; }
  const out = {}; for (const k in best) out[k] = setsText(best[k]); return out;
}
function nbDateErr(v) {
  const d = parseDay(v); if (!d) return "Pick the first day of week 1.";
  if (d < today0()) return "The first day cannot be in the past.";
  if (d > addD(today0(), 366)) return "The first day must be within the next 12 months.";
  if (!(settings.wdays && settings.wdays.length) && d.getDay() !== 1) return "Week 1 must start on a Monday.";
  return "";
}
/* SC20 shared plans (Kyle 17 Dec 22:11 ✅), no server: "Share" copies your "Next block" tab into a new sheet of its own
   (no log, no body data), which you share as "Anyone with the link: Viewer". "Use a shared plan" reads that tab from a
   pasted link and copies it into your own "Next block" tab; "Start the next block" then runs it as usual. */
let shp = { msg: "", url: "" };
async function sharePlan() {
  shp = { msg: "Copying your plan…", url: "" }; render();
  try { const [v] = await getRanges([`'${NB_TAB}'!A1:I2000`]); if (!v || !nbParse(v)) throw { code: "plan", msg: `There is no plan in your "${NB_TAB}" tab yet. Build a block and save it first.` };
    const name = (shareName() ? shareName() + "'s plan" : "Gym Nut plan") + " " + isoOf(new Date());
    const ns = await sheetsCall("POST", SS, { properties: { title: name }, sheets: [{ properties: { title: NB_TAB } }] });
    await sheetsCall("PUT", SS + "/" + ns.spreadsheetId + "/values/" + encodeURIComponent(`'${NB_TAB}'!A1`) + "?valueInputOption=RAW", { values: v });
    shp = { url: "https://docs.google.com/spreadsheets/d/" + ns.spreadsheetId, msg: `Your plan is in a new sheet with only the plan in it. Open it, ${tapWord()} Share, set General access to Anyone with the link (Viewer), and send that link.` };
  } catch (e) { shp = { msg: errSay(e, "Could not make the copy."), url: "" }; }
  render();
}
async function useSharedPlan(link) {
  const id = sheetIdOf(link); if (!id) { shp = { msg: "Paste the whole link of the shared plan.", url: "" }; return render(); }
  shp = { msg: "Reading the shared plan…", url: "" }; render();
  try { const url = SS + "/" + id + "/values/" + encodeURIComponent(`'${NB_TAB}'!A1:I2000`) + "?valueRenderOption=FORMATTED_VALUE";
    // BS6: the app may open only files the person picked, so a shared plan is picked once in Google's file window
    const j = await sheetsCall("GET", url).catch(async e => { if (e.status !== 403 && e.status !== 404) throw e;
      const got = await pickSheet([id], "Pick the shared plan"); if (got !== id) throw { code: "plan", msg: "Pick the shared plan in the Google window to copy it." };
      return sheetsCall("GET", url); }), v = j.values || [], plan = nbParse(v);
    if (!plan) throw { code: "plan", msg: `That sheet has no "${NB_TAB}" tab with a plan in it.` };
    const meta = await api("GET", "?fields=sheets.properties.title");
    if ((meta.sheets || []).some(z => z.properties.title === NB_TAB)) { const [mine] = await getRanges([`'${NB_TAB}'!A1:I2000`]);
      if (mine && nbParse(mine) && !confirm(`Your "${NB_TAB}" tab already has a plan. Replace it with the shared plan?`)) { shp = { msg: "Nothing changed.", url: "" }; return render(); } }
    else await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: NB_TAB, gridProperties: { rowCount: 2000, columnCount: 9 } } } }] });
    await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: `'${NB_TAB}'!A1:I2000`, values: Array.from({ length: 2000 }, (_, r) => Array.from({ length: 9 }, (_, c) => (v[r] || [])[c] ?? "")) }] });
    const b = plan.weeks[0]; shp = { msg: `Copied: ${plan.weeks.length} weeks, ${b.sessions.length} sessions. It is now in your "${NB_TAB}" tab: check it in Start the next block, then start it when your block ends.`, url: "" }; nb.plan = null; nb.msg = "";
  } catch (e) { shp = { msg: e.status === 403 || e.status === 404 ? "The app cannot open that sheet. Ask its owner to share it as Anyone with the link: Viewer, then try again." : errSay(e, "Could not read the shared plan."), url: "" }; }
  render();
}
function sharePlanCard() {
  return `<section class="card" id="shpcard"><h2>Share a plan</h2>
    <p class="sub">Send your next block to a friend, or use one they sent you. Only the plan is shared: no sets, no body data.</p>
    <button type="button" class="btn alt full" data-act="shpshare">Share my next block</button>
    ${shp.url ? `<p class="fx"><a href="${esc(shp.url)}" target="_blank" rel="noopener">Open the plan sheet</a></p>` : ""}
    <div class="f wide"><label for="shpLink">Use a shared plan<span class="u">Paste the link you were sent.</span></label><input id="shpLink" type="url" class="txt" inputmode="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/…"></div>
    <button type="button" class="btn alt full" data-act="shpuse">Copy it to my Next block tab</button>
    ${shp.msg ? `<p class="fx">${esc(shp.msg)}</p>` : ""}</section>`;
}
function nbCard() {
  if (!nb.date) nb.date = nbFirstDay();
  const logged = G_.rows.filter(x => loggedSets(x)).length, p = nb.plan, busy = nb.st === "busy", own = !!(settings.wdays && settings.wdays.length);
  let h = `<section class="card" id="nbcard"><h2>Start the next block</h2>`;
  if (nb.st === "done") return h + `<p class="nbok"><b>Block ${nb.n + 1} is set.</b> ${esc(nb.msg)}</p></section>`;
  if (!p) return h + `<p class="sub">Runs the plan in your "${NB_TAB}" tab.</p><button type="button" class="btn alt full" data-act="nbcheck"${busy ? " disabled" : ""}>${busy ? "Reading…" : "Check the plan"}</button><div class="fx" id="nbmsg">${esc(nb.msg)}</div></section>`;
  const b = p.weeks[0], slots = b.sessions.reduce((a, z) => a + z.ex.length, 0), err = nbDateErr(nb.date), kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const m0 = parseDay(nbFirstDay()), mons = [0, 7, 14].map(k => isoOf(new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() + k)));
  h += `<div class="kpis">${kpi(p.weeks.length, "Weeks")}${kpi(b.sessions.length, "Sessions")}${kpi(slots, "Exercises")}</div>
    <div class="nblab">Week 1 starts</div>
    ${own ? `<input id="nbDate" type="date" value="${esc(nb.date)}">` : `<div class="chips eq" style="--n:3" id="nbDays">${mons.map(d => `<button type="button" data-nbd="${d}" class="${d === nb.date ? "on" : ""}">${esc(fmtDate(parseDay(d)))}</button>`).join("")}</div>`}
    <div class="nbrows"><div><b>Kept</b><span>${nb.have ? `"Block ${nb.n}" tabs in your sheet` : `New "Block ${nb.n}" tabs in your sheet`}</span></div><div><b>Resets</b><span>Log, check-ins and measurements</span></div></div>
    <details class="more"><summary>Details</summary><ul class="nblist"><li>The copy tabs hold this block as it is now: Log, Program, Daily, Weekly Review and Tape (${logged} logged exercise rows).</li>
    <li>Machines, exercises, gyms, targets, cardio and settings stay. Body measurements start again, so First, Latest and Change count from the new block.</li>
    <li>Records, strength scores, history and charts keep this block. Your own normal for sleep and readiness counts from the new block.</li>
    <li>Each lift shows its last sets of this block on its first card.</li></ul></details>
    <button type="button" class="btn full" data-act="nbgo"${busy || err ? " disabled" : ""}>${busy ? "Working…" : "Archive and start"}</button>
    <div class="nbfoot"><span>Cannot be undone in the app.</span><button type="button" class="linkbtn" data-act="nbcancel"${busy ? " disabled" : ""}>Not now</button></div><div class="fx" id="nbmsg">${esc(nb.msg || err)}</div></section>`;
  return h;
}
const nbErr = e => errSay(e, "Nothing was changed.");
// deletes the empty rows and columns after the last value in the "Block n ..." copies: about 228,000 cells become about 52,000 (the Log keeps its 700 rows, because column Y has a formula in each), and Google allows 10 million in a sheet
async function nbTrim(n) {
  const tabs = ((await api("GET", "?fields=sheets.properties(sheetId,title,gridProperties)")).sheets || []).map(z => z.properties).filter(z => NB_ARCH.some(t => z.title === `Block ${n} ${t}`));
  const read = async () => ((await api("GET", "/values:batchGet?" + tabs.map(z => "ranges=" + encodeURIComponent(`'${z.title}'`)).join("&") + "&valueRenderOption=UNFORMATTED_VALUE")).valueRanges || []).map(v => v.values || []);
  const was = await read(), reqs = [];
  tabs.forEach((z, k) => { const g = z.gridProperties, v = was[k]; if (!v || !v.length) return;
    // Google refuses to delete every row or column that is not frozen, and refuses a read that starts below the last row (the app reads from A5 and A6)
    for (const [dimension, all, used, ice] of [["ROWS", g.rowCount, v.length, g.frozenRowCount], ["COLUMNS", g.columnCount, Math.max(...v.map(r => r.length)), g.frozenColumnCount]]) {
      const startIndex = Math.max(used, (ice || 0) + 1, dimension === "ROWS" ? 6 : 1); if (all > startIndex) reqs.push({ deleteDimension: { range: { sheetId: z.sheetId, dimension, startIndex, endIndex: all } } }); } });
  if (!reqs.length) return;
  await api("POST", ":batchUpdate", { requests: reqs });
  if (JSON.stringify(await read()) !== JSON.stringify(was)) throw { code: "plan", msg: `The "Block ${n} ..." tabs changed while the app removed their empty rows, so nothing was cleared. Your block is as it was. Delete the "Block ${n} ..." tabs, then try again.` };
}
async function nbMeta() {
  const m = await api("GET", "?fields=sheets.properties(sheetId,title)"), sh = (m.sheets || []).map(z => z.properties);
  const ns = sh.map(z => (String(z.title).match(/^Block (\d+) Log$/) || [])[1]).filter(Boolean).map(Number), last = ns.length ? Math.max(...ns) : 0;
  return { sh, last };
}
// U, V and W are worked out by the sheet, so a new formula there does not make a copied block "different" (it was archived twice)
const nbSame = (a, b, skip = i => i >= 20 && i <= 22) => { const f = v => JSON.stringify((v || []).map(r => { r = (r || []).map((c, i) => skip(i) ? "" : String(c ?? "")); while (r.length && r[r.length - 1] === "") r.pop(); return r; }).filter((r, i, all) => all.slice(i).some(z => z.length))); return f(a) === f(b); };
// what a new block empties, and the columns of it that the sheet works out
const NB_CMP = { Log: ["A5:AV700"], Program: ["A5:AM45", () => false], Daily: ["A6:BP177", i => i < 6 || i === 9 || i === 30 || i === 37 || i > 57 && i < 62], "Weekly Review": ["A7:BU31", i => ![54, 59, 64, 66, 67].includes(i)], Tape: ["A5:H200", i => i > 5] };
async function nbDiff(n) {   // the tab whose copy in "Block n" is not the same as the live tab
  const v = await getRanges(NB_ARCH.flatMap(t => [`'${t}'!${NB_CMP[t][0]}`, `'Block ${n} ${t}'!${NB_CMP[t][0]}`]), 20000);
  return NB_ARCH.find((t, k) => !nbSame(v[2 * k], v[2 * k + 1], NB_CMP[t][1]));
}
async function nbCheck() {
  nb.st = "busy"; nb.msg = ""; render();
  try {
    if (!(await flush()) || G_.queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." };
    const { sh, last } = await nbMeta();
    if (!sh.some(z => z.title === NB_TAB)) throw { code: "plan", msg: `There is no "${NB_TAB}" tab yet. Build a block above and ${tapWord()} Save to my sheet.` };
    const [v] = await getRanges([`'${NB_TAB}'!A1:I2000`]), plan = nbParse(v);
    if (!plan) throw { code: "plan", msg: `The app could not read the "${NB_TAB}" tab. Build the block again and save it.` };
    await nbReady(plan, last); nb.built = true;   // this tab holds only plans of the block builder (own or shared)
  } catch (e) { nb.st = ""; nb.plan = null; nb.msg = nbErr(e); }
  render();
}
/* Friend 21 Dec: an imported plan met a block with a logged set and stopped at "Finish it first". It now goes to this same
   card: the old block is copied to "Block N" tabs, checked, then cleared, and Archive and start is the confirm step. */
async function nbReady(plan, last) {
    const chk = planCheck(plan, true); if (chk.err) throw { code: "plan", msg: chk.err };
    let have = false;
    if (last) { const [live, old] = await getRanges(["Log!A5:AV700", `'Block ${last} Log'!A5:AV700`]); have = !blkDone(last) && nbSame(live, old) || blkRuns(live, old, last); }
    nb.plan = plan; nb.have = have; nb.n = have ? last : Math.max(last, lastBn()) + 1; nb.st = ""; nb.msg = (chk.warn || []).join(" ");
}
async function nbFromImport(plan, built) {
  nb.st = "busy"; nb.msg = ""; nb.date = nbFirstDay(); if (location.hash !== "#plan/build") { location.hash = "#plan/build"; await new Promise(r => setTimeout(r, 0)); } render();
  try { if (!(await flush()) || G_.queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." }; await nbReady(planClean(plan), (await nbMeta()).last); nb.built = !!built; G_.imp = null; }
  catch (e) { nb.st = ""; nb.plan = null; nb.msg = nbErr(e); }
  render(); const c = document.getElementById("nbcard"); if (c) c.scrollIntoView({ block: "start" });
}
async function nbGo() {
  const plan = nb.plan; if (!plan || nb.st === "busy") return;
  const de = nbDateErr(nb.date); if (de) { nb.msg = de; render(); return; }
  nb.st = "busy"; nb.msg = ""; render();
  let step = "check", written = false, pend = null, back = null;
  try {
    // a whole copy of the sheet in Drive before the largest write the app makes; a copy that fails does not stop the new block (Me > App says so)
    await flush().catch(() => false);
    try { await Promise.race([backupSheet(true), new Promise(ok => setTimeout(ok, 20000))]); } catch (_) {}
    if (!(await flush()) || G_.queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." };
    const { sh, last } = await nbMeta();
    let n = Math.max(last, lastBn()) + 1, have = false;   // lastBn: the number of a block whose tabs were deleted is not used again
    if (last) { const [live, old] = await getRanges(["Log!A5:AV700", `'Block ${last} Log'!A5:AV700`]); if (!blkDone(last) && nbSame(live, old) || blkRuns(live, old, last)) { have = true; n = last; } }
    const copy = t => sh.find(z => z.title === `Block ${n} ${t}`);
    if (!have || !NB_ARCH.every(copy) || await nbDiff(n)) {   // after a press that stopped halfway: new copies if one is missing or was changed since
      step = "archive";
      const ids = new Set(sh.map(z => z.sheetId)), reqs = [], tail = [];
      NB_ARCH.forEach((t, k) => { const src = sh.find(z => z.title === t); if (!src) return; let id; do { id = 100000000 + Math.floor(Math.random() * 1900000000); } while (ids.has(id)); ids.add(id);
        if (have && copy(t)) reqs.push({ updateSheetProperties: { properties: { sheetId: copy(t).sheetId, title: `Block ${n} ${t} (old ${id})` }, fields: "title" } });
        reqs.push({ duplicateSheet: { sourceSheetId: src.sheetId, insertSheetIndex: sh.length + k, newSheetId: id, newSheetName: `Block ${n} ${t}` } });
        tail.push({ copyPaste: { source: { sheetId: id }, destination: { sheetId: id }, pasteType: "PASTE_VALUES" } }); });
      await api("POST", ":batchUpdate", { requests: [...reqs, ...tail] });
    }
    try { await nbTrim(n); } catch (e) { if (e && e.code === "plan") throw e; }   // full-size copies are correct too, only larger
    const [tape] = await getRanges(["Tape!A5:H200"]);
    step = "write";
    const tr = tgtRow("Week 1 start"); if (!tr) throw { code: "plan", msg: 'The Targets tab has no "Week 1 start" row. Nothing was cleared.' };
    const tops = nbTops(), oldStart = isoOf(G_.start), extra = [
      { range: "Log!H5:T700", values: nbBlank(696, 13) }, { range: "Log!AD5:AV700", values: nbBlank(696, 19) },
      { range: `Log!A${ADD0}:F${ADDN}`, values: nbBlank(ADDN - ADD0 + 1, 6) }, { range: `Log!AA${ADD0}:AC${ADDN}`, values: nbBlank(ADDN - ADD0 + 1, 3) },
      { range: `Daily!G${D0}:I${DLAST}`, values: nbBlank(DLAST - D0 + 1, 3) }, { range: `Daily!K${D0}:AD${DLAST}`, values: nbBlank(DLAST - D0 + 1, 20) },
      { range: `Daily!AF${D0}:AK${DLAST}`, values: nbBlank(DLAST - D0 + 1, 6) }, { range: `Daily!AM${D0}:BF${DLAST}`, values: nbBlank(DLAST - D0 + 1, 20) }, { range: `Daily!BK${D0}:BP${DLAST}`, values: nbBlank(DLAST - D0 + 1, 6) },
      ...["BC", "BH", "BM", "BO", "BP"].map(c => ({ range: `'Weekly Review'!${c}7:${c}31`, values: nbBlank(25, 1) })),
      ...(tape && tape.length ? [["B", "B"], ["D", "F"]].map(([a, b]) => ({ range: `Tape!${a}5:${b}${tape.length + 4}`, values: nbBlank(tape.length, a === b ? 1 : 3) })) : []),   // the week and the site stay
      { range: `Targets!B${tr}`, values: [[nb.date]] }];
    // the new week 1 start and an empty Program, so that the plan writer works out days and dates for the new block
    const wdays = settings.wdaysNext || null, setDays = () => { if (wdays) { settings.wdays = wdays; settings.days = wdays.length; } };   // #305: days picked in an Intro replay mid-block
    const as = () => { const D = G_.D, t = D.targets[tr - 1], k = [D.prog, t[1]], days = { wdays: settings.wdays, days: settings.days };
      back = () => { [D.prog, t[1]] = k; for (const x in days) if (days[x] === undefined) delete settings[x]; else settings[x] = days[x]; back = null; digest(); nb.as = 0; };
      nb.as = 1; setDays(); t[1] = nb.date; D.prog = []; digest(); return back; };
    pend = { sid: settings.sheetId, n, built: !!nb.built, date: nb.date, at: isoOf(today0()), tops, oldStart, bw: [bwNow(), num(tgt("Start bodyweight"))], pd: plan.weeks[0].sessions.length, wdays };
    ls.set("gl.nbPending", pend);
    // just before the write, so that what was saved while the copies were made is not emptied. From here until the new block is read, this phone sends nothing (nb.wr): what is on its way arrives first
    const same = async () => { nb.wr = 1; await flush(); const bad = NB_ARCH.find(t => G_.queue.some(q => q.data.some(w => w.range.replace(/'/g, "").startsWith(t + "!")))) || await nbDiff(n);
      if (bad) throw { code: "plan", msg: `The copy in "Block ${n} ${bad}" is not the same as your ${bad}, so nothing was cleared. Your block is as it was. Another device may have saved something just now. Try again.` }; };
    await writePlan(plan, { force: true, built: nb.built, extra, as, last: same, done: () => { written = true; setDays(); nbFinish(pend); } });
    nb.st = "done"; nb.n = n; nb.plan = null; nb.msg = `Week 1 starts ${fmtDate(parseDay(nb.date))}. Your last block is in the "Block ${n} ..." tabs of your sheet.`;
    const pf = planFor(today0()); G_.week = pf && pf.week > 0 ? pf.week : 1; G_.day = pf && pf.week > 0 && pf.code ? pf.code : null;   // 21 Dec: day kept the old block's pick, Train said "No session here"
  } catch (e) {
    if (written) { nb.st = "done"; nb.plan = null; nb.msg = `The new block is in your sheet, but the app could not read it back. Open the app again when you are online.`; }
    else {
      if (back) back(); nb.st = "";
      // no answer (signal lost, Google busy): the write may be in the sheet. Ask the sheet now; with no signal, the next read settles it.
      const unsure = step === "write" && e && (e.code === "offline" || retryable(e)); let landed = null;
      if (unsure) try { if (pend) ls.set("gl.nbPending", pend); const [tg, lg] = await Promise.race([getRanges(["Targets!A1:B24", "Log!A5:R700"]), new Promise((_, no) => setTimeout(no, 6000))]); landed = nbSettle(tg, lg, true); } catch (_) {}   // false here = not in the sheet now; the note stays for the next full read, in case Google applies the write late
      else if (pend) ls.del("gl.nbPending");   // only a note this press wrote; a press that failed before the write leaves an earlier note for the next read
      if (landed) { nb.st = "done"; nb.plan = null; nb.msg = `The new block is in your sheet. Your last block is in the "Block ${(settings.lastBlock || {}).n} ..." tabs of your sheet.`; try { await loadAll(); } catch (_) {} }
      else nb.msg = unsure && landed === null ? "The connection dropped while the new block was written, so the app cannot tell yet if it is in your sheet. It checks the next time it reads your sheet. Do not start the block again before then."
        : step === "write" && !(e && e.code === "plan") ? "The copy tabs are made, but the new block was not written. Your block is as it was. Try again when you are online." : nbErr(e);
    }
  }
  nb.wr = ""; if (G_.queue.length) void flush();
  render();
}
/* ================= MACHINE CALIBRATION with a luggage scale =================
   Hook the scale to the handle, pull slowly in the line the handle moves, at the start of the rep, until the stack just lifts.
   Two readings (a light pin and a heavy pin) give the line: force = stack × ratio + offset. The ratio and offset go into the
   machine's Pulley and Start fields, so tonnage, equivalents and the strength score use the real load. The coach keeps using
   the number on the stack, so your progression does not change. */
function openCal(n) {
  const mp = machOf(n), two = /fly|pec|lateral|converging|press/i.test(n);
  let el = $("calsheet"); if (!el) { el = document.createElement("div"); el.id = "calsheet"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="calclose" aria-label="Close">✕</button><h2>Measure</h2><span></span></div><div class="sheetbody" data-calfor="${esc(n)}">
    <section class="card"><h2>${esc(nice(n))}</h2><p class="sub">The number on a stack is not the force at the handle. Levers, cams and pulleys change it. A luggage scale measures it in 2 minutes.</p>
    <ol class="calsteps"><li>Hook a luggage scale to one handle.</li><li>Put the pin on a light weight. Pull slowly, the way the handle moves, from the start position, until the stack just lifts. Note the reading.</li><li>Do it again with the pin on a heavy weight.</li></ol>
    <label class="calchk"><input type="checkbox" id="calTwo" ${two ? "checked" : ""}> Two handles that move together: I measured one, double it</label>
    <div class="calgrid"><span></span><span>On the stack</span><span>Scale kg</span>
      <b>Light</b><input inputmode="decimal" id="calP1" placeholder="e.g. 30"><input inputmode="decimal" id="calS1" placeholder="reading">
      <b>Heavy</b><input inputmode="decimal" id="calP2" placeholder="e.g. 93"><input inputmode="decimal" id="calS2" placeholder="reading"></div>
    <div id="calOut" class="nexttip">Enter at least one pin and reading.</div>
    <button type="button" class="btn full" data-act="calsave" style="margin-top:12px">Save</button>
    ${mp.cal === "scale" ? `<button type="button" class="btn alt full" data-act="calclear" data-hold="1" style="margin-top:10px">Hold to clear the measurement</button>` : ""}</section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
function calFit() {
  const p1 = num($("calP1").value), s1 = num($("calS1").value), p2 = num($("calP2").value), s2 = num($("calS2").value), k = $("calTwo").checked ? 2 : 1;
  if (!p1 || s1 == null) return null;
  let ratio, start;
  if (p2 && s2 != null && Math.abs(p2 - p1) >= 5) { ratio = (s2 - s1) / (p2 - p1); start = s1 - ratio * p1; } else { ratio = s1 / p1; start = 0; }
  ratio *= k; start *= k;
  if (!(ratio > 0.05 && ratio < 3)) return { bad: true };
  return { ratio: Math.round(ratio * 1000) / 1000, start: Math.round(start * 10) / 10 };
}
document.addEventListener("input", ev => {
  if (!ev.target.closest("#calsheet")) return;
  const f = calFit(), n = ev.target.closest("[data-calfor]").dataset.calfor, last = sessionsOf({ plain: n, week: 99, day: "D6" })[0], L = last ? num(last.load) : null;
  $("calOut").innerHTML = !f ? "Enter at least one pin and reading." : f.bad ? "Those numbers do not fit. Check the pin and the reading." :
    `Real load = stack × ${f.ratio}${f.start ? (f.start > 0 ? " + " : " − ") + fmtKg(Math.abs(f.start)) : ""} kg.${L ? ` Your last ${fmtKg(L)} kg on the stack is <b>${fmtKg(L * f.ratio + f.start)} kg</b> at the handles.` : ""}`;
});
document.addEventListener("change", ev => { if (ev.target.id === "calTwo") $("calP1")?.dispatchEvent(new Event("input", { bubbles: true })); });
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-cal],[data-act=calclose],[data-act=calsave],[data-act=calclear]"); if (!b) return;
  if (b.dataset.cal) { ev.stopPropagation(); return openCal(b.dataset.cal); }
  const n = b.closest("[data-calfor]")?.dataset.calfor;
  if (b.dataset.act === "calclose") return $("calsheet")?.classList.remove("on");
  if (b.dataset.act === "calclear") { saveMach(n, { 1: 1, 2: "", 7: "" }); }
  if (b.dataset.act === "calsave") { const f = calFit(); if (!f || f.bad) { $("calOut").textContent = "Enter a pin and a reading that fit."; return; } saveMach(n, { 1: f.ratio, 2: f.start || "", 7: "scale" }); }
  $("calsheet")?.classList.remove("on"); $("muscle")?.classList.remove("on"); render();
}, true);
return { exForm, exPhone, dayDeck, pbLine, dkMoveOpen, dkMoveTo, impClick, libClick, libHTML, machRowHTML, nbCheck, nbGo, openPlanEditor, pbBuild, pbClick, pbWeeks, peClick, pedClick, planFromTabs, sharePlan, useSharedPlan, viewBuilder, viewImport, pbPool, pbFits };
};
