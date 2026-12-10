/* GN Training Log (Gym Nut) — single-user PWA. Data lives in the user's Google Sheet (Sheets API, OAuth implicit redirect flow). */
(() => {
"use strict";
const CFG = window.GYM_CONFIG || {};
const SCOPE = "openid email https://www.googleapis.com/auth/spreadsheets";
const REDIRECT = CFG.redirectUri || (location.origin + location.pathname.replace(/index\.html$/, "").replace(/\/?$/, "/"));
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nice = s => String(s ?? "").replace(/ deg\)/g, "°)").replace(/ - /g, " – ");
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".").replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : null; };
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} }
};
const settings = Object.assign({ sheetId: CFG.sheetId || "", sound: true, name: "Kyle", height: "175" }, ls.get("gl.settings", {}));
const saveSettings = () => ls.set("gl.settings", settings);

/* ---------------- auth ---------------- */
const AUTH = "gl.auth";
const token = (marginSec = 30) => { const a = ls.get(AUTH); return a && a.exp > Date.now() + marginSec * 1000 ? a.token : null; };
function signIn(silent) {
  if (!CFG.clientId) return;
  const st = { n: Math.random().toString(36).slice(2), route: location.hash && !/token=|error=/.test(location.hash) ? location.hash : "#today", silent: !!silent };
  ls.set("gl.authstate", st);
  const p = new URLSearchParams({ client_id: CFG.clientId, redirect_uri: REDIRECT, response_type: "token", scope: SCOPE + (settings.drive ? " " + DRIVE : ""), include_granted_scopes: "true", state: st.n });
  if (silent) p.set("prompt", "none");
  const hint = ls.get("gl.email"); if (hint) p.set("login_hint", hint);
  location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + p);
}
function handleRedirect() {
  const h = location.hash;
  if (!/access_token=|error=/.test(h)) return;
  const p = new URLSearchParams(h.slice(1)), st = ls.get("gl.authstate", {});
  ls.del("gl.authstate");
  if (p.get("state") === st.n) {
    if (p.get("access_token")) {
      ls.set(AUTH, { token: p.get("access_token"), exp: Date.now() + (+p.get("expires_in") || 3600) * 1000 });
      ls.set("gl.signedIn", true); ls.del("gl.authErr");
    } else ls.set("gl.authErr", { e: p.get("error"), t: Date.now(), silent: st.silent });
  }
  history.replaceState(null, "", location.pathname + (st.route || "#today"));
}
async function fetchEmail() {
  if (ls.get("gl.email")) return;
  try { const r = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: "Bearer " + token() } });
    if (r.ok) { const j = await r.json(); if (j.email) ls.set("gl.email", j.email); } } catch (_) {}
}

/* ---------------- Sheets API ---------------- */
async function api(method, path, body) {
  const t = token(20);
  if (!t) throw { code: "auth" };
  let r;
  try {
    r = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(settings.sheetId) + path, {
      method, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  } catch (_) { throw { code: "offline" }; }
  if (r.status === 401) { ls.del(AUTH); throw { code: "auth" }; }
  if (r.status === 403) { const j = await r.json().catch(() => ({})); if (/scope|insufficient/i.test(j?.error?.message || "")) throw { code: "auth" }; throw { code: "http", status: 403, msg: j?.error?.message || "HTTP 403" }; }
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw { code: "http", status: r.status, msg: j?.error?.message || ("HTTP " + r.status) }; }
  if ($("banner").dataset.kind === "auth") { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; }
  return r.json();
}
async function getRanges(ranges) {
  const q = ranges.map(r => "ranges=" + encodeURIComponent(r)).join("&");
  const j = await api("GET", "/values:batchGet?" + q + "&valueRenderOption=FORMATTED_VALUE");
  return (j.valueRanges || []).map(v => v.values || []);
}
const textSafe = v => (typeof v === "string" && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) ? "'" + v : v;

/* write queue: survives reloads and sign-in redirects */
let queue = ls.get("gl.queue", []);
let flushing = null;
function enqueue(data) { queue.push({ data, t: Date.now() }); ls.set("gl.queue", queue); syncBadge(); return flush(); }
function flush() {
  if (flushing) return flushing.then(() => queue.length ? flush() : true);
  flushing = (async () => {
    while (queue.length) {
      try { await api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data: queue[0].data }); queue.shift(); ls.set("gl.queue", queue); }
      catch (e) { syncBadge(e); return false; }
    }
    syncBadge(); return true;
  })().finally(() => { flushing = null; });
  return flushing;
}
function syncBadge(err) {
  const n = queue.length, b = $("banner");
  if (!n && !err) { if (b.dataset.kind === "sync") { b.innerHTML = ""; b.dataset.kind = ""; } return; }
  if (!n) return;
  b.dataset.kind = "sync";
  if (err?.code === "auth") {
    b.innerHTML = `<div class="msg warn"><b>${n} change${n > 1 ? "s" : ""} waiting.</b> Your Google sign-in ran out (it lasts 1 hour).<br><button type="button" data-act="reauth">Sign in again and save</button></div>`;
  } else if (err?.code === "offline") {
    b.innerHTML = `<div class="msg warn"><b>${n} change${n > 1 ? "s" : ""} waiting</b> — no signal. They save when you are back online.<br><button type="button" data-act="flush">Try now</button></div>`;
  } else if (err) {
    b.innerHTML = `<div class="msg bad"><b>${n} change${n > 1 ? "s" : ""} not saved.</b> ${esc(err.msg || "Google Sheets refused the change.")}<br><button type="button" data-act="flush">Try again</button> <button type="button" data-act="drop">Discard</button></div>`;
  }
}
addEventListener("online", () => flush());

/* ---------------- data ---------------- */
const REPS = ["I","K","M","O","Q"], RIRC = ["J","L","N","P","R"];
const INTRO = { I1: ["Thu","Intro 1: Upper"], I2: ["Fri","Intro 2: Lower"], I3: ["Sat","Intro 3: Upper"] };
const WD = { D1:"Mon", D2:"Tue", D3:"Wed", D4:"Thu", D5:"Fri", D6:"Sat" };
const D0 = 6, DLAST = 177, WR0 = 7, ADD0 = 399, ADDN = 700, LIB0 = 5, LIBN = 150;
const colIdx = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
let D = ls.get("gl.cache", null);   // {log, prog, targets, daily, review, at}
let rows = [], prog = {}, sessNames = {}, start = null;

const stripTags = n => String(n || "").replace(/\s*\(SS-[A-Z]\)|\s*\[(LP|SH)\]|\s*\(added\)/g, "").trim();
function parseRow(v, i) {
  v = v || [];
  const g = k => v[k] ?? "";
  return { added: i + 5 >= ADD0, orig: stripTags(g(2)), r: i + 5, week: +g(0), day: g(1), name: g(2), sets: Math.min(5, parseInt(g(3)) || 0), reps: g(4), rir: g(5), last: g(6),
    load: g(7), s: REPS.map((_, k) => ({ reps: g(8 + 2 * k), rir: g(9 + 2 * k), load: g(29 + k), split: g(34 + k), part: g(39 + k) })), flag: g(18), notes: g(19), vs: g(20), hard: g(22), plain: g(26) };
}
function digest() {
  if (!D) return;
  biasCache = null;
  rows = (D.log || []).map(parseRow).filter(x => x.day && x.plain);
  prog = {}; sessNames = {};
  for (const v of (D.prog || [])) {
    const plain = v[16]; if (!plain) continue;
    if (v[2]) sessNames[v[0]] = v[2];
    if (!prog[plain]) prog[plain] = { alt1: v[4] || "", alt2: v[5] || "", rest: v[13] || "90 s", cue: v[14] || "", machine: v[15] || "" };
    else if (!prog[plain].machine && v[15]) prog[plain].machine = v[15];
  }
  const sd = String(tgt("Week 1 start") || "2026-12-14").split("-").map(Number);
  start = new Date(sd[0], sd[1] - 1, sd[2]);
}
const tgt = label => { const r = (D?.targets || []).find(v => String(v[0] || "").startsWith(label)); return r ? r[1] : ""; };
const tgtRow = label => { const i = (D?.targets || []).findIndex(v => String(v[0] || "").startsWith(label)); return i < 0 ? null : i + 1; };

async function loadAll() {
  const [mach, log, pr, tg, dy, rv, lib, tape] = await getRanges(["Machines!A2:I200", "Log!A5:AR700", "Program!A5:Q45", "Targets!A1:B24", "Daily!A6:BK177", "'Weekly Review'!A7:BP31", "Library!A5:U150", "Tape!A5:H200"]);
  D = { log, prog: pr, targets: tg, daily: dy, review: rv, lib, mach, tape, at: Date.now() };
  ls.set("gl.cache", D); digest();
}

/* dates */
const dayMs = 864e5;
const today0 = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
const dailyIndexFor = dt => Math.round((dt - start) / dayMs) + 4;              // Daily row 6 = 4 days before week 1
const dateForIndex = i => new Date(start.getTime() + (i - 4) * dayMs);
const fmtDate = d => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
function planFor(dt) {
  const d = Math.round((dt - start) / dayMs);
  if (d < -4) return null;
  if (d < 0) return { week: 0, code: ["I1","I2","I3",null][d + 4] };
  const w = Math.floor(d / 7) + 1, dw = d % 7;
  if (w > 24) return null;
  return { week: w, code: dw === 6 ? null : "D" + (dw + 1) };
}

/* ---------------- router ---------------- */
const VIEWS = { today: viewToday, train: viewTrain, progress: viewProgress, plan: viewPlan, me: viewMe };
let route = "today", meBack = "#today", lastRoute = "today";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* motion: the page slides in from the side of the tab you came from, cards rise one after another, numbers count up */
function animateIn(dir) {
  if (reduceMotion) return;
  const v = $("view"), t = $("top");
  for (const el of [v, t]) { el.classList.remove("in-left", "in-right", "in-fade"); void el.offsetWidth; el.classList.add("in-" + dir); }
  [...v.children].slice(0, 10).forEach((c, k) => { c.style.setProperty("--i", k); c.classList.remove("rise"); void c.offsetWidth; c.classList.add("rise"); });
  countUp(v);
}
function countUp(root) {
  if (reduceMotion) return;
  root.querySelectorAll(".kpi .v, .nutbig").forEach(el => {
    const node = [...el.childNodes].find(n => n.nodeType === 3 && /^\s*-?\d+(\.\d+)?\s*$/.test(n.textContent)); if (!node) return;
    const end = parseFloat(node.textContent), dec = (node.textContent.split(".")[1] || "").trim().length, t0 = performance.now(), D2 = 600;
    const step = now => { const k = Math.min(1, (now - t0) / D2), e = 1 - Math.pow(1 - k, 3); node.textContent = (end * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function go() {
  if (location.hash === "#quick") { ls.set("gl.quick", Date.now()); history.replaceState(null, "", location.pathname + "#train"); if (D) quickLog(); }
  if ($("tabs").hidden) return;
  const parts = (location.hash.replace("#", "") || "today").split("/");
  route = parts[0]; subRoute = parts[1] || "";
  if (!VIEWS[route]) route = "today";
  if (route !== "train") wake(false);
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.r === route));
  const order = ["today", "train", "progress", "plan", "me"], ni = order.indexOf(route), dir = lastRoute === route ? "fade" : (ni >= order.indexOf(lastRoute) ? "left" : "right");
  lastRoute = route;
  render(); scrollTo(0, 0); animateIn(dir);
  const ti = ["today", "train", "progress", "plan"].indexOf(route); if (ti >= 0) $("tabs").style.setProperty("--ti", ti);
}
function render() {
  if (!D) { $("top").innerHTML = `<div class="wrap"><div class="sk" style="width:55%;height:34px"></div><div class="sk" style="width:35%;height:14px;margin-top:8px"></div></div>`; $("view").innerHTML = `<div class="card"><div class="sk" style="width:60%;height:26px"></div><div class="sk" style="height:14px;margin-top:12px"></div><div class="sk" style="height:48px;margin-top:16px"></div><div class="sk" style="height:48px;margin-top:10px"></div></div>`.repeat(2); return; }
  VIEWS[route]();
}
addEventListener("hashchange", go);

/* ================= shared header ================= */
const initials = () => (settings.name || "Me").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const avatarBtn = () => `<button type="button" class="avatar" data-act="me" aria-label="You and settings">${esc(initials())}</button>`;
function head(title, sub, row2 = "") { return `<div class="wrap"><div class="tr"><div class="ttl"><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div>${avatarBtn()}</div>${row2}</div>`; }
const stepper = (dn, up, label) => `<div class="wk"><button type="button" data-act="${dn}" aria-label="Previous">‹</button><span class="num">${label}</span><button type="button" data-act="${up}" aria-label="Next">›</button></div>`;
const segs = (tab, cur, items) => `<div class="seg" role="tablist">${items.map(([k, l]) => `<a href="#${tab}/${k}" role="tab" class="${k === cur ? "on" : ""}">${l}</a>`).join("")}</div>`;
let subRoute = "";
/* ================= TODAY ================= */
const F = {
  morning: [
    ["Body"], ["I","Weight","kg, morning, after the toilet","num",{auto:"J",autoL:"7-day avg"}],
    ["Whoop recovery"], ["T","Recovery","%","int"], ["U","HRV","ms","num"], ["V","Resting HR","bpm","int"], ["W","Respiratory rate","rpm","num"], ["X","SpO2","%","num"], ["Y","Skin temp","°C from baseline","num"],
    ["Whoop sleep (last night)"], ["Z","Bedtime","","time"], ["AA","Wake time","","time"], ["AB","Time in bed","h:mm or decimal","hours"], ["AC","Hours of sleep","h:mm or decimal","hours",{auto:"AE",autoL:"Shortfall h"}],
    ["AD","Sleep needed","h:mm or decimal","hours"], ["AF","Sleep performance","%","int"], ["AG","Sleep efficiency","%","int"], ["AH","Sleep consistency","%","int"],
    ["AI","Light","h:mm","hours"], ["AJ","Deep (SWS)","h:mm","hours"], ["AK","REM","h:mm","hours",{auto:"AL",autoL:"Restorative h"}], ["AM","Awake","h:mm","hours"], ["AN","Disturbances","","int"],
    ["How you feel"], ["AZ","Readiness","1 = flat, 5 = great","scale",{min:1,max:5}], ["BB","Soreness: chest","1 = none, 5 = very","scale",{min:1,max:5}], ["BC","Soreness: quads","","scale",{min:1,max:5}], ["BD","Soreness: back","","scale",{min:1,max:5}]
  ],
  training: [
    ["Session"], ["G","Session done","fills itself when you log your first set","session"], ["H","Low-priority day","drop sets allowed","yn"], ["BA","Session RPE","1–10, whole session","scale",{min:1,max:10}],
    ["Whoop workout"], ["AP","Workout strain","","num"], ["AQ","Duration","min","int"], ["AR","Average HR","bpm","int"], ["AS","Max HR","bpm","int"], ["AT","Calories","kcal","int"], ["AU","HR zones 1–3","min","int"], ["AV","HR zones 4–5","min","int"],
    ["From the log"], ["BG","Hard sets done","","ro"], ["BH","Performance vs last week","","ro"]
  ],
  day: [
    ["Food"], ["K","Calories","kcal","int",{target:"Calorie target, now"}], ["L","Protein","g","int",{target:"Protein target"}], ["M","Carbs","g","int",{target:"Carbohydrate target"}], ["N","Fat","g","int",{target:"Fat target"}],
    ["O","Fibre","g","int"], ["P","Water","L","num"], ["Q","Caffeine","mg","int",{target:"Caffeine dose",targetL:"pre-workout"}], ["R","Last caffeine","time","time"], ["S","Creatine taken","","yn"],
    ["Whoop day"], ["AO","Day strain","end of day","num"], ["AW","Calories burned","kcal","int"], ["AX","Steps","","int"], ["AY","Whoop stress","0–3","num"],
    ["Check-out"], ["BE","Stress","1 = calm, 5 = high","scale",{min:1,max:5}], ["BF","Worst joint pain","0–10","scale",{min:0,max:10}], ["BK","Notes","","text"]
  ]
};
const SECS = [["morning","Morning","Weight, recovery, sleep, how you feel"],["training","Training","Session and Whoop workout"],["day","Food and day","Food, steps, strain, check-out"]];
let tDay = null;  // Daily index (0-based) being edited
const pending = {};  // col -> value waiting to save
let pendTimer = null;

function dval(i, col) { return (D.daily[i] || [])[colIdx(col)] ?? ""; }
function hoursIn(v) {
  const s = String(v).trim(); if (!s) return "";
  const m = s.match(/^(\d{1,2})\s*[:h]\s*(\d{1,2})\s*m?$/i);
  if (m) return String(Math.round((+m[1] + +m[2] / 60) * 100) / 100);
  const n = num(s); return n == null ? null : String(n);
}
const hoursOut = v => { const n = num(v); if (n == null) return ""; const h = Math.floor(n), m = Math.round((n - h) * 60); return h + ":" + String(m).padStart(2, "0"); };

const sessLabel = c => INTRO[c] ? "Intro " + c.slice(1) : (sessNames[c] ? sessNames[c].split(" - ")[0] : c);
function field(i, f) {
  const [col, label, unit, type, o = {}] = f;
  let v = dval(i, col);
  const id = "f_" + col;
  let ctl;
  if (type === "ro") return `<div class="f tile" data-col="${col}"><label>${esc(label)}</label><div class="ro">${esc(v || "–")}</div></div>`;
  if (type === "scale" || type === "yn" || type === "session") {
    let opts;
    if (type === "scale") { opts = []; for (let k = o.min; k <= o.max; k++) opts.push(String(k)); }
    else if (type === "yn") opts = ["Y","N"];
    else { const p = planFor(dateForIndex(i)); const codes = p?.week === 0 ? ["I1","I2","I3"] : ["D1","D2","D3","D4","D5","D6"]; opts = [...codes, "Rest", "Missed"]; }
    ctl = `<div class="chips eq" style="--n:${type === "session" ? (opts.length > 6 ? 4 : 3) : (opts.length > 6 ? Math.ceil(opts.length / 2) : opts.length)}" data-col="${col}" role="group" aria-label="${esc(label)}">${opts.map(x => `<button type="button" data-v="${x}" class="${String(v) === x ? "on" : ""}">${type === "session" ? sessLabel(x) : x}</button>`).join("")}</div>`;
    return `<div class="f wide" data-col="${col}"><label>${esc(label)}${unit ? `<span class="u">${esc(unit)}</span>` : ""}</label>${ctl}<div class="fx"></div></div>`;
  }
  if (type === "hours") v = v === "" ? "" : hoursOut(v);
  if (type === "time") v = String(v).slice(0, 5);
  const im = type === "int" ? "numeric" : (type === "text" || type === "time") ? "text" : "decimal";
  const extra = [];
  if (o.auto) { const a = dval(i, o.auto); if (a !== "") extra.push(`${o.autoL}: <b>${esc(a)}</b>`); }
  if (o.target) { const t = tgt(o.target); if (t !== "") extra.push(`${o.targetL || "Target"}: <b>${esc(t)}</b>`); }
  if (type === "text") ctl = `<input id="${id}" type="text" class="txt" data-col="${col}" data-type="${type}" value="${esc(v)}" autocomplete="off">`;
  else if (type === "time") ctl = `<input id="${id}" type="time" data-col="${col}" data-type="${type}" value="${esc(v)}">`;
  else ctl = `<input id="${id}" inputmode="${im}" data-col="${col}" data-type="${type}" value="${esc(v)}" autocomplete="off">`;
  return `<div class="f ${type === "text" ? "wide" : "tile"}" data-col="${col}"><label for="${id}">${esc(label)}${unit ? `<span class="u">${esc(unit)}</span>` : ""}</label>${ctl}<div class="fx">${extra.join(" · ")}</div></div>`;
}
/* fields you never use can be hidden (You › Check-in fields); fields you skip for one day still count as done */
const hiddenF = c => (settings.hideF || []).includes(c);
const skipKey = i => "gl.skip." + i, skippedF = (i, c) => (ls.get(skipKey(i), []) || []).includes(c);
function secCount(i, key) { const fs = F[key].filter(f => f.length > 1 && f[3] !== "ro" && !hiddenF(f[0])); return [fs.filter(f => dval(i, f[0]) !== "" || skippedF(i, f[0])).length, fs.length]; }

function viewToday() {
  const t0 = today0();
  if (tDay == null) tDay = Math.min(Math.max(0, dailyIndexFor(t0)), D.daily.length - 1);
  const i = tDay, dt = dateForIndex(i), p = planFor(dt);
  const isToday = dt.getTime() === t0.getTime();
  const pcode = p?.code, pname = pcode ? (p.week === 0 ? INTRO[pcode][1] : (sessNames[pcode] || pcode)).replace(" - ", ": ") : "Rest day";
  const wk = dval(i, "C"), phase = dval(i, "E");
  $("top").innerHTML = head(isToday ? "Today" : esc(fmtDate(dt)), `${esc(fmtDate(dt))} · ${wk === "0" ? "Intro" : "Week " + esc(wk)}${phase && phase !== "Intro" ? " · " + esc(phase) : ""}`,
    `<div class="row2"><div class="daynav"><button class="iconbtn" type="button" data-act="dprev" aria-label="Previous day">‹</button><button class="iconbtn" type="button" data-act="dnext" aria-label="Next day">›</button></div>${isToday ? "" : `<button type="button" class="linkbtn" data-act="dtoday">Back to today</button>`}</div>`);
  const hr = new Date().getHours(), openKey = !isToday ? "" : hr < 11 ? "morning" : hr < 19 ? "training" : "day";
  const sdone = !!(pcode && dayDone(p.week, pcode)), parts = dayParts(i), allDone = parts.every(q => q[1]);
  const rd = sdone ? { lvl: "done", text: allDone ? "Everything logged. Eat well, sleep 8 h, grow." : "Session done. Now food, protein and sleep." } : readiness(i, pcode, p?.week);
  let h = `<section class="card plancard ${sdone ? "sdone" : ""} ${allDone ? "alldone" : ""}">${allDone ? `<div class="dayok"><b>Day complete</b><span>${parts.length} of ${parts.length}</span></div>` : ""}<div class="plan"><div><div class="sub">${sdone ? "Done ✓" : "Plan"}</div><b>${esc(pname)}</b>${rd ? `<div class="ready r-${rd.lvl}">${esc(rd.text)}</div>` : ""}</div>${pcode ? (sdone ? `<button type="button" class="btn alt" data-act="todayrecap" data-w="${p.week}" data-d="${pcode}">Recap</button>` : `<a class="btn" href="#train" data-act="totrain" data-w="${p.week}" data-d="${pcode}" style="display:grid;place-items:center;text-decoration:none">Train</a>`) : ""}</div>
    <div class="dayprog" aria-label="Today's progress">${parts.map(([l, ok]) => `<span class="${ok ? "ok" : ""}">${ok ? "✓ " : ""}${l}</span>`).join("")}</div></section>`;
  h += nudges(i, isToday);
  for (const [key, title, sub] of SECS) {
    const [n, tot] = secCount(i, key);
    h += `<details class="sec" data-sec="${key}" ${key === openKey || (!openKey && key === "morning") ? "open" : ""}><summary><div><h2>${title}</h2><div class="sub">${sub}</div></div><span class="tick ${n === tot ? "ok" : ""}">${n}/${tot}</span></summary><div class="secbody">`;
    let buf = [];
    const flushBuf = () => { if (buf.length) h += `<div class="g2">${buf.join("")}</div>`; buf = []; };
    const vis = []; for (const f of F[key]) { if (f.length > 1 && hiddenF(f[0])) continue; if (f.length === 1 && vis.length && vis[vis.length - 1].length === 1) vis.pop(); vis.push(f); }
    if (vis.length && vis[vis.length - 1].length === 1) vis.pop();
    for (const f of vis) {
      if (f.length === 1) { flushBuf(); h += `<h3>${esc(f[0])}</h3>`; continue; }
      let html = field(i, f); if (skippedF(i, f[0]) && dval(i, f[0]) === "") html = html.replace('class="f', 'class="f skipped');
      if (/class="f (wide)/.test(html)) { flushBuf(); h += html; } else buf.push(html);
    }
    flushBuf();
    const sk = F[key].some(f => f.length > 1 && skippedF(i, f[0]) && dval(i, f[0]) === "");
    h += n < tot ? `<button type="button" class="linkbtn skiprest" data-act="skiprest" data-sec="${key}">Not today: count the empty ones as done</button>` : sk ? `<button type="button" class="linkbtn skiprest" data-act="unskip" data-sec="${key}">Undo "not today"</button>` : "";
    h += `</div></details>`;
  }
  $("view").innerHTML = h;
  if (isToday && allDone && ls.get("gl.dayDone") !== t0.toDateString()) { ls.set("gl.dayDone", t0.toDateString()); setTimeout(() => celebrate(document.querySelector(".plancard"), 46, true), 350); }
}
/* the day's checklist: the session (if one is planned) plus each check-in section (training section only on a training day) */
function dayParts(i) {
  const p = planFor(dateForIndex(i)), out = [];
  if (p && p.code) out.push(["Session", dayDone(p.week, p.code)]);
  for (const [k, title] of SECS) { if (k === "training" && !(p && p.code)) continue; const [n, t] = secCount(i, k); out.push([title, n === t]); }
  return out;
}
/* confetti burst from an element; shapes come from the theme (--cf) */
function celebrate(el, n = 40, big) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !el) return;
  const R = el.getBoundingClientRect(), cs = getComputedStyle(document.documentElement), shapes = (cs.getPropertyValue("--cf").replace(/['"]/g, "").trim() || "■ ▲ ●").split(/\s+/), cols = ["--red", "--cyan", "--pink", "--grn"].map(v => cs.getPropertyValue(v).trim() || "#FF5A1F");
  const box = document.createElement("div"); box.className = "confetti"; box.style.left = R.left + R.width / 2 + "px"; box.style.top = R.top + Math.min(R.height / 2, 80) + "px";
  for (let k = 0; k < n; k++) { const sp = document.createElement("i"), a = Math.random() * Math.PI * 2, d = (big ? 90 : 50) + Math.random() * (big ? 170 : 90);
    sp.textContent = shapes[k % shapes.length]; sp.style.setProperty("--dx", Math.cos(a) * d + "px"); sp.style.setProperty("--dy", Math.sin(a) * d - (big ? 60 : 30) + "px"); sp.style.setProperty("--r", (Math.random() * 720 - 360) + "deg");
    sp.style.color = cols[k % cols.length]; sp.style.fontSize = (10 + Math.random() * (big ? 16 : 10)) + "px"; sp.style.animationDelay = Math.random() * 120 + "ms"; box.append(sp); }
  document.body.append(box); setTimeout(() => box.remove(), 1900);
  if (big) el.classList.add("popped");
}
/* readiness: Whoop recovery, sleep and soreness of the muscles trained today */
function readiness(i, code, w) {
  if (!code) return null;
  const rec = num(dval(i, "T")), sl = num(dval(i, "AC")), sore = { Chest: num(dval(i, "BB")), Quads: num(dval(i, "BC")), Back: num(dval(i, "BD")) };
  const groups = new Set(dayRows(w, code).map(x => exInfo(x).group));
  const soreHi = Object.entries(sore).filter(([g, v]) => v != null && v >= 4 && groups.has(g)).map(([g]) => g);
  if ((rec != null && rec < 34) || (sl != null && sl < 6) || soreHi.length) return { lvl: "low", text: "Take it steadier: stop sets at RIR 2–3, skip failure sets" + (soreHi.length ? " · " + soreHi.join(", ") + " still sore" : "") + "." };
  if (rec != null && rec >= 67 && (sl == null || sl >= 7)) return { lvl: "high", text: "Green light: push the last set of each exercise." };
  if (rec != null) return { lvl: "mid", text: "Normal day: train as planned." };
  return null;
}
/* contextual cards on Today: surface deeper features when they matter */
function nudges(i, isToday) {
  if (!isToday) return "";
  const out = [], dow = new Date().getDay(), rw = reviewWeekDefault();
  if (rw >= 1 && (dow === 0 || dow === 1) && GROUPS.some(([, , dec]) => !rv(rw, dec))) out.push(["review", "Sunday review is ready", `Week ${rw}: pick ADD, HOLD or CUT. One tap with Accept all.`, "#progress/review"]);
  if (settings.source === "Whoop" && dval(i, "U") === "") out.push(["whoop", "Import last night's Whoop data", "Fills sleep and recovery for today.", "#me"]);
  const prs = rows.filter(x => loggedSets(x) && isPR(x) && tkey(x) >= (planFor(today0())?.week || 0) * 10 - 10);
  if (prs.length) out.push(["pr", prs.length + " new best" + (prs.length > 1 ? "s" : "") + " recently", prs.slice(0, 3).map(x => shortName(x)).join(" · "), "#progress/strength"]);
  return out.map(([k, t, d, href]) => `<a class="nudge n-${k}" href="${href}"><b>${esc(t)}</b><span>${esc(d)}</span><i aria-hidden="true">›</i></a>`).join("");
}
function queueCell(col, val, fEl) {
  pending[col] = val; fEl?.classList.remove("saved", "bad"); fEl?.classList.add("saving");
  clearTimeout(pendTimer); pendTimer = setTimeout(saveCells, 500);
}
async function saveCells() {
  const i = tDay, r = D0 + i, cols = Object.keys(pending); if (!cols.length) return;
  const data = cols.map(c => ({ range: `Daily!${c}${r}`, values: [[textSafe(pending[c])]] }));
  for (const c of cols) { const row = D.daily[i] || (D.daily[i] = []); while (row.length <= colIdx(c)) row.push(""); row[colIdx(c)] = pending[c]; delete pending[c]; }
  ls.set("gl.cache", D);
  const ok = await enqueue(data);
  for (const c of cols) { const el = document.querySelector(`.f[data-col="${c}"]`); if (el) { el.classList.remove("saving"); el.classList.add(ok ? "saved" : "bad"); } }
  if (ok) refreshDailyRow(i);
  updateSecTicks();
  if (route === "today" && dayParts(i).every(q => q[1]) && !document.querySelector(".plancard.alldone")) render();
}
async function refreshDailyRow(i) {
  try {
    const [v] = await getRanges([`Daily!A${D0 + i}:BK${D0 + i}`]);
    D.daily[i] = v[0] || []; ls.set("gl.cache", D);
    if (route !== "today" || tDay !== i) return;
    for (const f of [...F.morning, ...F.training, ...F.day]) {
      if (f.length < 2) continue;
      const el = document.querySelector(`.f[data-col="${f[0]}"]`); if (!el) continue;
      if (f[3] === "ro") el.querySelector(".ro").textContent = dval(i, f[0]) || "–";
      else if (f[4]?.auto) { const a = dval(i, f[4].auto); const fx = el.querySelector(".fx"); if (a !== "" && fx) fx.innerHTML = `${f[4].autoL}: <b>${esc(a)}</b>`; }
    }
  } catch (_) {}
}
function updateSecTicks() {
  document.querySelectorAll("details.sec").forEach(d => { const [n, t] = secCount(tDay, d.dataset.sec); const tk = d.querySelector(".tick"); tk.textContent = n + "/" + t; tk.classList.toggle("ok", n === t); });
}

/* ================= TRAIN ================= */
let week = null, day = null;
function defaultPick() {
  const p = planFor(today0());
  if (!p) return [0, "I1"];
  if (p.code) return [p.week, p.code];
  return p.week === 0 ? [1, "D1"] : [Math.min(24, p.week + 1), "D1"];
}
const dayRows = (w, d) => { const rs = rows.filter(x => x.week === w && x.day === d), ord = (ls.get("gl.order", {})[w + "|" + d]) || []; if (!ord.length) return rs; const pos = r => { const i = ord.indexOf(r); return i < 0 ? 999 : i; }; return rs.slice().sort((a, b) => pos(a.r) - pos(b.r)); };
const loggedSets = x => x.s.filter(s => s.reps !== "").length;
const dayDone = (w, d) => { const rs = dayRows(w, d); return rs.length && rs.every(x => loggedSets(x) >= x.sets); };
const maxWeek = () => rows.reduce((a, x) => Math.max(a, x.week), 0);

function weekVolLine(w) {
  if (w < 1) return "";
  const plan = regionPlan(w), done = Object.fromEntries(REGIONS.map(r => [r, 0]));
  for (const x of rows.filter(y => y.week === w && loggedSets(y))) { const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) continue; REGIONS.forEach((r, k) => done[r] += (num(x.hard) || 0) * (num(e[1 + k]) || 0)); }
  const g = [["Chest", ["Chest - upper", "Chest - mid/lower"]], ["Quads", ["Quads - vasti"]], ["Back", ["Lats", "Upper back"]]];
  return `<div class="wvol">${g.map(([n, rs]) => { const d = rs.reduce((a, r) => a + done[r], 0), pl = rs.reduce((a, r) => a + plan[r], 0); return `<span><b>${n}</b> ${fmtKg(Math.round(d))}/${fmtKg(Math.round(pl))}<i style="width:${pl ? Math.min(100, 100 * d / pl) : 0}%"></i></span>`; }).join("")}</div>`;
}
function trainHeader() {
  const codes = week === 0 ? ["I1","I2","I3"] : ["D1","D2","D3","D4","D5","D6"];
  if (!codes.includes(day)) day = codes[0];
  const nm = (week === 0 ? INTRO[day][1] : (sessNames[day] || day)).replace(" - ", ": ");
  const rs = dayRows(week, day), tot = rs.reduce((a, x) => a + x.sets, 0), done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0);
  $("top").innerHTML = `<div class="wrap"><div class="tr"><div class="ttl"><h1>${esc(nm)}</h1><div class="sub">${week === 0 ? "" : (week === 9 ? "Deload · " : (week <= 2 ? "Calibration · " : ""))}${done} of ${tot} sets logged</div></div>${avatarBtn()}</div>
    <div class="row2">${stepper("wdown", "wup", week === 0 ? "Intro" : "Week " + week)}<button type="button" class="toolsbtn ${(ls.get("gl.mode", {})[week + "|" + day] || {}).time || ((ls.get("gl.mode", {})[week + "|" + day] || {}).energy || 100) < 100 ? "on" : ""}" data-act="tools">Session tools</button><button type="button" class="toolsbtn" data-act="voice" aria-label="Voice note">Voice</button></div>
    <div class="days">${codes.map(c => `<button type="button" data-tday="${c}" class="${c === day ? "on" : ""} ${dayDone(week, c) ? "done" : ""}">${week === 0 ? INTRO[c][0] : WD[c]}</button>`).join("")}</div>
    <div class="prog"><i style="width:${tot ? 100 * done / tot : 0}%"></i></div>
    ${weekVolLine(week)}
    ${rs.length ? `<div class="exstrip" id="exstrip">${rs.map((x, k) => `<button type="button" data-ex="${k}" class="${k === curEx ? "on" : ""} ${x.sets && loggedSets(x) >= x.sets ? "done" : ""}">${k + 1}. ${esc(shortName(x))}</button>`).join("")}<button type="button" data-ex="${rs.length}" class="${curEx === rs.length ? "on" : ""}">＋ Add</button></div>` : ""}</div>`;
}
const shortName = x => x.plain.split(" - ")[0].replace(/\s*\(.*?\)/g, "").split(" ").slice(0, 3).join(" ");
let curEx = 0;
/* ===== adaptive coach: next-session target from the last time you did this exercise =====
   Rules (encyclopedia, double progression with RIR):
   - all sets at the top of the rep range at or below target effort -> add load, reps back down
   - last time too heavy (set 1 under the range, or 2+ reps harder than target) -> one load step down
   - otherwise same load, +1 rep (+2 if it was clearly easier than target)
   - deload week: about 10% lighter, bottom of the range */
const DAYI = { I1: 0, I2: 1, I3: 2, D1: 0, D2: 1, D3: 2, D4: 3, D5: 4, D6: 5 };
const tkey = x => x.week * 10 + (DAYI[x.day] ?? 0);
function range(t) { const m = String(t).match(/(\d+)\s*[-–]\s*(\d+)/); if (m) return [+m[1], +m[2]]; const n = parseInt(t); return isFinite(n) ? [n, n] : [8, 12]; }
function rirT(t) { const m = String(t).match(/(\d+)(?:\s*[-–]\s*(\d+))?/); if (!m) return 2; return m[2] ? (+m[1] + +m[2]) / 2 : +m[1]; }
const PAINLOC = { shoulder: "Shoulder", elbow: "Elbow", wrist: "Wrist", neck: "Neck", back: "Lower back", hip: "Hip", knee: "Knee", other: "Other" };
const isDB = x => /\bDB\b|dumbbell/i.test(x.plain);
const machRow = n => (D.mach || []).findIndex(v => v && v[0] === n);
function machOf(n) { const v = (D.mach || [])[machRow(n)] || []; return { ratio: num(v[1]) ?? 1, start: num(v[2]) ?? 0, step: num(v[3]), bar: num(v[4]), demo: v[5] || "", cal: v[7] || "", sides: v[8] || "" }; }
// "each" = the load is per side and both sides move together; "uni" = per side, one side at a time (work counts for both sides)
const sideK = n => ({ each: 2, uni: 2 })[machOf(n).sides] || 1;
const trueLoad = (x, w) => { const m = machOf(x.plain); return w == null ? null : (w * m.ratio + m.start) * sideK(x.plain); };
const stepFor = (x, L) => machOf(x.plain).step || (isDB(x) ? 2 : (L != null && L < 20 ? 1 : 2.5));
const roundTo = (v, st) => Math.max(st, Math.round(v / st) * st);
const fmtKg = v => (Math.round(v * 10) / 10).toString();
function prevDone(x) {
  let best = null;
  for (const y of rows) if (y !== x && y.plain === x.plain && tkey(y) < tkey(x) && loggedSets(y) && num(y.load) != null) if (!best || tkey(y) > tkey(best)) best = y;
  return best;
}
function sessionsOf(x, before = true) {
  return rows.filter(y => y.plain === x.plain && loggedSets(y) && num(y.load) != null && (!before || tkey(y) < tkey(x)) && y !== x).sort((a, b) => tkey(b) - tkey(a));
}
/* RIR calibration: sets taken to failure (RIR 0) are objective. From every session that has an earlier
   rated set and a later failure set, learn how far off the rated RIR was (true minus logged). Humans judge
   RIR 0-1 well and RIR 3+ poorly, so the offset applies fully at RIR 3+, partly at 2, not at 0-1. */
let biasCache = null;
function rirBias() {
  if (biasCache) return biasCache;
  const diffs = [];
  for (const y of rows) {
    const L = num(y.load); if (L == null) continue;
    const ss = y.s.map(z => ({ r: num(z.reps), q: num(z.rir), w: sLoad(y, z) ?? L })).filter(z => z.r != null && z.q != null);
    const f = ss.findIndex(z => z.q === 0); if (f <= 0) continue;
    const capF = ss[f].w * (1 + ss[f].r / 30);
    for (let j = 0; j < f; j++) { const e = ss[j]; if (e.q < 2) continue;
      const capJ = capF * (1 + 0.025 * (f - j)); diffs.push((30 * (capJ / e.w - 1) - e.r) - e.q); }
  }
  const n = diffs.length, mean = n ? diffs.reduce((a, b) => a + b, 0) / n : 0;
  biasCache = { n, bias: Math.max(-1, Math.min(3, mean * n / (n + 3))) };
  return biasCache;
}
const effQ = q => q >= 3 ? q + rirBias().bias : q >= 2 ? q + 0.6 * rirBias().bias : q;
function capOf(p, t) {
  const L = num(p.load);
  const sets = p.s.filter(z => z.reps !== "").map(z => ({ r: +z.reps, q: effQ(z.rir === "" ? t : +z.rir), w: sLoad(p, z) ?? L }));
  return { cap: Math.max(...sets.map((z, k) => z.w * (1 + (z.r + z.q) / 30) * (1 + 0.025 * k))), sets, Lw: sets.reduce((a, z) => Math.max(a, z.w), 0) || L };
}
function coach(x) {
  const [lo, hi] = range(x.reps), t = rirT(x.rir), p = prevDone(x);
  if (!p) return { none: true, reps: lo, hi, t };
  const L = num(p.load), st = stepFor(x, L);
  const sets = p.s.filter(z => z.reps !== "").map(z => ({ r: +z.reps, q: z.rir === "" ? t : +z.rir, w: sLoad(p, z) ?? L }));
  if (x.week === 9) return { load: roundTo(L * 0.9, st), reps: lo, t, why: "Deload · lighter, stop early" };
  // capacity: best set estimate; later sets are done tired, so they count a little more (about 1 rep per set)
  // lookback: the last 3 sessions. One bad day (3%+ below the session before) holds; two in a row lowers the target.
  const hist = sessionsOf(x).slice(0, 3).map(y => capOf(y, t));
  let cap = hist[0].cap, oneOff = false;
  if (hist[1] && cap < hist[1].cap * 0.97 && !(hist[2] && hist[1].cap < hist[2].cap * 0.97)) { cap = hist[1].cap * 0.985; oneOff = true; }
  cap *= 1.01;
  const Lw = hist[0].Lw;
  const pain = /\bP([4-9]|10)\b/.test(p.flag || "");
  const stalled = hist.length >= 3 && Math.max(...hist.map(h => h.cap)) / Math.min(...hist.map(h => h.cap)) < 1.01;
  const repsAt = W => Math.floor(30 * (cap / W - 1) - t + 1e-9);
  let W = Lw;
  while (repsAt(W) > hi) W += st;
  while (repsAt(W) < lo && W - st > 0) W -= st;
  const rp = Math.max(lo, Math.min(hi, repsAt(W))), r1 = sets[0].r;
  let why;
  if (pain) return { load: Lw, reps: Math.min(hi, sets[0].r), t, why: "Pain last time · hold, or use the first alternative" };
  if (oneOff && W <= Lw) return { load: Lw, reps: Math.max(lo, Math.min(hi, sets[0].r)), t, why: "Hold · last time looks like an off day" };
  if (W > Lw) why = "↑ +" + fmtKg(W - Lw) + " kg · you had more in the tank";
  else if (W < Lw) why = "↓ −" + fmtKg(Lw - W) + " kg · last time was too heavy";
  else if (rp > r1) why = "↑ +" + (rp - r1) + " rep" + (rp - r1 > 1 ? "s" : "") + " · same load";
  else why = "Hold · match last time";
  if (stalled) why += " · Stalled 3 sessions: try a swap or a new rep range";
  return { load: W, reps: rp, t, why, stalled };
}
const fmtRir = t => (Number.isInteger(t) ? t : t.toFixed(1)).toString();
/* warm-up: only the first exercise of each muscle group in today's session */
const MGROUP = ["Chest","Chest","Quads","Quads","Hamstrings","Legs","Glutes","Calves","Shoulders","Shoulders","Shoulders","Back","Back","Back","Arms","Arms","Arms","Arms","Abs"];
function exInfo(x) {
  const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) return { group: null, compound: false };
  const c = Array.from({ length: 19 }, (_, k) => num(e[1 + k]) || 0); const mx = Math.max(...c); if (!mx) return { group: null, compound: false };
  return { group: MGROUP[c.indexOf(mx)], compound: c.filter(v => v >= 0.5).length >= 2 };
}
function warmup(x, W) {
  const rs = dayRows(x.week, x.day), info = exInfo(x); if (!info.group) return null;
  const k = rs.indexOf(x); if (rs.slice(0, k).some(y => exInfo(y).group === info.group)) return null;
  const st = stepFor(x, W);
  if (!W || W < 15) return info.compound ? "2 easy ramp-up sets, then go" : "1 light set × 10";
  if (!info.compound) return fmtKg(roundTo(W * 0.5, st)) + " × 10";
  return [[0.5, 8], [0.7, 4], [0.85, 2]].map(([f, n]) => fmtKg(roundTo(W * f, st)) + " × " + n).join(" · ");
}
/* ===== torque arm (Prime-style plate-loaded): plates on Beginning / Middle / End horns ===== */
const libRowOf = name => (D.lib || []).findIndex(v => v && v[0] === name);
const isTA = x => { const i = libRowOf(x.plain); return i >= 0 && String(D.lib[i][20] || "") === "TA"; };
const parseSplit = t => { const m = String(t || "").split("/").map(v => num(v) || 0); return m.length === 3 ? m : null; };
const splitTot = sp => sp ? sp[0] + sp[1] + sp[2] : null;
const HORN = ["Begin", "Mid", "End"];
function taPrefill(x, co) {
  const own = [...x.s].reverse().find(z => z.reps !== "" && z.split); if (own) return parseSplit(own.split);
  const p = prevDone(x); const last = p && [...p.s].reverse().find(z => z.reps !== "" && z.split);
  let sp = last ? parseSplit(last.split) : null;
  if (sp && co && co.load != null) { const d = co.load - splitTot(sp); if (d) { sp = sp.slice(); sp[0] = Math.max(0, sp[0] + d); } }
  return sp;
}
/* ===== exercise history ===== */
function sessDate(y) { const i = y.week === 0 ? DAYI[y.day] : (y.week - 1) * 7 + 4 + DAYI[y.day]; return fmtDate(dateForIndex(i)); }
function openHistory(x) {
  const all = rows.filter(y => y.plain === x.plain && loggedSets(y)).sort((a, b) => tkey(b) - tkey(a));
  const t = rirT(x.rir), caps = all.map(y => capOf(y, t).cap);
  const best = all.length ? Math.max(...caps) : 0;
  const W = 340, H = 110, L = 8, Rr = 8, T = 10, B = 18, pts = all.map((y, k) => [all.length - 1 - k, caps[k]]).reverse();
  let chart = "";
  if (pts.length > 1) {
    const ys = pts.map(p => p[1]), y0 = Math.min(...ys) * 0.98, y1 = Math.max(...ys) * 1.02, xm = pts.length - 1;
    const X = v => L + v / xm * (W - L - Rr), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
    chart = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Strength trend"><polyline fill="none" stroke="var(--orange,#FF5A1F)" stroke-width="3" stroke-linejoin="round" points="${pts.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>${pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" fill="${p[1] === best ? "var(--cyan,#19D3DA)" : "var(--ink)"}"/>`).join("")}<text x="${L}" y="${H - 4}">First</text><text x="${W - Rr}" y="${H - 4}" text-anchor="end">Latest</text></svg>`;
  }
  const list = all.map((y, k) => {
    const sets = y.s.filter(z => z.reps !== "").map(z => `<span>${esc(z.split ? z.split.replace(/\//g, "·") : (z.load || y.load))} × ${esc(z.reps)}<small>@${esc(z.rir === "4" ? "4+" : z.rir)}</small></span>`).join("");
    return `<div class="hrow ${caps[k] === best ? "best" : ""}"><div class="tr"><b>${y.week === 0 ? "Intro" : "Week " + y.week} · ${esc(sessDate(y))}</b>${caps[k] === best ? `<span class="tag g">Best</span>` : ""}</div><div class="hsets">${sets}</div>${y.notes ? `<div class="hint">${esc(y.notes)}</div>` : ""}</div>`;
  }).join("") || `<div class="empty">No sessions logged yet.</div>`;
  let el = $("history"); if (!el) { el = document.createElement("div"); el.id = "history"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="histclose" aria-label="Close">✕</button><h2>${esc(shortName(x))}</h2><span></span></div>
    <div class="sheetbody"><div class="sub">${all.length} session${all.length === 1 ? "" : "s"} · line = strength estimate (load × reps × effort)</div>${chart}${list}</div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-act=histclose]")) { $("history")?.classList.remove("on"); return; }
  const hl = ev.target.closest("[data-hist]");
  if (hl) { const n = hl.dataset.hist; const x = rows.find(y => y.plain === n) || { plain: n, rir: "2", reps: "8-12", week: 99, day: "D6", s: [] }; openHistory(x); return; }
  const h = ev.target.closest("[data-a=hist]"); if (!h) return;
  const c = h.closest(".card[data-i]"); if (c) openHistory(rows[+c.dataset.i]);
});
/* plate calculator: barbell exercises with a bar weight set in Plan > Machines */
function platesFor(perSide) {
  const out = []; let r = Math.round(perSide * 100) / 100;
  for (const pl of [25, 20, 15, 10, 5, 2.5, 1.25]) while (r >= pl - 1e-6) { out.push(pl); r = Math.round((r - pl) * 100) / 100; }
  return { out, left: r };
}
function platesLine(x, W) {
  const m = machOf(x.plain); if (m.bar == null || !W || W <= m.bar) return "";
  const { out, left } = platesFor((W - m.bar) / 2);
  return `<div class="plates" data-plates><b>Each side</b> ${out.map(v => `<i class="pl pl${String(v).replace(".", "_")}">${fmtKg(v)}</i>`).join("")}${left ? ` <span class="sub">+${fmtKg(left)} kg short</span>` : ""}</div>`;
}
function perSetDiff(p) { return !!p && p.s.some(z => z.reps !== "" && z.load && num(z.load) !== num(p.load)); }
function setsText(p) {
  const ss = p.s.filter(z => z.reps !== "").map(z => z.part ? Object.assign({}, z, { reps: z.reps + "+" + z.part + "p" }) : z);
  if (ss.some(z => z.split)) return ss.map(z => (z.split ? z.split.replace(/\//g, "·") : (z.load || p.load)) + "×" + z.reps).join(", ") + " (B·M·E kg)";
  if (!perSetDiff(p)) return p.load + " kg × " + ss.map(z => z.reps).join(", ");
  return ss.map(z => (z.load || p.load) + "×" + z.reps).join(", ") + " kg";
}
function card(x, i) {
  const tags = [...x.name.matchAll(/\(SS-([A-Z])\)|\[(LP|SH)\]/g)];
  const ss = tags.find(t => t[1])?.[1], fin = tags.find(t => t[2])?.[2];
  const p = prog[x.plain] || {}, rs = dayRows(week, day);
  const partner = ss ? rs.find(y => y !== x && y.name.includes("(SS-" + ss + ")")) : null;
  const n = Math.max(x.sets, loggedSets(x) ? x.s.reduce((a, s, k) => s.reps !== "" ? k + 1 : a, 0) : 0);
  const lastReps = (x.last.split(" x ")[1] || "").split(",").map(t => t.trim());
  const done = x.sets && loggedSets(x) >= x.sets;
  const draft = ls.get("gl.loaddraft", {})[x.r];
  const co = coach(x), [clo, chi] = range(x.reps);
  const loadVal = ([...x.s].reverse().find(z => z.reps !== "" && z.load) || {}).load || x.load || draft || (co.load != null ? fmtKg(co.load) : (x.last.split(" kg")[0] || ""));
  const wu = warmup(x, num(loadVal));
  let h = `<section class="card ${done ? "done" : ""}" data-i="${i}">
  <div class="ch"><div><h2><button type="button" class="h2btn" data-a="hist" aria-label="History of ${esc(nice(x.plain))}">${esc(nice(x.plain))}<span class="histico">History ›</span></button></h2><div class="tags">${x.added ? `<span class="tag g">Added</span>` : ""}${!x.added && x.orig && x.plain !== x.orig ? `<span class="tag">Instead of ${esc(nice(x.orig))}</span>` : ""}${ss ? `<span class="tag a">Superset ${esc(ss)}${partner ? " · with " + esc(nice(partner.plain)) : ""}</span>` : ""}${fin ? `<span class="tag f">${fin === "LP" ? "Partials on last set" : "15 s stretch hold on last set"}</span>` : ""}${/^swap:/.test(x.notes) && x.plain === x.orig ? `<span class="tag">${esc(x.notes.split("·")[0])}</span>` : ""}</div></div><span class="tick">${done ? "✓" : loggedSets(x) + "/" + x.sets}</span></div>
  <div class="meta"><span><b>${x.sets}</b> sets${x.modeNote ? ` <small class="modenote">was ${x.setsBase} · ${esc(x.modeNote)}</small>` : ""}</span><span><b>${esc(x.reps)}</b> reps</span><span>RIR <b>${esc(x.rir)}</b></span><span>Rest <b>${esc(p.rest || "90 s")}</b></span></div>
  <div class="last">${x.last && !perSetDiff(prevDone(x)) ? "Last week: " + esc(x.last) : prevDone(x) && x.last ? "Last week: " + esc(setsText(prevDone(x))) : (pv => pv ? "Last time: " + esc(setsText(pv)) : "No previous session yet")(prevDone(x))}</div>
  ${lastVoice(x)}<div class="coach">${co.none ? `<b>Coach</b> Find a load for ${clo}–${chi} reps with ${fmtRir(co.t)} in the tank` : `<b>Coach</b> <span class="cv">${fmtKg(co.load)} kg × ${co.reps} · RIR ${fmtRir(co.t)}</span><span class="why">${esc(co.why)}</span>`}</div>
  ${wu ? `<div class="wu"><b>Warm-up</b> ${esc(wu)}</div>` : ""}
  ${p.machine || machOf(x.plain).demo ? `<div class="mach">${p.machine ? `<b>Machine</b> ${esc(p.machine)}` : ""}${machOf(x.plain).demo ? ` <a class="demo" href="${esc(machOf(x.plain).demo)}" target="_blank" rel="noopener">▶ Demo</a>` : ""}</div>` : ""}
  ${p.cue ? `<details class="cue"><summary>Cue</summary>${esc(p.cue)}</details>` : ""}
  ${(() => { const ta = isTA(x), sp = ta ? (taPrefill(x, co) || [0, 0, 0]) : null;
    const sd = machOf(x.plain).sides, tog = `<div class="togrow"><button type="button" class="tatog ${ta ? "on" : ""}" data-a="tatoggle" role="switch" aria-checked="${ta}"><span class="trk"><i></i></span>Torque arm</button>
      <label class="sides"><span>Load is</span><select data-a="sides" aria-label="Load is">${[["", "Total"], ["each", "Per side, both move"], ["uni", "Per side, one at a time"]].map(([v, l]) => `<option value="${v}" ${sd === v ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>`;
    if (!ta) return platesLine(x, num(loadVal)) + `<div class="load"><label for="ld${i}">Load kg</label><button class="step" type="button" data-a="ld-" aria-label="Less load">−</button><input id="ld${i}" inputmode="decimal" value="${esc(loadVal)}" data-a="load"><button class="step" type="button" data-a="ld+" aria-label="More load">+</button></div>${tog}`;
    return `<div class="horns">${HORN.map((h, k) => `<label class="horn"><span>${h}</span><input inputmode="decimal" data-a="horn" data-k="${k}" value="${sp[k] || ""}" placeholder="0"></label>`).join("")}<div class="htot"><span>Total</span><b class="num" data-tot>${fmtKg(splitTot(sp))}</b></div></div>
      <input type="hidden" id="ld${i}" data-a="load" value="${fmtKg(splitTot(sp))}">
      ${co.load != null && !co.none ? `<div class="hint">Coach: ${fmtKg(co.load)} kg total. Change goes on <b>Begin</b> (stretch hardest).</div>` : ""}${tog}`; })()}
  <div class="sh"><span>Set</span><span style="text-align:center">Reps</span><span style="text-align:center">Reps in reserve</span><span></span></div>`;
  for (let k = 0; k < Math.max(1, n); k++) {
    const s = x.s[k], saved = s.reps !== "";
    h += `<div class="set ${saved ? "saved" : ""}" data-k="${k}" data-part="${esc(s.part || "")}"><button type="button" class="n" data-a="part" aria-label="Set ${k + 1}: add sloppy or partial reps">${k + 1}${s.part ? `<small>+${esc(s.part)}</small>` : ""}</button>
    <input inputmode="numeric" aria-label="Set ${k + 1} reps" placeholder="${esc(co.none ? (lastReps[k] || clo) : co.reps)}" value="${esc(s.reps)}" data-a="reps">
    <div class="rir" role="group" aria-label="Set ${k + 1} reps in reserve">${["0","1","2","3","4"].map(v => `<button type="button" data-a="rir" data-v="${v}" class="${s.rir !== "" && String(Math.min(4, +s.rir)) === v ? "on" : ""}">${v === "4" ? "4+" : v}</button>`).join("")}</div>
    <button class="save" type="button" data-a="save" aria-label="Save set ${k + 1}">${saved ? "✓" : "Save"}</button></div>`;
  }
  if (x._bump) h += `<div class="bump ${x._bump.up ? "up" : "down"}"><span>${esc(x._bump.msg)}</span><button type="button" data-a="bump" data-w="${x._bump.w}">Use ${fmtKg(x._bump.w)} kg</button></div>`;
  if (fin) h += `<div class="fin">Last set: ${fin === "LP" ? "after failure, 4–6 half reps in the stretched half." : "after the last rep, hold the stretch for 15 s."}</div>`;
  const fl = x.flag, pm = fl.match(/\bP(\d+)(?:@([\w-]+))?/), pv = pm && pm[1], ploc = pm && pm[2] ? pm[2].split("-") : [];
  h += `<div class="flaglbl">What stopped the set?</div><div class="chips flags">
    <button type="button" data-a="fG" class="${/\bG\b/.test(fl) ? "on" : ""}">Grip</button>
    <button type="button" data-a="fB" class="${/\bB\b/.test(fl) ? "on" : ""}">Breathing</button>
    <button type="button" data-a="fS" class="${/\bS\b/.test(fl) ? "on" : ""}">Balance</button>
    <button type="button" data-a="fP" class="${pv ? "on" : ""}">Pain${pv ? ` ${pv}/10${ploc[0] ? " · " + esc(PAINLOC[ploc[0]] || ploc[0]) + (ploc[1] ? " " + ploc[1].toUpperCase() : "") : ""}` : ""}</button>
    ${fin === "LP" ? [4,5,6].map(v => `<button type="button" data-a="fLP" data-v="${v}" class="${fl.includes("LP" + v) ? "on" : ""}">LP${v}</button>`).join("") : ""}
    ${fin === "SH" ? `<button type="button" data-a="fSH" class="${/SH\d+/.test(fl) ? "on" : ""}">SH15</button>` : ""}
    </div>
    <div class="painbox" hidden><div class="pq">Where?</div><div class="chips sm" data-grp="ploc">${Object.entries(PAINLOC).map(([k, l]) => `<button type="button" data-a="ploc" data-v="${k}" class="${ploc[0] === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="chips sm" data-grp="pside">${[["l", "Left"], ["r", "Right"], ["b", "Both"]].map(([k, l]) => `<button type="button" data-a="pside" data-v="${k}" class="${ploc[1] === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="pq">How bad? 1 = barely there, 10 = had to stop</div><div class="chips sm nums">${[1,2,3,4,5,6,7,8,9,10].map(v => `<button type="button" data-a="pv" data-v="${v}" class="${String(v) === pv ? "on" : ""}">${v}</button>`).join("")}</div>
      ${pv ? `<button type="button" class="linkbtn" data-a="pv" data-v="0">Remove pain flag</button>` : ""}</div>
  <div class="notes"><input placeholder="Notes" value="${esc(x.notes)}" data-a="notes" aria-label="Notes">
  <select data-a="swap" aria-label="Swap exercise"><option value="">Swap…</option>${x.added ? "" : [p.alt1, p.alt2, ...(prog[x.orig] && x.orig !== x.plain ? [prog[x.orig].alt1, prog[x.orig].alt2] : [])].filter(Boolean).map(a => `<option>${esc(a)}</option>`).join("")}${x.added ? "" : `<option value="__other">Other exercise…</option>`}${!x.added && x.plain !== x.orig ? `<option value="__undo">Back to ${esc(nice(x.orig))}</option>` : ""}</select></div>
  <div class="fb">${feedback(x)}</div>
  ${loggedSets(x) || x.flag || x.notes ? `<div class="hint">To clear one set: tap its ✓ twice.</div><button type="button" class="reset" data-a="reset">Reset this exercise</button>` : ""}
  ${x.added ? `<button type="button" class="reset" data-a="remove">Remove from this session</button>` : ""}</section>`;
  return h;
}
function feedback(x) {
  const bits = [];
  if (loggedSets(x)) bits.push("Hard sets <b>" + esc(x.hard || "0") + "</b>");
  if (x.vs) bits.push("Set 1 vs last week <b>" + esc(x.vs) + "</b>");
  return bits.join(" · ");
}
/* time / energy mode: compress today's session, keep the first compound lift intact */
function applyMode() {
  const rs = dayRows(week, day), m = ls.get("gl.mode", {})[week + "|" + day] || {};
  rs.forEach(x => { if (x.setsBase == null) x.setsBase = x.sets; x.sets = x.setsBase; x.modeNote = ""; });
  if (!m.energy && !m.time) return;
  const firstCompound = rs.find(x => exInfo(x).compound);
  const restMin = x => restSec((prog[x.plain] || {}).rest) / 60;
  if (m.energy && m.energy < 100) rs.forEach(x => { if (x === firstCompound) return; const cut = m.energy <= 60 ? 1 : (exInfo(x).compound ? 0 : 1); x.sets = Math.max(1, x.setsBase - cut); if (cut) x.modeNote = "energy " + m.energy + "%"; });
  if (m.time) {
    const est = () => rs.reduce((a, x) => a + x.sets * (restMin(x) + 0.75), 0) + 8;
    let guard = 50;
    while (est() > m.time && guard-- > 0) {
      const cand = rs.slice().reverse().find(x => x !== firstCompound && x.sets > 1 && !exInfo(x).compound) || rs.slice().reverse().find(x => x !== firstCompound && x.sets > 1);
      if (!cand) break; cand.sets--; cand.modeNote = m.time + " min";
    }
  }
}
function viewTrain() {
  if (week == null) { const ui = ls.get("gl.ui", {}); [week, day] = ui.week != null ? [ui.week, ui.day] : defaultPick(); curEx = ui.ex || 0; }
  ls.set("gl.ui", { week, day, ex: curEx });
  applyMode();
  const rs = dayRows(week, day);
  if (curEx > rs.length) curEx = 0;
  trainHeader();
  const addCard = `<section class="card addcard"><h2>Add an exercise</h2><p class="sub">Extra work counts toward your weekly sets per muscle, like the plan's own exercises.</p><button type="button" class="btn full" data-act="addex">＋ Add exercise</button><button type="button" class="btn alt full" data-act="finish" style="margin-top:10px">Finish session</button></section>`;
  $("view").innerHTML = rs.length ? `<div class="deck" id="deck">${rs.map(x => card(x, rows.indexOf(x))).join("")}${addCard}</div>` : `<div class="empty">No session here. Pick another day.</div>`;
  const deck = $("deck"); if (!deck) return;
  deck.scrollLeft = curEx * deck.clientWidth;
  requestAnimationFrame(() => $("exstrip")?.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" }));
  let t; deck.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(() => { const k = Math.round(deck.scrollLeft / deck.clientWidth); if (k !== curEx) { curEx = k; markStrip(); } }, 80); }, { passive: true });
  wake(true);
}
function markStrip() {
  const st = $("exstrip"); if (!st) return;
  st.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === curEx));
  st.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  ls.set("gl.ui", { week, day, ex: curEx });
}
function goEx(k, smooth = true) {
  const deck = $("deck"); if (!deck) return;
  curEx = k; deck.scrollTo({ left: k * deck.clientWidth, behavior: smooth ? "smooth" : "auto" }); markStrip();
  const top = deck.getBoundingClientRect().top; if (top < 0) scrollBy({ top: top - 150, behavior: smooth ? "smooth" : "auto" });
}
/* keep the screen on while training */
let wl = null;
async function wake(on) {
  try {
    if (on && !wl && "wakeLock" in navigator && document.visibilityState === "visible") { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); }
    if (!on && wl) { await wl.release(); wl = null; }
  } catch (_) { wl = null; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && route === "train") wake(true); });
function rowVals(x) { return [x.load, ...x.s.flatMap(s => [s.reps, s.rir])]; }
const setLoads = x => x.s.map(z => z.reps === "" ? "" : (z.load || x.load));
const sLoad = (x, z) => num(z.load) ?? num(x.load);
async function writeLog(x, kind) {
  const data = kind === "sets" ? [{ range: `Log!H${x.r}:R${x.r}`, values: [rowVals(x)] }, { range: `Log!AD${x.r}:AH${x.r}`, values: [setLoads(x)] }, { range: `Log!AI${x.r}:AM${x.r}`, values: [x.s.map(z => z.split ? "'" + z.split : "")] }, { range: `Log!AN${x.r}:AR${x.r}`, values: [x.s.map(z => z.part || "")] }]
    : kind === "all" ? [{ range: `Log!H${x.r}:T${x.r}`, values: [[...rowVals(x), textSafe(x.flag), textSafe(x.notes)]] }, { range: `Log!AD${x.r}:AH${x.r}`, values: [setLoads(x)] }, { range: `Log!AI${x.r}:AM${x.r}`, values: [x.s.map(z => z.split ? "'" + z.split : "")] }]
    : [{ range: `Log!S${x.r}:T${x.r}`, values: [[textSafe(x.flag), textSafe(x.notes)]] }];
  cacheLog(x);
  const ok = await enqueue(data);
  if (ok) {
    try { const [v] = await getRanges([`Log!U${x.r}:W${x.r}`]); const r = v[0] || []; x.vs = r[0] || ""; x.hard = r[2] || ""; cacheLog(x); } catch (_) {}
  }
  return ok;
}
function cacheLog(x) {
  const v = D.log[x.r - 5] || (D.log[x.r - 5] = []); while (v.length < 23) v.push("");
  [x.load, ...x.s.flatMap(s => [s.reps, s.rir]), x.flag, x.notes, x.vs, v[21] || "", x.hard].forEach((val, k) => v[7 + k] = val);
  while (v.length < 44) v.push(""); setLoads(x).forEach((val, k) => v[29 + k] = val); x.s.forEach((z, k) => { v[34 + k] = z.split || ""; v[39 + k] = z.part || ""; });
  ls.set("gl.cache", D);
}
function markSessionDone() {
  // first saved set of today's planned session -> Daily "Session done"
  const p = planFor(today0()); if (!p || p.week !== week || p.code !== day) return;
  const i = dailyIndexFor(today0()); if (i < 0 || i >= D.daily.length || dval(i, "G")) return;
  const row = D.daily[i] || (D.daily[i] = []); while (row.length <= 6) row.push(""); row[6] = day;
  enqueue([{ range: `Daily!G${D0 + i}`, values: [[day]] }]);
}

/* rest timer */
let tEnd = 0, tInt = null, ac = null;
const fmtT = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
function restSec(t) { const m = String(t).match(/([\d.]+)\s*(min|s)/); return m ? Math.round(+m[1] * (m[2] === "min" ? 60 : 1)) : 90; }
function audioInit() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (_) {} }
function beep() { if (!settings.sound) return; try { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .35); } catch (_) {} }
function startRest(x, k) {
  const p = prog[x.plain] || {}, rs = dayRows(week, day), ss = (x.name.match(/\(SS-([A-Z])\)/) || [])[1];
  const partner = ss ? rs.find(y => y !== x && y.name.includes("(SS-" + ss + ")")) : null;
  let txt = x.sets - loggedSets(x) > 0 ? "Set " + (k + 2) + " next · " + nice(x.plain) : "Exercise done · next exercise";
  if (partner && loggedSets(partner) < partner.sets) txt = "Superset · go to " + nice(partner.plain);
  $("tX").textContent = txt; tEnd = Date.now() + restSec(p.rest) * 1000;
  $("timer").classList.add("on", "keep"); $("timer").classList.remove("go"); tick(); clearInterval(tInt); tInt = setInterval(tick, 250);
}
function tick() { const s = Math.max(0, Math.round((tEnd - Date.now()) / 1000)); $("tT").textContent = fmtT(s); if (s === 0 && !$("timer").classList.contains("go")) { $("timer").classList.add("go"); $("tX").textContent = "Go — next set"; beep(); } }
$("tMinus").onclick = () => { tEnd -= 15000; tick(); };
$("tPlus").onclick = () => { tEnd += 15000; $("timer").classList.remove("go"); tick(); };
$("tSkip").onclick = () => { clearInterval(tInt); $("timer").classList.remove("on", "go", "keep"); };

/* ================= PROGRESS ================= */
const RV = { week: 0, start: 1, bw: 2, chg: 3, kcal: 4, prot: 5, steps: 6, sleep: 7, rest: 8, rec: 9, hrv: 10, rhr: 11, sessions: 23 };
const REGIONS = ["Chest - upper","Chest - mid/lower","Quads - vasti","Quads - rectus femoris","Hamstrings","Adductors","Glutes","Calves","Front delts","Side delts","Rear delts","Lats","Upper back","Traps","Biceps","Triceps - long head","Triceps - lateral/medial","Forearms","Abs"];
const PRI = new Set(["Chest - upper","Chest - mid/lower","Quads - vasti","Lats","Upper back"]);
const GROUPS = [["Chest","BB","BC","AY","AZ"],["Quads","BG","BH","BD","BE"],["Back","BL","BM","BI","BJ"],["Everything else","BN","BO",null,null]];
let pWeek = null;
const rv = (w, col) => (D.review[w] || [])[typeof col === "number" ? col : colIdx(col)] ?? "";
function reviewWeekDefault() {
  const d = Math.round((today0() - start) / dayMs);
  if (d < 6) return 0;                      // nothing to review before the first Sunday of week 1
  return Math.min(24, Math.floor((d + 1) / 7));  // on Sunday of week w, review week w
}
function lineChart(pts, avg) {
  const W = 340, H = 140, L = 30, R = 8, T = 10, B = 22;
  const all = [...pts, ...avg].map(p => p[1]); if (!all.length) return `<div class="empty" style="padding:20px">No weigh-ins yet.</div>`;
  const xs = [...pts, ...avg].map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 6);
  let y0 = Math.floor(Math.min(...all) - .5), y1 = Math.ceil(Math.max(...all) + .5);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Body weight chart">`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${yv.toFixed(1)}</text>`; }
  s += pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="var(--mut)" opacity=".6"/>`).join("");
  if (avg.length > 1) s += `<polyline fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round" points="${avg.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>`;
  const lbl = d => { const dt = dateForIndex(d); return dt.getDate() + " " + dt.toLocaleDateString("en-GB", { month: "short" }); };
  s += `<text x="${L}" y="${H - 6}">${lbl(x0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${lbl(x1)}</text></svg>`;
  return s;
}
function spark(vals) {
  const v = vals.map((y, x) => [x, y]).filter(p => p[1] != null); if (v.length < 2) return "";
  const W = 80, H = 24, ys = v.map(p => p[1]), a = Math.min(...ys), b = Math.max(...ys) || a + 1, xm = v[v.length - 1][0] || 1;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline fill="none" stroke="var(--red)" stroke-width="2" points="${v.map(p => (p[0] / xm * (W - 4) + 2) + "," + (H - 3 - (p[1] - a) / ((b - a) || 1) * (H - 6))).join(" ")}"/></svg>`;
}
function viewProgress() {
  if (pWeek == null) pWeek = reviewWeekDefault();
  const w = pWeek;
  const sub = ["overview", "strength", "body", "review"].includes(subRoute) ? subRoute : "overview";
  $("top").innerHTML = head("Progress", `Week ${w === 0 ? "0 (intro)" : w}${rv(w, 1) ? " · from " + esc(rv(w, 1)) : ""}`,
    `<div class="row2">${stepper("pdown", "pup", w === 0 ? "Intro" : "Week " + w)}</div>${segs("progress", sub, [["overview", "Overview"], ["strength", "Strength"], ["body", "Body"], ["review", "Review"]])}`);
  let h = "";
  const S = {};
  // week in a nutshell
  h = "";
  if (w >= 1) {
    const wr = rows.filter(x => x.week === w), hardW = wr.reduce((a, x) => a + (num(x.hard) || 0), 0), prW = wr.filter(isPR).length;
    const daysDone = ["D1","D2","D3","D4","D5","D6"].filter(d => dayRows(w, d).some(loggedSets)).length;
    h += `<section class="card"><div class="nutlabel">Week ${w} in a nutshell</div><div class="kpis">
      <div class="kpi"><div class="v">${daysDone}<small>/6</small></div><div class="l">Sessions</div></div>
      <div class="kpi"><div class="v">${Math.round(hardW)}</div><div class="l">Hard sets</div></div>
      <div class="kpi"><div class="v">${prW}</div><div class="l">New bests</div></div></div></section>`;
  }
  S.nut = h; h = "";
  // Sunday review
  if (w >= 1) {
    h += `<section class="card"><div class="ch"><div><h2>Sunday review</h2><div class="sub">Your decision sets the sets for week ${w + 1}. Blue outline = the plan's suggestion. Blank = HOLD.</div></div></div>`;
    for (const [g, sug, dec, idx, vs] of GROUPS) {
      const s = rv(w, sug), d = rv(w, dec);
      h += `<div class="grp"><div class="tr"><b>${g}</b><span class="sub">${idx ? "Index " + esc(rv(w, idx) || "–") + (rv(w, vs) ? " · " + esc(rv(w, vs)) + " vs last wk" : "") : ""}</span></div>
        <div class="sub">Suggested: <b>${esc(s || "–")}</b></div>
        <div class="dec" data-dec="${dec}">${["ADD","HOLD","CUT","DELOAD"].map(o => `<button type="button" data-v="${o}" class="${d === o ? "on" : ""} ${String(s).toUpperCase().startsWith(o) ? "sug" : ""}">${o}</button>`).join("")}</div></div>`;
    }
    h += `<button type="button" class="btn alt full" data-act="acceptall" style="margin-top:12px">Accept all suggestions</button>`;
    h += `<div class="notes"><input placeholder="Review note" value="${esc(rv(w, "BP"))}" data-act="rnote" aria-label="Review note"></div></section>`;
  } else h += `<section class="card"><h2>Sunday review</h2><p class="sub">The first review is on the Sunday of week 1. Use ‹ › to pick a week.</p></section>`;
  S.review = h; h = "";
  // body weight
  const pts = [], avg = [];
  D.daily.forEach((r, i) => { const a = num(r[colIdx("I")]), b = num(r[colIdx("J")]); if (r[colIdx("I")] !== undefined && r[colIdx("I")] !== "" && a != null) pts.push([i, a]); if (r[colIdx("J")] !== "" && b != null && pts.length) avg.push([i, b]); });
  const lastAvg = avg.length ? avg[avg.length - 1][1] : null, sw = num(tgt("Start bodyweight"));
  h += `<section class="card"><h2>Body weight</h2><div class="kpis">
    <div class="kpi"><div class="v">${lastAvg != null ? lastAvg.toFixed(1) : "–"}</div><div class="l">7-day avg kg</div></div>
    <div class="kpi"><div class="v">${esc(rv(w, RV.chg) || "–")}</div><div class="l">Change this week</div></div>
    <div class="kpi"><div class="v ${lastAvg != null && sw != null ? (lastAvg - sw >= 0 ? "up" : "down") : ""}">${lastAvg != null && sw != null ? (lastAvg - sw >= 0 ? "+" : "") + (lastAvg - sw).toFixed(1) : "–"}</div><div class="l">Since start (${sw ?? "–"} kg)</div></div></div>
    ${lineChart(pts, avg)}<div class="hint">Dots = morning weigh-ins. Red line = 7-day average. Target gain from week 3: ${esc(tgt("Target gain, low"))}–${esc(tgt("Target gain, high"))} kg a week.</div>
    <div class="hint">${esc(tgt("Calorie advice"))}</div></section>`;
  S.weight = h; h = "";
  // sets per region
  const vals = REGIONS.map((n, k) => [n, num(rv(w, 24 + k)) || 0]);
  const mx = Math.max(10, ...vals.map(v => v[1]));
  h += `<section class="card"><h2>Hard sets this week</h2><div class="sub">Sessions done: ${esc(rv(w, RV.sessions) || "0")}. Red = priority muscles.</div><div class="bars">${vals.map(([n, v]) => `<div class="bar ${PRI.has(n) ? "p" : ""}"><span>${esc(n)}</span><span class="tr2"><i style="width:${100 * v / mx}%"></i></span><span class="v">${v ? (Math.round(v * 10) / 10) : "–"}</span></div>`).join("")}</div></section>`;
  S.sets = h; h = "";
  // anchors
  const anchorCols = [43,44,45,46,47,48,49];
  const names = ["Pendulum squat (D1)","Incline press machine (30°) (D2)","Chest-supported T-bar row (D2)","Lat pulldown, neutral close (D2)","Romanian deadlift (D3)","Hack squat (D3)","Converging chest press (D4)"];
  h += `<section class="card"><h2>Anchor lifts</h2><div class="sub">Set-1 index = load × (1 + (reps + RIR) / 30). Up = stronger in that rep range.</div><table class="t"><tr><th>Lift</th><th></th><th style="text-align:right">Wk ${w}</th></tr>
    ${anchorCols.map((c, k) => { const series = D.review.slice(1, w + 1).map(r => num((r || [])[c])); return `<tr><td>${esc(names[k])}</td><td>${spark(series)}</td><td class="n">${esc(rv(w, c) || "–")}</td></tr>`; }).join("")}</table></section>`;
  S.anchors = h; h = "";
  // recovery
  const prev = w > 0 ? w - 1 : null;
  const rec = [["Sleep h", RV.sleep],["Restorative h", RV.rest],["Recovery %", RV.rec],["HRV ms", RV.hrv],["RHR bpm", RV.rhr],["Calories", RV.kcal],["Protein g", RV.prot],["Steps", RV.steps]];
  h += `<section class="card"><h2>Recovery and food</h2><div class="sub">Weekly averages from your daily check-ins.</div><table class="t"><tr><th></th><th style="text-align:right">Last wk</th><th style="text-align:right">This wk</th></tr>
    ${rec.map(([l, c]) => `<tr><td>${l}</td><td class="n" style="color:var(--mut)">${prev != null ? esc(rv(prev, c) || "–") : "–"}</td><td class="n">${esc(rv(w, c) || "–")}</td></tr>`).join("")}</table></section>`;
  S.recovery = h;
  const prList = rows.filter(x => loggedSets(x) && isPR(x)).sort((a, b) => tkey(b) - tkey(a)).slice(0, 8);
  S.prs = `<section class="card"><h2>Personal bests</h2>${prList.length ? `<div class="plist">${prList.map(x => `<button type="button" data-hist="${esc(x.plain)}"><b>${esc(nice(x.plain))}</b><span>${x.week === 0 ? "Intro" : "Week " + x.week} · ${esc(setsText(x))}</span></button>`).join("")}</div>` : `<p class="sub">No bests yet. A best is a first set that beats every earlier session of that exercise.</p>`}</section>`;
  const exs = [...new Set(rows.filter(loggedSets).map(x => x.plain))].sort();
  S.exlist = `<section class="card"><h2>Every exercise</h2><p class="sub">Tap one for its full history.</p><div class="plist">${exs.map(n => `<button type="button" data-hist="${esc(n)}"><b>${esc(nice(n))}</b><span>${sessionsOf({ plain: n, week: 99, day: "D6" }).length} sessions</span></button>`).join("") || `<p class="sub">Nothing logged yet.</p>`}</div></section>`;
  const st = streaks(), bd = badges(), recs = records();
  S.streak = `<section class="card"><div class="kpis"><div class="kpi"><div class="v">${st.train}</div><div class="l">Session streak</div></div><div class="kpi"><div class="v">${st.check}</div><div class="l">Check-in streak</div></div><div class="kpi"><div class="v">${bd.filter(b => b[1]).length}<small>/${bd.length}</small></div><div class="l">Badges</div></div></div>
    <div class="badges">${bd.map(([n, ok]) => `<span class="badge ${ok ? "ok" : ""}">${esc(n)}</span>`).join("")}</div></section>`;
  S.prs = `<section class="card"><h2>Records</h2><p class="sub">New bests, plus life-adjusted records: your best on low sleep, red recovery, a deficit day or a comeback.</p>${recs.length ? `<div class="plist">${recs.slice(0, 12).map(r => `<button type="button" data-hist="${esc(r.y.plain)}"><b>${esc(nice(r.y.plain))}</b><span><em class="rk rk-${r.kind}">${esc(r.label)}</em> ${r.y.week === 0 ? "Intro" : "Week " + r.y.week} · ${r.top ? fmtKg(r.top.w) + " kg × " + r.top.r : ""}${r.tags.length && r.kind === "best" ? " · " + r.tags.map(t => t[1]).join(", ") : ""}</span></button>`).join("")}</div>` : `<p class="sub">No records yet. Beat an earlier session of any exercise to start the list.</p>`}</section>`;
  const pick = { overview: [S.nut, strengthCard(), S.streak], strength: [S.prs, S.anchors, S.exlist], body: [S.weight, tapeCard(), photoCard(), healthCard(), S.recovery], review: [S.review] }[sub];
  $("view").innerHTML = pick.join("");
  if (sub === "body" && settings.drive) drawPhotos();
}

/* ================= PLAN ================= */
let planWeek = null;
function viewPlan() {
  const sub = ["week", "program", "library", "machines"].includes(subRoute) ? subRoute : "week";
  const cur = planFor(today0()); if (planWeek == null) planWeek = cur ? cur.week : 0;
  const w = planWeek;
  $("top").innerHTML = head("Plan", sub === "week" || sub === "program" ? (w === 0 ? "Intro days" : "Week " + w) : (sub === "library" ? "Exercises and muscle credit" : "Machine settings"),
    `${sub === "week" || sub === "program" ? `<div class="row2">${stepper("plw-", "plw+", w === 0 ? "Intro" : "Week " + w)}</div>` : ""}${segs("plan", sub, [["week", "Week"], ["program", "Program"], ["library", "Library"], ["machines", "Machines"]])}`);
  let h = "";
  const codes = w === 0 ? ["I1", "I2", "I3"] : ["D1", "D2", "D3", "D4", "D5", "D6"];
  const nameOf = c => (w === 0 ? INTRO[c][1] : (sessNames[c] || c)).replace(" - ", ": ");
  if (sub === "week") {
    const base = w === 0 ? dateForIndex(0) : dateForIndex((w - 1) * 7 + 4);
    h += `<section class="card"><h2>${w === 0 ? "Intro days" : "Week " + w}</h2><div class="plist">`;
    const days = w === 0 ? 4 : 7;
    for (let k = 0; k < days; k++) {
      const dt = new Date(base.getTime() + k * dayMs), c = codes[k], isT = dt.getTime() === today0().getTime();
      const rs = c ? dayRows(w, c) : [], done = c && rs.length && rs.every(x => loggedSets(x) >= x.sets), some = c && rs.some(loggedSets);
      h += c ? `<a class="dayrow ${isT ? "today" : ""}" href="#train" data-act="totrain" data-w="${w}" data-d="${c}"><span class="dd">${esc(fmtDate(dt))}</span><b>${esc(nameOf(c))}</b><span class="st ${done ? "ok" : some ? "part" : ""}">${done ? "Done" : some ? "Started" : isT ? "Today" : ""}</span></a>`
              : `<div class="dayrow rest ${isT ? "today" : ""}"><span class="dd">${esc(fmtDate(dt))}</span><b>Rest</b><span class="st"></span></div>`;
    }
    h += `</div></section>`;
  } else if (sub === "program") {
    for (const c of codes) {
      const rs = dayRows(w, c);
      h += `<section class="card"><h2>${esc(nameOf(c))}</h2><div class="sub">${w === 0 ? INTRO[c][0] : WD[c]}</div><table class="t"><tr><th>Exercise</th><th style="text-align:right">Sets</th><th style="text-align:right">Reps</th><th style="text-align:right">RIR</th><th></th></tr>
        ${rs.map(x => `<tr><td><button type="button" class="linkbtn" data-hist="${esc(x.plain)}">${esc(nice(x.plain))}</button></td><td class="n">${x.sets}</td><td class="n">${esc(x.reps)}</td><td class="n">${esc(x.rir).replace(", last set F", " · F")}</td><td>${w > 0 && (D.prog || []).some(v => v && v[0] === c && v[16] === x.orig) ? `<button type="button" class="editbtn" data-pedit="${esc(c + "|" + x.orig)}" aria-label="Edit ${esc(nice(x.orig))}">Edit</button>` : ""}</td></tr>`).join("")}</table></section>`;
    }
    h += `<p class="hint" style="text-align:center">Tap Edit to change sets, reps, RIR, rest or the cue. Sets still follow your Sunday review.</p>`;
  } else if (sub === "library") {
    h += `<section class="card"><input id="libSearch" type="search" class="search" placeholder="Search exercises" autocomplete="off"><div class="plist" id="libList">${libHTML("")}</div></section>`;
  } else {
    const names = Object.keys(prog).sort();
    h += `<section class="card"><h2>Machines</h2><p class="sub">Settings show on the exercise card. Changes save to the plan.</p>${names.map(n => {
      const li = libRowOf(n), ta = li >= 0 && String(D.lib[li][20] || "") === "TA";
      const mp = machOf(n), mi = machRow(n), raw = (D.mach || [])[mi] || [];
      return `<div class="mrow"><b>${esc(nice(n))}</b><input type="text" class="txt" data-mach="${esc(n)}" value="${esc(prog[n].machine || "")}" placeholder="Machine, seat, settings">
        <div class="mprof" data-prof="${esc(n)}"><label>Pulley<select data-pf="1">${[["1", "1:1"], ["0.5", "2:1"], ["0.25", "4:1"]].map(([v, l]) => `<option value="${v}" ${String(mp.ratio) === v ? "selected" : ""}>${l}</option>`).join("")}${[1, 0.5, 0.25].includes(mp.ratio) ? "" : `<option value="${mp.ratio}" selected>× ${mp.ratio} measured</option>`}</select></label>
        <label>Start kg<input inputmode="decimal" data-pf="2" value="${esc(raw[2] ?? "")}" placeholder="0"></label>
        <label>Step kg<input inputmode="decimal" data-pf="3" value="${esc(raw[3] ?? "")}" placeholder="2.5"></label>
        <label>Bar kg<input inputmode="decimal" data-pf="4" value="${esc(raw[4] ?? "")}" placeholder="–"></label></div>
        <input type="url" class="txt" data-pf="5" data-profurl="${esc(n)}" value="${esc(mp.demo)}" placeholder="Demo video link (YouTube)"><button type="button" class="tatog ${ta ? "on" : ""}" data-taplain="${esc(n)}" role="switch" aria-checked="${ta}"><span class="trk"><i></i></span>Torque arm</button>
        <div class="calrow"><span>${mp.cal === "scale" ? `Measured: stack × ${mp.ratio}${mp.start ? (mp.start > 0 ? " + " : " − ") + fmtKg(Math.abs(mp.start)) + " kg" : ""} at the handles` : "Not measured. The strength score uses the number on the stack."}</span><button type="button" class="btn alt" data-cal="${esc(n)}">${mp.cal === "scale" ? "Measure again" : "Measure"}</button></div></div>`;
    }).join("")}</section>`;
  }
  $("view").innerHTML = h;
}
function libHTML(q) {
  q = q.toLowerCase();
  return libList().filter(e => !q || e.name.toLowerCase().includes(q)).map(e => `<button type="button" data-hist="${esc(e.name)}"><b>${esc(nice(e.name))}</b><span>${esc(credText(e.cred))}</span></button>`).join("") || `<div class="empty">No match.</div>`;
}
document.addEventListener("input", ev => { if (ev.target.id === "libSearch") $("libList").innerHTML = libHTML(ev.target.value); });
document.addEventListener("change", ev => {
  const el = ev.target; const pn = el.closest("[data-prof]")?.dataset.prof || el.dataset.profurl; if (!pn || el.dataset.pf == null) return;
  let i = machRow(pn); D.mach = D.mach || [];
  if (i < 0) { i = D.mach.findIndex(v => !v || !v[0]); if (i < 0) i = D.mach.length; D.mach[i] = [pn, 1, "", "", "", "", ""]; }
  const row = D.mach[i]; while (row.length < 7) row.push(""); row[+el.dataset.pf] = el.value.trim(); if (el.dataset.pf === "1" && [1, 0.5, 0.25].includes(+el.value)) row[7] = ""; ls.set("gl.cache", D);
  enqueue([{ range: `Machines!A${i + 2}:F${i + 2}`, values: [row.slice(0, 6).map(v => textSafe(String(v)))] }, ...(el.dataset.pf === "1" ? [{ range: `Machines!H${i + 2}`, values: [[row[7] || ""]] }] : [])]);
});
document.addEventListener("change", ev => {
  const el = ev.target; if (!el.dataset.mach) return;
  const n = el.dataset.mach, v = el.value.trim(), data = [];
  (D.prog || []).forEach((r, k) => { if (r[16] === n) { while (r.length < 17) r.push(""); r[15] = v; data.push({ range: `Program!P${5 + k}`, values: [[textSafe(v)]] }); } });
  if (prog[n]) prog[n].machine = v; ls.set("gl.cache", D);
  if (data.length) enqueue(data);
});
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-taplain]"); if (!b) return;
  const n = b.dataset.taplain, li = libRowOf(n); if (li < 0) return;
  const on = !(String(D.lib[li][20] || "") === "TA"); const v = D.lib[li]; while (v.length < 21) v.push(""); v[20] = on ? "TA" : ""; ls.set("gl.cache", D);
  b.classList.toggle("on", on); b.setAttribute("aria-checked", on);
  enqueue([{ range: `Library!U${LIB0 + li}`, values: [[on ? "TA" : ""]] }]);
});

/* ================= PRs, life-adjusted records, streaks, badges, heatmap ================= */
const dIndexOf = y => y.week === 0 ? (DAYI[y.day] ?? 0) : (y.week - 1) * 7 + 4 + (DAYI[y.day] ?? 0);
function lifeTags(y) {
  const i = dIndexOf(y), tags = [], sleep = num(dval(i, "AC")), rec = num(dval(i, "T"));
  const kcalPrev = num(dval(Math.max(0, i - 1), "K")), tgtK = num(tgt("Calorie target, now"));
  if (sleep != null && sleep < 6) tags.push(["sleep", "Slept " + fmtKg(Math.round(sleep * 10) / 10) + " h"]);
  if (rec != null && rec < 34) tags.push(["red", "Red recovery " + rec + "%"]);
  if (kcalPrev != null && tgtK != null && kcalPrev < tgtK - 300) tags.push(["deficit", "Deficit day"]);
  const before = rows.filter(z => loggedSets(z) && tkey(z) < tkey(y)).sort((a, b) => tkey(b) - tkey(a))[0];
  if (before && dIndexOf(y) - dIndexOf(before) >= 7) tags.push(["comeback", "Comeback after " + (dIndexOf(y) - dIndexOf(before)) + " days"]);
  return tags;
}
function records() {
  // every logged session, newest first, with what it achieved
  const out = [], byEx = {};
  const sess = rows.filter(y => loggedSets(y) && num(y.load) != null).sort((a, b) => tkey(a) - tkey(b));
  for (const y of sess) {
    const c = capOf(y, rirT(y.rir)).cap, hist = byEx[y.plain] || [], tags = lifeTags(y);
    const best = hist.length ? Math.max(...hist.map(h => h.c)) : null;
    const top = y.s.filter(z => z.reps !== "").reduce((a, z) => { const w = sLoad(y, z) || 0; return !a || w > a.w || (w === a.w && +z.reps > a.r) ? { w, r: +z.reps } : a; }, null);
    if (best != null && c > best * 1.005) out.push({ y, kind: "best", label: "New best", tags, top });
    else if (best != null && tags.length) {
      for (const [k, l] of tags) {
        const same = hist.filter(h => h.tags.some(t => t[0] === k));
        if ((!same.length || c > Math.max(...same.map(h => h.c))) && c >= best * 0.95) { out.push({ y, kind: k, label: "Best on " + l.toLowerCase().replace(/^slept /, "") , tags, top }); break; }
      }
    }
    hist.push({ c, tags }); byEx[y.plain] = hist;
  }
  return out.reverse();
}
function streaks() {
  const t = today0(); let train = 0, check = 0;
  // training streak: planned sessions done in a row (rest days skip), counting back from the last planned day before or on today
  for (let i = Math.min(D.daily.length - 1, dailyIndexFor(t)); i >= 0; i--) {
    const p = planFor(dateForIndex(i)); if (!p || !p.code) continue;
    const done = dayRows(p.week, p.code).some(loggedSets);
    if (done) train++; else if (dateForIndex(i).getTime() === t.getTime()) continue; else break;
  }
  for (let i = Math.min(D.daily.length - 1, dailyIndexFor(t)); i >= 0; i--) {
    if (dval(i, "I") !== "") check++; else if (dateForIndex(i).getTime() === t.getTime()) continue; else break;
  }
  return { train, check };
}
function badges() {
  const sessions = new Set(rows.filter(loggedSets).map(x => x.week + "|" + x.day)).size, recs = records(), st = streaks();
  const fullWeek = [1, 2, 3, 4, 5, 6, 7, 8].some(w => ["D1","D2","D3","D4","D5","D6"].every(d => dayRows(w, d).length && dayRows(w, d).every(x => loggedSets(x) >= x.sets)));
  return [
    ["First session", sessions >= 1], ["10 sessions", sessions >= 10], ["25 sessions", sessions >= 25],
    ["First new best", recs.some(r => r.kind === "best")], ["10 new bests", recs.filter(r => r.kind === "best").length >= 10],
    ["Life-adjusted record", recs.some(r => r.kind !== "best")], ["Full week", fullWeek], ["7-day check-in streak", st.check >= 7],
    ["Deload done", dayRows(9, "D1").some(loggedSets)]
  ];
}
function regionPlan(w) {
  // planned weekly sets per region = sum over the week's exercises of sets x credit
  const plan = Object.fromEntries(REGIONS.map(r => [r, 0]));
  for (const x of rows.filter(y => y.week === w)) { const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) continue; REGIONS.forEach((r, k) => plan[r] += x.sets * (num(e[1 + k]) || 0)); }
  return plan;
}
/* ================= ME ================= */
function viewMe() {
  const email = ls.get("gl.email", "");
  $("top").innerHTML = `<div class="wrap"><div class="tr"><div class="ttl"><h1>You</h1><div class="sub">${esc(settings.name || "")} · ${esc(email || "Signed in with Google")}</div></div><button type="button" class="iconbtn" data-act="meback" aria-label="Close">✕</button></div></div>`;
  const tr = l => tgtRow(l);
  let h = `<details class="sec" open><summary><div><h2>Profile</h2><div class="sub">Stored on this phone</div></div></summary><div class="secbody">
    <div class="f"><label for="pName">Name</label><input id="pName" type="text" class="txt" data-set="name" value="${esc(settings.name)}"></div>
    <div class="f"><label for="pH">Height<span class="u">cm</span></label><input id="pH" inputmode="numeric" data-set="height" value="${esc(settings.height)}"></div>
    ${bodyRows()}
    <div class="f"><label>Start weight<span class="u">kg</span></label><div class="ro">${esc(tgt("Start bodyweight") || "–")}</div></div>
    <div class="f"><label>Current 7-day average<span class="u">kg</span></label><div class="ro">${esc(tgt("Current bodyweight") || "–")}</div></div></div></details>`;
  h += `<details class="sec" open><summary><div><h2>Targets</h2><div class="sub">From the Targets tab. Protein, fat and carbs follow your weight.</div></div></summary><div class="secbody">
    <div class="f wide" data-col="tcal"><label>Calorie target<span class="u">kcal a day · change only when the advice says so</span></label><div class="row"><button class="step" type="button" data-act="cal-" aria-label="Less">−</button><span class="ro" id="calV" style="flex:1">${esc(tgt("Calorie target, now") || "–")}</span><button class="step" type="button" data-act="cal+" aria-label="More">+</button></div><div class="fx">${esc(tgt("Calorie advice"))}</div></div>
    <div class="f"><label>Protein<span class="u">g a day</span></label><div class="ro">${esc(tgt("Protein target") || "–")}</div></div>
    <div class="f"><label>Fat<span class="u">g a day</span></label><div class="ro">${esc(tgt("Fat target") || "–")}</div></div>
    <div class="f"><label>Carbs<span class="u">g a day</span></label><div class="ro">${esc(tgt("Carbohydrate target") || "–")}</div></div>
    <div class="f"><label>Caffeine before training<span class="u">mg</span></label><div class="ro">${esc(tgt("Caffeine dose") || "–")}</div></div>
    <div class="f"><label for="pStart">Week 1 start<span class="u">a Monday · move it if you miss days</span></label><input id="pStart" type="date" data-act="start" value="${esc(tgt("Week 1 start"))}"></div></div></details>`;
  h += `<details class="sec" open><summary><div><h2>Settings</h2></div></summary><div class="secbody">
    <div class="f wide"><label>Rest timer sound</label><div class="chips" data-set="sound">${[["on",true],["off",false]].map(([l, v]) => `<button type="button" data-v="${v}" class="${settings.sound === v ? "on" : ""}">${l === "on" ? "On" : "Off"}</button>`).join("")}</div></div>
    <div class="f wide"><label>Light or dark<span class="u">Works with every theme. Auto follows your phone.</span></label><div class="chips" data-set="theme">${["auto","light","dark"].map(v => `<button type="button" data-v="${v}" class="${(settings.theme || "auto") === v ? "on" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>
    <div class="f wide"><label for="pSheet">Google Sheet ID<span class="u">The app reads and writes this sheet</span></label><input id="pSheet" type="text" class="txt" data-set="sheetId" value="${esc(settings.sheetId)}" style="font-size:16px"><div class="fx"><a href="https://docs.google.com/spreadsheets/d/${esc(settings.sheetId)}/edit" target="_blank" rel="noopener">Open the sheet</a></div></div>
    <div class="f"><label>Data<span class="u">${D?.at ? "Loaded " + new Date(D.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}${queue.length ? " · " + queue.length + " waiting" : " · all saved"}</span></label><button class="btn alt" type="button" data-act="reload">Reload</button></div>
    <div class="f"><label>Google account<span class="u">${esc(email || "")}</span></label><button class="btn alt" type="button" data-act="signout">Sign out</button></div>
    <div class="f wide"><label>Import Whoop data<span class="u">Whoop app → More → App Settings → Data Export. Open the email on your phone and pick the zip. Fills sleep, recovery, strain and workouts; it never overwrites what you typed.</span></label>
      <label class="btn alt full" style="display:grid;place-items:center;margin-top:6px">Choose Whoop zip<input id="whoopFile" type="file" accept=".zip,.csv" hidden></label><div class="fx" id="whoopStatus">${esc(whoopMsg)}</div></div>
    <div class="f"><label>Coach effort calibration<span class="u">${(b => b.n ? `From ${b.n} failure-set check${b.n > 1 ? "s" : ""}: your RIR runs ${b.bias >= 0 ? "+" : ""}${b.bias.toFixed(1)} reps vs true` : "Learns from sets you take to failure")(rirBias())}</span></label><div class="ro" style="color:var(--mut)">${(b => b.n ? (b.bias >= 0 ? "+" : "") + b.bias.toFixed(1) : "–")(rirBias())}</div></div>
    ${themeRow()}
    ${shortcutRow()}
    <div class="f"><label>Intro and setup<span class="u">Wearable: ${esc(settings.source || "not set")}</span></label><button class="btn alt" type="button" data-act="intro">Replay intro</button></div>
    <div class="f"><label>App version<span class="u">${esc(CFG.version || "")}</span></label><button class="btn alt" type="button" data-act="update">Update</button></div></div></details>`;
  h += `<details class="sec"><summary><div><h2>Check-in fields</h2><div class="sub">Turn off what you never track. Hidden fields do not count towards a complete day.</div></div></summary><div class="secbody">${SECS.map(([k, title]) => `<h3>${title}</h3><div class="chips ftog">${F[k].filter(f => f.length > 1 && f[3] !== "ro").map(f => `<button type="button" data-act="fieldtog" data-col="${f[0]}" class="${hiddenF(f[0]) ? "" : "on"}" aria-pressed="${!hiddenF(f[0])}">${esc(f[1])}</button>`).join("")}</div>`).join("")}</div></details>`;
  $("view").innerHTML = h;
}
function applyTheme() { applyAccent(); const t = settings.theme || "auto"; if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }

/* ================= events ================= */
document.addEventListener("click", async ev => {
  const b = ev.target.closest("button,a[data-act]"); if (!b) return;
  const act = b.dataset.act;
  // global
  if (act === "signin") return signIn(false);
  if (act === "reauth") return signIn(false);   // a tap = normal Google sign-in; the silent one runs on its own at start
  if (act === "flush") return flush();
  if (act === "drop") { queue = []; ls.set("gl.queue", queue); syncBadge(); return; }
  if (act === "reload") { await refresh(true); return; }
  if (act === "intro") { showOnboarding(); return; }
  if (act === "update") {
    b.textContent = "…";
    try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (_) {}
    location.reload(); return;
  }
  if (act === "signout") { ls.del(AUTH); ls.del("gl.signedIn"); ls.del("gl.email"); ls.del("gl.cache"); D = null; showSignIn(); return; }
  // today
  if (act === "me") { meBack = location.hash || "#today"; location.hash = "#me"; return; }
  if (act === "meback") { location.hash = meBack || "#today"; return; }
  if (act === "dtoday") { tDay = null; render(); return; }
  if (act === "dprev" || act === "dnext") { tDay = Math.min(D.daily.length - 1, Math.max(0, tDay + (act === "dnext" ? 1 : -1))); render(); return; }
  if (act === "totrain") { week = +b.dataset.w; day = b.dataset.d; curEx = 0; return; }
  const fc = b.closest(".f .chips[data-col]");
  if (fc) { const was = b.classList.contains("on"); fc.querySelectorAll("button").forEach(z => z.classList.remove("on")); if (!was) b.classList.add("on"); queueCell(fc.dataset.col, was ? "" : b.dataset.v, fc.closest(".f")); return; }
  // me
  const sc = b.closest(".chips[data-set],.swatches[data-set]");
  if (sc) { const k = sc.dataset.set; let v = b.dataset.v; if (k === "sound") v = v === "true"; settings[k] = v; saveSettings(); applyTheme(); render(); return; }
  if (act === "cal-" || act === "cal+") {
    const r = tgtRow("Calorie target, now"); const cur = num(tgt("Calorie target, now")) || 2300; const nv = cur + (act === "cal+" ? 50 : -50);
    D.targets[r - 1][1] = String(nv); ls.set("gl.cache", D); $("calV").textContent = nv;
    clearTimeout(viewMe.t); viewMe.t = setTimeout(async () => { if (await enqueue([{ range: `Targets!B${r}`, values: [[nv]] }])) refresh(false); }, 700);
    return;
  }
  // progress
  if (act === "plw-" || act === "plw+") { planWeek = Math.min(maxWeek(), Math.max(0, planWeek + (act === "plw+" ? 1 : -1))); render(); return; }
  if (act === "pdown" || act === "pup") { pWeek = Math.min(24, Math.max(0, pWeek + (act === "pup" ? 1 : -1))); render(); return; }
  if (act === "acceptall") {
    const data = [], r = WR0 + pWeek, rowv = D.review[pWeek] || (D.review[pWeek] = []);
    for (const [, sug, dec] of GROUPS) { const sv = String(rv(pWeek, sug)).toUpperCase(), o = ["ADD","HOLD","CUT","DELOAD"].find(z => sv.startsWith(z)); if (!o) continue; while (rowv.length <= colIdx(dec)) rowv.push(""); rowv[colIdx(dec)] = o; data.push({ range: `'Weekly Review'!${dec}${r}`, values: [[o]] }); }
    render(); if (data.length && await enqueue(data)) refresh(false); return;
  }
  const dc = b.closest(".dec[data-dec]");
  if (dc) {
    const was = b.classList.contains("on"), v = was ? "" : b.dataset.v;
    dc.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === b && !was));
    const r = WR0 + pWeek, rowv = D.review[pWeek] || (D.review[pWeek] = []); while (rowv.length <= colIdx(dc.dataset.dec)) rowv.push(""); rowv[colIdx(dc.dataset.dec)] = v;
    if (await enqueue([{ range: `'Weekly Review'!${dc.dataset.dec}${r}`, values: [[v]] }])) refresh(false);
    return;
  }
  // train
  if (act === "wdown" || act === "wup") { week = Math.min(maxWeek(), Math.max(0, week + (act === "wup" ? 1 : -1))); curEx = 0; render(); return; }
  if (b.dataset.tday) { day = b.dataset.tday; curEx = 0; render(); scrollTo(0, 0); return; }
  if (b.dataset.ex != null) { goEx(+b.dataset.ex); return; }
  if (act === "addex") { openPicker("add"); return; }
  if (act === "tools") { openTools(); return; }
  if (act === "finish") { nutshell(); return; }
  if (act === "skiprest" || act === "unskip") {
    const i = tDay, cols = F[b.dataset.sec].filter(f => f.length > 1 && f[3] !== "ro" && !hiddenF(f[0]) && dval(i, f[0]) === "").map(f => f[0]), cur = ls.get(skipKey(i), []) || [];
    ls.set(skipKey(i), act === "skiprest" ? [...new Set([...cur, ...cols])] : cur.filter(c => !cols.includes(c)));
    render(); if (act === "skiprest") { const el = document.querySelector(`details[data-sec="${b.dataset.sec}"] .tick`); if (el) celebrate(el, 12); } return;
  }
  if (act === "fieldtog") { const c = b.dataset.col, hs = new Set(settings.hideF || []); hs.has(c) ? hs.delete(c) : hs.add(c); settings.hideF = [...hs]; saveSettings(); b.classList.toggle("on", !hs.has(c)); b.setAttribute("aria-pressed", String(!hs.has(c))); return; }
  if (act === "todayrecap") { week = +b.dataset.w; day = b.dataset.d; nutshell(); return; }
  const cardEl = b.closest(".card[data-i]"); if (!cardEl) return;
  const x = rows[+cardEl.dataset.i], a = b.dataset.a, ld = cardEl.querySelector("[data-a=load]");
  const rerender = () => { trainHeader(); const fresh = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`) || cardEl; fresh.outerHTML = card(x, rows.indexOf(x)); };
  if (a === "bump") {
    const W = +b.dataset.w;
    if (isTA(x)) { const hs = cardEl.querySelectorAll("[data-a=horn]"), tot = [...hs].reduce((s2, h) => s2 + (num(h.value) || 0), 0); hs[0].value = fmtKg(Math.max(0, (num(hs[0].value) || 0) + W - tot)); hs[0].dispatchEvent(new Event("input", { bubbles: true })); }
    else { ld.value = fmtKg(W); x.load = x.load || ld.value; draftLoad(x); }
    x._bump = null; b.closest(".bump").remove(); return;
  }
  if (a === "tatoggle") {
    const li = libRowOf(x.plain); if (li < 0) { alertMsg("This exercise is not in the library yet."); return; }
    const on = !isTA(x); const v = D.lib[li]; while (v.length < 21) v.push(""); v[20] = on ? "TA" : ""; ls.set("gl.cache", D);
    rerender(); enqueue([{ range: `Library!U${LIB0 + li}`, values: [[on ? "TA" : ""]] }]); return;
  }
  if (a === "ld-" || a === "ld+") { const v = num(ld.value) || 0, st = stepFor(x, v); ld.value = fmtKg(Math.max(0, v + (a === "ld+" ? st : -st))); ld.dispatchEvent(new Event("change", { bubbles: true })); return; }
  if (a === "part") { const se = b.closest(".set"), cur = +(se.dataset.part || 0), nx = (cur + 1) % 5; se.dataset.part = nx ? String(nx) : ""; b.innerHTML = (+se.dataset.k + 1) + (nx ? `<small>+${nx}</small>` : ""); if (x.s[+se.dataset.k].reps !== "") { x.s[+se.dataset.k].part = se.dataset.part; writeLog(x, "sets"); } return; }
  const setEl = b.closest(".set");
  if (a === "rir") { setEl.querySelectorAll(".rir button").forEach(z => z.classList.toggle("on", z === b)); return; }
  if (a === "reset") {
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Tap again to clear load, sets, flags and notes"; setTimeout(() => { if (b.isConnected) { b.classList.remove("arm"); b.textContent = "Reset this exercise"; } }, 4000); return; }
    x.load = ""; x.s = x.s.map(() => ({ reps: "", rir: "", load: "", split: "", part: "" })); x.flag = ""; x.notes = ""; x.vs = ""; x.hard = ""; b.textContent = "…";
    rerender(); await writeLog(x, "all"); rerender(); return;
  }
  if (a === "remove") {
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Tap again to remove"; setTimeout(() => { if (b.isConnected) { b.classList.remove("arm"); b.textContent = "Remove from this session"; } }, 4000); return; }
    const r = x.r; rows.splice(rows.indexOf(x), 1); D.log[r - 5] = []; ls.set("gl.cache", D); curEx = Math.max(0, curEx - 1); render();
    enqueue([{ range: `Log!A${r}:F${r}`, values: [["", "", "", "", "", ""]] }, { range: `Log!H${r}:T${r}`, values: [Array(13).fill("")] }, { range: `Log!AA${r}`, values: [[""]] }, { range: `Log!AD${r}:AR${r}`, values: [Array(15).fill("")] }]);
    return;
  }
  if (a === "save") {
    const k = +setEl.dataset.k, reps = setEl.querySelector("[data-a=reps]").value.trim(), on = setEl.querySelector(".rir .on"), cur = x.s[k];
    if (cur.reps !== "" && reps === String(cur.reps) && on && String(Math.min(4, +cur.rir)) === on.dataset.v) {
      if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Clear"; setTimeout(() => { if (b.isConnected && b.classList.contains("arm")) { b.classList.remove("arm"); b.textContent = "✓"; } }, 3000); return; }
      x.s[k] = { reps: "", rir: "", load: "", split: "", part: "" }; if (!loggedSets(x)) { x.vs = ""; x.hard = ""; }
      rerender(); await writeLog(x, "sets"); rerender(); return;
    }
    if (!/^\d{1,3}$/.test(reps) || !on) { flash(setEl, !reps ? "Enter reps" : !on ? "Pick RIR" : "Reps must be a whole number"); return; }
    const lv = ld.value.trim(); if (!x.load || k === 0 || !x.s.some((z, j) => j !== k && z.reps !== "")) x.load = lv; x.s[k] = { reps, rir: on.dataset.v, load: lv, part: setEl.dataset.part || "", split: isTA(x) ? [...cardEl.querySelectorAll("[data-a=horn]")].map(h => num(h.value) || 0).join("/") : "" };
    audioInit(); startRest(x, k); stampSession(); liveCalibrate(x, k); rerender(); markSessionDone();
    if (dayDone(week, day)) setTimeout(nutshell, 600); else autoAdvance(x);
    const ok = await writeLog(x, "sets"); rerender();
    if (!ok) { const fb = document.querySelector(`.card[data-i="${rows.indexOf(x)}"] .fb`); if (fb) fb.innerHTML = `<span style="color:var(--amb)">Saved on this phone. It goes to the sheet when the sign-in or signal is back.</span>`; }
    return;
  }
  const tg = k => f => f.includes(k) ? f.filter(t => t !== k) : [...f, k];
  if (a === "ploc" || a === "pside") { const grp = b.closest("[data-grp]"), was = b.classList.contains("on"); grp.querySelectorAll("button").forEach(q => q.classList.remove("on")); if (!was) b.classList.add("on"); return; }
  const pbox = cardEl.querySelector(".painbox"), pl = pbox?.querySelector("[data-grp=ploc] .on")?.dataset.v, ps = pbox?.querySelector("[data-grp=pside] .on")?.dataset.v;
  const flagActs = { fG: tg("G"), fB: tg("B"), fS: tg("S"),
    fSH: f => f.some(t => /^SH/.test(t)) ? f.filter(t => !/^SH/.test(t)) : [...f, "SH15"], fLP: f => [...f.filter(t => !/^LP/.test(t)), "LP" + b.dataset.v],
    pv: f => [...f.filter(t => !/^P\d/.test(t)), ...(+b.dataset.v > 0 ? ["P" + b.dataset.v + (pl ? "@" + pl + (ps ? "-" + ps : "") : "")] : [])] };
  if (a === "fP") { pbox.hidden = !pbox.hidden; if (!pbox.hidden) pbox.classList.add("open"); return; }
  if (flagActs[a]) { x.flag = flagActs[a](x.flag.split(/\s+/).filter(Boolean)).join(" "); rerender(); await writeLog(x, "flags"); return; }
});
function sessKey() { return week + "|" + day; }
function stampSession() { const m = ls.get("gl.sess", {}), k = sessKey(), n = Date.now(); m[k] = m[k] || { start: n }; m[k].end = n; ls.set("gl.sess", m); }
const setIdx = (L, s) => L * (1 + (+s.reps + (s.rir === "" ? 0 : +s.rir)) / 30);
function isPR(x) {
  const L = num(x.load); if (L == null || x.s[0].reps === "") return false;
  const me = setIdx(L, x.s[0]); let best = 0, any = false;
  for (const y of rows) if (y !== x && y.plain === x.plain && tkey(y) < tkey(x) && y.s[0].reps !== "" && num(y.load) != null) { any = true; best = Math.max(best, setIdx(num(y.load), y.s[0])); }
  return any && me > best * 1.005;
}
function nutshell() {
  const rs = dayRows(week, day), m = ls.get("gl.sess", {})[sessKey()] || {};
  const done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0), plan = rs.reduce((a, x) => a + x.sets, 0);
  const hard = rs.reduce((a, x) => a + (num(x.hard) || 0), 0), prs = rs.filter(isPR);
  const mins = m.start ? Math.max(1, Math.round((m.end - m.start) / 60000)) : null;
  const vol = rs.reduce((a, x) => a + x.s.reduce((b, z) => b + (trueLoad(x, sLoad(x, z)) || 0) * (+z.reps || 0), 0), 0);
  const nm = (week === 0 ? INTRO[day][1] : (sessNames[day] || day)).split(/[:\-–]/)[0].trim();
  let el = $("nutshell"); if (!el) { el = document.createElement("div"); el.id = "nutshell"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheetbody nut"><div class="nutlabel">${esc(nm)} in a nutshell</div>
    <div class="nutbig num">${done}<small>/${plan} sets</small></div>
    <div class="kpis"><div class="kpi"><div class="v">${Math.round(hard * 10) / 10}</div><div class="l">Hard sets</div></div>
    <div class="kpi"><div class="v">${mins ?? "–"}</div><div class="l">Minutes</div></div>
    <div class="kpi"><div class="v">${(vol / 1000).toFixed(1)}</div><div class="l">Tonnes moved</div></div></div>
    ${prs.length ? `<div class="prs"><b>${prs.length} new best${prs.length > 1 ? "s" : ""}</b>${prs.map(x => `<span>${esc(shortName(x))} · ${esc(x.load)} kg × ${esc(x.s[0].reps)}</span>`).join("")}</div>` : `<div class="prs"><b>No new bests</b><span>Matched or built on last time. That still counts.</span></div>`}
    ${(eqs => eqs.length ? `<div class="eqs">${eqs.map(t => `<p>${esc(t)}</p>`).join("")}</div>` : "")(equivalents(rs, "s|" + sessKey()))}
    ${(ru => ru.length ? `<div class="rankup"><div class="nutlabel">Rank up</div>${ru.map(r => `<div class="rurow">${badgeSVG(r.k, 34)}<b>${esc(r.g)}</b><span>${esc(r.label)}</span></div>`).join("")}</div>` : "")(rankUps())}
    <div class="ssbtns" style="margin-top:18px"><button type="button" class="btn alt" data-act="shareSession">Share</button><button type="button" class="btn" data-act="nutclose">Done</button></div></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-act=nutclose]")) { $("nutshell")?.classList.remove("on"); } });
/* first-set calibration: if a set was clearly easier or harder than planned, offer a new load for the next sets */
function liveCalibrate(x, k) {
  x._bump = null;
  if (k >= x.sets - 1 || x.week === 9) return;
  const z = x.s[k], q = +z.rir >= 4 ? 5 : +z.rir, r = +z.reps, t = rirT(x.rir), [lo, hi] = range(x.reps), w = sLoad(x, z); if (!w) return;
  const c = w * (1 + (r + effQ(q)) / 30), st = stepFor(x, w), target = Math.max(lo, Math.min(hi, coach(x).reps || lo));
  const W = roundTo(c / (1 + (target + t) / 30), st);
  if (q >= t + 2 && W > w) x._bump = { up: true, w: W, msg: "Stronger than the plan today." };
  else if ((q <= t - 2 || r < lo) && W < w) x._bump = { up: false, w: W, msg: "Heavier than planned. Drop a little to stay on target." };
}
function openTools() {
  const k = week + "|" + day, m = ls.get("gl.mode", {})[k] || {}, rs = dayRows(week, day);
  let el = $("tools"); if (!el) { el = document.createElement("div"); el.id = "tools"; el.className = "sheet"; document.body.append(el); }
  const ch = (key, opts) => `<div class="chips eq" style="--n:${opts.length}" data-mode="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(m[key] || "") === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="toolsclose" aria-label="Close">✕</button><h2>Session tools</h2><span></span></div><div class="sheetbody">
    <section class="card"><h2>Time</h2><p class="sub">Trims isolation sets first. The first big lift stays whole.</p>${ch("time", [["", "Full"], [60, "60 min"], [45, "45 min"], [35, "35 min"]])}</section>
    <section class="card"><h2>Energy</h2><p class="sub">80%: one set less on isolation. 60%: one set less on everything but the first big lift.</p>${ch("energy", [["", "100%"], [80, "80%"], [60, "60%"]])}</section>
    <section class="card"><h2>Equipment busy?</h2><p class="sub">Tap Later to move a lift to the end. Warm-ups follow the new order.</p><div class="plist">${rs.filter(x => loggedSets(x) < x.sets).map(x => `<div class="busyrow"><b>${esc(shortName(x))}</b><button type="button" class="btn alt" data-busy="${x.r}">Later</button><button type="button" class="btn alt" data-busyswap="${x.r}">Swap</button></div>`).join("") || `<p class="sub">Everything is done.</p>`}</div>
    ${(ls.get("gl.order", {})[k] || []).length ? `<button type="button" class="btn alt full" data-act="resetorder" style="margin-top:10px">Back to the planned order</button>` : ""}</section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("#tools button, [data-act=toolsclose]"); if (!t) return;
  ev.stopImmediatePropagation();
  const k = week + "|" + day;
  if (t.dataset.act === "toolsclose") { $("tools").classList.remove("on"); render(); return; }
  const mc = t.closest("[data-mode]");
  if (mc) { const all = ls.get("gl.mode", {}), m = all[k] || {}; m[mc.dataset.mode] = t.dataset.v ? +t.dataset.v : null; all[k] = m; ls.set("gl.mode", all); openTools(); return; }
  if (t.dataset.busy || t.dataset.busyswap) {
    const r = +(t.dataset.busy || t.dataset.busyswap), rs = dayRows(week, day), all = ls.get("gl.order", {});
    if (t.dataset.busy) { const ord = rs.map(x => x.r).filter(v => v !== r); ord.push(r); all[k] = ord; ls.set("gl.order", all); openTools(); return; }
    $("tools").classList.remove("on"); openPicker("swap", rows.find(x => x.r === r)); return;
  }
  if (t.dataset.act === "resetorder") { const all = ls.get("gl.order", {}); delete all[k]; ls.set("gl.order", all); openTools(); }
}, true);
function autoAdvance(x) {
  const rs = dayRows(week, day), k = rs.indexOf(x), ss = (x.name.match(/\(SS-([A-Z])\)/) || [])[1];
  const partner = ss ? rs.find(y => y !== x && y.name.includes("(SS-" + ss + ")")) : null;
  let to = null;
  if (partner && loggedSets(partner) < partner.sets) to = rs.indexOf(partner);
  else if (x.sets && loggedSets(x) >= x.sets) { const nx = rs.findIndex((y, j) => j > k && loggedSets(y) < y.sets); to = nx >= 0 ? nx : null; }
  if (to != null && to !== k) setTimeout(() => goEx(to), 700);
}
async function setPlain(x, plain, note) {
  x.plain = plain; x.notes = note; x.last = ""; x.vs = "";
  const v = D.log[x.r - 5]; if (v) { while (v.length < 27) v.push(""); v[26] = plain; v[19] = note; v[6] = ""; } ls.set("gl.cache", D);
  render();
  if (await enqueue([{ range: `Log!AA${x.r}`, values: [[plain]] }, { range: `Log!T${x.r}`, values: [[textSafe(note)]] }])) {
    try { const [v2] = await getRanges([`Log!G${x.r}:G${x.r}`]); x.last = (v2[0] || [])[0] || ""; if (D.log[x.r - 5]) D.log[x.r - 5][6] = x.last; ls.set("gl.cache", D); if (route === "train") render(); } catch (_) {}
  }
}
const MUSC = ["Chest - upper","Chest - mid/lower","Quads - vasti","Quads - rectus femoris","Hamstrings","Adductors","Glutes","Calves","Front delts","Side delts","Rear delts","Lats","Upper back","Traps","Biceps","Triceps - long head","Triceps - lateral/medial","Forearms","Abs"];
const libList = () => (D.lib || []).filter(v => v[0]).map(v => ({ name: v[0], cred: MUSC.map((_, k) => num(v[1 + k]) || 0) }));
const credText = c => MUSC.map((m, k) => c[k] ? (c[k] === 1 ? m : m + " ½") : "").filter(Boolean).join(", ");
let pick = null;
function openPicker(mode, x) {
  pick = { mode, x, q: "", custom: null };
  let el = $("picker"); if (!el) { el = document.createElement("div"); el.id = "picker"; el.className = "sheet"; document.body.append(el); }
  drawPicker(); requestAnimationFrame(() => el.classList.add("on"));
}
function closePicker() { const el = $("picker"); if (el) el.classList.remove("on"); pick = null; }
function drawPicker() {
  const el = $("picker"); if (!el || !pick) return;
  const title = pick.mode === "add" ? "Add exercise" : "Swap " + nice(pick.x.plain);
  let body;
  if (pick.custom) {
    const c = pick.custom;
    body = `<div class="f wide"><label for="cName">Name</label><input id="cName" type="text" class="txt" value="${esc(c.name)}" placeholder="e.g. Cable crossover" autocomplete="off"></div>
      <div class="f wide"><label>Muscles it trains<span class="u">Tap once = main muscle (1 set). Tap twice = helper (½ set). Three times = off.</span></label>
      <div class="chips musc">${MUSC.map((m, k) => `<button type="button" data-mc="${k}" class="${c.cred[k] === 1 ? "on" : c.cred[k] ? "half" : ""}">${esc(m)}${c.cred[k] === 0.5 ? " ½" : ""}</button>`).join("")}</div></div>
      <button type="button" class="btn full" data-act="pcustomok" style="margin-top:12px">Use this exercise</button>`;
  } else if (pick.chosen) {
    const ch = pick.chosen;
    body = `<div class="card" style="margin:0 0 12px"><h2>${esc(nice(ch.name))}</h2><div class="sub">${esc(credText(ch.cred) || "No muscle credit")}</div></div>
      <div class="f wide"><label>Sets</label><div class="chips eq" style="--n:5" data-pf="sets">${[1,2,3,4,5].map(n => `<button type="button" data-v="${n}" class="${pick.sets === n ? "on" : ""}">${n}</button>`).join("")}</div></div>
      <div class="g2"><div class="f tile"><label for="pReps">Reps</label><input id="pReps" type="text" class="txt" value="${esc(pick.reps)}" style="text-align:center"></div>
      <div class="f tile"><label for="pRir">RIR</label><input id="pRir" type="text" class="txt" value="${esc(pick.rir)}" style="text-align:center"></div></div>
      <button type="button" class="btn full" data-act="paddok" style="margin-top:12px">Add to ${week === 0 ? INTRO[day][1].split(":")[0] : (sessNames[day] || day).split(" - ")[0]}</button>`;
  } else {
    body = `<input id="pSearch" type="search" class="search" placeholder="Search exercises" value="${esc(pick.q)}" autocomplete="off"><div class="plist" id="plist">${plistHTML()}</div>`;
  }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="pback" aria-label="Back">${pick.custom || pick.chosen ? "‹" : "✕"}</button><h2>${esc(title)}</h2><span></span></div><div class="sheetbody">${body}</div>`;
}
function simil(a, b) { let d = 0, na = 0, nb = 0; for (let k = 0; k < a.length; k++) { d += a[k] * b[k]; na += a[k] * a[k]; nb += b[k] * b[k]; } return na && nb ? d / Math.sqrt(na * nb) : 0; }
function plistHTML() {
  const q = pick.q.toLowerCase();
  let list = libList().filter(e => !q || e.name.toLowerCase().includes(q));
  if (pick.mode === "swap" && !q) { const me = libList().find(e => e.name === pick.x.plain); if (me) { list = list.filter(e => e.name !== me.name).map(e => ({ ...e, sim: simil(me.cred, e.cred) })).sort((a, b) => b.sim - a.sim); return `<div class="nutlabel" style="margin:6px 0">Same muscles first</div>` + list.map(e => `<button type="button" data-pick="${esc(e.name)}"><b>${esc(nice(e.name))}${e.sim > 0.8 ? ` <em class="rk">Match</em>` : ""}</b><span>${esc(credText(e.cred))}</span></button>`).join(""); } }
  return (list.map(e => `<button type="button" data-pick="${esc(e.name)}"><b>${esc(nice(e.name))}</b><span>${esc(credText(e.cred))}</span></button>`).join("") || `<div class="empty" style="padding:16px">No match.</div>`)
    + `<button type="button" data-act="pnew"><b>＋ New exercise${pick.q ? ": " + esc(pick.q) : ""}</b><span>Name it and pick the muscles it trains</span></button>`;
}
async function addExercise(name, sets, reps, rir) {
  const used = new Set(D.log.map((v, i) => (v && v[0] !== undefined && v[0] !== "") ? i + 5 : 0));
  let r = ADD0; while (r <= ADDN && used.has(r)) r++;
  if (r > ADDN) { alertMsg("The sheet has no free rows for added exercises."); return; }
  const v = [String(week), day, name + " (added)", String(sets), reps, rir, "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", name];
  D.log[r - 5] = v; ls.set("gl.cache", D); digest();
  curEx = dayRows(week, day).findIndex(x => x.r === r); render();
  await enqueue([{ range: `Log!A${r}:F${r}`, values: [[week, day, name + " (added)", sets, reps, rir]] }, { range: `Log!AA${r}`, values: [[name]] }]);
}
async function ensureLibrary(name, cred) {
  if (libList().some(e => e.name.toLowerCase() === name.toLowerCase())) return;
  let i = (D.lib || []).findIndex(v => !v || !v[0]); if (i < 0) i = (D.lib || []).length;
  if (LIB0 + i > LIBN) return;
  (D.lib = D.lib || [])[i] = [name, ...cred.map(String)]; ls.set("gl.cache", D);
  await enqueue([{ range: `Library!A${LIB0 + i}:T${LIB0 + i}`, values: [[name, ...cred]] }]);
}
function alertMsg(t) { $("banner").innerHTML = `<div class="msg bad">${esc(t)}</div>`; }
document.addEventListener("click", async ev => {
  const b = ev.target.closest("#picker button"); if (!b || !pick) return;
  ev.stopImmediatePropagation();
  const act = b.dataset.act;
  if (act === "pback") { if (pick.custom) pick.custom = null; else if (pick.chosen) pick.chosen = null; else return closePicker(); return drawPicker(); }
  if (act === "pnew") { pick.custom = { name: pick.q, cred: MUSC.map(() => 0) }; return drawPicker(); }
  if (b.dataset.mc != null) { const k = +b.dataset.mc, c = pick.custom; c.name = $("cName").value; c.cred[k] = c.cred[k] === 0 ? 1 : c.cred[k] === 1 ? 0.5 : 0; return drawPicker(); }
  if (act === "pcustomok") {
    const c = pick.custom; c.name = $("cName").value.trim();
    if (!c.name) { $("cName").focus(); return; }
    if (!c.cred.some(Boolean)) { b.textContent = "Pick at least one muscle"; return; }
    await ensureLibrary(c.name, c.cred); pick.custom = null; return choose(c.name, c.cred);
  }
  if (b.dataset.pick) { const e = libList().find(z => z.name === b.dataset.pick); return choose(e.name, e.cred); }
  if (b.closest("[data-pf=sets]")) { pick.sets = +b.dataset.v; return drawPicker(); }
  if (act === "paddok") { const reps = $("pReps").value.trim() || "8-12", rir = $("pRir").value.trim() || "1-2", n = pick.sets || 3, nm = pick.chosen.name; closePicker(); return addExercise(nm, n, reps, rir); }
}, true);
document.addEventListener("input", ev => { if (ev.target.id === "pSearch" && pick) { pick.q = ev.target.value; $("plist").innerHTML = plistHTML(); } });
function choose(name, cred) {
  if (pick.mode === "swap") { const x = pick.x; closePicker(); return setPlain(x, name, "swap: " + name); }
  pick.chosen = { name, cred }; pick.sets = 3; pick.reps = "8-12"; pick.rir = "1-2"; drawPicker();
}
function flash(setEl, t) { let e = setEl.querySelector(".err"); if (!e) { e = document.createElement("span"); e.className = "err"; setEl.append(e); } e.textContent = t; }
function draftLoad(x) { const d = ls.get("gl.loaddraft", {}); d[x.r] = x.load; ls.set("gl.loaddraft", d); }

document.addEventListener("change", async ev => {
  const el = ev.target;
  // today fields
  if (el.dataset.col && el.dataset.type) {
    const fEl = el.closest(".f"), type = el.dataset.type; let v = el.value.trim();
    const fx = fEl.querySelector(".fx");
    if (type === "hours") { const h2 = hoursIn(v); if (h2 == null) { fEl.classList.add("bad"); fx.classList.add("bad"); fx.textContent = "Use 8:18 or 8.3"; return; } v = h2; }
    else if (type === "num" || type === "int") { if (v !== "" && num(v) == null) { fEl.classList.add("bad"); fx.classList.add("bad"); fx.textContent = "Numbers only"; return; } if (v !== "") v = String(num(v)); }
    fx.classList.remove("bad"); fEl.classList.remove("bad");
    if (String(dval(tDay, el.dataset.col)) === v && !(el.dataset.col in pending)) return;
    queueCell(el.dataset.col, v, fEl); return;
  }
  // me
  if (el.dataset.set) { settings[el.dataset.set] = el.value.trim(); saveSettings(); if (el.dataset.set === "sheetId") refresh(true); return; }
  if (el.dataset.act === "start") { const r = tgtRow("Week 1 start"); if (!el.value) return; D.targets[r - 1][1] = el.value; digest(); if (await enqueue([{ range: `Targets!B${r}`, values: [[el.value]] }])) refresh(false); return; }
  if (el.dataset.act === "rnote") { const r = WR0 + pWeek; enqueue([{ range: `'Weekly Review'!BP${r}`, values: [[textSafe(el.value.trim())]] }]); return; }
  // train
  const cardEl = el.closest(".card[data-i]"); if (!cardEl) return;
  const x = rows[+cardEl.dataset.i];
  if (el.dataset.a === "load") { x.load = el.value.trim(); draftLoad(x); const pl = cardEl.querySelector("[data-plates]"), nh = platesLine(x, num(el.value)); if (pl) pl.outerHTML = nh || "<span data-plates></span>"; else if (nh) cardEl.querySelector(".load").insertAdjacentHTML("beforebegin", nh); return; }
  if (el.dataset.a === "horn") return;
  if (el.dataset.a === "sides") { saveMach(x.plain, { 8: el.value }); return; }
  if (el.dataset.a === "notes" || el.dataset.a === "swap") {
    if (el.dataset.a === "swap" && el.value === "__other") { el.value = ""; openPicker("swap", x); return; }
    if (el.dataset.a === "swap" && el.value === "__undo") { el.value = ""; await setPlain(x, x.orig, ""); return; }
    if (el.dataset.a === "swap") { if (!el.value) return; const ni = cardEl.querySelector("[data-a=notes]"); ni.value = "swap: " + el.value + (x.notes && !x.notes.startsWith("swap:") ? " · " + x.notes : ""); }
    x.notes = cardEl.querySelector("[data-a=notes]").value.trim();
    await writeLog(x, "flags");
    const fb = document.querySelector(`.card[data-i="${rows.indexOf(x)}"] .fb`); if (fb) fb.innerHTML = feedback(x);
  }
});
// text boxes: put the cursor at the end when you tap back in (iOS puts it where you tapped, often the start)
document.addEventListener("focusin", ev => {
  const el = ev.target; if (!(el.matches && el.matches('input[data-a=notes], input.txt, textarea'))) return;
  setTimeout(() => { try { const n = el.value.length; el.setSelectionRange(n, n); el.scrollLeft = el.scrollWidth; } catch (_) {} }, 0);
});
// torque-arm horns: keep the total in step while typing
document.addEventListener("input", ev => {
  const el = ev.target; if (el.dataset.a !== "horn") return;
  const c = el.closest(".card"), tot = [...c.querySelectorAll("[data-a=horn]")].reduce((a, h) => a + (num(h.value) || 0), 0);
  c.querySelector("[data-tot]").textContent = fmtKg(tot); c.querySelector("[data-a=load]").value = fmtKg(tot);
});
// Today number fields: save while typing stops, not only on blur
document.addEventListener("input", ev => {
  const el = ev.target; if (!el.dataset.col || !el.dataset.type || ["time","hours"].includes(el.dataset.type)) return;
  clearTimeout(el._t); el._t = setTimeout(() => el.dispatchEvent(new Event("change", { bubbles: true })), 1200);
});

/* ================= Whoop import (zip from Whoop's data export) ================= */
function loadFflate() { return window.fflate ? Promise.resolve(window.fflate) : new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "vendor/fflate.min.js"; sc.onload = () => ok(window.fflate); sc.onerror = no; document.head.append(sc); }); }
function parseCSV(t) {
  const out = []; let row = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); out.push(row); row = []; f = ""; } else f += c; }
  if (f || row.length) { row.push(f); out.push(row); }
  const head = out.shift() || []; return out.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, k) => [h, r[k] ?? ""])));
}
const dOnly = ts => String(ts).slice(0, 10), hm = ts => String(ts).slice(11, 16), h2 = m => m === "" || m == null ? "" : String(Math.round(+m / 60 * 100) / 100);
function whoopRows(files) {
  // map: Daily date (yyyy-mm-dd) -> {col: value}
  const cyc = parseCSV(files["physiological_cycles.csv"] || ""), wk = parseCSV(files["workouts.csv"] || "");
  const out = {}, put = (d, c, v) => { if (v === "" || v == null) return; (out[d] = out[d] || {})[c] = String(v); };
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
  for (const r of wk) { const d = dOnly(r["Workout start time"]); if (d) (byDay[d] = byDay[d] || []).push(r); }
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
const isoOf = dt => dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
let whoopMsg = "";
async function importWhoop(file, statusEl) {
  const say = t => { whoopMsg = t; const el = $("whoopStatus"); if (el) el.textContent = t; };
  try {
    say("Reading…");
    let files = {};
    if (/\.zip$/i.test(file.name)) { const ff = await loadFflate(); const z = ff.unzipSync(new Uint8Array(await file.arrayBuffer())); for (const [n, b] of Object.entries(z)) files[n.split("/").pop()] = ff.strFromU8(b); }
    else files[file.name] = await file.text();
    const map = whoopRows(files), data = []; let days = 0;
    D.daily.forEach((row, i) => {
      const v = map[isoOf(dateForIndex(i))]; if (!v) return; days++;
      for (const [c, val] of Object.entries(v)) { if (dval(i, c) !== "" && ls.get("gl.whoopOverwrite") !== true) continue; data.push({ range: `Daily!${c}${D0 + i}`, values: [[val]] }); }
    });
    if (!data.length) { say(days ? "Nothing new: those days are already filled." : "No Whoop days inside the block dates yet."); return; }
    say("Saving " + data.length + " values…");
    const ok = await enqueue(data);
    say(ok ? `Done: ${data.length} values over ${days} day${days > 1 ? "s" : ""}.` : "Saved on this phone; it goes to the sheet when you are back online.");
    if (ok) refresh(false);
  } catch (e) { say("Could not read that file. Use the zip from Whoop's data export."); }
}
document.addEventListener("change", ev => { if (ev.target.id === "whoopFile" && ev.target.files[0]) importWhoop(ev.target.files[0], $("whoopStatus")); });

/* ================= onboarding (first open after sign-in) ================= */
const OB_STEPS = 5;
let ob = null;
function showOnboarding() {
  ob = { step: 0, weight: "", source: settings.source || "" };
  let el = $("onboard"); if (!el) { el = document.createElement("div"); el.id = "onboard"; el.className = "onboard"; document.body.append(el); }
  drawOnboarding(); requestAnimationFrame(() => el.classList.add("on"));
}
function drawOnboarding() {
  const el = $("onboard"); if (!el || !ob) return;
  const tw = D ? tgt("Current bodyweight") : "";
  const pages = [
    `<img src="icons/lockup.svg" class="lockup" alt=""><div class="wordmark">GN Training Log<span class="k">BY GYM NUT</span></div><p class="lead" style="margin-top:18px">Your plan, your log and your coach in one app.</p>
     <ul class="obl"><li><b>Train</b> with every set, rest and cue for today's session.</li><li><b>Check in</b> each morning in under a minute.</li><li><b>Review</b> each Sunday: the app suggests ADD, HOLD or CUT for each muscle group.</li></ul>`,
    `<h1>About you</h1><p class="lead">Stored on this phone. Your weight goes to today's row in the sheet.</p>
     <div class="f wide"><label for="obName">Name</label><input id="obName" type="text" class="txt" value="${esc(settings.name)}" autocomplete="off"></div>
     <div class="g2"><div class="f tile"><label for="obH">Height<span class="u">cm</span></label><input id="obH" inputmode="numeric" value="${esc(settings.height)}"></div>
     <div class="f tile"><label for="obW">Weight today<span class="u">kg, optional</span></label><input id="obW" inputmode="decimal" value="${esc(ob.weight)}" placeholder="${esc(tw)}"></div></div>
     ${bodyRows()}`,
    `<h1>Your wearable</h1><p class="lead">The app can fill sleep, recovery and strain from a data export, so you type less.</p>
     <div class="chips obsrc">${["Whoop","Garmin","Fitbit","Apple Watch","None"].map(v => `<button type="button" data-src="${v}" class="${ob.source === v ? "on" : ""}">${v}</button>`).join("")}</div>
     <p class="hint">Import for Whoop comes first. The others follow later. You can change this in Me.</p>`,
    `<h1>Preferences</h1><p class="lead">You can change these later in Me.</p>
     <div class="f wide"><label>Rest timer sound</label><div class="chips eq" style="--n:2" data-set="sound">${[["On",true],["Off",false]].map(([l, v]) => `<button type="button" data-v="${v}" class="${settings.sound === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
     <div class="f wide"><label>Light or dark</label><div class="chips eq" style="--n:3" data-set="theme">${["auto","light","dark"].map(v => `<button type="button" data-v="${v}" class="${(settings.theme || "auto") === v ? "on" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>`,
    `<h1>How it works</h1>
     <div class="obtour"><div><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg><b>Today</b><span>Morning check-in, training details, food and day. Every value saves as you type.</span></div>
     <div><svg viewBox="0 0 24 24"><path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/></svg><b>Train</b><span>Swipe between exercises. Tap reps, pick RIR, tap Save. The rest timer starts at once. Add or swap any exercise; it still counts.</span></div>
     <div><svg viewBox="0 0 24 24"><path d="M3 20h18M5 16l4-5 4 3 6-8"/></svg><b>Progress</b><span>Sunday review, weight trend, sets per muscle, anchor lifts.</span></div>
     <div><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><b>Me</b><span>Targets, settings and this intro again.</span></div></div>`
  ];
  el.innerHTML = `<div class="obwrap">${ob.step === 0 ? '<div class="blocks" aria-hidden="true"><i style="right:-40px;top:3%;width:110px;height:150px;background:#FF5A1F"></i><i style="right:52px;top:calc(3% + 104px);width:36px;height:36px;background:#19D3DA"></i><i style="left:-20px;bottom:14%;width:70px;height:120px;background:#FF5A1F;opacity:.9"></i><i style="left:40px;bottom:8%;width:28px;height:28px;background:#FF2E7E"></i><i style="right:24px;bottom:22%;width:14px;height:90px;background:#ECE8DF"></i></div>' : ""}<div class="obpage">${pages[ob.step]}</div>
    <div class="obfoot"><div class="dots">${pages.map((_, k) => `<i class="${k === ob.step ? "on" : ""}"></i>`).join("")}</div>
    <div class="row">${ob.step ? `<button type="button" class="btn alt" data-ob="back">Back</button>` : `<button type="button" class="btn alt" data-ob="skip">Skip</button>`}
    <button type="button" class="btn" data-ob="next" style="flex:1">${ob.step === OB_STEPS - 1 ? "Start" : "Next"}</button></div></div></div>`;
}
// two separate, optional choices: how the muscle map looks, and which lifters you are compared with
function bodyRows() {
  return `<div class="f wide"><label>Body for the muscle map<span class="u">Only changes the drawing.</span></label><div class="chips eq" style="--n:3" data-set="figure">${[["m", "Male"], ["f", "Female"], ["n", "Neutral"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${(settings.figure || "m") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide"><label>Strength standards<span class="u">Who your strength score compares you with. Pick the one closest to your body; change it any time.</span></label><div class="chips eq" style="--n:2" data-set="std">${[["m", "Men's"], ["f", "Women's"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${(settings.std || "m") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
}
function obCollect() {
  if (ob.step === 1) { settings.name = $("obName").value.trim() || settings.name; settings.height = $("obH").value.trim(); ob.weight = $("obW").value.trim(); saveSettings(); }
}
async function obFinish() {
  ls.set("gl.onboarded", true); settings.source = ob.source; saveSettings();
  const w = num(ob.weight), el = $("onboard"); ob = null;
  el.classList.remove("on"); setTimeout(() => el.remove(), 300);
  if (w != null && D) { const i = dailyIndexFor(today0()); if (i >= 0 && i < D.daily.length) { const row = D.daily[i] || (D.daily[i] = []); while (row.length <= 8) row.push(""); row[8] = String(w); ls.set("gl.cache", D); enqueue([{ range: `Daily!I${D0 + i}`, values: [[w]] }]); } }
  render();
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("#onboard button"); if (!b || !ob) return;
  ev.stopImmediatePropagation();
  if (b.dataset.src) { ob.source = b.dataset.src; return drawOnboarding(); }
  const sc = b.closest(".chips[data-set],.swatches[data-set]");
  if (sc) { const k = sc.dataset.set; let v = b.dataset.v; if (k === "sound") v = v === "true"; settings[k] = v; saveSettings(); applyTheme(); return drawOnboarding(); }
  const a = b.dataset.ob;
  if (a === "skip") return obFinish();
  if (a === "back") { obCollect(); ob.step--; return drawOnboarding(); }
  if (a === "next") { obCollect(); if (ob.step === OB_STEPS - 1) return obFinish(); ob.step++; return drawOnboarding(); }
}, true);

/* ================= STRENGTH SCORE (replaces the heatmap) =================
   Per exercise: best estimated 1RM (load x (1 + (reps + RIR) / 30), machine pulley ratio applied) against
   community standards for that movement, scaled to your bodyweight. Per muscle: credit-weighted average of the
   exercises that train it (Library credits). Machines differ between gyms, so this is an estimate, not a world rank. */
// Male 1RM standards in kg for a lifter of about 80 kg: Beginner, Novice, Intermediate, Advanced, Elite (Strength Level community data). f = factor for a variant.
const STD = [
  [/pendulum/i, [54, 98, 157, 231, 315], .9], [/hack squat/i, [54, 98, 157, 231, 315]], [/belt squat/i, [64, 93, 130, 173, 219], 1.1],
  [/leg press/i, [96, 153, 227, 316, 414]], [/leg extension/i, [35, 61, 96, 139, 186]], [/seated leg curl/i, [29, 50, 79, 114, 154]],
  [/leg curl/i, [23, 40, 64, 93, 126]], [/calf/i, [39, 72, 119, 177, 243]], [/romanian|\brdl\b/i, [55, 84, 120, 164, 211]],
  [/adduction/i, [32, 64, 109, 167, 233]], [/machine lateral|atlantis|lateral raise machine/i, [15, 32, 57, 89, 126]], [/lateral raise/i, [1, 7, 18, 36, 58]],
  [/reverse pec deck|reverse machine fly/i, [23, 40, 64, 93, 126]], [/reverse.*fly/i, [9, 16, 26, 37, 50]],
  [/incline press machine|incline.*press.*machine/i, [32, 57, 90, 131, 177], .85], [/chest press|converging/i, [32, 57, 90, 131, 177]],
  [/db press|dumbbell press|db bench/i, [16, 27, 41, 59, 78], .9], [/pec deck|machine fly|pec fly|hoist/i, [37, 58, 85, 118, 154]], [/fly/i, [5, 18, 39, 68, 103]],
  [/pull-?up|chin-?up/i, "pull"], [/\bdip/i, "dip"],
  [/single-arm cable pulldown/i, [39, 58, 82, 110, 142], .5], [/pulldown/i, [39, 58, 82, 110, 142]],
  [/t-bar/i, [37, 59, 89, 124, 164]], [/machine row|chest-supported/i, [37, 59, 89, 124, 164]], [/row\b/i, [41, 61, 86, 115, 147]],
  [/shrug/i, [60, 95, 140, 190, 245]], [/crunch/i, [18, 42, 77, 122, 175]], [/pushdown/i, [17, 34, 57, 86, 119]],
  [/cross-body|single-arm.*extension/i, [13, 24, 40, 60, 83], .5], [/extension/i, [13, 24, 40, 60, 83]],
  [/preacher/i, [18, 29, 43, 60, 79]], [/overhead bicep curl machine/i, [21, 36, 57, 81, 109], .85], [/machine.*curl|curl machine/i, [21, 36, 57, 81, 109]],
  [/db curl|dumbbell curl/i, [9, 15, 23, 32, 42], .85], [/hammer|cable.*curl/i, [13, 29, 51, 81, 115], .9], [/curl/i, [13, 29, 51, 81, 115]]
];
const BWSTD = { pull: [1, 1.1, 1.35, 1.6, 1.85], dip: [1, 1.2, 1.5, 1.8, 2.1] }, BWSTD_F = { pull: [.6, .8, 1.05, 1.25, 1.45], dip: [.6, .85, 1.1, 1.35, 1.6] };
// women's standards (Strength Level): about 35-50% of the men's numbers for upper-body machines, 55-73% for legs; women's numbers are for a lifter of about 65 kg
const FEM_UP = [.33, .4, .45, .48, .5], FEM_LO = [.54, .61, .67, .7, .73], LOWER = /squat|leg|calf|romanian|\brdl\b|adduction|hip|glute|lunge|deadlift/i;
// a cable fly done on a plate or stack pec-fly machine (machine text says so) uses the machine standard
/* A machine measured with a luggage scale gives the real force at the handles (both handles together). That is compared with
   the cable or barbell standard for the movement, where the number on the stack is close to the force at the handle. */
const FORCE = [[/fly|pec deck/i, [10, 36, 78, 136, 206]], [/lateral/i, [2, 14, 36, 72, 116]], [/incline.*press/i, [49, 70, 96, 127, 160], .85], [/press/i, [49, 70, 96, 127, 160]],
  [/row\b/i, [41, 61, 86, 115, 147]], [/pulldown/i, [39, 58, 82, 110, 142]], [/curl/i, [13, 29, 51, 81, 115]], [/extension|pushdown/i, [17, 34, 57, 86, 119]]];
const FREE = /\bDB\b|dumbbell|barbell|romanian|\brdl\b|pull-?up|chin-?up|\bdip/i;
const stdOf = n => { if (machOf(n).cal === "scale" && !/\bleg\b|calf|squat|adduction|shrug|crunch|reverse/i.test(n)) { const f = FORCE.find(s => s[0].test(n)); if (f) return { t: f[1], f: f[2] || 1, bw: false, measured: true, low: false }; }
  const m = ((prog[n] || {}).machine || "") + " " + (((D.mach || [])[machRow(n)] || [])[6] || ""); if (/cable fly/i.test(n) && /pec|hoist|machine/i.test(m)) n = "machine fly";
  const e = STD.find(s => s[0].test(n)); return e ? { t: e[1], f: e[2] || 1, bw: typeof e[1] === "string", low: LOWER.test(n) } : null; };
const TIERS = [["Beginner", 0, "#8C877C"], ["Novice", 20, "#19D3DA"], ["Intermediate", 40, "#B8F03A"], ["Advanced", 60, "#FF5A1F"], ["Elite", 80, "#FF2E7E"], ["World Class", 95, "#FFC83D"]];
const SG = [["Chest", [0, 1]], ["Shoulders", [8, 9, 10]], ["Back", [11, 12]], ["Traps", [13]], ["Biceps", [14]], ["Triceps", [15, 16]], ["Forearms", [17]], ["Abs", [18]], ["Quads", [2, 3]], ["Hamstrings", [4]], ["Glutes", [6]], ["Adductors", [5]], ["Calves", [7]]];
function tierOf(s) {
  let k = 0; TIERS.forEach((t, i) => { if (s >= t[1]) k = i; });
  const t = TIERS[k], hi = (TIERS[k + 1] || [0, 100.01])[1], span = (hi - t[1]) / 3, sub = Math.min(2, Math.floor((s - t[1]) / span));
  const next = k === 5 ? null : t[1] + span * (sub + 1), nk = sub === 2 ? k + 1 : k;
  return { k, name: t[0], color: t[2], label: t[0] + (k === 5 ? "" : " " + ["I", "II", "III"][sub]), sub, next, nextLabel: next == null ? null : TIERS[nk][0] + (nk === 5 ? "" : " " + ["I", "II", "III"][sub === 2 ? 0 : sub + 1]) };
}
// score <-> 1RM ratio, piecewise linear through the standards
function curve(st, bw) {
  const fem = settings.std === "f", fk = st.low ? FEM_LO : FEM_UP;
  const t = st.bw ? (fem ? BWSTD_F : BWSTD)[st.t].map(r => r * bw) : st.t.map((v, k) => v * st.f * (fem ? fk[k] : 1) * bw / (fem ? 65 : 80));
  return [[0, 0], [t[0], 10], [t[1], 20], [t[2], 40], [t[3], 60], [t[4], 80], [t[4] * 1.3, 95], [t[4] * 1.6, 100]];
}
function scoreFor(st, e1, bw) { const c = curve(st, bw); if (e1 >= c[7][0]) return 100; for (let i = 1; i < c.length; i++) if (e1 <= c[i][0]) return c[i - 1][1] + (e1 - c[i - 1][0]) / (c[i][0] - c[i - 1][0]) * (c[i][1] - c[i - 1][1]); return 100; }
function e1For(st, s, bw) { const c = curve(st, bw); if (s >= 100) return c[7][0]; for (let i = 1; i < c.length; i++) if (s <= c[i][1]) return c[i - 1][0] + (s - c[i - 1][1]) / (c[i][1] - c[i - 1][1]) * (c[i][0] - c[i - 1][0]); return c[7][0]; }
function bwAt(i) {
  for (let j = Math.min(i ?? 1e9, D.daily.length - 1); j >= 0; j--) { const v = num(dval(j, "J")) ?? num(dval(j, "I")); if (v) return v; }
  return num(tgt("Current bodyweight")) || num(tgt("Start bodyweight")) || 77;
}
// best e1RM of one logged session (effective load: pulley ratio and start weight; bodyweight added for pull-ups and dips)
function sessE1(y, st, bw) {
  let best = 0, top = null;
  for (const z of y.s) { if (z.reps === "") continue;
    let w = trueLoad(y, sLoad(y, z)); if (w == null) continue; if (machOf(y.plain).sides === "uni") w *= 0.9; if (st.bw) w += bw;
    const r = Math.min(20, +z.reps), e = w * (1 + (r + (z.rir === "" ? 0 : Math.min(4, +z.rir))) / 30);
    if (e > best) { best = e; top = { w: sLoad(y, z), r: +z.reps }; } }
  return { e1: best, top };
}
const libCred = n => { const v = (D.lib || []).find(r => r && r[0] === n); return v ? MUSC.map((_, k) => num(v[1 + k]) || 0) : null; };
// window: "now" = last 28 days of training, "start" = first session of each lift, "best" = all time
function strength(win = "now") {
  const logged = rows.filter(y => loggedSets(y) && num(y.load) != null);
  if (!logged.length) return null;
  const last = Math.max(...logged.map(dIndexOf));
  const ex = {};
  for (const y of logged.sort((a, b) => tkey(a) - tkey(b))) {
    const st = stdOf(y.plain), cred = libCred(y.plain); if (!st || !cred) continue;
    const di = dIndexOf(y), bw = bwAt(di);
    if (win === "now" && di < last - 28) continue;
    if (win === "start" && ex[y.plain]) continue;
    const { e1, top } = sessE1(y, st, bw); if (!e1) continue;
    const sc = scoreFor(st, e1, bw);
    if (!ex[y.plain] || sc > ex[y.plain].score) ex[y.plain] = { name: y.plain, st, cred, e1, top, bw, score: sc, y, trusted: !!st.measured || FREE.test(y.plain) };
  }
  const groups = SG.map(([g, idx]) => {
    const parts = Object.values(ex).map(e => ({ e, c: Math.max(...idx.map(k => e.cred[k])) })).filter(p => p.c >= 0.5);
    if (!parts.length) return { g, score: null, parts: [] };
    // guard: an unmeasured machine scoring a full rank (20+ points) above the other lifts for this muscle counts a quarter until measured
    parts.forEach(p => { const o = parts.filter(q => q !== p).map(q => q.e.score).sort((a, b) => a - b); if (!o.length || p.e.trusted) return; if (p.e.score > o[Math.floor(o.length / 2)] + 20) { p.c *= 0.25; p.heavy = true; } });
    const cs = parts.reduce((a, p) => a + p.c, 0), score = parts.reduce((a, p) => a + p.e.score * p.c, 0) / cs;
    return { g, score, parts: parts.sort((a, b) => b.e.score * b.c - a.e.score * a.c), cs };
  });
  const have = groups.filter(g => g.score != null);
  return { groups, ex, overall: have.length ? have.reduce((a, g) => a + g.score, 0) / have.length : null };
}
/* body figures (male, female, neutral): one shape per tracked muscle and side; neck, obliques, hip flexors, lower back, knees and shins are plain body (not tappable) */
const BODIES = {"m": {"sil": "M100.0 46.0C99.1 46.1 93.1 45.6 91.9 47.0C90.7 48.4 91.3 56.2 89.3 58.0C87.3 59.8 79.1 61.1 75.0 62.0C70.9 62.9 58.4 65.1 54.5 66.0C50.6 66.9 44.4 68.6 41.7 70.0C39.0 71.4 33.2 75.7 31.4 78.0C29.6 80.3 27.4 87.0 26.3 90.0C25.2 93.0 23.3 100.3 22.4 104.0C21.5 107.7 19.3 117.8 18.5 122.0C17.7 126.2 16.5 136.5 15.9 140.0C15.3 143.5 14.2 148.5 13.3 152.0C12.4 155.5 9.2 165.6 8.0 170.0C6.8 174.4 3.8 185.6 2.7 190.0C1.6 194.4 -0.7 205.2 -1.3 208.0C-1.9 210.8 -1.8 211.7 -2.6 214.0C-3.4 216.3 -7.3 224.7 -7.8 228.0C-8.3 231.3 -7.6 239.9 -6.6 242.0C-5.6 244.1 -0.5 246.9 1.1 246.0C2.7 245.1 6.6 237.0 7.5 234.0C8.4 231.0 8.4 222.3 8.9 220.0C9.4 217.7 10.4 216.8 11.5 214.0C12.6 211.2 16.3 200.7 18.0 196.0C19.7 191.3 24.4 178.4 25.9 174.0C27.4 169.6 29.9 162.0 31.1 158.0C32.3 154.0 35.2 144.4 36.4 140.0C37.6 135.6 40.4 124.0 41.6 120.0C42.8 116.0 45.4 108.3 46.7 106.0C48.0 103.7 51.2 99.3 52.6 100.0C54.0 100.7 57.3 108.5 58.7 112.0C60.1 115.5 63.6 125.6 65.0 130.0C66.4 134.4 69.7 145.6 70.9 150.0C72.1 154.4 75.0 163.9 75.0 168.0C75.0 172.1 72.3 181.3 71.3 185.0C70.3 188.7 67.4 196.6 66.5 200.0C65.6 203.4 64.6 209.8 63.8 214.0C63.0 218.2 59.9 230.4 59.5 236.0C59.1 241.6 60.0 255.9 60.7 262.0C61.4 268.1 64.4 282.9 65.3 288.0C66.2 293.1 68.5 302.0 68.4 306.0C68.3 310.0 65.1 317.8 64.5 322.0C63.9 326.2 63.0 336.9 63.3 342.0C63.6 347.1 66.2 360.6 67.2 366.0C68.2 371.4 71.1 383.8 72.1 388.0C73.1 392.2 75.6 399.0 75.5 402.0C75.4 405.0 71.1 411.8 71.5 414.0C71.9 416.2 76.5 420.4 79.0 421.0C81.5 421.6 91.0 420.9 92.6 419.0C94.2 417.1 93.0 407.4 92.6 405.0C92.2 402.6 89.5 401.4 89.3 398.0C89.1 394.6 90.7 381.4 91.3 376.0C91.9 370.6 94.0 356.9 94.5 352.0C95.0 347.1 95.5 338.0 95.5 334.0C95.5 330.0 94.5 321.5 94.5 318.0C94.5 314.5 95.6 308.2 95.7 304.0C95.8 299.8 95.6 287.4 95.7 282.0C95.8 276.6 96.5 263.4 96.7 258.0C96.9 252.6 97.4 239.7 97.8 236.0C98.2 232.3 99.7 227.2 100.0 226.0C100.3 224.8 99.7 224.8 100.0 226.0C100.3 227.2 101.8 232.3 102.2 236.0C102.6 239.7 103.1 252.6 103.3 258.0C103.5 263.4 104.2 276.6 104.3 282.0C104.4 287.4 104.2 299.8 104.3 304.0C104.4 308.2 105.5 314.5 105.5 318.0C105.5 321.5 104.5 330.0 104.5 334.0C104.5 338.0 105.0 347.1 105.5 352.0C106.0 356.9 108.1 370.6 108.7 376.0C109.3 381.4 110.9 394.6 110.7 398.0C110.5 401.4 107.8 402.6 107.4 405.0C107.0 407.4 105.8 417.1 107.4 419.0C109.0 420.9 118.5 421.6 121.0 421.0C123.5 420.4 128.1 416.2 128.5 414.0C128.9 411.8 124.6 405.0 124.5 402.0C124.4 399.0 126.9 392.2 127.9 388.0C128.9 383.8 131.8 371.4 132.8 366.0C133.8 360.6 136.4 347.1 136.7 342.0C137.0 336.9 136.1 326.2 135.5 322.0C134.9 317.8 131.7 310.0 131.6 306.0C131.5 302.0 133.8 293.1 134.7 288.0C135.6 282.9 138.6 268.1 139.3 262.0C140.0 255.9 140.9 241.6 140.5 236.0C140.1 230.4 137.0 218.2 136.2 214.0C135.4 209.8 134.4 203.4 133.5 200.0C132.6 196.6 129.7 188.7 128.7 185.0C127.7 181.3 125.0 172.1 125.0 168.0C125.0 163.9 127.9 154.4 129.1 150.0C130.3 145.6 133.6 134.4 135.0 130.0C136.4 125.6 139.9 115.5 141.3 112.0C142.7 108.5 146.0 100.7 147.4 100.0C148.8 99.3 152.0 103.7 153.3 106.0C154.6 108.3 157.2 116.0 158.4 120.0C159.6 124.0 162.4 135.6 163.6 140.0C164.8 144.4 167.7 154.0 168.9 158.0C170.1 162.0 172.6 169.6 174.1 174.0C175.6 178.4 180.3 191.3 182.0 196.0C183.7 200.7 187.4 211.2 188.5 214.0C189.6 216.8 190.6 217.7 191.1 220.0C191.6 222.3 191.6 231.0 192.5 234.0C193.4 237.0 197.3 245.1 198.9 246.0C200.5 246.9 205.6 244.1 206.6 242.0C207.6 239.9 208.3 231.3 207.8 228.0C207.3 224.7 203.4 216.3 202.6 214.0C201.8 211.7 201.9 210.8 201.3 208.0C200.7 205.2 198.4 194.4 197.3 190.0C196.2 185.6 193.2 174.4 192.0 170.0C190.8 165.6 187.6 155.5 186.7 152.0C185.8 148.5 184.7 143.5 184.1 140.0C183.5 136.5 182.3 126.2 181.5 122.0C180.7 117.8 178.5 107.7 177.6 104.0C176.7 100.3 174.8 93.0 173.7 90.0C172.6 87.0 170.4 80.3 168.6 78.0C166.8 75.7 161.0 71.4 158.3 70.0C155.6 68.6 149.4 66.9 145.5 66.0C141.6 65.1 129.1 62.9 125.0 62.0C120.9 61.1 112.7 59.8 110.7 58.0C108.7 56.2 109.3 48.4 108.1 47.0C106.9 45.6 100.9 46.1 100.0 46.0C99.1 45.9 100.9 45.9 100.0 46.0Z", "front": [["Traps", "M90.5 58.0C88.2 57.8 80.9 60.8 76.2 62.0C71.5 63.2 62.1 64.8 62.1 65.5C62.1 66.2 71.2 66.9 75.9 66.5C80.6 66.1 87.6 64.4 90.0 63.0C92.4 61.6 92.8 58.2 90.5 58.0Z"], ["Shoulders", "M54.5 68.0C51.5 67.8 45.6 69.2 41.7 71.0C37.9 72.8 34.0 75.7 31.4 79.0C28.8 82.3 27.4 87.0 26.3 91.0C25.2 95.0 24.1 100.2 25.0 103.0C25.9 105.8 29.0 108.5 31.4 108.0C33.8 107.5 37.0 103.3 39.1 100.0C41.2 96.7 42.2 91.5 44.2 88.0C46.2 84.5 48.7 81.7 51.3 79.0C53.9 76.3 59.5 73.8 60.0 72.0C60.5 70.2 57.5 68.2 54.5 68.0Z"], ["Chest", "M97.4 72.0C94.8 65.2 87.4 69.2 82.1 69.0C76.8 68.8 69.8 69.5 65.3 71.0C60.8 72.5 57.9 75.0 55.4 78.0C52.9 81.0 51.0 85.2 50.5 89.0C50.0 92.8 51.0 97.5 52.7 101.0C54.4 104.5 57.1 107.8 60.9 110.0C64.7 112.2 70.3 113.3 75.2 114.0C80.1 114.7 86.4 114.7 90.1 114.0C93.8 113.3 96.3 117.0 97.5 110.0C98.7 103.0 100.0 78.8 97.4 72.0Z"], ["Biceps", "M28.8 110.0C26.7 113.0 24.9 119.3 23.6 124.0C22.3 128.7 21.0 134.0 21.0 138.0C21.0 142.0 21.8 146.0 23.5 148.0C25.2 150.0 28.8 151.7 31.2 150.0C33.5 148.3 35.7 142.8 37.6 138.0C39.5 133.2 41.7 125.8 42.8 121.0C43.9 116.2 45.2 111.5 44.2 109.0C43.2 106.5 39.1 105.8 36.5 106.0C33.9 106.2 30.9 107.0 28.8 110.0Z"], ["Forearms", "M15.8 155.0C13.7 157.5 12.3 164.2 10.6 170.0C8.8 175.8 6.6 184.2 5.3 190.0C4.0 195.8 1.8 201.5 2.6 205.0C3.4 208.5 7.8 212.5 10.2 211.0C12.6 209.5 14.4 201.8 16.8 196.0C19.2 190.2 22.4 182.0 24.6 176.0C26.8 170.0 30.0 163.5 29.8 160.0C29.6 156.5 25.8 155.8 23.5 155.0C21.2 154.2 17.9 152.5 15.8 155.0Z"], ["Abs", "M97.6 118.0C95.3 102.3 87.2 116.3 84.1 118.0C81.0 119.7 79.6 122.7 78.8 128.0C78.0 133.3 79.0 142.7 79.5 150.0C80.0 157.3 81.1 165.0 81.9 172.0C82.7 179.0 83.1 186.3 84.5 192.0C85.9 197.7 88.3 202.7 90.5 206.0C92.7 209.3 96.7 226.7 97.9 212.0C99.1 197.3 99.9 133.7 97.6 118.0Z"], ["Quads", "M71.4 210.0C69.0 212.7 65.7 222.7 64.1 230.0C62.5 237.3 61.7 246.3 61.7 254.0C61.7 261.7 62.8 269.3 64.1 276.0C65.4 282.7 67.3 289.7 69.7 294.0C72.1 298.3 75.4 301.0 78.3 302.0C81.2 303.0 84.7 302.3 87.0 300.0C89.3 297.7 91.3 293.3 92.4 288.0C93.5 282.7 94.1 274.7 93.5 268.0C92.9 261.3 90.6 254.2 89.0 248.0C87.4 241.8 85.4 236.7 83.7 231.0C82.0 225.3 80.8 217.5 78.7 214.0C76.7 210.5 73.8 207.3 71.4 210.0Z"], ["Adductors", "M98.9 227.0C97.6 223.0 92.2 229.8 90.2 232.0C88.2 234.2 86.8 236.5 86.8 240.0C86.8 243.5 88.8 248.7 90.1 253.0C91.4 257.3 93.2 265.5 94.5 266.0C95.8 266.5 97.1 262.5 97.8 256.0C98.5 249.5 100.2 231.0 98.9 227.0Z"], ["Calves", "M94.5 321.0C93.6 319.7 91.0 325.2 89.9 329.0C88.8 332.8 88.0 338.7 87.8 344.0C87.6 349.3 88.2 356.3 89.0 361.0C89.8 365.7 91.5 372.8 92.4 372.0C93.3 371.2 94.0 361.8 94.5 356.0C95.0 350.2 95.5 342.8 95.5 337.0C95.5 331.2 95.4 322.3 94.5 321.0Z"]], "back": [["Shoulders", "M54.0 69.0C50.4 68.3 43.1 70.2 39.1 72.0C35.1 73.8 32.2 76.7 30.1 80.0C28.0 83.3 26.7 88.0 26.3 92.0C25.9 96.0 25.8 102.0 27.5 104.0C29.2 106.0 33.7 105.7 36.5 104.0C39.3 102.3 41.5 97.3 44.2 94.0C46.9 90.7 50.0 87.0 52.8 84.0C55.6 81.0 60.7 78.5 60.9 76.0C61.1 73.5 57.6 69.7 54.0 69.0Z"], ["Back", "M61.7 80.0C58.4 80.0 55.2 85.5 53.1 89.0C51.0 92.5 49.5 96.3 49.3 101.0C49.1 105.7 50.3 111.3 51.8 117.0C53.3 122.7 54.1 129.0 58.1 135.0C62.1 141.0 70.7 147.8 75.5 153.0C80.3 158.2 83.7 163.3 86.9 166.0C90.2 168.7 93.5 171.0 95.0 169.0C96.5 167.0 96.1 159.2 95.8 154.0C95.5 148.8 94.3 143.5 93.2 138.0C92.1 132.5 90.9 126.7 89.1 121.0C87.3 115.3 84.9 109.3 82.2 104.0C79.5 98.7 76.1 93.0 72.7 89.0C69.3 85.0 65.0 80.0 61.7 80.0Z"], ["Triceps", "M27.5 107.0C25.4 110.0 23.5 116.8 22.4 122.0C21.3 127.2 20.8 133.5 21.0 138.0C21.2 142.5 21.8 146.8 23.5 149.0C25.2 151.2 28.8 152.8 31.2 151.0C33.5 149.2 35.9 142.8 37.6 138.0C39.3 133.2 40.7 126.8 41.6 122.0C42.5 117.2 44.0 112.0 42.9 109.0C41.8 106.0 37.8 104.3 35.2 104.0C32.6 103.7 29.6 104.0 27.5 107.0Z"], ["Forearms", "M15.8 155.0C13.7 157.5 12.3 164.2 10.6 170.0C8.8 175.8 6.6 184.2 5.3 190.0C4.0 195.8 1.8 201.5 2.6 205.0C3.4 208.5 7.8 212.5 10.2 211.0C12.6 209.5 14.4 201.8 16.8 196.0C19.2 190.2 22.4 182.0 24.6 176.0C26.8 170.0 30.0 163.5 29.8 160.0C29.6 156.5 25.8 155.8 23.5 155.0C21.2 154.2 17.9 152.5 15.8 155.0Z"], ["Glutes", "M99.0 190.0C96.8 182.3 90.1 185.7 85.6 186.0C81.1 186.3 75.4 188.7 72.0 192.0C68.6 195.3 66.3 200.7 65.2 206.0C64.1 211.3 64.1 219.0 65.5 224.0C66.9 229.0 70.0 233.7 73.7 236.0C77.4 238.3 83.7 238.7 87.9 238.0C92.1 237.3 97.1 240.0 98.9 232.0C100.8 224.0 101.2 197.7 99.0 190.0Z"], ["Hamstrings", "M64.8 242.0C62.6 245.0 62.7 251.7 62.8 258.0C62.9 264.3 63.9 273.3 65.2 280.0C66.5 286.7 68.2 294.0 70.8 298.0C73.3 302.0 77.2 303.7 80.5 304.0C83.8 304.3 87.8 303.3 90.3 300.0C92.8 296.7 94.6 290.3 95.7 284.0C96.8 277.7 96.7 268.3 96.7 262.0C96.7 255.7 97.2 249.3 95.6 246.0C93.9 242.7 90.1 243.0 86.8 242.0C83.5 241.0 79.5 240.0 75.8 240.0C72.1 240.0 67.0 239.0 64.8 242.0Z"], ["Calves", "M71.5 312.0C69.0 315.0 66.6 320.3 65.4 326.0C64.2 331.7 63.9 339.0 64.6 346.0C65.3 353.0 67.2 361.3 69.5 368.0C71.8 374.7 75.8 382.7 78.5 386.0C81.2 389.3 83.9 390.3 86.0 388.0C88.1 385.7 89.9 379.0 91.3 372.0C92.7 365.0 94.0 353.7 94.5 346.0C95.0 338.3 95.3 331.7 94.4 326.0C93.5 320.3 91.3 315.0 89.0 312.0C86.7 309.0 83.3 308.0 80.4 308.0C77.5 308.0 74.0 309.0 71.5 312.0Z"]], "traps": "M100.0 48.0C97.0 48.0 94.8 51.7 91.0 54.0C87.2 56.3 83.6 59.7 77.5 62.0C71.4 64.3 56.2 65.7 54.5 68.0C52.8 70.3 63.3 72.8 67.4 76.0C71.5 79.2 75.6 82.3 79.1 87.0C82.6 91.7 85.9 98.2 88.6 104.0C91.3 109.8 93.3 117.0 95.2 122.0C97.1 127.0 98.4 134.0 100.0 134.0C101.6 134.0 102.9 127.0 104.8 122.0C106.7 117.0 108.7 109.8 111.4 104.0C114.1 98.2 117.4 91.7 120.9 87.0C124.4 82.3 128.5 79.2 132.6 76.0C136.7 72.8 147.2 70.3 145.5 68.0C143.8 65.7 128.6 64.3 122.5 62.0C116.4 59.7 112.8 56.3 109.0 54.0C105.2 51.7 103.0 48.0 100.0 48.0Z", "ab": ["M81.9 137.0C80.6 136.8 87.1 135.2 89.7 135.0C92.3 134.8 99.0 135.7 97.7 136.0Z", "M82.2 157.0C81.0 156.8 87.9 155.2 90.5 155.0C93.1 154.8 99.3 155.7 97.9 156.0Z", "M83.8 177.0C82.6 176.8 88.5 176.0 90.9 176.0C93.3 176.0 99.2 176.8 98.0 177.0Z"], "detf": ["M42.9 76.0C43.5 74.0 39.3 84.0 37.8 88.0C36.3 92.0 33.0 102.0 33.9 100.0Z", "M61.8 104.0C58.9 104.3 71.8 109.3 77.3 110.0C82.8 110.7 97.5 109.0 94.9 108.0Z"], "detb": []}, "f": {"sil": "M100.0 46.0C99.1 46.1 93.0 45.6 92.0 47.0C91.0 48.4 92.6 56.2 91.3 58.0C90.0 59.8 83.9 61.1 81.0 62.0C78.1 62.9 68.9 65.1 66.1 66.0C63.3 66.9 59.2 68.6 57.3 70.0C55.4 71.4 51.4 75.7 50.2 78.0C49.0 80.3 47.3 87.0 46.6 90.0C45.9 93.0 44.5 100.3 43.9 104.0C43.3 107.7 41.7 117.8 41.2 122.0C40.7 126.2 39.7 136.5 39.3 140.0C38.9 143.5 38.1 148.5 37.4 152.0C36.7 155.5 34.5 165.6 33.6 170.0C32.7 174.4 30.6 185.6 29.8 190.0C29.0 194.4 27.4 205.2 26.9 208.0C26.4 210.8 26.4 211.7 25.9 214.0C25.4 216.3 22.6 224.7 22.2 228.0C21.8 231.3 22.2 239.9 22.9 242.0C23.6 244.1 27.0 246.9 28.1 246.0C29.2 245.1 32.0 237.0 32.7 234.0C33.4 231.0 33.4 222.3 33.7 220.0C34.0 217.7 34.8 216.8 35.6 214.0C36.4 211.2 39.0 200.7 40.2 196.0C41.4 191.3 44.8 178.4 45.9 174.0C47.0 169.6 48.7 162.0 49.6 158.0C50.5 154.0 52.5 144.4 53.4 140.0C54.3 135.6 56.1 124.0 57.0 120.0C57.9 116.0 59.8 108.3 60.7 106.0C61.6 103.7 63.8 99.3 64.7 100.0C65.6 100.7 67.9 108.5 68.8 112.0C69.7 115.5 71.6 125.6 72.5 130.0C73.4 134.4 75.5 145.6 76.1 150.0C76.7 154.4 78.4 163.9 77.9 168.0C77.4 172.1 72.9 181.3 71.4 185.0C69.9 188.7 66.0 196.6 64.8 200.0C63.6 203.4 61.4 209.8 60.7 214.0C60.0 218.2 58.4 230.4 58.4 236.0C58.4 241.6 60.1 255.9 61.1 262.0C62.1 268.1 65.6 282.9 66.7 288.0C67.8 293.1 70.4 302.0 70.5 306.0C70.6 310.0 68.2 317.8 67.8 322.0C67.4 326.2 66.8 336.9 67.1 342.0C67.4 347.1 69.4 360.6 70.2 366.0C71.0 371.4 73.5 383.8 74.3 388.0C75.1 392.2 77.5 399.0 77.4 402.0C77.3 405.0 73.2 411.8 73.5 414.0C73.8 416.2 78.1 420.4 80.4 421.0C82.7 421.6 91.6 420.9 93.1 419.0C94.6 417.1 93.4 407.4 93.1 405.0C92.8 402.6 90.3 401.4 90.2 398.0C90.1 394.6 91.5 381.4 92.1 376.0C92.7 370.6 94.5 356.9 95.0 352.0C95.5 347.1 96.0 338.0 96.0 334.0C96.0 330.0 95.0 321.5 95.0 318.0C95.0 314.5 95.8 308.2 95.9 304.0C96.0 299.8 95.7 287.4 95.8 282.0C95.9 276.6 96.5 263.4 96.7 258.0C96.9 252.6 97.4 239.7 97.8 236.0C98.2 232.3 99.7 227.2 100.0 226.0C100.3 224.8 99.7 224.8 100.0 226.0C100.3 227.2 101.8 232.3 102.2 236.0C102.6 239.7 103.1 252.6 103.3 258.0C103.5 263.4 104.1 276.6 104.2 282.0C104.3 287.4 104.0 299.8 104.1 304.0C104.2 308.2 105.0 314.5 105.0 318.0C105.0 321.5 104.0 330.0 104.0 334.0C104.0 338.0 104.5 347.1 105.0 352.0C105.5 356.9 107.3 370.6 107.9 376.0C108.5 381.4 109.9 394.6 109.8 398.0C109.7 401.4 107.2 402.6 106.9 405.0C106.6 407.4 105.4 417.1 106.9 419.0C108.4 420.9 117.3 421.6 119.6 421.0C121.9 420.4 126.2 416.2 126.5 414.0C126.8 411.8 122.7 405.0 122.6 402.0C122.5 399.0 124.9 392.2 125.7 388.0C126.5 383.8 129.0 371.4 129.8 366.0C130.6 360.6 132.6 347.1 132.9 342.0C133.2 336.9 132.6 326.2 132.2 322.0C131.8 317.8 129.4 310.0 129.5 306.0C129.6 302.0 132.2 293.1 133.3 288.0C134.4 282.9 137.9 268.1 138.9 262.0C139.9 255.9 141.6 241.6 141.6 236.0C141.6 230.4 140.0 218.2 139.3 214.0C138.6 209.8 136.4 203.4 135.2 200.0C134.0 196.6 130.1 188.7 128.6 185.0C127.1 181.3 122.6 172.1 122.1 168.0C121.6 163.9 123.3 154.4 123.9 150.0C124.5 145.6 126.6 134.4 127.5 130.0C128.4 125.6 130.3 115.5 131.2 112.0C132.1 108.5 134.4 100.7 135.3 100.0C136.2 99.3 138.4 103.7 139.3 106.0C140.2 108.3 142.1 116.0 143.0 120.0C143.9 124.0 145.7 135.6 146.6 140.0C147.5 144.4 149.5 154.0 150.4 158.0C151.3 162.0 153.0 169.6 154.1 174.0C155.2 178.4 158.6 191.3 159.8 196.0C161.0 200.7 163.6 211.2 164.4 214.0C165.2 216.8 166.0 217.7 166.3 220.0C166.6 222.3 166.6 231.0 167.3 234.0C168.0 237.0 170.8 245.1 171.9 246.0C173.0 246.9 176.4 244.1 177.1 242.0C177.8 239.9 178.2 231.3 177.8 228.0C177.5 224.7 174.6 216.3 174.1 214.0C173.6 211.7 173.6 210.8 173.1 208.0C172.6 205.2 171.0 194.4 170.2 190.0C169.4 185.6 167.3 174.4 166.4 170.0C165.5 165.6 163.3 155.5 162.6 152.0C161.9 148.5 161.1 143.5 160.7 140.0C160.3 136.5 159.3 126.2 158.8 122.0C158.3 117.8 156.7 107.7 156.1 104.0C155.5 100.3 154.1 93.0 153.4 90.0C152.7 87.0 151.0 80.3 149.8 78.0C148.6 75.7 144.6 71.4 142.7 70.0C140.8 68.6 136.7 66.9 133.9 66.0C131.1 65.1 121.9 62.9 119.0 62.0C116.1 61.1 110.0 59.8 108.7 58.0C107.4 56.2 109.0 48.4 108.0 47.0C107.0 45.6 100.9 46.1 100.0 46.0C99.1 45.9 100.9 45.9 100.0 46.0Z", "front": [["Traps", "M92.3 58.0C90.6 57.8 85.5 60.8 82.0 62.0C78.5 63.2 71.4 64.8 71.4 65.5C71.4 66.2 78.4 66.9 81.9 66.5C85.4 66.1 90.7 64.4 92.4 63.0C94.1 61.6 94.0 58.2 92.3 58.0Z"], ["Shoulders", "M66.1 68.0C63.9 67.8 59.9 69.2 57.3 71.0C54.6 72.8 52.0 75.7 50.2 79.0C48.4 82.3 47.4 87.0 46.6 91.0C45.9 95.0 45.1 100.2 45.7 103.0C46.3 105.8 48.5 108.5 50.1 108.0C51.7 107.5 53.9 103.3 55.4 100.0C56.9 96.7 57.5 91.5 59.0 88.0C60.5 84.5 62.6 81.7 64.5 79.0C66.4 76.3 70.1 73.8 70.4 72.0C70.7 70.2 68.3 68.2 66.1 68.0Z"], ["Chest", "M98.1 72.0C96.2 65.2 90.6 69.2 86.6 69.0C82.6 68.8 77.4 69.5 74.2 71.0C71.0 72.5 69.2 75.0 67.4 78.0C65.6 81.0 64.0 85.2 63.6 89.0C63.1 92.8 63.6 97.5 64.7 101.0C65.9 104.5 67.8 107.8 70.5 110.0C73.2 112.2 77.4 113.3 81.1 114.0C84.8 114.7 89.7 114.7 92.5 114.0C95.3 113.3 97.2 117.0 98.1 110.0C99.0 103.0 100.0 78.8 98.1 72.0Z"], ["Biceps", "M48.3 110.0C46.8 113.0 45.6 119.3 44.7 124.0C43.8 128.7 42.8 134.0 42.8 138.0C42.8 142.0 43.3 146.0 44.5 148.0C45.7 150.0 48.2 151.7 49.8 150.0C51.4 148.3 52.9 142.8 54.3 138.0C55.6 133.2 57.1 125.8 57.9 121.0C58.7 116.2 59.6 111.5 58.9 109.0C58.2 106.5 55.4 105.8 53.6 106.0C51.8 106.2 49.8 107.0 48.3 110.0Z"], ["Forearms", "M39.1 155.0C37.6 157.5 36.7 164.2 35.4 170.0C34.1 175.8 32.5 184.2 31.5 190.0C30.5 195.8 29.0 201.5 29.5 205.0C30.0 208.5 33.1 212.5 34.7 211.0C36.3 209.5 37.6 201.8 39.3 196.0C41.0 190.2 43.3 182.0 44.9 176.0C46.5 170.0 48.8 163.5 48.7 160.0C48.6 156.5 46.0 155.8 44.4 155.0C42.8 154.2 40.6 152.5 39.1 155.0Z"], ["Abs", "M98.1 118.0C96.4 102.3 90.2 116.3 87.8 118.0C85.3 119.7 84.2 122.7 83.4 128.0C82.6 133.3 83.2 142.7 83.2 150.0C83.2 157.3 83.4 165.0 83.5 172.0C83.6 179.0 82.9 186.3 84.0 192.0C85.1 197.7 87.6 202.7 89.9 206.0C92.2 209.3 96.3 226.7 97.7 212.0C99.1 197.3 99.8 133.7 98.1 118.0Z"], ["Quads", "M69.2 210.0C66.8 212.7 63.9 222.7 62.6 230.0C61.4 237.3 61.3 246.3 61.7 254.0C62.1 261.7 63.5 269.3 65.1 276.0C66.7 282.7 68.8 289.7 71.2 294.0C73.6 298.3 76.8 301.0 79.6 302.0C82.4 303.0 85.6 302.3 87.8 300.0C90.0 297.7 91.7 293.3 92.7 288.0C93.7 282.7 94.2 274.7 93.6 268.0C93.0 261.3 90.8 254.2 89.0 248.0C87.2 241.8 85.0 236.7 83.0 231.0C81.0 225.3 79.2 217.5 76.9 214.0C74.6 210.5 71.6 207.3 69.2 210.0Z"], ["Adductors", "M98.9 227.0C97.6 223.0 91.8 229.8 89.8 232.0C87.8 234.2 86.5 236.5 86.6 240.0C86.6 243.5 88.8 248.7 90.1 253.0C91.4 257.3 93.3 265.5 94.6 266.0C95.9 266.5 97.1 262.5 97.8 256.0C98.5 249.5 100.2 231.0 98.9 227.0Z"], ["Calves", "M95.0 321.0C94.2 319.7 92.0 325.2 91.0 329.0C90.0 332.8 89.2 338.7 89.0 344.0C88.8 349.3 89.4 356.3 90.1 361.0C90.8 365.7 92.3 372.8 93.1 372.0C93.9 371.2 94.5 361.8 95.0 356.0C95.5 350.2 96.0 342.8 96.0 337.0C96.0 331.2 95.8 322.3 95.0 321.0Z"]], "back": [["Shoulders", "M65.7 69.0C63.1 68.3 58.2 70.2 55.5 72.0C52.8 73.8 50.8 76.7 49.3 80.0C47.8 83.3 46.9 88.0 46.6 92.0C46.3 96.0 46.3 102.0 47.5 104.0C48.7 106.0 51.7 105.7 53.6 104.0C55.5 102.3 56.9 97.3 58.9 94.0C60.9 90.7 63.4 87.0 65.5 84.0C67.6 81.0 71.3 78.5 71.3 76.0C71.3 73.5 68.3 69.7 65.7 69.0Z"], ["Back", "M72.2 80.0C69.8 80.0 67.1 85.5 65.5 89.0C63.9 92.5 62.6 96.3 62.4 101.0C62.2 105.7 63.1 111.3 64.1 117.0C65.1 122.7 65.8 129.0 68.4 135.0C71.0 141.0 76.4 147.8 79.8 153.0C83.2 158.2 86.1 163.3 88.7 166.0C91.3 168.7 94.2 171.0 95.5 169.0C96.8 167.0 96.7 159.2 96.5 154.0C96.3 148.8 95.4 143.5 94.6 138.0C93.8 132.5 92.9 126.7 91.6 121.0C90.3 115.3 88.7 109.3 86.7 104.0C84.8 98.7 82.3 93.0 79.9 89.0C77.5 85.0 74.6 80.0 72.2 80.0Z"], ["Triceps", "M47.5 107.0C46.0 110.0 44.6 116.8 43.8 122.0C43.0 127.2 42.7 133.5 42.8 138.0C42.9 142.5 43.4 146.8 44.5 149.0C45.6 151.2 48.1 152.8 49.7 151.0C51.3 149.2 53.1 142.8 54.3 138.0C55.5 133.2 56.4 126.8 57.0 122.0C57.6 117.2 58.7 112.0 58.0 109.0C57.3 106.0 54.5 104.3 52.7 104.0C51.0 103.7 49.0 104.0 47.5 107.0Z"], ["Forearms", "M39.1 155.0C37.6 157.5 36.7 164.2 35.4 170.0C34.1 175.8 32.5 184.2 31.5 190.0C30.5 195.8 29.0 201.5 29.5 205.0C30.0 208.5 33.1 212.5 34.7 211.0C36.3 209.5 37.6 201.8 39.3 196.0C41.0 190.2 43.3 182.0 44.9 176.0C46.5 170.0 48.8 163.5 48.7 160.0C48.6 156.5 46.0 155.8 44.4 155.0C42.8 154.2 40.6 152.5 39.1 155.0Z"], ["Glutes", "M98.9 190.0C96.7 182.3 90.2 185.7 85.6 186.0C81.0 186.3 75.0 188.7 71.2 192.0C67.4 195.3 64.2 200.7 62.9 206.0C61.6 211.3 61.7 219.0 63.4 224.0C65.1 229.0 69.0 233.7 73.0 236.0C77.0 238.3 83.4 238.7 87.7 238.0C92.0 237.3 97.0 240.0 98.9 232.0C100.8 224.0 101.1 197.7 98.9 190.0Z"], ["Hamstrings", "M64.4 242.0C62.3 245.0 62.7 251.7 63.0 258.0C63.3 264.3 64.7 273.3 66.3 280.0C67.9 286.7 69.8 294.0 72.4 298.0C75.0 302.0 78.6 303.7 81.7 304.0C84.8 304.3 88.5 303.3 90.8 300.0C93.1 296.7 94.8 290.3 95.8 284.0C96.8 277.7 96.8 268.3 96.8 262.0C96.8 255.7 97.3 249.3 95.6 246.0C93.9 242.7 90.0 243.0 86.6 242.0C83.2 241.0 79.1 240.0 75.4 240.0C71.7 240.0 66.5 239.0 64.4 242.0Z"], ["Calves", "M73.7 312.0C71.6 315.0 69.8 320.3 68.9 326.0C68.0 331.7 67.5 339.0 68.1 346.0C68.6 353.0 70.2 361.3 72.2 368.0C74.2 374.7 77.7 382.7 80.2 386.0C82.7 389.3 85.2 390.3 87.2 388.0C89.2 385.7 90.8 379.0 92.1 372.0C93.4 365.0 94.5 353.7 95.0 346.0C95.5 338.3 95.8 331.7 95.0 326.0C94.2 320.3 92.1 315.0 89.9 312.0C87.7 309.0 84.4 308.0 81.7 308.0C79.0 308.0 75.8 309.0 73.7 312.0Z"]], "traps": "M100.0 48.0C97.4 48.0 95.0 51.7 92.2 54.0C89.4 56.3 87.2 59.7 82.9 62.0C78.6 64.3 67.2 65.7 66.1 68.0C65.0 70.3 73.0 72.8 76.1 76.0C79.2 79.2 82.2 82.3 84.7 87.0C87.2 91.7 89.5 98.2 91.4 104.0C93.3 109.8 94.9 117.0 96.3 122.0C97.7 127.0 98.8 134.0 100.0 134.0C101.2 134.0 102.3 127.0 103.7 122.0C105.1 117.0 106.7 109.8 108.6 104.0C110.5 98.2 112.8 91.7 115.3 87.0C117.8 82.3 120.8 79.2 123.9 76.0C127.0 72.8 135.0 70.3 133.9 68.0C132.8 65.7 121.4 64.3 117.1 62.0C112.8 59.7 110.6 56.3 107.8 54.0C105.0 51.7 102.6 48.0 100.0 48.0Z", "ab": ["M85.5 137.0C84.4 136.8 89.7 135.2 91.8 135.0C93.9 134.8 99.2 135.7 98.2 136.0Z", "M85.2 157.0C84.2 156.8 89.9 155.2 92.1 155.0C94.3 154.8 99.4 155.7 98.3 156.0Z", "M84.7 177.0C83.6 176.8 89.3 176.0 91.5 176.0C93.7 176.0 99.2 176.8 98.1 177.0Z"], "detf": ["M58.1 76.0C58.6 74.0 55.6 84.0 54.6 88.0C53.6 92.0 51.3 102.0 51.9 100.0Z", "M71.4 104.0C69.2 104.3 78.8 109.3 82.9 110.0C87.0 110.7 98.1 109.0 96.2 108.0Z"], "detb": []}, "n": {"sil": "M100.0 46.0C99.1 46.1 93.1 45.6 92.0 47.0C90.9 48.4 91.9 56.2 90.3 58.0C88.7 59.8 81.5 61.1 78.0 62.0C74.5 62.9 63.6 65.1 60.3 66.0C57.0 66.9 51.8 68.6 49.5 70.0C47.2 71.4 42.3 75.7 40.8 78.0C39.3 80.3 37.4 87.0 36.5 90.0C35.6 93.0 34.0 100.3 33.2 104.0C32.4 107.7 30.5 117.8 29.8 122.0C29.1 126.2 28.1 136.5 27.6 140.0C27.1 143.5 26.1 148.5 25.3 152.0C24.5 155.5 21.9 165.6 20.8 170.0C19.7 174.4 17.1 185.6 16.2 190.0C15.3 194.4 13.3 205.2 12.8 208.0C12.3 210.8 12.4 211.7 11.7 214.0C11.0 216.3 7.6 224.7 7.2 228.0C6.8 231.3 7.3 239.9 8.2 242.0C9.1 244.1 13.2 246.9 14.6 246.0C16.0 245.1 19.3 237.0 20.1 234.0C20.9 231.0 20.9 222.3 21.3 220.0C21.7 217.7 22.6 216.8 23.5 214.0C24.4 211.2 27.7 200.7 29.1 196.0C30.5 191.3 34.6 178.4 35.9 174.0C37.2 169.6 39.4 162.0 40.4 158.0C41.4 154.0 43.9 144.4 44.9 140.0C45.9 135.6 48.3 124.0 49.3 120.0C50.3 116.0 52.6 108.3 53.7 106.0C54.8 103.7 57.5 99.3 58.7 100.0C59.9 100.7 62.5 108.5 63.7 112.0C64.9 115.5 67.7 125.6 68.8 130.0C69.9 134.4 72.5 145.6 73.4 150.0C74.3 154.4 76.7 163.9 76.5 168.0C76.3 172.1 72.7 181.3 71.5 185.0C70.3 188.7 66.9 196.6 65.9 200.0C64.9 203.4 64.1 209.8 63.3 214.0C62.5 218.2 59.4 230.4 59.1 236.0C58.8 241.6 60.1 255.9 60.9 262.0C61.7 268.1 65.0 282.9 66.0 288.0C67.0 293.1 69.5 302.0 69.5 306.0C69.5 310.0 66.7 317.8 66.2 322.0C65.7 326.2 64.9 336.9 65.2 342.0C65.5 347.1 67.8 360.6 68.7 366.0C69.6 371.4 72.3 383.8 73.2 388.0C74.1 392.2 76.5 399.0 76.4 402.0C76.3 405.0 72.1 411.8 72.5 414.0C72.9 416.2 77.3 420.4 79.7 421.0C82.1 421.6 91.4 420.9 92.9 419.0C94.4 417.1 93.2 407.4 92.8 405.0C92.4 402.6 89.8 401.4 89.7 398.0C89.6 394.6 91.1 381.4 91.7 376.0C92.3 370.6 94.3 356.9 94.8 352.0C95.3 347.1 95.8 338.0 95.8 334.0C95.8 330.0 94.7 321.5 94.7 318.0C94.7 314.5 95.7 308.2 95.8 304.0C95.9 299.8 95.6 287.4 95.7 282.0C95.8 276.6 96.5 263.4 96.7 258.0C96.9 252.6 97.4 239.7 97.8 236.0C98.2 232.3 99.7 227.2 100.0 226.0C100.3 224.8 99.7 224.8 100.0 226.0C100.3 227.2 101.8 232.3 102.2 236.0C102.6 239.7 103.1 252.6 103.3 258.0C103.5 263.4 104.2 276.6 104.3 282.0C104.4 287.4 104.1 299.8 104.2 304.0C104.3 308.2 105.3 314.5 105.3 318.0C105.3 321.5 104.2 330.0 104.2 334.0C104.2 338.0 104.7 347.1 105.2 352.0C105.7 356.9 107.7 370.6 108.3 376.0C108.9 381.4 110.4 394.6 110.3 398.0C110.2 401.4 107.6 402.6 107.2 405.0C106.8 407.4 105.6 417.1 107.1 419.0C108.6 420.9 117.9 421.6 120.3 421.0C122.7 420.4 127.1 416.2 127.5 414.0C127.9 411.8 123.7 405.0 123.6 402.0C123.5 399.0 125.9 392.2 126.8 388.0C127.7 383.8 130.4 371.4 131.3 366.0C132.2 360.6 134.5 347.1 134.8 342.0C135.1 336.9 134.3 326.2 133.8 322.0C133.3 317.8 130.5 310.0 130.5 306.0C130.5 302.0 133.0 293.1 134.0 288.0C135.0 282.9 138.3 268.1 139.1 262.0C139.9 255.9 141.2 241.6 140.9 236.0C140.6 230.4 137.5 218.2 136.7 214.0C135.9 209.8 135.1 203.4 134.1 200.0C133.1 196.6 129.7 188.7 128.5 185.0C127.3 181.3 123.7 172.1 123.5 168.0C123.3 163.9 125.7 154.4 126.6 150.0C127.5 145.6 130.1 134.4 131.2 130.0C132.3 125.6 135.1 115.5 136.3 112.0C137.5 108.5 140.1 100.7 141.3 100.0C142.5 99.3 145.2 103.7 146.3 106.0C147.4 108.3 149.7 116.0 150.7 120.0C151.7 124.0 154.1 135.6 155.1 140.0C156.1 144.4 158.5 154.0 159.6 158.0C160.7 162.0 162.8 169.6 164.1 174.0C165.4 178.4 169.5 191.3 170.9 196.0C172.3 200.7 175.6 211.2 176.5 214.0C177.4 216.8 178.3 217.7 178.7 220.0C179.1 222.3 179.1 231.0 179.9 234.0C180.7 237.0 184.0 245.1 185.4 246.0C186.8 246.9 190.9 244.1 191.8 242.0C192.7 239.9 193.2 231.3 192.8 228.0C192.4 224.7 189.0 216.3 188.3 214.0C187.6 211.7 187.7 210.8 187.2 208.0C186.7 205.2 184.7 194.4 183.8 190.0C182.9 185.6 180.3 174.4 179.2 170.0C178.1 165.6 175.5 155.5 174.7 152.0C173.9 148.5 172.9 143.5 172.4 140.0C171.9 136.5 170.9 126.2 170.2 122.0C169.5 117.8 167.6 107.7 166.8 104.0C166.0 100.3 164.4 93.0 163.5 90.0C162.6 87.0 160.7 80.3 159.2 78.0C157.7 75.7 152.8 71.4 150.5 70.0C148.2 68.6 143.0 66.9 139.7 66.0C136.4 65.1 125.5 62.9 122.0 62.0C118.5 61.1 111.3 59.8 109.7 58.0C108.1 56.2 109.1 48.4 108.0 47.0C106.9 45.6 100.9 46.1 100.0 46.0C99.1 45.9 100.9 45.9 100.0 46.0Z", "front": [["Traps", "M91.4 58.0C89.4 57.8 83.2 60.8 79.1 62.0C75.0 63.2 66.8 64.8 66.8 65.5C66.8 66.2 74.8 66.9 78.9 66.5C83.0 66.1 89.1 64.4 91.2 63.0C93.3 61.6 93.4 58.2 91.4 58.0Z"], ["Shoulders", "M60.3 68.0C57.7 67.8 52.8 69.2 49.5 71.0C46.2 72.8 43.0 75.7 40.8 79.0C38.6 82.3 37.4 87.0 36.5 91.0C35.6 95.0 34.6 100.2 35.3 103.0C36.0 105.8 38.7 108.5 40.7 108.0C42.7 107.5 45.4 103.3 47.2 100.0C49.0 96.7 49.8 91.5 51.6 88.0C53.4 84.5 55.6 81.7 57.9 79.0C60.2 76.3 64.8 73.8 65.2 72.0C65.6 70.2 62.9 68.2 60.3 68.0Z"], ["Chest", "M97.8 72.0C95.6 65.2 89.1 69.2 84.4 69.0C79.7 68.8 73.6 69.5 69.8 71.0C66.0 72.5 63.5 75.0 61.4 78.0C59.3 81.0 57.5 85.2 57.1 89.0C56.7 92.8 57.3 97.5 58.7 101.0C60.1 104.5 62.5 107.8 65.7 110.0C69.0 112.2 73.9 113.3 78.2 114.0C82.5 114.7 88.0 114.7 91.3 114.0C94.6 113.3 96.7 117.0 97.8 110.0C98.9 103.0 100.0 78.8 97.8 72.0Z"], ["Biceps", "M38.6 110.0C36.8 113.0 35.3 119.3 34.2 124.0C33.1 128.7 31.9 134.0 31.9 138.0C31.9 142.0 32.6 146.0 34.0 148.0C35.4 150.0 38.5 151.7 40.5 150.0C42.5 148.3 44.4 142.8 46.0 138.0C47.6 133.2 49.5 125.8 50.4 121.0C51.3 116.2 52.4 111.5 51.5 109.0C50.6 106.5 47.2 105.8 45.1 106.0C43.0 106.2 40.4 107.0 38.6 110.0Z"], ["Forearms", "M27.5 155.0C25.7 157.5 24.5 164.2 23.0 170.0C21.5 175.8 19.5 184.2 18.4 190.0C17.2 195.8 15.4 201.5 16.1 205.0C16.8 208.5 20.5 212.5 22.5 211.0C24.5 209.5 25.9 201.8 28.0 196.0C30.1 190.2 32.9 182.0 34.8 176.0C36.7 170.0 39.4 163.5 39.3 160.0C39.1 156.5 35.9 155.8 33.9 155.0C31.9 154.2 29.3 152.5 27.5 155.0Z"], ["Abs", "M97.8 118.0C95.8 102.3 88.8 116.3 86.0 118.0C83.2 119.7 81.9 122.7 81.1 128.0C80.3 133.3 81.0 142.7 81.3 150.0C81.6 157.3 82.2 165.0 82.7 172.0C83.2 179.0 83.0 186.3 84.3 192.0C85.6 197.7 88.2 202.7 90.4 206.0C92.7 209.3 96.6 226.7 97.8 212.0C99.0 197.3 99.8 133.7 97.8 118.0Z"], ["Quads", "M70.9 210.0C68.5 212.7 65.3 222.7 63.8 230.0C62.3 237.3 61.6 246.3 61.7 254.0C61.8 261.7 63.1 269.3 64.6 276.0C66.0 282.7 68.0 289.7 70.4 294.0C72.8 298.3 76.2 301.0 79.0 302.0C81.8 303.0 85.1 302.3 87.4 300.0C89.7 297.7 91.6 293.3 92.6 288.0C93.6 282.7 94.1 274.7 93.5 268.0C92.9 261.3 90.7 254.2 89.0 248.0C87.3 241.8 85.3 236.7 83.5 231.0C81.7 225.3 80.5 217.5 78.4 214.0C76.3 210.5 73.3 207.3 70.9 210.0Z"], ["Adductors", "M98.9 227.0C97.6 223.0 92.1 229.8 90.1 232.0C88.1 234.2 86.7 236.5 86.7 240.0C86.7 243.5 88.8 248.7 90.1 253.0C91.4 257.3 93.3 265.5 94.6 266.0C95.9 266.5 97.1 262.5 97.8 256.0C98.5 249.5 100.2 231.0 98.9 227.0Z"], ["Calves", "M94.7 321.0C93.8 319.7 91.5 325.2 90.5 329.0C89.5 332.8 88.6 338.7 88.4 344.0C88.2 349.3 88.9 356.3 89.6 361.0C90.3 365.7 91.8 372.8 92.7 372.0C93.6 371.2 94.3 361.8 94.8 356.0C95.3 350.2 95.8 342.8 95.8 337.0C95.8 331.2 95.6 322.3 94.7 321.0Z"]], "back": [["Shoulders", "M59.8 69.0C56.7 68.3 50.6 70.2 47.3 72.0C43.9 73.8 41.5 76.7 39.7 80.0C37.9 83.3 36.9 88.0 36.5 92.0C36.1 96.0 36.1 102.0 37.5 104.0C38.9 106.0 42.8 105.7 45.1 104.0C47.5 102.3 49.3 97.3 51.6 94.0C53.9 90.7 56.7 87.0 59.1 84.0C61.5 81.0 66.0 78.5 66.1 76.0C66.2 73.5 62.9 69.7 59.8 69.0Z"], ["Back", "M66.9 80.0C64.1 80.0 61.1 85.5 59.3 89.0C57.5 92.5 56.1 96.3 55.9 101.0C55.7 105.7 56.8 111.3 58.0 117.0C59.2 122.7 60.0 129.0 63.2 135.0C66.5 141.0 73.4 147.8 77.5 153.0C81.6 158.2 84.7 163.3 87.7 166.0C90.7 168.7 93.9 171.0 95.3 169.0C96.7 167.0 96.3 159.2 96.1 154.0C95.9 148.8 94.9 143.5 93.9 138.0C93.0 132.5 92.0 126.7 90.4 121.0C88.8 115.3 86.8 109.3 84.4 104.0C82.1 98.7 79.2 93.0 76.3 89.0C73.4 85.0 69.7 80.0 66.9 80.0Z"], ["Triceps", "M37.5 107.0C35.7 110.0 34.0 116.8 33.1 122.0C32.2 127.2 31.8 133.5 31.9 138.0C32.0 142.5 32.6 146.8 34.0 149.0C35.4 151.2 38.5 152.8 40.5 151.0C42.5 149.2 44.5 142.8 46.0 138.0C47.5 133.2 48.6 126.8 49.3 122.0C50.0 117.2 51.3 112.0 50.4 109.0C49.5 106.0 46.1 104.3 44.0 104.0C41.9 103.7 39.3 104.0 37.5 107.0Z"], ["Forearms", "M27.5 155.0C25.7 157.5 24.5 164.2 23.0 170.0C21.5 175.8 19.5 184.2 18.4 190.0C17.2 195.8 15.4 201.5 16.1 205.0C16.8 208.5 20.5 212.5 22.5 211.0C24.5 209.5 25.9 201.8 28.0 196.0C30.1 190.2 32.9 182.0 34.8 176.0C36.7 170.0 39.4 163.5 39.3 160.0C39.1 156.5 35.9 155.8 33.9 155.0C31.9 154.2 29.3 152.5 27.5 155.0Z"], ["Glutes", "M99.0 190.0C96.8 182.3 90.2 185.7 85.7 186.0C81.2 186.3 75.2 188.7 71.7 192.0C68.2 195.3 65.7 200.7 64.6 206.0C63.5 211.3 63.6 219.0 65.1 224.0C66.6 229.0 69.7 233.7 73.5 236.0C77.3 238.3 83.6 238.7 87.8 238.0C92.0 237.3 97.0 240.0 98.9 232.0C100.8 224.0 101.2 197.7 99.0 190.0Z"], ["Hamstrings", "M64.6 242.0C62.5 245.0 62.7 251.7 62.9 258.0C63.1 264.3 64.3 273.3 65.8 280.0C67.2 286.7 69.0 294.0 71.6 298.0C74.1 302.0 77.9 303.7 81.1 304.0C84.2 304.3 88.1 303.3 90.5 300.0C92.9 296.7 94.7 290.3 95.7 284.0C96.7 277.7 96.7 268.3 96.7 262.0C96.7 255.7 97.3 249.3 95.6 246.0C93.9 242.7 90.0 243.0 86.7 242.0C83.4 241.0 79.3 240.0 75.6 240.0C71.9 240.0 66.7 239.0 64.6 242.0Z"], ["Calves", "M72.6 312.0C70.3 315.0 68.2 320.3 67.2 326.0C66.2 331.7 65.7 339.0 66.3 346.0C66.9 353.0 68.7 361.3 70.9 368.0C73.1 374.7 76.8 382.7 79.4 386.0C82.0 389.3 84.5 390.3 86.6 388.0C88.6 385.7 90.3 379.0 91.7 372.0C93.1 365.0 94.2 353.7 94.7 346.0C95.2 338.3 95.6 331.7 94.7 326.0C93.8 320.3 91.8 315.0 89.5 312.0C87.2 309.0 83.9 308.0 81.1 308.0C78.3 308.0 74.9 309.0 72.6 312.0Z"]], "traps": "M100.0 48.0C97.2 48.0 94.9 51.7 91.6 54.0C88.3 56.3 85.4 59.7 80.2 62.0C75.0 64.3 61.7 65.7 60.3 68.0C58.9 70.3 68.1 72.8 71.7 76.0C75.3 79.2 78.9 82.3 81.9 87.0C85.0 91.7 87.7 98.2 90.0 104.0C92.3 109.8 94.0 117.0 95.7 122.0C97.4 127.0 98.6 134.0 100.0 134.0C101.4 134.0 102.6 127.0 104.3 122.0C106.0 117.0 107.7 109.8 110.0 104.0C112.3 98.2 115.0 91.7 118.1 87.0C121.1 82.3 124.7 79.2 128.3 76.0C131.9 72.8 141.1 70.3 139.7 68.0C138.3 65.7 125.0 64.3 119.8 62.0C114.6 59.7 111.7 56.3 108.4 54.0C105.1 51.7 102.8 48.0 100.0 48.0Z", "ab": ["M83.7 137.0C82.5 136.8 88.4 135.2 90.8 135.0C93.2 134.8 99.2 135.7 98.0 136.0Z", "M83.5 157.0C82.3 156.8 88.8 155.2 91.2 155.0C93.6 154.8 99.4 155.7 98.1 156.0Z", "M84.3 177.0C83.2 176.8 88.9 176.0 91.2 176.0C93.5 176.0 99.2 176.8 98.0 177.0Z"], "detf": ["M50.5 76.0C51.0 74.0 47.5 84.0 46.2 88.0C44.9 92.0 42.2 102.0 42.9 100.0Z", "M66.6 104.0C64.0 104.3 75.3 109.3 80.1 110.0C84.9 110.7 97.8 109.0 95.6 108.0Z"], "detb": []}};
const BODY = () => BODIES[settings.figure] || BODIES.m;
const MIR = 'matrix(-1 0 0 1 200 0)';
const sgColor = (S, g) => { const x = S && S.groups.find(v => v.g === g); return x && x.score != null ? tierOf(x.score).color : "var(--soft)"; };
function bodySVG(S, opts = {}) {
  const B = BODY(), sel = opts.sel || "", views = opts.front ? [["front", 10, "FRONT"]] : [["front", 10, "FRONT"], ["back", 232, "BACK"]];
  const both = (d, attrs) => ["", MIR].map(tr => `<path d="${d}" ${tr ? `transform="${tr}"` : ""} ${attrs}/>`).join("");
  const dim = g => sel && g !== sel ? 'opacity=".3"' : "";
  const one = (v, dx, l) => {
    const mus = [...B[v], ...(v === "back" ? [["Traps", B.traps, 1]] : [])];
    return `<g transform="translate(${dx},0)"><path d="${B.sil}" class="sil"/><ellipse cx="100" cy="28" rx="14" ry="18" class="sil"/>
      ${mus.map(([g, d, single]) => single ? `<path d="${d}" fill="${sgColor(S, g)}" ${dim(g)} stroke="var(--card)" stroke-width="1.3"/><path d="${d}" fill="url(#gsh)" ${dim(g)} pointer-events="none"/>`
        : both(d, `fill="${sgColor(S, g)}" ${dim(g)} stroke="var(--card)" stroke-width="1.3" stroke-linejoin="round"`) + both(d, `fill="url(#gsh)" ${dim(g)} pointer-events="none"`)).join("")}
      ${(v === "front" ? [...B.ab, ...B.detf] : B.detb).map(d => both(d, 'fill="none" stroke="var(--card)" stroke-width="1" opacity=".55" pointer-events="none"')).join("")}
      <text x="100" y="436" text-anchor="middle" class="bl">${l}</text></g>`;
  };
  const hit = (v, dx) => `<g transform="translate(${dx},0)">${[...B[v], ...(v === "back" ? [["Traps", B.traps, 1]] : [])].map(([g, d, single]) => single ? `<path d="${d}" data-sg="${g}" fill="transparent" stroke="transparent" stroke-width="6"/>` : both(d, `data-sg="${g}" fill="transparent" stroke="transparent" stroke-width="6"`)).join("")}</g>`;
  const W = opts.front ? 220 : 452;
  return `<svg class="body" viewBox="0 6 ${W} 438" role="img" aria-label="Strength by muscle"><defs><linearGradient id="gsh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>${views.map(([v, dx, l]) => one(v, dx, l)).join("")}${opts.nohit ? "" : views.map(([v, dx]) => hit(v, dx)).join("")}</svg>`;
}
/* rank badge: shape follows the theme, colour follows the rank */
function badgeSVG(k, size = 44) {
  const c = TIERS[k][2], ink = "#0D0D0F", sk = settings.skin || "nut";
  const star = (cx, cy, R, r, n = 5) => Array.from({ length: n * 2 }, (_, q) => { const a = -Math.PI / 2 + q * Math.PI / n, rr = q % 2 ? r : R; return (cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a)).toFixed(1); }).join(" ");
  const jag = Array.from({ length: 28 }, (_, q) => { const a = q * Math.PI / 14, rr = q % 2 ? 17 : 20; return (22 + rr * Math.cos(a)).toFixed(1) + "," + (22 + rr * Math.sin(a)).toFixed(1); }).join(" ");
  const B = {
    nut: `<rect x="5" y="8" width="34" height="28" rx="5" fill="${ink}" transform="translate(2,2) rotate(-6 22 22)"/><g transform="rotate(-6 22 22)"><rect x="5" y="8" width="34" height="28" rx="5" fill="${c}" stroke="${ink}" stroke-width="2"/><rect x="8.5" y="11.5" width="27" height="21" rx="3" fill="none" stroke="${ink}" stroke-width="1.2" stroke-dasharray="2.5 2"/><rect x="13" y="20.5" width="18" height="3" fill="${ink}"/><rect x="11" y="16" width="4" height="12" rx="1" fill="${ink}"/><rect x="29" y="16" width="4" height="12" rx="1" fill="${ink}"/></g>`,
    sugar: `<path d="M22 39 C4 27 4 11 14 9 C18 8 21 10 22 13 C23 10 26 8 30 9 C40 11 40 27 22 39Z" fill="rgba(74,21,48,.25)" transform="translate(1.5,2.5)"/><path d="M22 39 C4 27 4 11 14 9 C18 8 21 10 22 13 C23 10 26 8 30 9 C40 11 40 27 22 39Z" fill="${c}" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><path d="M13 16 q2 -4 6 -3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/><polygon points="${star(33, 8, 5, 1.6, 4)}" fill="#fff" stroke="${c}" stroke-width=".8"/>`,
    raven: `<path d="M22 4 L38 9 V22 C38 31 31 37 22 41 C13 37 6 31 6 22 V9Z" fill="${ink}" transform="translate(1.5,1.5)"/><path d="M22 4 L38 9 V22 C38 31 31 37 22 41 C13 37 6 31 6 22 V9Z" fill="${c}" stroke="${ink}" stroke-width="2"/><path d="M22 8 L34.5 12 V22 C34.5 29 29 34 22 37.5 C15 34 9.5 29 9.5 22 V12Z" fill="none" stroke="${ink}" stroke-width="1"/><rect x="20.5" y="13" width="3" height="18" fill="${ink}"/><rect x="15" y="18" width="14" height="3" fill="${ink}"/>`,
    amp: `<path d="M22 41 C14 33 5 22 6 13 C7 6 14 4 22 4 C30 4 37 6 38 13 C39 22 30 33 22 41Z" fill="${ink}" transform="translate(1.5,1.5)"/><path d="M22 41 C14 33 5 22 6 13 C7 6 14 4 22 4 C30 4 37 6 38 13 C39 22 30 33 22 41Z" fill="${c}" stroke="${ink}" stroke-width="2"/><path d="M24 9 L15 23 H21 L18 34 L29 18 H23 Z" fill="${ink}"/>`,
    rodeo: `<polygon points="${star(22, 23, 19, 8.5)}" fill="${ink}" transform="translate(1.5,1.5)"/><polygon points="${star(22, 23, 19, 8.5)}" fill="${c}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>${star(22, 23, 19, 8.5).split(" ").filter((_, q) => q % 2 === 0).map(p => `<circle cx="${p.split(",")[0]}" cy="${p.split(",")[1]}" r="2.6" fill="${c}" stroke="${ink}" stroke-width="1.5"/>`).join("")}<circle cx="22" cy="23" r="5" fill="none" stroke="${ink}" stroke-width="1.5"/>`,
    daisy: `${Array.from({ length: 8 }, (_, q) => `<ellipse cx="22" cy="10" rx="5" ry="8.5" fill="${c}" stroke="${ink}" stroke-width="1.5" transform="rotate(${q * 45} 22 22)"/>`).join("")}<circle cx="22" cy="22" r="7" fill="#FFF3D6" stroke="${ink}" stroke-width="1.8"/><circle cx="22" cy="22" r="3" fill="${c}"/>`,
    flannel: `<polygon points="${jag}" fill="${ink}" transform="translate(1.5,1.5)"/><polygon points="${jag}" fill="${c}" stroke="${ink}" stroke-width="1.8"/><circle cx="22" cy="22" r="12" fill="none" stroke="${ink}" stroke-width="1.2" stroke-dasharray="3 2.5"/><path d="M16 16 L28 28 M28 16 L16 28" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`,
    varsity: `<path d="M8 6 H36 V26 C36 33 29 38 22 41 C15 38 8 33 8 26Z" fill="${ink}" transform="translate(1.5,1.5)"/><path d="M8 6 H36 V26 C36 33 29 38 22 41 C15 38 8 33 8 26Z" fill="#F7F3E8" stroke="${ink}" stroke-width="2"/><path d="M11.5 9.5 H32.5 V26 C32.5 31 27 35 22 37.5 C17 35 11.5 31 11.5 26Z" fill="${c}" stroke="${ink}" stroke-width="1.2"/><polygon points="${star(22, 22, 8, 3.4)}" fill="#F7F3E8" stroke="${ink}" stroke-width="1"/>`,
    arcade: `${[[3, 0, 3], [2, 1, 5], [1, 2, 7], [0, 3, 9], [1, 4, 7], [2, 5, 5], [3, 6, 3], [4, 7, 1]].map(([x, y, w]) => `<rect x="${4 + x * 4}" y="${6 + y * 4}" width="${w * 4}" height="4" fill="${c}"/>`).join("")}<rect x="16" y="10" width="4" height="4" fill="#fff"/><rect x="12" y="14" width="4" height="4" fill="#fff" opacity=".7"/><path d="M16 6h12v4h4v4h4v4h4v4h-4v4h-4v4h-4v4h-4v4h-4v-4h-4v-4h-4v-4H8v-4H4v-4h4v-4h4v-4h4z" fill="none" stroke="${ink}" stroke-width="2"/>`
  };
  return `<svg class="rbadge" width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true">${B[sk] || B.nut}</svg>`;
}
let sWin = "now", sSel = "";
function strengthCard() {
  const S = strength(sWin);
  if (!S || S.overall == null) return `<section class="card"><h2>Strength score</h2><p class="sub">Log a session to get your first score. Each muscle gets a rank from Beginner to World Class, by what you lift against your bodyweight.</p></section>`;
  const t = tierOf(S.overall), start = sWin === "now" ? strength("start") : null;
  return `<section class="card sscore"><div class="ssh"><div class="ssb">${badgeSVG(t.k, 54)}</div><div class="ssl"><div class="nutlabel">Strength score</div></div><div class="ssc"><div class="sst" style="--tc:${t.color}">${esc(t.label)}</div>
      <div class="sub">${t.next != null ? `<b>${Math.max(1, Math.ceil(t.next - S.overall))}</b> point${Math.ceil(t.next - S.overall) > 1 ? "s" : ""} to ${esc(t.nextLabel)}` : "Top rank"}${start && start.overall != null && S.overall - start.overall >= 0.5 ? ` · <span class="up">+${Math.round(S.overall - start.overall)} since day 1</span>` : ""}</div></div>
      <div class="ssn"><span class="num">${Math.round(S.overall)}</span><small>of 100</small></div></div>
    <div class="chips eq" style="--n:3" data-swin>${[["now", "Now"], ["start", "Day 1"], ["best", "All-time best"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${sWin === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="bodywrap">${bodySVG(S, { sel: sSel })}</div>
    <div class="tlegend">${TIERS.map(x => `<span><i style="background:${x[2]}"></i>${x[0]}</span>`).join("")}</div>
    <div class="sglist">${S.groups.filter(g => g.score != null).sort((a, b) => b.score - a.score).map(g => { const tt = tierOf(g.score);
      return `<button type="button" data-sg="${g.g}" class="${sSel === g.g ? "on" : ""}"><span class="sgn">${esc(g.g)}</span><span class="sgb"><i style="width:${g.score}%;background:${tt.color}"></i></span><span class="sgv" style="color:${tt.color}">${Math.round(g.score)}</span><span class="sgt">${esc(tt.label)}</span></button>`; }).join("")}</div>
    <div class="ssbtns"><button type="button" class="btn alt" data-act="compare">Day 1 vs now</button><button type="button" class="btn alt" data-act="shareStrength">Share</button></div>
    <p class="hint">Estimate from your best set in the window against community standards at your bodyweight. Machines differ between gyms; set the pulley ratio in Plan › Machines.</p></section>`;
}
function openMuscle(g) {
  const S = strength(sWin), G = S && S.groups.find(v => v.g === g); if (!G || G.score == null) return;
  const t = tierOf(G.score);
  let tip = "";
  if (t.next != null && G.parts.length) {   // what the top lift needs for the next rank
    // the weakest lift that can still close the gap on its own: most room to grow
    const opts = G.parts.map(q => ({ q, need: q.e.score + (t.next - G.score) * G.cs / q.c + 0.3 })).filter(o => o.need <= 100).sort((a2, b2) => a2.q.e.score - b2.q.e.score);
    const o = opts[0] || { q: G.parts[G.parts.length - 1], need: 100 }, p = o.q, need = o.need, e = p.e, e1 = e1For(e.st, Math.min(100, need), e.bw);
    const [lo, hi] = range((rows.find(y => y.plain === e.name) || {}).reps || "8-12"), R = Math.round((lo + hi) / 2), m = machOf(e.name);
    let w = e1 / (1 + R / 30); if (e.st.bw) w -= e.bw; w = w / sideK(e.name) / (m.sides === "uni" ? 0.9 : 1); w = (w - m.start) / (m.ratio || 1);
    const stp = m.step || 2.5; w = Math.ceil(w / stp) * stp;
    tip = `<div class="nexttip"><b>Next: ${esc(t.nextLabel)}</b> ${esc(nice(e.name))} at <b>${fmtKg(w)} kg × ${R}</b> to failure gets you there.</div>`;
  }
  let el = $("muscle"); if (!el) { el = document.createElement("div"); el.id = "muscle"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="muscleclose" aria-label="Close">✕</button><h2>${esc(g)}</h2><span></span></div><div class="sheetbody">
    <section class="card"><div class="ssh"><div class="ssb">${badgeSVG(t.k, 54)}</div><div class="ssl"><div class="nutlabel">Rank</div></div><div class="ssc"><div class="sst" style="--tc:${t.color}">${esc(t.label)}</div><div class="sub">${t.next != null ? Math.max(1, Math.ceil(t.next - G.score)) + " points to " + esc(t.nextLabel) : "Top rank"}</div></div><div class="ssn"><span class="num">${Math.round(G.score)}</span><small>of 100</small></div></div>${tip}</section>
    <section class="card"><h2>Lifts that count</h2><div class="plist">${G.parts.map(p => { const tt = tierOf(p.e.score);
      return `<button type="button" data-hist="${esc(p.e.name)}"><b>${esc(nice(p.e.name))}</b><span><em class="rk" style="background:${tt.color}">${esc(tt.label)}</em> est. 1RM ${fmtKg(Math.round(p.e.e1))} kg${p.e.top ? " · best set " + fmtKg(p.e.top.w) + " kg × " + p.e.top.r : ""}${p.heavy ? "" : p.c < 1 ? " · half credit" : ""}</span><span class="calst ${p.heavy ? "warn" : p.e.st.measured ? "ok" : ""}">${p.heavy ? "Reads heavy against your other lifts. Counts ¼ until measured." : p.e.st.measured ? "Measured with a scale" : FREE.test(p.e.name) ? "Free weight" : "Number on the stack, not measured"}</span></button>${!FREE.test(p.e.name) && !p.e.st.measured ? `<button type="button" class="btn alt calbtn" data-cal="${esc(p.e.name)}">Measure (optional)</button>` : ""}`; }).join("")}</div></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
function openCompare() {
  const A = strength("start"), B = strength("now"); if (!A || !B) return;
  const ta = tierOf(A.overall ?? 0), tb = tierOf(B.overall ?? 0);
  let el = $("compare"); if (!el) { el = document.createElement("div"); el.id = "compare"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="compareclose" aria-label="Close">✕</button><h2>Day 1 vs now</h2><span></span></div><div class="sheetbody">
    <section class="card"><div class="cmp"><div><div class="nutlabel">Day 1</div>${bodySVG(A, { front: true, nohit: true })}<div class="sst" style="--tc:${ta.color}">${esc(ta.label)}</div><div class="num">${Math.round(A.overall ?? 0)}</div></div>
      <div class="arrow">›</div><div><div class="nutlabel">Now</div>${bodySVG(B, { front: true, nohit: true })}<div class="sst" style="--tc:${tb.color}">${esc(tb.label)}</div><div class="num">${Math.round(B.overall ?? 0)}</div></div></div>
      <div class="cmplist">${B.groups.filter(g => g.score != null).map(g => { const a = A.groups.find(v => v.g === g.g), d = a && a.score != null ? g.score - a.score : null;
        return `<div class="cmprow"><span>${esc(g.g)}</span><span>${a && a.score != null ? esc(tierOf(a.score).label) : "–"}</span><span>›</span><span class="tl" style="--tc:${tierOf(g.score).color}">${esc(tierOf(g.score).label)}</span><span class="${d > 0.5 ? "up" : ""}">${d == null ? "" : (d >= 0 ? "+" : "") + Math.round(d)}</span></div>`; }).join("")}</div>
      <button type="button" class="btn full" data-act="shareCompare" style="margin-top:14px">Share Day 1 vs now</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
/* rank-ups: compare with the last snapshot after a session */
function rankUps() {
  const S = strength("best"); if (!S) return [];
  const prev = ls.get("gl.ranks", null), cur = {};
  S.groups.forEach(g => { if (g.score != null) { const t = tierOf(g.score); cur[g.g] = [t.k, t.sub, t.label]; } });
  if (S.overall != null) { const t = tierOf(S.overall); cur._all = [t.k, t.sub, t.label]; }
  ls.set("gl.ranks", cur);
  if (!prev) return [];
  return Object.keys(cur).filter(g => !prev[g] || cur[g][0] * 3 + cur[g][1] > prev[g][0] * 3 + prev[g][1]).map(g => ({ g: g === "_all" ? "Overall" : g, label: cur[g][2], k: cur[g][0] }));
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-swin] button,[data-sg],[data-act=compare],[data-act=compareclose],[data-act=muscleclose],[data-act=shareStrength],[data-act=shareCompare]"); if (!t) return;
  if (t.closest("[data-swin]")) { sWin = t.dataset.v; sSel = ""; render(); return; }
  if (t.dataset.sg) { if (t.closest("#compare")) return; sSel = t.dataset.sg; document.querySelectorAll(".sglist [data-sg]").forEach(b => b.classList.toggle("on", b.dataset.sg === sSel)); const bw = document.querySelector(".bodywrap"); if (bw) bw.innerHTML = bodySVG(strength(sWin), { sel: sSel }); openMuscle(sSel); return; }
  const a = t.dataset.act;
  if (a === "compare") openCompare();
  if (a === "compareclose") $("compare")?.classList.remove("on");
  if (a === "muscleclose") { $("muscle")?.classList.remove("on"); sSel = ""; const bw = document.querySelector(".bodywrap"); if (bw) bw.innerHTML = bodySVG(strength(sWin)); document.querySelectorAll(".sglist [data-sg]").forEach(b => b.classList.remove("on")); }
  if (a === "shareStrength") shareCard("strength");
  if (a === "shareCompare") shareCard("compare");
});

/* ================= SESSION EQUIVALENTS: "you lifted 14 grand pianos" =================
   Several metrics from the session, each compared with a catalogue item. A metric+item pair shows once, ever.
   The picks for a session are stored, so reopening the same session shows the same lines. */
// [id, singular, plural, kg]  (weights are typical adults or standard items, rounded)
const EQ_MASS = `house cat|house cats|4.5;corgi|corgis|12;labrador|labradors|32;golden retriever|golden retrievers|32;St Bernard|St Bernards|75;Great Dane|Great Danes|65;English bulldog|English bulldogs|23;chihuahua|chihuahuas|2;grey squirrel|grey squirrels|0.55;red squirrel|red squirrels|0.3;hedgehog|hedgehogs|0.8;red fox|red foxes|7;badger|badgers|12;beaver|beavers|20;otter|otters|10;grey wolf|grey wolves|40;cheetah|cheetahs|50;male lion|male lions|190;Bengal tiger|Bengal tigers|220;snow leopard|snow leopards|45;jaguar|jaguars|90;grizzly bear|grizzly bears|270;polar bear|polar bears|450;giant panda|giant pandas|100;koala|koalas|10;sloth|sloths|5;red kangaroo|red kangaroos|85;emperor penguin|emperor penguins|23;king penguin|king penguins|14;ostrich|ostriches|120;emu|emus|40;mute swan|mute swans|11;golden eagle|golden eagles|5;flamingo|flamingos|3;silverback gorilla|silverback gorillas|160;chimpanzee|chimpanzees|50;orangutan|orangutans|80;capybara|capybaras|50;alpaca|alpacas|65;llama|llamas|150;sheep|sheep|70;goat|goats|60;pig|pigs|120;dairy cow|dairy cows|650;Highland cow|Highland cows|550;bison|bison|900;yak|yaks|580;horse|horses|500;Shire horse|Shire horses|900;Shetland pony|Shetland ponies|180;donkey|donkeys|250;zebra|zebras|380;giraffe|giraffes|1200;moose|moose|500;reindeer|reindeer|120;red deer stag|red deer stags|190;camel|camels|600;hippo|hippos|1500;white rhino|white rhinos|2300;African elephant|African elephants|6000;baby elephant|baby elephants|110;walrus|walruses|1200;grey seal|grey seals|230;sea lion|sea lions|300;manatee|manatees|500;bottlenose dolphin|bottlenose dolphins|200;orca|orcas|5500;great white shark|great white sharks|1100;bluefin tuna|bluefin tuna|250;giant tortoise|giant tortoises|250;saltwater crocodile|saltwater crocodiles|450;Komodo dragon|Komodo dragons|80;green anaconda|green anacondas|70;blue whale heart|blue whale hearts|180;wild boar|wild boars|100;wolverine|wolverines|14;gorilla-sized gym bro|gorilla-sized gym bros|130;
Olympic barbell|Olympic barbells|20;20 kg plate|20 kg plates|20;48 kg kettlebell|48 kg kettlebells|48;leg press sled|leg press sleds|50;Atlas stone (Strongman)|Atlas stones|160;washing machine|washing machines|70;fridge-freezer|fridge-freezers|90;upright piano|upright pianos|250;grand piano|grand pianos|450;three-seat sofa|three-seat sofas|70;cast-iron bathtub|cast-iron bathtubs|150;anvil|anvils|100;bowling ball|bowling balls|7;traffic cone|traffic cones|4;vending machine|vending machines|300;full wheelie bin|full wheelie bins|50;shopping trolley|shopping trolleys|20;red phone box|red phone boxes|750;post box|post boxes|300;hot tub (empty)|hot tubs|400;snooker table|snooker tables|600;oak wine barrel|oak barrels|230;beer keg (full)|full beer kegs|60;pallet of bricks|pallets of bricks|1000;sack of cement|sacks of cement|25;car tyre|car tyres|10;motorbike|motorbikes|200;jet ski|jet skis|350;Mini|Minis|1200;Ford Fiesta|Ford Fiestas|1100;VW Beetle (classic)|classic Beetles|800;black cab|black cabs|1900;Smart car|Smart cars|900;Formula 1 car|Formula 1 cars|800;tractor|tractors|4000;mini digger|mini diggers|1600;double-decker bus|double-decker buses|12000;Routemaster bus|Routemaster buses|7500;Mars rover (Curiosity)|Curiosity rovers|900;Apollo lunar module|lunar modules|15000;church bell (Big Ben)|Big Bens|13700;Christmas tree|Christmas trees|30;garden shed|garden sheds|300;rowing boat|rowing boats|100;canal narrowboat|narrowboats|15000;shipping container (empty)|empty shipping containers|2200;park bench|park benches|60;suit of armour|suits of armour|25;sumo wrestler|sumo wrestlers|150;rugby prop|rugby props|120;jockey|jockeys|52`;
const EQ_HEIGHT = `a double-decker bus|4.4;a giraffe|5.5;the Angel of the North|20;Nelson's Column|52;the Leaning Tower of Pisa|56;the Statue of Liberty|93;Big Ben's tower|96;St Paul's Cathedral|111;the London Eye|135;Blackpool Tower|158;the Gherkin|180;Spinnaker Tower|170;the Golden Gate Bridge tower|227;the Shard|310;the Eiffel Tower|330;the Empire State Building|443;the Roaches in Staffordshire|505;Mam Tor|517;CN Tower|553;Kinder Scout|636;Burj Khalifa|828;Scafell Pike|978;Snowdon|1085;Ben Nevis|1345;Mont Blanc|4808;Kilimanjaro|5895;Everest|8849`;
const EQ_LEN = `a red London bus|11;a tennis court|24;a blue whale|25;a cricket pitch|20;an Olympic pool|50;a football pitch|105;Tower Bridge|244;the Titanic|269;Wembley's arch|315;the Humber Bridge|2220`;
const EQ_ENERGY = `phone charge|phone charges|54000;minute of an 8 W LED bulb|minutes of an 8 W LED bulb|480;kettle boil (1 L)|kettle boils (1 L)|335000;second of a 2 kW hair dryer|seconds of a 2 kW hair dryer|2000;AA battery|AA batteries|10000;minute of a PS5|minutes of a PS5|12000`;
const eqParse = (s, k) => s.split(";").map(r => r.trim()).filter(Boolean).map(r => { const p = r.split("|"); return k === 2 ? { n: p[0], v: +p[1] } : { s: p[0], p: p[1], v: +p[2] }; });
const EQM = eqParse(EQ_MASS, 3).filter(x => x.v > 0), EQH = eqParse(EQ_HEIGHT, 2), EQL = eqParse(EQ_LEN, 2), EQE = eqParse(EQ_ENERGY, 3);
const nfmt = n => n >= 100 ? Math.round(n).toLocaleString("en-GB") : n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
const cnt = (n, it) => (Math.abs(n - 1) < 0.05 ? "one " + it.s : nfmt(n) + " " + it.p);
function frac(n) { return n < 0.15 ? null : n < 0.3 ? "a quarter of" : n < 0.42 ? "a third of" : n < 0.6 ? "half of" : n < 0.8 ? "two-thirds of" : n < 0.95 ? "most of" : n < 1.1 ? "all of" : nfmt(n) + " times"; }
function sessionFacts(rs) {
  const bw = bwAt(dIndexOf(rs[0] || { week: 0, day: "I1" }));
  let ton = 0, reps = 0, top = null, bigSet = null, fail = null, parts = 0;
  for (const x of rs) for (const z of x.s) { if (z.reps === "") continue;
    const w = trueLoad(x, sLoad(x, z)) || 0, r = +z.reps; ton += w * r; reps += r; parts += +(z.part || 0);
    const w1 = machOf(x.plain).sides === "uni" ? w / 2 : w;
    if (!top || w1 > top.w) top = { x, w: w1, r };
    if (!bigSet || w * r > bigSet.v) bigSet = { x, w, r, v: w * r };
    if (+z.rir === 0 && (!fail || r * w > fail.r * fail.w)) fail = { x, w, r }; }
  return { bw, ton, reps, top, bigSet, fail, parts, prs: rs.filter(isPR) };
}
function equivalents(rs, key) {
  const map = ls.get("gl.eq.map", {}); if (map[key]) return map[key];
  const f = sessionFacts(rs); if (!f.ton) return [];
  const seen = new Set(ls.get("gl.eq.seen", [])), out = [], used = new Set();
  const rnd = (() => { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const pick = (cands) => { const fresh = cands.filter(c => !seen.has(c.id) && !used.has(c.id)); const pool = fresh.length ? fresh : []; if (!pool.length) return null; const c = pool[Math.floor(rnd() * pool.length)]; used.add(c.id); return c; };
  const nm = x => nice(shortName(x));
  const tries = [
    () => pick(EQM.filter(it => f.ton / it.v >= 2 && f.ton / it.v <= 3000).map(it => ({ id: "ton|" + it.s, t: `You moved ${(f.ton / 1000).toFixed(1)} tonnes today. That is ${cnt(f.ton / it.v, it)}.` }))),
    () => f.top && pick(EQM.filter(it => f.top.w / it.v >= 0.8 && f.top.w / it.v <= 40).map(it => ({ id: "top|" + it.s, t: `Heaviest set: ${nm(f.top.x)} at ${fmtKg(f.top.w)} kg. About ${cnt(f.top.w / it.v, it)} on the end of the handle.` }))),
    () => f.bigSet && pick(EQM.filter(it => f.bigSet.v / it.v >= 1.5 && f.bigSet.v / it.v <= 400).map(it => ({ id: "set|" + it.s, t: `Your biggest single set (${nm(f.bigSet.x)}, ${fmtKg(f.bigSet.w)} kg × ${f.bigSet.r}) moved ${cnt(f.bigSet.v / it.v, it)}.` }))),
    () => { const h = f.ton * 0.5 / f.bw; return pick(EQH.map(it => ({ id: "climb|" + it.n, n: h / it.v, it })).filter(c => c.n >= 0.15 && c.n <= 60).map(c => ({ id: c.id, t: `The work you did would carry you up ${nfmt(h)} m. That is ${frac(c.n)} ${c.it.n}.` }))); },
    () => { const J = f.ton * 0.5 * 9.81; return pick(EQE.map(it => ({ it, n: J / it.v })).filter(c => c.n >= 0.5 && c.n <= 5000).map(c => ({ id: "j|" + c.it.s, t: `Pure lifting work: ${nfmt(J / 1000)} kJ. Enough for ${cnt(c.n, c.it)}.` }))); },
    () => { const m = f.reps * 0.6; return pick(EQL.map(it => ({ it, n: m / it.v })).filter(c => c.n >= 0.3 && c.n <= 50).map(c => ({ id: "rom|" + c.it.n, t: `${f.reps} reps. Lay every rep's path end to end and you cover ${nfmt(m)} m: ${frac(c.n)} ${c.it.n}.` }))); },
    () => f.fail && pick([{ id: "fail|" + key, t: `You took ${nm(f.fail.x)} to failure: ${f.fail.r} reps at ${fmtKg(f.fail.w)} kg. That set taught the coach the most.` }]),
    () => f.parts && pick([{ id: "part|" + key, t: `${f.parts} extra partial rep${f.parts > 1 ? "s" : ""} squeezed out past the clean ones.` }]),
    () => f.prs.length && pick([{ id: "pr|" + key, t: `${f.prs.map(nm).join(" and ")}: better than every earlier session.` }])
  ];
  // order: tonnage first, then one "moment" from the session, then one more comparison
  const order = [0, ...[6, 8, 7, 1, 2].sort(() => rnd() - .5), ...[3, 4, 5].sort(() => rnd() - .5)];
  for (const k of order) { if (out.length >= 3) break; const c = tries[k](); if (c) { out.push(c.t); seen.add(c.id); } }
  if (!out.length) out.push(`You moved ${nfmt(f.ton / 1000)} tonnes today. You have seen every comparison we have. New ones come with updates.`);
  ls.set("gl.eq.seen", [...seen]); map[key] = out; ls.set("gl.eq.map", map);
  return out;
}

/* ================= SHARE CARDS (drawn on a canvas, shared as a PNG) ================= */
async function shareCard(kind) {
  try { await document.fonts.ready; } catch (_) {}
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const A = getComputedStyle(document.documentElement), ac = A.getPropertyValue("--orange").trim() || "#FF5A1F", cy = A.getPropertyValue("--cyan").trim() || "#19D3DA", pk = A.getPropertyValue("--pink").trim() || "#FF2E7E";
  g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H);
  g.fillStyle = ac; g.fillRect(W - 110, 0, 110, 150); g.fillStyle = cy; g.fillRect(W - 150, 120, 30, 30); 
  const T = (t, x, y, font, col = "#ECE8DF", al = "left") => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(t, x, y); };
  const wrap = (t, x, y, maxW, lh, font, col) => { g.font = font; g.fillStyle = col; g.textAlign = "left"; let line = ""; for (const w of t.split(" ")) { const tt = line ? line + " " + w : w; if (g.measureText(tt).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = tt; } if (line) g.fillText(line, x, y); return y + lh; };
  const body = (S, x0, y0, sc, front) => { const B = BODY(), col = gr => { const q = S && S.groups.find(v => v.g === gr && v.score != null); return q ? tierOf(q.score).color : "#2A2926"; };
    for (const [v, dx] of front ? [["front", 10]] : [["front", 10], ["back", 232]]) for (const mir of [false, true]) {
      g.save(); g.translate(x0 + dx * sc, y0); g.scale(sc, sc); if (mir) { g.translate(200, 0); g.scale(-1, 1); }
      if (!mir) { g.fillStyle = "#3A3833"; g.fill(new Path2D(B.sil)); g.beginPath(); g.ellipse(100, 28, 14, 18, 0, 0, 7); g.fill(); }
      const sh = g.createLinearGradient(0, 0, 200, 440); sh.addColorStop(0, "rgba(255,255,255,.3)"); sh.addColorStop(.45, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.2)");
      const mus = [...B[v], ...(v === "back" && !mir ? [["Traps", B.traps]] : [])];
      for (const [gr, d] of mus) { const p = new Path2D(d); g.fillStyle = col(gr); g.fill(p); g.fillStyle = sh; g.fill(p); g.lineWidth = 1.3; g.strokeStyle = "#0E0E0E"; g.stroke(p); }
      g.restore(); } };
  T("GN TRAINING LOG", 70, 110, "700 30px 'Space Mono', monospace", pk);
  if (kind === "session") {
    const rs = dayRows(week, day), f = sessionFacts(rs), eq = equivalents(rs, "s|" + sessKey()), nm = (week === 0 ? INTRO[day][1] : (sessNames[day] || day)).split(/[:\-–]/)[0].trim();
    T(nm.toUpperCase(), 70, 200, "400 64px 'Dela Gothic One', sans-serif");
    T((week === 0 ? "Intro" : "Week " + week) + " · " + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), 70, 250, "600 30px Inter, sans-serif", "#9D978C");
    T(nfmt(f.ton / 1000), 70, 470, "400 220px 'Dela Gothic One', sans-serif", ac); T("TONNES MOVED", 76, 530, "700 30px 'Space Mono', monospace", cy);
    const done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0);
    T(String(done), 70, 680, "400 96px 'Dela Gothic One', sans-serif"); T("SETS", 76, 725, "700 26px 'Space Mono', monospace", "#9D978C");
    T(String(f.reps), 400, 680, "400 96px 'Dela Gothic One', sans-serif"); T("REPS", 406, 725, "700 26px 'Space Mono', monospace", "#9D978C");
    T(String(f.prs.length), 720, 680, "400 96px 'Dela Gothic One', sans-serif", f.prs.length ? pk : "#ECE8DF"); T("NEW BESTS", 726, 725, "700 26px 'Space Mono', monospace", "#9D978C");
    let y = 830; for (const line of eq.slice(0, 3)) { g.fillStyle = ac; g.fillRect(70, y - 30, 10, 36); y = wrap(line, 100, y, W - 180, 44, "600 34px Inter, sans-serif", "#ECE8DF") + 26; }
  } else if (kind === "strength") {
    const S = strength(sWin), t = tierOf(S.overall);
    T("STRENGTH SCORE", 70, 190, "700 30px 'Space Mono', monospace", "#9D978C");
    T(t.label.toUpperCase(), 70, 270, "400 50px 'Dela Gothic One', sans-serif", t.color);
    T(String(Math.round(S.overall)), W - 70, 340, "400 110px 'Dela Gothic One', sans-serif", "#ECE8DF", "right"); T("OF 100", W - 70, 380, "700 22px 'Space Mono', monospace", "#9D978C", "right");
    body(S, 92, 370, 1.98, false);
    g.font = "700 22px 'Space Mono', monospace"; TIERS.forEach((tr, i) => { const x = 110 + (i % 3) * 300, y = 1265 + Math.floor(i / 3) * 40; g.fillStyle = tr[2]; g.fillRect(x, y - 18, 20, 20); g.fillStyle = "#ECE8DF"; g.textAlign = "left"; g.fillText(tr[0].toUpperCase(), x + 30, y); });
  } else {
    const A0 = strength("start"), B0 = strength("now"), ta = tierOf(A0.overall ?? 0), tb = tierOf(B0.overall ?? 0);
    T("DAY 1", 230, 210, "400 54px 'Dela Gothic One', sans-serif", "#ECE8DF", "center"); T("NOW", 850, 210, "400 54px 'Dela Gothic One', sans-serif", "#ECE8DF", "center");
    body(A0, 20, 240, 1.95, true); body(B0, 640, 240, 1.95, true);
    T("›", 540, 700, "400 140px 'Dela Gothic One', sans-serif", ac, "center");
    T(ta.label.toUpperCase(), 230, 1170, "400 38px 'Dela Gothic One', sans-serif", ta.color, "center"); T(tb.label.toUpperCase(), 850, 1170, "400 38px 'Dela Gothic One', sans-serif", tb.color, "center");
    T(String(Math.round(A0.overall ?? 0)), 230, 1250, "400 64px 'Dela Gothic One', sans-serif", "#ECE8DF", "center"); T(String(Math.round(B0.overall ?? 0)), 850, 1250, "400 64px 'Dela Gothic One', sans-serif", "#ECE8DF", "center");
  }
  const blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "gn-" + kind + ".png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  let el = $("sharecard"); if (!el) { el = document.createElement("div"); el.id = "sharecard"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="shareclose" aria-label="Close">✕</button><h2>Share card</h2><span></span></div><div class="sheetbody"><img class="shareimg" alt="Share card" src="${c.toDataURL("image/png")}"><p class="hint" style="text-align:center">Press and hold the picture to save or share it.</p></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-act=shareclose]")) $("sharecard")?.classList.remove("on"); if (ev.target.closest("[data-act=shareSession]")) shareCard("session"); });

/* ================= MEASUREMENTS (Tape tab: 3 readings per site, every 2 weeks) ================= */
const TAPE0 = 5;
const tapeRows = () => (D.tape || []).map((v, i) => ({ r: TAPE0 + i, week: num(v[0]), date: v[1] || "", site: v[2] || "", rd: [v[3], v[4], v[5]].map(num), mean: num(v[6]) })).filter(t => t.site && t.week != null);
const tMean = t => { const a = t.rd.filter(v => v != null); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
function tapeCard() {
  const T = tapeRows(); if (!T.length) return "";
  const sites = [...new Set(T.map(t => t.site))], done = T.filter(t => tMean(t) != null);
  const first = s => done.filter(t => t.site === s).sort((a, b) => a.week - b.week)[0], last = s => done.filter(t => t.site === s).sort((a, b) => b.week - a.week)[0];
  return `<section class="card"><div class="ch"><div><h2>Measurements</h2><div class="sub">3 readings per site, every 2 weeks. Mean shown.</div></div><button type="button" class="btn" data-act="tape">Measure</button></div>
    ${done.length ? `<table class="t"><tr><th>Site</th><th style="text-align:right">First</th><th style="text-align:right">Latest</th><th style="text-align:right">Change</th></tr>${sites.map(s => { const a = first(s), b = last(s); if (!b) return ""; const d = tMean(b) - tMean(a);
      return `<tr><td>${esc(s)}</td><td class="n">${fmtKg(tMean(a))}</td><td class="n">${fmtKg(tMean(b))}</td><td class="n ${d > 0.05 ? "up" : d < -0.05 ? "down" : ""}">${a === b ? "–" : (d >= 0 ? "+" : "") + fmtKg(d)}</td></tr>`; }).join("")}</table>` : `<p class="sub">No readings yet. Tap Measure in the morning before food.</p>`}</section>`;
}
let tapeWeek = null;
function openTape() {
  const T = tapeRows(), weeks = [...new Set(T.map(t => t.week))].sort((a, b) => a - b);
  const cur = planFor(today0()), cw = cur ? cur.week : 0;
  if (tapeWeek == null) tapeWeek = weeks.filter(w => w <= cw).pop() ?? weeks[0];
  let el = $("tapesheet"); if (!el) { el = document.createElement("div"); el.id = "tapesheet"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="tapeclose" aria-label="Close">✕</button><h2>Measurements</h2><span></span></div><div class="sheetbody">
    <section class="card"><label class="sub">Checkpoint</label><div class="chips" data-tapew>${weeks.map(w => `<button type="button" data-v="${w}" class="${w === tapeWeek ? "on" : ""}">${w === 0 ? "Start" : "Wk " + w}</button>`).join("")}</div>
    <p class="hint">Same tape, same marks, relaxed unless it says flexed. Enter up to 3 readings in cm.</p>
    ${T.filter(t => t.week === tapeWeek).map(t => `<div class="tape" data-tr="${t.r}"><b>${esc(t.site)}</b>${t.rd.map((v, k) => `<input inputmode="decimal" aria-label="${esc(t.site)} reading ${k + 1}" value="${v ?? ""}" data-k="${k}">`).join("")}<span class="tm">${tMean(t) != null ? fmtKg(tMean(t)) : ""}</span></div>`).join("")}
    <button type="button" class="btn full" data-act="tapesave" style="margin-top:12px">Save</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=tape],[data-act=tapeclose],[data-act=tapesave],[data-tapew] button"); if (!b) return;
  if (b.closest("[data-tapew]")) { saveTapeLocal(); tapeWeek = +b.dataset.v; openTape(); return; }
  if (b.dataset.act === "tape") openTape();
  if (b.dataset.act === "tapeclose") $("tapesheet")?.classList.remove("on");
  if (b.dataset.act === "tapesave") { const data = saveTapeLocal(); if (data.length) enqueue(data); $("tapesheet")?.classList.remove("on"); if (route === "progress") render(); }
});
document.addEventListener("input", ev => { const row = ev.target.closest(".tape"); if (!row) return; const v = [...row.querySelectorAll("input")].map(i => num(i.value)).filter(x => x != null); row.querySelector(".tm").textContent = v.length ? fmtKg(v.reduce((a, c) => a + c, 0) / v.length) : ""; });
function saveTapeLocal() {
  const data = [], iso = new Date().toISOString().slice(0, 10);
  document.querySelectorAll("#tapesheet .tape").forEach(row => {
    const r = +row.dataset.tr, vals = [...row.querySelectorAll("input")].map(i => i.value.trim()), v = D.tape[r - TAPE0] || (D.tape[r - TAPE0] = []);
    while (v.length < 8) v.push("");
    if (vals.join("") === [v[3], v[4], v[5]].map(x => x ?? "").join("")) return;
    v[3] = vals[0]; v[4] = vals[1]; v[5] = vals[2]; if (!v[1] && vals.some(Boolean)) v[1] = iso;
    data.push({ range: `Tape!B${r}:F${r}`, values: [[v[1], ...vals]] });
  });
  ls.set("gl.cache", D); return data;
}

/* ================= HEALTH TRENDS (last 14 days against the 14 before) ================= */
function healthCard() {
  const t = dailyIndexFor(today0()), last = Math.min(t, D.daily.length - 1);
  const avg = (col, a, b) => { const v = []; for (let i = Math.max(0, a); i <= Math.min(b, D.daily.length - 1); i++) { const x = num(dval(i, col)); if (x != null) v.push(col === "AC" ? (hoursIn(dval(i, col)) || x) : x); } return v.length >= 3 ? v.reduce((p, q) => p + q, 0) / v.length : null; };
  const M = [["Sleep", "AC", "h", 1, 1], ["HRV", "U", "ms", 0, 1], ["Resting HR", "V", "bpm", 0, -1], ["Recovery", "T", "%", 0, 1], ["Steps", "AX", "", 0, 1]];
  const rowsH = M.map(([l, c, u, dec, good]) => { const now = avg(c, last - 13, last), prev = avg(c, last - 27, last - 14), series = []; for (let i = Math.max(0, last - 27); i <= last; i++) series.push(num(dval(i, c)));
    const d = now != null && prev != null ? now - prev : null, pct = d != null && prev ? d / prev : 0, cls = d == null || Math.abs(pct) < 0.03 ? "" : (d * good > 0 ? "up" : "down");
    return { l, c, now, d, pct, cls, html: `<tr><td>${l}</td><td>${spark(series)}</td><td class="n">${now != null ? (dec ? now.toFixed(1) : Math.round(now).toLocaleString("en-GB")) + (u ? " " + u : "") : "–"}</td><td class="n ${cls}">${d == null ? "" : (d >= 0 ? "+" : "") + (dec ? d.toFixed(1) : Math.round(d))}</td></tr>` }; });
  const g = k => rowsH.find(r => r.c === k), tips = [];
  if (g("U").pct < -0.07 && g("V").d >= 2) tips.push("HRV down and resting heart rate up: recovery is behind. Keep RIR honest and protect sleep this week.");
  if (g("AC").now != null && g("AC").now < 7) tips.push("Sleep under 7 h on average. More sleep is the cheapest way to grow.");
  if (g("U").pct > 0.05 && g("V").d <= 0) tips.push("Recovery markers are trending the right way.");
  if (rowsH.every(r => r.now == null)) return "";
  return `<section class="card"><h2>Health trends</h2><div class="sub">Last 14 days against the 14 before.</div><table class="t">${rowsH.map(r => r.html).join("")}</table>${tips.map(t2 => `<div class="nexttip">${esc(t2)}</div>`).join("")}</section>`;
}

/* ================= VOICE BRAIN-DUMP: talk after a set, notes land on the right exercise ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function openVoice() {
  let el = $("voice"); if (!el) { el = document.createElement("div"); el.id = "voice"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="voiceclose" aria-label="Close">✕</button><h2>Voice note</h2><span></span></div><div class="sheetbody"><section class="card">
    <p class="sub">Say what you noticed: seat height, a tweak, how a set felt. Name the exercise and the note goes on it. It shows on that card next session.</p>
    ${SR ? `<button type="button" class="btn full mic" data-act="mic">● Start talking</button>` : `<p class="hint">Tap the microphone on the keyboard to dictate.</p>`}
    <textarea id="vtext" rows="6" placeholder="e.g. Pulldown seat on 4 felt better. Row: elbows wider next time."></textarea>
    <div id="vprev" class="vprev"></div><button type="button" class="btn full" data-act="voicesave" style="margin-top:10px">Save notes</button></section></div>`;
  requestAnimationFrame(() => { el.classList.add("on"); if (!SR) setTimeout(() => $("vtext")?.focus(), 350); });
}
const KW = { pulldown: ["pulldown", "pull down", "lat"], row: ["row", "rowing"], fly: ["fly", "flies", "pec"], curl: ["curl", "bicep", "biceps"], press: ["press"], extension: ["extension", "tricep", "triceps", "pushdown"], raise: ["lateral", "raise", "side delt"], squat: ["squat", "hack", "pendulum"], calf: ["calf", "calves"] };
function matchEx(sentence, rs) {
  const s = sentence.toLowerCase(); let best = null, bs = 0;
  for (const x of rs) { const words = x.plain.toLowerCase().replace(/[()\-]/g, " ").split(/\s+/).filter(w => w.length >= 4 && !/^(machine|cable|seated|single|standing|grip|close|wide|deg)$/.test(w));
    let sc = words.filter(w => s.includes(w)).length; for (const [k, syn] of Object.entries(KW)) if (x.plain.toLowerCase().includes(k) && syn.some(t => s.includes(t))) sc += 0.6;
    if (sc > bs) { bs = sc; best = x; } }
  return bs >= 0.6 ? best : null;
}
function voicePlan(text) {
  const rs = dayRows(week, day), out = new Map(); let lastX = null; const rest = [];
  for (const sn of text.split(/[.!?]+\s*|\n+/).map(t => t.trim()).filter(Boolean)) { const x = matchEx(sn, rs); if (x) out.set(x, [...(out.get(x) || []), sn]); else rest.push(sn); }
  return { out, rest };
}
let rec = null;
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=voice],[data-act=voiceclose],[data-act=voicesave],[data-act=mic]"); if (!b) return;
  const a = b.dataset.act;
  if (a === "voice") return openVoice();
  if (a === "voiceclose") { rec?.stop(); return $("voice")?.classList.remove("on"); }
  if (a === "mic") {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = "en-GB"; rec.continuous = true; rec.interimResults = false; const ta = $("vtext");
    rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) ta.value += (ta.value && !/\s$/.test(ta.value) ? ". " : "") + e.results[i][0].transcript.trim(); ta.dispatchEvent(new Event("input", { bubbles: true })); };
    rec.onend = () => { rec = null; b.textContent = "● Start talking"; b.classList.remove("on"); };
    rec.onerror = () => { $("vprev").innerHTML = `<span class="hint">The microphone is not available here. Use the keyboard microphone instead.</span>`; };
    try { rec.start(); b.textContent = "■ Stop"; b.classList.add("on"); } catch (_) { rec = null; }
    return;
  }
  if (a === "voicesave") {
    const { out, rest } = voicePlan($("vtext").value);
    for (const [x, ss] of out) { x.notes = [x.notes, "Voice: " + ss.join(". ")].filter(Boolean).join(" · "); writeLog(x, "flags"); }
    if (rest.length) { const i = dailyIndexFor(today0()); if (i >= 0 && i < D.daily.length) { const row = D.daily[i]; while (row.length <= colIdx("BK")) row.push(""); row[colIdx("BK")] = [row[colIdx("BK")], rest.join(". ")].filter(Boolean).join(" · "); enqueue([{ range: `Daily!BK${D0 + i}`, values: [[textSafe(row[colIdx("BK")])]] }]); } }
    rec?.stop(); $("voice")?.classList.remove("on"); render();
  }
});
document.addEventListener("input", ev => {
  if (ev.target.id !== "vtext") return;
  const { out, rest } = voicePlan(ev.target.value);
  $("vprev").innerHTML = [...[...out].map(([x, ss]) => `<div><b>${esc(nice(shortName(x)))}</b> ${esc(ss.join(" "))}</div>`), ...(rest.length ? [`<div><b>Day notes</b> ${esc(rest.join(" "))}</div>`] : [])].join("");
});
// on the card: what you said last time
function lastVoice(x) { const p = sessionsOf(x)[0], m = p ? [...(p.notes || "").matchAll(/Voice: ([^·]*)/g)].map(v => v[1].trim()) : []; return m.length ? `<div class="vlast"><b>You said last time</b> ${esc(m.join(". "))}</div>` : ""; }

/* ================= COLOUR THEMES (brand-safe pairs) ================= */
const ACCENTS = { nut: ["Nut", "#FF5A1F", "#19D3DA", "#FF2E7E"], neon: ["Neon", "#FF2E7E", "#B8F03A", "#19D3DA"], ice: ["Ice", "#19D3DA", "#FF5A1F", "#FF2E7E"], gold: ["Gold", "#FFC83D", "#FF2E7E", "#19D3DA"], lime: ["Lime", "#B8F03A", "#FF2E7E", "#FF5A1F"] };
const SKINS = { nut: ["Nut", "Streetwear"], sugar: ["Sugar", "Sweet and pink"], raven: ["Raven", "Goth"], amp: ["Amp", "Rock"], rodeo: ["Rodeo", "Western"], daisy: ["Daisy", "70s hippie"], flannel: ["Flannel", "Grunge"], varsity: ["Varsity", "Preppy"], arcade: ["Arcade", "8-bit gamer"] };
function applyAccent() {
  const sk = SKINS[settings.skin] ? settings.skin : "nut", R = document.documentElement;
  if (sk === "nut") delete R.dataset.skin; else R.dataset.skin = sk;
  if (sk !== "nut") { ["--orange", "--red", "--cyan", "--pink"].forEach(p => R.style.removeProperty(p)); requestAnimationFrame(() => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.body).backgroundColor || "#0E0E0E")); return; }
  const a = ACCENTS[settings.accent] || ACCENTS.nut, r = document.documentElement.style;
  r.setProperty("--orange", a[1]); r.setProperty("--red", a[1]); r.setProperty("--cyan", a[2]); r.setProperty("--pink", a[3]);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#0E0E0E");
}
const themeRow = () => `<div class="f wide"><label>Theme<span class="u">Changes the whole feel: background, panels, buttons, fonts, rank badges and celebrations. Every theme has a light and a dark version (set below).</span></label><div class="themes">${Object.entries(SKINS).map(([k, [n, d]]) => `<button type="button" class="thtile th-${k} ${(settings.skin || "nut") === k ? "on" : ""}" data-skinv="${k}" aria-label="${n} theme"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span><span class="thname">${n}</span><span class="thsub">${d}</span></button>`).join("")}</div></div>${(settings.skin || "nut") === "nut" ? accentRow() : ""}`;
document.addEventListener("click", ev => { const b = ev.target.closest("[data-skinv]"); if (!b) return; settings.skin = b.dataset.skinv; saveSettings(); applyTheme(); render(); celebrate(document.querySelector(".thtile.on") || b, 18); });
const accentRow = () => `<div class="f wide"><label>Colours<span class="u">Accent pairs for the Nut theme. Also used on your share cards.</span></label><div class="swatches" data-set="accent">${Object.entries(ACCENTS).map(([k, a]) => `<button type="button" data-v="${k}" class="${(settings.accent || "nut") === k ? "on" : ""}" aria-label="${a[0]}"><i style="background:${a[1]}"></i><i style="background:${a[2]}"></i><i style="background:${a[3]}"></i><span>${a[0]}</span></button>`).join("")}</div></div>`;

/* ================= EDIT YOUR PLAN (Program tab) ================= */
function openPlanEdit(code, plain) {
  const i = (D.prog || []).findIndex(v => v && v[0] === code && v[16] === plain); if (i < 0) return;
  const v = D.prog[i]; while (v.length < 17) v.push("");
  let el = $("planedit"); if (!el) { el = document.createElement("div"); el.id = "planedit"; el.className = "sheet"; document.body.append(el); }
  const st = (k, l) => `<label class="pe"><span>${l}</span><span class="row"><button class="step" type="button" data-pe="${k}" data-d="-1">−</button><input inputmode="numeric" data-pk="${k}" value="${esc(v[k])}"><button class="step" type="button" data-pe="${k}" data-d="1">+</button></span></label>`;
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="peclose" aria-label="Close">✕</button><h2>${esc(nice(plain))}</h2><span></span></div><div class="sheetbody" data-pi="${i}">
    <section class="card"><h2>Sets per block</h2><p class="sub">Your Sunday review still adds or cuts on top of this.</p><div class="pegrid">${st(6, "Wk 1–2")}${st(7, "Wk 3–4")}${st(8, "Wk 5–6")}${st(9, "Wk 7–8")}${st(10, "Deload")}</div></section>
    <section class="card"><div class="pegrid2"><label class="pe"><span>Reps</span><input data-pk="11" value="${esc(v[11])}" placeholder="8-12"></label><label class="pe"><span>RIR</span><input data-pk="12" value="${esc(v[12])}" placeholder="1-2"></label><label class="pe"><span>Rest</span><input data-pk="13" value="${esc(v[13])}" placeholder="2 min"></label></div>
      <label class="pe wide"><span>Cue</span><textarea data-pk="14" rows="3">${esc(v[14])}</textarea></label>
      <p class="hint">Reps and RIR change from this week on. Logged sessions stay as they are.</p>
      <button type="button" class="btn full" data-act="pesave">Save to plan</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-pedit],[data-pe],[data-act=peclose],[data-act=pesave]"); if (!b) return;
  if (b.dataset.pedit) { const [c, p] = b.dataset.pedit.split("|"); return openPlanEdit(c, p); }
  if (b.dataset.pe) { const inp = b.closest(".pe").querySelector("input"); inp.value = Math.max(0, Math.min(8, (parseInt(inp.value) || 0) + +b.dataset.d)); return; }
  if (b.dataset.act === "peclose") return $("planedit")?.classList.remove("on");
  if (b.dataset.act === "pesave") {
    const body = b.closest("[data-pi]"), i = +body.dataset.pi, v = D.prog[i], old = [v[11], v[12]];
    body.querySelectorAll("[data-pk]").forEach(inp => v[+inp.dataset.pk] = inp.value.trim());
    const data = [{ range: `Program!G${5 + i}:O${5 + i}`, values: [v.slice(6, 15).map(x => textSafe(String(x)))] }];
    if (old[0] !== v[11] || old[1] !== v[12]) {
      const cur = planFor(today0()), cw = cur ? cur.week : 0, name = stripTags(v[3]);
      for (const x of rows) if (x.day === v[0] && x.orig === name && x.week >= Math.max(1, cw) && !loggedSets(x)) { x.reps = v[11]; x.rir = v[12]; const L = D.log[x.r - 5]; if (L) { L[4] = v[11]; L[5] = v[12]; } data.push({ range: `Log!E${x.r}:F${x.r}`, values: [[textSafe(v[11]), textSafe(v[12])]] }); }
    }
    if (prog[v[16]]) { prog[v[16]].rest = v[13]; prog[v[16]].cue = v[14]; }
    ls.set("gl.cache", D); $("planedit")?.classList.remove("on"); render();
    if (await enqueue(data)) refresh(false);
  }
});

/* ================= iPhone SHORTCUT "+1 set" =================
   A Shortcut opens …/gym-log/#quick. That logs the next set of today's current exercise with the same load,
   reps and RIR as your last set (or the coach's target for set 1), then shows Train so you can fix it. */
const QUICK_URL = (CFG.redirectUri || location.origin + location.pathname) + "#quick";
function quickLog() {
  const p = planFor(today0()); ls.del("gl.quick");
  if (!p || !p.code) return quickMsg("No session planned today.");
  week = p.week; day = p.code;
  const rs = dayRows(week, day), x = rs.find(y => loggedSets(y) < y.sets); if (!x) return quickMsg("Every set today is already logged.");
  const k = x.s.findIndex(z => z.reps === ""), prev = [...x.s].reverse().find(z => z.reps !== ""), co = coach(x);
  const load = prev ? (prev.load || x.load) : (co.load != null ? fmtKg(co.load) : x.load), reps = prev ? prev.reps : String(co.reps), rir = prev ? prev.rir : String(Math.round(co.t));
  if (!load || !reps) return quickMsg("Log the first set of " + nice(shortName(x)) + " on the card. The shortcut copies it after that.");
  if (!x.load) x.load = load;
  x.s[k] = { reps, rir, load, part: "", split: prev ? prev.split || "" : "" };
  stampSession(); markSessionDone(); writeLog(x, "sets");
  curEx = rs.indexOf(x); ls.set("gl.ui", { week, day, ex: curEx });
  quickMsg(`Logged set ${k + 1} of ${nice(shortName(x))}: ${load} kg × ${reps}, RIR ${rir}. Wrong? Change it on the card.`, true);
}
function quickMsg(t, ok) { $("banner").dataset.kind = "quick"; $("banner").innerHTML = `<div class="msg ${ok ? "" : "warn"}">${esc(t)} <button type="button" data-act="quickok">OK</button></div>`; setTimeout(() => { if ($("banner").dataset.kind === "quick") { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; } }, 9000); }
document.addEventListener("click", ev => { if (ev.target.closest("[data-act=quickok]")) { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; } });
const shortcutRow = () => `<div class="f wide"><label>iPhone Shortcut: +1 set<span class="u">Shortcuts app → + → Add action "Open URLs" → paste the link → name it "+1 set". Add it to the Home Screen, or to Settings → Accessibility → Touch → Back Tap. It logs the next set like your last one. It opens in Safari, so sign in there once.</span></label><div class="row"><input readonly value="${esc(QUICK_URL)}" class="txt" id="qurl"><button type="button" class="btn alt" data-act="copyq">Copy</button></div></div>`;
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=copyq]"); if (!b) return; navigator.clipboard?.writeText(QUICK_URL).then(() => { b.textContent = "Copied"; }).catch(() => { $("qurl").select(); }); });

/* ================= PROGRESS PHOTOS in your own Google Drive (drive.file: the app sees only files it made) ================= */
const DRIVE = "https://www.googleapis.com/auth/drive.file";
async function gfetch(url, opt = {}) {
  const t = token(20); if (!t) throw { code: "auth" };
  const r = await fetch(url, { ...opt, headers: { Authorization: "Bearer " + t, ...(opt.headers || {}) } });
  if (r.status === 401 || r.status === 403) throw { code: "auth" };
  if (!r.ok) throw { code: "http", msg: "Drive: HTTP " + r.status };
  return r;
}
async function photoFolder() {
  let id = ls.get("gl.pfolder"); if (id) return id;
  const q = encodeURIComponent("appProperties has { key='gn' and value='folder' } and trashed=false");
  const j = await (await gfetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`)).json();
  id = j.files?.[0]?.id;
  if (!id) id = (await (await gfetch("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "GN Training photos", mimeType: "application/vnd.google-apps.folder", appProperties: { gn: "folder" } }) })).json()).id;
  ls.set("gl.pfolder", id); return id;
}
async function shrink(file) {   // max 1600 px, JPEG; drawing to a canvas also drops the photo's location data
  const img = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
}
async function uploadPhoto(file, pose) {
  const parent = await photoFolder(), blob = await shrink(file), date = new Date().toISOString().slice(0, 10), w = (planFor(today0()) || {}).week ?? "";
  const meta = { name: `GN ${date} ${pose}.jpg`, parents: [parent], appProperties: { gn: "photo", pose, date, week: String(w) } };
  const fd = new FormData(); fd.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" })); fd.append("file", blob);
  await gfetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", body: fd });
}
async function listPhotos() {
  const q = encodeURIComponent("appProperties has { key='gn' and value='photo' } and trashed=false");
  const j = await (await gfetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime&pageSize=200&fields=files(id,appProperties,createdTime)`)).json();
  return j.files || [];
}
const photoURL = {};
async function photoSrc(id) { if (photoURL[id]) return photoURL[id]; const b = await (await gfetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).blob(); return (photoURL[id] = URL.createObjectURL(b)); }
let ppose = "front";
function photoCard() {
  if (!settings.drive) return `<section class="card"><h2>Progress photos</h2><p class="sub">Photos go to a "GN Training photos" folder in your own Google Drive. The app can only see files it made, nothing else in your Drive.</p><button type="button" class="btn full" data-act="pconnect">Connect Google Drive</button></section>`;
  return `<section class="card"><div class="ch"><div><h2>Progress photos</h2><div class="sub">Same light, same spot, morning. Saved to your Google Drive.</div></div></div>
    <div class="chips eq" style="--n:3" data-ppose>${["front", "side", "back"].map(p => `<button type="button" data-v="${p}" class="${ppose === p ? "on" : ""}">${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}</div>
    <div class="pcmp" id="pcmp"><div class="sk" style="height:220px"></div></div>
    <label class="btn full pbtn">Add ${ppose} photo<input type="file" accept="image/*" id="pfile" hidden></label></section>`;
}
async function drawPhotos() {
  const el = $("pcmp"); if (!el) return;
  try {
    const all = (await listPhotos()).filter(f => f.appProperties?.pose === ppose);
    if (!all.length) { el.innerHTML = `<p class="sub">No ${ppose} photo yet.</p>`; return; }
    const a = all[0], b = all[all.length - 1], lab = f => f.appProperties.date + (f.appProperties.week !== "" ? " · wk " + f.appProperties.week : "");
    el.innerHTML = `<figure><img data-pid="${a.id}" alt="First ${ppose} photo"><figcaption>${esc(lab(a))}</figcaption></figure>${b !== a ? `<figure><img data-pid="${b.id}" alt="Latest ${ppose} photo"><figcaption>${esc(lab(b))}</figcaption></figure>` : ""}`;
    for (const img of el.querySelectorAll("img")) img.src = await photoSrc(img.dataset.pid);
  } catch (e) { el.innerHTML = e.code === "auth" ? `<p class="sub">Drive needs permission again.</p><button type="button" class="btn alt" data-act="pconnect">Reconnect Drive</button>` : `<p class="sub">${esc(e.msg || "Could not load photos.")}</p>`; }
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=pconnect],[data-ppose] button"); if (!b) return;
  if (b.dataset.act === "pconnect") { settings.drive = true; saveSettings(); signIn(false); return; }
  ppose = b.dataset.v; render();
});
document.addEventListener("change", async ev => {
  if (ev.target.id !== "pfile" || !ev.target.files[0]) return;
  const l = ev.target.closest("label"); l.firstChild.textContent = "Uploading…";
  try { await uploadPhoto(ev.target.files[0], ppose); l.firstChild.textContent = "Saved"; drawPhotos(); }
  catch (e) { l.firstChild.textContent = e.code === "auth" ? "Reconnect Drive first" : "Upload failed. Try again"; }
});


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
    <div class="calgrid"><span></span><span>Pin kg</span><span>Scale kg</span>
      <b>Light</b><input inputmode="decimal" id="calP1" placeholder="e.g. 30"><input inputmode="decimal" id="calS1" placeholder="reading">
      <b>Heavy</b><input inputmode="decimal" id="calP2" placeholder="e.g. 93"><input inputmode="decimal" id="calS2" placeholder="reading"></div>
    <div id="calOut" class="nexttip">Enter at least one pin and reading.</div>
    <button type="button" class="btn full" data-act="calsave" style="margin-top:12px">Save</button>
    ${mp.cal === "scale" ? `<button type="button" class="btn alt full" data-act="calclear" style="margin-top:10px">Clear the measurement</button>` : ""}</section></div>`;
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
function saveMach(n, vals) {
  let i = machRow(n); D.mach = D.mach || [];
  if (i < 0) { i = D.mach.findIndex(v => !v || !v[0]); if (i < 0) i = D.mach.length; D.mach[i] = [n, 1, "", "", "", "", ""]; }
  const row = D.mach[i]; while (row.length < 9) row.push(""); Object.assign(row, vals); ls.set("gl.cache", D);
  enqueue([{ range: `Machines!A${i + 2}:I${i + 2}`, values: [row.slice(0, 9).map(v => textSafe(String(v ?? "")))] }]);
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-cal],[data-act=calclose],[data-act=calsave],[data-act=calclear]"); if (!b) return;
  if (b.dataset.cal) { ev.stopPropagation(); return openCal(b.dataset.cal); }
  const n = b.closest("[data-calfor]")?.dataset.calfor;
  if (b.dataset.act === "calclose") return $("calsheet")?.classList.remove("on");
  if (b.dataset.act === "calclear") { saveMach(n, { 1: 1, 2: "", 7: "" }); }
  if (b.dataset.act === "calsave") { const f = calFit(); if (!f || f.bad) { $("calOut").textContent = "Enter a pin and a reading that fit."; return; } saveMach(n, { 1: f.ratio, 2: f.start || "", 7: "scale" }); }
  $("calsheet")?.classList.remove("on"); $("muscle")?.classList.remove("on"); render();
}, true);

/* ================= boot ================= */
// iOS ignores user-scalable=no for pinch; block the gesture events directly.
["gesturestart","gesturechange","gestureend"].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
// Double-tap zoom is off through touch-action: manipulation in app.css, so fast taps on + and ✓ still count.

function showSignIn(msg) {
  $("tabs").hidden = true; $("top").innerHTML = "";
  $("view").innerHTML = `<div class="splash"><div class="blocks" aria-hidden="true"><i style="right:-40px;top:3%;width:110px;height:150px;background:#FF5A1F"></i><i style="right:52px;top:calc(3% + 104px);width:36px;height:36px;background:#19D3DA"></i><i style="left:-20px;bottom:14%;width:70px;height:120px;background:#FF5A1F;opacity:.9"></i><i style="left:40px;bottom:8%;width:28px;height:28px;background:#FF2E7E"></i><i style="right:24px;bottom:22%;width:14px;height:90px;background:#ECE8DF"></i></div><img src="icons/lockup.svg" class="lockup" alt=""><div class="wordmark">GN Training Log<span class="k">BY GYM NUT</span></div>
    <p>${msg || "Sign in with the Google account that owns your training sheet."}</p>
    ${CFG.clientId ? `<button class="btn full" type="button" data-act="signin">Sign in with Google</button>` : `<div class="msg warn">Setup is not finished: the Google client ID is missing.</div>`}
    ${navigator.standalone === false && /iPhone|iPad/.test(navigator.userAgent) ? `<p class="hint">Tip: Share → Add to Home Screen to use it like an app.</p>` : ""}</div>`;
}
async function refresh(full) {
  try {
    await loadAll();
    if (document.activeElement && document.activeElement.matches("input,select,textarea")) return;  // do not re-render under the thumb
    render();
  } catch (e) {
    if (e.code === "auth") { if (!queue.length) signInBanner(); }
    else if (e.code === "offline") { if (!D) $("view").innerHTML = `<div class="empty">No signal and nothing saved on this phone yet.</div>`; }
    else { $("banner").innerHTML = `<div class="msg bad">Could not read the sheet: ${esc(e.msg || e.code)}<br><button type="button" data-act="reload">Try again</button></div>`; $("banner").dataset.kind = "err"; }
    if (full) render();
  }
}
function signInBanner() { $("banner").dataset.kind = "auth"; $("banner").innerHTML = `<div class="msg warn">Your Google sign-in ran out. <button type="button" data-act="reauth">Sign in again</button></div>`; }

async function boot() {
  applyTheme();
  handleRedirect();
  if ("serviceWorker" in navigator) {
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});
    // A new version took over: reload once so the new files show now, not on the next launch.
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadSW && !sessionStorage.getItem("gl.swr")) { sessionStorage.setItem("gl.swr", "1"); location.reload(); } });
  }
  if (!CFG.clientId) return showSignIn();
  const err = ls.get("gl.authErr");
  const signedBefore = ls.get("gl.signedIn", false);
  // Proactive silent refresh: a token with under 25 min left will not last a session.
  if (!token(25 * 60) && signedBefore && navigator.onLine && !(err && Date.now() - err.t < 60000)) { signIn(true); return; }
  if (!token() && !D) return showSignIn(err ? "Please sign in again." : undefined);
  $("tabs").hidden = false;
  digest(); go();
  if (!ls.get("gl.onboarded")) showOnboarding();
  if (token()) { fetchEmail(); await flush(); await refresh(false); }
  else signInBanner();
  if (Date.now() - ls.get("gl.quick", 0) < 120000) { quickLog(); render(); }
}
boot();
})();
