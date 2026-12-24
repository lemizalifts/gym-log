/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (impApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_IMPORT_V = "1.299.1";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_IMPORT = G_ => {
"use strict";
const { $, ADD0, ADDN, CFG, CV, D0, DAYI, DLAST, DRV, F, HEAD_ROWS, LAYOUT_BASE, LV, MON, NB_ARCH, NB_TAB, REPS, ROWKEY, SCI, SS, UPGRADES, WDAYS, api, backupSheet, colName, dateForIndex, dayOff, digest, dval, enqueue, errSay, esc, flush, fmtDate, formFeedback, getRanges, gfetch, growFor, guessGroup, isoOf, keyJoin, kgOf, layoutRead, libMatch, loadAll, loggedSets, ls, mk, nb, nbDateErr, nbErr, nbFinish, nbFirstDay, nbParse, nbSame, nbSettle, nice, num, parkCells, parkOf, parked, parseCSV, parseDay, parseDayText, pickBanner, planCheck, planClean, planFor, planFromTabs, qClear, qKeep, qSent, qid, refresh, render, retryable, sLoad, saveSettings, schedOf, setsText, settings, sheetsCall, signOutAll, stripTags, syncBadge, tabOk, tapWord, textSafe, tgtRow, tkey, writePlan, today0 } = G_;
/* ================= Whoop import (zip from Whoop's data export) ================= */
function loadFflate() { return window.fflate ? Promise.resolve(window.fflate) : new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "vendor/fflate.min.js"; sc.onload = () => ok(window.fflate); sc.onerror = no; document.head.append(sc); }); }
const dOnly = ts => String(ts).slice(0, 10), hm = ts => String(ts).slice(11, 16), h2 = m => m === "" || m == null ? "" : String(Math.round(+m / 60 * 100) / 100);
// sec 22 Dec: a date read from a file becomes a key of a plain object, so a "date" of __proto__ changed every object in the app
const ISO_D = /^\d{4}-\d\d-\d\d$/;
function whoopRows(files) {
  // map: Daily date (yyyy-mm-dd) -> {col: value}
  const cyc = parseCSV(files["physiological_cycles.csv"] || ""), wk = parseCSV(files["workouts.csv"] || "");
  const out = {}, put = (d, c, v) => { if (v === "" || v == null || !ISO_D.test(d)) return; (out[d] = out[d] || {})[c] = String(v); };
  const temps = cyc.map(r => +r["Skin temp (celsius)"]).filter(Boolean), base = temps.length ? temps.slice(0, 30).sort((a, b) => a - b)[Math.floor(Math.min(30, temps.length) / 2)] : null;
  for (const r of cyc) {
    const d = dOnly(r["Wake onset"]); if (!d) continue;
    put(d, "T", r["Recovery score %"]); put(d, "U", r["Heart rate variability (ms)"]); put(d, "V", r["Resting heart rate (bpm)"]);
    put(d, "W", r["Respiratory rate (rpm)"]); put(d, "X", r["Blood oxygen %"]);
    if (r["Skin temp (celsius)"] && base) put(d, "Y", (Math.round((+r["Skin temp (celsius)"] - base) * 100) / 100));
    put(d, "Z", hm(r["Sleep onset"])); put(d, "AA", hm(r["Wake onset"]));
    put(d, "AB", h2(r["In bed duration (min)"])); put(d, "AC", h2(r["Asleep duration (min)"])); put(d, "AD", h2(r["Sleep need (min)"]));
    put(d, "AF", r["Sleep performance %"]); put(d, "AG", r["Sleep efficiency %"]); put(d, "AH", r["Sleep consistency %"]);
    put(d, "AI", h2(r["Light sleep duration (min)"])); put(d, "AJ", h2(r["Deep (SWS) duration (min)"])); put(d, "AK", h2(r["REM duration (min)"])); put(d, "AM", h2(r["Awake duration (min)"]));
    if (r["Cycle end time"]) { put(d, "AO", r["Day Strain"]); put(d, "AW", r["Energy burned (cal)"]); }
  }
  const byDay = {};
  for (const r of wk) { const d = dOnly(r["Workout start time"]); if (ISO_D.test(d)) (byDay[d] = byDay[d] || []).push(r); }
  for (const [d, list] of Object.entries(byDay)) {
    const mins = list.reduce((a, r) => a + (+r["Duration (min)"] || 0), 0); if (!mins) continue;
    put(d, "AP", Math.max(...list.map(r => +r["Activity Strain"] || 0)));
    put(d, "AQ", mins); put(d, "AT", Math.round(list.reduce((a, r) => a + (+r["Energy burned (cal)"] || 0), 0)));
    put(d, "AS", Math.max(...list.map(r => +r["Max HR (bpm)"] || 0)));
    put(d, "AR", Math.round(list.reduce((a, r) => a + (+r["Average HR (bpm)"] || 0) * (+r["Duration (min)"] || 0), 0) / mins));
    const z = k => list.reduce((a, r) => a + (+r["HR Zone " + k + " %"] || 0) / 100 * (+r["Duration (min)"] || 0), 0);
    put(d, "AU", Math.round(z(1) + z(2) + z(3))); put(d, "AV", Math.round(z(4) + z(5)));
  }
  return out;
}
const jparse = t => { try { return JSON.parse(t); } catch (_) { return null; } };
const locHM = v => { if (v == null || v === "") return ""; if (typeof v === "number") { const d = new Date(v); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); } const m = String(v).match(/T?(\d{2}):(\d{2})/); return m ? m[1] + ":" + m[2] : ""; };
const hrs = (sec, div = 3600) => sec == null || sec === "" || isNaN(+sec) ? "" : String(Math.round(+sec / div * 100) / 100);
function garminRows(files) {
  const out = {}, put = (d, c, v) => { if (v === "" || v == null || (typeof v === "number" && isNaN(v)) || !ISO_D.test(d)) return; (out[d] = out[d] || {})[c] = String(v); };
  for (const [n, t] of Object.entries(files)) {
    if (!/\.json$/i.test(n)) continue;
    const j = jparse(t); const arr = Array.isArray(j) ? j : (j && Array.isArray(j.sleepData) ? j.sleepData : null); if (!arr) continue;
    if (/sleep/i.test(n)) for (const r of arr) {
      const d = r.calendarDate; if (!d) continue;
      const deep = r.deepSleepSeconds, light = r.lightSleepSeconds, rem = r.remSleepSeconds, awake = r.awakeSleepSeconds;
      const st = r.sleepStartTimestampLocal ?? r.sleepStartTimestampGMT, en = r.sleepEndTimestampLocal ?? r.sleepEndTimestampGMT;
      put(d, "Z", locHM(st)); put(d, "AA", locHM(en));
      if ([deep, light, rem].some(v => v != null)) put(d, "AC", hrs((+deep || 0) + (+light || 0) + (+rem || 0)));
      put(d, "AJ", hrs(deep)); put(d, "AI", hrs(light)); put(d, "AK", hrs(rem)); put(d, "AM", hrs(awake));
      if (st != null && en != null) { const a = typeof st === "number" ? st : Date.parse(st), b = typeof en === "number" ? en : Date.parse(en); if (b > a) put(d, "AB", hrs((b - a) / 1000)); }
      if (r.avgRespiration != null) put(d, "W", Math.round(r.avgRespiration * 10) / 10);
      if (r.avgOvernightHrv != null) put(d, "U", Math.round(r.avgOvernightHrv));
    }
    else if (/UDSFile|summar/i.test(n)) for (const r of arr) {
      const d = r.calendarDate; if (!d) continue;
      put(d, "AX", r.totalSteps); put(d, "V", r.restingHeartRate); put(d, "AW", r.totalKilocalories != null ? Math.round(r.totalKilocalories) : "");
    }
  }
  return out;
}
function fitbitRows(files) {
  const out = {}, put = (d, c, v) => { if (v === "" || v == null || (typeof v === "number" && isNaN(v)) || !ISO_D.test(d)) return; (out[d] = out[d] || {})[c] = String(v); };
  const steps = {}, kcal = {};
  const day = s => { const m = String(s).match(/(\d{4})-(\d{2})-(\d{2})|(\d{2})\/(\d{2})\/(\d{2})/); return !m ? "" : m[1] ? m[1] + "-" + m[2] + "-" + m[3] : "20" + m[6] + "-" + m[4] + "-" + m[5]; };
  for (const [n, t] of Object.entries(files)) {
    if (!/\.json$/i.test(n)) continue;
    const arr = jparse(t); if (!Array.isArray(arr)) continue;
    if (/^sleep-/i.test(n)) for (const r of arr) {
      if (r.mainSleep === false) continue;
      const d = r.dateOfSleep; if (!d) continue; const lv = (r.levels && r.levels.summary) || {};
      put(d, "Z", locHM(r.startTime)); put(d, "AA", locHM(r.endTime)); put(d, "AB", hrs(r.timeInBed, 60)); put(d, "AC", hrs(r.minutesAsleep, 60));
      put(d, "AG", r.efficiency); put(d, "AJ", hrs(lv.deep && lv.deep.minutes, 60)); put(d, "AI", hrs(lv.light && lv.light.minutes, 60)); put(d, "AK", hrs(lv.rem && lv.rem.minutes, 60)); put(d, "AM", hrs(lv.wake && lv.wake.minutes, 60));
    }
    else if (/^steps-/i.test(n)) for (const r of arr) { const d = day(r.dateTime); if (d) steps[d] = (steps[d] || 0) + (+r.value || 0); }
    else if (/^calories-/i.test(n)) for (const r of arr) { const d = day(r.dateTime); if (d) kcal[d] = (kcal[d] || 0) + (+r.value || 0); }
    else if (/^resting_heart_rate-/i.test(n)) for (const r of arr) { const d = day(r.dateTime), v = r.value && (r.value.value ?? r.value); if (d && +v) put(d, "V", Math.round(+v)); }
  }
  for (const [d, v] of Object.entries(steps)) put(d, "AX", Math.round(v));
  for (const [d, v] of Object.entries(kcal)) put(d, "AW", Math.round(v));
  return out;
}
function wearRows(files) {
  const names = Object.keys(files);
  if (files["physiological_cycles.csv"]) return [whoopRows(files), "Whoop"];
  if (names.some(n => /^sleep-\d{4}-|^steps-\d{4}-|^resting_heart_rate-/i.test(n))) return [fitbitRows(files), "Fitbit"];
  if (names.some(n => /sleepData|UDSFile/i.test(n))) return [garminRows(files), "Garmin"];
  return [{}, ""];
}
/* Any wearable (1.68.0; Kyle's decision on research open item 22): a file from a brand the app does not know is read as a
   table. The app finds the date column, then matches each other column to a Daily field by its header, and works out the
   unit (hours, minutes or seconds) from the header or from the size of the numbers. Nothing is guessed from a column it
   cannot name. The person's own check-in fields (Readiness, Soreness, Stress) are never filled from a file. */
const GEN_F = [   // Daily column, label, kind, header test, header words that rule it out
  ["U", "HRV", "num", /hrv|heart ?rate ?variability|rmssd/, /score|status|balance|baseline/, [5, 300]],
  ["V", "Resting HR", "int", /resting ?(heart|hr|pulse)|\brhr\b|lowest ?(heart|hr)/, /variab/, [25, 150]],
  ["AB", "Time in bed", "dur", /in ?bed|time ?in ?bed|bed ?duration/, /start|end|score/, [0, 24]],
  ["AC", "Hours of sleep", "dur", /asleep|total ?sleep|sleep ?(duration|time|hours|total)|hours ?(of )?sleep|slept|^sleep( \(|$)/, /need|goal|score|effic|latency|deep|rem\b|light|awake|start|end|onset|perform|consist|debt|target|in ?bed/, [0, 24]],
  ["AJ", "Deep (SWS)", "dur", /deep|\bsws\b|slow ?wave/, /score|%|percent/, [0, 12]],
  ["AK", "REM", "dur", /\brem\b/, /score|%|percent/, [0, 12]],
  ["AI", "Light", "dur", /light ?sleep|\blight\b/, /score|%|percent/, [0, 16]],
  ["AM", "Awake", "dur", /awake|wake ?after|\bwaso\b/, /score|%|percent|time$|onset|count/, [0, 12]],
  ["Z", "Bedtime", "time", /bed ?time|sleep ?(start|onset)|fell ?asleep|start ?time|bedtime ?start/, /duration|end|wake/, null],
  ["AA", "Wake time", "time", /wake ?(time|onset|up)|woke|sleep ?end|end ?time|bedtime ?end/, /duration|after|count/, null],
  ["AX", "Steps", "int", /\bsteps?\b|step ?count/, /goal|target|length|cadence/, [0, 200000]],
  ["AW", "Calories burned", "int", /(total|burned|out|expend)[a-z ]*(kilo)?cal|(kilo)?cal[a-z ]*(burn|out|total|expend)|energy ?burned/, /goal|target|intake|eaten|food|consumed|active|bmr/, [300, 12000]],
  ["W", "Respiratory rate", "num", /respirat|breath/, /score/, [5, 40]],
  ["X", "SpO2", "num", /spo2|blood ?oxygen|oxygen ?sat/, /score/, [70, 100]]
];
const genNorm = h => String(h || "").toLowerCase().replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
/* dates: 2026-12-14, 2026/12/14, 14/12/2026, 12/14/2026, 14.12.2026, with or without a time. mdy: true when the file is month-first. */
function genDate(v, mdy) {
  const s = String(v || "").trim(); let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); let y, mo, d;
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) { y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; [d, mo] = mdy ? [+m[2], +m[1]] : [+m[1], +m[2]]; }
  else return "";
  if (!(y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return "";
  return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
const genTime = v => { const m = String(v || "").match(/(?:^|[T\s])(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i); if (!m) return ""; let h = +m[1]; if (m[3]) h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); return h < 24 && +m[2] < 60 ? String(h).padStart(2, "0") + ":" + m[2] : ""; };
/* one duration cell to hours. unit: "h", "min", "s" or "" (then "7:30", "7h 30m" or a plain number of hours) */
function genDur(v, unit) {
  const s = String(v ?? "").trim(); if (!s) return null; let m;
  if ((m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/))) return +m[1] + +m[2] / 60 + (+m[3] || 0) / 3600;
  if ((m = s.match(/^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?)?$/i)) && (m[1] || m[2])) return (+m[1] || 0) + (+m[2] || 0) / 60;
  const n = +s.replace(",", "."); if (!isFinite(n)) return null;
  return unit === "s" ? n / 3600 : unit === "min" ? n / 60 : n;
}
function genUnit(header, vals) {
  const h = genNorm(header);
  if (/\b(sec|secs|seconds?|s)\b|\(s\)/.test(h)) return "s"; if (/\b(min|mins|minutes?|m)\b|\(m\)/.test(h)) return "min"; if (/\b(h|hr|hrs|hours?)\b/.test(h)) return "h";
  const nums = vals.map(v => +String(v).replace(",", ".")).filter(n => isFinite(n) && n > 0).sort((a, b) => a - b); if (!nums.length) return "";
  const med = nums[nums.length >> 1]; return med > 1500 ? "s" : med > 24 ? "min" : "h";
}
function genericRows(files) {
  const out = {}, used = [], put = (d, c, v) => { if (v === "" || v == null) return; (out[d] = out[d] || {})[c] = String(v); };
  for (const [name, text] of Object.entries(files)) {
    if (/\.(json|xml)$/i.test(name) || !text || text.length > 2e7) continue;
    const first = text.slice(0, 2000).split(/\r?\n/)[0] || "", dl = [",", ";", "\t"].reduce((a, c) => first.split(c).length > first.split(a).length ? c : a, ",");
    const objs = parseCSV(text, dl); if (!objs.length) continue;
    const keys = Object.keys(objs[0]), head = keys.map(h => String(h).trim()), body = objs.map(o => keys.map(h => o[h])), sample = body.slice(0, 40), col = k => sample.map(r => r[k]);
    // the date column: most cells are dates; a header with "date" or "day" wins over a time stamp
    const isD = k => col(k).filter(v => genDate(v) || genDate(v, true)).length >= Math.max(1, sample.length * 0.6);
    const dCols = head.map((_, k) => k).filter(isD); if (!dCols.length) continue;
    const dk = dCols.find(k => /date|day/.test(genNorm(head[k])) && !/start|bed|onset/.test(genNorm(head[k]))) ?? dCols.find(k => /wake|end/.test(genNorm(head[k]))) ?? dCols[0];
    // month first? only when a second part is over 12 and no first part is
    const parts = body.map(r => String(r[dk] || "").match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/)).filter(Boolean), mdy = parts.some(p => +p[2] > 12) && !parts.some(p => +p[1] > 12);
    const taken = new Set(), map = [];
    head.forEach((h, k) => { const n = genNorm(h); if (!n) return;
      const f = GEN_F.find(g => !taken.has(g[0]) && g[3].test(n) && !g[4].test(n)); if (!f) return;
      if (k === dk && f[2] !== "time") return; taken.add(f[0]); map.push([k, f, f[2] === "dur" ? genUnit(h, col(k)) : ""]); });
    if (!map.length) continue;
    for (const r of body) { const d = genDate(r[dk], mdy); if (!d) continue;
      for (const [k, f, unit] of map) { const raw = String(r[k] ?? "").trim(); if (raw === "") continue; let v;
        if (f[2] === "time") v = genTime(raw);
        else { const n = f[2] === "dur" ? genDur(raw, unit) : +raw.replace(/[^\d.,-]/g, "").replace(",", "."); if (n == null || !isFinite(n) || n < f[5][0] || n > f[5][1]) continue; v = f[2] === "int" ? Math.round(n) : Math.round(n * 100) / 100; }
        put(d, f[0], v); } }
    map.forEach(([k, f, unit]) => used.push(head[k] + " → " + f[1] + (unit && unit !== "h" ? " (from " + (unit === "s" ? "seconds" : "minutes") + ")" : "")));
  }
  return { out, used };
}
/* export: the Daily tab as one CSV file, a row a day, with the same column names the import reads back */
function dailyCsv() {
  const cols = [...F.morning, ...F.training, ...F.day].filter(f => f.length > 1 && /^[A-Z]{1,2}$/.test(f[0])).map(f => [f[0], f[1] + (f[2] && !/[=,]/.test(f[2]) && f[2].length < 8 ? " (" + f[2] + ")" : "")]).concat([["AX", "Steps"]]);
  const q = csvCell, lines = [["Date", ...cols.map(c => c[1])].map(q).join(",")];   // was: the closing quote was missing, so a comma in a note broke the rest of the file
  (G_.D.daily || []).forEach((row, i) => { const vals = cols.map(c => String(dval(i, c[0]) ?? "")); if (vals.some(v => v !== "")) lines.push([isoOf(dateForIndex(i)), ...vals].map(q).join(",")); });
  return lines.join("\n");
}
async function importWhoop(file, statusEl) {
  const say = t => { G_.whoopMsg = t; const el = $("whoopStatus"); if (el) el.textContent = t; };
  try {
    say("Reading…");
    let files = {};
    if (file.size > ZIP_MAX) { say(TOOBIG); return; }
    if (/\.zip$/i.test(file.name)) { const ff = await loadFflate(); const z = unzipSafe(ff, new Uint8Array(await file.arrayBuffer()), /\.(csv|tsv|txt|json)$/i); for (const [n, b] of Object.entries(z)) files[n.split("/").pop()] = ff.strFromU8(b); }
    else files[file.name] = await file.text();
    let [map, brand] = wearRows(files), matched = ""; const data = []; let days = 0;
    if (!brand) { const g = genericRows(files); if (!Object.keys(g.out).length) { say("No columns found that the app can read. The file needs a date column and one of: sleep, HRV, resting heart rate, steps."); return; } map = g.out; brand = "File"; matched = " Matched: " + g.used.join("; ") + "."; }
    G_.D.daily.forEach((row, i) => {
      const v = map[isoOf(dateForIndex(i))]; if (!v) return; days++;
      for (const [c, val] of Object.entries(v)) { if (dval(i, c) !== "" && ls.get("gl.whoopOverwrite") !== true) continue; data.push({ range: `Daily!${c}${D0 + i}`, values: [[textSafe(val)]] }); }
    });
    if (!data.length) { say((days ? "Nothing new: those days are already filled." : "No " + (brand === "File" ? "" : brand + " ") + "days inside the block dates yet.") + matched); return; }
    say("Saving " + data.length + " values…");
    const ok = await enqueue(data);
    say((ok ? `${brand}: ${data.length} values over ${days} day${days > 1 ? "s" : ""}.` : "Saved on this phone; it goes to the sheet when you are back online.") + matched);
    if (ok) refresh(false);
  } catch (e) { say(e && e.code === "toobig" ? TOOBIG : "Could not read that file. Use the zip or the CSV file from your wearable's data export."); }
}
/* SC23 export everything (Kyle 17 Dec 22:11 ✅). The sheet already holds the data; this adds what lives only on the phone
   and a file other apps import. Sets use the Strong CSV layout (Date, Workout Name, ... RPE), which Hevy also reads. */
// Me hunt 22 Dec: text that starts with = + - or @ runs as a formula when the file opens in Excel; a ' in front keeps it text
const csvCell = v => { let t = String(v ?? ""); if (/^[\s\u00a0]*[=+\-@]|^[\t\r]/.test(t) && !/^[-+]?\d+(\.\d+)?$/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function setsCsv() {
  const out = [["Date", "Workout Name", "Duration", "Exercise Name", "Set Order", "Weight", "Reps", "Distance", "Seconds", "Notes", "Workout Notes", "RPE"]];
  const all = [...G_.rows, ...(typeof G_.hrows !== "undefined" ? G_.hrows : [])].filter(y => y && y.s && loggedSets(y));
  for (const y of all) { const i = y.week === 0 && !y.arch ? DAYI[y.day] : (y.week - 1) * 7 + 4 + (y.arch ? DAYI[y.day] : dayOff(y.day, y.week)), dt = G_.start ? isoOf(dateForIndex(i)) + " 00:00:00" : "";
    const wn = (y.arch ? y.arch + " " : "") + (y.week === 0 ? "Intro" : "W" + y.week) + " " + y.day;
    y.s.forEach((z, k) => { if (z.reps === "") return; const L = sLoad(y, z); out.push([dt, wn, "", nice(stripTags(y.name)), k + 1, L ?? "", z.reps, "", "", k === 0 ? (y.notes || "") : "", "", z.rir === "" || z.rir == null ? "" : Math.max(0, 10 - +z.rir)]); }); }
  return out.map(r => r.map(csvCell).join(",")).join("\n");
}
function exportData() {
  const keep = {}; for (const k of Object.keys(localStorage)) if (k.startsWith("gl.") && !/^gl\.(auth|signedIn|authErr|cache|queue|guest)$/.test(k)) { try { keep[k] = JSON.parse(localStorage.getItem(k)); } catch (_) { keep[k] = localStorage.getItem(k); } }
  return { app: "Gym Nut", version: CFG.version, exported: new Date().toISOString(), sheetId: settings.sheetId, phone: keep, sheetCopy: G_.D, waitingChanges: G_.queue };
}
async function exportAll() {
  const ff = await loadFflate(), en = t => ff.strToU8(t);
  const z = ff.zipSync({ "sets-strong-format.csv": en(setsCsv()), "daily.csv": en(G_.D ? dailyCsv() : ""), "gym-nut-everything.json": en(JSON.stringify(exportData(), null, 1)),
    "README.txt": en("Gym Nut export, " + isoOf(new Date()) + ".\nsets-strong-format.csv: every logged set, in the layout Strong uses (Hevy and others import it).\ndaily.csv: one row a day.\ngym-nut-everything.json: settings, notes and marks kept on the phone, and the copy of your sheet.\nYour Google Sheet keeps the full record.\n") });
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([z], { type: "application/zip" })); a.download = "gym-nut-export-" + isoOf(new Date()) + ".zip"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* SC24 delete my data. A typed DELETE confirms it. An export is downloaded first (the backup). Then the tabs the app made
   (App settings, Gyms) are deleted, access at Google is revoked and the phone is cleared. The training sheet itself is the
   person's own file: the app does not delete it, and the message says where to delete it. */
const SC24_TABS = ["App settings", "Gyms"];
async function deleteAll() {
  const t = prompt("This deletes the app's tabs in your sheet, ends the app's access to your Google account and clears this phone. An export downloads first. Type DELETE to go on.");
  if ((t || "").trim().toUpperCase() !== "DELETE") return false;
  try { await exportAll(); } catch (_) { if (!confirm("The export did not work. Delete anyway?")) return false; }
  try { G_.layoutP = null; const m = await layoutRead(), ids = (m.sheets || []).filter(z => SC24_TABS.includes(z.properties.title)).map(z => z.properties.sheetId);
    if (ids.length) await api("POST", ":batchUpdate", { requests: ids.map(sheetId => ({ deleteSheet: { sheetId } })) }); } catch (_) {}
  const sid = settings.sheetId;
  alert("Done. Your training sheet is still in your Google Drive" + (sid ? " (docs.google.com/spreadsheets/d/" + sid + ")" : "") + ". Delete it there if you want it gone too.");
  qClear(); await signOutAll(true); return true;
}
/* ================= Old workouts import (Strong, Hevy, any spreadsheet saved as CSV) =================
   One row per set goes to a History tab. Nothing in Log changes. Field names follow real exports:
   Strong: Date, Workout Name, Duration, Exercise Name, Set Order, Weight, Reps, Distance, Seconds, Notes, Workout Notes, RPE
   Hevy: title, start_time, end_time, description, exercise_title, superset_id, exercise_notes, set_index, set_type, weight_kg|weight_lbs, reps, distance_km, duration_seconds, rpe */
const HIST = "History", HIST_HEAD = ["Date", "Time", "Source", "Workout", "Exercise", "Set", "Type", "Weight kg", "Reps", "RPE", "RIR", "Distance", "Seconds", "Notes", "Matches"];
const p2 = n => String(n).padStart(2, "0");
function histDate(s) {   // -> [yyyy-mm-dd, hh:mm] or null. Day-first for slashed dates (UK), unless that cannot be a date.
  s = String(s || "").trim(); let m;
  const tm = (s.match(/(\d{1,2}):(\d{2})/) || []), t = tm[1] ? p2(tm[1]) + ":" + tm[2] : "";
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return [m[1] + "-" + p2(m[2]) + "-" + p2(m[3]), t];
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/)) && MON[m[2].toLowerCase()]) return [m[3] + "-" + p2(MON[m[2].toLowerCase()]) + "-" + p2(m[1]), t];
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/)) && MON[m[1].toLowerCase()]) return [m[3] + "-" + p2(MON[m[1].toLowerCase()]) + "-" + p2(m[2]), t];
  if ((m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/))) { let d = +m[1], mo = +m[2]; if (mo > 12 && d <= 12) [d, mo] = [mo, d]; const y = m[3].length === 2 ? "20" + m[3] : m[3]; return mo <= 12 ? [y + "-" + p2(mo) + "-" + p2(d), t] : null; }
  return null;
}
const nz = v => { const n = num(v); return n == null ? "" : n; };
const kgOfH = (w, unit) => SCI.test(String(w ?? "").trim()) ? NaN : kgOf(w, unit);   // History import: "1e9" as a weight drops the row (histOk), not a set with no weight
// generic header names, lower case, without spaces or symbols
const GEN = { date: /^(date|day|workoutdate|starttime|datetime|when)$/, ex: /^(exercise|exercisename|exercisetitle|movement|lift|name)$/, w: /^(weight|load|kg|weightkg|lbs|lb|weightlbs|weightlb|resistance)$/,
  reps: /^(reps|rep|repetitions|setsxreps|setsreps|setsandreps)$/, set: /^(set|sets|setorder|setindex|setno|setnumber)$/, rpe: /^(rpe)$/, rir: /^(rir|repsinreserve)$/, notes: /^(notes|note|comment|comments)$/, wo: /^(workout|workoutname|title|session)$/ };
const csvDl = text => { const first = text.replace(/^﻿/, "").split(/\r?\n/)[0] || ""; return (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : first.includes("\t") && !first.includes(",") ? "\t" : ","; };
function histRows(text, unit) {   // -> {source, rows:[...HIST_HEAD order], err}
  const dl = csvDl(text);
  const recs = parseCSV(text, dl), H = Object.keys(recs[0] || {}), has = k => H.includes(k), out = [];
  if (!recs.length) return { err: "The file has no rows." };
  if (has("exercise_title") && has("start_time")) {
    const wk = H.find(h => /^weight_(kg|lbs?)$/.test(h)) || "weight_kg";
    for (const r of recs) { const d = histDate(r.start_time); if (!d || !r.exercise_title) continue;
      const ty = (r.set_type || "normal").toLowerCase();
      out.push([d[0], d[1], "Hevy", r.title || "", r.exercise_title, (+r.set_index || 0) + 1, ty === "dropset" ? "drop" : ty, kgOfH(r[wk], wk), nz(r.reps), nz(r.rpe), "", num(r.distance_km) || "", num(r.duration_seconds) || "", r.exercise_notes || "", ""]); }
    return { source: "Hevy", rows: out };
  }
  if (has("Exercise Name") && has("Set Order") && has("Date")) {
    let n = {};
    for (const r of recs) { const d = histDate(r.Date); if (!d || !r["Exercise Name"]) continue;
      if (/^rest timer$/i.test(r["Exercise Name"]) || (!num(r.Reps) && !num(r.Weight) && !num(r.Seconds) && !num(r.Distance))) continue;
      const so = String(r["Set Order"] || "").trim(), key = r.Date + "|" + r["Exercise Name"]; n[key] = (n[key] || 0) + 1;
      const ty = /^w/i.test(so) ? "warmup" : /^d/i.test(so) ? "drop" : /^f/i.test(so) ? "failure" : "normal";
      out.push([d[0], d[1], "Strong", r["Workout Name"] || "", r["Exercise Name"], num(so) || n[key], ty, kgOfH(r.Weight, r["Weight Unit"] || unit), nz(r.Reps), nz(r.RPE), "", num(r.Distance) || "", num(r.Seconds) || "", r.Notes || "", ""]); }
    return { source: "Strong", rows: out };
  }
  return histGeneric(recs, H, unit, "Spreadsheet");
}
function genKeys(H) { const key = {}; for (const h of H) { const k = String(h).toLowerCase().replace(/[^a-z]/g, ""); for (const [f, re] of Object.entries(GEN)) if (!key[f] && re.test(k)) key[f] = h; } return key; }
function histGeneric(recs, H, unit, label, key0) {
  const key = key0 || genKeys(H), out = [];
  const miss = ["date", "ex", "reps"].filter(f => !key[f]).map(f => ({ date: "date", ex: "exercise", reps: "reps" })[f]);
  if (miss.length) return { err: `Could not find a ${miss.join(", ")} column. Name the columns Date, Exercise, Weight, Reps (Set, RPE, RIR and Notes are optional), save as CSV and try again.` };
  const wu = key.w && /lb/i.test(key.w) ? "lb" : unit, n = {};
  for (const r of recs) { const d = histDate(r[key.date]); if (!d || !r[key.ex]) continue; const k2 = d[0] + "|" + r[key.ex]; n[k2] = (n[k2] || 0) + 1;
    const rir = key.rir ? nz(r[key.rir]) : "";
    out.push([d[0], d[1], label, key.wo ? r[key.wo] : "", r[key.ex], key.set ? (num(r[key.set]) || n[k2]) : n[k2], "normal", key.w ? kgOfH(r[key.w], wu) : "", nz(String(r[key.reps] ?? "").replace(/^\s*\d+\s*[x×]\s*/i, "")), key.rpe ? nz(r[key.rpe]) : "", rir, "", "", key.notes ? r[key.notes] : "", ""]); }
  return { source: label, rows: out };
}
/* Me hunt (Kyle 22 Dec): sets that cannot be real are left out of History: a date that does not exist (29 Feb 2026), before 1980
   or after tomorrow, reps under 0 or over 1000 (2147483648 came through), a weight over 1500 kg ("1e9"). */
const histOk = r => { const [y, mo, d] = String(r[0]).split("-").map(Number), dt = new Date(y, mo - 1, d), hi = today0(); hi.setDate(hi.getDate() + 1);
  const n = (v, lo, up) => v === "" || v == null || (typeof v === "number" && v >= lo && v <= up);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d && y >= 1980 && dt <= hi && n(r[7], -500, 1500) && n(r[8], 0, 1000) && n(r[11], 0, 1e6) && n(r[12], 0, 1e6); };
function histClean(rows) { rows.forEach(r => { if (!(r[9] === "" || (typeof r[9] === "number" && r[9] >= 0 && r[9] <= 10))) r[9] = ""; });   // a bad RPE ("8/10") is blanked; the set stays
  const ok = rows.filter(histOk); return { rows: ok, dropped: rows.length - ok.length }; }
/* Me hunt: a small zip can unpack to gigabytes (a zip bomb) and the phone runs out of memory. Each file and the total are
   checked against the sizes in the zip before anything is unpacked. A real wearable or Excel export is far smaller. */
const ZIP_MAX = 60e6;
function unzipSafe(ff, buf, want) { let tot = 0, big = false;   // want: only files whose names match are unpacked or counted (an Excel picture is not)
  const z = ff.unzipSync(buf, { filter: f => { if (want && !want.test(f.name)) return false; tot += f.originalSize; if (f.originalSize > ZIP_MAX || tot > ZIP_MAX) big = true; return !big; } });
  if (big) throw { code: "toobig" }; return z; }
const TOOBIG = "That file is too big to read on the phone (over 60 MB). Export a shorter date range and try again.";
async function importHistory(file) {
  const say = t => { G_.histMsg = t; const el = $("histStatus"); if (el) el.textContent = t; };
  try {
    say("Reading…");
    if (/\.numbers$/i.test(file.name)) return say("The app cannot read Numbers files. In Numbers, use File, Export To, Excel, and pick the new file.");
    if (/\.xls$/i.test(file.name)) return say("That is an old Excel file (.xls). Open it in Excel, save it as .xlsx or CSV, and pick the new file.");
    if (file.size > 20e6) return say(`That file is ${Math.round(file.size / 1e6)} MB. A plan or workout log is far smaller: pick the spreadsheet itself, not a backup or a video.`);
    const head = new Uint8Array(await file.slice(0, 512).arrayBuffer()), kind = fileKind(head);
    if (kind) return say(`${kind === "file" ? "That file is not a spreadsheet" : `That is a ${kind}, not a spreadsheet`}. The app reads .xlsx, .ods and .csv files. Type your plan (Day, Exercise, Sets, Reps) or your workouts (Date, Exercise, Weight, Reps) into a sheet and pick that file.`);
    const res = head[0] === 0x50 && head[1] === 0x4b ? await histXlsx(file) : histText(head[0] === 0xff && head[1] === 0xfe ? new TextDecoder("utf-16le").decode(await file.arrayBuffer()) : head[0] === 0xfe && head[1] === 0xff ? new TextDecoder("utf-16be").decode(await file.arrayBuffer()) : await file.text());
    if (res.err) return say(res.err);
    if (res.plan) { say(""); G_.imp = { plan: res.plan, msg: "", file: file.name }; if (location.hash === "#plan/import") render(); else location.hash = "#plan/import"; return; }
    const cl = histClean(res.rows), left = cl.dropped ? ` ${cl.dropped} row${cl.dropped > 1 ? "s" : ""} with a date or number that cannot be real ${cl.dropped > 1 ? "were" : "was"} left out.` : "";
    if (!cl.rows.length) return say("No sets found in that file." + left);
    G_.histLast = { rows: cl.rows, source: res.source };
    let saved; try { saved = await saveHistory(cl.rows, res.source, say); }
    catch (e) { return say(errSay(e && e.code ? e : { code: "http" }, "The file is fine, but the sets were not saved to your sheet. Sets that did save are not added twice.")); }   // a failed save is not a bad file
    say(saved + left);
  } catch (e) { say(e && e.code === "toobig" ? TOOBIG : e && e.code === "offline" ? "No signal. Try again when you are online." : e && e.code === "auth" ? "Sign in again, then try again." : "Could not read that file. Save it as .xlsx or CSV and try again."); }
  finally { if (G_.histLast && G_.route === "me") render(); }
}
/* Kyle 22 Dec (testers do odd things): a photo or PDF of a plan, or a program renamed .csv, said "The file has no rows".
   The first bytes say what a file is, whatever its name. */
function fileKind(b) {
  const a = i => String.fromCharCode(...b.slice(i, i + 4));
  if ((b[0] === 0xff && b[1] === 0xd8) || a(0) === "\x89PNG" || a(0) === "GIF8" || a(8) === "WEBP" || (a(4) === "ftyp" && /^(hei|hev|mif|avi)/.test(a(8)))) return "photo";
  if (a(0) === "%PDF") return "PDF";
  if (b[0] === 0x4d && b[1] === 0x5a) return "program";
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return "";   // Excel's "Unicode Text" (UTF-16) is text
  return b[0] !== 0x50 && b.includes(0) ? "file" : "";
}
/* A CSV or TSV file: sets with dates go to History; with no dated sets, Day, Exercise, Sets and Reps columns are a plan */
function histText(text) {
  const res = histRows(text, settings.histUnit || "kg");
  if (!res.err && res.rows.length) return res;
  return planOfTabs([{ name: "Plan", rows: parseCSV(text, csvDl(text), true) }]) || res;
}
/* An Excel file (.xlsx, .xlsm) or an OpenDocument file (.ods) read on the phone: every tab with a Date, Exercise and Reps header row gives sets. */
async function histXlsx(file) {
  const tabs = await xlsxTabs(file), rows = [], none = [];
  for (const t of tabs) {
    const s = tabScan(t.rows), key = s && genKeys(s.H);
    if (!key || !key.date || !key.ex || !key.reps) { none.push(t.name); continue; }
    const recs = s.body.map(r => Object.fromEntries(s.H.map((h, c) => [h, r[c] ?? ""])));
    const got = histGeneric(recs, s.H, settings.histUnit || "kg", "Excel: " + t.name, key).rows || [];
    if (got.length) rows.push(...got); else none.push(t.name);
  }
  if (!rows.length) { const p = planOfTabs(tabs); if (p) return p; }   // no dated sets: a plan file (Day, Exercise, Sets, Reps) goes to the plan screen instead
  if (!rows.length) return { err: `No dated sets found in ${file.name}. A tab needs a header row with Date, Exercise and Reps columns (Weight, Set, RPE and Notes are optional). Tabs read: ${none.join(", ") || "none"}.` };
  return { source: "Your Excel file", rows };
}
function planOfTabs(tabs) {
    const pt = tabs.map(t => { const s = tabScan(t.rows), key = s && genKeys(s.H); if (!key || !key.ex) return null;
      if (key.date && (/^date/i.test(key.date) || s.body.some(r => histDate(String(r[s.H.indexOf(key.date)] ?? ""))))) return null;   // a log, not a plan
      const map = {}; for (const [f, h] of Object.entries(key)) map[h] = f === "date" ? "wo" : f;   // "Day 1: Push" is a plan day, not a date
      if (!key.reps) { const c = s.H.findIndex((h, c) => !map[h] && guessCol(s.body.map(r => r[c]))[0] === "reps"); if (c >= 0) map[s.H[c]] = "reps"; }
      return { name: t.name, rows: t.rows, map }; }).filter(Boolean);
    const plan = pt.length ? planFromTabs(pt, schedOf(tabs.map(t => t.rows))) : null;
    return plan ? { plan } : null;
}
// .xlsx -> [{ name, rows: [[cell text]] }]. Dates come out as yyyy-mm-dd (hh:mm), as histDate reads them.
async function xlsxTabs(file) {
  const ff = await loadFflate(), z = unzipSafe(ff, new Uint8Array(await file.arrayBuffer()), /(\.(xml|rels)|^mimetype)$/i);
  if (z.mimetype && /opendocument\.spreadsheet/.test(ff.strFromU8(z.mimetype))) return odsTabs(ff, z);
  const xml = n => z[n] ? new DOMParser().parseFromString(ff.strFromU8(z[n]), "application/xml") : null;
  const tags = (d, t) => d ? [...d.getElementsByTagNameNS("*", t)] : [], txt = el => tags(el, "t").map(t => t.textContent).join("");   // any prefix: <row> and <x:row>
  const ss = tags(xml("xl/sharedStrings.xml"), "si").map(txt), st = xml("xl/styles.xml"), fmt = {};
  tags(st, "numFmt").forEach(f => fmt[f.getAttribute("numFmtId")] = f.getAttribute("formatCode") || "");
  const isDate = tags(tags(st, "cellXfs")[0], "xf").map(x => { const id = +x.getAttribute("numFmtId"); return (id >= 14 && id <= 17) || id === 22 || /[dy]/i.test(String(fmt[id] || "").replace(/"[^"]*"|\[[^\]]*\]/g, "")); });
  const d1904 = tags(xml("xl/workbook.xml"), "workbookPr").some(w => /^(1|true)$/.test(w.getAttribute("date1904") || ""));   // old Mac Excel counts days from 1904
  const serial = v => { if (d1904) v += 1462; const d = new Date(Math.round((v - 25569) * 864e5)).toISOString(); return d.slice(0, 10) + (v % 1 ? " " + d.slice(11, 16) : ""); };
  const colOf = ref => [...String(ref).replace(/\d/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const rel = {}; tags(xml("xl/_rels/workbook.xml.rels"), "Relationship").forEach(r => rel[r.getAttribute("Id")] = r.getAttribute("Target") || "");
  return tags(xml("xl/workbook.xml"), "sheet").map(sh => {
    const tg = rel[sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || sh.getAttribute("r:id")] || "", rows = [];
    tags(xml(tg.startsWith("/") ? tg.slice(1) : "xl/" + tg), "row").forEach(r => {
      const out = []; let c0 = -1;
      for (const c of tags(r, "c")) {
        const ci = c.getAttribute("r") ? colOf(c.getAttribute("r")) : c0 + 1, t = c.getAttribute("t"), v = (tags(c, "v")[0] || {}).textContent ?? ""; c0 = ci;
        out[ci] = t === "s" ? ss[+v] ?? "" : t === "inlineStr" ? txt(c) : t === "b" ? (v === "1" ? "TRUE" : "FALSE") : (t && t !== "n") || v === "" ? v : isDate[+c.getAttribute("s") || 0] ? serial(+v) : v;
      }
      rows[r.getAttribute("r") ? +r.getAttribute("r") - 1 : rows.length] = Array.from(out, x => x ?? "");
    });
    return { name: sh.getAttribute("name") || "Sheet", rows: Array.from(rows, x => x || []) };
  });
}
/* .ods (LibreOffice, OpenOffice): content.xml holds every tab. A merged area is a covered cell (blank, as in .xlsx); a run of
   the same cell or row is written once with a repeat count (a sheet's empty tail repeats about a million times: capped). */
function odsTabs(ff, z) {
  const N = { t: "urn:oasis:names:tc:opendocument:xmlns:table:1.0", o: "urn:oasis:names:tc:opendocument:xmlns:office:1.0", x: "urn:oasis:names:tc:opendocument:xmlns:text:1.0" };
  const doc = new DOMParser().parseFromString(ff.strFromU8(z["content.xml"] || new Uint8Array()), "application/xml"), at = (el, ns, n) => el.getAttributeNS(N[ns], n) || "";
  // one budget for the whole file: a 26 KB file of 3,000 tables of repeats ran the tab out of memory (review 22 Dec)
  let left = 200000;
  return [...doc.getElementsByTagNameNS(N.t, "table")].filter(t => t.parentNode && t.parentNode.localName === "spreadsheet").slice(0, 50).map(t => {
    const rows = [];
    for (const r of t.getElementsByTagNameNS(N.t, "table-row")) {
      if (rows.length >= 5000 || left <= 0) break;
      const out = [];
      for (const c of r.children) { if (!/^(covered-)?table-cell$/.test(c.localName)) continue;
        const ty = at(c, "o", "value-type"), d = at(c, "o", "date-value");
        const v = ty === "date" && d ? d.slice(0, 10) + (/T(?!00:00)\d\d:\d\d/.test(d) ? " " + d.slice(11, 16) : "") : /^(float|percentage|currency)$/.test(ty) ? at(c, "o", "value") : [...c.getElementsByTagNameNS(N.x, "p")].map(p => p.textContent).join(" ");
        const n = Math.min(+at(c, "t", "number-columns-repeated") || 1, v ? 100 : 30); for (let k = 0; k < n && out.length < 200; k++) out.push(v); }
      while (out.length && out[out.length - 1] === "") out.pop();
      const n = Math.min(+at(r, "t", "number-rows-repeated") || 1, out.length ? 1000 : 1); for (let k = 0; k < n && rows.length < 5000 && left > 0; k++) { rows.push(out.slice()); left -= out.length + 1; }
    }
    return { name: at(t, "t", "name") || "Sheet", rows };
  });
}
async function saveHistory(rows, source, say) {
    const res = { rows, source };
    const cache = {}; for (const r of res.rows) r[14] = cache[r[4]] ?? (cache[r[4]] = libMatch(r[4]));
    const meta = await api("GET", "?fields=sheets.properties.title");
    if (!(meta.sheets || []).some(s => s.properties.title === HIST)) {
      await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: HIST, gridProperties: { rowCount: 1000, columnCount: HIST_HEAD.length, frozenRowCount: 1 } } } }] });
      await api("PUT", "/values/" + encodeURIComponent(HIST + "!A1") + "?valueInputOption=RAW", { values: [HIST_HEAD] });
    }
    const [have] = await getRanges([HIST + "!A2:F"]), seen = new Set((have || []).map(v => [v[0], v[1], v[4], v[5]].join("|")));
    const fresh = res.rows.filter(r => !seen.has([r[0], r[1], r[4], r[5]].join("|")));
    if (!fresh.length) return `Nothing new: those ${res.source} sets are already in History.`;
    for (let k = 0; k < fresh.length; k += 2000) { say(`Saving ${Math.min(k + 2000, fresh.length)} of ${fresh.length} sets…`);
      await api("POST", "/values/" + encodeURIComponent(HIST + "!A:O") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { values: fresh.slice(k, k + 2000).map(r => r.map(textSafe)) }); }
    const days = new Set(fresh.map(r => r[0])).size, ex = new Set(fresh.map(r => r[4])), matched = [...ex].filter(n => cache[n]).length;
    return `${res.source}: ${fresh.length} sets over ${days} workout day${days > 1 ? "s" : ""}. ${matched} of ${ex.size} exercises matched to Plan › Exercises.`;
}
/* Read the user's own tabs (their old tracking sheet): every tab that is not one of the app's, where a header row in the
   first 15 rows has a date, an exercise and a reps column. Tabs without dates (plans, one tab per week) are listed, not guessed. */
const APP_TABS = ["Start Here", "Log", "Daily", "Weekly Review", "Program", "Insights", "Tape", "Tape Summary", "Targets", "Library", "Stages", "Machines", "Feedback", HIST];
async function importOwnTabs() {
  const say = t => { G_.histMsg = t; const el = $("histStatus"); if (el) el.textContent = t; };
  const src = settings.sheetFrom || settings.sheetId;
  try {
    say("Reading your tabs…");
    const m = await sheetsCall("GET", SS + "/" + encodeURIComponent(src) + "?fields=sheets.properties.title");
    const tabs = (m.sheets || []).map(s => s.properties.title).filter(t => !APP_TABS.includes(t));
    if (!tabs.length) return say("Your sheet has no tabs of its own to read.");
    const j = await sheetsCall("GET", SS + "/" + encodeURIComponent(src) + "/values:batchGet?" + tabs.map(t => "ranges=" + encodeURIComponent(`'${t.replace(/'/g, "''")}'!A1:Z3000`)).join("&") + "&valueRenderOption=FORMATTED_VALUE");
    const scan = [], skipped = [];
    (j.valueRanges || []).forEach((vr, k) => {
      const t = tabScan(vr.values || []); if (!t) { skipped.push(tabs[k]); return; }
      const { H, body } = t;
      const map = Object.fromEntries(Object.entries(genKeys(H)).map(([f, h]) => [h, f]));
      for (const [h, f] of Object.entries(map)) if (f === "date") { const ci = H.indexOf(h), vals = body.map(r => r[ci]).filter(x => String(x || "").trim()); if (vals.filter(x => histDate(x)).length < vals.length / 2) map[h] = "wo"; }   // "Day: Mon" is a plan day, not a date
      scan.push({ tab: tabs[k], H, body, map: Object.assign(map, (settings.colMap || {})[tabs[k]] || {}) });
    });
    if (!scan.length) return say(`No training tabs found. Tabs read: ${tabs.join(", ")}.`);
    if (scan.some(s => s.H.some(h => !s.map[h]))) { say("Match your columns…"); await askColumns(scan); }
    else for (const s of scan) (settings.colMap = settings.colMap || {})[s.tab] = s.map;   // every header known: Plan › Import still needs the map
    const all = [], plans = [];
    for (const s of scan) {
      const key = {}; for (const [h, f] of Object.entries(s.map)) if (GEN[f] && !key[f]) key[f] = h;
      const recs = s.body.map(r => Object.fromEntries(s.H.map((h, c) => [h, r[c] ?? ""])));
      if (key.date && key.ex && key.reps) { const res = histGeneric(recs, s.H, settings.histUnit || "kg", "My sheet: " + s.tab, key); if (res.rows) all.push(...res.rows); }
      else if (key.ex) plans.push(s.tab);
    }
    settings.planTabs = plans; settings.planSched = plans.length ? schedOf((j.valueRanges || []).map(vr => vr.values || [])) : {};
    // a new person whose file writes out the week (Mon Push ... Thu Rest): setup starts with those training days and "I have my own plan"
    const sd = (settings.planSched[""] || []).map(d => [...WDAYS, "sun"].indexOf(d)).sort((a, b) => a - b);
    if (plans.length && !ls.get("gl.onboarded")) { settings.split = "own"; if (sd.length && !(settings.wdays || []).length) { settings.wdays = sd; settings.days = sd.length; } }
    saveSettings();
    const tail = (plans.length ? ` Plan tab${plans.length > 1 ? "s" : ""} kept for your plan: ${plans.join(", ")}.` : "") + (skipped.length ? ` Not training tabs: ${skipped.join(", ")}.` : "");
    if (!all.length) return say(plans.length ? tail.trim() + " Tap Use my plan to see it." : "No dated sets found." + tail);   // a plan file is not a log with nothing in it
    say((await saveHistory(all, "Your sheet", say)) + tail);
  } catch (e) { say(errSay(e, "Could not read your sheet.")); }
}
// header row = the row in the first 15 with the most known column names (at least 2); null when there is none
function tabScan(v) {
  let hi = -1, best = 1;
  for (let r = 0; r < Math.min(HEAD_ROWS, v.length); r++) { const n = Object.keys(genKeys(v[r] || [])).length; if (n > best) { best = n; hi = r; } }
  if (hi < 0) return null;
  return { H: v[hi].map((h, c) => String(h || "").trim() || "Column " + colName(c)), body: v.slice(hi + 1).filter(r => r.some(x => String(x).trim())) };
}
/* "What does this column do?" for every column the auto-match could not name. Options = the app's fields, best guess
   from the column's values first; Other lets them type it, and that answer is sent to the owner with the feedback. */
const COLF = [["date", "Date"], ["ex", "Exercise"], ["w", "Weight"], ["reps", "Reps"], ["set", "Set or sets"], ["rpe", "RPE"], ["rir", "RIR"], ["notes", "Notes"], ["wo", "Workout or day"], ["skip", "Not needed"]];
function guessCol(vals) {
  const v = vals.map(x => String(x || "").trim()).filter(Boolean).slice(0, 20); if (!v.length) return ["skip"];
  const all = re => v.every(x => re.test(x)), nums = v.map(num).filter(n => n != null);
  const g = [];
  if (v.every(x => histDate(x))) g.push("date");
  if (nums.length === v.length) { const mx = Math.max(...nums); if (mx <= 10 && v.some(x => /\./.test(x))) g.push("rpe"); if (mx <= 5) g.push("rir", "set"); if (mx <= 30) g.push("reps"); if (mx > 5) g.push("w"); }
  else if (all(/^\d+\s*[-–x×]\s*\d+(\s*[-–]\s*\d+)?$/)) g.push("reps");   // 8-12, 3x10, 4x4-6
  else if (v.filter(x => /^\d+(\.\d+)?\s*(kg|lb)s?\b/i.test(x)).length >= v.length / 2) g.push("w");   // 36kg, 35kg single, stack
  else if (v.some(x => /[a-z]{3,}/i.test(x))) g.push(v.some(x => x.split(/\s+/).length > 5) ? "notes" : "ex", "wo", "notes");
  return [...new Set(g)];
}
function askColumns(scan) {
  return new Promise(done => {
    let el = $("colsheet"); if (!el) { el = document.createElement("div"); el.id = "colsheet"; el.className = "sheet"; document.body.append(el); }
    const other = {}; for (const s of scan) s.asked = s.H.filter(h => !s.map[h]);
    const draw = () => {
      el.innerHTML = `<div class="sheethead"><span></span><h2>Your columns</h2><span></span></div><div class="sheetbody">
        ${scan.map((s, si) => !s.asked.length ? "" : `<section class="card"><h3>${esc(s.tab)}</h3>${s.H.map((h, ci) => { if (!s.asked.includes(h)) return "";
          const sample = s.body.slice(0, 3).map(r => r[ci]).filter(x => String(x || "").trim()), gs = guessCol(s.body.map(r => r[ci])), opts = [...gs, ...COLF.map(f => f[0]).filter(f => !gs.includes(f))];
          return `<div class="f wide colq"><label>What does “${esc(h)}” do?<span class="u">${sample.length ? "e.g. " + esc(sample.join(", ")) : "empty so far"}</span></label>
            <div class="chips" data-col="${si}|${ci}">${opts.map(f => `<button type="button" data-v="${f}" class="${s.map[h] === f ? "on" : ""}">${esc(COLF.find(x => x[0] === f)[1])}</button>`).join("")}<button type="button" data-v="other" class="${s.map[h] === "other" ? "on" : ""}">Other</button></div>
            ${s.map[h] === "other" ? `<input type="text" class="txt" data-other="${si}|${ci}" placeholder="What is it?" value="${esc(other[si + "|" + ci] || "")}">` : ""}</div>`; }).join("")}</section>`).join("")}
        <button type="button" class="btn full" data-act="colsdone">Done</button></div>`;
    };
    el.addEventListener("click", ev => {
      const b = ev.target.closest("button"); if (!b) return; ev.stopImmediatePropagation();
      if (b.dataset.act === "colsdone") {
        settings.colMap = settings.colMap || {};
        for (const s of scan) settings.colMap[s.tab] = Object.fromEntries(Object.entries(s.map).filter(([, f]) => f !== "other"));
        saveSettings();
        const notes = Object.entries(other).filter(([, t]) => t.trim()).map(([k, t]) => { const [si, ci] = k.split("|").map(Number); return `${scan[si].tab} / ${scan[si].H[ci]}: ${t.trim()}`; });
        if (notes.length) formFeedback([new Date().toISOString().slice(0, 16).replace("T", " "), CFG.version || "", "setup · columns", "Column", notes.join("\n")]);
        el.classList.remove("on"); setTimeout(() => el.remove(), 300); return done();
      }
      const g = b.parentElement.dataset.col; if (!g) return;
      const [si, ci] = g.split("|").map(Number); scan[si].map[scan[si].H[ci]] = b.dataset.v;
      draw(); if (b.dataset.v === "other") el.querySelector(`[data-other="${g}"]`)?.focus();
    }, true);
    el.addEventListener("input", ev => { const k = ev.target.dataset.other; if (k) other[k] = ev.target.value; });
    draw(); requestAnimationFrame(() => el.classList.add("on"));
  });
}
function planFromHistory(rows) {
  const ok = rows.filter(r => ["normal", "failure", ""].includes(String(r[6] || "normal")) && num(r[8]) > 0);
  if (!ok.length) return null;
  const last = ok.reduce((m, r) => r[0] > m ? r[0] : m, ""), from = new Date(new Date(last).getTime() - 27 * 864e5).toISOString().slice(0, 10);
  const rec = ok.filter(r => r[0] >= from), WDN = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const ses = new Map();   // name -> { dates:Set, wd:{}, ex: Map(name -> { pos:[], sets:{date:n}, reps:[], rpe:[] }) }
  for (const r of rec) {
    const wd = new Date(r[0] + "T12:00:00").getDay(), name = String(r[3] || "").trim() || WDN[wd][0].toUpperCase() + WDN[wd].slice(1);
    const s = ses.get(name) || (ses.set(name, { name, dates: new Set(), wd: {}, ex: new Map() }), ses.get(name));
    if (!s.dates.has(r[0])) { s.dates.add(r[0]); s.wd[wd] = (s.wd[wd] || 0) + 1; }
    const e = s.ex.get(r[4]) || (s.ex.set(r[4], { name: r[4], first: {}, sets: {}, reps: [], rpe: [] }), s.ex.get(r[4]));
    if (e.first[r[0]] == null) e.first[r[0]] = Object.keys(e.first).length + s.ex.size * 100;
    e.sets[r[0]] = (e.sets[r[0]] || 0) + 1; e.reps.push(num(r[8])); if (num(r[9])) e.rpe.push(num(r[9]));
  }
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : null; };
  const q = (a, f) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(f * b.length))]; };
  let list = [...ses.values()].sort((a, b) => b.dates.size - a.dates.size).slice(0, 6);
  list = list.map(s => {
    const order = [...s.ex.values()].map((e, k) => ({ e, k })).sort((a, b) => a.k - b.k).map(o => o.e)
      .filter(e => Object.keys(e.sets).length >= Math.min(2, s.dates.size) || s.dates.size === 1);
    const wd = +Object.entries(s.wd).sort((a, b) => b[1] - a[1])[0][0];
    return { name: s.name, day: wd >= 1 && wd <= 6 ? WDN[wd] : "", count: s.dates.size, ex: order.map(e => {
      const lo = q(e.reps, .25), hi = q(e.reps, .75), rpe = med(e.rpe);
      return { name: e.name, sets: Math.max(1, Math.min(REPS.length, Math.round(med(Object.values(e.sets))))), reps: lo === hi ? String(lo) : lo + "-" + hi, rir: rpe != null ? String(Math.max(0, Math.round(10 - rpe))) : "1-2", group: guessGroup(e.name) };
    }) };
  }).filter(s => s.ex.length);
  if (!list.length) return null;
  const days = list.map(s => s.day); if (!(days.every(Boolean) && new Set(days).size === days.length)) list.forEach(s => s.day = "");
  else list.sort((a, b) => WDN.indexOf(a.day) - WDN.indexOf(b.day));
  return { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: list })) };
}
let parkBusy = false;
async function parkTap(act, id) {
  const find = () => { const p = parked(), i = p.findIndex(x => String(x.id) === id); return { p, i, it: p[i] }; }, it = find().it;
  if (parkBusy || !it || it.sid !== settings.sheetId) return;
  if (act === "parkdel" && !confirm(`Delete this change? It was for ${parkCells(it)} and it is not in your sheet.`)) return;
  if (CV() || G_.PRACTICE) return;
  if (act === "parksend") {
    parkBusy = true; let ask = "";
    try { ask = await parkAsk(it); } finally { parkBusy = false; }
    if (ask && !confirm(ask)) return;
  }
  const { p, i } = find(); if (i < 0) return;   // another window has sent or deleted it
  if (act === "parksend") { const q = { ...(it.q || {}), data: it.data, t: Date.now(), id: qid() }; G_.queue.push(q); qKeep(); if (G_.qFull) { G_.queue.splice(G_.queue.indexOf(q), 1); qKeep(); return; } }
  p.splice(i, 1); ls.set("gl.parked", p);
  if (act === "parksend") { syncBadge(); flush().then(ok => { if (ok) refresh(false); }); }
  render(); }
// the question before "Send again": "" = the cells are empty or already hold these values, in the same block
async function parkAsk(it) {
  const other = it.st && G_.start && it.st !== isoOf(G_.start), d = it.data.filter(w => w && w.range && Array.isArray(w.values)), say = v => v.map(c => String(c ?? "")).join(", ").replace(/(, )+$/, "") || "nothing";
  const ids = Object.entries((it.q || {}).k || {}).filter(([id]) => id !== "_n"), nameAt = id => { const [tab, r] = id.split("!"), t = ROWKEY[tab]; return `${tab}!${colName(t[2])}${r}:${colName(t[3])}${r}`; };
  let now = null; if (!G_.queue.length) try {   // a waiting change can be for the same cells
    const got = await getRanges([...d.map(w => w.range), ...ids.map(([id]) => nameAt(id))], 20000);
    if (ids.every(([, key], n) => keyJoin((got[d.length + n] || [])[0] || []) === key)) now = got;   // else the exercise moved: these cells are another one's
  } catch (_) {}
  const hit = []; if (now) d.forEach((w, k) => w.values.forEach((row, r) => { const has = ((now[k] || [])[r] || []); if ((row || []).some((c, n) => c != null && String(has[n] ?? "") !== "" && String(has[n]) !== String(c))) hit.push(`${w.range} holds ${say(has)}. The change writes ${say(row || [])}.`); }));
  if (now && !hit.length && !other) return "";
  return (other ? `This change was made when Week 1 started on ${fmtDate(parseDay(it.st))}. Week 1 now starts on ${fmtDate(G_.start)}, so ${parkCells(it)} can belong to another session. ` : "") + (now ? hit.slice(0, 3).join(" ") + (hit.length > 3 ? ` ${hit.length - 3} more rows change too.` : "") : `The app cannot check now what ${parkCells(it)} holds.`) + " Send the change and replace what these cells hold?";
}
// the steps of UPGRADES above layout number at; app.js runUpgrades() has sent the waiting changes and holds the new ones
async function upSteps(at, stamp) {
  for (let v = at + 1; v <= LV(); v++) { const st = UPGRADES[v - LAYOUT_BASE - 1];
    if (st.moves && (await backupSheet(true)) !== "made") return "nobackup";
    const data = (await st.run()) || [];
    const send = () => api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data: [...data, stamp(v)] }, 20000);
    try { try { await send(); } catch (e) { if (!(e && e.code === "http" && e.status === 400 && (await growFor([...data, stamp(v)])))) throw e; await send(); } }   // a new column past the tab's last one: the tab grows, then one more try
    catch (e) { const [lv] = await getRanges(["'App settings'!E2"]); if (+((lv || [])[0] || [])[0] !== v) throw e; }   // the answer was lost: the sheet itself says if the step landed
    G_.sheetLayoutV = v; tabOk("set", { lv: v }); }
  return "done";
}
// Plan > Start the next block
const nbBlank = (r, c) => Array.from({ length: r }, () => Array(c).fill(""));
async function nbMeta() {
  const m = await api("GET", "?fields=sheets.properties(sheetId,title)"), sh = (m.sheets || []).map(z => z.properties);
  const ns = sh.map(z => (String(z.title).match(/^Block (\d+) Log$/) || [])[1]).filter(Boolean).map(Number), last = ns.length ? Math.max(...ns) : 0;
  return { sh, last };
}
function nbTops() {   // the last logged session of each lift in this block, as the card shows it
  const best = {};
  for (const y of G_.rows) if (loggedSets(y) && num(y.load) != null) { const k = mk(y); if (!best[k] || tkey(y) > tkey(best[k])) best[k] = y; }
  const out = {}; for (const k in best) out[k] = setsText(best[k]); return out;
}
async function nbCheck() {
  nb.st = "busy"; nb.msg = ""; render();
  try {
    if (!(await flush()) || G_.queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." };
    const { sh, last } = await nbMeta();
    if (!sh.some(z => z.title === NB_TAB)) throw { code: "plan", msg: `There is no "${NB_TAB}" tab yet. Build a block above and ${tapWord()} Save to my sheet.` };
    const [v] = await getRanges([`'${NB_TAB}'!A1:I2000`]), plan = nbParse(v);
    if (!plan) throw { code: "plan", msg: `The app could not read the "${NB_TAB}" tab. Build the block again and save it.` };
    await nbReady(plan, last);
  } catch (e) { nb.st = ""; nb.plan = null; nb.msg = nbErr(e); }
  render();
}
/* Friend 21 Dec: an imported plan met a block with a logged set and stopped at "Finish it first". It now goes to this same
   card: the old block is copied to "Block N" tabs, checked, then cleared, and Archive and start is the confirm step. */
async function nbReady(plan, last) {
    const chk = planCheck(plan, true); if (chk.err) throw { code: "plan", msg: chk.err };
    let have = false;
    if (last) { const [live, old] = await getRanges(["Log!A5:AV700", `'Block ${last} Log'!A5:AV700`]); have = nbSame(live, old); }
    nb.plan = plan; nb.have = have; nb.n = have ? last : last + 1; nb.st = ""; nb.msg = (chk.warn || []).join(" ");
}
async function nbFromImport(plan) {
  nb.st = "busy"; nb.msg = ""; nb.date = nbFirstDay(); if (location.hash !== "#plan/build") { location.hash = "#plan/build"; await new Promise(r => setTimeout(r, 0)); } render();
  try { if (!(await flush()) || G_.queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." }; await nbReady(planClean(plan), (await nbMeta()).last); G_.imp = null; }
  catch (e) { nb.st = ""; nb.plan = null; nb.msg = nbErr(e); }
  render(); const c = document.getElementById("nbcard"); if (c) c.scrollIntoView({ block: "start" });
}
async function nbGo() {
  const plan = nb.plan; if (!plan || nb.st === "busy") return;
  const de = nbDateErr(nb.date); if (de) { nb.msg = de; render(); return; }
  nb.st = "busy"; nb.msg = ""; render();
  let step = "check", written = false, pend = null; const keep = { prog: G_.D.prog, targets: JSON.parse(JSON.stringify(G_.D.targets || [])) }, wdK = [settings.wdays, settings.days];
  try {
    // a whole copy of the sheet in Drive before the largest write the app makes; a copy that fails does not stop the new block (Me > App says so)
    await flush().catch(() => false);
    try { await Promise.race([backupSheet(true), new Promise(ok => setTimeout(ok, 20000))]); } catch (_) {}
    if (!(await flush()) || G_.queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." };
    const { sh, last } = await nbMeta();
    let n = last + 1, have = false;
    if (last) { const [live, old] = await getRanges(["Log!A5:AV700", `'Block ${last} Log'!A5:AV700`]); if (nbSame(live, old)) { have = true; n = last; } }
    if (!have) {
      step = "archive";
      const ids = new Set(sh.map(z => z.sheetId)), reqs = [], tail = [];
      NB_ARCH.forEach((t, k) => { const src = sh.find(z => z.title === t); if (!src) return; let id; do { id = 100000000 + Math.floor(Math.random() * 1900000000); } while (ids.has(id)); ids.add(id);
        reqs.push({ duplicateSheet: { sourceSheetId: src.sheetId, insertSheetIndex: sh.length + k, newSheetId: id, newSheetName: `Block ${n} ${t}` } });
        tail.push({ copyPaste: { source: { sheetId: id }, destination: { sheetId: id }, pasteType: "PASTE_VALUES" } }); });
      await api("POST", ":batchUpdate", { requests: [...reqs, ...tail] });
      step = "compare";
      const [live, old] = await getRanges(["Log!A5:AV700", `'Block ${n} Log'!A5:AV700`]);
      if (!nbSame(live, old)) throw { code: "plan", msg: `The copy in "Block ${n} Log" is not the same as your Log, so nothing was cleared. Your block is as it was. You can delete the "Block ${n} ..." tabs and try again.` };
    }
    step = "write";
    const tr = tgtRow("Week 1 start"); if (!tr) throw { code: "plan", msg: 'The Targets tab has no "Week 1 start" row. Nothing was cleared.' };
    const tops = nbTops(), oldStart = isoOf(G_.start), extra = [
      { range: "Log!H5:T700", values: nbBlank(696, 13) }, { range: "Log!AD5:AV700", values: nbBlank(696, 19) },
      { range: `Log!A${ADD0}:F${ADDN}`, values: nbBlank(ADDN - ADD0 + 1, 6) }, { range: `Log!AA${ADD0}:AC${ADDN}`, values: nbBlank(ADDN - ADD0 + 1, 3) },
      { range: `Daily!G${D0}:I${DLAST}`, values: nbBlank(DLAST - D0 + 1, 3) }, { range: `Daily!K${D0}:AD${DLAST}`, values: nbBlank(DLAST - D0 + 1, 20) },
      { range: `Daily!AF${D0}:AK${DLAST}`, values: nbBlank(DLAST - D0 + 1, 6) }, { range: `Daily!AM${D0}:BF${DLAST}`, values: nbBlank(DLAST - D0 + 1, 20) }, { range: `Daily!BK${D0}:BP${DLAST}`, values: nbBlank(DLAST - D0 + 1, 6) },
      ...["BC", "BH", "BM", "BO", "BP"].map(c => ({ range: `'Weekly Review'!${c}7:${c}31`, values: nbBlank(25, 1) })),
      { range: `Targets!B${tr}`, values: [[nb.date]] }];
    // the new week 1 start and an empty Program, so that the plan writer works out days and dates for the new block
    if (settings.wdaysNext) { settings.wdays = settings.wdaysNext; settings.days = settings.wdays.length; }   // #305: days picked in an Intro replay mid-block
    G_.D.targets[tr - 1][1] = nb.date; G_.D.prog = []; digest();
    pend = { sid: settings.sheetId, n, date: nb.date, at: isoOf(today0()), tops, oldStart, pd: plan.weeks[0].sessions.length, wdays: settings.wdaysNext ? settings.wdays : null };
    ls.set("gl.nbPending", pend);
    await writePlan(plan, { force: true, extra, done: () => { written = true; nbFinish(pend); } });
    nb.st = "done"; nb.n = n; nb.plan = null; nb.msg = `Week 1 starts ${fmtDate(parseDay(nb.date))}. Your last block is in the "Block ${n} ..." tabs of your sheet.`;
    const pf = planFor(today0()); G_.week = pf && pf.week > 0 ? pf.week : 1; G_.day = pf && pf.week > 0 && pf.code ? pf.code : null;   // 21 Dec: day kept the old block's pick, Train said "No session here"
  } catch (e) {
    if (written) { nb.st = "done"; nb.plan = null; nb.msg = `The new block is in your sheet, but the app could not read it back. Open the app again when you are online.`; }
    else {
      G_.D.prog = keep.prog; G_.D.targets = keep.targets; [settings.wdays, settings.days] = wdK; digest(); nb.st = "";
      // no answer (signal lost, Google busy): the write may be in the sheet. Ask the sheet now; with no signal, the next read settles it.
      const unsure = step === "write" && e && (e.code === "offline" || retryable(e)); let landed = null;
      if (unsure) try { if (pend) ls.set("gl.nbPending", pend); const [tg, lg] = await Promise.race([getRanges(["Targets!A1:B24", "Log!A5:R700"]), new Promise((_, no) => setTimeout(no, 6000))]); landed = nbSettle(tg, lg, true); } catch (_) {}   // false here = not in the sheet now; the note stays for the next full read, in case Google applies the write late
      else if (pend) ls.del("gl.nbPending");   // only a note this press wrote; a press that failed before the write leaves an earlier note for the next read
      if (landed) { nb.st = "done"; nb.plan = null; nb.msg = `The new block is in your sheet. Your last block is in the "Block ${(settings.lastBlock || {}).n} ..." tabs of your sheet.`; try { await loadAll(); } catch (_) {} }
      else nb.msg = unsure && landed === null ? "The connection dropped while the new block was written, so the app cannot tell yet if it is in your sheet. It checks the next time it reads your sheet. Do not start the block again before then."
        : step === "write" && !(e && e.code === "plan") ? "The copy tabs are made, but the new block was not written. Your block is as it was. Try again when you are online." : nbErr(e);
    }
  }
  render();
}
/* The sheet is lost: the backup copies in the person's Drive, newest first. "Use" makes a NEW sheet from the chosen copy
   (the copy stays as it is), points the app at it, then sends the changes that still wait on this phone. */
const bakDay = f => new Date(f.createdTime).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) + ", " + new Date(f.createdTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });   // two copies can have the same day
async function bakPick() {
  const bn = $("banner"), tail = `<button type="button" data-act="repick">Pick my sheet</button> <button type="button" data-act="othersheet">Use another sheet</button>`;
  bn.dataset.kind = "pick"; bn.innerHTML = `<div class="msg warn">Looking for backup copies in your Google Drive.</div>`;
  try {
    const q = encodeURIComponent("appProperties has { key='gn' and value='backup' } and trashed=false");
    const all = ((await (await gfetch(`${DRV}?q=${q}&orderBy=createdTime desc&pageSize=200&fields=files(id,name,createdTime,appProperties)`)).json()).files || []).filter(f => f.id !== settings.sheetId);   // never the working sheet itself (a sheet made from a copy)
    const mine = all.filter(f => (f.appProperties || {}).src === settings.sheetId), list = mine.length ? mine : all;   // a sheet restored before has copies under its old id
    if (!list.length) { bn.innerHTML = `<div class="msg warn"><b>There is no backup copy in this Google account.</b> Restore your sheet from the Bin in Google Drive and pick it, or use another sheet.<br>${tail}</div>`; return; }
    bn.innerHTML = `<div class="msg warn"><b>${mine.length ? "Backup copies of your sheet" : "Backup copies in your Google Drive"}, newest first.</b> The app makes a new sheet from the copy you choose. The copy stays in your Google Drive. Entries made after the date of the copy are not in it${G_.queue.length ? `, except the ${G_.queue.length} change${G_.queue.length > 1 ? "s" : ""} that still wait${G_.queue.length > 1 ? "" : "s"} on this phone` : ""}.<br>${list.map(f => `<button type="button" data-act="bakuse" data-id="${esc(f.id)}" data-day="${esc(bakDay(f))}" style="margin:4px 4px 0 0">${esc(bakDay(f))}</button>`).join("")}<br>${tail}</div>`;
  } catch (e) { pickBanner(e && e.code === "auth" ? "Your Google sign-in ran out. Sign in again, then try again." : "The app could not read the list of backup copies. Check your connection and try again."); }
}
/* All that the app must know about the new sheet is read BEFORE the switch. The switch itself (parked changes, queue, sheet id)
   is written in one go, so an app that closes at any moment is on the old sheet with every change, or on the new one with
   every change in its place. A copy that stops before the switch leaves one spare sheet in Drive and changes nothing here. */
let bakGo = false;
async function bakUse(id, day) {
  if (bakGo || !confirm(`Use the copy from ${day}? The app makes a new sheet from it and uses that sheet from now on.`)) return;
  const bn = $("banner"); bn.innerHTML = `<div class="msg warn">Making a new sheet from the copy of ${esc(day)}.</div>`; bakGo = true;
  try {
    // its own marks and folder: a copy can take over those of the backup, and the clean-up of old copies must never see the working sheet
    const r = await gfetch(`${DRV}/${encodeURIComponent(id)}/copy?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: `Gym Nut training log (from the backup of ${day})`, parents: ["root"], appProperties: { gn: "log", src: "" } }) });
    const nid = (await r.json()).id; if (!nid) throw 0;
    const at = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(nid);
    const tg = ((await (await gfetch(`${at}/values:batchGet?ranges=${encodeURIComponent("Targets!A1:B24")}`)).json()).valueRanges || [{}])[0].values || [];
    const w1 = (tg.find(v => String((v || [])[0] || "").startsWith("Week 1 start")) || [])[1], d = parseDay(w1) || parseDayText(w1);
    const last = Math.max(0, ...((await (await gfetch(at + "?fields=sheets.properties(title)")).json()).sheets || []).map(z => +(String(z.properties.title).match(/^Block (\d+) /) || [])[1] || 0));
    /* The waiting changes are addressed by row. They fit the new sheet only when it holds the SAME block as the phone does. A
       copy made before "Start the next block" holds the block before: the changes are parked (kept, not sent). */
    const old = settings.sheetId, same = d && G_.start && isoOf(d) === isoOf(G_.start), pk = parked();
    const mv = same ? [] : G_.queue.filter(it => (it.data || []).some(z => /^'?(Log|Daily|Program|Weekly Review|Targets)'?!/.test(z && z.range || ""))), n = mv.length;
    pk.forEach(it => { if (it.sid === old) it.sid = nid; });
    for (const it of mv) pk.push({ ...parkOf([it], nid, "It was made for another block than the one in the backup copy."), own: 1 });   // own: the app's reason, not Google's
    ls.set("gl.parked", pk);
    if (parked().length !== pk.length) { pickBanner("This phone's storage is full, so the app cannot keep the changes that wait. Free some storage, then try again."); return; }
    settings.sheetId = nid; if (settings.lastBlock && settings.lastBlock.n > last) delete settings.lastBlock;   // the phone forgets archived blocks that the copy does not have
    for (const k of Object.keys(settings.blocks || {})) if (+k > last) delete settings.blocks[k];
    const keep = G_.queue.filter(it => !mv.includes(it)); G_.queue.length = 0; G_.queue.push(...keep); qSent(mv.map(it => it.id)); qKeep();   // qSent: another window of the app must not put them back
    saveSettings(); ls.del("gl.nbPending"); bn.innerHTML = ""; bn.dataset.kind = "";
    await refresh(true); await flush();
    if (n) alert(`${n} change${n > 1 ? "s were" : " was"} not sent. The backup copy holds another block than the one ${n > 1 ? "they were" : "it was"} made for. ${n > 1 ? "They are" : "It is"} kept in Me › App.`);   // not in the banner: the "saving" messages of the new sheet cover it at once
  } catch (e) { pickBanner(e && e.code === "auth" ? "Your Google sign-in ran out. Sign in again, then try again." : "The app could not make a sheet from that copy. Check your connection and try again."); }
  finally { bakGo = false; }
}
return { bakPick, bakUse, dailyCsv, deleteAll, exportAll, importHistory, importOwnTabs, importWhoop, nbCheck, nbFromImport, nbGo, parkTap, planFromHistory, upSteps };
};
