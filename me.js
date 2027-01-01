/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (meApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_ME_V = "1.401.12";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_ME = G_ => {
"use strict";
const { can, everDone, sessN, awayL, gymUi, gymNow, $, ACCENTS, BASE_URL, CALM_F, CFG, COMP_LV, CV, CV_MODES, EXTRA_F, F, GENDERS, GOALS, IOS_HOME, LB, LOWFAT, ME_SECS, OB_ACT, QUICK_URL, SECS, SKINS, STRICT, TEEN_FOOD, TIERS, WEAR_HOW, WEAR_ONLY, ageNow, api, bakLine, bwNow, bwTxt, bwU, calAdvice, calmMode, coachCode, colIdx, colName, compBg, coreF, cvMode, cvOn, dailyIndexFor, dateForIndex, dayRows, dskCan, dval, enqueue, errSay, esc, featOn, flush, fmtDate, geoRead, getRanges, gyms, hShow, haptic, hiddenF, isOwnSheet, isPriv, isoOf, issuesHTML, kgText, kgToStLb, layoutRead, loggedSets, ls, maxWeek, mePage, mePhone, meTitle, myOwner, myRole, ngoalTxt, noAdvice, num, nutriApply, nutriAuto, parkCells, parked, planFor, prioCur, rarityPat, records, render, rirBias, saveSettings, settings, strictAuto, tapWord, tgt, today0, topGap, u18, wUnit, wtOpen } = G_;
const cvRow = () => `<div class="f" data-k="coach view lifter client sheet shared read only open"><label>Coach view<span class="u">Open a sheet a lifter shared with your Google account. You can read it but not change it.</span></label>${CV() ? `<button type="button" class="btn alt" data-act="cvexit">Back to my sheet</button>` : `<button type="button" class="btn alt" data-act="cvopen">Open a lifter's sheet</button>`}</div>`;
const parkedHere = () => parked().filter(it => it.sid === settings.sheetId);   // a change parked for another sheet is kept, and shown only when that sheet is open
function parkBody() {
  const p = parkedHere(); if (!p.length || CV() || G_.PRACTICE) return "";   // enqueue() keeps nothing in coach view or practice, so the list is not offered there
  return `<div class="f wide" data-k="parked changes refused skipped not saved google"><label>Parked changes<span class="u">${p.length === 1 ? "This change is" : `These ${p.length} changes are`} on this phone only, not in your sheet. Nothing is deleted until you ${tapWord()} Delete.</span></label>${p.map(it => `<div class="msg warn" style="margin-top:8px"><b>Made on ${esc(new Date(it.t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }))}.</b> Cells: ${esc(parkCells(it))}.${it.why ? ` ${it.own ? "" : "Google's answer: "}${esc(it.why)}` : ""}<br><button type="button" data-act="parksend" data-i="${esc(it.id)}">Send again</button> <button type="button" data-act="parkdel" data-i="${esc(it.id)}">Delete</button></div>`).join("")}</div>`;
}
const todayWeight = () => { const i = G_.D ? dailyIndexFor(today0()) : -1; return i >= 0 ? (G_.D.daily[i] || [])[8] || "" : ""; };
// Me › Weight today box: shown and typed in the person's unit ("12 st 4" for st), returned in kg
const bwIn = kg => { const k = num(kg); return k == null ? "" : wUnit() === "kg" ? String(kg) : wUnit() === "lb" ? String(Math.round(k / LB * 10) / 10) : (([a, b]) => `${a} st ${b}`)(kgToStLb(k)); };
/* BS90 sheet health check (Kyle 17 Dec 22:11 ✅). People edit their own sheets; one moved column makes the coach read the
   wrong numbers with no error. The check compares the header rows the app reads with template.json plus the columns the
   app adds later. It reads 6 header rows in ONE request. The fix only writes header labels into EMPTY header cells and
   asks the app to add missing app columns again; it never moves, clears or deletes anything the person typed. */
const HC_TABS = [["Log", 4], ["Daily", 5], ["Library", 4], ["Machines", 1], ["Program", 4], ["Weekly Review", 6]];
const HC_ADD = { Log: { AT: "Machine variant", AU: "Set variants (paused, closegrip ...)", AV: "Done at (first set)" }, Daily: { BL: "Hunger 1-5", BM: "Day marks (app)", BN: "Enjoyment (1-5, app)", BO: "Session ended (app)", BP: "Session minutes (app)" },
  Library: { I: "Calves - gastrocnemius", AH: "Lower back", AI: "Neck", AJ: "Hip flexors", AK: "Shins", AL: "Calves - soleus" }, "Weekly Review": { AF: "Sets: Calves - gastrocnemius", BQ: "Sets: Lower back", BR: "Sets: Neck", BS: "Sets: Hip flexors", BT: "Sets: Shins", BU: "Sets: Calves - soleus" } };
const hcNorm = v => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase();
async function hcExpect() {
  const tpl = await (await fetch("template.json?v=" + encodeURIComponent(CFG.version || ""))).json(), out = {};
  for (const [t, row] of HC_TABS) { const sh = tpl.sheets.find(z => z.properties.title === t), e = [];
    for (const d of sh ? sh.data || [] : []) (d.rowData || []).forEach((r, ri) => { if ((d.startRow || 0) + ri !== row - 1) return;
      (r.values || []).forEach((c, ci) => { const u = c && c.userEnteredValue; if (u && typeof u.stringValue === "string") e[(d.startColumn || 0) + ci] = u.stringValue; }); });
    for (const [c, v] of Object.entries(HC_ADD[t] || {})) e[colIdx(c)] = v;
    if (t === "Weekly Review") for (let i = colIdx("AR"); i <= colIdx("AX"); i++) delete e[i];   // anchor lift names change with each plan
    out[t] = e; }
  return out;
}
function hcCompare(exp, got) {   // got: {tab: [header row values] | null}; returns plain-words problems
  const bad = [];
  for (const [t, row] of HC_TABS) { const e = exp[t] || [], g = got[t];
    if (g === null) { bad.push({ t, msg: `The tab "${t}" is missing or renamed. The app needs it with this exact name.` }); continue; }
    e.forEach((want, i) => { if (!want) return; const have = (g || [])[i], c = colName(i);
      if (hcNorm(have) === hcNorm(want)) return;
      if (!hcNorm(have)) { bad.push({ t, c, row, want, fix: true, msg: `${t} ${c}${row} is empty. It should say "${want}".` }); return; }
      const at = (g || []).findIndex(v => hcNorm(v) === hcNorm(want));
      bad.push({ t, c, row, want, off: at >= 0 ? at - i : null, msg: at >= 0 ? `${t}: "${want}" is in column ${colName(at)}, but the app reads it from column ${c}. Move the column back, or undo the change in File > Version history.` : `${t} ${c}${row} says "${have}". The app expects "${want}" there. If you renamed it, change it back. If you added or moved a column, undo that change.` }); }); }
  // one added or deleted column shifts every header after it: say that once per tab, not once per column
  const out = [], shift = {};
  for (const b of bad) { if (b.off == null) { out.push(b); continue; } const k = b.t + "|" + b.off;
    if (shift[k]) { shift[k].n++; continue; } shift[k] = b; b.n = 1; out.push(b); }
  for (const b of out) if (b.n > 1) b.msg = `${b.t}: from column ${b.c} on, ${b.n} headers sit ${Math.abs(b.off)} column${Math.abs(b.off) > 1 ? "s" : ""} to the ${b.off > 0 ? "right" : "left"} of where the app reads them. A column was probably ${b.off > 0 ? "added" : "deleted"} near ${b.c}. Undo that change in File > Version history.`;
  return { bad: out, at: Date.now() };
}
async function sheetCheck() {
  if (G_.hcBusy) return; G_.hcBusy = true; render();
  try { const exp = await hcExpect(), got = {};
    let lay; try { lay = await layoutRead(); } catch (e) { G_.layoutP = null; lay = await layoutRead(); }
    const cols = Object.fromEntries((lay.sheets || []).map(z => [z.properties.title, z.properties.gridProperties?.columnCount || 26])), ask = HC_TABS.filter(([t]) => cols[t]);
    const vals = ask.length ? await getRanges(ask.map(([t, row]) => `'${t}'!A${row}:${colName(Math.min(exp[t].length, cols[t]) - 1)}${row}`)) : [];
    HC_TABS.forEach(([t]) => { const k = ask.findIndex(a => a[0] === t); got[t] = k < 0 ? null : ((vals[k] || [])[0] || []); });
    G_.hcRes = hcCompare(exp, got);
  } catch (e) { G_.hcRes = { err: e && e.code === "auth" ? "Sign in first, then check again." : "The check could not reach your sheet. Try again with signal.", bad: [] }; }
  G_.hcBusy = false; render();
}
async function sheetFix() {
  const fx = (G_.hcRes && G_.hcRes.bad || []).filter(b => b.fix); if (!fx.length) return;
  enqueue(fx.map(b => ({ range: `'${b.t}'!${b.c}${b.row}`, values: [[b.want]] })));
  for (const k of ["gl.grid48", "gl.grid65", "gl.grid66", "gl.grid68", "gl.eq5cols"]) { const g = ls.get(k, {}); delete g[settings.sheetId]; ls.set(k, g); }   // missing app columns are added again on the next load
  await flush(); G_.hcRes = null; await sheetCheck();
}
function hcBody() {
  const r = G_.hcRes, nf = r ? r.bad.filter(b => b.fix).length : 0;
  return `<div class="f wide" data-k="sheet check health columns moved renamed broken"><label>Check my sheet<span class="u">Compares the header rows the app reads with the layout it expects. It changes nothing unless you ${tapWord()} Fix.</span></label><button class="btn alt" type="button" data-act="sheetchk"${G_.hcBusy ? " disabled" : ""}>${G_.hcBusy ? "Checking…" : "Check now"}</button></div>
    ${r && r.err ? `<p class="sub">${esc(r.err)}</p>` : ""}
    ${r && !r.err ? (r.bad.length ? `<ul class="hclist">${r.bad.map(b => `<li>${esc(b.msg)}</li>`).join("")}</ul>${nf ? `<button class="btn" type="button" data-act="sheetfix">Fix ${nf} empty header${nf > 1 ? "s" : ""}</button><p class="sub">Fix only fills empty header cells. It does not move or clear anything you typed.</p>` : ""}` : `<p class="sub">Every column the app reads is where it should be.</p>`) : ""}`;
}
function gymRows() {
  if (!G_.geoSt) geoRead();
  const mapUrl = p => "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lon;
  const loc = G_.geoSt === "on" ? ["On", "The app reads it only while it is open.", ""] : G_.geoSt === "blocked" ? ["Blocked", G_.meOS === "iphone" ? "Your browser blocks it. Open Settings › Apps › Safari › Location, choose Ask or Allow, then tap Try again." : `Your browser blocks it. ${tapWord(1)} the icon left of the address, open Permissions, allow Location, then ${tapWord()} Try again.`, "Try again"] : G_.geoSt === "none" ? ["Not available", "This browser has no location.", ""] : ["Off", "Turn it on and the app notices when you train somewhere new.", "Turn on"];
  const msg = G_.gymMsg; G_.gymMsg = "";
  const ui = gymUi, now = gymNow(), all = gyms(), gs = all.filter(g => g.id !== ui.drop), main = g => g.id === settings.gymMain, op = ui.open ?? (now && now.id);
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, tile = (act, g, d, t, cls = "", say = "") => `<button type="button" class="gmt${cls}" data-act="${act}" data-id="${esc(g.id)}"${say ? ` aria-label="${esc(say)}"` : ""}>${ic(d)}<span>${t}</span></button>`;
  const PIN = '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', MAP = '<path d="m3 6 6-2.5 6 2.5 6-2.5v14L15 20l-6-2.5L3 20z"/><path d="M9 3.5v14M15 6v14"/>', STAR = '<path d="m12 3 2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z"/>', BIN = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>';
  const left = g => { const u = g === now && (settings.gymAt || {}).id === g.id && settings.gymAt.until, n = u ? Math.round((new Date(u + "T00:00") - today0()) / 864e5) : -1; return n > 0 ? `${n} day${n > 1 ? "s" : ""} left` : n === 0 ? "Last day" : ""; };
  const row = g => { const on = g.id === op, p = (g.pts || []).at(-1), nt = g.nt && (g.nt.s || g.nt.n) ? `${"★".repeat(g.nt.s || 0)} ${esc((g.nt.n || "").slice(0, 60))}`.trim() : "";
    return `<div class="f wide gymrow${on ? " on" : ""}" data-k="gym ${esc(g.name.toLowerCase())}"><button type="button" class="gmb" data-act="gymopen" data-id="${esc(g.id)}" aria-expanded="${on}"><b>${esc(g.name)}</b>${main(g) ? ` <em class="rk">Main</em>` : ""}${g === now ? ` <em class="rk gmh">You are here</em>` : ""}</button>${!on ? "" : `<div class="gmd"><span class="u">${[left(g), p ? nt || "Place saved" : nt, p ? "" : "No place saved: the app cannot notice when you are here"].filter(Boolean).join("<br>")}</span>${ui.ask
      ? `<div class="gmq" role="group" aria-label="Delete ${esc(g.name)}?"><p><b>Delete ${esc(g.name)}?</b> Its place, kit, swaps and notes go. The sets you logged there stay.</p><div><button type="button" class="btn alt" data-act="gymkeep">Keep it</button><button type="button" class="btn gmx" data-act="gymdelgo" data-id="${esc(g.id)}">Delete gym</button></div></div>`
      : `<div class="gmts">${tile("gymhere", g, PIN, g === now ? "Here" : "I am here", g === now ? " here" : "")}${p ? `<a class="gmt" href="${mapUrl(p)}" target="_blank" rel="noopener" aria-label="Show ${esc(g.name)} on the map">${ic(MAP)}<span>Map</span></a>` : ""}${main(g) ? `<div class="gmt main">${ic(STAR)}<span>Main</span></div>` : tile("gymmain", g, STAR, "Make main")}${main(g) && gs.length > 1 ? "" : tile("gymdel", g, BIN, "Delete", "", "Delete " + g.name)}</div>`}</div>`}</div>`; };
  return (msg ? `<p class="sub gymmsg" role="status">${esc(msg)}</p>` : "") + `<div class="f wide gmloc" data-k="location gps find gym allow deny permission"><label>Location${loc[2] ? ` <em class="rk">${loc[0]}</em>` : ""}<span class="u">${loc[1]}</span></label>${loc[2] ? `<button class="btn alt" type="button" data-act="gymloc">${loc[2]}</button>` : `<em class="rk${G_.geoSt === "on" ? " gmh" : ""}">${loc[0]}</em>`}</div><h3 class="gmhd">Your gyms</h3>` +
    (gs.length ? gs.map(row).join("") : `<p class="sub">No gym yet. The app asks at the start of your next session.</p>`) +
    `<div class="f wide gmadd" data-k="gym add new name"><input id="meGym" type="text" class="txt" maxlength="40" placeholder="Add a gym" aria-label="Name of a new gym" value="${esc($("meGym")?.value || "")}"><button class="btn alt" type="button" data-act="gymaddme">Add</button></div><div class="f wide gmloc" data-k="gym notes stars pass qr home kit plates retest"><label>Gym and coach tools<span class="u">Notes and stars, entry pass, home gym, plates for 12 weeks, retest day</span></label><button class="btn alt" type="button" data-cg="me">Open</button></div>`;
}
/* RW80 (Kyle 19 Dec): a profile card at the top of You. No level: the app has none. Three counts and the block week. */
function meCard() {
  if (!G_.D || !G_.rows.length) return "";
  const sessions = sessN(everDone()), bests = records().filter(r => r.kind === "best").length;
  const fullW = w => ["D1", "D2", "D3", "D4", "D5", "D6"].filter(d => dayRows(w, d).length).every(d => dayRows(w, d).every(x => loggedSets(x) > 0 && loggedSets(x) >= x.sets)) && (dayRows(w, "D1").length > 0 || awayL().some(p => w >= p.w && w <= p.f)), any = w => G_.rows.some(x => x.week === w);
  const cur = (planFor(today0()) || {}).week || 0, mw = maxWeek(); let run = 0; for (let w = any(cur) && fullW(cur) ? cur : cur - 1; w >= 1 && fullW(w); w--) if (any(w)) run++;   // a holiday week has no rows: it neither counts nor ends the run (awayL)
  const nm = settings.name || "You", since = new Date(Math.min(dateForIndex(0), ...(G_.D.hist || []).map(b => +new Date(b.start + "T00:00:00")).filter(Boolean))).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return `<section class="card mecard" id="mecard"><div class="mct"><i class="mca" aria-hidden="true">${esc(nm[0].toUpperCase())}</i><div><h2>${esc(nm)}</h2><div class="sub">Training with Gym Nut since ${esc(since)}</div></div></div>
    <div class="kpis"><div class="kpi"><div class="v">${sessions}</div><div class="l">Sessions</div></div><div class="kpi"><div class="v">${run}</div><div class="l">Full weeks in a row</div></div><div class="kpi"><div class="v">${bests}</div><div class="l">Bests this block</div></div></div>
    ${cur >= 1 && mw >= 1 ? `<div class="mcb"><span>This block</span><i><b style="width:${Math.round(Math.min(1, cur / mw) * 100)}%"></b></i><span>${cur > mw ? "Finished" : `Week ${cur} of ${mw}`}</span></div>` : ""}</section>`;
}
/* NX5 A (Kyle 21 Dec 13:02: "settings way too cluttered ... long scrolls"). On the phone, Me opens as a short list in four
   groups; each row opens its own page (#me/<id>) with a back arrow. Search still looks through every setting. The PC keeps
   its side bar, which already shows one group at a time. */
const ME_GROUPS = [["Your training", ["profile", "targets", "fields", "gyms", "logq"]], ["App", ["look", "access", "wear", "quick", "extra"]], ["Help and news", ["practice", "patch", "coachlog", "demos", "friends"]], ["Data and account", ["share", "import", "sheetchk", "app"]]];
let meSubs = {};
const ME_THEME = [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]];
const meSec = (id, sub, body) => (meSubs[id] = sub, "") + `<details class="sec msec" id="ms-${id}" data-ms="${id}"${G_.meOpen.has(id) ? " open" : ""}><summary><div><h2>${(ME_SECS.find(x => x[0] === id) || [, id])[1]}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div><i class="chev" aria-hidden="true"></i></summary><div class="secbody">${body}</div></details>`;
const how = (steps, label = "How") => `<details class="how"><summary>${label}</summary><ol>${steps.map(t => `<li>${t}</li>`).join("")}</ol></details>`;
const chipsRow = (set, opts, cur) => `<div class="chips eq" style="--n:${opts.length}" data-set="${set}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
/* GC16 coach patch notes (Kyle 17 Dec 22:11 ✅): a plain list of coach rule changes in Me > Coach changes, with a dot
   until opened. Kyle's condition: a person sees a note only when the change touches their goals or something they track.
   Tags: a goal code (muscle, strength, fatloss, fitness, cardio, health, sport, mobility), "all", or a tracked thing:
   "nutri" (calories worked out by the app), "ready" (Readiness logged in the last 28 days), "cplan" (a cardio plan runs). */
const COACH_NOTES = [   // [version, date, tags, note]: newest first; plain complete sentences (Kyle's text rule)
  ["1.143.0", "2026-12-17", ["all"], "The \"Not up to it today?\" row at the bottom of the Today card has three choices. A blocked nose keeps training with 2 or more reps in reserve. Fever or aches stop training, then 3 easier sessions follow. Just run down turns on the low-priority day."],
  ["1.138.0", "2026-12-17", ["cardio", "fitness", "sport", "cplan"], "Heavy leg training in the 48 hours before a long run, a test or an event now shows a note on the cardio plan."],
  ["1.137.0", "2026-12-17", ["muscle"], "Five more muscles are counted: lower back, neck, hip flexors, shins and the soleus calf muscle."],
  ["1.134.0", "2026-12-17", ["muscle"], "Muscle credits per exercise now follow growth and muscle activity research. Hard-set counts for some muscles changed, for example upper back and lats went up and adductors went down."],
  ["1.125.0", "2026-12-16", ["all"], "The first exercise for each muscle group now gets a full warm-up ramp. Later exercises for the same muscles get a short one."],
  ["1.116.0", "2026-12-16", ["cardio", "fitness", "health", "cplan"], "Cardio goals now start a weekly plan that builds the minutes week by week, with a test every few weeks."],
  ["1.115.0", "2026-12-16", ["all"], "On assisted machines, less help now counts as progress. The coach suggests less help when you are stronger."],
  ["1.107.0", "2026-12-16", ["muscle", "strength"], "A strength set (1 to 3 heavy reps) now counts as part of a hard set: 0.15 for each rep, at most half a set."]
];
const verNum = v => String(v).split(".").reduce((a, x) => a * 1000 + (parseInt(x) || 0), 0);
const patchLoad = () => G_.PATCH_NOTES.length || patchLoad.p || (patchLoad.p = fetch("patch-notes.json").then(r => r.json()).then(a => { G_.PATCH_NOTES = a; if (G_.route === "me") render(); }, () => { patchLoad.p = null; }));
// Kyle 19 Dec 14:52: the Summary groups the notes by what a user does. Rewrite it at each release that adds a user-visible note.
const PATCH_SUM = [
  "Today: your day as a timeline with a count in each box, a short guide on each page that the ? button shows again, and Paste stats, with a prompt to copy into Whoop or another watch app.",
  "Train: your finish time, Remove a set and Add a set, a Plan done bar with a coach pick after your last set, pick your training type, such as Muscle, Strength or Cardio, by holding the Train tab on a phone or from the bar on a computer, a rest timer with +15 and -15 s, Retry on a set that did not save, and the research behind each exercise and each coach line.",
  "Progress: hard sets per muscle this week, your records in one strip, and 14 review cards on your week.",
  "Plan: your days as cards that you hold to move, and plans for Sport and Mobility goals.",
  "Setup: pick your training style and whether to add cardio; it asks your birth date, so your age stays right; your week is built from the muscles you rank first, a computer asks the same questions, and you can start from an Excel file.",
  "Feedback: speak a note instead of typing it.",
  "Your data: the app opens only the sheet you pick, backs it up each week, and can export or delete all of it."
];
let pnShort = false;
// the line under the title says what is shown: the summary's own count while it is open (Kyle 19 Dec 15:01)
const patchSub = () => (patchLoad(), 0) || pnShort ? `${patchSum().length} summary notes` : (nw => nw ? `<span class="cndot" aria-hidden="true"></span>${nw} new` : "What changed in the app")(patchNew());
// Kyle 19 Dec 14:56: the summary should feel built on the tap: the notes fold away, a short placeholder pulses, then the lines come in one by one
function pnClick(ev) { const b = ev.target.closest("[data-act=pnshort]"), el = b && b.closest(".pnotes"); if (!el) return; pnShort = !pnShort; const sub = document.querySelector("[data-ms=patch] > summary .sub"); if (sub) sub.innerHTML = patchSub();
  if (!pnShort || G_.reduceMotion || !el.animate) { el.outerHTML = patchBody(); return; }
  b.disabled = true; el.querySelectorAll(".pnday").forEach((d, k) => d.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-10px) scaleY(.5)" }], { duration: 240, delay: Math.min(k, 6) * 25, easing: "ease-in", fill: "forwards" }));
  setTimeout(() => { el.innerHTML = `<div class="pnwait" aria-label="Summary">${"<i></i>".repeat(3)}</div>`;
    setTimeout(() => { el.outerHTML = patchBody(); document.querySelectorAll(".pnsum li").forEach((li, k) => li.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: k * 130, easing: "ease-out", fill: "backwards" })); }, 520); }, 300);
}
/* SG6 (Kyle 20 Dec): notes about wearable features show only to people who picked a wearable (Me › Wearable) */
const WEAR_NOTE = /Paste stats|Whoop|\bHRV\b|\bstrain\b/i;
// #726: under 18, or with Hide weight and calories on, no note on weight, food or alcohol
const CALM_NOTE = /calorie|kcal|weigh-in|weigh yourself|weigh(ed|ing) in|body ?weight|weight target|weight chart|weight and tape|\bBMI\b|caffeine|creatine|alcohol|\bfat\b|\bfood\b|height and weight|weight class|body measure|body photo|\btape\b/i;
const patchList = () => G_.PATCH_NOTES.filter(n => !(!can("wearable") && WEAR_NOTE.test(n[2])) && !((u18() || calmMode()) && CALM_NOTE.test(n[2])));
const patchSum = () => can("wearable") ? PATCH_SUM : PATCH_SUM.map(t => WEAR_NOTE.test(t) ? t.replace(/,? and Paste stats[^.]*\./, ".").replace(/, your day/, " and your day") : t).filter(t => !WEAR_NOTE.test(t));
const patchNew = () => patchList().filter(n => verNum(n[0]) > verNum(ls.get("gl.patchSeen", "0"))).length;
function patchBody() {
  const days = []; for (const n of patchList()) { const d = days[days.length - 1]; if (d && d[0] === n[1]) d[1].push(n); else days.push([n[1], [n]]); }
  const seen = verNum(ls.get("gl.patchSeen", "0"));
  return `<div class="pnotes" data-k="patch notes updates new changes what's new version"><button type="button" class="linkbtn pnsw" data-act="pnshort">${pnShort ? `Show all ${patchList().length} notes` : "Summary"}</button>${pnShort ? `<ul class="pnsum">${patchSum().map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : days.map(([d, ns]) => `<div class="pnday"><h3>${esc(new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }))}</h3><ul>${ns.map(n => `<li${verNum(n[0]) > seen ? ` class="pnnew"` : ""}>${esc(n[2])}</li>`).join("")}</ul></div>`).join("")}</div>`;
}
function myCoachNotes() {
  const gs = settings.goals || [], has = t => t === "all" || gs.includes(t) || (t === "nutri" && nutriAuto()) || (t === "cplan" && !!settings.cplan)
    || (t === "ready" && (() => { const i = dailyIndexFor(today0()); for (let k = i; k > i - 28 && k >= 0; k--) if (dval(k, "AZ") !== "") return true; return false; })());
  return COACH_NOTES.filter(n => n[2].some(has));
}
function meBody() {
  meSubs = {};
  // a link such as #me/wear opens its section once when you arrive; a later redraw (Refresh, weight saved) keeps what you opened
  if (ME_SECS.some(x => x[0] === G_.subRoute) && G_.meSubDone !== G_.subRoute) { G_.meSubDone = G_.subRoute; if (!G_.meOpen.has(G_.subRoute)) { G_.meOpen = new Set([G_.subRoute]); ls.set("gl.meOpen", [G_.subRoute]); } }
  const email = ls.get("gl.email", "");
  const src = settings.source, wh = WEAR_HOW[src], hid = (settings.hideF || []).filter(c => !coreF(c)).length, skin = (SKINS[settings.skin || "nut"] || ["Nut"])[0];
  let h = meSec("profile", [calmMode() || u18() || !bwNow() ? "" : bwTxt(bwNow()), (GOALS.find(g => g[0] === (settings.goals || [])[0]) || [])[1]].filter(Boolean).join(" · ") || "Name, body, goals", `
    <div class="f" data-k="name"><label for="pName">Name</label><input id="pName" type="text" class="txt" data-set="name" maxlength="60" autocomplete="name" value="${esc(settings.name)}"></div>
    <div class="f" data-k="height tall"><label for="pH">Height<span class="u">${settings.units?.h === "ftin" ? "ft and in" : "cm"}</span></label><input id="pH" inputmode="${settings.units?.h === "ftin" ? "text" : "numeric"}" data-set="height" value="${esc(hShow())}"></div>
    <div class="f" data-k="age years old birthday birth date"><label for="pAge">Birth date<span class="u">${ageNow() ? "age " + ageNow() : ""}</span></label><input id="pAge" type="date" data-set="dob" value="${esc(settings.dob || "")}" max="${isoOf(today0())}"></div>
    ${calmMode() && !wtOpen() ? "" : `<div class="f wide" data-k="units weight kg lb pounds stone stones"><label>Weight unit<span class="u">${wUnit() === "lb" ? "Body weight, and the loads on Train. A machine set to kg stays in kg." : "Body weight on every page. Loads on Train stay in the unit of each machine."}</span></label><div class="chips eq" style="--n:3">${[["kg", "kg"], ["lb", "lb"], ["st", "st and lb"]].map(([v, l]) => `<button type="button" data-act="wunit" data-v="${v}" class="${wUnit() === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`}
    ${calmMode() && !wtOpen() ? "" : `<div class="f" data-k="bodyweight weight scale"><label for="pW">Weight today<span class="u">${wUnit() === "st" ? "st and lb" : bwU()} · goes in today's log</span></label><input id="pW" inputmode="${wUnit() === "st" ? "text" : "decimal"}" data-act="bwnow" value="${esc(bwIn(todayWeight()))}" placeholder="${esc(bwIn(bwNow()) || "–")}"></div>
    <div class="f" data-k="bodyweight weight average"><label>7-day average<span class="u">${wUnit() === "st" ? "st and lb" : bwU()}</span></label><div class="ro">${esc(wUnit() === "kg" ? (bwNow() || tgt("Current bodyweight") || "–") : (k => k == null ? "–" : bwTxt(k))(num(bwNow() || tgt("Current bodyweight"))))}</div></div>`}
    ${profileRows()}
    <div class="f wide" data-k="coach strictness careful standard push reps in reserve effort how hard"><label>How hard the coach pushes<span class="u">Careful plans 1 more rep in reserve on every set. Push plans 1 fewer, but ${u18() ? "every lift stays" : "heavy squat, bench and deadlift stay"} at 1 or more. The research shows Push adds at most a little muscle, no strength, and more tiredness. Auto picks from your first goal: ${STRICT[strictAuto()][0]} now.</span></label>${chipsRow("strict", [["", "Auto"], ["careful", "Careful"], ["std", "Standard"], ["push", "Push"]], settings.strict || "")}</div>
    <div class="f wide" data-k="day ends midnight late night session after midnight"><label>Your training day ends at<span class="u">A set logged before this hour counts for the day before. Use it if you train late at night.</span></label>${chipsRow("dayEnd", [["", "Midnight"], ["1", "1 AM"], ["2", "2 AM"], ["3", "3 AM"], ["4", "4 AM"]], settings.dayEnd || "")}</div>`);
  const auto = nutriAuto(), np = auto ? nutriApply() : null;
  h += meSec("targets", calmMode() || u18() ? "Protein, block start" : num(tgt("Calorie target, now")) ? num(tgt("Calorie target, now")).toLocaleString("en-GB") + " kcal" + (num(tgt("Protein target")) ? " · " + esc(tgt("Protein target")) + " g" : "") : "Calories, macros", `
    ${calmRow()}
    ${calmMode() ? `<div class="f" data-k="protein"><label>Protein<span class="u">g a day, from food.${u18() ? " " + TEEN_FOOD : ""}</span></label><div class="ro">${esc(tgt("Protein target") || "–")}</div></div>` : `<div class="f wide" data-needs="body" data-k="calories macros auto worked out manual"><label>Calories and macros<span class="u">${auto ? "Worked out from your body, activity, training and goals. Changes when they change." : "You set calories. Protein and fat follow your body weight."}</span></label>${chipsRow("nutri", [["auto", "Work them out for me"], ["", "I set them"]], auto ? "auto" : "")}</div>
    <div class="f wide" data-needs="body" data-col="tcal" data-k="calories kcal diet"><label>Calories<span class="u">${noAdvice() ? "kcal a day" : "kcal a day · change when the advice says"}</span></label><div class="row"><button class="step" type="button" data-act="cal-" aria-label="Less">−</button><span class="ro" id="calV" style="flex:1">${esc(tgt("Calorie target, now") || "–")}</span><button class="step" type="button" data-act="cal+" aria-label="More">+</button></div><div class="fx">${esc(kgText(calAdvice()))}</div></div>
    ${auto ? `<div class="f wide" data-needs="body" data-k="fat share percent carbs more carbohydrate macros split"><label>Fat share<span class="u">Part of your calories from fat. Less fat means more carbs. 25% is the app's lowest setting. No study has shown a training gain from going lower.</span></label>${chipsRow("fatPct", [["", "Auto"], ["25", "25%"], ["30", "30%"], ["35", "35%"]], settings.fatPct || "")}</div>` : ""}
    <div class="g3" data-needs="body" data-k="macros protein fat carbs carbohydrate"><div><span>Protein g</span><b>${esc(tgt("Protein target") || "–")}</b></div><div><span>Fat g</span><b>${esc(tgt("Fat target") || "–")}</b></div><div><span>Carbs g</span><b>${esc(tgt("Carbohydrate target") || "–")}</b></div></div>
    ${np ? how([...(np.kit ? ["Your calories come from Gym Nut Kitchen. " + (np.mw || np.hp ? "They stay at maintenance for now, so − and + do nothing." : "− and + change them in both apps.")] : [`Resting burn ${np.rmr} kcal (${np.eq}${np.ageSet ? "" : ", age taken as 30 until you add it"}).${np.u18 ? " This formula is made for adults, and the research gives none for under-18s." : ""}`, `× ${np.act[3]} for ${np.act[1].toLowerCase()}, + ${np.train} kcal a day for training${np.cardio ? ` + ${np.cardio} kcal a day for the cardio you logged (28-day mean)` : ""}${np.seed14 ? ", raised to 1.4 × resting burn, the lowest start the research gives for people who train" : ""} = maintenance about ${np.maint} kcal.`, (() => { const e = 0.15 * np.rmr * np.act[3], r = v => Math.round(v / 50) * 50; return `For one person the resting burn equations can be about 15% too high or too low. That puts your real maintenance between about ${r(np.maint - e)} and ${r(np.maint + e)} kcal.`; })(), np.teen ? `${TEEN_FOOD} Your target is ${np.kcal} kcal.` : `${np.hp ? ngoalTxt(np) : np.race ? "Maintenance until your race on " + fmtDate(new Date(np.race + "T00:00:00")) + ": no deficit in the taper and race week, then back to your goal" : np.mw ? "Maintenance week until " + settings.maintWk.to + ", then back to your goal" : ngoalTxt(np)}${np.off && !np.mw ? `, ${np.off > 0 ? "+" : ""}${np.off} kcal ${settings.adjV ? "from your own changes" : "to keep the target you set with − and +"}` : ""}${np.low ? ` would give ${np.want} kcal. The lowest target the app sets is ${np.kcal} kcal, so your target is ${np.kcal} kcal` : ""}.${LOWFAT(np)}`]), `Protein ${np.pPer} g per kg${np.u18 ? ", the top of the 1.2-1.6 g range for under-18s, from food" : ""}${np.heavy ? " (worked out from the weight for BMI 27.5 at your height)" : ""}. Fat ${np.fPer} g per kg. Carbs fill the rest.`, ...np.kit ? [] : ["This is a start point. From week 3 the advice above checks it against your weight trend."]], "How it is worked out") : (auto ? `<p class="sub">Add your height and weight in Profile to work these out.</p>` : "")}
    <div class="f" data-needs="body" data-k="caffeine coffee pre workout"><label>Caffeine before training<span class="u">mg</span></label><div class="ro">${esc(tgt("Caffeine dose") || "–")}</div></div>`}
    <div class="f" data-k="block date monday week start"><label for="pStart">Week 1 start<span class="u">A Monday. Move it if you miss days.</span></label><input id="pStart" type="date" data-act="start" value="${esc(tgt("Week 1 start"))}"></div>`);
  h += meSec("look", `${esc(skin)} · ${esc((settings.theme || "auto")[0].toUpperCase() + (settings.theme || "auto").slice(1))}`, `
    <div class="f wide" data-k="dark mode light mode night"><label>Light or dark<span class="u">Auto follows your phone.</span></label>${chipsRow("theme", ME_THEME, settings.theme || "auto")}</div>
    ${themeRow()}${dskCan() ? `
    <div class="f wide" data-k="desktop website layout phone layout computer pc"><label>Layout on this computer<span class="u">Website uses the side bar and wide pages. Phone shows the app as it looks on a phone. This only changes this computer.</span></label><div class="chips eq" style="--n:2">${[["0", "Website"], ["1", "Phone"]].map(([v, l]) => `<button type="button" data-act="phonelay" data-v="${v}" class="${String(+!!ls.get("gl.phonelay", false)) === v ? "on" : ""}">${l}</button>`).join("")}</div></div>` : ""}`);
  h += meSec("access", accSub(), accRows()) + (G_.exApi ? G_.exApi.me(meSec) : meSec("extra", "", "…") + meSec("logq", "", "…"));
  h += meSec("gyms", gyms().length ? gyms().length + (gyms().length === 1 ? " gym" : " gyms") + " · kept in your sheet" : "None yet", gymRows());
  h += meSec("wear", esc(src === "Other" && settings.sourceName ? settings.sourceName : src || "Not set"), `
    <div class="f wide" data-k="whoop garmin fitbit apple watch device tracker"><label>Your wearable${src === "None" ? `<span class="u">Recovery and sleep-stage fields are hidden on Today.</span>` : ""}</label><div class="chips" data-set="source">${WEAR_SRC.map(v => `<button type="button" data-v="${v}" class="${src === v ? "on" : ""}">${v}</button>`).join("")}</div></div>
    ${wh ? `<div class="f" data-needs="wearable" data-k="import sync zip export ${esc(src)} sleep recovery"><label>Import ${esc(src)} data<span class="u">Fills ${esc(wh.fills)}. Keeps what you typed.</span></label><label class="btn alt">Choose zip<input id="whoopFile" type="file" accept=".zip,.csv,.json" hidden></label>
      <div class="fx">${how(wh.get, "How to get the zip")}</div><div class="fx" id="whoopStatus">${esc(G_.whoopMsg)}</div></div>`
    : src && src !== "None" ? `<div class="f" data-needs="wearable" data-k="import sync csv export file ${esc(src)} sleep hrv steps"><label>Import a data file<span class="u">Any CSV or zip export. The app finds the date, sleep, HRV, resting heart rate and steps columns. Keeps what you typed.</span></label><label class="btn alt">Choose file<input id="whoopFile" type="file" accept=".zip,.csv,.tsv,.txt,.json" hidden></label>
      <div class="fx" id="whoopStatus">${esc(G_.whoopMsg)}</div></div>` : !src ? `<p class="sub mrow">Pick yours to see how to import its data.</p>` : ""}
    ${src && src !== "None" ? `<div class="f" data-needs="wearable" data-k="new device changed wearable watch ring strap baseline normal"><label>New device?<span class="u">${settings.wearSince ? `Your HRV and resting heart rate normal starts again from ${esc(settings.wearSince)}. It takes about 3 weeks.` : "Devices measure in different ways. Tap this on the day you change, and your HRV and resting heart rate normal starts again."}</span></label>${settings.wearSince ? `<button type="button" class="btn alt" data-rec="wearnew" data-v="0">Undo</button>` : `<button type="button" class="btn alt" data-rec="wearnew" data-v="1">I changed my device today</button>`}</div>` : ""}`);
  h += meSec("demos", myRole() === "admin" ? "Admin" : myRole() === "coach" ? "Coach · " + esc(myOwner()) : coachCode(settings.coach) ? "Coach " + esc(coachCode(settings.coach)) : "Coach code", demoRows() + cvRow());
  h += meSec("import", "Bring data in, take it out", histRow() + `
    <div class="f" data-k="delete my data remove account erase gdpr"><label>Delete my Gym Nut data<span class="u">Downloads an export first, then deletes the tabs App settings, Gyms and Cards from your sheet, ends the app's access to your Google account and clears this phone. Your training sheet, with all its other tabs, stays in your Google Drive.</span></label><button type="button" class="btn alt" data-act="deleteall">Delete</button></div>
    <div class="f" data-k="export everything download all data zip backup strong hevy"><label>Export everything<span class="u">One zip file: your sets in the Strong CSV format (Hevy and others import it), your daily data, and every setting and note kept on this phone.</span></label><button type="button" class="btn alt" data-act="exportall">Export</button></div>
    <div class="f" data-k="export csv download daily data backup"><label>Export your daily data<span class="u">One CSV file, a row a day. It opens in any spreadsheet, and this app can read it back.</span></label><button type="button" class="btn alt" data-act="dailycsv">Download CSV</button></div>`);   // NX5 A: export and delete moved here from Wearable
  h += meSec("share", isPriv() ? "Private profile on" : "Private profile off", `<div class="f wide" data-k="private profile privacy hide friends name share"><label>Private profile<span class="u">${u18() ? "Under 18, this stays on." : "On by default."} When it is on, your name is left off the Gym Nut links and pictures you share. A Google Sheet you share can still show your Google account name. Gym Nut has no friend lists, feeds or search, so nobody can find you in the app.</span></label>${u18() ? "" : chipsRow("priv", [["on", "On"], ["off", "Off"]], isPriv() ? "on" : "off")}</div>
    <div class="f" data-k="invite friend link starter plan"><label>Invite a friend<span class="u">A link to Gym Nut with your plan as their starter plan. It holds the plan only, with no name, loads or history.</span></label><button type="button" class="btn alt" data-act="frinvite">Invite</button></div>
    <div class="f" data-k="shout-out shoutout huge lift friend card congratulate"><label>Send a shout-out<span class="u">A "Huge lift" picture for a friend, sent with your phone's share menu.</span></label><button type="button" class="btn alt" data-act="frshout">Make one</button></div>`);
  h += friendFeedbackSec();
  h += meSec("quick", "Log a set from your home screen", quickRows());
  h += meSec("fields", hid ? hid + " hidden" : "All shown", `<div class="mrow" data-k="check-in check in daily fields hide show today complete"><h3>Day complete needs</h3><div class="chips eq" style="--n:2"><button type="button" data-act="daycore" data-v="0" class="${settings.dayCore ? "" : "on"}">Every field shown</button><button type="button" data-act="daycore" data-v="1" class="${settings.dayCore ? "on" : ""}">Core only</button></div><p class="sub">${calmMode() ? "Core: session, sleep and protein. Weight, calories and the other food boxes are hidden by Hide weight and calories." : "Core: session, weight, sleep, calories and protein."} Turn off what you never track.</p><p class="sub">Always on: hours of sleep, readiness, soreness${calmMode() ? "" : ", protein"} and stress. You can skip them on any day.</p><p class="sub">Fields with a note in brackets are extras. Track them if you like them: the coach does not use them, and an import still saves them when they are off.</p>${SECS.map(([k, title]) => `<h3>${title}</h3><div class="chips ftog">${F[k].filter(f => f.length > 1 && !coreF(f[0]) && f[3] !== "ro" && f[3] !== "session" && !(calmMode() && CALM_F.includes(f[0])) && (can("wearable") || !WEAR_ONLY.includes(f[0]))).map(f => `<button type="button" data-act="fieldtog" data-col="${f[0]}" class="${hiddenF(f[0]) ? "" : "on"}" aria-pressed="${!hiddenF(f[0])}">${esc(f[1])}${EXTRA_F[f[0]] ? ` <small>(${esc(EXTRA_F[f[0]])})</small>` : ""}</button>`).join("")}</div>`).join("")}</div>`);
  h += meSec("patch", patchSub(), patchBody());
  { const ns = myCoachNotes(), nw = ns.filter(n => verNum(n[0]) > verNum(ls.get("gl.notesSeen", "0"))).length;
    if (ns.length) h += meSec("coachlog", nw ? `<span class="cndot" aria-hidden="true"></span>${nw} new` : "Rules for your goals", `<p class="sub" data-k="coach changes rules notes">Changes to the coach rules that touch your goals or what you track. Other changes are left out.</p><div class="cnlist">${ns.map(n => `<div class="cn${verNum(n[0]) > verNum(ls.get("gl.notesSeen", "0")) ? " new" : ""}" data-k="coach changes ${esc(n[3])}"><b>${esc(n[0])} · ${esc(fmtDate(new Date(n[1] + "T00:00:00")))}</b><p>${esc(n[3])}</p></div>`).join("")}</div>`); }
  h += meSec("practice", "Nothing is saved", `<div class="f wide" data-k="practice session guided tutorial learn how to"><label>Practice session<span class="u">A guided session with light weights. Nothing goes to your sheet, and ending it puts everything back.</span></label><button type="button" class="btn alt full" data-act="pracgo">${G_.PRACTICE ? "Back to practice" : "Start a practice session"}</button></div>`);
  if (featOn("sheetCheck")) h += meSec("sheetchk", G_.hcRes ? (G_.hcRes.bad.length ? `${G_.hcRes.bad.length} problem${G_.hcRes.bad.length > 1 ? "s" : ""} found` : "No problems found") : "Find moved or renamed columns", hcBody());
  h += meSec("app", `v${esc(CFG.version || "")} · ${G_.waitN() ? G_.waitN() + " waiting" : "all saved"}${parkedHere().length ? " · " + parkedHere().length + " parked" : ""}`, `
    ${parkBody()}
    ${!ls.get("gl.preview") ? `<div class="f" data-k="backup copy weekly drive restore version undo"><label>Weekly backup copy<span class="u">Once a week the app copies your sheet into the folder "Gym Nut backups" in your Google Drive. It keeps the newest 4 copies and the first copy of each of the last 12 months. <span id="bakLine">${bakLine()}</span></span></label><button type="button" class="btn alt" data-act="backupnow">Back up now</button></div>` : ""}
    <div class="f wide" data-k="google sheet spreadsheet id link"><label for="pSheet">Google Sheet ID<span class="u">The app reads and writes this sheet. <a href="https://docs.google.com/spreadsheets/d/${esc(settings.sheetId)}/edit" target="_blank" rel="noopener">Open it</a></span></label><input id="pSheet" type="text" class="txt" data-set="sheetId" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(settings.sheetId)}" style="font-size:16px"></div>
    <div class="f" data-k="data sync refresh reload saved offline"><label>Data<span class="u">${G_.D?.at ? "Loaded " + new Date(G_.D.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}${G_.D?.chk > G_.D?.at ? " · checked " + new Date(G_.D.chk).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) + ", no change" : ""}${G_.queue.length ? " · " + G_.queue.length + " waiting" : " · all saved"}</span></label><button class="btn alt" type="button" data-act="reload">Reload</button></div>
    ${u18() && !rirBias().n ? "" : `<div class="f" data-k="coach effort rir calibration failure"><label>Effort calibration<span class="u">${(b => b.n ? `${b.n} failure-set check${b.n > 1 ? "s" : ""}: your RIR runs ${b.bias >= 0 ? "+" : ""}${b.bias.toFixed(1)} reps` : "Learns from sets you take to failure")(rirBias())}</span></label><div class="ro" style="color:var(--mut)">${(b => b.n ? (b.bias >= 0 ? "+" : "") + b.bias.toFixed(1) : "–")(rirBias())}</div></div>`}
    <div class="f" data-k="intro onboarding questions setup"><label>Intro<span class="u">Ask the first-open questions again</span></label><button class="btn alt" type="button" data-act="intro">Replay</button></div>
    ${!isOwnSheet() && !ls.get("gl.preview") ? `<div class="f" data-k="preview new user friend test fresh start trial"><label>See it as a new user<span class="u">Sheet setup, onboarding and an empty log, as a friend sees them. Your log is put aside and comes back when you ${tapWord()} Exit.</span></label><button class="btn alt" type="button" data-act="pvstart">Preview</button></div>` : ""}
    <div class="f" data-k="version update cache new"><label>App version<span class="u">${esc(CFG.version || "")}</span></label><button class="btn alt" type="button" data-act="update">Update</button></div>
    <div class="f" data-k="google account log out logout sign out"><label>Google account<span class="u">${esc(email || "")}</span></label><button class="btn alt" type="button" data-act="signout">Sign out</button></div>
    ${(isOwnSheet() || settings.sheetMode === "linked") && CFG.feedbackForm && !ls.get("gl.preview") ? `<div class="f wide" data-k="error crash reports bug send"><label>Send error reports<span class="u">When the app hits an error, it sends the error text, the screen and the version to the app's maker. No sheet data and no name. At most 3 a day.</span></label>${chipsRow("errReports", [["", "Off"], ["1", "On"]], settings.errReports || "")}</div>` : ""}
    <div class="f" data-k="clear phone shared sold sign out delete"><label>Shared or sold phone<span class="u">Signs out and deletes your settings and data from this phone. Your sheet keeps everything.</span></label><button class="btn alt" type="button" data-act="signoutall">Sign out and clear</button></div>`);
  const menu = `<nav class="memenu" id="memenu" aria-label="Settings">${ME_GROUPS.map(([g, ids]) => { const r = ids.filter(k => k in meSubs); return r.length ? `<h3 class="megh">${g}</h3><div class="megrp">${r.map(k => `<a class="merow" href="#me/${k}"><b>${esc(meTitle(k))}</b><span>${meSubs[k]}</span><i aria-hidden="true">›</i></a>${k === "look" && !mePage() ? `<div class="melook">${chipsRow("theme", ME_THEME, settings.theme || "auto")}<div class="chips">${Object.entries(SKINS).map(([k, [n]]) => `<button type="button" data-skinv="${k}" class="${(settings.skin || "nut") === k ? "on" : ""}" aria-label="${n} theme">${n}</button>`).join("")}</div></div>` : ""}`).join("")}</div>` : ""; }).join("")}</nav>`;
  $("view").innerHTML = `<div class="mempty" id="meNone" hidden>No setting matches “<b></b>”.</div>` + (mePage() ? "" : meCard()) + menu + h;
  if (mePage() && !(mePage() in meSubs)) { location.replace("#me"); return; }   // a link to a group this person does not have
  meFilter();
  if (mePage() === "patch" && patchNew()) ls.set("gl.patchSeen", G_.PATCH_NOTES[0][0]);
  if (mePage() === "coachlog") { const top = myCoachNotes()[0]; if (top && verNum(top[0]) > verNum(ls.get("gl.notesSeen", "0"))) ls.set("gl.notesSeen", top[0]); }
}
const accSub = () => [cvMode() ? "Colour vision: " + CV_MODES.find(m => m[0] === cvMode())[1] : "", settings.ts === "l" ? "Large text" : settings.ts === "xl" ? "Larger text" : "", settings.motion === "less" ? "Less motion" : "", settings.contrast === "more" ? "More contrast" : ""].filter(Boolean).join(" · ") || "Standard";
function accRows() {
  return `    <div class="f wide" data-k="colour blind color blind colourblind protanopia deuteranopia tritanopia achromatopsia red green blue yellow greyscale grayscale vision"><label>Colour vision<span class="u">Red-weak and green-weak: the two kinds of red-green colour blindness. Blue-yellow: the rare kind. All-round safe: one set for all three. Greyscale: for no colour vision.</span></label>${chipsRow("cv", CV_MODES, cvMode())}${cvPreview()}</div>
    ${matchMedia("(display-mode: standalone)").matches && getComputedStyle(document.documentElement).getPropertyValue("--below") !== "1px" ? `<div class="f wide" data-k="top gap header blur status bar iphone notch space"><label>Space above the header<span class="u">Moves the header down, clear of the iPhone status-bar blur. The change shows at once.</span></label>${chipsRow("topgap", (navigator.standalone ? [0, 6, 18, 24, 28, 34] : [0, 6, 12, 18, 24, 30]).map(n => [n, "" + n]), topGap())}</div>` : ""}
    <div class="f wide" data-k="text size font size bigger larger zoom read"><label>Text size<span class="u">Makes everything in the app bigger.</span></label>${chipsRow("ts", [["", "Standard"], ["l", "Large"], ["xl", "Larger"]], settings.ts || "")}</div>
    <div class="f wide" data-k="contrast high contrast faint grey text readability"><label>Contrast<span class="u">Darker small text and lines.</span></label>${chipsRow("contrast", [["", "Standard"], ["more", "More"]], settings.contrast || "")}</div>
    <div class="f wide" data-k="motion animation reduce motion dizzy vestibular"><label>Motion<span class="u">Less stops slides and confetti. Auto follows your phone.</span></label>${chipsRow("motion", [["", "Auto"], ["less", "Less"]], settings.motion || "")}</div>
    <div class="f wide" data-k="rest timer beep audio sound hearing"><label>Rest timer sound<span class="u">A beep when rest is over.</span></label>${chipsRow("sound", [[true, "On"], [false, "Off"]], settings.sound)}</div>
    <div class="f wide" data-k="haptics vibrate vibration buzz tap"><label>Haptics<span class="u">A small tap when you save a set.</span></label>${chipsRow("haptics", [[true, "On"], [false, "Off"]], settings.haptics !== false)}</div>
    ${IOS_HOME ? "" : `<div class="f wide" data-k="dictation diction speak voice talk typing microphone mic"><label>Speak instead of typing<span class="u">Tap the mic on your keyboard in any text box.</span></label></div>`}
    <div class="f wide" data-k="screen reader voiceover talkback blind read aloud"><label>Screen readers<span class="u">VoiceOver (iPhone) and TalkBack (Android) read the app aloud. Turn them on in your phone's Accessibility settings.</span></label></div>`;
}
/* Me hunt (Kyle 22 Dec): a question typed as a sentence ("how do I change my weight unit") found nothing, because every word had
   to match. Small question words are left out when other words remain. */
const ME_STOP = /^(how|do|does|did|i|i'm|im|my|me|the|a|an|to|can|could|where|what|which|is|it|its|in|of|for|on|at|please|change|set|find|want|wanna|need|make|get|go|be|are|you|your|this|that|with|and|all|from|edit|see|show|use|turn|put|there|here|way|should|would|will|like|just|some)$/;
function meFilter() {
  const all = G_.meQ.toLowerCase().replace(/[?!.,;:]+/g, " ").split(/\s+/).filter(Boolean), keep = all.filter(w => !ME_STOP.test(w)), words = keep.length ? keep : all; let any = false;
  document.querySelectorAll("details.msec").forEach(sec => {
    const title = sec.querySelector("summary h2").textContent.toLowerCase(), units = [...sec.querySelector(".secbody").children];
    let hit = 0;
    units.forEach(u => { const t = title + " " + u.textContent.toLowerCase() + " " + (u.dataset.k || ""); const ok = !words.length || words.every(w => t.includes(w)); u.classList.toggle("mhide", !ok); if (ok) hit++; });
    sec.hidden = words.length > 0 && !hit; sec.open = words.length ? hit > 0 : G_.meOpen.has(sec.dataset.ms); if (hit) any = true;
    if (!words.length && mePhone()) { const pg = mePage(); sec.hidden = sec.dataset.ms !== pg; if (pg === sec.dataset.ms) sec.open = true; }   // NX5 A
  });
  const mm = $("memenu"); if (mm) mm.hidden = !!words.length || !!mePage() || !mePhone();
  document.documentElement.classList.toggle("mepg", !words.length && !!mePage());
  const mc = $("mecard"); if (mc) mc.hidden = !!words.length;
  const n = $("meNone"); if (n) { n.hidden = !words.length || any; n.querySelector("b").textContent = G_.meQ; }
}
function meToggle(ev) {
  const s = ev.target; if (!s.matches || !s.matches("details.msec") || G_.meQ) return;
  s.open ? G_.meOpen.add(s.dataset.ms) : G_.meOpen.delete(s.dataset.ms); ls.set("gl.meOpen", [...G_.meOpen]);
  if (s.dataset.ms === "patch" && s.open && patchNew()) ls.set("gl.patchSeen", G_.PATCH_NOTES[0][0]);
  if (s.dataset.ms === "coachlog" && s.open) { const top = myCoachNotes()[0]; if (top && verNum(top[0]) > verNum(ls.get("gl.notesSeen", "0"))) ls.set("gl.notesSeen", top[0]); }
}
const WEAR_SRC = ["None", "Whoop", "Garmin", "Fitbit", "Apple Watch", "Other"];
function prioRow() {
  const cur = prioCur(), list = G_.prioDraft || cur, dirty = !!G_.prioDraft && (G_.prioDraft.join() !== cur.join() || !(settings.priority || []).length), saved = (settings.priority || []).length > 0;
  return `<div class="f wide" data-k="muscle ranking priority priorities focus top three order review"><label>Muscle ranking<span class="u">${saved ? "Your top 3 lead your Sunday review and new blocks." : "Not set. Your Sunday review uses the plan's own 3 groups."} Move a muscle with the arrows.</span></label>
    <ol class="prk" id="prioList">${list.map((m, n) => `<li class="${n < 3 ? "top" : ""}"><em>${n + 1}</em><b>${m}</b><button type="button" data-act="prioup" data-v="${m}" aria-label="Move ${m} up"${n === 0 ? " disabled" : ""}>↑</button><button type="button" data-act="priodn" data-v="${m}" aria-label="Move ${m} down"${n === list.length - 1 ? " disabled" : ""}>↓</button></li>`).join("")}</ol>
    ${dirty ? `<p class="sub">Saving changes the 3 review groups in your sheet's Weekly Review tab to ${list.slice(0, 3).join(", ")}, with 2 anchor lifts each from your own plan.</p><div class="chips eq" style="--n:2"><button type="button" data-act="priosave" class="on">Save ranking</button><button type="button" data-act="priocancel">Cancel</button></div>` : ""}</div>`;
}
/* Me › Calories, macros, block start: the teen-protection switch (calmMode). Under 18 it starts on. */
const calmRow = () => `<div class="f wide" data-k="hide weight calories ed safe eating disorder teen under 18 body image"><label>Hide weight and calories<span class="u">Hides body weight, calories, carbs, fat, hunger, caffeine and creatine everywhere in the app. Protein and your training stay. ${u18() ? "On by default under 18." : G_.planHold === "bmi" ? "On by default, set from your height, weight and goals." : "Off by default."} If food or body weight worries you, Beat can help: <a href="https://www.beateatingdisorders.org.uk" target="_blank" rel="noopener">beateatingdisorders.org.uk</a>.</span></label>${chipsRow("calm", [["on", "On"], ["off", "Off"]], calmMode() ? "on" : "off")}</div>`;
function profileRows() {
  const gs = settings.goals || [];
  return `<div class="f wide" data-k="gender sex male female"><label>Gender<span class="u">Sets the body map and standards below.</span></label><div class="chips" data-set="gender">${GENDERS.map(([v, l]) => `<button type="button" data-v="${v}" class="${settings.gender === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide" data-k="activity steps job active outside calories"><label>Activity outside the gym<span class="u">${calmMode() ? "It sets your food targets." : "It sets your calorie target."}</span></label><div class="chips">${OB_ACT.map(([v, l]) => `<button type="button" data-act="actset" data-v="${v}" class="${settings.activity === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide" data-k="issues injury injuries pain joint knee shoulder back neck wrist ankle hip"><label>Existing issues<span class="u">Pick the kind of issue, then where. Active pain: new blocks leave out lifts that load it. Train flags those lifts in your plan now.</span></label>${issuesHTML()}</div>
    <div class="f wide" data-k="goals aim"><label>Goals<span class="u">Pick all that fit. The first leads.</span></label><div class="chips">${GOALS.filter(g => !(u18() && g[0] === "fatloss")).map(([v, l]) => { const n = gs.indexOf(v); return `<button type="button" data-act="goaltog" data-v="${v}" class="${n >= 0 ? "on" : ""}">${n >= 0 ? n + 1 + " · " : ""}${l}</button>`; }).join("")}</div></div>
    ${prioRow()}
    <div class="f wide" data-k="body map muscle map figure drawing"><label>Body map<span class="u">Changes the drawing only.</span></label><div class="chips eq" style="--n:3" data-set="figure">${[["m", "Male"], ["f", "Female"], ["n", "Neutral"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${(settings.figure || "m") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide" data-k="strength standards score rank compare"><label>Strength standards<span class="u">Who your strength score compares you with.</span></label><div class="chips eq" style="--n:2" data-set="std">${[["m", "Men's"], ["f", "Women's"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${(settings.std || "m") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
}
/* ================= Friends' feedback inbox (owner only) =================
   Friends' in-app feedback is posted to the owner's Google Form; the form's responses are linked to the owner's own
   training sheet (a "Form responses" tab). This reads that tab and lists the notes, newest first. */
let fbIn = null;   // { rows, err } once loaded
async function loadFriendFeedback() {
  try {
    const m = await api("GET", "?fields=sheets.properties.title"), tab = (m.sheets || []).map(s => s.properties.title).find(t => /^form responses/i.test(t));
    if (!tab) { fbIn = { rows: [], err: "No form responses tab yet. In the form: Responses, Link to Sheets, Select existing spreadsheet, pick this training sheet." }; return; }
    const [v] = await getRanges([`'${tab.replace(/'/g, "''")}'!A1:H1000`]), H = (v[0] || []).map(h => String(h).toLowerCase()), c = k => H.findIndex(h => h.startsWith(k));
    const ix = { t: c("timestamp"), screen: c("screen"), kind: c("kind"), note: c("note"), name: c("name"), ver: c("version") };
    fbIn = { rows: v.slice(1).filter(r => r[ix.note] && r[ix.name] !== "Owner").map(r => ({ t: r[ix.t] || "", screen: r[ix.screen] || "", kind: r[ix.kind] || "", note: r[ix.note] || "", name: r[ix.name] || "Someone", ver: r[ix.ver] || "" })).reverse() };
  } catch (e) { fbIn = { rows: [], err: errSay(e, "Could not read friends' feedback.") }; }
}
function friendFeedbackSec() {
  if (isOwnSheet()) return "";
  if (!fbIn) { fbIn = { loading: true, rows: [] }; loadFriendFeedback().then(() => { if (G_.route === "me") render(); }); }
  const seen = ls.get("gl.fbseen", 0), n = fbIn.rows.length, fresh = Math.max(0, n - seen);
  return meSec("friends", (fresh ? `<span class="fbbadge">${fresh} new</span> ` : "") + (fbIn.loading ? "Loading…" : n ? n + " note" + (n > 1 ? "s" : "") : "None yet"), `
    ${fbIn.err ? `<p class="sub mrow">${esc(fbIn.err)}</p>` : ""}
    ${fbIn.rows.slice(0, 60).map((r, k) => `<div class="mrow fbitem${k < fresh ? " new" : ""}"><div class="fbmeta"><b>${esc(r.name)}</b><span>${esc(r.kind)} · ${esc(r.t)}</span></div><p>${esc(r.note)}</p><div class="fbwhere">${esc(r.screen)}${r.ver ? " · v" + esc(r.ver) : ""}</div></div>`).join("")}
    <button type="button" class="btn alt full" data-act="fbinload" style="margin-top:8px">Refresh</button>`);
}
function fbInToggle(ev) { if (ev.target.dataset && ev.target.dataset.ms === "friends" && ev.target.open && fbIn && fbIn.rows) ls.set("gl.fbseen", fbIn.rows.length); }
async function fbInClick(ev) { const b = ev.target.closest("[data-act=fbinload]"); if (!b) return; ev.stopImmediatePropagation(); b.textContent = "Loading…"; await loadFriendFeedback(); ls.set("gl.fbseen", fbIn.rows.length); render(); }
/* RW116 look B (Kyle 20 Dec 19:39): "<Name> added you". A pill slides out of the right screen edge just above the tab bar,
   round on the left and flat and flush on the right, with the friend's initial in a circle at the round end and a line-drawn
   hand that waves once. After 3.6 s it goes back into the edge. A tap opens Me (the Friends section where the phone has one).
   Reduce motion: it shows and hides with no slide and no wave. On a PC it sits at the bottom right of the window.
   Not called anywhere yet: the app has no way for a friend to add you (no friends list, no follow or invite), so nothing
   knows when it happens. Call friendPill(name) from that event once it exists. */
const FP_HAND = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V13M17 10.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3.3 15.6a1.5 1.5 0 0 1 2.3-1.9L8 16"/></svg>`;
const FP_OUT = "translateX(calc(100% + 4px))";
function friendPill(name) {
  name = String(name || "").trim() || "A friend";
  $("fpill")?.remove();
  const el = document.createElement("button"); el.type = "button"; el.id = "fpill"; el.className = "fpill";
  el.innerHTML = `<i class="av" aria-hidden="true">${esc((Array.from(name)[0] || "?").toUpperCase())}</i><b><span class="nm">${esc(name)}</span>&nbsp;added you</b><span class="hd">${FP_HAND}</span>`;
  el.setAttribute("aria-label", name + " added you as a friend. Tap to see your friends on Me.");
  el.setAttribute("aria-live", "polite");
  let tm = 0;
  const hide = () => { clearTimeout(tm); if (!el.isConnected || el.dataset.out) return; el.dataset.out = "1";
    if (G_.reduceMotion) return el.remove();
    el.animate([{ transform: "none" }, { transform: FP_OUT }], { duration: 420, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }).finished.catch(() => {}).then(() => el.remove()); };
  el.addEventListener("click", () => { hide(); location.hash = ME_SECS.some(s => s[0] === "friends") ? "#me/friends" : "#me"; });
  document.body.append(el); haptic("ok");
  if (!G_.reduceMotion) { el.animate([{ transform: FP_OUT }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.3,1)" });
    el.querySelector(".hd").animate([{ transform: "rotate(0)" }, { transform: "rotate(-16deg)" }, { transform: "rotate(14deg)" }, { transform: "rotate(-10deg)" }, { transform: "rotate(6deg)" }, { transform: "rotate(0)" }], { duration: 1000, delay: 480, easing: "ease-in-out" }); }
  tm = setTimeout(hide, 3600);
}
function histRow() {   // Me › Import; ids histFile / histStatus and data-act histunit / histtabs are used by the import code
  const own = isOwnSheet(), n = G_.histLast ? new Set(G_.histLast.rows.map(r => r[0])).size : 0;
  return `<p class="sub mrow" data-k="import another app switch strong hevy fitbod">Bring your workouts here. The app turns your last 4 weeks into a plan.</p>
    <div class="f" data-k="old workouts history strong hevy fitbod csv spreadsheet import export"><label>From another app<span class="u">Strong, Hevy, Fitbod, an Excel file or any CSV file</span></label><label class="btn alt">Choose file<input id="histFile" type="file" accept=".csv,.tsv,.txt,text/csv,text/plain,.xlsx,.xlsm,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroEnabled.12,application/vnd.ms-excel,.ods,application/vnd.oasis.opendocument.spreadsheet" hidden></label>
    <div class="fx hrow"><div class="chips mini" data-act="histunit" aria-label="Weight unit in the file">${["kg", "lb"].map(u => `<button type="button" data-v="${u}" class="${(settings.histUnit || "kg") === u ? "on" : ""}">${u}</button>`).join("")}</div>${how([
      "<b>Strong</b>: Profile → Settings → Export data. Save the CSV to Files.",
      "<b>Hevy</b>: Profile → Settings → Export &amp; import data → Export workouts.",
      "<b>Fitbod</b>: Log → Settings → Export workout data. It comes by email.",
      "<b>A spreadsheet</b>: pick the Excel file (.xlsx) or a CSV. Each tab you trained in needs a header row with Date, Exercise, Weight and Reps columns.",
      `Pick kg or lb to match the file. Then ${tapWord()} Choose file.`,
      "No export in your app? Make the plan in Plan → Build."], "How to export")}</div>
    <div class="fx" id="histStatus">${esc(G_.histMsg)}</div>
    ${G_.histLast ? `<button type="button" class="btn full" data-act="histplan" style="grid-column:1/-1;margin-top:6px">Make it my plan</button><div class="fx">From your last 4 weeks of ${esc(G_.histLast.source)} workouts (${n} day${n === 1 ? "" : "s"} in the file). You see the plan before it is saved.</div>` : ""}</div>
    ${own ? `<div class="f wide" data-k="own sheet tabs plan read import"><label>Your own sheet<span class="u">Read sets and a plan from your own tabs.</span></label><div class="b2"><button type="button" class="btn alt" data-act="histtabs">Read my tabs</button><a class="btn alt" href="#plan/import">Use my plan</a></div></div>` : ""}`;
}
const hexLum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/* the row under the Colour vision choice: the colours of the chosen mode, as the app uses them */
function cvPreview() {
  const sw = (bg, t, ink) => `<i style="background:${bg};color:${ink || (hexLum(bg) > 0.18 ? "#0D0D0F" : "#fff")}">${t}</i>`;
  return `<div class="cvprev" aria-label="The colours of this mode"><div><span>Good · watch · accent</span><b>${["var(--grn)", "var(--amb)", "var(--red)"].map((c, i) => `<i style="background:${c}">${["Aa", "Aa", "Aa"][i]}</i>`).join("")}</b></div>
    <div><span>Modifier badges</span><b class="cvmb">${["ss", "lp", "sh", "ds", "rp", "bfr"].map(k => `<i class="mb-${k}"></i>`).join("")}</b></div>
    <div><span>Ranks, Beginner to World Class</span><b class="cvrk">${TIERS.map((t, i) => sw(t[2], i + 1).replace("<i ", `<i class="${rarityPat(i) ? "rp" : ""}" `)).join("")}</b></div>
    <div><span>Competition levels 1 to 10</span><b>${COMP_LV.map((l, k) => sw(compBg(k), k + 1, compInk(k))).join("")}</b></div></div>`;
}
const compInk = k => cvOn() ? (hexLum(compBg(k)) > 0.18 ? "#0D0D0F" : "#fff") : [0, 1, 4, 6, 8].includes(k) ? "#fff" : "#0D0D0F";
const themeRow = () => `<div class="f wide" data-k="theme skin style look font colour color"><label>Theme<span class="u">Each has a light and a dark version.</span></label><div class="themes">${Object.entries(SKINS).map(([k, [n, d]]) => `<button type="button" class="thtile th-${k} ${(settings.skin || "nut") === k ? "on" : ""}" data-skinv="${k}" aria-label="${n} theme"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span><span class="thname">${n}</span><span class="thsub">${d}</span></button>`).join("")}</div></div>${(settings.skin || "nut") === "nut" ? accentRow() : ""}`;
const accentRow = () => `<div class="f wide" data-k="colours colors accent share cards"><label>Colours<span class="u">Nut theme accents. Also on share cards.</span></label><div class="swatches" data-set="accent">${Object.entries(ACCENTS).map(([k, a]) => `<button type="button" data-v="${k}" class="${(settings.accent || "nut") === k ? "on" : ""}" aria-label="${a[0]}"><i style="background:${a[1]}"></i><i style="background:${a[2]}"></i><i style="background:${a[3]}"></i><span>${a[0]}</span></button>`).join("")}</div></div>`;
// "80x10@2", "80 x 10 @ 2", "80*10", "80,10,2": weight, reps, and reps in reserve (optional). Values stay on the phone.
// the key in this account's own #log/ links (synced with the other settings, so Safari and the installed app share it)
const qKey = () => settings.qkey || (settings.qkey = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join(""), saveSettings(), settings.qkey);
function quickRows() {   // +1 set: iPhone uses a Shortcut; Android uses the installed app's long-press shortcut (manifest "shortcuts")
  const inst = matchMedia("(display-mode: standalone)").matches;
  const steps = G_.meOS === "android" ? [
    inst ? "The app is installed." : `Install the app: Chrome menu ⋮ → <b>Add to Home screen</b> or <b>Install app</b>.${G_.obInstall ? ` <button type="button" class="linkbtn" data-act="meinstall">Install now</button>` : ""}`,
    "Press and hold the app icon. Tap <b>+1 set</b>.", "To make it one tap: drag <b>+1 set</b> from that menu to your home screen."]
    : ["Copy the link.", "Shortcuts app → + → <b>Open URLs</b> → paste the link. Name it “+1 set”.", "Add it to the Home Screen, or to Settings → Accessibility → Touch → <b>Back Tap</b>.", "It opens Safari, so sign in there once."];
  return `<div class="f wide" data-k="shortcut quick log +1 set one tap iphone android back tap home screen"><label>+1 set button<span class="u">One tap logs your next set with the same weight and reps as the last one, so you do not open the app between sets. To change a set, edit it on the card.</span></label>
    <div class="chips eq mini" style="--n:2" data-act="meos">${[["iphone", "iPhone"], ["android", "Android"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${G_.meOS === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <ol class="steps">${steps.map(t => `<li>${t}</li>`).join("")}</ol>
    ${G_.meOS === "iphone" ? `<div class="row"><input readonly value="${esc(QUICK_URL)}" class="txt" id="qurl" aria-label="Link"><button type="button" class="btn alt" data-act="copyq">Copy</button></div>` : ""}</div>
    <div class="f wide" data-k="shortcut voice siri google assistant start today log set weight reps"><label>More shortcut links<span class="u">Put these in a Shortcut the same way. Then you can say "Hey Siri" and the Shortcut's name.</span></label>
    <ol class="steps"><li><b>Start today's session:</b> opens Train on the next set you have not logged.<div class="row"><input readonly value="${esc(BASE_URL + "#start")}" class="txt" aria-label="Start link"></div></li>
    <li><b>Log a set with your numbers:</b> the link ends with weight x reps, and @ reps in reserve if you want, for example <b>80x10@2</b>.<div class="row"><input readonly value="${esc(BASE_URL + "#log/" + qKey() + "/80x10@2")}" class="txt" aria-label="Log link"></div></li>
    <li>For voice: in Shortcuts add <b>Ask for Input</b> (Number) for the weight and again for the reps, then <b>Open URLs</b> with the link and the two answers in place of 80 and 10.</li></ol>
    <p class="sub">The numbers stay on your phone. Do not share these links: they can log sets to your account.</p></div>`;
}
const demoRows = () => {
  const role = myRole(), n = new Set((G_.demoLib.rows || []).filter(v => v.owner === myOwner()).map(v => v.row)).size;
  return `<div class="f" data-k="coach code client demo clips library"><label for="pCoach">Coach code<span class="u">${coachCode(settings.coach) ? "You see your coach's demo clips first" : "From your coach. You then see their demo clips first"}</span></label><input id="pCoach" type="text" class="txt" data-set="coach" value="${esc(settings.coach || "")}" autocapitalize="none" autocomplete="off" placeholder="None"></div>
    ${role === "admin" ? `<div class="f" data-k="role admin demo library"><label>Demo library<span class="u">You are the admin. Your clips are the default for everyone · ${n} in the library</span></label><div class="ro">Admin</div></div>` : u18() ? "" : `<div class="f" data-needs="adult" data-k="i am a coach role demo library film clients"><label for="pCoachOwn">I coach people<span class="u">${role === "coach" ? `Your clients type this code · ${n} of your clips in the library` : "Pick a code for your clients. Filming needs edit access to the demo library"}</span></label><input id="pCoachOwn" type="text" class="txt" data-set="coachOwn" value="${esc(settings.coachOwn || "")}" autocapitalize="none" autocomplete="off" maxlength="24" placeholder="Not a coach"></div>`}`;
};
return { fbInClick, fbInToggle, meBody, meFilter, meToggle, pnClick, sheetCheck, sheetFix };
};
