/* GN Training Log (Gym Nut) — single-user PWA. Data lives in the user's Google Sheet (Sheets API, OAuth implicit redirect flow). */
(() => {
"use strict";
const CFG = window.GYM_CONFIG || {};
const FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const REDIRECT = CFG.redirectUri || (location.origin + location.pathname.replace(/index\.html$/, "").replace(/\/?$/, "/"));
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nice = s => String(s ?? "").replace(/ deg\)/g, "°)").replace(/ - /g, " – ");
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".").replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : null; };
/* BS73 practice session: while PRACTICE is on, every write goes to an in-memory layer (PRAC) and nothing reaches the
   phone's storage or the sheet. Ending practice (or reloading the app) drops the layer, so the real data is untouched. */
let PRACTICE = false; const PRAC = new Map(), PRAC_KEEP = new Set(["gl.auth", "gl.signedIn", "gl.authErr", "gl.practiceAsked"]);
/* SC16: browsers give a site about 5 MB of localStorage. The sheet copy (gl.cache, with past blocks) can outgrow it, and a
   failed save used to pass with no sign, so offline use quietly stopped. Over 3.5 MB (or after one failed save) the copy
   moves to IndexedDB, which has far more room; boot() reads it from there before the first screen. */
const BIG_KEY = "gl.cache", BIG_MAX = 3.5e6;
const bigTooBig = v => { try { const t = JSON.stringify(v); if (t.length * 2 < BIG_MAX) { localStorage.setItem(BIG_KEY, t); return false; } } catch (_) {} return true; };
const bigDb = () => new Promise((ok, no) => { const r = indexedDB.open("gymnut", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
function bigPut(v) {
  try { localStorage.removeItem(BIG_KEY); localStorage.setItem("gl.cacheIdb", "1"); } catch (_) {}
  bigDb().then(db => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(v, BIG_KEY); }).catch(() => {});
}
const bigGet = () => bigDb().then(db => new Promise(ok => { const q = db.transaction("kv").objectStore("kv").get(BIG_KEY); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); })).catch(() => null);
const ls = {
  get(k, d) { if (PRACTICE && PRAC.has(k)) { const v = PRAC.get(k); return v === undefined ? d : JSON.parse(v); } try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { if (PRACTICE && !PRAC_KEEP.has(k)) { PRAC.set(k, JSON.stringify(v)); return; }
    if (k === BIG_KEY && localStorage.getItem("gl.cview")) return;   // SC19: a lifter's sheet seen in coach view is never kept on the coach's phone
    if (k === BIG_KEY) { try { if (localStorage.getItem("gl.cacheIdb") || bigTooBig(v)) bigPut(v); } catch (_) {} return; }
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { if (PRACTICE && !PRAC_KEEP.has(k)) { PRAC.set(k, undefined); return; } try { localStorage.removeItem(k); if (k === BIG_KEY && localStorage.getItem("gl.cacheIdb")) { localStorage.removeItem("gl.cacheIdb"); bigDb().then(db => db.transaction("kv", "readwrite").objectStore("kv").delete(BIG_KEY)).catch(() => {}); } } catch (_) {} }
};
const settings = Object.assign({ sheetId: CFG.sheetId || "", sound: true, haptics: true, name: "", height: "" }, ls.get("gl.settings", {}));
const saveSettings = () => { ls.set("gl.settings", settings); if (typeof gymSyncSoon === "function") gymSyncSoon(); if (typeof setSyncSoon === "function") setSyncSoon(); };
/* Trial users (friends): a phone that never used the owner's sheet picks its own sheet after sign-in. The app adds
   its tabs inside that file and leaves the user's own tabs alone (see sheet setup). "linked" = a phone that already
   used a sheet before this version (the owner's), kept as it is. */
if (!settings.sheetMode) {
  const st = ls.get("gl.settings", {});
  if (st.sheetId) { settings.sheetMode = "linked"; saveSettings(); } else settings.sheetId = "";
}

/* ---------------- auth ---------------- */
const AUTH = "gl.auth";
const token = (marginSec = 30) => { const a = ls.get(AUTH); return a && a.exp > Date.now() + marginSec * 1000 ? a.token : null; };
function signIn(silent) {
  if (!CFG.clientId) return;
  const st = { n: Math.random().toString(36).slice(2), route: location.hash && !/token=|error=/.test(location.hash) ? location.hash : "#today", silent: !!silent };
  ls.set("gl.authstate", st);
  const p = new URLSearchParams({ client_id: CFG.clientId, redirect_uri: REDIRECT, response_type: "token", scope: "openid email " + FILE_SCOPE, state: st.n });   // BS6: drive.file only; earlier broad grants are not asked to carry over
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

/* SC17: sign out also ends the access at Google (the token would stay valid for up to an hour). keepalive lets the
   request finish while the page changes. Offline: the token still runs out within the hour. */
function revokeToken() {
  const a = ls.get(AUTH, null), t = a && a.token; if (!t) return;
  try { fetch("https://oauth2.googleapis.com/revoke", { method: "POST", keepalive: true, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "token=" + encodeURIComponent(t) }).catch(() => {}); } catch (_) {}
}
/* SC5: on a shared or sold phone, sign out must not leave the last person's settings or unsent sets (they would go to
   the old sheet when the next person signs in). Unsent sets are sent first; if some still wait, the person is asked. */
async function signOutAll() {
  if (queue.length) { await flush().catch(() => false); }
  if (queue.length && !confirm(`${queue.length} change${queue.length === 1 ? " is" : "s are"} not in your sheet yet. Delete ${queue.length === 1 ? "it" : "them"} from this phone and sign out?`)) return;
  revokeToken();
  for (const k of Object.keys(localStorage)) if (k.startsWith("gl.")) localStorage.removeItem(k);
  try { indexedDB.deleteDatabase("gymnut"); } catch (_) {}
  location.hash = ""; location.reload();
}
/* BS95 (Kyle 17 Dec 22:11 ✅ with wiggle room): an old app on a second phone must not write in an old layout.
   LAYOUT_V goes up ONLY when a change moves or adds sheet columns or tabs; a normal update does not raise it.
   The newest app writes its LAYOUT_V into 'App settings'!E2. An older app that reads a higher number keeps writing until
   its session of today ends (or for 3 hours after its first set), then holds new changes and asks for an update. */
const LAYOUT_V = 1, LAYOUT_GRACE = 3 * 3600000;
let sheetLayoutV = 0;
function layoutLocked() {
  if (!(sheetLayoutV > LAYOUT_V)) return false;
  const m = (ls.get("gl.sess", {}) || {})[typeof sessKey === "function" ? sessKey() : ""];
  const live = m && m.start && Date.now() - m.start < LAYOUT_GRACE;   // a session already under way may finish
  return !live;
}
/* BS94 remote switches: switches.json on the site can turn one feature off on every phone at once, with no new version.
   If the file is missing or slow, the phone uses the last file it got; with none, every feature is on.
   Names: effects (pixel effects), settingsSync (App settings tab), practice, enjoy, sheetCheck, techTree, evidence (BS75 chips).
   To turn one off: put its name in "off" in switches.json and merge; to turn it on again, take it out. */
let SW_ON = ls.get("gl.switches", {}) || {};
const featOn = k => SW_ON[k] !== false;
function loadSwitches() {
  const ctl = window.AbortController ? new AbortController() : null; if (ctl) setTimeout(() => ctl.abort(), 2500);
  return fetch("switches.json?x=" + Date.now(), { cache: "no-store", signal: ctl && ctl.signal }).then(r => r.ok ? r.json() : null)
    .then(j => { if (j && typeof j === "object") { SW_ON = j.off ? Object.fromEntries(j.off.map(k => [k, false])) : {}; ls.set("gl.switches", SW_ON); } }).catch(() => {});
}
/* BS7 coach rules frozen per block (Kyle 17 Dec 22:11 ✅). A lifter cannot judge a block if the advice changes under it.
   COACH_V goes up with each change to the coach's advice. The block remembers the COACH_V it started with, and new advice
   is written as  if (ruleOn(N)) { new way } else { old way }  so a block that started before version N keeps the old way
   until the next block. A fix to a plain bug is not wrapped: it applies at once. */
const COACH_V = 1;
function blockRulesMark() {
  if (!start || !settings.sheetId) return; const m = ls.get("gl.blockRules", {}), k = settings.sheetId + "|" + isoOf(start);
  if (m[k] == null) { m[k] = COACH_V; ls.set("gl.blockRules", m); }
}
const blockRulesV = () => { if (!start) return COACH_V; const v = (ls.get("gl.blockRules", {}) || {})[settings.sheetId + "|" + isoOf(start)]; return v == null ? COACH_V : v; };
const ruleOn = v => blockRulesV() >= v;
/* ---------------- Sheets API ---------------- */
async function api(method, path, body, ms) {
  if (PRACTICE && method !== "GET") return {};   // practice: nothing reaches the sheet
  if (CV() && method !== "GET") return {};   // SC19 coach view: read-only
  if (method !== "GET") lastWrite = Date.now();   // SC15: a fresh write may not show in Drive's "modified" time yet
  const t = token(20);
  if (!t) throw { code: "auth" };
  let r;
  try {
    r = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(cvSid()) + path, {
      method, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: ms && window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined });
  } catch (_) { throw { code: "offline" }; }
  if (r.status === 401) { ls.del(AUTH); throw { code: "auth" }; }
  if (r.status === 403) { const j = await r.json().catch(() => ({})); if (/scope|insufficient/i.test(j?.error?.message || "")) throw { code: "auth" }; throw { code: "noaccess", status: 403, msg: j?.error?.message || "HTTP 403" }; }
  if (r.status === 404) { const j = await r.json().catch(() => ({})); throw { code: "noaccess", status: 404, msg: j?.error?.message || "HTTP 404" }; }   // BS6: not picked yet (or gone)
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw { code: "http", status: r.status, msg: j?.error?.message || ("HTTP " + r.status) }; }
  if ($("banner").dataset.kind === "auth") { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; }
  return r.json();
}
async function getRanges(ranges) {
  const q = ranges.map(r => "ranges=" + encodeURIComponent(r)).join("&");
  const j = await api("GET", "/values:batchGet?" + q + "&valueRenderOption=FORMATTED_VALUE");
  return (j.valueRanges || []).map(v => v.values || []);
}
/* SC19 coach view (Kyle 18 Dec, decisions page A with a change: 'Coach view Alex's sheet. This is all you need in the
   text (with full user name, a coach might have many Alex)'). A lifter shares their Google Sheet with the coach's Google
   account (Viewer is enough). The coach taps Me > Demos and coach > Open a lifter's sheet, picks it in Google's window,
   and the app shows that sheet read-only, with one bar on every tab: "Coach view · Alex Smith's sheet".
   Read-only means: no request that changes a sheet leaves the phone (api), nothing joins the write queue, the coach's own
   waiting writes stay waiting for their own sheet, and the lifter's App settings and Gyms tabs are not read into the coach's
   settings. The coach's own sheet, settings and backups are not touched. "Back to my sheet" loads the coach's sheet again. */
const CV = () => ls.get("gl.cview", null);
const cvMsg = m => { $("banner").dataset.kind = "cv"; $("banner").innerHTML = `<div class="msg warn">${esc(m)}</div>`; setTimeout(() => { if ($("banner").dataset.kind === "cv") { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; } }, 6000); };
const cvSid = () => (CV() && CV().id) || settings.sheetId;
const cvRow = () => `<div class="f" data-k="coach view lifter client sheet shared read only open"><label>Coach view<span class="u">Open a sheet a lifter shared with your Google account. You can read it but not change it.</span></label>${CV() ? `<button type="button" class="btn alt" data-act="cvexit">Back to my sheet</button>` : `<button type="button" class="btn alt" data-act="cvopen">Open a lifter's sheet</button>`}</div>`;
const cvBar = () => { const c = CV(); return c ? `<div class="cvbar" role="status"><span>Coach view · ${esc(c.who ? c.who + "'s sheet" : c.name || "a lifter's sheet")}</span><button type="button" class="btn alt" data-act="cvexit">Back to my sheet</button></div>` : ""; };
async function cvOpen() {
  let id = ""; try { id = await pickSheet([], "Pick the lifter's sheet", { shared: true }); } catch (e) { cvMsg(e.message || "Could not open that sheet."); return; }
  if (!id) return; if (id === settings.sheetId) { cvMsg("That is your own sheet."); return; }
  let j = {}; try { const r = await gfetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?fields=name,owners(displayName)"); j = await r.json(); } catch (_) {}
  const who = ((j.owners || [])[0] || {}).displayName || "";
  ls.set("gl.cview", { id, name: j.name || "", who, at: Date.now() });
  await cvReload();
}
async function cvExit() { ls.del("gl.cview"); await cvReload(); }
let cvKeep = null;   // the coach's own sheet copy, kept in memory while a lifter's sheet is open
async function cvReload() {
  if (CV() && !cvKeep) cvKeep = D;
  try { await loadAll(false); }
  catch (e) {
    if (CV()) { ls.del("gl.cview"); cvMsg("Could not open that sheet. Ask the lifter to share it with this Google account, then try again."); }
    if (!CV() && cvKeep) D = cvKeep;
  }
  if (!CV()) { cvKeep = null; if (queue.length) flush(); }
  document.documentElement.classList.toggle("cview", !!CV());
  location.hash = "#today"; render(); scrollTo(0, 0);
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=cvopen],[data-act=cvexit]"); if (!b) return; ev.stopImmediatePropagation();
  if (b.dataset.act === "cvopen") cvOpen(); else cvExit(); }, true);
const textSafe = v => (typeof v === "string" && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) ? "'" + v : v;

/* write queue: survives reloads and sign-in redirects */
let queue = ls.get("gl.queue", []);
let flushing = null;
function enqueue(data) { if (CV()) return Promise.resolve(true); if (PRACTICE) { pracTick("log"); return Promise.resolve(true); } queue.push({ data, t: Date.now() }); ls.set("gl.queue", queue); syncBadge(); return flush(); }
/* SC2: Google answers 429 (over quota) or 5xx (busy). Its limits page asks for a retry with growing waits:
   1, 2, 4 ... seconds plus up to 1 second at random, at most 64 seconds. Writes go to fixed cells, so a repeat is harmless. */
let retryN = 0, retryT = null;
const retryable = e => e && e.code === "http" && (e.status === 429 || e.status >= 500);
function retryLater(e) {
  if (!retryable(e) || retryT) return;
  const ms = Math.min(64000, 1000 * 2 ** Math.min(retryN++, 6) + Math.random() * 1000);
  retryT = setTimeout(() => { retryT = null; if (queue.length) flush(); }, ms);
}
function flush() {
  if (CV()) return Promise.resolve(false);   // SC19: the coach's own waiting writes wait until "Back to my sheet"
  if (flushing) return flushing.then(() => queue.length ? flush() : true);
  flushing = (async () => {
    if (layoutLocked()) { syncBadge({ code: "old" }); markPending(); return false; }
    while (queue.length) {
      try { await api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data: queue[0].data }, 20000); queue.shift(); ls.set("gl.queue", queue); markPending(); syncCount(); }
      catch (e) { syncBadge(e); markPending(); retryLater(e); return false; }
    }
    retryN = 0; syncBadge(); markPending(); return true;
  })().finally(() => { flushing = null; });
  return flushing;
}
/* Per-set state (1.47.0, roadmap item 1): a Train card whose sets are still in the write queue says "On this phone", and
   says "In your sheet" for a moment when they land. rowWaiting reads the queue, so it is right after a reload too. */
const rowWaiting = r => queue.some(q => (q.data || []).some(d => new RegExp("^Log![A-Z]+" + r + "(:|$)").test(d.range || "")));
const PEND_TXT = "On this phone. It goes to your sheet when the signal or sign-in is back.";
function markPending() {
  document.querySelectorAll(".card[data-i] .pendline").forEach(el => {
    const x = rows[+el.closest(".card").dataset.i]; if (!x) return; const w = rowWaiting(x.r), was = el.dataset.w === "1";
    if (w) { el.hidden = false; el.dataset.w = "1"; el.classList.remove("ok"); el.textContent = PEND_TXT; }
    else if (was) { el.dataset.w = ""; el.classList.add("ok"); flyHome(el); flapText(el, "In your sheet ✓"); setTimeout(() => { if (el.isConnected && el.dataset.w !== "1") el.hidden = true; }, 2500); }
  });
}
/* B5 (1.75.0): when the signal is back, each waiting set flies from its card into the sync banner, the banner count
   rolls down, and the banner says "All saved" for a moment before it goes */
function flyHome(from) {
  if (reduceMotion || !from || !from.animate || !from.offsetWidth) return;
  const b = $("banner"), tg = (b.dataset.kind === "sync" && b.firstElementChild) || $("top"); if (!tg) return;
  const a = from.getBoundingClientRect(), t = tg.getBoundingClientRect(), c = document.createElement("span");
  c.className = "flychip"; c.textContent = "1 set"; c.style.left = a.left + 12 + "px"; c.style.top = a.top + "px"; document.body.append(c);
  const dx = t.left + Math.min(t.width, 220) / 2 - a.left - 40, dy = t.top + t.height / 2 - a.top - 12;
  c.animate([{ transform: "none", opacity: 0 }, { transform: `translate(${dx * .45}px,${dy * .45 - 40}px) rotate(-12deg) scale(.95)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) rotate(18deg) scale(.25)`, opacity: 0 }],
    { duration: 620, easing: "cubic-bezier(.5,0,.6,1)" }).finished.finally(() => c.remove());
}
function syncCount() {
  const b = $("banner"), n = queue.length, el = b.dataset.kind === "sync" && b.querySelector(".msg b"); if (!el || !n) return;
  el.textContent = `${n} change${n > 1 ? "s" : ""} waiting`;
  if (!reduceMotion && el.animate) el.animate([{ transform: "translateY(-60%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.34,1.4,.5,1)" });
}
function syncBadge(err) {
  const n = queue.length, b = $("banner");
  if (!n && !err) { if (b.dataset.kind === "sync") {
      if (b.querySelector(".msg") && !b.querySelector(".msg.ok")) { b.innerHTML = `<div class="msg ok"><b>All saved ✓</b> Your sets are in your sheet.</div>`; const m = b.firstElementChild;
        if (!reduceMotion && m.animate) m.animate([{ transform: "scale(.96)" }, { transform: "scale(1.03)", offset: .5 }, { transform: "none" }], { duration: 360 });
        setTimeout(() => { if (!queue.length && b.dataset.kind === "sync") { b.innerHTML = ""; b.dataset.kind = ""; } }, 1600); }
      else if (!b.querySelector(".msg.ok")) { b.innerHTML = ""; b.dataset.kind = ""; } }
    return; }
  if (!n) return;
  b.dataset.kind = "sync";
  if (err?.code === "auth") {
    b.innerHTML = `<div class="msg warn"><b>${n} change${n > 1 ? "s" : ""} waiting.</b> Your Google sign-in ran out (it lasts 1 hour).<br><button type="button" data-act="reauth">Sign in again and save</button></div>`;
  } else if (err?.code === "old") {
    b.innerHTML = `<div class="msg warn"><b>${n} change${n > 1 ? "s" : ""} waiting.</b> A newer version of the app changed the layout of your sheet. Update the app to save them.<br><button type="button" data-act="appupdate">Update now</button></div>`;
  } else if (err?.code === "offline") {
    b.innerHTML = `<div class="msg warn"><b>${n} change${n > 1 ? "s" : ""} waiting</b> — no signal. They save when you are back online.<br><button type="button" data-act="flush">Try now</button></div>`;
  } else if (err) {
    b.innerHTML = `<div class="msg bad"><b>${n} change${n > 1 ? "s" : ""} not saved.</b> ${esc(err.msg || "Google Sheets refused the change.")}<br><button type="button" data-act="flush">Try again</button> <button type="button" data-act="drop">Skip this one change</button></div>`;
  }
}
addEventListener("online", () => flush());

/* ---------------- data ---------------- */
const REPS = ["I","K","M","O","Q"], RIRC = ["J","L","N","P","R"];
const INTRO = { I1: ["Thu","Intro 1: Upper"], I2: ["Fri","Intro 2: Lower"], I3: ["Sat","Intro 3: Upper"] };
const WD = { D1:"Mon", D2:"Tue", D3:"Wed", D4:"Thu", D5:"Fri", D6:"Sat" };
const D0 = 6, DLAST = 177, WR0 = 7, ADD0 = 399, ADDN = 700, LIB0 = 5, LIBN = 400;
const colIdx = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
let D = localStorage.getItem("gl.cview") ? null : ls.get("gl.cache", null);   // SC19: in coach view, start empty and read the lifter's sheet   // {log, prog, targets, daily, review, at}
let rows = [], hrows = [], prog = {}, sessNames = {}, start = null;

const stripTags = n => String(n || "").replace(/\s*\(SS-[A-Z]\)|\s*\[(LP|SH|DS|MR|RP|BFR)\]|\s*\(added\)/g, "").trim();
/* execution modifiers, written into the Log name as tags: (SS-A) superset, [LP] lengthened partials, [SH] stretch hold,
   [DS] drop set, [RP] rest-pause (1.43.0; old [MR] myo-reps tags read as RP), [BFR] blood flow restriction. One lift can carry several. Each has its own colour and icon
   (one shared badge shape, Kyle 13 Dec: mixed shapes looked untidy side by side). 1.40.0: the icon sits on a solid tile in the
   badge's colour (white glyph), so it reads as an icon, not a line drawing. Glyphs are drawn on a 24 grid. */
const MODS = {
  SS: ["Superset", '<path d="M5 8h12.5"/><path d="m14.5 4.5 3.5 3.5-3.5 3.5"/><path d="M19 16H6.5"/><path d="m9.5 12.5-3.5 3.5 3.5 3.5"/>'],
  LP: ["Partials", '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" class="f"/>'],
  SH: ["Stretch hold", '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9.6M9.5 3h5M12 3v3.5M18.2 6.3l1.3-1.3"/>'],
  DS: ["Drop set", '<rect x="3.5" y="4" width="4.4" height="16" rx="1" class="f"/><rect x="9.8" y="9" width="4.4" height="11" rx="1" class="f" fill-opacity=".8"/><rect x="16.1" y="14" width="4.4" height="6" rx="1" class="f" fill-opacity=".6"/>'],
  RP: ["Rest-pause", '<rect x="5.5" y="4.5" width="4.6" height="15" rx="1.2" class="f"/><rect x="13.9" y="4.5" width="4.6" height="15" rx="1.2" class="f"/>'],
  BFR: ["BFR", '<path d="M12 3.2s6.2 6.9 6.2 11a6.2 6.2 0 0 1-12.4 0c0-4.1 6.2-11 6.2-11z" class="f"/><path d="M9.4 15.2a2.7 2.7 0 0 0 2.4 2.5" stroke-opacity=".55"/>']
};
const MODFULL = { SS: "Superset", LP: "Lengthened partials", SH: "Stretch hold", DS: "Drop set", RP: "Rest-pause", BFR: "Blood flow restriction" };
// [MR] (myo-reps, the name used before 1.43.0) is the same method as rest-pause: old tags read as RP, new ones are written as [RP]
const modsOf = n => [...new Set([...String(n || "").matchAll(/\[(LP|SH|DS|MR|RP|BFR)\]/g)].map(m => m[1] === "MR" ? "RP" : m[1]))];
const modIcon = k => `<i class="mbi"><svg viewBox="0 0 24 24" aria-hidden="true">${MODS[k][1]}</svg></i>`;
const modBadge = (k, label, i) => `<span class="mb mb-${k.toLowerCase()}${label === 0 ? " tile" : ""}"${i != null ? ` style="--i:${i};--w:${Math.round(31 + String(label || MODS[k][0]).length * 6.8)}px"` : ""} title="${esc(MODFULL[k])}">${modIcon(k)}<span class="mbt">${esc(label || MODS[k][0])}</span></span>`;
const MODKEY = { SS: "Two exercises back to back: one set of each, then rest.", LP: "Half reps in the stretched half of the range, after failure.",
  SH: "Hold the stretched position for 15 s after the last rep.", DS: "Take about 25% off and go again to failure, no rest.",
  RP: "Go to failure, rest 20 s, go to failure again with the same load. Do that twice.", BFR: "Cuff high on the limb, light load (20–40%), short rests." };
// "Superset A" only when the session has more than one superset; with one it is just "Superset"
const ssLabel = (rs, l) => new Set(rs.map(y => (y.name.match(/\(SS-([A-Z])\)/) || [])[1]).filter(Boolean)).size > 1 ? "Superset " + l : "Superset";
const MODFIN = { LP: "after failure, 4–6 half reps in the stretched half.", SH: "after the last rep, hold the stretch for 15 s.", DS: "after failure, take about 25% off and go to failure again.",
  RP: "after failure, rest 20 s and go to failure again with the same load. Do that twice.",
  BFR: "cuff high on the arm or leg, light load (20–40%), short rests." };
/* Kyle 16 Dec 17:57: with two or more last-set finishers, one numbered order, so the steps do not each say "after failure".
   Order: same load first (rest-pause), then a lighter load (drop set), then part reps (partials), then the hold (stretch hold).
   Kyle's own order on 16 Dec was rest-pause, then partials when the last rest-pause round failed. */
const FIN_ORDER = ["RP", "DS", "LP", "SH"];
const FINSTEP = { RP: "Rest-pause: rest 20 s and go to failure again with the same load. Do this twice.",
  DS: "Drop set: take about 25% off the load and go to failure again with no rest.",
  LP: "Lengthened partials: when you cannot do one more full rep, do 4–6 half reps in the stretched half.",
  SH: "Stretch hold: after the last rep, hold the stretched position for 15 s." };
function finText(mods) {
  const fin = FIN_ORDER.filter(k => mods.includes(k)), other = mods.filter(k => !fin.includes(k));
  const one = k => `<div><b>${esc(MODFULL[k])}</b> ${k === "BFR" ? "Every set: " : "Last set: "}${MODFIN[k]}</div>`;
  if (fin.length < 2) return `<div class="fin">${mods.map(one).join("")}</div>`;
  return `<div class="fin">${other.map(one).join("")}<div><b>Last set, in this order:</b></div><ol class="finord"><li>Do the set to failure.</li>${fin.map(k => `<li>${FINSTEP[k]}</li>`).join("")}</ol></div>`;
}
function parseRow(v, i) {
  v = v || [];
  const g = k => v[k] ?? "";
  return { added: i + 5 >= ADD0, orig: stripTags(g(2)), r: i + 5, week: +g(0), day: g(1), name: g(2), sets: Math.min(5, parseInt(g(3)) || 0), reps: g(4), rir: g(5), last: g(6),
    load: g(7), s: REPS.map((_, k) => ({ reps: g(8 + 2 * k), rir: g(9 + 2 * k), load: g(29 + k), split: g(34 + k), part: g(39 + k), side: (String(g(44) || "").split(",")[k] || ""), v: (String(g(46) || "").split(",")[k] || "").trim() })), flag: g(18), notes: g(19), vs: g(20), hard: g(22), plain: g(26), vr: vrPart(g(45), 0), ex: vrPart(g(45), 1), at: String(g(47) || "") };
}
function digest() {
  if (!D) return;
  biasCache = null; cdCache = null;
  rows = (D.log || []).map(parseRow).filter(x => x.day && x.plain);
  prog = {}; sessNames = {};
  for (const v of (D.prog || [])) {
    const plain = v[16]; if (!plain) continue;
    if (v[2]) sessNames[v[0]] = v[2];
    if (!prog[plain]) prog[plain] = { alt1: v[4] || "", alt2: v[5] || "", rest: v[13] || "90 s", cue: v[14] || "", machine: v[15] || "" };
    else if (!prog[plain].machine && v[15]) prog[plain].machine = v[15];
  }
  start = parseDay(tgt("Week 1 start")) || new Date(2026, 11, 14);
  blockRulesMark();
  hrows = histRowsOf(); vrMemo = null;
  nutriApply();
  setTimeout(badgeCheck, 0);
}
/* a sheet date as the app reads it: "2026-12-14" (the template's format), a sheet serial number ("46370", when the cell
   lost its date format), or "14/12/2026" (UK format typed by hand). Anything else = null, so Today never shows "Invalid Date". */
function parseDay(v) {
  const t = String(v ?? "").trim(); let m;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
  if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return new Date(+m[3], +m[2] - 1, +m[1]);
  if (/^\d{5}(\.\d+)?$/.test(t)) { const d = new Date(SERIAL0 + Math.floor(+t) * 864e5); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
  return null;
}
const tgt = label => { const r = (D?.targets || []).find(v => String(v[0] || "").startsWith(label)); return r ? r[1] : ""; };
const tgtRow = label => { const i = (D?.targets || []).findIndex(v => String(v[0] || "").startsWith(label)); return i < 0 ? null : i + 1; };
/* ===== nutrition targets: worked out from body, activity, training and goals (Fuel Encyclopedia Parts 1, 2, 4, 8) =====
   settings.nutri === "auto": the app sets calories, protein g/kg and fat g/kg in Targets (B8, B9, B10), so the sheet's own
   formulas agree. Anything else (Kyle's original sheet): the sheet's numbers stay as they are.
   RMR: Ten Haaf 2014 (PMID 25275434) when training 3+ days a week, else Mifflin-St Jeor. The seed is corrected later by the
   weight trend (Calorie advice). Activity factors exclude the gym; training is added as 5 MET x session time [EXTRAPOLATION]. */
const ACTIVITY = [["desk", "Mostly sitting", "Desk job, car, sofa", 1.25], ["some", "On my feet some", "Some walking or standing", 1.4], ["most", "On my feet most of the day", "Shop, ward, waiting tables", 1.55], ["hard", "Hard physical work", "Building, farming, labouring", 1.75]];
const tgtExact = label => { const i = (D?.targets || []).findIndex(v => String(v[0] || "").trim() === label); return i < 0 ? null : i + 1; };
const todayWeight = () => { const i = D ? dailyIndexFor(today0()) : -1; return i >= 0 ? (D.daily[i] || [])[8] || "" : ""; };
function setTodayWeight(w) {   // Me › Weight today and onboarding: today's Daily row, and the profile as a fallback before the log starts
  settings.weight = w; saveSettings(); if (!D) return;
  const i = dailyIndexFor(today0()); if (i < 0 || i >= D.daily.length) return;
  const row = D.daily[i] || (D.daily[i] = []); while (row.length <= 8) row.push(""); row[8] = String(w); ls.set("gl.cache", D);
  enqueue([{ range: `Daily!I${D0 + i}`, values: [[w]] }]);
}
function bwNow() {   // mean of the weights logged in the 7 days up to the latest one; then the sheet; then the profile
  const ws = []; (D?.daily || []).forEach((r, i) => { const v = num(r && r[8]); if (v) ws.push([i, v]); });
  if (ws.length) { const last = ws[ws.length - 1][0], wk = ws.filter(([i]) => i > last - 7).map(w => w[1]); return Math.round(wk.reduce((a, b) => a + b, 0) / wk.length * 10) / 10; }
  return num(tgt("Start bodyweight")) || num(settings.weight) || null;
}
/* ===== Cardio rules (1.54.0, corrected in 1.96.0): the coach reads the Cardio tab =====
   Source: Conditioning Encyclopedia Part 23.1 and 23.4 (Schumann 2022, PMID 34757594, for muscle size). The 1.54.0 rules
   came from Hypertrophy 2026.1 Part 4; the Conditioning research corrected three points: 150 min a week is the top of
   the range that trials tested and not a limit, "running costs more than cycling" fails for muscle, and the flat
   3 / 5 / 7 energy values fail for Run and Stair climber.
   Rule 1 (energy): with automatic targets, logged cardio is added to maintenance as the mean of the last 28 days.
   Net cost above rest comes from the Type x Effort table below; 75% of the result is credited (free-living trials lose
   30-65% of the predicted loss). No cardio logged = no change. Session calories are never shown.
   Rule 2 (dose): Plan > Cardio and the Sunday review give the minutes of the last 7 days. "Cut cardio first" shows
   only when all three are true: the first goal is Build muscle or Get stronger, the coach has flagged a stalled leg
   lift, and cardio is over 150 min or 4+ sessions in the 7 days.
   Rule 3 (leg day): one line on leg lifts. Same day, cardio entered before the lift: a run of 20+ min, any Hard
   session, a Moderate session of 30+ min or an Easy session of 45+ min. Yesterday: a Hard run or sprint session, a run
   of 60+ min (45+ with fewer than 4 runs in 28 days), any session of 90+ min, or a Hard "Other" session with the
   "Legs worked hard" tick (column J). The minute thresholds are the
   editor's [EXTRAPOLATION]. The entry time is Cardio column G ("Time", HH:MM). */
const CARDIO_MET = { "Run": [6, 7, 9], "Stair climber": [4, 6, 8], "Cross-trainer": [3, 5, 8] }, CARDIO_MET0 = [3, 5, 7], CARDIO_CREDIT = 0.75, CARDIO_CAP = 150;
const cardioMet = (type, eff) => (CARDIO_MET[type] || CARDIO_MET0)[Math.max(0, ["easy", "mod", "hard"].indexOf(eff))];
function cardioSince(days) {   // sessions in the last N days (today included)
  const from = isoDay(new Date(today0().getTime() - (days - 1) * dayMs)), to = isoDay(today0());
  return ((D && D.cardio) || []).filter(r => r && r[0] && r[0] >= from && r[0] <= to && num(r[2]) > 0);
}
function cardioKcalDay(kg) { const rs = cardioSince(28); return CARDIO_CREDIT * rs.reduce((a, r) => a + num(r[2]) * cardioMet(r[1], r[3]) * kg / 60, 0) / 28; }
const isRun = r => /^run/i.test(r[1] || "");
const legLift = x => { const e = libList().find(v => v.name === x.plain); return !!e && Math.max(pbGcred(e.cred, "Quads"), pbGcred(e.cred, "Hamstrings"), pbGcred(e.cred, "Glutes")) >= 1; };
function legStall() {   // the coach's own stall flag (3 sessions inside 1%) on a leg lift of this plan week
  const p = planFor(today0()); if (!p) return false;
  try { return rows.some(x => x.week === p.week && legLift(x) && coach(x).stalled); } catch (e) { return false; }
}
function cardioNote() {
  const rs = cardioSince(7); if (!rs.length) return "";
  const tot = Math.round(rs.reduce((a, r) => a + num(r[2]), 0)), g = (settings.goals || [])[0];
  const cut = (g === "muscle" || g === "strength") && (tot > CARDIO_CAP || rs.length >= 4) && legStall();
  return `${tot} min of cardio in the last 7 days. Inside the range that trials tested, cardio shows no cost to muscle size.${cut ? " A leg lift has stalled for 3 sessions. If you drop something, cut cardio first." : ""}`;
}
const cardioTime = r => { const m = /^(\d{1,2}):(\d{2})/.exec(String((r && r[6]) || "")); return m ? +m[1] * 60 + +m[2] : null; };
function cardioLegHit() {   // the session that triggers the leg-day line, or null
  if (!D || !(D.cardio || []).length) return null;
  const t = isoDay(today0()), y = isoDay(new Date(today0().getTime() - dayMs)), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  const rs = D.cardio.filter(r => r && num(r[2]) > 0), runs28 = cardioSince(28).filter(isRun).length;
  const same = rs.find(r => { const m = num(r[2]), at = cardioTime(r); return r[0] === t && (at == null || at <= nowMin) && (r[3] === "hard" || (isRun(r) && m >= 20) || (r[3] === "mod" && m >= 30) || m >= 45); });
  return same || rs.find(r => { const m = num(r[2]); return r[0] === y && ((r[3] === "hard" && (isRun(r) || /sprint/i.test((r[1] || "") + " " + (r[4] || "")))) || (isRun(r) && m >= (runs28 < 4 ? 45 : 60)) || m >= 90 || (r[3] === "hard" && r[1] === "Other" && r[9] === "hard")); }) || null;
}
function cardioLegLine(x) {   // today's leg lifts that still have sets to do; never on upper-body lifts, never from steps
  if (!D || !(D.cardio || []).length || !(p => p && p.week === x.week && p.code === x.day)(planFor(today0()))) return "";
  if (!legLift(x) || (x.sets && loggedSets(x) >= x.sets)) return "";
  if (dayRows(x.week, x.day).find(legLift) !== x) return "";   // CR2: only on the first leg lift of the session, never again after it
  return cardioLegHit() ? `<div class="wu"><b>Cardio earlier:</b> reps may be 1-3 lower. Next time lift first, or leave 6+ hours, or use another day.</div>` : "";
}
/* Mirror lines (Conditioning 23.4, Grade D): heavy leg lifting yesterday marks today's sprints; no heavy leg session in
   the 48 h before a long run, a test or an event. "Heavy" = 4+ hard sets on leg lifts on that day [EXTRAPOLATION]. */
const LEG_HEAVY = 4;
function legHardOn(dt) {   // hard sets done on leg lifts on that calendar day (by the plan's day map)
  const p = planFor(dt); if (!p || !p.code) return 0;
  return rows.filter(x => x.week === p.week && x.day === p.code && loggedSets(x) && legLift(x)).reduce((a, x) => a + (num(x.hard) || 0), 0);
}
function legHeavyRecent() {   // "today", "yesterday" or "" for the most recent heavy leg day
  try { const t = today0(); if (legHardOn(t) >= LEG_HEAVY) return "today"; if (legHardOn(new Date(t.getTime() - dayMs)) >= LEG_HEAVY) return "yesterday"; } catch (e) {}
  return "";
}
const expLevel = () => (typeof OB_EXP !== "undefined" && (OB_EXP.find(e => e[0] === settings.exp) || [])[2]) || "int";
function nutriPlan() {
  const kg = bwNow(), cm = num(settings.height), age = num(settings.age) || 30;
  if (!kg || !cm) return null;
  const g = settings.gender, sex = g === "male" ? 1 : g === "female" ? 0 : settings.std === "f" ? 0 : settings.std === "m" ? 1 : 0.5;
  const days = +settings.days || 3, mins = +settings.mins || 60, act = ACTIVITY.find(a => a[0] === settings.activity) || ACTIVITY[0];
  const rmr = days >= 3 ? 11.936 * kg + 587.728 * cm / 100 - 8.129 * age + 191.027 * sex + 29.279 : 9.99 * kg + 6.25 * cm - 4.92 * age + 166 * sex - 161;
  const train = 4 * kg * days * mins / 60 / 7;   // net 4 MET above rest, spread over the week
  const cardio = cardioKcalDay(kg), maint = rmr * act[3] + train + cardio;
  const gs = settings.goals || [], fi = gs.indexOf("fatloss"), mi = gs.indexOf("muscle"), lvl = expLevel();
  const goal = fi >= 0 && (mi < 0 || fi < mi) ? (mi >= 0 ? "recomp-loss" : "loss") : mi >= 0 ? (fi >= 0 ? "recomp" : "gain") : gs.includes("strength") ? "gain-slow" : "maintain";
  const adj0 = { loss: -0.15, "recomp-loss": -0.1, recomp: 0, gain: { new: 0.1, int: 0.075, adv: 0.05 }[lvl], "gain-slow": 0.05, maintain: 0 }[goal];
  const mwk = settings.maintWk, td = isoDay(today0()), mw = !!(mwk && adj0 < 0 && td >= mwk.from && td <= mwk.to), adj = mw ? 0 : adj0;   // R9: an accepted maintenance week
  const floor = Math.max(rmr, sex === 1 ? 1500 : sex === 0 ? 1200 : 1350);
  const kcal = Math.round(Math.max(floor, maint * (1 + adj) + (mw ? 0 : num(settings.kcalAdj) || 0)) / 10) * 10;
  const cut = adj0 < 0, bmi = kg / (cm / 100) ** 2, pkg = bmi > 30 ? 27.5 * (cm / 100) ** 2 : kg;   // very heavy: protein from a BMI 27.5 weight
  const pPer = Math.min(2.4, { new: 1.6, int: 1.8, adv: 2 }[lvl] + (cut ? 0.4 : 0));
  const prot = Math.round(pkg * pPer), fp = [25, 30, 35].includes(+settings.fatPct) ? +settings.fatPct / 100 : (cut ? 0.25 : 0.3), fat = Math.round(Math.max(kg * (cut ? 0.5 : 0.6), kcal * fp / 9));   // Kyle 16 Dec: fat share is his pick within Fuel Part 8 (25-35%)
  const carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { kg, rmr: Math.round(rmr), maint: Math.round(maint), train: Math.round(train), cardio: Math.round(cardio), act, goal, adj, kcal, prot, fat, carb, mw, pPer: Math.round(prot / kg * 100) / 100, fPer: Math.round(fat / kg * 100) / 100, heavy: bmi > 30, eq: days >= 3 ? "Ten Haaf" : "Mifflin-St Jeor", ageSet: !!num(settings.age) };
}
const NGOAL = { loss: "Lose fat: 15% under maintenance", "recomp-loss": "Lose fat, keep muscle: 10% under", recomp: "Build muscle and lose fat: at maintenance", gain: "Build muscle: a small surplus", "gain-slow": "Get stronger: 5% over", maintain: "Maintenance" };
// put the worked-out numbers in the cached targets now, and in the sheet when they changed
function nutriApply() {
  if (settings.nutri !== "auto" || !D || !D.targets) return null;
  const n = nutriPlan(); if (!n) return null;
  const put = (row, v) => { if (!row) return null; const r = D.targets[row - 1] || (D.targets[row - 1] = []); while (r.length < 2) r.push(""); if (num(r[1]) === v) return null; r[1] = String(v); return { range: `Targets!B${row}`, values: [[v]] }; };
  const w = [put(tgtRow("Calorie target, now"), n.kcal), put(tgtExact("Protein"), n.pPer), put(tgtExact("Fat"), n.fPer)].filter(Boolean);
  if (!num(tgt("Start bodyweight"))) { const r = put(tgtRow("Start bodyweight"), n.kg); if (r) w.push(r); }
  put(tgtRow("Current bodyweight"), n.kg); put(tgtRow("Protein target"), n.prot); put(tgtRow("Fat target"), n.fat); put(tgtRow("Carbohydrate target"), n.carb);
  ls.set("gl.cache", D);
  if (w.length) {   // several changes in a row go out as one write
    nutriApply.q = Object.assign(nutriApply.q || {}, Object.fromEntries(w.map(x => [x.range, x])));
    clearTimeout(nutriApply.t); nutriApply.t = setTimeout(() => { const q = Object.values(nutriApply.q || {}); nutriApply.q = {}; if (q.length) enqueue(q); }, 600);
  }
  return n;
}

/* columns added in 1.26.0: Log AT = machine variant used; Machines K = equipment tags, L = gym tag, M = spare.
   Older sheets are 45 (Log) and 10 (Machines) columns wide, so the grid grows once per sheet before the first read. */
/* SC3: the four once-per-sheet column steps below share ONE read of the sheet layout per load (was one read each).
   Each step writes its new column count back into the shared copy, so the next step sees the sheet as it is now. */
let layoutP = null;
const layoutRead = () => layoutP || (layoutP = api("GET", "?fields=sheets.properties(sheetId,title,gridProperties)").catch(e => { layoutP = null; throw e; }));
async function ensureGrid() {
  // 1.99.0 (Kyle's yes of 15 Dec): Log AV = "Done at" (date and time of the first set of the row), Daily BL = Hunger 1-5.
  const g = ls.get("gl.grid48", {}); if (!settings.sheetId || g[settings.sheetId]) return;
  const m = await layoutRead(), reqs = [];
  for (const [t, n] of [["Log", 48], ["Machines", 14], ["Daily", 64]]) { const sh = (m.sheets || []).find(z => z.properties.title === t)?.properties;
    if (sh && sh.gridProperties.columnCount < n) { reqs.push({ appendDimension: { sheetId: sh.sheetId, dimension: "COLUMNS", length: n - sh.gridProperties.columnCount } }); sh.gridProperties.columnCount = n; } }
  if (reqs.length) await api("POST", ":batchUpdate", { requests: reqs });
  await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: "Log!AT4:AV4", values: [["Machine variant", "Set variants (paused, closegrip ...)", "Done at (first set)"]] }, { range: "Daily!BL5", values: [["Hunger 1-5"]] }, { range: "Machines!K1:N1", values: [["Equipment (pin, plate, cable, smith, bar, free, uni, bw, band)", "Gym", "Setup (seat, pad, handles, range)", "Pinned note (stays on the card)"]] }] });
  g[settings.sheetId] = 1; ls.set("gl.grid48", g);
}
/* Daily BM = "Day marks" (Kyle's V1 = B, 16 Dec): the night marks and the accepted deload / maintenance weeks go to the sheet,
   so that a new phone has them. One more column, once per sheet. */
/* EQ5 (16 Dec 2026), once per sheet: Library AH:AL hold the credit of the 5 new muscles and Weekly Review BQ:BU count their
   weekly hard sets (weeks 1-12, rows 8-19) with the same formula as Y:AQ. Library I / Weekly Review AF now mean the
   gastrocnemius. No column moves, so every other formula stays as it is. */
const EQ5_NEW = ["Lower back", "Neck", "Hip flexors", "Shins", "Calves - soleus"];
async function ensureEq5Cols() {
  const g = ls.get("gl.eq5cols", {}), sid = settings.sheetId; if (!sid || g[sid]) return;
  const m = await layoutRead(), P = t => (m.sheets || []).find(z => z.properties.title === t)?.properties;
  const lib = P("Library"), wr = P("Weekly Review"); if (!lib || !wr) return;
  const req = [];
  if (lib.gridProperties.columnCount < 38) { req.push({ appendDimension: { sheetId: lib.sheetId, dimension: "COLUMNS", length: 38 - lib.gridProperties.columnCount } }); lib.gridProperties.columnCount = 38; }
  if (wr.gridProperties.columnCount < 73) { req.push({ appendDimension: { sheetId: wr.sheetId, dimension: "COLUMNS", length: 73 - wr.gridProperties.columnCount } }); wr.gridProperties.columnCount = 73; }
  if (req.length) await api("POST", ":batchUpdate", { requests: req });
  const fx = r => ["AH", "AI", "AJ", "AK", "AL"].map(c => `=SUMPRODUCT(Library!$${c}$5:$${c}$150,INDEX(Library!$V$5:$AG$150,0,$A${r}))`);
  await api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data: [
    { range: "Library!I4", values: [["Calves - gastrocnemius"]] }, { range: "Library!AH4:AL4", values: [EQ5_NEW] },
    { range: "'Weekly Review'!AF6", values: [["Sets: Calves - gastrocnemius"]] }, { range: "'Weekly Review'!BQ5", values: [["Hard sets, muscles added 16 Dec 2026"]] },
    { range: "'Weekly Review'!BQ6:BU6", values: [EQ5_NEW.map(n => "Sets: " + n)] },
    { range: "'Weekly Review'!BQ8:BU19", values: Array.from({ length: 12 }, (_, k) => fx(8 + k)) }] });
  g[sid] = 1; ls.set("gl.eq5cols", g);
}
/* GC10 enjoyment stars (Kyle 17 Dec 22:11 ✅, "without being in your face"): Daily BN holds an optional 1-5 rating of
   the day's session. It sits on the done screen as a quiet row; there is no pop-up and no reminder. */
async function ensureEnjoyCol() {
  const g = ls.get("gl.grid66", {}), sid = settings.sheetId; if (!sid || g[sid]) return;
  const m = await layoutRead(), sh = (m.sheets || []).find(z => z.properties.title === "Daily")?.properties; if (!sh) return;
  if (sh.gridProperties.columnCount < 66) { await api("POST", ":batchUpdate", { requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: "COLUMNS", length: 66 - sh.gridProperties.columnCount } }] }); sh.gridProperties.columnCount = 66; }
  await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: "Daily!BN5", values: [["Enjoyment (1-5, app)"]] }] });
  g[sid] = 1; ls.set("gl.grid66", g);
}
const sessIdx = (w, d) => w === 0 ? DAYI[d] : (w - 1) * 7 + 4 + DAYI[d];
function enjoyRow(w, d) {
  if (!featOn("enjoy")) return "";
  const i = sessIdx(w, d), v = i >= 0 && D.daily?.[i] ? String(D.daily[i][colIdx("BN")] || "") : "";
  return `<div class="enjoy" data-w="${w}" data-d="${d}"><span class="sub">How much did you enjoy it? Optional.</span><div class="stars" role="group" aria-label="Enjoyment, 1 to 5 stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-act="enjoy" data-v="${n}" class="${+v >= n ? "on" : ""}" aria-label="${n} star${n > 1 ? "s" : ""}" aria-pressed="${+v === n}">★</button>`).join("")}</div></div>`;
}
function enjoySet(w, d, n) {
  const i = sessIdx(w, d); if (i < 0 || !D.daily) return; const row = D.daily[i] || (D.daily[i] = []); while (row.length <= colIdx("BN")) row.push("");
  const v = String(row[colIdx("BN")]) === String(n) ? "" : String(n);   // tap the same star again to clear it
  row[colIdx("BN")] = v; ls.set("gl.cache", D);
  if ((ls.get("gl.grid66", {}) || {})[settings.sheetId]) enqueue([{ range: `Daily!BN${D0 + i}`, values: [[v]] }]);
}
/* Session end (Kyle 17 Dec 22:44, again 18 Dec 19:33 "the moment your recap screen pops"): Daily BO = the clock time when
   the done screen first appeared for that day's session. It is written once, so opening the recap later does not move it. */
async function ensureLastSetCol() {
  const g = ls.get("gl.grid68", {}), sid = settings.sheetId; if (!sid || g[sid]) return;
  const m = await layoutRead(), sh = (m.sheets || []).find(z => z.properties.title === "Daily")?.properties; if (!sh) return;
  if (sh.gridProperties.columnCount < 68) { await api("POST", ":batchUpdate", { requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: "COLUMNS", length: 68 - sh.gridProperties.columnCount } }] }); sh.gridProperties.columnCount = 68; }
  await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: "Daily!BO5:BP5", values: [["Session ended (app)", "Session minutes (app)"]] }] });
  g[sid] = 1; ls.set("gl.grid68", g);
}
const lastSetOf = (w, d) => { const i = sessIdx(w, d); return i >= 0 && D && D.daily?.[i] ? String(D.daily[i][colIdx("BO")] || "") : ""; };
const sessMinOf = (w, d) => { const i = sessIdx(w, d); return i >= 0 && D && D.daily?.[i] ? String(D.daily[i][colIdx("BP")] || "") : ""; };
// BO = end clock time, BP = minutes from the first saved set to the done screen (Kyle 18 Dec 19:33)
function lastSetWrite(w, d, hhmm, mins) {
  const i = sessIdx(w, d); if (i < 0 || !D || !D.daily || i >= D.daily.length) return;
  const row = D.daily[i] || (D.daily[i] = []); while (row.length <= colIdx("BP")) row.push("");
  row[colIdx("BO")] = hhmm; row[colIdx("BP")] = mins == null ? "" : String(mins); ls.set("gl.cache", D);
  if ((ls.get("gl.grid68", {}) || {})[settings.sheetId]) enqueue([{ range: `Daily!BO${D0 + i}:BP${D0 + i}`, values: [[hhmm, mins == null ? "" : mins]] }]);
}
const minsTxt = n => { n = +n; return n >= 60 ? Math.floor(n / 60) + " h " + (n % 60) + " min" : n + " min"; };
async function ensureMarksCol() {
  const g = ls.get("gl.grid65", {}), sid = settings.sheetId; if (!sid || g[sid]) return;
  const m = await layoutRead(), sh = (m.sheets || []).find(z => z.properties.title === "Daily")?.properties; if (!sh) return;
  if (sh.gridProperties.columnCount < 65) { await api("POST", ":batchUpdate", { requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: "COLUMNS", length: 65 - sh.gridProperties.columnCount } }] }); sh.gridProperties.columnCount = 65; }
  await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: "Daily!BM5", values: [["Day marks (app)"]] }] });
  g[sid] = 1; ls.set("gl.grid65", g);
}
/* Hunger typed before 1.99.0 was kept on the phone (gl.sore). It goes to Daily column BL once per sheet; a typed cell is never overwritten. */
/* Hard-set formula, once per sheet: every Log row gets HARDW (a strength set = half a hard set). This also covers the old
   row-5 fix (row 5 halved only Grip). */
function migHardW() {
  const mig = ls.get("gl.migWstr2", {}), sid = settings.sheetId; if (!sid || mig[sid]) return;
  enqueue([{ range: "Log!W5:W700", values: Array.from({ length: 696 }, (_, k) => [HARDW(k + 5)]) }]).then(ok => { if (ok) { const m = ls.get("gl.migWstr2", {}); m[sid] = 1; ls.set("gl.migWstr2", m); } });
}
/* EQ1 (16 Dec 2026): the catalogue credits now follow the Equipment and Exercises Encyclopedia. Once per sheet, each Library
   row whose name is a catalogue name or one of its other names takes the catalogue credit (columns B:T and, since EQ5, AH:AL; flag gl.migCred2). Rows with any other
   name keep the credit the person set. */
async function migCred() {   // BS91: the "done" mark lives in the sheet (Library!AL3), so a new phone or browser does not run it again
  const mig = ls.get("gl.migCred2", {}), sid = settings.sheetId; if (!sid || mig[sid] || !D.lib || !ls.get("gl.eq5cols", {})[sid]) return;
  const done = () => { const m = ls.get("gl.migCred2", {}); m[sid] = 1; ls.set("gl.migCred2", m); }, MARK = { range: "Library!AL3", values: [["credits v2"]] };
  let mark; try { const [v] = await getRanges(["Library!AL3"]); mark = String(((v || [])[0] || [])[0] || ""); } catch (_) { return; }   // offline: try on the next load
  if (mark) return done();
  // run on another device before the mark existed: on catalogue rows, EQ5 credits (AH:AL) only come from this migration or later edits
  if (D.lib.some(v => v && v[0] && catMatch(v[0]) && [33, 34, 35, 36, 37].some(k => num(v[k])))) { done(); enqueue([MARK]); return; }
  const w = [];
  D.lib.forEach((v, i) => { const e = v && v[0] && catMatch(v[0]); if (!e) return;
    const old = libCredOf(v); if (old.every((c, k) => c === e.cred[k])) return;
    libCredSet(v, e.cred); w.push(...libCredRanges(LIB0 + i, e.cred)); });
  if (w.length) { ls.set("gl.cache", D); try { digest(); render(); } catch (_) {} }
  enqueue([...w, MARK]).then(ok => { if (ok) done(); });
}
function migHunger() {
  const mh = ls.get("gl.migHung", {});
  if (settings.sheetId && !mh[settings.sheetId]) { mh[settings.sheetId] = 1; ls.set("gl.migHung", mh);
    const w = []; for (const [k, v] of Object.entries(ls.get("gl.sore", {}) || {})) { const i = v && v.hunger != null ? dailyIndexFor(new Date(k + "T00:00:00")) : -1; if (i < 0 || i >= DLAST - D0 + 1 || dval(i, "BL") !== "") continue;
      const row = D.daily[i] || (D.daily[i] = []); while (row.length < 64) row.push(""); row[63] = String(v.hunger); w.push({ range: `Daily!BL${D0 + i}`, values: [[v.hunger]] }); }
    if (w.length) { ls.set("gl.cache", D); enqueue(w); } }
}
/* SC15: skip the full download when nothing changed. Drive tells the app when the sheet last changed (one small
   request, Drive quota, not the Sheets read quota). On opening the app, if that time is the same as at this phone's
   last full load, the phone copy is already up to date and the sheet reads are skipped. The time is read BEFORE the
   data, so an edit made during a load always looks like a change next time. A full load still runs when the phone
   wrote in the last minute, when its copy is over a day old, and on Reload. */
let lastWrite = 0;
const MOD_MAX = 864e5;
async function sheetMod(sid) { if (CV()) return "";   // SC19: coach view always reads the lifter's sheet in full
  if (PRACTICE || !sid || !token(20)) return "";
  try { const j = await (await gfetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(sid)}?fields=modifiedTime`)).json(); return j.modifiedTime || ""; }
  catch (_) { return ""; }   // no answer: do the full load
}
async function loadAll(maySkip) {
  const sid = settings.sheetId, mod = await sheetMod(sid);
  if (maySkip && mod && D && D.at && (ls.get("gl.mod", {}) || {})[sid] === mod && Date.now() - D.at < MOD_MAX && Date.now() - lastWrite > 60000 && !queue.length) {
    D.chk = Date.now();
    setTimeout(() => loadBlocks(), 0); setTimeout(() => demoLibLoad(), 0);   // blocks are other tabs read once; the demo library is another file
    return "same";
  }
  layoutP = null; await ensureGrid();
  try { await ensureMarksCol(); } catch (_) {}
  try { await ensureEnjoyCol(); } catch (_) {}
  try { await ensureLastSetCol(); } catch (_) {}
  try { await ensureEq5Cols(); } catch (_) {}
  const [mach, log, pr, tg, dy, rv, lib, tape, rvh] = await getRanges(["Machines!A2:N200", "Log!A5:AV700", "Program!A5:Q45", "Targets!A1:B24", "Daily!A6:BP177", "'Weekly Review'!A7:BU31", "Library!A5:AL400", "Tape!A5:H200", "'Weekly Review'!A3:BU6"]);
  const cardioWas = D ? D.cardio : undefined, histWas = D ? D.hist : undefined;
  D = { log, prog: pr, targets: tg, daily: dy, review: rv, rvHead: rvh, lib, mach, tape, at: Date.now() };
  if (cardioWas !== undefined) D.cardio = cardioWas;
  if (histWas) D.hist = histWas;
  setTimeout(() => loadBlocks(), 0);   // earlier blocks ("Block N Log" tabs): records, scores and charts count across blocks
  setTimeout(() => demoLibLoad(), 0);
  setTimeout(() => loadCardio(), 0);   // the coach reads cardio now (1.54.0), so it loads with the rest
  setTimeout(() => loadGyms(), 0);     // gyms follow the sheet (Gyms tab), so a new phone has them
  setTimeout(() => loadSettingsTab(), 0);   // BS3: settings follow the sheet too
  migCred();   // before digest, so this load already counts the new credits
  digest();
  try { if (await syncReview()) [D.review, D.rvHead] = await getRanges(["'Weekly Review'!A7:BU31", "'Weekly Review'!A3:BU6"]); } catch (_) {}   // next load tries again
  ls.set("gl.cache", D);
  // one-time fix: Log row 5 (the first row) still had the old hard-set formula that halved only Grip (G). Rows 6-700 already
  // halve Grip, Lower back, Breathing, Other muscle and Balance; this gives row 5 the same formula. Once per sheet.
  migHunger();
  marksSync();
  migHardW();
  if (mod) { const m = ls.get("gl.mod", {}) || {}; m[sid] = mod; ls.set("gl.mod", m); }
}

/* dates */
const dayMs = 864e5;
/* BS80 (Kyle 17 Dec 22:11 ✅): the training day can end after midnight (settings.dayEnd, 0-4 hours). A 01:00 session then
   counts for the day before. Default midnight (Kyle: people would forget to end a day for 30+ hours). */
const dayEndH = () => { const h = parseInt(settings?.dayEnd); return h >= 1 && h <= 4 ? h : 0; };
const today0 = () => { const t = new Date(Date.now() - dayEndH() * 3600000); t.setHours(0, 0, 0, 0); return t; };
const dailyIndexFor = dt => Math.round((dt - start) / dayMs) + 4;              // Daily row 6 = 4 days before week 1
const dateForIndex = i => new Date(start.getTime() + (i - 4) * dayMs);
const fmtDate = d => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
/* their own week (settings.wdays, Mon = 0): the block week starts on their first session date (Week 1 start), session
   codes D1..D6 follow the order of their training days from that weekday, every other day is rest. Before the
   start date nothing is planned (pre). Without wdays (the owner's sheet): Monday to Saturday, D1 = Monday. */
function trainOrder() {
  const w = settings.wdays; if (!w || !w.length || !start) return null;
  const s0 = (start.getDay() + 6) % 7; return w.slice().sort((a, b) => ((a - s0 + 7) % 7) - ((b - s0 + 7) % 7)).slice(0, 6);
}
/* the weekday of each session (Mon = 0), read from Program col B ("Mon".."Sun"), so the plan editor can move days and
   every phone follows the sheet. Used only when every planned session names a different weekday; else the old rules. */
let cdCache = null;
function codeDays() {
  if (cdCache && cdCache.p === D?.prog) return cdCache.m;
  let m = {};
  for (const v of (D?.prog || [])) { const c = String(v?.[0] || "").trim(); if (!/^D[1-6]$/.test(c) || m[c] != null) continue;
    const i = WDN3.findIndex(d => d.toLowerCase() === String(v[1] || "").trim().slice(0, 3).toLowerCase()); if (i < 0) { m = null; break; } m[c] = i; }
  if (m && (!Object.keys(m).length || new Set(Object.values(m)).size !== Object.keys(m).length)) m = null;
  cdCache = { p: D?.prog, m }; return m;
}
const wdName = c => { const m = codeDays(); if (m && m[c] != null) return WDN3[m[c]]; const o = trainOrder(); if (!o) return WD[c] || ""; return WDN3[o[+String(c).slice(1) - 1]] || ""; };
const weekCodes = () => { const m = codeDays(), cs = ["D1", "D2", "D3", "D4", "D5", "D6"]; return m ? cs.filter(c => m[c] != null).sort((a, b) => m[a] - m[b]).concat(cs.filter(c => m[c] == null)) : cs; };
function planFor(dt) {
  const d = Math.round((dt - start) / dayMs), to = trainOrder(), map = codeDays();
  if (d < 0) { if (d < -4) return null; return to ? { week: 0, code: null, pre: true } : { week: 0, code: ["I1","I2","I3",null][d + 4] }; }
  const w = Math.floor(d / 7) + 1; if (w > 24) return null;
  const wd = (dt.getDay() + 6) % 7;
  if (map) return { week: w, code: Object.keys(map).find(k => map[k] === wd) || null };
  if (to) { const k = to.indexOf(wd); return { week: w, code: k < 0 ? null : "D" + (k + 1) }; }
  const dw = d % 7; return { week: w, code: dw === 6 ? null : "D" + (dw + 1) };
}

/* ---------------- router ---------------- */
const VIEWS = { today: viewToday, train: viewTrain, progress: viewProgress, plan: viewPlan, me: viewMe };
const dskMQ = matchMedia("(min-width: 1100px) and (hover: hover) and (pointer: fine)");   // PC layout gate (see dskSet near the end)
let DSK = false;
let route = "today", meBack = "#today", lastRoute = "today";
const motionMQ = matchMedia("(prefers-reduced-motion: reduce)");
let reduceMotion = motionMQ.matches || settings.motion === "less";
/* motion: the page slides in from the side of the tab you came from, cards rise one after another, numbers count up */
function animateIn(dir) {
  if (reduceMotion) return;
  const v = $("view"), t = $("top");
  for (const el of [v, t]) { el.classList.remove("in-left", "in-right", "in-fade"); void el.offsetWidth; el.classList.add("in-" + dir); }
  [...v.children].slice(0, 10).forEach((c, k) => { c.style.setProperty("--i", k); c.classList.remove("rise"); void c.offsetWidth; c.classList.add("rise"); });
  countUp(v); drawCharts(v); growBars(v); flipHeat(v); dealDays(v); pfxScan(v); pfxScan($("top")); tabFrost(); if (route === "train") deloadFx();
}
/* G1 (1.75.0): the days of a Plan week are dealt out from the header, one after the other, each with a small turn */
function dealDays(root, from) {
  if (reduceMotion || !root || !root.animate) return;
  const ds = [...root.querySelectorAll(".plist .dayrow")]; if (!ds.length || ds[0].closest(".sheet")) return;
  const up = from === -1 ? -1 : 1;
  ds.forEach((d, i) => d.animate([{ transform: `translateY(${-up * Math.min(i + 1, 5) * 26}px) rotate(${i % 2 ? 4 : -4}deg) scale(.92)`, opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: 440, delay: 90 + i * 60, easing: "cubic-bezier(.34,1.4,.5,1)", fill: "backwards" }));
}
/* bars fill from zero and the "done" marks land one after the other when a page opens */
function growBars(root) {
  if (reduceMotion || !root || !root.animate) return;
  const E = "cubic-bezier(.22,1,.36,1)";
  [...root.querySelectorAll('i[style*="width"]')].slice(0, 40).forEach((b, k) => {
    if (!b.offsetWidth) return;
    b.animate([{ transform: "scaleX(0)", transformOrigin: "0 50%" }, { transform: "none", transformOrigin: "0 50%" }], { duration: 700, delay: 160 + Math.min(k, 12) * 35, easing: E, fill: "backwards" });
    // CH5: the number beside a bar counts up while the bar grows
    const v = b.closest(".bar")?.querySelector(".v") || b.closest("[data-sg]")?.querySelector(".sgv"), txt = v ? v.textContent.trim() : "";
    if (v && /^\d+(\.\d)?$/.test(txt)) { const end = parseFloat(txt), dec = txt.includes(".") ? 1 : 0, d0 = 160 + Math.min(k, 12) * 35; v.textContent = (0).toFixed(dec);
      setTimeout(() => { const t0 = performance.now(), step = now => { const q = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - q, 3); v.textContent = q < 1 ? (end * e).toFixed(dec) : txt; if (q < 1 && v.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step); }, d0); }
  });
  root.querySelectorAll(".days button.done, .dayprog .ok").forEach((d, k) => {
    d.animate([{ transform: "scale(1.45) rotate(-6deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 360, delay: 260 + k * 90, easing: E, fill: "backwards" });
  });
}
/* a chart line draws itself from left to right (dashed lines stay as they are) */
function drawCharts(root) {
  if (reduceMotion || !root) return;
  root.querySelectorAll("svg.chart polyline").forEach(p => {
    if (p.getAttribute("stroke-dasharray") || !p.getTotalLength || !p.animate) return;
    const n = p.getTotalLength(); if (!n) return;
    p.animate([{ strokeDasharray: n, strokeDashoffset: n }, { strokeDasharray: n, strokeDashoffset: 0 }], { duration: 900, delay: 180, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
  });
  // CH14: the best set drops onto its point as a PB pin once the line is drawn
  root.querySelectorAll("svg.chart .pbpin").forEach(g => g.animate && g.animate([{ transform: "translateY(-40px)", opacity: 0 }, { transform: "translateY(2px)", opacity: 1, offset: .75 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 1050, easing: "ease-in", fill: "backwards" }));
}
/* AP13: when the Progress week changes, each number rolls from its old value to the new one, like an odometer. */
let rollFrom = null, rollDir = 1;
const kpiNum = el => { const n = [...el.childNodes].find(n => n.nodeType === 3 && /^\s*-?\d+(\.\d+)?\s*$/.test(n.textContent)); return n ? parseFloat(n.textContent) : null; };
function countUp(root) {
  const from = rollFrom, dir = rollDir; rollFrom = null;
  if (reduceMotion) return;
  root.querySelectorAll(".kpi .v, .nutbig").forEach((el, ix) => {
    const node = [...el.childNodes].find(n => n.nodeType === 3 && /^\s*-?\d+(\.\d+)?\s*$/.test(n.textContent)); if (!node) return;
    const end = parseFloat(node.textContent), dec = (node.textContent.split(".")[1] || "").trim().length, t0 = performance.now(), D2 = 600;
    const start = from && el.matches(".kpi .v") && from[ix] != null ? from[ix] : 0;
    if (from && start === end) return;
    if (from && el.animate) el.animate([{ transform: `translateY(${dir * 10}px)`, opacity: .35 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
    const step = now => { const k = Math.min(1, (now - t0) / D2), e = 1 - Math.pow(1 - k, 3); node.textContent = (start + (end - start) * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function go() {
  if (location.hash.startsWith("#steal=")) { ls.set("gl.steal", location.hash.slice(7)); history.replaceState(null, "", location.pathname + "#train"); }
  if (location.hash.startsWith("#machine=")) { ls.set("gl.machlink", location.hash.slice(9)); history.replaceState(null, "", location.pathname + "#train"); }
  if (location.hash === "#quick") { ls.set("gl.quick", Date.now()); history.replaceState(null, "", location.pathname + "#train"); if (D) quickLog(); }
  // BS83: shortcut and voice links. #start opens today's session; #log/80x10@2 logs the next set as 80 kg × 10 at 2 in reserve
  if (location.hash.startsWith("#log/")) { const v = parseQuick(decodeURIComponent(location.hash.slice(5))); history.replaceState(null, "", location.pathname + "#train"); if (v) { ls.set("gl.quickv", v); ls.set("gl.quick", Date.now()); if (D) quickLog(); } else quickMsg("That link did not hold a weight and reps, for example 80x10."); }
  if (location.hash === "#start") { history.replaceState(null, "", location.pathname + "#train"); const p = D && planFor(today0()); if (p && p.code) { week = p.week; day = p.code; const rs = dayRows(week, day), x = rs.find(y => loggedSets(y) < y.sets); curEx = x ? slideIx(rs, x) : 0; ls.set("gl.ui", { week, day, ex: curEx }); } else if (D) quickMsg("No session planned today."); }
  if ($("tabs").hidden) return;
  const parts = (location.hash.replace("#", "") || "today").split("/");
  route = parts[0]; subRoute = parts[1] || ""; meSubDone = "";   // a new link may open a You section once
  if (!VIEWS[route]) route = "today";
  if (route !== "train") wake(false);
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.r === route));
  // Kyle 16 Dec 17:40: the big rest timer shows only on Train; on other tabs the countdown sits on the Train tab only.
  $("timer").classList.toggle("away", route !== "train"); if ($("timer").classList.contains("on")) restTab(Math.max(0, Math.round((tEnd - Date.now()) / 1000)));
  const order = ["today", "train", "progress", "plan", "me"], ni = order.indexOf(route), dir = lastRoute === route ? "fade" : (ni >= order.indexOf(lastRoute) ? "left" : "right");
  lastRoute = route;
  render(); scrollTo(0, 0); animateIn(dir);
  const ti = ["today", "train", "progress", "plan"].indexOf(route), ti0 = +($("tabs").style.getPropertyValue("--ti") || 0); if (ti >= 0) { $("tabs").style.setProperty("--ti", ti); if (ti !== ti0) tabFx(ti0, ti); }
}
function render() {
  if (!D) { $("top").innerHTML = `<div class="wrap"><div class="sk" style="width:55%;height:34px"></div><div class="sk" style="width:35%;height:14px;margin-top:8px"></div></div>`; $("view").innerHTML = `<div class="card"><div class="sk" style="width:60%;height:26px"></div><div class="sk" style="height:14px;margin-top:12px"></div><div class="sk" style="height:48px;margin-top:16px"></div><div class="sk" style="height:48px;margin-top:10px"></div></div>`.repeat(2); return; }
  if (route !== "today") document.documentElement.classList.remove("restday");
  VIEWS[route]();
  document.documentElement.classList.toggle("cview", !!CV());
  if (CV() && $("view")) $("view").insertAdjacentHTML("afterbegin", cvBar());
  if (ls.get("gl.machlink", "")) { const t = ls.get("gl.machlink", ""); ls.del("gl.machlink"); setTimeout(() => openMachLink(t), 300); }
  if (ls.get("gl.steal", "")) { const t = ls.get("gl.steal", ""); ls.del("gl.steal"); setTimeout(() => openSteal(t), 300); }
  dskAfter();
  rvAuto();
}
addEventListener("hashchange", go);
/* D20 (Kyle 18 Dec 21:33, Yes): when the Sunday review of the week just ended is not done by 04:00 on the first day of the
   next block week (Monday for most people), the app applies the plan's suggestion to every group that has no decision yet.
   Only that one week, never older weeks; groups with a decision are left alone; groups with no suggestion stay blank
   (blank = HOLD). Done once per week (gl.rvauto); the review shows which groups were applied for you. */
function rvAuto() {
  if (!D || !start || PRACTICE || ls.get("gl.preview") || rvAuto.busy) return;
  const p = planFor(today0()), w = p && p.week ? p.week - 1 : 0; if (w < 1) return;
  const due = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7, 4); if (Date.now() < due) return;
  const done = ls.get("gl.rvauto", {}); if (done[w] || !rows.some(x => x.week === w && loggedSets(x))) return;   // nothing trained that week = nothing to apply
  const r = WR0 + w, rowv = D.review[w] || (D.review[w] = []), data = [], got = [];
  for (const [k, [g, , dec]] of reviewGroups().entries()) {
    if (rv(w, dec)) continue;
    const o = ["ADD", "HOLD", "CUT", "DELOAD"].find(z => String(sugOf(w, k)).toUpperCase().startsWith(z)); if (!o) continue;
    while (rowv.length <= colIdx(dec)) rowv.push(""); rowv[colIdx(dec)] = o; data.push({ range: `'Weekly Review'!${dec}${r}`, values: [[o]] }); got.push([g, o]);
  }
  done[w] = { at: Date.now(), got }; ls.set("gl.rvauto", done);
  if (data.length) { rvAuto.busy = true; enqueue(data).then(ok => { rvAuto.busy = false; if (ok) refresh(false); }, () => { rvAuto.busy = false; }); }
}
const rvAutoLine = w => { const a = (ls.get("gl.rvauto", {}) || {})[w]; return a && a.got && a.got.length ? `<p class="sub rvautol">Applied for you at 04:00 after the review week ended, because no decision was made: ${a.got.map(([g, o]) => esc(g) + " " + o).join(", ")}. You can still change them below.</p>` : ""; };

/* ================= shared header ================= */
const initials = () => (settings.name || "Me").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const avatarBtn = () => `<div class="tbtns"><button type="button" class="fbbtn" data-act="feedback" aria-label="Send feedback"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button><button type="button" class="avatar" data-act="me" aria-label="You and settings">${esc(initials())}</button></div>`;
/* feedback (roadmap 35): a note with the screen and version, appended to the Feedback tab; kept on the phone if offline */
function screenName() { const r = (ls.get("gl.preview") ? "[preview] " : "") + route + (subRoute ? "/" + subRoute : ""); if (route === "train") { const x = (slides(dayRows(week, day))[curEx] || [])[0]; return r + " · " + (week === 0 ? "Intro" : "W" + week) + " " + day + (x ? " · " + nice(x.plain) : ""); } return r; }
/* feedback kinds: pre-sorted so each report goes to the right fix (sent as the Kind column) */
const FBKINDS = [["Bug", "Broken, crashed, wrong data"], ["Visual / layout", "Text spills, alignment, dead space"], ["Confusing / UX", "Unclear or hard to find"],
  ["Missing exercise / equipment", "Library, machine or plate options"], ["Workout / plan logic", "Coach, volume, sets, swaps"], ["Saving / sync", "Did not save, slow, offline"],
  ["Feature idea", "Something new"], ["Works well", "Keep this, do not change it"], ["Other", "Anything else"]];
function openFeedback() {
  let el = $("fbsheet"); if (!el) { el = document.createElement("div"); el.id = "fbsheet"; el.className = "sheet"; document.body.append(el); }
  const where = screenName();
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="fbclose" aria-label="Close">✕</button><h2>Feedback</h2><span></span></div><div class="sheetbody"><section class="card">
    <div class="pq">What kind?</div><div class="fbkinds" data-grp="fbkind">${FBKINDS.map(([k, d], i) => `<button type="button" data-a="fbk" data-v="${k}" class="${i ? "" : "on"}"><b>${k}</b><small>${d}</small></button>`).join("")}</div>
    <textarea id="fbtext" rows="5" placeholder="What happened, or what would make this better?"></textarea>
    <p class="sub">Sent with: ${esc(where)} · v${esc(CFG.version || "")}</p>
    <button type="button" class="btn full" data-act="fbsend">Send</button></section></div>`;
  requestAnimationFrame(() => { el.classList.add("on"); $("fbtext").focus(); });
  el.dataset.where = where;
}
async function sendFeedback(row) {
  const q = ls.get("gl.fbq", []); if (row) q.push(row); if (!q.length) return true;
  try { await api("POST", "/values/" + encodeURIComponent("Feedback!A:E") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { values: q }); ls.set("gl.fbq", []); return true; }
  catch (_) { ls.set("gl.fbq", q); return false; }
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=feedback],[data-act=fbclose],[data-act=fbsend],#fbsheet [data-a=fbk]"); if (!b) return;
  ev.stopImmediatePropagation();
  const el = $("fbsheet");
  if (b.dataset.act === "feedback") return openFeedback();
  if (b.dataset.act === "fbclose") return el.classList.remove("on");
  if (b.dataset.a === "fbk") { b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); return; }
  const t = $("fbtext").value.trim(); if (!t) { $("fbtext").focus(); return; }
  const kind = el.querySelector("[data-a=fbk].on")?.dataset.v || "Bug";
  b.textContent = "Sending…";
  const fr = [new Date().toISOString().slice(0, 16).replace("T", " "), CFG.version || "", el.dataset.where || "", kind, t];
  const [ok] = await Promise.all([sendFeedback(fr.slice()), formFeedback(fr)]);
  b.textContent = ok ? "Sent. Thank you." : "Saved. It sends when you are online.";
  setTimeout(() => el.classList.remove("on"), 900);
});
/* TY17: the week number on Today sits in a thin ring that fills by the training days done this week */
function wkRing(wk) {
  const w = +wk, ds = ["D1", "D2", "D3", "D4", "D5", "D6"].filter(d => dayRows(w, d).length), n = ds.filter(d => dayRows(w, d).some(loggedSets)).length;
  return ds.length ? `<span class="wkring" style="--p:${(n / ds.length).toFixed(3)}" title="${n} of ${ds.length} training days done this week">${esc(wk)}</span>` : esc(wk);
}
function head(title, sub, row2 = "") { return `<div class="wrap"><div class="tr"><div class="ttl"><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div>${avatarBtn()}</div>${row2}</div>`; }
const stepper = (dn, up, label) => `<div class="wk"><button type="button" data-act="${dn}" aria-label="Previous">‹</button><span class="num">${label}</span><button type="button" data-act="${up}" aria-label="Next">›</button></div>`;
const segs = (tab, cur, items) => `<div class="seg" role="tablist">${items.map(([k, l]) => `<a href="#${tab}/${k}" role="tab" class="${k === cur ? "on" : ""}">${l}</a>`).join("")}</div>`;
let subRoute = "";
/* ================= TODAY ================= */
const F = {
  morning: [
    ["Body"], ["I","Weight","kg, morning, after the toilet","num",{auto:"J",autoL:"7-day avg"}],
    ["Recovery"], ["T","Recovery","%","int"], ["U","HRV","ms","num"], ["V","Resting HR","bpm","int"], ["W","Respiratory rate","rpm","num"], ["X","SpO2","%","num"], ["Y","Skin temp","°C from baseline","num",{signed:true}],
    ["Sleep (last night)"], ["Z","Bedtime","","time"], ["AA","Wake time","","time"], ["AB","Time in bed","","hours"], ["AC","Hours of sleep","","hours",{auto:"AE",autoL:"Shortfall h"}],
    ["AD","Sleep needed","","hours"], ["AF","Sleep performance","%","int"], ["AG","Sleep efficiency","%","int"], ["AH","Sleep consistency","%","int"],
    ["AI","Light","","hours"], ["AJ","Deep (SWS)","","hours"], ["AK","REM","","hours",{auto:"AL",autoL:"Restorative h"}], ["AM","Awake","","hours"],
    ["How you feel"], ["AZ","Readiness","1 = flat, 5 = great","scale",{min:1,max:5}], ["SORE","Soreness","your top 3 muscles, on days that train them","sorelist"], ["HUNG","Hunger","asked only while your goal is fat loss","hunglist"]
  ],
  training: [
    ["Session"], ["G","Session done","fills itself when you log your first set","session"], ["H","Low-priority day","drop sets allowed","yn"], ["BA","Session RPE","1–10, whole session","scale",{min:1,max:10}],
    ["Workout (wearable)"], ["AP","Workout strain","","num"], ["AQ","Duration","min","int"], ["AR","Average HR","bpm","int"], ["AS","Max HR","bpm","int"], ["AT","Calories","kcal","int"], ["AU","HR zones 1–3","min","int"], ["AV","HR zones 4–5","min","int"],
    ["From the log"], ["BG","Hard sets done","","ro"], ["BH","Performance vs last week","","ro"]
  ],
  day: [
    ["Food"], ["K","Calories","kcal","int",{target:"Calorie target, now"}], ["L","Protein","g","int",{target:"Protein target"}], ["M","Carbs","g","int",{target:"Carbohydrate target"}], ["N","Fat","g","int",{target:"Fat target"}],
    ["O","Fibre","g","int"], ["P","Water","L","num"], ["Q","Caffeine","mg","int",{target:"Caffeine dose",targetL:"pre-workout"}], ["R","Last caffeine","time","time"], ["S","Creatine taken","","yn"],
    ["Day (wearable)"], ["AO","Day strain","end of day","num"], ["AW","Calories burned","kcal","int"], ["AY","Wearable stress","0–3","num"],
    ["Check-out"], ["BE","Stress","1 = calm, 5 = high","scale",{min:1,max:5}], ["BF","Worst joint pain","0–10","scale",{min:0,max:10}], ["BK","Notes","","text"]
  ]
};
const SECS = [["morning","Morning","Weight, recovery, sleep, how you feel"],["training","Training","Session and workout data"],["day","Food and day","Food, steps, strain, check-out"]];
let tDay = null;  // Daily index (0-based) being edited
const pending = {};  // col -> value waiting to save
let pendTimer = null;

function dval(i, col) { if (col.startsWith("s:")) return (ls.get("gl.sore", {})[dayKey(i)] || {})[col.slice(2)] ?? ""; return (D.daily[i] || [])[colIdx(col)] ?? ""; }
/* soreness: asked only where an answer changes a decision. It is rated for the 3 review groups (the person's top 3
   muscles, see RV_SLOTS; Daily BB, BC, BD), and only on a day that trains them. Soreness alone never holds sets
   (rule R5, see sugOf): it counts only beside a drop in logged performance.
   Order: the priority ranking first, then the session order. ("s:" columns: phone-only, not asked.) */
const dayKey = i => { const d = dateForIndex(i); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
function dayMuscles(i) {
  const p = planFor(dateForIndex(i)); if (!p || !p.code || !D) return [];
  const lib = libList(), seen = [];
  for (const x of dayRows(p.week, p.code)) {
    const e = lib.find(v => v.name === x.plain);
    const gs = e ? Object.keys(PB_GROUPS).filter(g => pbGcred(e.cred, g) >= 1) : [guessGroup(x.plain || x.name || "")];
    gs.forEach(g => { if (PB_GROUPS[g] && !seen.includes(g)) seen.push(g); });
  }
  const pr = settings.priority || [];
  return seen.sort((a, b) => ((pr.indexOf(a) + 1) || 99) - ((pr.indexOf(b) + 1) || 99) || seen.indexOf(a) - seen.indexOf(b));
}
const soreFields = i => hiddenF("SORE") ? [] : dayMuscles(i).filter(g => soreCol()[g]).map((g, k) => [soreCol()[g] || "s:" + g, "Soreness: " + g.toLowerCase(), k ? "" : "1 = none, 5 = very", "scale", { min: 1, max: 5 }]);
// the fields of a section for one day: the soreness placeholder becomes one row per muscle trained that day
// "Session done" (type session) fills itself from the first logged set, so it is not shown or counted
// Hunger (rule R9): asked only in a cut, because only there does the answer change a suggestion. Daily column BL since 1.99.0.
const fieldsOf = (key, i) => F[key].flatMap(f => f[3] === "sorelist" ? soreFields(i) : f[3] === "hunglist" ? (goalMode() === "cut" && !hiddenF("HUNG") ? [["BL", "Hunger", "1 = none, 5 = very hungry", "scale", { min: 1, max: 5 }]] : []) : f[3] === "session" ? [] : [f]);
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
  if (type === "time") v = String(v).slice(0, 5);
  const im = type === "int" ? "numeric" : (type === "text" || type === "time") ? "text" : "decimal";
  const extra = [];
  if (o.auto) { const a = dval(i, o.auto); if (a !== "") extra.push(`${o.autoL}: <b>${esc(a)}</b>`); }
  if (o.target) { const t = tgt(o.target); if (t !== "") extra.push(`${o.targetL || "Target"}: <b>${esc(t)}</b>`); }
  if (type === "text") ctl = `<input id="${id}" type="text" class="txt" data-col="${col}" data-type="${type}" value="${esc(v)}" autocomplete="off">`;
  else if (type === "time") ctl = `<input id="${id}" type="time" data-col="${col}" data-type="${type}" value="${esc(v)}">`;
  else if (type === "hours") {   // two number boxes: the iPhone number pad has no ":" key
    const n = num(dval(i, col)), H = n == null ? "" : Math.floor(n), M = n == null ? "" : String(Math.round((n - Math.floor(n)) * 60)).padStart(2, "0");
    ctl = `<div class="hm"><input id="${id}" inputmode="numeric" data-col="${col}" data-hm="h" value="${H}" placeholder="0" aria-label="${esc(label)} hours" autocomplete="off"><span>h</span><input inputmode="numeric" data-col="${col}" data-hm="m" value="${M}" placeholder="00" aria-label="${esc(label)} minutes" autocomplete="off"><span>m</span></div>`;
  }
  else ctl = `${o.signed ? `<div class="pmrow"><button type="button" class="pm" data-act="pm" data-for="${id}" aria-label="Change plus or minus">±</button>` : ""}<input id="${id}" inputmode="${im}" data-col="${col}" data-type="${type}" value="${esc(v)}" autocomplete="off">${o.signed ? "</div>" : ""}`;
  return `<div class="f ${type === "text" ? "wide" : "tile"}" data-col="${col}"><label for="${id}">${esc(label)}${unit ? `<span class="u">${esc(unit)}</span>` : ""}</label>${ctl}<div class="fx">${extra.join(" · ")}</div></div>`;
}
/* fields you never use can be hidden (You › Check-in fields); fields you skip for one day still count as done */
const hiddenF = c => (settings.hideF || []).includes(c);
const skipKey = i => "gl.skip." + i, skippedF = (i, c) => (ls.get(skipKey(i), []) || []).includes(c);
function secCount(i, key) { const fs = fieldsOf(key, i).filter(f => f.length > 1 && f[3] !== "ro" && f[3] !== "text" && !hiddenF(f[0]));   /* free-text Notes are optional: they never count toward done */ return [fs.filter(f => dval(i, f[0]) !== "" || skippedF(i, f[0])).length, fs.length]; }

/* TD1 (lab 2): a greeting by the time of day, written out letter by letter the first time in each part of the day */
function greetLine() {
  const hr = new Date().getHours(), part = hr < 5 ? "evening" : hr < 12 ? "morning" : hr < 18 ? "afternoon" : "evening";
  const nm = (settings.name || "").trim().split(/\s+/)[0], txt = "Good " + part + (nm ? ", " + nm : "") + ".";
  const key = today0().getTime() + part, fresh = ls.get("gl.greet", "") !== key && !reduceMotion; if (fresh) ls.set("gl.greet", key);
  return `<p class="greet${fresh ? " typing" : ""}" style="--n:${txt.length}"><span>${esc(txt)}</span></p>`;
}
function viewToday() {
  const t0 = today0();
  if (tDay == null) tDay = Math.min(Math.max(0, dailyIndexFor(t0)), D.daily.length - 1);
  const i = tDay, dt = dateForIndex(i), p = planFor(dt);
  const isToday = dt.getTime() === t0.getTime();
  const pcode = p?.code, pname = pcode ? (p.week === 0 ? INTRO[pcode][1] : (sessNames[pcode] || pcode)).replace(" - ", ": ") : "Rest day";
  const wk = dval(i, "C") || (p && p.week != null ? String(p.week) : ""), phase = dval(i, "E");   // a row with no week number in the sheet falls back to the plan's week
  $("top").innerHTML = head(isToday ? "Today" : esc(fmtDate(dt)), `${esc(fmtDate(dt))} · ${p && p.pre ? "Before your start" : wk === "0" ? "Intro" : wk ? "Week " + wkRing(wk) : "After the block"}${phase && phase !== "Intro" && !(p && p.pre) ? " · " + esc(phase) : ""}`,
    `<div class="row2"><div class="daynav"><button class="iconbtn" type="button" data-act="dprev" aria-label="Previous day">‹</button><button class="iconbtn" type="button" data-act="dnext" aria-label="Next day">›</button></div>${isToday ? "" : `<button type="button" class="linkbtn" data-act="dtoday">Back to today</button>`}</div>`);
  // a rest day has no Training section, unless that day already holds training data (a session done on a day off)
  const noTrain = !pcode && !secCount(i, "training")[0] && !/^(I|D)\d/.test(dval(i, "G"));
  document.documentElement.classList.toggle("restday", noTrain && !(p && p.pre));   // D13: a rest day changes only the background (DR4 dots, DR5 wash, DR6 soft shadows, DR8 blue-grey dots)
  const hr = new Date().getHours(), openKey = !isToday ? "" : hr < 11 ? "morning" : hr < 19 && !noTrain ? "training" : "day";
  const sdone = !!(pcode && dayDone(p.week, pcode)), parts = dayParts(i), allDone = parts.every(q => q[1]);
  const rd = sdone ? { lvl: "done", text: allDone ? "Everything logged. Eat well, sleep 8 h, grow." : "Session done. Now food, protein and sleep." } : readiness(i, pcode, p?.week);
  const ilS = isToday && !sdone ? illState() : null;   // while ill or on a step back, that line replaces the readiness line
  let h = `<section class="card plancard ${sdone ? "sdone" : ""} ${allDone ? "alldone" : ""}">${allDone ? `<div class="dayok"><b>Day complete</b><span>${parts.length} of ${parts.length}</span></div>` : ""}<div class="plan"><div><div class="sub">${sdone ? "Done ✓" : "Plan"}</div><b>${esc(pname)}</b>${rd && !ilS ? `<div class="ready r-${rd.lvl}">${esc(rd.text)}${rd.lvl === "low" && pcode ? ((ls.get("gl.mode", {})[p.week + "|" + pcode] || {}).lpd ? ` <button type="button" class="linkbtn" data-act="shrink" data-w="${p.week}" data-d="${pcode}" data-v="0">Low-priority day on · undo</button>` : ` <button type="button" class="linkbtn" data-act="shrink" data-w="${p.week}" data-d="${pcode}" data-v="1">Use low-priority day</button>`) : ""}</div>` : ""}${isToday && !sdone ? illLine() : ""}</div>${pcode ? (sdone ? `<button type="button" class="btn alt" data-act="todayrecap" data-w="${p.week}" data-d="${pcode}">Recap</button>` : `<a class="btn" href="#train" data-act="totrain" data-w="${p.week}" data-d="${pcode}" style="display:grid;place-items:center;text-decoration:none">Train</a>`) : ""}</div>
    <div class="dayprog" aria-label="Today's progress">${parts.map(([l, ok]) => `<span class="${ok ? "ok" : ""}">${ok ? "✓ " : ""}${l}</span>`).join("")}</div>${isToday && !sdone ? illRow(p?.week ?? "", pcode) : ""}</section>`;
  if (isToday && !(p && p.pre)) h = greetLine() + h;   // TD1 (lab 2)
  if (p && p.pre) h = `<section class="card plancard prestart"><div class="plan"><div><div class="sub">Plan</div><b>Nothing here but us chickens</b>
    <div class="ready">Your first session is ${esc(fmtDate(start))}. Until then there is nothing to do. Look around, and log a check-in below if you like.</div></div></div></section>`;
  h = privacyLine() + pracOffer() + h;   // BS73: offered once, on first use
  h += nudges(i, isToday);
  for (const [key, title, sub] of SECS) {
    if (key === "training" && ((p && p.pre) || noTrain)) continue;   // nothing to train before the first session or on a rest day
    const [n, tot] = secCount(i, key);
    h += `<details class="sec" data-sec="${key}" ${((key === openKey || (!openKey && key === "morning")) && !secFolded.has(dayKey(i) + "|" + key)) || (pasteOpen && pasteSec === key) ? "open" : ""}><summary><div><h2>${title}</h2><div class="sub">${sub}</div></div><span class="tick ${n === tot ? "ok" : ""}">${n}/${tot}</span></summary><div class="secbody">`;
    if (key !== "day") h += pasteSec === key && pasteOpen ? pasteCard(i) : pasteTile(key);   // Kyle 18 Dec: a clear button where the numbers go
    let buf = [];
    const flushBuf = () => { if (buf.length) h += `<div class="g2">${buf.join("")}</div>`; buf = []; };
    const vis = []; for (const f of fieldsOf(key, i)) { if (f.length > 1 && hiddenF(f[0])) continue; if (f.length === 1 && vis.length && vis[vis.length - 1].length === 1) vis.pop(); vis.push(f); }
    if (vis.length && vis[vis.length - 1].length === 1) vis.pop();
    for (const f of vis) {
      if (f.length === 1) { flushBuf(); if (key === "morning" && f[0] === "Sleep (last night)") h += nightAsk(i); if (key === "day" && /wearable|Check-out/.test(f[0]) && !h.includes("nightfood", h.lastIndexOf("<details"))) h += nightFood(i); h += `<h3>${esc(f[0])}</h3>`; continue; }
      let html = field(i, f); if (skippedF(i, f[0]) && dval(i, f[0]) === "") html = html.replace('class="f', 'class="f skipped');
      if (/class="f (wide)/.test(html)) { flushBuf(); h += html; } else buf.push(html);
    }
    flushBuf();
    { const sec0 = h.lastIndexOf("<details"); if (key === "morning" && !h.includes("nightask", sec0)) h += nightAsk(i); if (key === "day" && !h.includes("nightfood", sec0)) h += nightFood(i); }
    const sk = fieldsOf(key, i).some(f => f.length > 1 && skippedF(i, f[0]) && dval(i, f[0]) === "");
    h += n < tot ? `<button type="button" class="linkbtn skiprest" data-act="skiprest" data-sec="${key}">Not today: count the empty ones as done</button>` : sk ? `<button type="button" class="linkbtn skiprest" data-act="unskip" data-sec="${key}">Undo "not today"</button>` : "";
    h += `</div></details>`;
  }
  $("view").innerHTML = h;
  if (isToday && allDone && ls.get("gl.dayDone") !== t0.toDateString()) { ls.set("gl.dayDone", t0.toDateString()); setTimeout(() => { dayStamp(); celebrate(document.querySelector(".plancard"), 46, true); }, 350); }
}
/* Paste stats (Kyle's 18 Dec note): paste a block of numbers from another app (a markdown table, a list copied from a
   spreadsheet, or "Label: value" lines). The app matches each label to a Daily field, shows the matches, and fills the
   day on screen when the user taps Fill. Only empty fields are filled, unless the user ticks "Replace". */
const PASTE_F = [   // column, words that name it (most specific first), context: w = workout block, f = food block
  ["AP", ["workout strain", "activity strain", "exercise strain"]], ["AO", ["day strain", "daily strain"]], ["AO", ["strain"], "!w"], ["AP", ["strain"], "w"],
  ["AQ", ["workout duration", "workout minutes", "duration", "workout time", "minutes"]],
  ["AR", ["average hr", "avg hr", "average heart rate", "avg heart rate", "mean hr"]], ["AS", ["max hr", "maximum hr", "max heart rate", "peak hr", "peak heart rate"]],
  ["AU", ["hr zones 1-3", "zones 1-3", "zone 1-3", "hr zone 1-3"]], ["AV", ["hr zones 4-5", "zones 4-5", "zone 4-5", "hr zone 4-5"]],
  ["AW", ["day calories burned", "total calories burned", "day calories", "calories burned today"]], ["AW", ["calories burned", "calories out", "energy burned"], "!w"],
  ["AT", ["workout calories", "active calories", "calories burned", "energy burned", "calories", "kcal", "energy"], "w"],
  ["K", ["calories eaten", "food calories", "calories in", "calories", "energy", "kcal"], "f"],
  ["L", ["protein"]], ["M", ["carbohydrates", "carbohydrate", "carbs"]], ["N", ["fat"]], ["O", ["fibre", "fiber"]], ["P", ["water"]], ["Q", ["caffeine"]],
  ["AX", ["steps", "step count"]], ["AY", ["whoop stress", "stress monitor", "wearable stress"]],
  ["T", ["recovery score", "recovery"]], ["U", ["heart rate variability", "hrv"]], ["V", ["resting heart rate", "resting hr", "rhr"]], ["W", ["respiratory rate", "breathing rate"]],
  ["X", ["blood oxygen", "spo2", "sp02", "oxygen"]], ["Y", ["skin temperature", "skin temp"]],
  ["AB", ["time in bed"]], ["AD", ["sleep needed", "sleep need"]], ["AF", ["sleep performance"]], ["AG", ["sleep efficiency"]], ["AH", ["sleep consistency"]],
  ["AI", ["light sleep", "light"]], ["AJ", ["deep sleep", "slow wave", "deep", "sws"]], ["AK", ["rem sleep", "rem"]], ["AM", ["awake time", "time awake", "awake"]],
  ["Z", ["bedtime", "bed time", "fell asleep", "sleep start"]], ["AA", ["wake time", "woke up", "wake up", "sleep end"]],
  ["AC", ["hours of sleep", "total sleep", "time asleep", "hours asleep", "sleep duration", "sleep"]],
  ["I", ["body weight", "bodyweight", "weight"]]
];
const pasteType = col => (Object.values(F).flat().find(f => f[0] === col) || [])[3] || (col === "AX" ? "int" : "num");
const PASTE_NM = { AX: "Steps", AT: "Workout calories", K: "Food calories", AQ: "Workout duration", AO: "Day strain", AY: "Wearable stress" };
const pasteName = col => PASTE_NM[col] || (Object.values(F).flat().find(f => f[0] === col) || [, col])[1];
const PASTE_SECT = { AP: "training", AQ: "training", AR: "training", AS: "training", AT: "training", AU: "training", AV: "training" };
// one value as the Daily field wants it, or null
function pasteVal(col, raw) {
  const t = ["AU", "AV"].includes(col) ? "num" : pasteType(col), s = String(raw).trim();   // zone minutes keep their decimal, as the sheet does
  if (t === "time") { const m = s.match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?/i); if (!m) return null; let h = +m[1]; if (m[3]) h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0); return String(h).padStart(2, "0") + ":" + m[2]; }
  const hm = s.match(/^(\d+)\s*h(?:ours?|rs?)?\s*(?:(\d+)\s*m(?:in(?:utes?)?)?)?$/i) || s.match(/^(\d+):(\d{2})$/);
  if (t === "hours") { if (hm) return String(Math.round((+hm[1] + (+hm[2] || 0) / 60) * 100) / 100); const n = num(s); return n == null ? null : String(/min/i.test(s) ? Math.round(n / 60 * 100) / 100 : n); }
  if (col === "AQ" && hm) return String(+hm[1] * 60 + (+hm[2] || 0));
  let n = num(s.replace(/,(?=\d{3}\b)/g, "")); if (n == null) return null;
  if (col === "I" && /\blb/i.test(s)) n = Math.round(n * 0.45359237 * 10) / 10;
  if (col === "P" && /\bml\b/i.test(s)) n = Math.round(n / 10) / 100;
  return String(t === "int" ? Math.round(n) : n);
}
// the text -> [{label, raw, col}] ; col "" = no match
function pasteParse(text) {
  const lines = String(text || "").replace(/[–—]/g, "-").split(/\r?\n/).map(l => l.trim()).filter(Boolean), out = [];
  for (const l of lines) {
    if (/^\|?\s*:?-{2,}/.test(l)) continue;   // markdown table rule line
    let label, raw;
    const cells = l.includes("|") ? l.split("|").map(c => c.trim()).filter(Boolean) : l.includes("\t") ? l.split("\t").map(c => c.trim()).filter(Boolean) : null;
    if (cells && cells.length >= 2) { label = cells[0]; raw = cells.slice(1).join(" "); }
    else { const m = l.match(/^([^:]*[a-z][^:]*?)\s*:\s+(.+)$/i) || l.match(/^(.*?[a-z%)])\s*[:=]?\s+(-?[\d.,:]+.*)$/i) || l.match(/^(.*?)\s*:\s*(.+)$/); if (!m) continue; label = m[1]; raw = m[2]; }
    label = label.replace(/[*_`]/g, "").trim(); raw = raw.replace(/[*_`]/g, "").trim();
    if (!/\d/.test(raw) || /^(stat|metric|field|name)$/i.test(label)) continue;
    out.push({ label, raw, col: "" });
  }
  const has = re => out.some(r => re.test(r.label.toLowerCase()));
  const ctx = { w: has(/workout|avg hr|average hr|max hr|zone|duration|activity strain/), f: has(/protein|carb|fat|fibre|fiber/) };
  const used = new Set();
  for (const r of out) {
    const lab = r.label.toLowerCase().replace(/\s+/g, " ").replace(/\(.*?\)/g, "").trim();
    for (const [col, words, c] of PASTE_F) {
      if (c && (c[0] === "!" ? ctx[c.slice(1)] : !ctx[c])) continue;
      if (used.has(col) || !words.some(w => lab === w || new RegExp("(^|\\b)" + w.replace(/[-]/g, "\\-") + "(\\b|$)").test(lab))) continue;
      r.col = col; used.add(col); break;
    }
  }
  return out;
}
let pasteOpen = false, pasteRows = null, pasteRepl = false, pasteSec = "";
const pasteTile = key => `<button type="button" class="pastetile" data-act="pasteopen" data-sec="${key}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5V3.6c0-.9.7-1.6 1.6-1.6h2.8c.9 0 1.6.7 1.6 1.6v.9M8.5 10h7M8.5 13.5h7M8.5 17h4"/></svg><span><b>Paste stats</b><small>From Whoop or another app. The app fills the boxes.</small></span><i aria-hidden="true">›</i></button>`;
function pasteCard(i) {
  const opts = cur => `<option value="">Do not fill</option>${[...new Set(PASTE_F.map(p => p[0]))].map(c => `<option value="${c}" ${c === cur ? "selected" : ""}>${esc(pasteName(c))}</option>`).join("")}`;
  let rows = "";
  if (pasteRows) rows = pasteRows.length ? `<div class="pstrows">${pasteRows.map((r, k) => { const v = r.col ? pasteVal(r.col, r.raw) : null, old = r.col ? dval(i, r.col) : "";
      return `<div class="pstrow"><span class="pstl">${esc(r.label)} <b>${esc(r.raw)}</b></span><select data-pastecol="${k}" aria-label="Field for ${esc(r.label)}">${opts(r.col)}</select>${r.col && v == null ? `<span class="pstn bad">Not a number this field takes</span>` : r.col && old !== "" ? `<span class="pstn">${pasteRepl ? "Replaces" : "Keeps"} ${esc(old)}</span>` : ""}</div>`; }).join("")}</div>
    <label class="pstrep"><input type="checkbox" data-act="pasterepl" ${pasteRepl ? "checked" : ""}> Replace numbers that are already there</label>
    <button type="button" class="btn full" data-act="pastefill">Fill ${pasteFillList(i).length} field${pasteFillList(i).length === 1 ? "" : "s"} for ${esc(fmtDate(dateForIndex(i)))}</button>` : `<p class="msg warn">No numbers with a name were found. Paste one stat per line, for example "Average HR 120 bpm".</p>`;
  return `<div class="pastecard"><div class="psthead"><b>Paste stats</b><button type="button" class="iconbtn pstx" data-act="pasteclose" aria-label="Close">×</button></div>
    <p class="sub">Copy the numbers from Whoop or another app and paste them here. They go to ${esc(fmtDate(dateForIndex(i)))}.</p>
    <textarea id="pastebox" rows="6" placeholder="Recovery: 67 %&#10;HRV: 54 ms&#10;Workout strain: 13.8"></textarea>
    ${pasteRows ? "" : `<button type="button" class="btn full" data-act="pasteread">Read the numbers</button>`}${rows}${pasteRows ? `<button type="button" class="linkbtn pstagain" data-act="pasteread">Read again</button>` : ""}</div>`;
}
const pasteFillList = i => (pasteRows || []).filter(r => r.col).map(r => [r.col, pasteVal(r.col, r.raw)]).filter(([c, v]) => v != null && (pasteRepl || dval(i, c) === ""));
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act^=paste]"); if (!b) return;
  const act = b.dataset.act;
  if (act === "pasteopen") { pasteOpen = true; pasteSec = b.dataset.sec || "morning"; pasteRows = null; render(); setTimeout(() => { const c = document.querySelector(".pastecard"); if (c) c.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" }); $("pastebox")?.focus({ preventScroll: true }); }, 0); }
  else if (act === "pasteclose") { pasteOpen = false; pasteRows = null; render(); }
  else if (act === "pasteread") { const t = $("pastebox").value; pasteRows = pasteParse(t); render(); $("pastebox").value = t; }
  else if (act === "pasterepl") { pasteRepl = b.checked; const t = $("pastebox")?.value || ""; render(); if ($("pastebox")) $("pastebox").value = t; }
  else if (act === "pastefill") {
    const list = pasteFillList(tDay); if (!list.length) return;
    list.forEach(([c, v]) => queueCell(c, v)); clearTimeout(pendTimer); saveCells();
    pasteOpen = false; pasteRows = null; render();
  }
});
document.addEventListener("change", ev => { const s = ev.target.closest("[data-pastecol]"); if (!s || !pasteRows) return; pasteRows[+s.dataset.pastecol].col = s.value; const t = $("pastebox")?.value || ""; render(); if ($("pastebox")) $("pastebox").value = t; });
/* the day's checklist: the session (if one is planned) plus each check-in section (training section only on a training day) */
const CORE_F = ["I", "AC", "K", "L"];   // weight, sleep, calories, protein
function dayParts(i) {
  const p = planFor(dateForIndex(i)), out = [];
  if (p && p.code) out.push(["Session", dayDone(p.week, p.code)]);
  if (settings.dayCore) { const fs = CORE_F.filter(c => !hiddenF(c)); out.push(["Core check-in", fs.every(c => dval(i, c) !== "" || skippedF(i, c))]); return out; }
  for (const [k, title] of SECS) { if (k === "training" && !(p && p.code)) continue; const [n, t] = secCount(i, k); out.push([title, n === t]); }
  return out;
}
/* confetti burst from an element; shapes come from the theme (--cf) */
function celebrate(el, n = 40, big) {
  if (reduceMotion || !el) return;
  if (big) pfxAt(el, "ui/confetti", {}, { ramp: "orange", scale: 1.9, smooth: true, dy: -30 });   /* PX35 */
  const R = el.getBoundingClientRect(), cs = getComputedStyle(document.documentElement), shapes = (cs.getPropertyValue("--cf").replace(/['"]/g, "").trim() || "■ ▲ ●").split(/\s+/), cols = ["--red", "--cyan", "--pink", "--grn"].map(v => cssCol(v, "#FF5A1F"));
  const box = document.createElement("div"); box.className = "confetti"; box.style.left = R.left + R.width / 2 + "px"; box.style.top = R.top + Math.min(R.height / 2, 80) + "px";
  for (let k = 0; k < n; k++) { const sp = document.createElement("i"), a = Math.random() * Math.PI * 2, d = (big ? 90 : 50) + Math.random() * (big ? 170 : 90);
    sp.textContent = shapes[k % shapes.length]; sp.style.setProperty("--dx", Math.cos(a) * d + "px"); sp.style.setProperty("--dy", Math.sin(a) * d - (big ? 60 : 30) + "px"); sp.style.setProperty("--r", (Math.random() * 720 - 360) + "deg");
    sp.style.color = cols[k % cols.length]; sp.style.fontSize = (10 + Math.random() * (big ? 16 : 10)) + "px"; sp.style.animationDelay = Math.random() * 120 + "ms"; box.append(sp); }
  document.body.append(box); setTimeout(() => box.remove(), 1900);
  if (big) el.classList.add("popped");
}
/* Recovery rules on Today (Recovery Encyclopedia 24.3; thresholds are Grade D choices). No wearable score makes a decision.
   R1 effort cap: Readiness 2 or less, or one night under 6 h (typed time in bed under 6.5 h when hours of sleep are blank).
      Train. Every set stops with 2+ reps in reserve; no failure or all-out sets.
   R2 short session (low-priority day): Readiness 2 or less AND (that short night OR yesterday's stress 4-5);
      or 2 short nights in a row; or one night under 4 h. One night or one stress rating alone never shortens the session.
   Soreness alone never changes the week (R5, see sugOf). Every message says train: none offers a day off. */
/* The shared baseline function (1.67.0; Recovery Encyclopedia 24.2, build step 3 of 24.4). Every threshold is a Grade D choice.
   A signal is judged against the person's own recent normal, never against other people:
   - baseline = days -35 to -8 before day i; centre = median; spread = MAD x 1.4826, never under the signal's floor;
   - values beyond 3.5 robust SD are left out (24.5); no gap is filled; a gap of 14 days or more restarts the baseline;
   - the current value is the 7-day mean (4 or more valid days); a flag = more than 0.5 SD in the bad direction;
   - below the minimum data (10 days for check-ins, 14 nights for a wearable) there is no baseline yet.
   get(k) returns the value of day k, or null. opt: { floor, need, bad: -1 (lower is worse) or 1 (higher is worse) }. */
/* R10, "I feel ill" (Recovery Encyclopedia 18.2-18.3, 24.3; Kyle 13 Dec: the lifter may say it, the app then adjusts the
   training; the app never says it first; training words only, no card). settings.ill = { from, kind: "head" | "body", better,
   s2, s3 }. While ill: head = effort cap, body = no training. After "I feel better": day 1 = easy movement, no lifting;
   the next session = half of the sets with 4+ reps in reserve; the session after = three quarters with 2-3 in reserve;
   then the plan. A head cold of 3 days or less skips the stages. settings.illLog keeps the past spans: those days and the
   7 days after them are left out of every baseline. No sensor sets or clears it. Not built: the research's follow-up
   question and its card. */
const illSpan = il => Math.round((Date.parse(il.better) - Date.parse(il.from)) / dayMs);
function illState(w, d) {
  const il = settings.ill; if (!il || !il.from) return null;
  const t = isoDay(today0()); if (t < il.from) return null;
  if (!il.better) return { on: true, kind: il.kind };
  if (il.kind === "head" && illSpan(il) <= 3) return null;
  if (t === il.better) return { stage: 1 };
  if (w == null) { const p = planFor(today0()); if (!p || !p.code) return il.s3 ? null : { stage: il.s2 ? 3 : 2, rest: true }; w = p.week; d = p.code; }
  const k = w + "|" + d, tk = (p => p && p.code ? p.week + "|" + p.code : "")(planFor(today0()));
  if (il.s2 === k) return { stage: 2 }; if (il.s3 === k) return { stage: 3 };
  if (k !== tk) return null;
  if (!il.s2) { il.s2 = k; il.d2 = t; saveSettings(); return { stage: 2 }; }
  if (!il.s3 && il.d2 < t) { il.s3 = k; saveSettings(); return { stage: 3 }; }
  return null;
}
function illSet(kind) { settings.ill = { from: isoDay(today0()), kind }; saveSettings(); }
function illBetter() { const il = settings.ill; if (!il || il.better) return; il.better = isoDay(today0()); settings.illLog = [...(settings.illLog || []), [il.from, il.better]].slice(-20); saveSettings(); }
function illClear() { const il = settings.ill; if (il && il.better) settings.illLog = (settings.illLog || []).filter(e => e[0] !== il.from); delete settings.ill; saveSettings(); }
const illOut = i => { const t = isoDay(dateForIndex(i)), il = settings.ill, add7 = e => isoDay(new Date(Date.parse(e + "T00:00:00") + 7 * dayMs));
  return (il && !il.better && t >= il.from) || (settings.illLog || []).some(e => t >= e[0] && t <= add7(e[1])); };
const ILL_TXT = { head: "Head cold: train if you want to. Every set stops with 2+ reps in reserve.", body: "No training today. The session stays in your plan.",
  1: "First day back: a walk or easy cardio, 30 min or less. No lifting today.", 2: "Second step back: half of the sets, 4+ reps in reserve.", 3: "Third step back: three quarters of the sets, 2 to 3 reps in reserve." };
const illRow = (w, d) => illState() ? "" : `<button type="button" class="illrow" data-act="illask" data-w="${w}" data-d="${d || ""}"><span>Not up to it today? Change today's training.</span><span aria-hidden="true">›</span></button>`;
function illLine() {
  const st = illState(); if (!st) return "";   // F7 = C (Kyle 17 Dec 22:12): the ask is a quiet row at the bottom of the card (illRow), never the word "ill"
  if (st.on) return `<div class="ready r-low illline">${ILL_TXT[st.kind]} <button type="button" class="linkbtn" data-act="illbetter">I feel better</button> <button type="button" class="linkbtn" data-act="illclear">Undo</button></div>`;
  return `<div class="ready r-mid illline">${st.rest && st.stage > 1 ? "Next session: " + ILL_TXT[st.stage].replace(/^\w+ step back: /, "") : ILL_TXT[st.stage]} <button type="button" class="linkbtn" data-act="illclear">Back to the plan</button></div>`;
}
function baseStat(i, get, opt) {
  const vals = []; let gap = 0;
  for (let k = i - 8; k >= i - 35 && k >= 0; k--) { const v = get(k); if (v == null || !isFinite(v)) { if (++gap >= 14) break; continue; } gap = 0; vals.push(v); }
  const med = a => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const out = { n: vals.length, need: opt.need, ready: false, centre: null, sd: null, cur: null, z: null, flag: false };
  if (vals.length < opt.need) return out;
  let c = med(vals), sd = Math.max(opt.floor, med(vals.map(v => Math.abs(v - c))) * 1.4826);
  const kept = vals.filter(v => Math.abs(v - c) <= 3.5 * sd); if (kept.length >= opt.need && kept.length < vals.length) { out.n = kept.length; c = med(kept); sd = Math.max(opt.floor, med(kept.map(v => Math.abs(v - c))) * 1.4826); }
  const week = []; for (let k = i; k > i - 7 && k >= 0; k--) { const v = get(k); if (v != null && isFinite(v)) week.push(v); }
  out.ready = true; out.centre = c; out.sd = sd;
  if (week.length >= 4) { out.cur = week.reduce((a, b) => a + b, 0) / week.length; out.z = (out.cur - c) / sd; out.flag = out.z * opt.bad > 0.5; }
  return out;
}
const BASE = { ready: { col: "AZ", floor: 0.5, need: 10, bad: -1 }, hrv: { col: "U", floor: 0.10, need: 14, bad: -1, ln: true }, rhr: { col: "V", floor: 2, need: 14, bad: 1 } };
const baseOfSig = (i, k) => { const b = BASE[k]; return baseStat(i, d => { if (illOut(d) || (k !== "ready" && wearOut(d))) return null; const v = num(dval(d, b.col)); return v == null || (b.ln && v <= 0) ? null : b.ln ? Math.log(v) : v; }, b); };
/* autonomic flag (R8): the 7-day HRV is down or the 7-day resting heart rate is up against the person's own baseline.
   The two count once. It never acts alone: it is only a second signal beside a low Readiness check-in (R2). */
const autoFlag = i => baseOfSig(i, "hrv").flag || baseOfSig(i, "rhr").flag;
const nightH = i => { const s = num(dval(i, "AC")); if (s != null) return s; const b = num(dval(i, "AB")); return b == null ? null : b - 0.5; };

/* ===== Recovery build steps 5 to 7 (1.90.0; Recovery Encyclopedia 24.4, 24.5, 18.2-18.3, 22.3, 23.5-23.7) =====
   Every threshold is a Grade D choice. Training words only: the app names no cause and gives no health advice.
   Day marks = what the person tells the app about one day. They are stored on this phone (gl.marks, by date) and in Daily BM.
     alc, heat, tz (zones, + east, - west): last night's context. That night is left out of the HRV and resting heart
       rate baseline (24.5). tz leaves out 1 day per zone east and half a day per zone west, from 3 zones. heat leaves
       nights out only when it is frequent (4 or more marks in the 14 days around the night).
   settings.wearSince (date): a new device. Older nights do not count for the HRV and resting heart rate baseline. */
/* Day marks in the sheet (Daily BM, one cell per day; words split by a space):
     alc, heat, tz+3 / tz-4 = that night's marks; dl6 = a deload for week 6 was accepted on this day; mw = a maintenance
     week starts on this day (7 days). The phone copy (gl.marks, settings.deloadW, settings.maintWk) stays the working copy
     and the fallback. On load, a day with a filled cell follows the sheet; an empty cell changes nothing on the phone, so a
     mark that was removed on another phone can stay here until it is removed here too. settings.deloadBase stays on the phone. */
const MARKC = 64;
const marksCell = i => { const m = (ls.get("gl.marks", {}) || {})[dayKey(i)] || {}, t = [];
  if (m.alc) t.push("alc"); if (m.heat) t.push("heat"); if (m.tz) t.push("tz" + (m.tz > 0 ? "+" : "") + m.tz);
  const at = settings.deloadAt || {}; (settings.deloadW || []).forEach(w => { if (at[w] === dayKey(i)) t.push("dl" + w); });
  if (settings.maintWk && settings.maintWk.from === dayKey(i)) t.push("mw"); if (m.gym) t.push("gym:" + m.gym); return t.join(" "); };
function marksWrite(i) {
  if (i == null || i < 0 || i > DLAST - D0 || !settings.sheetId || !(ls.get("gl.grid65", {}) || {})[settings.sheetId]) return;
  const v = marksCell(i), row = D && D.daily ? (D.daily[i] = D.daily[i] || []) : null; if (row) { while (row.length <= MARKC) row.push(""); row[MARKC] = v; ls.set("gl.cache", D); }
  enqueue([{ range: `Daily!BM${D0 + i}`, values: [[v]] }]);
}
function marksSync() {
  const sid = settings.sheetId; if (!sid || !D || !D.daily || !(ls.get("gl.grid65", {}) || {})[sid]) return;
  const all = ls.get("gl.marks", {}) || {}, dl = new Set(settings.deloadW || []), at = Object.assign({}, settings.deloadAt); let mw = settings.maintWk, ch = false, chS = false;
  D.daily.forEach((row, i) => { const c = String((row || [])[MARKC] || "").trim(); if (!c) return; const m = {}, key = dayKey(i);
    c.split(/\s+/).forEach(t => { let x; if (t === "alc" || t === "heat") m[t] = 1; else if ((x = /^tz([+-]\d+)$/.exec(t))) m.tz = +x[1]; else if ((x = /^gym:(\S+)$/.exec(t))) m.gym = x[1];
      else if ((x = /^dl(\d+)$/.exec(t))) { if (!dl.has(+x[1])) { dl.add(+x[1]); chS = true; } if (at[+x[1]] !== key) { at[+x[1]] = key; chS = true; } }
      else if (t === "mw" && (!mw || mw.from < key)) { const d = dateForIndex(i); mw = { from: key, to: isoDay(new Date(d.getTime() + 6 * dayMs)) }; chS = true; } });
    const was = all[key] || {}, keep = Object.fromEntries(Object.entries(was).filter(([k]) => !LOCAL_MARK.has(k)));
    if (JSON.stringify(m) !== JSON.stringify(keep)) { Object.keys(was).forEach(k => { if (LOCAL_MARK.has(k)) m[k] = was[k]; }); if (Object.keys(m).length) all[key] = m; else delete all[key]; ch = true; } });
  if (ch) { ls.set("gl.marks", all); markMemo = null; }
  if (chS) { settings.deloadW = [...dl].sort((a, b) => a - b); settings.deloadAt = at; if (mw) settings.maintWk = mw; saveSettings(); }
  // once per sheet: what this phone already holds goes up
  const up = ls.get("gl.marksUp", {}); if (up[sid]) return; up[sid] = 1; ls.set("gl.marksUp", up);
  const td = dailyIndexFor(today0()); let st = false; (settings.deloadW || []).forEach(w => { if (!(settings.deloadAt || {})[w]) { settings.deloadAt = Object.assign({}, settings.deloadAt, { [w]: dayKey(td) }); st = true; } }); if (st) saveSettings();
  const days = new Set(Object.keys(all)); Object.values(settings.deloadAt || {}).forEach(k => days.add(k)); if (settings.maintWk) days.add(settings.maintWk.from);
  const w = []; days.forEach(k => { const i = dailyIndexFor(new Date(k + "T00:00:00")); if (i < 0 || i > DLAST - D0) return; const v = marksCell(i), row = D.daily[i] = D.daily[i] || []; while (row.length <= MARKC) row.push(""); if (row[MARKC] !== v) { row[MARKC] = v; w.push({ range: `Daily!BM${D0 + i}`, values: [[v]] }); } });
  if (w.length) { ls.set("gl.cache", D); enqueue(w); }
}
let markMemo = null;
const LOCAL_MARK = new Set(["none", "noalc"]);   // answers that only hide a question on this phone; never in the sheet
const marksAll = () => { if (!markMemo) { markMemo = ls.get("gl.marks", {}) || {}; queueMicrotask(() => { markMemo = null; }); } return markMemo; };
const markOf = i => marksAll()[dayKey(i)] || {};
function setMark(i, k, v) { const all = ls.get("gl.marks", {}) || {}, key = dayKey(i), m = all[key] || {}; if (v == null || v === false || v === "") delete m[k]; else m[k] = v; if (Object.keys(m).length) all[key] = m; else delete all[key]; ls.set("gl.marks", all); markMemo = null; if (!LOCAL_MARK.has(k)) marksWrite(i); }
function wearOut(d) {
  const M = marksAll(), m = M[dayKey(d)] || {};
  if (m.alc) return true;
  if (settings.wearSince && dayKey(d) < settings.wearSince) return true;
  for (let k = 0; k < 12; k++) { const t = (M[dayKey(d - k)] || {}).tz; if (t && Math.abs(t) >= 3 && k < Math.ceil(t > 0 ? t : -t / 2)) return true; }
  if (m.heat) { let n = 0; for (let k = -7; k <= 6; k++) if ((M[dayKey(d + k)] || {}).heat) n++; if (n >= 4) return true; }
  return false;
}
/* V6 = N2 (Kyle 16 Dec): no "Last night" row. Night marks are asked only when last night's HRV or resting heart rate is
   off your normal, under those numbers, with a "Nothing unusual" answer. Alcohol is asked with Food ("Alcohol today" marks the coming night).
   Nothing here counts in the section totals, so it never holds up closing the day. */
const sigAsk = i => { let h = false, r = false; try { h = !!baseOfSig(i, "hrv").flag; r = !!baseOfSig(i, "rhr").flag; } catch (_) {} return (h && r ? "Your HRV and resting heart rate are" : r ? "Your resting heart rate is" : "Your HRV is") + " off your normal today. Was anything different last night?"; };
const sigOff = i => { try { return !!(baseOfSig(i, "hrv").flag || baseOfSig(i, "rhr").flag); } catch (_) { return false; } };
const tzPick = m => { const tz = m.tz || 0, on = v => v ? "on" : ""; return tz ? `<div class="chips sm"><button type="button" data-rec="tzdir" data-v="1" class="${on(tz > 0)}">Flew east</button><button type="button" data-rec="tzdir" data-v="-1" class="${on(tz < 0)}">Flew west</button></div><div class="chips sm nums">${[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(v => `<button type="button" data-rec="tzn" data-v="${v}" class="${on(Math.abs(tz) === v)}">${v}</button>`).join("")}</div><div class="sub">Time zones crossed.</div>` : ""; };
const whyChips = (m, list) => `<div class="chips sm">${list.map(([k, l]) => `<button type="button" data-rec="${k}" class="${m[k] ? "on" : ""}" aria-pressed="${!!m[k]}">${l}</button>`).join("")}</div>${tzPick(m)}`;
function nightAsk(i) {   // under the recovery numbers, only when they are off (or the night is already marked)
  if (hiddenF("U") && hiddenF("V")) return "";
  const m = markOf(i), any = m.alc || m.heat || m.tz;
  if (!sigOff(i) && !any) return "";
  if (m.none) return `<div class="nightask done"><span>Last night: nothing unusual.</span> <button type="button" class="linkbtn" data-rec="none">Change</button></div>`;
  const list = [["heat", "Hot room"], ["tz", "Travel"]]; if (m.alc) list.unshift(["alc", "Alcohol"]);
  return `<div class="nightask"><div class="pq">${any ? "Last night is marked." : sigAsk(i)}</div>${whyChips(m, any ? list : [...list, ["none", "Nothing unusual"]])}<div class="sub">${any ? "This night stays out of your normal, so it does not pull your readiness down." : "A marked night stays out of your normal."}</div></div>`;
}
function nightFood(i) {   // with Food. A drink today is a mark on the coming night. One optional tap: nothing to answer on a day without a drink (Kyle 16 Dec 18:56)
  if (hiddenF("U") && hiddenF("V")) return "";
  const m = markOf(i + 1);
  return m.alc ? `<div class="nightfood on"><span>Alcohol today is marked. Tonight stays out of your HRV and resting heart rate normal.</span> <button type="button" class="linkbtn" data-rec="alcnext" data-v="0">Undo</button></div>`
    : `<div class="nightfood"><button type="button" class="linkbtn" data-rec="alcnext" data-v="1">+ Add alcohol today</button></div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-rec]"); if (!b || !D) return;
  const a = b.dataset.rec, i = tDay, m = markOf(i);
  if (a === "alc" || a === "heat") { setMark(i, a, m[a] ? null : 1); setMark(i, "none", null); }
  else if (a === "none") setMark(i, "none", m.none ? null : 1);
  else if (a === "alcnext") { setMark(i + 1, "alc", b.dataset.v === "1" ? 1 : null); setMark(i + 1, "noalc", null); }
  else if (a === "tz") { setMark(i, "tz", m.tz ? null : 3); setMark(i, "none", null); }
  else if (a === "tzdir") setMark(i, "tz", Math.abs(m.tz || 3) * +b.dataset.v);
  else if (a === "tzn") setMark(i, "tz", +b.dataset.v * (m.tz < 0 ? -1 : 1));
  else if (a === "wearnew") { if (b.dataset.v === "0") delete settings.wearSince; else settings.wearSince = isoDay(today0()); saveSettings(); }
  else if (a === "dlyes" || a === "dlno" || a === "dlundo" || a === "mwyes" || a === "mwno" || a === "mwundo") recReview(a, b);
  else return;
  haptic("tap"); render();
});
function recRules(i) {
  const rd = num(dval(i, "AZ")), st = num(dval(i - 1, "BE")), h0 = nightH(i), h1 = i > 0 ? nightH(i - 1) : null;
  const lowR = rd != null && rd <= 2, s0 = h0 != null && h0 < 6, s1 = h1 != null && h1 < 6, s4 = h0 != null && h0 < 4, hiSt = st != null && st >= 4;
  // 1.67.0: Readiness 1.5 or more under the person's own normal also caps effort (R1); an autonomic flag is a second
  // signal beside low Readiness (R2), on at most 2 days in any 7 (the earlier days are counted without this limit).
  const bs = rd != null ? baseOfSig(i, "ready") : null, underR = !!bs && bs.ready && rd <= bs.centre - 1.5 && !lowR;
  const autoLedAt = k => { const r = num(dval(k, "AZ")), a = nightH(k), stp = k > 0 ? num(dval(k - 1, "BE")) : null; return r != null && r <= 2 && !(a != null && a < 6) && !(stp != null && stp >= 4) && autoFlag(k); };
  let auto = lowR && !s0 && !hiSt && autoFlag(i); if (auto) { let used = 0; for (let k = i - 1; k > i - 7 && k >= 0; k--) if (autoLedAt(k)) used++; if (used >= 2) auto = false; }
  const lpd = (lowR && (s0 || hiSt)) || (s0 && s1) || s4 || auto;
  const why = [lowR ? "readiness " + rd : underR ? "readiness " + rd + ", your normal is " + fmtKg(Math.round(bs.centre * 2) / 2) : "", s4 ? "under 4 h sleep" : s0 && s1 ? "2 short nights" : s0 ? "under 6 h sleep" : "", lpd && lowR && hiSt ? "high stress yesterday" : "", auto ? "your wearable's 7-day trend is off your normal" : ""].filter(Boolean);
  const ill = (st => st && st.on && st.kind === "head")(i === dailyIndexFor(today0()) ? illState() : null); if (ill) why.unshift("you have a head cold");
  return { lpd, cap: lpd || lowR || s0 || underR || ill, why, any: rd != null || h0 != null, auto, underR, building: bs && !bs.ready ? bs : null };
}
/* the effort cap follows the session planned for today only (the check-in is today's) */
function capToday(w, d) { const p = planFor(today0()); if (!p || p.week !== w || p.code !== d || !D) return false; const i = dailyIndexFor(today0()); return i >= 0 && i < D.daily.length && recRules(i).cap; }
function readiness(i, code, w) {
  if (!code) return null;
  const r = recRules(i), sore = Object.fromEntries(dayMuscles(i).map(g => [g, num(dval(i, soreCol()[g] || "s:" + g))]));
  const soreHi = Object.entries(sore).filter(([g, v]) => v != null && v >= 4).map(([g]) => g);
  if (r.lpd) return { lvl: "low", text: "Short session today (" + r.why.join(", ") + "): 25–35 min, 2 machine exercises, every set with 2+ reps in reserve. Start it. 25 minutes often turns into 60." };
  if (r.cap) return { lvl: "mid", text: "Train as planned (" + r.why.join(", ") + "). Today every set stops with 2+ reps in reserve. No failure or all-out sets." };
  if (soreHi.length) return { lvl: "mid", text: soreHi.join(", ") + " still sore. Train as planned. Stop those sets with 3 reps in reserve, or use the first alternative." };
  if (r.any) return { lvl: "mid", text: "Normal day: train as planned." + (r.building ? " Building your baseline: it needs about 3 weeks of check-ins." : "") };
  return null;
}
/* contextual cards on Today: surface deeper features when they matter */
function nudges(i, isToday) {
  if (!isToday) return "";
  const out = [], rd = ((Math.round((today0() - start) / dayMs) % 7) + 7) % 7, rw = reviewWeekDefault();   // review day = last day of their block week, and the day after
  let rvc = "";
  if (rw >= 1 && (rd === 6 || rd === 0)) rvc = reviewDayCard(rw);   // D19 = DVD (Kyle 18 Dec, phone): compact Sunday review card
  if (settings.source === "Whoop" && dval(i, "U") === "") out.push(["whoop", "Import last night's Whoop data", "Fills sleep and recovery for today.", "#me/wear"]);
  const prs = rows.filter(x => loggedSets(x) && isPR(x) && tkey(x) >= (planFor(today0())?.week || 0) * 10 - 10);
  if (prs.length) out.push(["pr", prs.length + " new best" + (prs.length > 1 ? "s" : "") + " recently", prs.slice(0, 3).map(x => shortName(x)).join(" · "), "#progress/strength"]);
  return rvc + out.map(([k, t, d, href]) => `<a class="nudge n-${k}" href="${href}"><b>${esc(t)}</b><span>${esc(d)}</span><i aria-hidden="true">›</i></a>`).join("");
}
/* D19 = DVD: the Sunday review as one compact card on Today. Steps go to pages the app has now. "Next week's sets" is done
   when every group has ADD, HOLD or CUT; the other steps count as done once opened from this card (gl.rvsteps). */
function reviewDayCard(rw) {
  const seen = (ls.get("gl.rvsteps", {})[rw]) || {}, setsDone = reviewGroups().every(([, , dec]) => rv(rw, dec));
  const st = [["read", "Read your week", "#progress/review"], ["sets", "Next week's sets", "#progress/review"], ["plan", "Next week's plan", "#plan/week"], ["goals", "Goals", "#me/targets"], ["tape", "Measure", "#progress/body"], ["gyms", "Gym days", "#me/gyms"]]
    .map(([k, t, href]) => ({ k, t, href, done: k === "sets" ? setsDone : !!seen[k] }));
  const n = st.filter(x => x.done).length, nx = st.find(x => !x.done); if (!nx) return "";
  const left = st.length - n, mins = left * 2;
  return `<section class="card rvday" data-rvw="${rw}"><div class="nutlabel">Sunday review · week ${rw}</div><b class="rvdh">${n} of ${st.length} done · about ${mins} minutes left</b>
    <div class="rvdbar"><i style="width:${Math.round(n / st.length * 100)}%"></i></div>
    <div class="rvdchips">${st.map((x, i) => `<a href="${x.href}" data-rvstep="${x.k}" class="${x.done ? "done" : x === nx ? "now" : ""}">${x.done ? "✓" : i + 1}. ${esc(x.t)}</a>`).join("")}</div>
    <p class="sub">Next: ${esc(nx.k === "sets" ? "pick ADD, HOLD or CUT for each group. Accept all takes one tap." : nx.t + ".")}</p>
    <a class="btn full rvdgo" href="${nx.href}" data-rvstep="${nx.k}">Continue</a></section>`;
}
document.addEventListener("click", ev => { const a = ev.target.closest("[data-rvstep]"); if (!a) return; const c = a.closest("[data-rvw]"); if (!c || a.dataset.rvstep === "sets") return;
  const all = ls.get("gl.rvsteps", {}), w = c.dataset.rvw; all[w] = Object.assign({}, all[w], { [a.dataset.rvstep]: 1 }); ls.set("gl.rvsteps", all); });
function queueCell(col, val, fEl) {
  if (col.startsWith("s:")) { const all = ls.get("gl.sore", {}), k = dayKey(tDay); all[k] = Object.assign(all[k] || {}, { [col.slice(2)]: val }); ls.set("gl.sore", all); fEl?.classList.add("saved"); updateSecTicks(); return; }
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
    D.daily[i] = v[0] || []; ls.set("gl.cache", D); nutriApply();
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
  document.querySelectorAll("details.sec").forEach(d => { const [n, t] = secCount(tDay, d.dataset.sec); const tk = d.querySelector(".tick"), was = tk.classList.contains("ok"); tk.textContent = n + "/" + t; tk.classList.toggle("ok", n === t); if (!was && n === t && t > 0) secFold(d); });
}
/* D2: when the last field of an open check-in section is filled, the section folds shut and its tick is stamped, so the
   rest of the day moves up. It stays shut on this day until the person opens it again. */
const secFolded = new Set();
function secFold(d) {
  const key = dayKey(tDay) + "|" + d.dataset.sec; secFolded.add(key);
  const tk = d.querySelector(".tick");
  if (reduceMotion || !d.open) { d.open = false; return; }
  setTimeout(() => {
    if (!d.isConnected || !d.open || d.contains(document.activeElement) && document.activeElement.matches("input,select,textarea")) return;
    const b = d.querySelector(".secbody"); if (!b || !b.animate) { d.open = false; return; }
    d._folding = true;
    b.animate([{ height: b.offsetHeight + "px", opacity: 1, transform: "none" }, { height: "0px", opacity: 0, transform: "scaleY(.6)" }], { duration: 420, easing: "cubic-bezier(.6,0,.3,1)" })
      .finished.catch(() => {}).then(() => { d.open = false; d._folding = false; if (tk && tk.animate) tk.animate([{ transform: "scale(1.9) rotate(-10deg)", opacity: 0 }, { transform: "scale(.9) rotate(3deg)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.3,1.3,.5,1)" }); haptic(); });
  }, 650);
}
document.addEventListener("click", ev => { const sm = ev.target.closest && ev.target.closest("details.sec > summary"); if (sm && !sm.parentElement.open) secFolded.delete(dayKey(tDay) + "|" + sm.parentElement.dataset.sec); }, true);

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

/* GC8 status window, new look GC8R1 = C (Kyle 18 Dec, round 2 decisions page, no changes): one strip on Progress >
   Overview (week, hard sets done of planned, today's session, readiness, session streak), then 6 muscle groups with one
   bar each. A tap on a group opens its muscles. Hard sets = the Log's hard-set value x the exercise's muscle credit,
   as in the Train tab's week line; planned = sets x credit (regionPlan). */
const STG = [["Chest", ["Chest - upper", "Chest - mid/lower"]], ["Back", ["Lats", "Upper back", "Traps", "Lower back"]], ["Shoulders", ["Front delts", "Side delts", "Rear delts"]],
  ["Arms", ["Biceps", "Triceps - long head", "Triceps - lateral/medial", "Forearms"]], ["Legs", ["Quads - vasti", "Quads - rectus femoris", "Hamstrings", "Adductors", "Glutes", "Hip flexors"]],
  ["Calves and core", ["Calves - gastrocnemius", "Calves - soleus", "Shins", "Abs", "Neck"]]];
let stOpen = "";
function regionDone(w) {
  const done = Object.fromEntries(REGIONS.map(r => [r, 0]));
  for (const x of rows.filter(y => y.week === w && loggedSets(y))) { const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) continue; REGIONS.forEach((r, k) => done[r] += (num(x.hard) || 0) * (num(e[lcol(k)]) || 0)); }
  return done;
}
function statusCard(w) {
  if (!(w >= 1) || !rows.length) return "";
  const plan = regionPlan(w), done = regionDone(w), r1 = v => Math.round(v * 2) / 2, pc = (d, p) => p ? Math.min(100, Math.round(100 * d / p)) : 0;
  const tot = REGIONS.reduce((a, r) => a + plan[r], 0), dn = REGIONS.reduce((a, r) => a + Math.min(done[r], plan[r] || done[r]), 0); if (!tot) return "";
  const p = planFor(today0()), today = p && p.week > 0 && p.code ? String(sessNames[p.code] || p.code).split(" - ")[0] + " today" : "Rest day today";
  const rd = num(dval(dailyIndexFor(today0()), "AZ")), st = (() => { try { return streaks().train; } catch (_) { return 0; } })();
  const sub = [today, rd != null ? "Readiness " + fmtKg(rd) + " of 5" : "", st ? st + "-session streak" : ""].filter(Boolean).join(" · ");
  const grp = ([g, rs]) => { const pl = rs.reduce((a, r) => a + plan[r], 0); if (!pl) return ""; const d = rs.reduce((a, r) => a + done[r], 0), on = stOpen === g;
    return `<button type="button" class="stg${on ? " on" : ""}" data-stg="${esc(g)}" aria-expanded="${on}"><h4>${esc(g)}<em>${fmtKg(r1(d))}/${fmtKg(r1(pl))}</em></h4><div class="stbar"><i><b style="width:${pc(d, pl)}%"></b></i><em>${pc(d, pl)}%</em></div>${on ? `<div class="stmus">${rs.filter(r => plan[r] > 0).map(r => `<div><span>${esc(r.replace(" - ", ": "))}</span><em>${fmtKg(r1(done[r]))}/${fmtKg(r1(plan[r]))}</em></div>`).join("")}</div>` : ""}</button>`; };
  return `<section class="stwin" aria-label="Status"><div class="ststrip"><b>Week ${w} · ${fmtKg(r1(dn))} of ${fmtKg(r1(tot))} hard sets</b><span>${esc(sub)}</span></div>
    <div class="stgrp">${STG.map(grp).join("")}</div><p class="sub">Tap a group to see each muscle in it.</p></section>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-stg]"); if (!b) return; stOpen = stOpen === b.dataset.stg ? "" : b.dataset.stg; haptic("tap"); render(); });
function weekVolLine(w) {
  if (w < 1) return "";
  const plan = regionPlan(w), done = Object.fromEntries(REGIONS.map(r => [r, 0]));
  for (const x of rows.filter(y => y.week === w && loggedSets(y))) { const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) continue; REGIONS.forEach((r, k) => done[r] += (num(x.hard) || 0) * (num(e[lcol(k)]) || 0)); }
  const g = [["Chest", ["Chest - upper", "Chest - mid/lower"]], ["Quads", ["Quads - vasti"]], ["Back", ["Lats", "Upper back"]]];
  return `<div class="wvol">${g.map(([n, rs]) => { const d = rs.reduce((a, r) => a + done[r], 0), pl = rs.reduce((a, r) => a + plan[r], 0); return `<span><b>${n}</b> ${fmtKg(Math.round(d))}/${fmtKg(Math.round(pl))}<i style="width:${pl ? Math.min(100, 100 * d / pl) : 0}%"></i></span>`; }).join("")}</div>`;
}
function trainHeader() {
  const codes = week === 0 ? ["I1","I2","I3"] : weekCodes();
  if (!codes.includes(day)) day = codes[0];
  const full = week === 0 ? INTRO[day][1] : (sessNames[day] || day), nm = week === 0 ? full : full.split(" - ")[0], focus = week === 0 ? "" : full.split(" - ").slice(1).join(" - ");
  const rs = dayRows(week, day), tot = rs.reduce((a, x) => a + x.sets, 0), done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0);
  $("top").innerHTML = `<div class="wrap"><div class="tr"><div class="ttl"><h1>${esc(nm)}</h1><div class="sub">${focus ? `<b class="focus">${esc(focus)}</b>` : ""}${week === 0 ? "" : (isDl(week) ? "Deload · " : (week <= 2 ? "Calibration · " : ""))}${done} of ${tot} sets logged</div></div>${avatarBtn()}</div>
    <div class="row2">${stepper("wdown", "wup", week === 0 ? "Intro" : "Week " + week)}<button type="button" class="toolsbtn ${(ls.get("gl.mode", {})[week + "|" + day] || {}).time || ((ls.get("gl.mode", {})[week + "|" + day] || {}).energy || 100) < 100 ? "on" : ""}" data-act="tools">Session tools</button><button type="button" class="toolsbtn" data-act="voice" aria-label="Voice note">Voice</button></div>
    <div class="days" style="--n:${codes.length}">${codes.map(c => `<button type="button" data-tday="${c}" class="${c === day ? "on" : ""} ${dayDone(week, c) ? "done" : ""}">${week === 0 ? INTRO[c][0] : wdName(c)}</button>`).join("")}</div>
    <div class="prog"><i style="width:${tot ? 100 * done / tot : 0}%"></i></div>${finishLine()}${gymBar()}
    ${weekVolLine(week)}
    ${rs.length ? (sl => `<div class="exstrip" id="exstrip">${sl.map((g, k) => `<button type="button" data-ex="${k}" class="${k === curEx ? "on" : ""} ${g.every(x => x.sets && loggedSets(x) >= x.sets) ? "done" : ""}">${k + 1}. ${g.map(x => esc(shortName(x, g.length > 1 ? 2 : 3))).join(" + ")}${g.length > 1 ? " (SS)" : ""}</button>`).join("")}<button type="button" data-ex="${sl.length}" class="${curEx === sl.length ? "on" : ""}">＋ Add</button></div>`)(slides(rs)) : ""}</div>`;
}
const shortName = (x, n = 3) => x.plain.split(" - ")[0].replace(/\s*\(.*?\)/g, "").split(" ").slice(0, n).join(" ");
let curEx = 0;   // index of the slide (a superset pair is one slide)
const ssOf = x => (x.name.match(/\(SS-([A-Z])\)/) || [])[1];
/* Supersets by kit (1.40.0, feedback item 16, agreed 13 Dec): a planned pair runs as one slide only when both lifts
   share kit: the same cable station, a dumbbell pair, one barbell, the same machine (calf raise on the hack squat), or one
   of them is bodyweight. Across kit types the pair is split by default. "Too far apart" splits any pair and "Pair them
   anyway" joins one; the answer is remembered for the gym you are at (or for everywhere when no gym is set). */
function ssKitOf(n) {
  const T = tagsOf(n), nm = n.toLowerCase();
  if (T.includes("bw") && !T.some(t => ["pin", "plate", "cable", "smith", "bar", "free"].includes(t))) return "bw";
  if (T.includes("cable") || /\bcable\b/.test(nm)) return "cable";
  if (/\bdb\b|dumbbell/.test(nm)) return "db";
  if (T.includes("smith") || /smith/.test(nm)) return "m:smith";
  const mm = nm.match(/hack|leg.?press|pendulum|belt squat|pec deck|leg extension|leg curl/); if (mm && !T.includes("bar")) return "m:" + mm[0].replace(/\W/, " ");   // "Leg-press calf raise" shares the leg press
  if (T.includes("bar") || /barbell|ez\b/.test(nm)) return "bar";
  return "m:" + nm;   // any other machine is its own station
}
const ssKitOK = (a, b) => { const x = ssKitOf(a), y = ssKitOf(b); return x === "bw" || y === "bw" || x === y; };
const ssStore = () => { const g = gymNow(); if (g) return (g.ss = g.ss || {}); return (settings.ss = settings.ss || {}); };
const ssKey = (a, b) => [a, b].sort().join(" + ");
function ssJoined(a, b) { const v = ssStore()[ssKey(a.plain, b.plain)]; return v === "keep" ? true : v === "split" ? false : ssKitOK(mk(a), mk(b)); }
function slides(rs) {
  const out = [], at = {};
  for (const x of rs) { const s = ssOf(x); if (s && at[s] != null && out[at[s]].every(y => ssJoined(y, x))) out[at[s]].push(x); else { if (s && at[s] == null) at[s] = out.length; out.push([x]); } }
  return out;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-ssx]"); if (!b) return; const [how, a, c] = [b.dataset.ssx, b.dataset.a1, b.dataset.a2];
  ssStore()[ssKey(a, c)] = how; saveSettings(); haptic("tap"); render();
});
const slideIx = (rs, x) => slides(rs).findIndex(g => g.includes(x));
/* Supersets and giant sets (1.65.0, roadmap item 8): a group is 2 or more lifts with the same letter that stand side by
   side (one slide). One round = one set of each, in card order, with no rest between; the rest comes after the round.
   ssNext(x), after a set of x is logged: the next lift of this round (round: false), or, when the round is complete,
   the first lift with sets left (round: true). A lift done out of order still counts: the round goes to whoever has
   done fewer sets than x. null = not in a group, or the group is finished. */
const SS_GAP = 15;   // seconds to walk to the next lift of a round (our own choice: "straight into", with time to move)
const ssGroup = x => slides(dayRows(x.week, x.day)).find(g => g.includes(x)) || [x];
function ssNext(x) {
  const g = ssGroup(x); if (g.length < 2) return null;
  const n = loggedSets(x), i = g.indexOf(x), left = y => loggedSets(y) < y.sets;
  const y = [...g.slice(i + 1), ...g.slice(0, i)].find(y => left(y) && loggedSets(y) < n);
  if (y) return { y, round: false, n: g.length };
  const f = g.find(left); return f ? { y: f, round: true, n: g.length } : null;
}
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
// dumbbell lifts: the load is ONE dumbbell (the strength tables are per hand), so the card says so (Kyle 15 Dec)
const oneDB = x => isDB(x) || (tagsOf(mk(x)).includes("free") && !tagsOf(mk(x)).some(t => ["bar", "pin", "plate", "cable", "smith"].includes(t)));
/* machine key of a log row: the exercise, or "exercise @ variant" when the row used a saved machine variant
   (its own Machines row: brand, pulley, stack, plates, gym). Coach history and load maths follow the key. */
const VSEP = " @ ";
const mk = x => x.vr ? x.plain + VSEP + x.vr : x.plain;
/* Execution marker (1.64.0, Kyle 13-14 Dec): a lift done a different way that day ("somersault squat" on the belt squat).
   It is a marker with the lifter's own words, not a technique badge. A session with a marker has its own history, PB and
   coach line (vk below), like a machine variant, so the coach never compares it with the standard lift. The machine
   settings stay those of the machine (mk above does not change). Stored in Log AT with the machine: "Machine :: execution". */
const EXSEP = " :: ";
const vrPart = (v, k) => { const t = String(v || ""), i = t.indexOf(EXSEP.trim()); return (i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 2)])[k].trim(); };
const vrJoin = x => ((x.vr || "") + (x.ex ? EXSEP + x.ex : "")).trim();
const vk = y => [y.vr, y.ex].filter(Boolean).join(" · ");
const variantsOf = n => (D.mach || []).filter(v => v && String(v[0] || "").startsWith(n + VSEP)).map(v => ({ name: v[0].slice(n.length + VSEP.length), gym: v[11] || "" }));
const machRow = n => (D.mach || []).findIndex(v => v && v[0] === n);
function machOf(n) { const v = (D.mach || [])[machRow(n)] || []; return { ratio: num(v[1]) ?? 1, start: num(v[2]) ?? 0, step: num(v[3]), bar: num(v[4]), demo: v[5] || "", cal: v[7] || "", sides: v[8] || "", unit: v[9] || "", tags: v[10] || "", gym: v[11] || "", setup: v[12] || "", pin: v[13] || "" }; }
/* units: what the numbers on this machine mean. kg (default), lb, pin (pin or level number), num (a number, unit not known).
   You log the number the machine shows; the app converts only for strength scores. */
const UNITS = [["kg", "kg"], ["lb", "lb"], ["pin", "Pin / level number"], ["num", "A number, unit not shown"]];
const unitOf = n => machOf(n).unit || "kg";
const uLbl = n => ({ kg: "kg", lb: "lb", pin: "pin", num: "" })[unitOf(n)];
const fmtL = (n, v) => { const u = unitOf(n), t = fmtKg(v); return u === "pin" ? "pin " + t : u === "num" ? t : t + " " + u; };
const fmtD = (n, d) => { const u = unitOf(n), t = fmtKg(d); return u === "pin" ? t + (d === 1 ? " pin" : " pins") : u === "num" ? t + (d === 1 ? " step" : "") : t + " " + u; };
const relabel = (n, str) => { const u = unitOf(n); str = String(str); return u === "kg" ? str : u === "pin" ? str.replace(/(\d+(?:\.\d+)?) ?kg\b/g, "pin $1").replace(/ ?\bkg\b/g, "") : str.replace(/ ?\bkg\b/g, u === "lb" ? " lb" : ""); };
/* equipment tags (Machines col K): how the person did this exercise, mixed and matched. One "Seated row" can be a
   plate-loaded row with one arm, a pin-loaded row, a cable row or a dumbbell row. The tags set the maths behind it:
   plate / smith / bar = plates on a bar or horns (plate calculator, smallest plate = step), pin / cable = a stack
   (unit, pulley ratio, scale check), uni = one side at a time (weaker side first), free = dumbbells or kettlebells,
   bw = bodyweight counts toward strength, band = bands or chains (logged, but the load number is only what is on the
   bar). With no tags saved, they come from the name and the old fields, so nothing changes until the person edits them. */
const EQTAGS = [["pin", "Pin-loaded"], ["plate", "Plate-loaded"], ["cable", "Cable"], ["smith", "Smith"], ["bar", "Barbell"], ["free", "Dumbbells / kettlebells"], ["uni", "One arm / leg at a time"], ["bw", "Bodyweight / assisted"], ["band", "Bands / chains"]];
const baseOf = key => String(key).split(VSEP)[0];
function tagsOf(key) {
  const m = machOf(key); if (m.tags) return m.tags.split(",").map(t => t.trim()).filter(Boolean);
  const n = baseOf(key), e = eqOf(n), t = new Set(), ce = catOf(n);
  if (ce && m.bar == null && !m.sides) return ce.tags.split(",");
  if (libRowOf(n) >= 0 && String(D.lib[libRowOf(n)][20] || "") === "TA") t.add("plate");
  if (m.bar != null) t.add(e === "bar" && !/t-bar/i.test(n) ? "bar" : /smith/i.test(n) ? "smith" : "plate");
  else if (/smith/i.test(n)) t.add("smith"); else if (e === "bar") t.add(/t-bar/i.test(n) ? "plate" : "bar"); else if (e === "db") t.add("free"); else if (e === "bw") t.add("bw"); else if (e === "cable") t.add("cable"); else t.add("pin");
  if (m.sides === "uni" || /one-arm|one arm|single-arm|single-leg|single leg|unilateral|bulgarian/i.test(n)) t.add("uni");
  if (/band|chain/i.test(n)) t.add("band");
  return [...t];
}
/* Assisted lifts (Kyle 15 Dec, B10): on an assisted pull-up or dip machine the stack helps, so the load for the strength
   score is bodyweight minus the number typed. A name with "assist" starts with the switch on. The switch lives in the
   Equipment box and is stored with the tags as "assist" (or "unassist" to switch a name-based one off); neither is a chip.
   Bands and chains: the tag gives no score, because the app cannot know the load they add through the rep. */
const isAssist = key => { const t = tagsOf(key); return t.includes("assist") || (/assist/i.test(baseOf(key)) && !t.includes("unassist")); };
function setAssist(key, on) { const t = new Set(tagsOf(key)); t.delete("assist"); t.delete("unassist"); if (on && !/assist/i.test(baseOf(key))) t.add("assist"); if (!on && /assist/i.test(baseOf(key))) t.add("unassist"); saveMach(key, { 10: [...t].join(",") }); }
const hasTag = (key, ...ts) => { const t = tagsOf(key); return ts.some(z => t.includes(z)); };
const eqSummary = key => tagsOf(key).filter(t => EQTAGS.some(e => e[0] === t)).sort((a, b) => EQTAGS.findIndex(e => e[0] === a) - EQTAGS.findIndex(e => e[0] === b)).map(t => (EQTAGS.find(e => e[0] === t) || [, t])[1]).join(" · ");
// one tag on or off -> the old machine fields follow, so the coach, plates and scores keep working
function setTag(key, tag) {
  const t = new Set(tagsOf(key)), m = machOf(key), was = m.bar != null; t.has(tag) ? t.delete(tag) : t.add(tag);
  if (!t.size) return false;
  const plates = ["plate", "smith", "bar"].some(z => t.has(z)), stack = t.has("pin") || t.has("cable"), v = { 10: [...t].join(",") };
  if (plates && m.bar == null) { v[4] = t.has("bar") ? "20" : "0"; v[3] = ""; if (!stack) v[9] = "kg"; }
  if (!plates && was) { v[4] = ""; v[3] = ""; }
  if (t.has("uni")) v[8] = "uni"; else if (m.sides === "uni") v[8] = "";
  saveMach(key, v); return plates && !was;
}
const needsSetup = x => !isTA(x) && hasTag(mk(x), "pin", "cable") && machOf(mk(x)).bar == null;
const STEPCH = { kg: [1, 2.5, 5, 7, 10], lb: [5, 10, 15, 20], num: [1, 2, 5, 7, 10] };
// "each" = the load is per side and both sides move together; "uni" = per side, one side at a time (work counts for both sides)
const sideK = n => ({ each: 2, uni: 2 })[machOf(n).sides] || 1;
const trueLoad = (x, w) => { const m = machOf(mk(x)), u = m.unit || "kg"; if (w == null) return null;
  if (m.cal === "scale") return (w * m.ratio + m.start) * sideK(mk(x));   // measured: stack number -> kg
  if (u === "pin" || u === "num") return null;                              // no real weight until measured
  return (u === "lb" ? w * 0.4536 : w) * m.ratio * sideK(mk(x)); };   // a sled or start weight is not counted (only a scale reading adds one)
const stepFor = (x, L) => { const m = machOf(mk(x)); return m.step || ({ pin: 1, num: 1, lb: 5 })[m.unit] || (isDB(x) ? 2 : (L != null && L < 20 ? 1 : 2.5)); };
const roundTo = (v, st) => Math.max(st, Math.round(v / st) * st);
// snap to the loads this machine really has: whole steps away from a load you know exists (a stack of 82, 89, 96 ... is not on a 0-based grid)
/* Kyle 16 Dec 18:36: some kg-logged machines have a lb stack (step 6.8 kg = 15 lb, 9.1 kg = 20 lb). The kg labels on such a
   stack are whole kg of each lb plate count (15 lb = 7, 30 = 14, 45 = 20, 60 = 27, 75 = 34), so the jump is 7 or 6 kg, not a fixed 6.8.
   lbStack(x) finds such a stack from the step; lbSnap puts a load on the nearest real label, with the stack's lb start read from a known load. */
const lbStack = x => { if (!x) return 0; const m = machOf(mk(x)); if ((m.unit || "kg") !== "kg" || m.cal === "scale" || !m.step) return 0;
  const lb = m.step / LB, r = Math.round(lb / 5) * 5; return r >= 5 && Math.abs(lb - r) < 0.3 ? r : 0; };
const lbSnap = (x, v, W) => { const sl = lbStack(x); if (!sl || !(v > 0)) return v;
  const a = (W > 0 ? W : v) / LB, off = Math.round((a - Math.round(a / sl) * sl) / 2.5) * 2.5, n = Math.max(1, Math.round((v / LB - off) / sl));
  return Math.round((off + n * sl) * LB); };
const snapFrom = (v, W, st, x) => { if (lbStack(x)) return lbSnap(x, v, W); const out = W - Math.round((W - v) / st) * st; return out > 0 ? out : roundTo(v, st); };
const fmtKg = v => (Math.round(v * 10) / 10).toString();
function prevDone(x) {
  let best = null;
  for (const y of rows) if (y !== x && y.plain === x.plain && vk(y) === vk(x) && tkey(y) < tkey(x) && loggedSets(y) && num(y.load) != null) if (!best || tkey(y) > tkey(best)) best = y;
  return best;
}
/* a past session of this lift that has reps but no weight (the load was never typed). prevDone() skips it, so the card had
   nothing to show and no load to offer (Kyle's 14 Dec leg curl note). The card now shows the reps and asks for the weight once. */
function prevNoLoad(x) {
  let best = null;
  for (const y of rows) if (y !== x && y.plain === x.plain && vk(y) === vk(x) && tkey(y) < tkey(x) && loggedSets(y) && num(y.load) == null && !y.s.some(z => num(z.load) != null)) if (!best || tkey(y) > tkey(best)) best = y;
  return best;
}
document.addEventListener("change", async ev => {
  const el = ev.target; if (!el.dataset || el.dataset.pvload == null) return;
  const y = rows[+el.dataset.pvload], v = el.value.trim().replace(",", "."); if (!y || num(v) == null || num(v) <= 0) return;
  y.load = v; y.s.forEach(z => { if (z.reps !== "") z.load = v; });
  cacheLog(y); render();
  await enqueue([{ range: `Log!H${y.r}`, values: [[v]] }, { range: `Log!AD${y.r}:AH${y.r}`, values: [setLoads(y)] }]);
});
function sessionsOf(x, before = true) {
  return rows.filter(y => y.plain === x.plain && vk(y) === vk(x) && loggedSets(y) && num(y.load) != null && (!before || tkey(y) < tkey(x)) && y !== x).sort((a, b) => tkey(b) - tkey(a));
}
/* In-session rule R3 and two-session flag R4 (Recovery Encyclopedia 13.7, 24.3). All from the set log, no new field.
   First work set of an exercise against the first work sets of its last 2-3 sessions within 21 days (same exercise and
   machine variant). Same load and RIR: 2+ reps short = "cut", 4+ short = "stop". Any load: e1RM 5% or more down = "cut".
   Needs 2 earlier sessions. Sets over 12 reps or RIR 4+ are left out, and so are deload and calibration weeks.
   R4 = R3 on the same exercise in 2 sessions in a row: the lift goes to the weekly review. A good set never adds load. */
const dnum = y => y.week === 0 ? (DAYI[y.day] ?? 0) - 4 : (y.week - 1) * 7 + (DAYI[y.day] ?? 0);
function firstSet(y) {
  const z = y.s.find(q => q.reps !== "" && !q.v); if (!z) return null;
  const r = num(z.reps), q = z.rir === "" ? rirT(y.rirBase ?? y.rir) : num(z.rir), w = sLoad(y, z);
  if (r == null || q == null || !w || r > 12 || q >= 4) return null;
  return { r, q, w, e: w * (1 + (r + q) / 30) };
}
let r3Memo = null;   // one answer per row per render: the rule looks back through earlier sessions
function r3Of(x) {
  if (!r3Memo) { r3Memo = new Map(); queueMicrotask(() => { r3Memo = null; }); }
  if (!r3Memo.has(x)) r3Memo.set(x, r3Calc(x));
  return r3Memo.get(x);
}
/* R12, back after a gap (Recovery Encyclopedia 22.6, 23.3, 24.3; detraining is Grade B, the numbers are Grade D).
   The gap is counted per muscle group from the "Done at" stamps (Log AV), so it is known only for sessions logged
   since 1.99.0. Days since that muscle was last trained: under 14 = no change; 14-27 = about 10% less load and 1 set
   fewer; 28+ = half the sets and about 25% less load. (84+ in the research is a new novice block: not built, it
   gets the 28+ rule.) No failure set and no first-set rule in that session; it is left out of the lift trend (24.5).
   Time-of-day match (Part 10): the first-set rule compares only sessions within 3 h of the usual start time. */
const atMs = y => { const t = y.at ? Date.parse(y.at) : NaN; return isFinite(t) ? t : null; };
const atHour = y => { const m = /T(\d\d):(\d\d)/.exec(y.at || ""); return m ? +m[1] + +m[2] / 60 : null; };
let gapMemo = null;
function gapOf(x) {
  if (!gapMemo) { gapMemo = new Map(); queueMicrotask(() => { gapMemo = null; }); }
  if (gapMemo.has(x)) return gapMemo.get(x);
  const g = exInfo(x).group, ref = atMs(x) ?? (loggedSets(x) ? null : Date.now()); let out = 0;
  if (g && ref != null && x.week >= 1) { let last = null;
    for (const y of rows) { if (y.week === x.week && y.day === x.day) continue; const t = atMs(y); if (t == null || t >= ref || (last != null && t <= last) || exInfo(y).group !== g) continue; last = t; }
    if (last != null) { const d0 = new Date(last), d1 = new Date(ref); d0.setHours(0, 0, 0, 0); d1.setHours(0, 0, 0, 0); const days = Math.round((d1 - d0) / dayMs); if (days >= 14) out = days; } }
  gapMemo.set(x, out); return out;
}
function gapLoad(x, w, days) { const st = stepFor(x, w), W = snapFrom(w * (days >= 28 ? 0.75 : 0.9), w, st, x); return W < w ? W : Math.max(st, w - st); }
const painHi = y => /\bP([3-9]|10)\b/.test(y.flag || "");   // pain 3+ on the lift: it never feeds the readiness rules (R11)
const illSess = y => { const il = settings.ill, k = y.week + "|" + y.day; return !!il && (il.s2 === k || il.s3 === k); };   // a step-back session (R10)
function r3Calc(x) {
  if (x.week < 3 || isDl(x.week) || painHi(x) || illSess(x) || gapOf(x)) return null;
  const f = firstSet(x); if (!f) return null;
  // an earlier session that was itself under par is not part of "expected": without this a lasting drop flags only once
  const prior0 = rows.filter(y => y !== x && y.plain === x.plain && vk(y) === vk(x) && tkey(y) < tkey(x) && !isDl(y.week) && !painHi(y) && !illSess(y) && loggedSets(y) && dnum(x) - dnum(y) <= 21 && !r3Of(y))
    .sort((a, b) => tkey(b) - tkey(a));
  // time-of-day match: with 2 or more stamped earlier sessions, their median hour is the usual time
  const hs = prior0.map(atHour).filter(h => h != null).sort((a, b) => a - b), usual = hs.length >= 2 ? (hs[(hs.length - 1) >> 1] + hs[hs.length >> 1]) / 2 : null, far = y => { const h = atHour(y); return usual != null && h != null && Math.abs(h - usual) > 3; };
  if (far(x)) return null;
  const prior = prior0.filter(y => !far(y)).slice(0, 3).map(firstSet).filter(Boolean);
  if (prior.length < 2) return null;
  const avg = a => a.reduce((t, v) => t + v, 0) / a.length;
  const same = prior.filter(p => p.w === f.w && p.q === f.q), short = same.length >= 2 ? avg(same.map(p => p.r)) - f.r : null, drop = 1 - f.e / avg(prior.map(p => p.e));
  const lvl = short != null && short >= 4 ? "stop" : (short != null && short >= 2) || drop >= 0.05 ? "cut" : null;
  return lvl ? { lvl, short, drop, w: f.w } : null;
}
function r4Of(x) { if (!r3Of(x)) return false; const p = rows.filter(y => y !== x && y.plain === x.plain && vk(y) === vk(x) && tkey(y) < tkey(x) && loggedSets(y)).sort((a, b) => tkey(b) - tkey(a))[0]; return !!(p && r3Of(p)); }
const r4Week = w => rows.filter(y => y.week === w && loggedSets(y) && r4Of(y)).filter((y, k, a) => a.findIndex(z => z.plain === y.plain) === k);
/* R3 on the card: say it, and one tap applies it to the rest of the session (stored with the session's other modes) */
const r3Mode = (w, d) => (ls.get("gl.mode", {})[w + "|" + d] || {}).r3 || [];
function r3Load(x, w) { const st = stepFor(x, w), W = snapFrom(w * 0.925, w, st, x); return W < w ? W : Math.max(st, w - st); }
function r3Box(x) {
  if (x.lpd) return "";
  const f = r3Of(x); if (!f) return "";
  const g = exInfo(x).group, on = r3Mode(x.week, x.day).some(e => e.r === x.r); if (!on && loggedSets(x) >= x.sets) return "";
  const mus = g ? g.toLowerCase() : "this muscle";
  const what = f.short != null && f.short >= 2 ? `${Math.round(f.short)} rep${Math.round(f.short) === 1 ? "" : "s"} under your recent sessions` : `${Math.round(f.drop * 100)}% under your recent sessions`;
  const plan = f.lvl === "stop" ? `The hard work for ${mus} is done for today. Move to the next muscle in the plan and keep the session going.`
    : `Keep going with ${esc(fmtL(mk(x), r3Load(x, f.w)))}, 1 set fewer on each ${mus} exercise, and stop each set with 2+ reps in reserve.`;
  return `<div class="bump down r3"><span><b>First set: ${what}.</b> ${plan}</span>${on ? `<button type="button" data-a="r3" data-v="0">Applied · undo</button>` : `<button type="button" data-a="r3" data-v="1" data-lvl="${f.lvl}" data-w="${r3Load(x, f.w)}">Apply</button>`}</div>`;
}
function setR3(x, lvl) {
  const all = ls.get("gl.mode", {}), k = x.week + "|" + x.day, m = all[k] || {};
  m.r3 = (m.r3 || []).filter(e => e.r !== x.r); if (lvl) m.r3.push({ r: x.r, g: exInfo(x).group || null, lvl });
  if (!m.r3.length) delete m.r3; all[k] = m; ls.set("gl.mode", all);
}
/* RIR calibration: sets taken to failure (RIR 0) are objective. From every session that has an earlier
   rated set and a later failure set, learn how far off the rated RIR was (true minus logged). Humans judge
   RIR 0-1 well and RIR 3+ poorly, so the offset applies fully at RIR 3+, partly at 2, not at 0-1. */
let biasCache = null;
function rirBias() {
  if (biasCache) return biasCache;
  const diffs = [];
  for (const y of rows) {
    const L = num(y.load); if (L == null || techOf(y.flag).length) continue;
    const ss = y.s.filter(z => !z.v).map(z => ({ r: num(z.reps), q: num(z.rir), w: sLoad(y, z) ?? L })).filter(z => z.r != null && z.q != null);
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
/* Assisted machines (assisted pull-up / dip): a bigger stack number is LESS work. assistK = bodyweight in the stack's own
   numbers; the work of a set is then K - stack. With no bodyweight or an unmeasured pin/number stack, K = twice the biggest
   stack logged on that machine (our own stand-in: it keeps the order right, so less help is always progress). 0 = not assisted. */
function assistK(x) {
  if (!isAssist(mk(x))) return 0;
  const bw = bwNow(), b = trueLoad(x, 0), a = b == null ? null : trueLoad(x, 1) - b;
  if (bw && a > 0 && (bw - b) / a > 0) return (bw - b) / a;
  const mx = Math.max(0, ...vrows().filter(y => mk(y) === mk(x)).flatMap(y => y.s.map(z => num(sLoad(y, z)) || 0)), num(x.load) || 0);
  return mx > 0 ? 2 * mx : 100;
}
function capOf(p, t) {
  const L = num(p.load), K = assistK(p), ew = w => K ? Math.max(0.5, K - w) : w;
  const sets = p.s.filter(z => z.reps !== "" && (p._real || !z.v)).map(z => ({ r: +z.reps, q: effQ(z.rir === "" ? t : +z.rir), w: sLoad(p, z) ?? L }));
  if (!sets.length) return { cap: 0, sets, Lw: L };
  return { cap: Math.max(...sets.map((z, k) => ew(z.w) * (1 + (z.r + z.q) / 30) * (1 + 0.025 * k))), sets,
    Lw: K ? sets.reduce((a, z) => Math.min(a, z.w), Infinity) : sets.reduce((a, z) => Math.max(a, z.w), 0) || L };   // Lw = the hardest load of last time
}
/* R6, hold load progression (1.70.0; Recovery Encyclopedia 24.3, Grade D): the 7-day sleep mean is under 6 h (4 or more
   nights logged), or the 7-day Stress mean is 1 point or more above the person's own baseline now and a week ago.
   The coach then keeps the load of last time for this week's sessions (reps to the top of the range at most). No session is dropped.
   The research's third clause (1 h under a sleep target on 5 of 7 nights) is not built: the app has no sleep target. */
function r6Hold() {
  if (!D || !D.daily) return ""; const i = dailyIndexFor(today0()); if (i < 0 || i >= D.daily.length) return "";
  const hs = []; for (let k = i; k > i - 7 && k >= 0; k--) { const h = nightH(k); if (h != null) hs.push(h); }
  if (hs.length >= 4) { const m = hs.reduce((a, b) => a + b, 0) / hs.length; if (m < 6) return "your sleep averaged " + fmtKg(m) + " h over the last 7 nights"; }
  const st = k => baseStat(k, d => num(dval(d, "BE")), { floor: 0.5, need: 10, bad: 1 }), a = st(i), b = i >= 7 ? st(i - 7) : null;
  if (a.ready && a.cur != null && a.cur - a.centre >= 1 && b && b.ready && b.cur != null && b.cur - b.centre >= 1) return "your stress has been above your normal for 2 weeks";
  return "";
}
function coach(x) {
  const [lo, hi] = range(x.reps), t = rirT(x.rir), p = prevDone(x);
  if (!p) return { none: true, reps: lo, hi, t };
  const L = num(p.load), st = stepFor(x, L);
  const sets = p.s.filter(z => z.reps !== "" && !z.v).map(z => ({ r: +z.reps, q: z.rir === "" ? t : +z.rir, w: sLoad(p, z) ?? L }));
  if (!sets.length) return { none: true, reps: lo, hi, t };
  if (isDl(x.week)) return { load: Math.max(...sets.map(z => z.w)) || L, reps: lo, t: 3.5, why: "Deload · same load, stop at RIR 3–4, no finisher" };
  // capacity: best set estimate; later sets are done tired, so they count a little more (about 1 rep per set)
  // lookback: the last 3 sessions. One bad day (3%+ below the session before) holds; two in a row lowers the target.
  const hist = sessionsOf(x).slice(0, 3).map(y => capOf(y, t)).filter(h => h.cap > 0);
  if (!hist.length) return { none: true, reps: lo, hi, t };
  let cap = hist[0].cap, oneOff = false;
  if (hist[1] && cap < hist[1].cap * 0.97 && !(hist[2] && hist[1].cap < hist[2].cap * 0.97)) { cap = hist[1].cap * 0.985; oneOff = true; }
  cap *= 1.01;
  const Lw = hist[0].Lw;
  const pain = /\bP([4-9]|10)\b/.test(p.flag || "");
  const stalled = hist.length >= 3 && Math.max(...hist.map(h => h.cap)) / Math.min(...hist.map(h => h.cap)) < 1.01;
  // assisted machine: the search runs on the work (K - stack), so less help = more load; the answer goes back to a stack number
  const K = assistK(x), ew = w => K ? K - w : w, repsE = E => Math.floor(30 * (cap / E - 1) - t + 1e-9), repsAt = w => repsE(ew(w));
  let E = ew(Lw);
  while (repsE(E) > hi && (!K || E + st <= K)) E += st;
  while (repsE(E) < lo && E - st > 0) E -= st;
  const W = K ? Math.round((K - E) * 100) / 100 : lbSnap(x, E, Lw), up = K ? W < Lw : W > Lw;   // up = harder than last time; a lb stack lands on its real kg label
  const rp = Math.max(lo, Math.min(hi, repsE(E))), r1 = sets[0].r;
  let why;
  if (pain) return { load: Lw, reps: Math.min(hi, sets[0].r), t, why: "Pain last time · hold, or use the first alternative" };
  if (techOf(p.flag).length && up) return { load: Lw, reps: Math.max(lo, Math.min(hi, sets[0].r)), t, why: "Hold · " + (techOf(p.flag).includes("FM") ? "form" : "range") + " gave out last time. Own the full rep first" };
  if (oneOff && !up) return { load: Lw, reps: Math.max(lo, Math.min(hi, sets[0].r)), t, why: "Hold · last time looks like an off day" };
  if (up && x.week === (planFor(today0()) || {}).week) { const h6 = r6Hold(); if (h6) return { load: Lw, reps: Math.max(lo, Math.min(hi, repsAt(Lw))), t, why: "Hold the load · " + h6, r6: true }; }
  if (K && W !== Lw) why = up ? "↑ −" + fmtD(mk(x), Lw - W) + " help · you had more in the tank" : "↓ +" + fmtD(mk(x), W - Lw) + " help · last time was too hard";
  else if (W > Lw) why = "↑ +" + fmtD(mk(x), W - Lw) + " · you had more in the tank";
  else if (W < Lw) why = "↓ −" + fmtD(mk(x), Lw - W) + " · last time was too heavy";
  else if (rp > r1) why = "↑ +" + (rp - r1) + " rep" + (rp - r1 > 1 ? "s" : "") + " · same load";
  else why = "Hold · match last time";
  if (stalled) why += " · Stalled 3 sessions: try a swap or a new rep range";
  return { load: W, reps: rp, t, why, stalled };
}
const fmtRir = t => (Number.isInteger(t) ? t : t.toFixed(1)).toString();
/* BS75 evidence chip (Kyle 18 Dec, decisions page: A). Each coach line gets one small chip that names the section of the
   Hypertrophy Encyclopedia (2026.2) behind it and its evidence grade. A tap opens a short plain summary.
   Grades as in the book: A strong (meta-analyses), B moderate (several trials), C weak (small or indirect trials),
   D extrapolated (expert reasoning). The key comes from the coach's own reason, so each rule maps to one section.
   Remote switch: "evidence" in switches.json turns the chips off. */
const EVB = {
  "1.3": ["Proximity to failure", "A", "Muscle growth improves as sets end closer to failure. Stopping 1 to 2 reps short grew muscle about as well as going to failure, with less fatigue. That is why each set has a reps-in-reserve target."],
  "2.1": ["Range of motion", "A-B", "A full range of motion grows muscle at least as well as a short one. The app holds the load until you own the full rep, then adds load."],
  "2.4": ["Exercise variation", "B", "Some variation helps all parts of a muscle grow. Keep 1 to 2 main lifts per muscle for 4 to 8 weeks. When a lift stops moving, a swap or a new rep range is a normal next step."],
  "5.8": ["Sleep", "B-C", "Short sleep lowers muscle building in lab studies. Long-term trials on muscle growth are missing. The app holds the load while your sleep is short."],
  "5.9": ["Stress outside the gym", "C-D", "Students under high stress gained less strength in one 12-week study. No trial has measured muscle growth, so this rule is an extrapolation."],
  "6.2": ["Recovery markers", "B-C", "Your first working set is the best sign of recovery. One low session can be an off day. Reps that fall for 2 or more sessions are a reason to ease off."],
  "6.5": ["Joint and tendon pain", "C", "Pain that settles within 24 hours is usually acceptable. Otherwise use a pain-free variant or a lighter load. Tendons adapt more slowly than muscle."],
  "7.1": ["Progressive overload", "B", "Adding load and adding reps gave about the same muscle growth in trained people. The app adds one of the two when your last session left reps in the tank."],
  "7.2": ["Deloads, breaks and time off", "B", "A lighter week or a short break does not cost muscle size. Size stays about the same for 2 to 3 weeks without training. A lighter week lets fatigue fall."]
};
function evKey(co, x) {
  if (!co) return ""; if (co.none) return "1.3";
  const w = String(co.why || "");
  if (x && isDl(x.week) || /^Deload/.test(w) || /last trained \d+ days ago/.test(w)) return "7.2";
  if (/^Pain/.test(w)) return "6.5";
  if (/gave out last time/.test(w)) return "2.1";
  if (/off day|came in under your recent sessions/.test(w)) return "6.2";
  if (co.r6) return /sleep/.test(w) ? "5.8" : "5.9";
  if (co.stalled) return "2.4";
  return "7.1";
}
const evChip = (co, x) => { if (!featOn("evidence")) return ""; const k = evKey(co, x), e = EVB[k]; return e ? `<button type="button" class="evchip" data-act="evsum" data-ev="${k}" aria-label="Evidence: book section ${k}, grade ${e[1]}">Book ${k} · Grade ${e[1]}</button>` : ""; };
function evSheet(k) {
  const e = EVB[k]; if (!e) return; let el = $("evsheet"); if (!el) { el = document.createElement("div"); el.id = "evsheet"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="evclose" aria-label="Close">✕</button><h2>Why the coach says this</h2><span></span></div><div class="sheetbody"><section class="card"><div class="nutlabel">Hypertrophy Encyclopedia, section ${k}</div><h2>${esc(e[0])}</h2><p>${esc(e[2])}</p><p class="sub">Evidence grade ${esc(e[1])}. A means strong (many trials pooled). B means moderate (several good trials). C means weak (small or indirect trials). D means expert reasoning with no direct trial. This is training information, not medical advice.</p><button type="button" class="btn alt full" data-act="evclose">Close</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=evsum],[data-act=evclose]"); if (!b) return; ev.stopImmediatePropagation();
  if (b.dataset.act === "evsum") evSheet(b.dataset.ev); else $("evsheet")?.classList.remove("on"); }, true);
/* warm-up: only the first exercise of each muscle group in today's session */
const MGROUP = ["Chest","Chest","Quads","Quads","Hamstrings","Legs","Glutes","Calves","Shoulders","Shoulders","Shoulders","Back","Back","Back","Arms","Arms","Arms","Arms","Abs","Back","Back","Abs","Calves","Calves"];
function exInfo(x) {
  const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) return { group: null, compound: false };
  const c = libCredOf(e); const mx = Math.max(...c); if (!mx) return { group: null, compound: false };
  return { group: MGROUP[c.indexOf(mx)], compound: c.filter(v => v >= 0.5).length >= 2 };
}
const WU_RAMP = [[[0.75, 4]], [[0.5, 5], [0.8, 3]], [[0.5, 5], [0.7, 3], [0.85, 2]]];   // 10+ reps, 6-9 reps, 5 or fewer
const wuRamp = x => { const lo = range(x.reps)[0]; return WU_RAMP[lo >= 10 ? 0 : lo >= 6 ? 1 : 2]; };
function warmup(x, W) {   // full ramp on the first exercise of each muscle group (Kyle 16 Dec 17:47: legs first does not warm the biceps); none for a muscle already worked, except a feeder while the machine is new
  if (x.lpd === "skip") return null;
  const rs = dayRows(x.week, x.day).filter(y => y.lpd !== "skip"), info = exInfo(x); if (!info.group) return null;
  const st = machOf(mk(x)).bar != null ? Math.max(5, stepFor(x, W)) : stepFor(x, W);   // barbell warm-ups in 5 kg steps: fewer small plates
  const k = rs.indexOf(x), before = rs.slice(0, k), isNew = !sessionsOf(x).length;   // feeder only on a machine never logged before (1.36.0: one logged session = known groove, coach load set)
  const at = f => fmtKg(snapFrom(W * f, W, st, x));
  if (before.some(y => exInfo(y).group === info.group)) return !isNew ? null : !W || W < 15 ? "1 feeder set: light × 5 (new machine: find the groove)" : "1 feeder set: " + at(0.6) + " × 5 (new machine: find the groove)";
  // 1.109.0, first exercise of the session (1.125.0: and of each muscle group): the ramp follows the working reps (Conditioning Encyclopedia 17.3; Enes 2026,
  // PMID 43116191: 0, 1 and 2 warm-up sets gave equal reps at a 10RM load; Ribeiro 2020, PMID 32971729: at 6 reps a
  // ramp that reaches about 80% of the working load beat one light set). The low end of the rep range decides.
  const ramp = wuRamp(x);
  if (!W || W < 15) return ramp.length === 1 ? "1 easy set × 4, then go" : ramp.length === 2 ? "2 easy ramp-up sets (5, 3 reps)" : "3 easy ramp-up sets (5, 3, 2 reps), then go";
  return ramp.map(([f, n]) => at(f) + " × " + n).join(" · ");
}
/* failure-set calibration (plan): one set to failure per machine or isolation exercise every 3-4 weeks, from week 3 */
function failDue(x) {
  if (x.week < 3 || isDl(x.week) || x.gap || x.lpd || x.capped || x.r3cut || (exInfo(x).compound && !["machine", "cable"].includes(eqOf(x.plain))) || /romanian|RDL/i.test(x.plain)) return false;
  const past = sessionsOf(x); if (!past.length) return false;
  const lastF = past.find(y => y.s.some(z => z.reps !== "" && num(z.rir) === 0));
  return !lastF || x.week - lastF.week >= 3;
}
/* fatigue in the wrong place: something other than the target muscle stopped the set, so it counts as half (plan).
   Tokens G / LB / B / OM in the Log flag column; the sheet counts each as -0.5. One per set. */
const FATLOC = { G: ["Grip", "use straps if this lift lets you. Where straps do not fit (fixed handles, single-arm work), use chalk, a thicker or different handle, or a version you can strap", "Hands or forearms gave out first"], LB: ["Lower back", "use Alt 1 or a supported version", "Your back tired before the target"], B: ["Breathing", "rest longer before the set, until your breathing is calm", "Out of breath before the muscle"], OM: ["Other muscle", "use Alt 1, or pick a version that takes that muscle out", "Pick which one below"] };
/* form broke down (FM) or the range got shorter (RM): the set ended before the target muscle did, so it is not true failure.
   The coach holds the load next time (no add) and the RIR check does not learn from it. No G in these tokens: the sheet counts G as half a set. */
const TECH = { FM: ["Form", "Form broke down. Not true failure: the coach holds the load next time."], RM: ["Range", "Range got shorter. Not true failure: the coach holds the load next time."] };
const techOf = fl => Object.keys(TECH).filter(k => FATRX(k).test(fl || ""));
const ICO = { F: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', FM: '<path d="M4 20 12 4l8 16"/><path d="M8 13h8"/>', RM: '<path d="M3 12h18"/><path d="m7 8-4 4 4 4"/><path d="m17 8 4 4-4 4"/>', S: '<path d="M12 3v18"/><path d="M5 8h14"/><path d="m5 8-3 6h6z"/><path d="m19 8-3 6h6z"/>', P: '<path d="M12 3v12"/><circle cx="12" cy="19.5" r="1"/>' };
const ico = k => `<svg class="fic" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const FATRX = k => new RegExp("(^|[^A-Za-z@-])" + k + "([^A-Za-z]|$)");
/* BS72 (Kyle 17 Dec 22:11 ✅): "Not today" on the coach line, with one reason. It goes to the flag cell (Log col S) as
   NT:heavy / NT:light / NT:busy / NT:pain, so the sheet shows which suggestions people turn down. Pain only flags the
   lift: no advice. Tap the same reason again to take it back. */
const NT_WHY = [["heavy", "Too heavy"], ["light", "Too light"], ["busy", "Kit busy"], ["pain", "Pain"]];
function ntLine(x) {
  const m = (x.flag || "").match(/\bNT:(\w+)/), on = m && m[1];
  if (on) return `<div class="ntline">Not today: ${esc((NT_WHY.find(w => w[0] === on) || [, on])[1].toLowerCase())}. Noted in your sheet. <button type="button" class="linkbtn" data-a="ntv" data-v="${esc(on)}">Undo</button></div>`;
  if (x._ntOpen) return `<div class="ntline"><span class="sub">Why not today?</span><div class="chips sm">${NT_WHY.map(([v, l]) => `<button type="button" data-a="ntv" data-v="${v}">${l}</button>`).join("")}</div></div>`;
  return loggedSets(x) ? "" : ` <button type="button" class="linkbtn ntbtn" data-a="nt">Not today</button>`;
}
const fatKey = fl => Object.keys(FATLOC).find(k => FATRX(k).test(fl)) || "";
const omOf = fl => { const m = String(fl || "").match(/(?:^|\s)OM@(\d)/); return m ? FGRP[+m[1]]?.[0] || "" : ""; };
function limiterLine(fl) { const k = fatKey(fl), bal = FATRX("S").test(fl), om = k === "OM" ? omOf(fl) : "";
  const fix = [k ? (om ? `use Alt 1, or a version that takes your ${om.toLowerCase()} out` : FATLOC[k][1]) : "", bal ? "brace with a free hand or use a machine" : ""].filter(Boolean);
  return (fix.length ? `<div class="limfix">Counts as ½ set. Next time: ${fix.join("; ")}.</div>` : "") + techOf(fl).map(t => `<div class="limfix">${TECH[t][1]}</div>`).join(""); }
/* weaker side (plan): start with it and match its reps; if one side stays over 10% behind for 3 weeks, add 1 set for it */
function sideGap(y) { let L = 0, R = 0; y.s.forEach(z => { const p = String(z.side || "").split("/"); if (p.length === 2 && p[0] !== "" && p[1] !== "") { L += +p[0]; R += +p[1]; } }); return L + R ? { L, R, weak: L < R ? "left" : L > R ? "right" : "", gap: Math.abs(L - R) / Math.max(L, R) } : null; }
function sideInfo(x) {
  const hist = sessionsOf(x).map(y => ({ week: y.week, g: sideGap(y) })).filter(h => h.g);
  if (!hist.length) return null;
  const byWeek = []; hist.forEach(h => { if (!byWeek.some(b => b.week === h.week)) byWeek.push(h); });
  const last3 = byWeek.slice(0, 3), weak = hist[0].g.weak;
  const extra = last3.length === 3 && weak && last3.every(h => h.g.weak === weak && h.g.gap > 0.10) && last3[0].week - last3[2].week === 2;
  return { weak, gap: hist[0].g.gap, extra };
}
const isUni = x => machOf(mk(x)).sides === "uni" || hasTag(mk(x), "uni");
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
function sessDate(y) { const i = y.week === 0 && !y.arch ? DAYI[y.day] : (y.week - 1) * 7 + 4 + DAYI[y.day]; return fmtDate(dateForIndex(i)); }
const histKey = n => { const v = varOfName(n); return v ? varKey(v.parent, v.code) : n; };
function openHistory(x) {
  const hk = x.key || histKey(x.plain), V = vrows(), all = V.filter(y => keyOf(y) === hk && loggedSets(y)).sort((a, b) => tkey(b) - tkey(a));
  const par = (vMeta[hk] || {}).parent || hk, sib = [...new Set(V.map(keyOf))].filter(k => k !== hk && (k === par || (vMeta[k] || {}).parent === par) && V.some(y => keyOf(y) === k && loggedSets(y)));
  const t = rirT(x.rir), caps = all.map(y => capOf(y, t).cap);
  const best = all.length ? Math.max(...caps) : 0;
  const W = 340, H = 110, L = 8, Rr = 8, T = 10, B = 18, pts = all.map((y, k) => [all.length - 1 - k, caps[k]]).reverse();
  let chart = "";
  if (pts.length > 1) {
    const ys = pts.map(p => p[1]), y0 = Math.min(...ys) * 0.98, y1 = Math.max(...ys) * 1.02, xm = pts.length - 1;
    const X = v => L + v / xm * (W - L - Rr), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
    const rev = [...all].reverse(), sp = pts.map((p, k) => [+X(p[0]).toFixed(1), +Y(p[1]).toFixed(1), (rev[k].week === 0 ? "Intro" : "Week " + rev[k].week) + " · " + Math.round(p[1]) + " kg"]);
    const bi = pts.findIndex(p => p[1] === best), pin = bi >= 0 ? `<g class="pbpin" aria-hidden="true"><line x1="${X(pts[bi][0])}" x2="${X(pts[bi][0])}" y1="${Y(best) - 5}" y2="${Math.max(12, Y(best) - 22)}"/><circle cx="${X(pts[bi][0])}" cy="${Math.max(10, Y(best) - 26)}" r="8"/><text x="${X(pts[bi][0])}" y="${Math.max(10, Y(best) - 26) + 3}" text-anchor="middle">PB</text></g>` : "";
    chart = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Strength trend" data-scrub='${esc(JSON.stringify(sp))}'><polyline fill="none" stroke="var(--orange,#FF5A1F)" stroke-width="3" stroke-linejoin="round" points="${pts.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>${pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" fill="${p[1] === best ? "var(--cyan,#19D3DA)" : "var(--ink)"}"/>`).join("")}<text x="${L}" y="${H - 4}">First</text><text x="${W - Rr}" y="${H - 4}" text-anchor="end">Latest</text>${pin}</svg>`;
  }
  const list = all.map((y, k) => {
    const sets = y.s.filter(z => z.reps !== "").map(z => `<span>${esc(z.split ? z.split.replace(/\//g, "·") : (z.load || y.load))} × ${esc(z.reps)}<small>@${esc(z.rir === "4" ? "4+" : z.rir)}</small></span>`).join("");
    return `<div class="hrow ${caps[k] === best ? "best" : ""}"><div class="tr"><b>${y.arch ? `Block ${y.arch} · ${y.bw === 0 ? "intro" : "week " + y.bw}` : y.week === 0 ? "Intro" : "Week " + y.week} · ${esc(sessDate(y))}</b>${caps[k] === best ? `<span class="tag g">Best</span>` : ""}</div><div class="hsets">${sets}</div>${y.notes ? `<div class="hint">${esc(y.notes)}</div>` : ""}</div>`;
  }).join("") || `<div class="empty" data-drop="GROW">No sessions logged yet.</div>`;
  let el = $("history"); if (!el) { el = document.createElement("div"); el.id = "history"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="histclose" aria-label="Close">✕</button><h2>${esc(shortName(x))}</h2><span></span></div>
    <div class="sheetbody"><button type="button" class="btn alt sm exopen" data-expage="${esc(x.plain)}">Open the exercise page</button><div class="sub">${all.length} session${all.length === 1 ? "" : "s"} · line = strength estimate (load × reps × effort)${vMeta[hk] ? ". Own PBs and score; does not count for " + esc(nice(par)) : ""}</div>${sib.length ? `<div class="chips sm vsib">${sib.map(k => `<button type="button" data-hist="${esc(k)}">${esc(k === par ? nice(par) + " (standard)" : varLabel(vMeta[k].code))}</button>`).join("")}</div>` : ""}${chart}${list}</div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-act=histclose]")) { $("history")?.classList.remove("on"); return; }
  const hl = ev.target.closest("[data-hist]");
  if (hl) { const n = hl.dataset.hist.split(VSEP)[0]; const x = rows.find(y => y.plain === n) || { plain: n, key: n, rir: "2", reps: "8-12", week: 99, day: "D6", s: [] }; openHistory(x); return; }
  const h = ev.target.closest("[data-a=hist]"); if (!h) return;
  const c = h.closest(".card[data-i]"); if (c) openHistory(rows[+c.dataset.i]);
});
/* ===== modifiers drawer (1.40.0): turn modifiers on or off for one exercise today, plus a key of every badge =====
   The tags live in the Log name (col C), as Add exercise writes them: "Leg curl (SS-B) [LP] [SH] (added)". Only this
   row changes, so later weeks keep their plan. A superset is set by pairing in Add exercise, so it is in the key only. */
const MODORD = ["LP", "SH", "DS", "RP", "BFR"];
let modFor = null;   // Log row number of the exercise the drawer is open for
let modMorph = null, modN0 = 0;   // modMorph {r, dir "in"|"out"}: play the badge merge on that card once; modN0 = badges when the drawer opened
// Kyle 17 Dec 18:21: a superset split with "Too far apart" is not a superset any more: no SS modifier, no superset badge credit
const ssLive = x => { const l = ssOf(x); return !!l && rows.some(y => y !== x && y.week === x.week && y.day === x.day && ssOf(y) === l && ssJoined(x, y)); };
const modCount = x => modsOf(x.name).length;
function modsName(name, on) {
  const added = /\s*\(added\)$/.test(name), base = name.replace(/\s*\[(?:LP|SH|DS|MR|RP|BFR)\]/g, "").replace(/\s*\(added\)$/, "").trim();
  return base + MODORD.filter(k => on.includes(k)).map(k => " [" + k + "]").join("") + (added ? " (added)" : "");
}
function modsDrawer() {
  const x = rows.find(y => y.r === modFor); if (!x) return;
  const on = modsOf(x.name), ss = (x.name.match(/\(SS-([A-Z])\)/) || [])[1];
  let el = $("modsheet"); if (!el) { el = document.createElement("div"); el.id = "modsheet"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="modclose" aria-label="Close">✕</button><h2>Modifiers</h2><span></span></div><div class="sheetbody">
    <section class="card"><div class="nutlabel">${esc(nice(x.plain))}</div><p class="sub">Tap a badge to turn it on or off for today. Later weeks keep the plan.</p>
    <div class="chips modpick">${MODORD.map(k => `<button type="button" class="${on.includes(k) ? "on" : ""}" data-act="modtog" data-k="${k}" aria-pressed="${on.includes(k)}">${modBadge(k, MODFULL[k])}</button>`).join("")}</div>
    ${ss ? `<p class="sub">${modBadge("SS")} This exercise is in a superset. To change the pair, use Session tools › Add exercise.</p>` : ""}</section>
    <section class="card"><div class="nutlabel">Execution</div><p class="sub">Did it a different way today? Name it. It gets its own history, so the coach does not compare it with the standard lift.</p>
    <div class="exrow"><input id="exIn" type="text" class="txt" maxlength="40" autocomplete="off" placeholder="e.g. somersault squat" value="${esc(x.ex || "")}"><button type="button" class="btn" data-act="exsave">Save</button></div>
    ${(p => p.length || x.ex ? `<div class="chips sm exold">${p.map(v => `<button type="button" data-act="exset" data-v="${esc(v)}" class="${x.ex === v ? "on" : ""}">${esc(v)}</button>`).join("")}${x.ex ? `<button type="button" data-act="exset" data-v="">Standard (clear)</button>` : ""}</div>` : "")([...new Set(rows.filter(y => y.plain === x.plain && y.ex).map(y => y.ex))])}</section>
    <section class="card"><div class="nutlabel">Badge key</div><div class="modkey">${Object.keys(MODS).map(k => `<div class="mkrow">${modBadge(k, 0)}<span><b>${esc(MODFULL[k])}.</b> ${esc(MODKEY[k])}</span></div>`).join("")}</div></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
async function setEx(x, v) {
  v = String(v || "").replace(/::/g, ":").replace(/\s+/g, " ").trim().slice(0, 40); if (v === (x.ex || "")) return;
  x.ex = v; const row = D.log[x.r - 5]; if (row) { while (row.length < 46) row.push(""); row[45] = vrJoin(x); } ls.set("gl.cache", D);
  const j = vrJoin(x), r = x.r; digest(); if (route === "train") render(); modsDrawer();
  await enqueue([{ range: `Log!AT${r}`, values: [[textSafe(j)]] }]);
}
async function setMods(x, on) {
  const nn = modsName(x.name, on); if (nn === x.name) return;
  const v = D.log[x.r - 5]; if (v) v[2] = nn; x.name = nn; ls.set("gl.cache", D);
  digest(); if (route === "train") render(); modsDrawer();
  await enqueue([{ range: `Log!C${x.r}`, values: [[nn]] }]);
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-act=modclose]")) { ev.stopImmediatePropagation(); $("modsheet")?.classList.remove("on");
    const x = rows.find(y => y.r === modFor), n = x ? modCount(x) : 0; modFor = null;
    if (x && route === "train" && (n >= 3) !== (modN0 >= 3)) { modMorph = { r: x.r, dir: n >= 3 ? "in" : "out" }; const c = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`); if (c) { const was = c.querySelector(".tags")?.innerHTML; c.outerHTML = card(x, rows.indexOf(x)); const tg = document.querySelector(`.card[data-i="${rows.indexOf(x)}"] .tags`); if (modMorph.dir === "in") mergeFx(tg); else if (was) unmergeFx(tg, was); } modMorph = null; }
    return; }
  const e1 = ev.target.closest("[data-act=exsave],[data-act=exset]");
  if (e1) { ev.stopImmediatePropagation(); const x = rows.find(y => y.r === modFor); if (x) setEx(x, e1.dataset.act === "exsave" ? $("exIn").value : e1.dataset.v); return; }
  const t = ev.target.closest("[data-act=modtog]");
  if (t) { ev.stopImmediatePropagation(); const x = rows.find(y => y.r === modFor); if (!x) return; const on = modsOf(x.name), k = t.dataset.k; setMods(x, on.includes(k) ? on.filter(q => q !== k) : [...on, k]); return; }
  const m = ev.target.closest("[data-a=mods]"); if (!m) return;
  const c = m.closest(".card[data-i]"); if (!c) return; ev.stopImmediatePropagation();
  modFor = rows[+c.dataset.i].r; modN0 = modCount(rows[+c.dataset.i]); modsDrawer();
});
/* plate calculator: barbell exercises with a bar weight set in Plan > Machines */
/* plates: the sizes this person's gym has (settings.plates; gyms differ, many have no 25 kg plates), and how they
   loaded one exercise when it differs from the fewest-plates answer (settings.plateMix[exercise] = one side, e.g. 4 x 10).
   A saved mix is used while it still adds up to the load on the card. */
const fmtP = v => String(Math.round(v * 100) / 100);   // plate sizes keep 2 decimals (1.25, not 1.3)
const PLATE_ALL = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5], PLATE_DEF = [20, 15, 10, 5, 2.5, 1.25];
const gymPlates = () => { const p = (settings.plates || []).map(Number).filter(v => PLATE_ALL.includes(v)); return (p.length ? p : PLATE_DEF).slice().sort((a, b) => b - a); };
function platesFor(perSide) {
  const out = []; let r = Math.round(perSide * 100) / 100;
  for (const pl of gymPlates()) while (r >= pl - 1e-6) { out.push(pl); r = Math.round((r - pl) * 100) / 100; }
  return { out, left: r };
}
const perSideOf = (x, W) => (W - machOf(mk(x)).bar) / (sideK(mk(x)) > 1 ? 1 : 2);
const mixFor = (x, W) => { const m = (settings.plateMix || {})[x.plain]; if (!m || !m.length) return null; const t = m.reduce((a, v) => a + v, 0); return Math.abs(t - perSideOf(x, W)) < 1e-6 ? m : null; };
function platesLine(x, W) {
  const m = machOf(mk(x)); if (m.bar == null || !W || W <= m.bar) return "";
  const mix = mixFor(x, W), { out, left } = mix ? { out: mix, left: 0 } : platesFor(perSideOf(x, W));
  return `<div data-plates><div class="plates"><b>Each side</b> ${out.map(v => `<i class="pl pl${String(v).replace(".", "_")}">${fmtP(v)}</i>`).join("")}${left ? ` <span class="sub">+${fmtKg(left)} kg short</span>` : ""}<button type="button" class="plchg" data-a="plateedit" aria-expanded="${plateOpen.has(x.plain)}">${mix ? "Your way ✎" : "Change ✎"}</button></div>${plateOpen.has(x.plain) ? plateEdit(x, W) : ""}</div>`;
}
const plateOpen = new Set();   // exercises with the plate editor open (survives a re-read of the log)
function plateEdit(x, W) {
  const have = gymPlates(), ps = perSideOf(x, W), cur = (settings.plateMix || {})[x.plain] || [], tot = cur.reduce((a, v) => a + v, 0);
  return `<div class="msetup plateedit"><div class="mq">Plates at your gym</div><div class="chips sm">${PLATE_ALL.map(v => `<button type="button" data-a="plategym" data-v="${v}" class="${have.includes(v) ? "on" : ""}">${fmtP(v)}</button>`).join("")}</div>
    <p class="sub">Tap to add or take away. Used for every plate-loaded lift.</p>
    <div class="mq">How you loaded it, each side <span class="sub">${fmtKg(tot)} of ${fmtKg(ps)} kg</span></div>
    <div class="plates">${cur.length ? cur.map((v, k) => `<button type="button" class="pl pl${String(v).replace(".", "_")}" data-a="platepop" data-k="${k}" aria-label="Take off ${fmtP(v)}">${fmtP(v)}</button>`).join("") : `<span class="sub">Tap plates below, in the order they go on.</span>`}</div>
    <div class="chips sm">${have.map(v => `<button type="button" data-a="plateadd" data-v="${v}">+ ${fmtP(v)}</button>`).join("")}</div>
    ${cur.length && Math.abs(tot - ps) > 1e-6 ? `<p class="sub">${tot < ps ? fmtKg(ps - tot) + " kg to go" : fmtKg(tot - ps) + " kg too much"}. The card shows your way once it adds up.</p>` : ""}
    <div class="row2"><button type="button" class="linkbtn" data-a="plateclear">Fewest plates</button><button type="button" class="btn alt" data-a="platedone">Done</button></div></div>`;
}
/* plate path: the order to load plates from the warm-ups to the working weight with the fewest changes.
   Plates come off a sleeve last-on-first-off, so only plates on the outside can be swapped without unloading. */
function plateCombos(p) {
  const PLATES = gymPlates();
  const out = [], rec = (rem, start, cur) => { if (out.length > 60) return; if (Math.abs(rem) < 1e-6) { out.push(cur.slice()); return; } if (cur.length >= 7) return;
    for (let i = start; i < PLATES.length; i++) if (PLATES[i] <= rem + 1e-6) { cur.push(PLATES[i]); rec(Math.round((rem - PLATES[i]) * 100) / 100, i, cur); cur.pop(); } };
  rec(Math.round(p * 100) / 100, 0, []); return out;
}
function platePath(loads, bar, div = 2) {
  const C = loads.map(W => (W - bar) / div <= 0 ? [[]] : plateCombos((W - bar) / div)); if (C.some(c => !c.length)) return null;
  const cost = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return a.length - k + b.length - k; };
  // score = plate changes + 0.6 per plate on the bar (a long stack of small plates is slow too)
  let dp = C[0].map(c => ({ c: c.length * 1.6, path: [c] }));
  for (let i = 1; i < C.length; i++) dp = C[i].map(c => dp.reduce((best, d) => { const v = d.c + cost(d.path[d.path.length - 1], c) + 0.6 * c.length; return !best || v < best.c ? { c: v, path: [...d.path, c] } : best; }, null));
  return dp.reduce((a, b) => a.c <= b.c ? a : b);
}
/* 15 Dec 20:35 (Kyle: warm-ups are not the meat and potatoes): the warm-up is one line; the plate steps fold under it */
const wuOpen = new Set();
document.addEventListener("toggle", ev => { const d = ev.target; if (d.matches?.("[data-wu]") && d.dataset.k) d.open ? wuOpen.add(d.dataset.k) : wuOpen.delete(d.dataset.k); }, true);
function wuLine(x, W) {
  const wu = warmup(x, W); if (!wu) return "";
  const lbl = /^1 feeder/.test(wu) ? "Feeder" : "Warm-up", txt = esc(wu.replace(/^1 feeder set: /, "")), m = machOf(mk(x));
  const path = m.bar != null && W > m.bar && !mixFor(x, W) && !isTA(x) ? platePathLine(x, W, m.bar) : "";
  return path ? `<details class="wu wud" data-wu data-k="${esc(x.plain)}" ${wuOpen.has(x.plain) ? "open" : ""}><summary><b>${lbl}</b> ${txt}<span class="wupl">Plates</span></summary>${path}</details>`
    : `<div class="wu" data-wu><b>${lbl}</b> ${txt}</div>`;
}
function platePathLine(x, W, bar) {
  const wu = warmup(x, W), sets = wu && /×/.test(wu) ? [...wu.matchAll(/([\d.]+) × (\d+)/g)].map(m => ({ L: +m[1], r: m[2] })).filter(v => v.L > bar && v.L < W) : [], loads = sets.map(v => v.L);
  if (!loads.length) return "";
  const best = platePath([...loads, W], bar, sideK(mk(x)) > 1 ? 1 : 2); if (!best) return "";   // a load typed per side is not halved again
  // 15 Dec (Kyle: "write it more clearly so I know what weight and reps"): one row per step, named, with the reps,
  // then what goes on (+) and comes off (−) each side
  // 15 Dec 20:20 (Kyle: "+15 −10" meant nothing): each row shows the whole stack on each side, then the change in words
  const chip = v => `<i class="pl pl${String(v).replace(".", "_")}">${fmtP(v)}</i>`, said = a => a.map(fmtP).join(" and ");
  const steps = best.path.map((c, i) => { const prev = i ? best.path[i - 1] : []; let k = 0; while (k < prev.length && k < c.length && prev[k] === c[k]) k++;
    const off = prev.slice(k), on = c.slice(k), w = i < loads.length;
    const how = !i ? (c.length ? "Load these plates" : "Empty bar") : [off.length ? "Take off " + said(off) : "", on.length ? (off.length ? "then add " : "Add ") + said(on) : ""].filter(Boolean).join(", ") || "No change";
    return `<div class="pp"><span class="ppn">${w ? "Warm-up " + (i + 1) : "Working sets"}</span><b>${fmtKg(w ? loads[i] : W)} kg${w ? " × " + sets[i].r : ""}</b><span class="ppst">${c.length ? c.map(chip).join("") : "<em>bar only</em>"}</span><span class="ppc">${how}</span></div>`; });
  return `<div class="ppath"><div class="pph">Plates on each side <small>inside first</small></div>${steps.join("")}</div>`;
}
function perSetDiff(p) { return !!p && p.s.some(z => z.reps !== "" && z.load && num(z.load) !== num(p.load)); }
function setsText(p) {
  const ss = p.s.filter(z => z.reps !== "").map(z => z.part ? Object.assign({}, z, { reps: z.reps + "+" + z.part + "p" }) : z).map(z => z.v ? Object.assign({}, z, { reps: z.reps + " " + varLabel(z.v).toLowerCase() }) : z);
  if (ss.some(z => z.split)) return ss.map(z => (z.split ? z.split.replace(/\//g, "·") : (z.load || p.load)) + "×" + z.reps).join(", ") + " (B·M·E kg)";
  if (!perSetDiff(p)) return p.load + " kg × " + ss.map(z => z.reps).join(", ");
  return ss.map(z => (z.load || p.load) + "×" + z.reps).join(", ") + " kg";
}
/* per-side logging: one clear question instead of an "I log one side" switch. "each" = you type one side's load and both
   sides move together (e.g. 40 kg on each arm of an incline press); "" = you type the total. One arm / one leg at a time
   is the separate "uni" tag. attr = the data attribute the click handler listens for. */
const sidesPick = (k, attr) => { const each = machOf(k).sides === "each";
  return `<div class="sidespick"><div class="mq">What you type in Load</div><div class="chips sm eq" style="--n:2" role="radiogroup" aria-label="What you type in Load">${[["", "Total, both sides"], ["each", "One side only"]].map(([v, l]) => `<button type="button" ${attr}="${esc(k)}" data-v="${v}" role="radio" aria-checked="${each === !!v}" class="${each === !!v ? "on" : ""}">${l}</button>`).join("")}</div>
    <p class="sub">${each ? "Type what is on one side, e.g. 40 kg per arm. The app doubles it for the strength score." : "Type all the plates on the machine. For 40 kg on each arm, type 80, or pick One side only and type 40."}</p></div>`; };
/* the card's equipment box: closed by default, its summary says how the lift is done and on which machine */
const eqOpen = new Set();
function eqBox(x) {
  const k = mk(x), T = tagsOf(k), ta = isTA(x), sd = machOf(k).sides, vs = variantsOf(x.plain), plates = T.includes("plate");
  return `<details class="eqbox${T.length ? " eqset" : ""}" data-eqbox ${eqOpen.has(x.plain) ? "open" : ""}><summary><b>Equipment</b><span>${esc(eqSummary(k))}${x.vr ? ` · <i>${esc(x.vr)}</i>` : ""}</span></summary>
    <div class="chips sm eqtags">${EQTAGS.map(([t, l]) => `<button type="button" data-a="eqtag" data-v="${t}" class="${T.includes(t) ? "on" : ""}" aria-pressed="${T.includes(t)}">${l}</button>`).join("")}</div>
    <p class="sub">Mix and match how you did it. The app works out the load from it.</p>
    ${T.includes("bw") || /assist/i.test(x.plain) || T.includes("assist") ? `<div class="togrow"><button type="button" class="tatog ${isAssist(k) ? "on" : ""}" data-a="assisttog" role="switch" aria-checked="${isAssist(k)}"><span class="trk"><i></i></span>The stack helps me</button></div>${isAssist(k) ? `<p class="sub">Type the number on the stack. Your strength score uses your bodyweight minus that number.</p>` : ""}` : ""}
    ${T.includes("band") ? `<p class="sub">Bands or chains: the sets are logged, but they give no strength score.</p>` : ""}
    ${plates ? `<div class="togrow"><button type="button" class="tatog ${ta ? "on" : ""}" data-a="tatoggle" role="switch" aria-checked="${ta}"><span class="trk"><i></i></span>Torque arm</button></div>${T.includes("uni") ? `<p class="sub">One arm / one leg: you train one side at a time. Type what that one side lifts.</p>` : sidesPick(k, 'data-a="eachtog" data-k')}` : ""}
    <label class="sides vsel"><span>Machine</span><select data-a="variant" aria-label="Which machine">${[["", "Standard"], ...vs.map(v => [v.name, v.name + (v.gym ? " · " + v.gym : "")])].map(([v, l]) => `<option value="${esc(v)}" ${(x.vr || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}<option value="__new">＋ Save as a new machine…</option></select></label>
    <button type="button" class="linkbtn machsharebtn" data-act="machshare" data-k="${esc(k)}">Share this machine (link or QR code)</button>
    ${x._vnew ? `<div class="msetup vnew"><div class="mq">Save these settings as a machine</div><input type="text" class="txt" data-vn="name" placeholder="Name, e.g. Hammer Strength row" maxlength="40"><input type="text" class="txt" data-vn="gym" placeholder="Gym (optional)" maxlength="30" value="${esc((gymNow() || {}).name || "")}">
      <p class="sub">Each machine keeps its own pulley, stack, plates and coach history, so a new machine does not change your other numbers.</p><div class="row2"><button type="button" class="linkbtn" data-a="vcancel">Cancel</button><button type="button" class="btn alt" data-a="vsave">Save</button></div></div>` : ""}
  </details>`;
}
function setVariant(x, v) {
  x.vr = v; const row = D.log[x.r - 5]; if (row) { while (row.length < 46) row.push(""); row[45] = vrJoin(x); } ls.set("gl.cache", D);
  enqueue([{ range: `Log!AT${x.r}`, values: [[textSafe(vrJoin(x))]] }]);
}
function setupBox(x) {
  const m = machOf(mk(x)), u = m.unit, ch = STEPCH[u] || [];
  return `<div class="msetup"><div class="mq">${u ? "This machine" : "First time on this machine"}: how does it show the weight?</div>
    <div class="chips">${UNITS.map(([v, l]) => `<button type="button" data-a="munit" data-v="${v}" class="${u === v ? "on" : ""}">${l}</button>`).join("")}<button type="button" data-a="platetog">Plates I load</button></div>
    ${u && u !== "pin" ? `<div class="mq">Each pin adds how much?</div><div class="chips">${ch.map(v => `<button type="button" data-a="mstep" data-v="${v}" class="${m.step === v ? "on" : ""}">${v}${u === "num" ? "" : " " + u}</button>`).join("")}<input inputmode="decimal" data-a="mstepin" aria-label="Other step" placeholder="other" value="${m.step && !ch.includes(m.step) ? m.step : ""}"></div>` : ""}
    ${u ? `<button type="button" class="btn alt" data-a="mdone">Done</button>` : ""}
    <p class="sub">You log the number the machine shows. Change this later in Plan › Exercises, or tap "Load" on this card.</p></div>`;
}
/* Machine setup (1.40.0, feedback item 10): each machine (movement > machine > setup) keeps its own seat / pad / handle
   settings in Machines column M, shown on the card, instead of notes piling up on one exercise. */
const SETUP_F = [["machine", "Machine"], ["seat", "Seat"], ["pad", "Pad"], ["handles", "Handles"], ["range", "Range"], ["other", ""]];
function setupParse(t) { const o = {}; String(t || "").split(" · ").forEach(p => { const f = SETUP_F.find(([k, l]) => l && p.startsWith(l + " ")); if (f) o[f[0]] = p.slice(f[1].length + 1); else if (p) o.other = (o.other ? o.other + " " : "") + p; }); return o; }
function setupLine(x, p) {
  /* Pinned note (Kyle 15 Dec, B3): one note of 40 characters per machine that stays on the card every week (straps, a cue).
     Machines column N. It is edited and cleared in the same box as the set-up. */
  const m = machOf(mk(x)), su = m.setup, pin = m.pin, who = x.vr || "", has = tagsOf(mk(x)).some(t => ["pin", "plate", "cable", "smith"].includes(t));
  const head = `<div class="mach">${who ? `<b>${esc(who)}</b>` : p.machine && !su ? `<b>Machine</b> ${esc(p.machine)}` : ""}${su ? `<span class="setup"><b>${who ? "Setup" : "Machine"}</b> ${esc(su.replace(/^Machine /, ""))}</span>` : ""}${pin ? `<span class="pinnote"><b>Note</b> ${esc(pin)}</span>` : ""}<button type="button" class="linkbtn" data-a="setupedit">${has || su ? (su ? "Edit setup" : "Add setup") : pin ? "Edit note" : "Add note"}</button>${demoBtn(x)}</div>`;
  if (!x._sedit) return head;
  const o = setupParse(su);
  return head + `<div class="msetup setupedit"><div class="mq">${esc(who || nice(x.plain))}: your ${has || su ? "setup" : "note"}</div><div class="sgrid${has || su ? "" : " noteonly"}">${SETUP_F.map(([k, l]) => `<label><span>${l || "Other"}</span><input type="text" class="txt" data-sf="${k}" value="${esc(o[k] || "")}" maxlength="${k === "other" || k === "machine" ? 60 : 24}" placeholder="${k === "other" ? "e.g. back rest 2" : k === "machine" ? "Brand and model" : "–"}"></label>`).join("")}<label class="pinf"><span>Pinned note</span><input type="text" class="txt" data-sf="pin" value="${esc(pin)}" maxlength="40" placeholder="Stays on the card, e.g. use straps"></label></div>
    <p class="sub">Saved to this machine${m.gym ? " at " + esc(m.gym) : ""}. Next time you pick it, the setup comes with it.</p><div class="row2"><button type="button" class="linkbtn" data-a="setupedit">Cancel</button><button type="button" class="btn alt" data-a="setupsave">Save</button></div></div>`;
}
/* Gyms (1.40.0, feedback item 10, agreed 13 Dec 14:25-14:35). Only gyms are stored (name + where, optional), in this
   person's own settings on this phone. Location is read only while the app is open and only after they allowed it.
   Session start: at a known other gym "Back at X today?"; somewhere unknown "Trying out a new gym?"; no location and
   3+ days since the last session "Same gym as last time?". A gym other than the main one asks "Just today, or for a trip
   until...?" and then once per lift what it has; missing kit gets a muscle-matched swap that the gym remembers. */
const GYM_R = 250;
const gyms = () => settings.gyms || [];
const gymBy = id => gyms().find(g => g.id === id) || null;
function gymNow() { const a = settings.gymAt, t = isoDay(today0()); if (a && (a.day === t || (a.until && t <= a.until))) return gymBy(a.id); return gymBy(settings.gymMain); }
function setGymToday(g, until) { settings.gymAt = { id: g.id, day: isoDay(today0()), until: until || null }; saveSettings(); }
function addGym(name, pos) {
  const ex = gyms().find(g => g.name.toLowerCase() === name.toLowerCase()); if (ex) { if (pos) ex.pts = [...(ex.pts || []), pos].slice(-5); saveSettings(); return ex; }
  const g = { id: "g" + Date.now().toString(36), name, pts: pos ? [pos] : [], has: {}, swaps: {} };
  settings.gyms = [...gyms(), g]; if (!settings.gymMain) settings.gymMain = g.id; saveSettings(); return g;
}
const distM = (a, b) => { const r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); };
const nearGym = pos => (gyms().map(g => ({ g, d: Math.min(1e9, ...(g.pts || []).map(p => distM(p, pos))) })).filter(x => x.d <= GYM_R).sort((a, b) => a.d - b.d)[0] || {}).g || null;
const getPos = () => new Promise(res => { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition(p => res({ lat: +p.coords.latitude.toFixed(5), lon: +p.coords.longitude.toFixed(5) }), () => res(null), { timeout: 9000, maximumAge: 600000 }); });
async function geoOK() { if (!settings.gymGeo || !navigator.geolocation) return false; try { return (await navigator.permissions.query({ name: "geolocation" })).state === "granted"; } catch (_) { return true; } }
/* Gyms tab (Kyle 15 Dec, B2): the gyms were kept on one phone only, so a new phone or a cleared browser started with none.
   Now each gym is one row of a "Gyms" tab in the person's own sheet: id, name, main mark, saved places, the kit it has,
   the swaps, and when it last changed. On load the newer of phone and sheet wins for each gym. The tab is made the first
   time there is a gym to save. The places stay in the person's own sheet and go to nobody else. */
const GYM_HEAD = ["Id", "Name", "Main gym (1)", "Places (lat,lon; lat,lon)", "Kit (JSON)", "Swaps (JSON)", "Changed"];
const gymJ = (t, d) => { try { const v = JSON.parse(t || ""); return v && typeof v === "object" ? v : d; } catch (_) { return d; } };
const gymRowOf = g => [g.id, g.name, g.id === settings.gymMain ? "1" : "", (g.pts || []).map(p => p.lat + "," + p.lon).join("; "), JSON.stringify(g.has || {}), JSON.stringify(g.swaps || {}), g.upd || ""];
const gymOfRow = r => ({ id: String(r[0]), name: String(r[1]).slice(0, 40), pts: String(r[3] || "").split(";").map(t => t.split(",").map(Number)).filter(a => a.length === 2 && a.every(isFinite) && Math.abs(a[0]) <= 90 && Math.abs(a[1]) <= 180).map(([lat, lon]) => ({ lat, lon })).slice(-5), has: gymJ(r[4], {}), swaps: gymJ(r[5], {}), upd: String(r[6] || "") });
const gymSig = g => JSON.stringify([g.name, g.pts || [], g.has || {}, g.swaps || {}, g.id === settings.gymMain]);
let gymTab;   // undefined = not read yet (nothing is written before the first read), null = the sheet has no Gyms tab, true = it has
/* BS90 sheet health check (Kyle 17 Dec 22:11 ✅). People edit their own sheets; one moved column makes the coach read the
   wrong numbers with no error. The check compares the header rows the app reads with template.json plus the columns the
   app adds later. It reads 6 header rows in ONE request. The fix only writes header labels into EMPTY header cells and
   asks the app to add missing app columns again; it never moves, clears or deletes anything the person typed. */
const HC_TABS = [["Log", 4, "AV"], ["Daily", 5, "BN"], ["Library", 4, "AL"], ["Machines", 1, "N"], ["Program", 4, "Q"], ["Weekly Review", 6, "BU"]];
const HC_ADD = { Log: { AT: "Machine variant", AU: "Set variants (paused, closegrip ...)", AV: "Done at (first set)" }, Daily: { BL: "Hunger 1-5", BM: "Day marks (app)", BN: "Enjoyment (1-5, app)", BO: "Session ended (app)", BP: "Session minutes (app)" },
  Library: { I: "Calves - gastrocnemius", AH: "Lower back", AI: "Neck", AJ: "Hip flexors", AK: "Shins", AL: "Calves - soleus" }, "Weekly Review": { AF: "Sets: Calves - gastrocnemius", BQ: "Sets: Lower back", BR: "Sets: Neck", BS: "Sets: Hip flexors", BT: "Sets: Shins", BU: "Sets: Calves - soleus" } };
let hcRes = null, hcBusy = false;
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
  if (hcBusy) return; hcBusy = true; render();
  try { const exp = await hcExpect(), got = {};
    let lay; try { lay = await layoutRead(); } catch (e) { layoutP = null; lay = await layoutRead(); }
    const titles = new Set((lay.sheets || []).map(z => z.properties.title)), ask = HC_TABS.filter(([t]) => titles.has(t));
    const vals = ask.length ? await getRanges(ask.map(([t, row, last]) => `'${t}'!A${row}:${last}${row}`)) : [];
    HC_TABS.forEach(([t]) => { const k = ask.findIndex(a => a[0] === t); got[t] = k < 0 ? null : ((vals[k] || [])[0] || []); });
    hcRes = hcCompare(exp, got);
  } catch (e) { hcRes = { err: e && e.code === "auth" ? "Sign in first, then check again." : "The check could not reach your sheet. Try again with signal.", bad: [] }; }
  hcBusy = false; render();
}
async function sheetFix() {
  const fx = (hcRes && hcRes.bad || []).filter(b => b.fix); if (!fx.length) return;
  enqueue(fx.map(b => ({ range: `'${b.t}'!${b.c}${b.row}`, values: [[b.want]] })));
  for (const k of ["gl.grid48", "gl.grid65", "gl.grid66", "gl.eq5cols"]) { const g = ls.get(k, {}); delete g[settings.sheetId]; ls.set(k, g); }   // missing app columns are added again on the next load
  await flush(); hcRes = null; await sheetCheck();
}
function hcBody() {
  const r = hcRes, nf = r ? r.bad.filter(b => b.fix).length : 0;
  return `<div class="f wide" data-k="sheet check health columns moved renamed broken"><label>Check my sheet<span class="u">Compares the header rows the app reads with the layout it expects. It changes nothing unless you tap Fix.</span></label><button class="btn alt" type="button" data-act="sheetchk"${hcBusy ? " disabled" : ""}>${hcBusy ? "Checking…" : "Check now"}</button></div>
    ${r && r.err ? `<p class="sub">${esc(r.err)}</p>` : ""}
    ${r && !r.err ? (r.bad.length ? `<ul class="hclist">${r.bad.map(b => `<li>${esc(b.msg)}</li>`).join("")}</ul>${nf ? `<button class="btn" type="button" data-act="sheetfix">Fix ${nf} empty header${nf > 1 ? "s" : ""}</button><p class="sub">Fix only fills empty header cells. It does not move or clear anything you typed.</p>` : ""}` : `<p class="sub">Every column the app reads is where it should be.</p>`) : ""}`;
}
/* BS3 (Kyle 17 Dec 22:11 ✅): settings also live in the person's own sheet, tab "App settings" (key, value as JSON,
   changed at). A new phone, a cleared browser or a new web address gets them back with one sign-in. The newer change
   wins per key. The sheet link itself (sheetId, sheetMode) and the gym list (own "Gyms" tab) stay out. */
const SET_SKIP = new Set(["sheetId", "sheetMode", "gyms"]), SET_HEAD = ["Setting (app)", "Value (JSON)", "Changed at"];
let setTab, setSyncT = 0;
const setVal = k => JSON.stringify(settings[k] === undefined ? null : settings[k]);
function setStamp() {   // which keys changed since the last look: they get the time now
  // first look on a phone: its values get time 1 (set up here) or 0 (not set up yet), so a sheet copy wins over a new phone's defaults
  const first = ls.get("gl.setT", null) === null, snap = ls.get("gl.setSnap", {}), t = ls.get("gl.setT", {}), now = first ? (ls.get("gl.onboarded") ? 1 : 0) : Date.now(); let ch = first;
  for (const k of Object.keys(settings)) { if (SET_SKIP.has(k)) continue; const v = setVal(k); if (snap[k] !== v) { snap[k] = v; t[k] = now; ch = true; } }
  if (ch) { ls.set("gl.setSnap", snap); ls.set("gl.setT", t); }
  return ch;
}
async function loadSettingsTab() {
  if (!settings.sheetId || CV() || !featOn("settingsSync")) return; let v = [];
  let lv = [];
  try { [v, lv] = await getRanges(["'App settings'!A2:C300", "'App settings'!E2"]); setTab = true; } catch (e) { if (e && e.code === "http" && e.status === 400) setTab = null; else return; }
  sheetLayoutV = +((lv || [])[0] || [])[0] || 0;
  if (sheetLayoutV > LAYOUT_V) syncBadge(queue.length ? { code: "old" } : undefined);
  if (sheetLayoutV < LAYOUT_V && setTab) enqueue([{ range: "'App settings'!E1:E2", values: [["Lowest app layout that may write"], [LAYOUT_V]] }]);
  setStamp(); const snap = ls.get("gl.setSnap", {}), t = ls.get("gl.setT", {}); let ch = false, up = setTab === null;
  const seen = new Set();
  for (const r of v || []) { const k = r && r[0]; if (!k || SET_SKIP.has(k)) continue; seen.add(k); const at = +r[2] || 0;
    if (at > (t[k] || 0)) { try { settings[k] = JSON.parse(r[1]); } catch (_) { continue; } if (settings[k] === null) delete settings[k]; snap[k] = r[1]; t[k] = at; ch = true; }
    else if (at < (t[k] || 0)) up = true; }
  if (Object.keys(t).some(k => !seen.has(k))) up = true;
  if (ch) { ls.set("gl.settings", settings); ls.set("gl.setSnap", snap); ls.set("gl.setT", t); applyTheme(); if (typeof digest === "function") digest(); render(); }
  if (up) setSync(true);
}
function setSyncSoon() { if (setTab === undefined || !featOn("settingsSync")) return; clearTimeout(setSyncT); setSyncT = setTimeout(setSync, 1500); }
async function setSync(force) {
  if (setTab === undefined || !settings.sheetId || CV()) return;
  if (!setStamp() && !force) return;
  if (setTab === null) { try { await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: "App settings", gridProperties: { rowCount: 300, columnCount: 5, frozenRowCount: 1 } } } }] }); } catch (e) { if (!(e && e.code === "http" && e.status === 400)) return; }
    setTab = true; enqueue([{ range: "'App settings'!E1:E2", values: [["Lowest app layout that may write"], [LAYOUT_V]] }]); }
  const t = ls.get("gl.setT", {}), keys = Object.keys(t).sort();
  enqueue([{ range: "'App settings'!A1:C1", values: [SET_HEAD] }, { range: `'App settings'!A2:C${keys.length + 1}`, values: keys.map(k => [k, "'" + setVal(k), "'" + t[k]]) }]);   // ' keeps both as text, so Sheets does not turn them into numbers or TRUE
}
async function loadGyms() {
  if (!settings.sheetId || CV()) return; let v = [];
  try { [v] = await getRanges(["Gyms!A2:G60"]); gymTab = true; } catch (e) { if (e && e.code === "http" && e.status === 400) gymTab = null; else return; }
  let ch = false; const snap = ls.get("gl.gymSnap", {});
  for (const r of v || []) { if (!r || !r[0] || !r[1]) continue; const sh = gymOfRow(r), me = gymBy(sh.id);
    if (!me) { settings.gyms = [...gyms(), sh]; if (String(r[2]) === "1" && !settings.gymMain) settings.gymMain = sh.id; snap[sh.id] = gymSig(sh); ch = true; }
    else if (sh.upd > (me.upd || "") && snap[me.id] === gymSig(me)) { Object.assign(me, sh); snap[me.id] = gymSig(me); ch = true; } }   // a change waiting on this phone is not overwritten
  if (ch) { ls.set("gl.gymSnap", snap); ls.set("gl.settings", settings); if (route === "me" || route === "train") render(); }
  gymSync();
}
let gymSyncT = 0;
function gymSyncSoon() { if (gymTab === undefined) return; clearTimeout(gymSyncT); gymSyncT = setTimeout(gymSync, 1200); }
async function gymSync() {
  if (gymTab === undefined || !settings.sheetId || CV() || !gyms().length) return;
  const snap = ls.get("gl.gymSnap", {}), now = new Date().toISOString(); let ch = gymTab === null;
  for (const g of gyms()) if (snap[g.id] !== gymSig(g)) { g.upd = now; ch = true; }
  if (!ch) return;
  if (gymTab === null) { try { await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: "Gyms", gridProperties: { rowCount: 60, columnCount: GYM_HEAD.length, frozenRowCount: 1 } } } }] }); } catch (e) { if (!(e && e.code === "http" && e.status === 400)) return; }
    gymTab = true; enqueue([{ range: "Gyms!A1:G1", values: [GYM_HEAD] }]); }
  for (const g of gyms()) snap[g.id] = gymSig(g);
  ls.set("gl.gymSnap", snap); ls.set("gl.settings", settings);
  enqueue([{ range: `Gyms!A2:G${gyms().length + 1}`, values: gyms().map(g => gymRowOf(g).map(v => textSafe(String(v)))) }]);
}
/* Location again after a "no" (Kyle 15 Dec): Me > Gyms shows the state and one button. A web page can ask only while the
   browser has not blocked it; after a block the person must allow it in the browser, so the row says where. */
let geoSt = "", gymMsg = "";
async function geoRead() { let st = !navigator.geolocation ? "none" : "ask"; try { const p = (await navigator.permissions.query({ name: "geolocation" })).state; st = p === "denied" ? "blocked" : p === "granted" && settings.gymGeo ? "on" : "ask"; } catch (_) { st = settings.gymGeo ? "on" : "ask"; } if (st !== geoSt) { geoSt = st; if (route === "me" && meOpen.has("gyms")) render(); } }
function gymRows() {
  if (!geoSt) geoRead();
  const mapUrl = p => "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lon;
  const loc = geoSt === "on" ? ["On", "The app reads it only while it is open.", ""] : geoSt === "blocked" ? ["Blocked", meOS === "iphone" ? "Your browser blocks it. Open Settings › Apps › Safari › Location, choose Ask or Allow, then tap Try again." : "Your browser blocks it. Tap the icon left of the address, open Permissions, allow Location, then tap Try again.", "Try again"] : geoSt === "none" ? ["Not available", "This browser has no location.", ""] : ["Off", "Turn it on and the app notices when you train somewhere new.", "Turn on"];
  const msg = gymMsg; gymMsg = "";
  return (msg ? `<p class="sub gymmsg" role="status">${esc(msg)}</p>` : "") + `<div class="f wide" data-k="location gps find gym allow deny permission"><label>Location<span class="u">${loc[1]}</span></label><div class="row2"><div class="ro">${loc[0]}</div>${loc[2] ? `<button class="btn alt" type="button" data-act="gymloc">${loc[2]}</button>` : ""}</div></div>` +
    (gyms().length ? gyms().map(g => `<div class="f wide gymrow" data-k="gym ${esc(g.name.toLowerCase())}"><label>${esc(g.name)}${g.id === settings.gymMain ? ` <em class="rk">Main</em>` : ""}<span class="u">${(g.pts || []).length ? `Place saved · <a href="${mapUrl(g.pts[g.pts.length - 1])}" target="_blank" rel="noopener">Show on map</a>` : "No place saved: the app cannot notice when you are here"}</span></label><div class="row2">${geoSt === "on" || geoSt === "ask" ? `<button class="btn alt" type="button" data-act="gymhere" data-id="${g.id}">I am here now</button>` : ""}${g.id === settings.gymMain ? "" : `<button class="linkbtn" type="button" data-act="gymmain" data-id="${g.id}">Make main</button>`}</div></div>`).join("")
      : `<p class="sub">No gym yet. The app asks at the start of your next session.</p>`) +
    `<div class="f wide" data-k="gym add new name"><label for="meGym">Add a gym<span class="u">The name you use for it</span></label><div class="row2"><input id="meGym" type="text" class="txt" maxlength="40" placeholder="Gym name"><button class="btn alt" type="button" data-act="gymaddme">Add</button></div></div>`;
}
let gymQ = null, gymChecked = "";
const gymDone = () => { ls.set("gl.gymAsk", isoDay(today0())); gymQ = null; };
// is the Train view on today's planned session with nothing logged yet?
function gymTodayOpen() { const p = planFor(today0()); return !!p && p.week === week && p.code === day && !dayRows(week, day).some(loggedSets); }
async function gymCheck() {
  const t = isoDay(today0()); if (gymQ || gymChecked === t || ls.get("gl.gymAsk") === t || !gymTodayOpen()) return; gymChecked = t;
  if (!gyms().length) { if (!settings.gymSkip || settings.gymSkip <= t) { gymQ = { k: "first" }; trainHeader(); } return; }
  const cur = gymNow();
  if (await geoOK()) { const pos = await getPos();
    if (pos) { const n = nearGym(pos);
      if (n && cur && n.id === cur.id) { gymDone(); trainHeader(); return; }
      gymQ = n ? { k: "back", g: n } : { k: "new", pos }; trainHeader(); return; } }
  const lastDi = Math.max(-1e9, ...rows.filter(loggedSets).map(dIndexOf));
  if (cur && dailyIndexFor(today0()) - lastDi >= 3) { gymQ = { k: "same", g: cur }; trainHeader(); }
}
function gymBar() {
  const g = gymNow(), q = gymQ, B = (a, l, cls = "btn alt") => `<button type="button" class="${cls}" data-gym="${a}">${esc(l)}</button>`;
  const list = () => gyms().length ? `<div class="chips sm">${gyms().map(x => `<button type="button" data-gym="at" data-id="${x.id}">${esc(x.name)}</button>`).join("")}</div>` : "";
  if (q && q.k === "first") return `<div class="gymq"><b>Where do you train?</b><span>We'll notice when you're somewhere new, like on holiday, so your plan stays right.</span><div class="row2">${B("find", "Find it for me")}${B("type", "Type it in")}${B("later", "Not now", "linkbtn")}</div></div>`;
  if (q && q.k === "back") return `<div class="gymq"><b>Back at ${esc(q.g.name)} today?</b><div class="row2">${B("yes", "Yes")}${B("pick", "No")}</div></div>`;
  if (q && q.k === "same") return `<div class="gymq"><b>Same gym as last time?</b><span>${esc(q.g.name)}</span><div class="row2">${B("yes", "Yes")}${B("pick", "No, somewhere else")}</div></div>`;
  if (q && q.k === "new") return `<div class="gymq"><b>Trying out a new gym?</b><div class="row2">${B("name", "Yes")}${g ? B("here", "No, I'm at " + g.name) : B("pick", "No")}</div></div>`;
  if (q && q.k === "pick") return `<div class="gymq"><b>Where are you training today?</b>${list()}<div class="row2"><input type="text" class="txt" id="gymName" maxlength="40" placeholder="New gym name">${B("add", "Add")}</div></div>`;
  if (q && q.k === "name") return `<div class="gymq"><b>${q.first ? "Where do you train?" : "What's this gym called?"}</b>${q.first && q.pos === null ? `<span>Couldn't find you, so type the name.</span>` : ""}<div class="row2"><input type="text" class="txt" id="gymName" maxlength="40" placeholder="Gym name">${B("add", "Save")}</div>${list()}</div>`;
  if (q && q.k === "trip") return `<div class="gymq"><b>Just today, or for a trip until...?</b><div class="row2">${B("today", "Just today")}<input type="date" class="txt" id="gymUntil" min="${isoDay(today0())}">${B("trip", "Until then")}</div></div>`;
  const away = g && settings.gymAt && settings.gymAt.id !== settings.gymMain && gymBy(settings.gymAt.id) === g;
  return g && (gyms().length > 1 || away) ? `<div class="gymat">At <b>${esc(g.name)}</b>${away && settings.gymAt.until ? " until " + esc(new Date(settings.gymAt.until + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })) : ""} · <button type="button" class="linkbtn" data-gym="pick">change</button></div>` : "";
}
// after a gym is picked: a trip question for any gym but the main one, then the once-per-lift kit check
function gymPicked(g) { setGymToday(g); gymQ = g.id !== settings.gymMain ? { k: "trip", g } : null; if (!gymQ) gymDone(); render(); }
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-gym]"); if (!b) return; const a = b.dataset.gym; haptic("tap");
  if (a === "later") { const d = today0(); d.setDate(d.getDate() + 7); settings.gymSkip = isoDay(d); saveSettings(); gymDone(); trainHeader(); return; }
  if (a === "find") { b.textContent = "Finding…"; const pos = await getPos(); settings.gymGeo = !!pos; saveSettings(); gymQ = { k: "name", pos, first: true }; trainHeader(); return; }
  if (a === "type") { gymQ = { k: "name", first: true }; trainHeader(); return; }
  if (a === "yes") { gymPicked(gymQ.g); return; }
  if (a === "pick") { gymQ = { k: "pick" }; trainHeader(); return; }
  if (a === "name") { gymQ = { k: "name", pos: gymQ && gymQ.pos }; trainHeader(); return; }
  if (a === "here") { const g = gymNow(); if (gymQ && gymQ.pos) { g.pts = [...(g.pts || []), gymQ.pos].slice(-5); saveSettings(); } gymPicked(g); return; }
  if (a === "at") { gymPicked(gymBy(b.dataset.id)); return; }
  if (a === "add") { const nm = (($("gymName") || {}).value || "").trim(); if (!nm) { $("gymName")?.focus(); return; } const first = gymQ && gymQ.first, g = addGym(nm, gymQ && gymQ.pos); if (first) { settings.gymMain = g.id; saveSettings(); } gymPicked(g); return; }
  if (a === "today") { gymDone(); render(); gymKit(); return; }
  if (a === "trip") { const u = ($("gymUntil") || {}).value; if (!u) { $("gymUntil")?.focus(); return; } setGymToday(gymQ.g, u); gymDone(); render(); gymKit(); return; }
});
// best muscle match for a lift this gym does not have (same idea as the away-kit swap)
function gymSwap(n, g) {
  const all = [...libList(), ...catList()], me = all.find(e => e.name === n); if (!me) return null;
  const c = all.filter(e => e.name !== n && g.has[e.name] !== false && !(settings.avoid || []).includes(e.name)).map(e => ({ ...e, sim: simil(me.cred, e.cred) })).sort((a, b) => b.sim - a.sim)[0];
  return c && c.sim > 0.3 ? c.name : null;
}
// once per lift per gym (not the main gym, which the plan was built for): what does it have?
function gymKit() {
  const g = gymNow(); if (!g || g.id === settings.gymMain || gymQ || !gymTodayOpen()) return;
  const todo = [...new Set(dayRows(week, day).map(x => x.orig || x.plain))].filter(n => g.has[n] == null); if (!todo.length) return;
  let el = $("gymkit"); if (!el) { el = document.createElement("div"); el.id = "gymkit"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="gymkitclose" aria-label="Close">✕</button><h2>${esc(g.name)}</h2><span></span></div><div class="sheetbody"><section class="card"><h2>Tick what this gym has</h2><p class="sub">Only once per lift. For anything it doesn't have, you get the closest swap for the same muscles, and ${esc(g.name)} remembers it.</p>
    <div class="gklist">${todo.map(n => `<label class="gk"><input type="checkbox" data-gk="${esc(n)}" checked><span>${esc(nice(n))}</span></label>`).join("")}</div><button type="button" class="btn full" data-act="gymkitsave">Save</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=gymkitsave],[data-act=gymkitclose]"); if (!b) return;
  const el = $("gymkit"), g = gymNow();
  if (b.dataset.act === "gymkitsave" && g) { el.querySelectorAll("[data-gk]").forEach(c => { const n = c.dataset.gk; g.has[n] = c.checked; if (!c.checked) { const s2 = gymSwap(n, g); if (s2) g.swaps[n] = s2; } }); saveSettings(); render(); }
  el.classList.remove("on");
});
// on the card: this gym lacks the lift -> its remembered swap, one tap
function gymLine(x) {
  const g = gymNow(), n = x.orig || x.plain; if (!g || x.plain !== n || g.has[n] !== false || !g.swaps[n]) return "";
  return `<div class="travel"><span><b>${esc(g.name)}</b> has no ${esc(nice(n))}: do <b>${esc(nice(g.swaps[n]))}</b> instead</span><button type="button" class="btn alt" data-tswap="${esc(g.swaps[n])}">Swap</button><button type="button" class="linkbtn" data-gymhas="${esc(n)}">It has it</button></div>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-gymhas]"), g = gymNow(); if (!b || !g) return; g.has[b.dataset.gymhas] = true; delete g.swaps[b.dataset.gymhas]; saveSettings(); render(); });
// variant for the next sets saved on this card (paused, close grip ...): own PB and score, not the standard lift's
function varPick(x) {
  const ch = varOfName(x.plain) ? [] : varChoices(x.plain) || []; if (!ch.length) return "";
  const cur = x._var || "";
  return `<details class="vpick"${cur ? " open" : ""}><summary>Variant: <b>${esc(cur ? varLabel(cur) : "Standard")}</b></summary><div class="chips sm">${["", ...ch].map(c => `<button type="button" data-a="var" data-v="${c}" class="${cur === c ? "on" : ""}">${esc(c ? varLabel(c) : "Standard")}</button>`).join("")}</div><p class="sub">Sets saved while a variant is picked get their own PB and score, and don't count for ${esc(nice(x.plain))}.</p></details>`;
}
function card(x, i) {
  const ss = (x.name.match(/\(SS-([A-Z])\)/) || [])[1], mods = modsOf(x.name), fin = mods.includes("LP") ? "LP" : mods.includes("SH") ? "SH" : null;
  const p = prog[x.plain] || {}, rs = dayRows(week, day), inSS = ss && slides(rs).some(g => g.length > 1 && g.includes(x));
  const partner = ss ? rs.find(y => y !== x && y.name.includes("(SS-" + ss + ")")) : null;
  // 3 or more modifier badges show as icon tiles; morph = the fold or unfold animation after a drawer change crossed 3
  const nb = mods.length + (ss && !inSS ? 1 : 0), morph = modMorph && modMorph.r === x.r ? modMorph.dir : "";
  const si = isUni(x) ? sideInfo(x) : null, xtra = si && si.extra && x.sets > 0 && x.sets < REPS.length ? 1 : 0;   // weaker side: one extra set row
  const n = Math.max(x.sets + xtra, loggedSets(x) ? x.s.reduce((a, s, k) => s.reps !== "" ? k + 1 : a, 0) : 0);
  const lastReps = (x.last.split(" x ")[1] || "").split(",").map(t => t.trim());
  const done = x.sets && loggedSets(x) >= x.sets;
  const draft = ls.get("gl.loaddraft", {})[x.r];
  if (!x.vr && !loggedSets(x) && x._vdef == null) { const last = rows.filter(y => y.plain === x.plain && loggedSets(y) && tkey(y) < tkey(x)).sort((p, q) => tkey(q) - tkey(p))[0]; x._vdef = 1; const gv = gymNow() && variantsOf(x.plain).find(v => v.gym && v.gym === gymNow().name);
    if (gv) x.vr = gv.name; else if (last && last.vr && variantsOf(x.plain).some(v => v.name === last.vr)) x.vr = last.vr; }
  let co = coach(x); const [clo, chi] = range(x.reps);
  const r3own = x.r3cut && r3Mode(x.week, x.day).some(e => e.r === x.r) ? r3Of(x) : null;   // this exercise set the rule off: the rest of its sets go lighter
  if (r3own) co = { ...co, none: false, load: r3Load(x, r3own.w), reps: co.reps || clo, why: "↓ 5–10% for the rest of today · first set came in under your recent sessions" };
  else if (x.r3cut && !loggedSets(x) && co.load != null && !co.none) co = { ...co, load: r3Load(x, co.load), why: "↓ 5–10% today · an earlier first set came in under your recent sessions" };
  else if (x.gap && !loggedSets(x) && co.load != null && !co.none) co = { ...co, load: gapLoad(x, co.load, x.gap), why: `↓ about ${x.gap >= 28 ? 25 : 10}% today · ${exInfo(x).group ? exInfo(x).group.toLowerCase() : "this muscle"} last trained ${x.gap} days ago` };
  const loadVal = (r3own && loggedSets(x) === 1 && !isTA(x) ? fmtKg(co.load) : "") || ([...x.s].reverse().find(z => z.reps !== "" && z.load) || {}).load || x.load || draft || (co.load != null ? fmtKg(co.load) : (x.last.split(" kg")[0] || ""));
  const wu = warmup(x, num(loadVal)), uni = isUni(x);
  let h = `<section class="card ${done ? "done" : ""}" data-i="${i}">
  <div class="ch"><div><h2><button type="button" class="h2btn" data-a="hist" aria-label="History of ${esc(nice(x.plain))}">${esc(nice(x.plain))}</button></h2><div class="cpills"><button type="button" class="cpill cp-hist" data-a="hist">History ›</button><button type="button" class="cpill cp-mod" data-a="mods" aria-label="Modifiers for ${esc(nice(x.plain))}">${mods.length + (x.ex ? 1 : 0) ? "Modifiers · " + (mods.length + (x.ex ? 1 : 0)) : "＋ Modifiers"}</button>${hasLastNote(x) ? `<button type="button" class="cpill cp-note" data-a="lnote" aria-expanded="${noteOpen.has(x.plain)}">Last note</button>` : ""}</div><div class="tags${nb >= 3 && !(morph === "in" && !reduceMotion) ? " compact" : ""}">${x.added ? `<span class="tag g">Added</span>` : ""}${x.ex ? `<span class="tag extag"><b>Execution</b> ${esc(x.ex)}</span>` : ""}${!x.added && x.orig && x.plain !== x.orig ? `<span class="tag">Instead of ${esc(nice(x.orig))}</span>` : ""}${mods.map((k, j) => modBadge(k, null, j)).join("")}${/^swap:/.test(x.notes) && x.plain === x.orig ? `<span class="tag">${esc(x.notes.split("·")[0])}</span>` : ""}</div></div><span class="tick">${done ? "✓" : loggedSets(x) + "/" + x.sets}</span></div>
  <div class="meta"><span><b>${x.sets}</b> sets${x.modeNote ? ` <small class="modenote">was ${x.setsBase} · ${esc(x.modeNote)}</small>` : ""}</span><span><b>${esc(x.reps)}</b> reps</span><span>RIR <b>${esc(x.rir)}${x.rirNote ? "+" : ""}</b>${x.rirNote ? ` <small class="modenote">${esc(x.rirNote)}</small>` : ""}</span><span>Rest <b>${esc(p.rest || "90 s")}</b></span></div>
  <div class="last">${relabel(mk(x), x.last && !perSetDiff(prevDone(x)) ? "Last week: " + esc(x.last) : prevDone(x) && x.last ? "Last week: " + esc(setsText(prevDone(x))) : (pv => pv ? "Last time: " + esc(setsText(pv)) : lastBlockOf(x) ? "Last block: " + esc(lastBlockOf(x)) : prevNoLoad(x) ? "" : "No previous session yet")(prevDone(x)))}</div>${!prevDone(x) && prevNoLoad(x) ? (pv => `<div class="last pvfix">Last time: ${esc(pv.s.filter(z => z.reps !== "").map(z => z.reps).join(", "))} reps, but no weight was saved. <label>What was it? <input inputmode="decimal" data-pvload="${rows.indexOf(pv)}" aria-label="Weight used last time" placeholder="${esc(unitOf(mk(x)) === "kg" ? "kg" : "weight")}"></label></div>`)(prevNoLoad(x)) : ""}
  ${lastNote(x)}${lastVoice(x)}${cardioLegLine(x)}${travelLine(x)}${gymLine(x)}${ss && !inSS && partner ? `<div class="sssplit">Superset with ${esc(shortName(partner))} is split${gymNow() ? " at " + esc(gymNow().name) : ""}: the kit is not side by side. <button type="button" class="linkbtn" data-ssx="keep" data-a1="${esc(x.plain)}" data-a2="${esc(partner.plain)}">Pair them anyway</button></div>` : ""}<div class="coach">${co.none ? `<b>Coach</b> Find a load for ${clo}–${chi} reps with ${fmtRir(co.t)} in the tank ${evChip(co, x)}` : `<b>Coach</b> <span class="cv">${esc(fmtL(mk(x), co.load))} × ${co.reps} · RIR ${fmtRir(co.t)}</span><span class="why">${esc(co.why)}</span>${evChip(co, x)}${ntLine(x)}`}</div>
  ${wuLine(x, num(loadVal))}${failDue(x) ? `<div class="wu calib"><b>Calibrate</b> Take the last set to failure and log RIR 0. Your RIR guesses get checked against it.</div>` : ""}${isUni(x) ? (() => `<div class="wu"><b>One side at a time</b> ${si && si.weak ? `Start with your <b>${si.weak}</b> side (weaker). Match its reps on the other side.` : "Start with your weaker side. Match its reps on the other side."}</div>${si && si.extra ? `<div class="wu calib"><b>Weaker side</b> Your ${si.weak} side has been over 10% behind for 3 weeks. Add 1 set for the ${si.weak} side only, after the last set.</div>` : ""}`)() : ""}
  ${setupLine(x, p)}
  ${p.cue ? `<details class="cue"><summary>Cue</summary>${esc(p.cue)}</details>` : ""}
  ${(() => { const ta = isTA(x), sp = ta ? (taPrefill(x, co) || [0, 0, 0]) : null;
    const tog = eqBox(x);
    if (!ta) return platesLine(x, num(loadVal)) + `<div class="load">${needsSetup(x) ? `<button type="button" class="ldlbl" data-a="msetup" aria-label="Machine units and steps">${unitOf(mk(x)) === "pin" ? "Pin" : "Load" + (uLbl(mk(x)) ? " " + uLbl(mk(x)) : "")} ✎</button>` : (oneDB(x) ? `<label for="ld${i}" class="ldeach">Kg <small>per dumbbell</small></label>` : bwLift(x) ? `<label for="ld${i}" class="ldeach">Added kg <small>0 = bodyweight only</small></label>` : `<label for="ld${i}">Load kg</label>`)}<button class="step" type="button" data-a="ld-" aria-label="Less load">−</button><input id="ld${i}" inputmode="decimal" value="${esc(loadVal)}" data-a="load" aria-label="Load"><button class="step" type="button" data-a="ld+" aria-label="More load">+</button></div>${tog}`;
    return `<div class="horns">${HORN.map((h, k) => `<label class="horn"><span>${h}</span><input inputmode="decimal" data-a="horn" data-k="${k}" value="${sp[k] || ""}" placeholder="0"></label>`).join("")}<div class="htot"><span>Total</span><b class="num" data-tot>${fmtKg(splitTot(sp))}</b></div></div>
      <input type="hidden" id="ld${i}" data-a="load" value="${fmtKg(splitTot(sp))}">
      ${co.load != null && !co.none ? `<div class="hint">Coach: ${fmtKg(co.load)} kg total. Change goes on <b>Begin</b> (stretch hardest).</div>` : ""}${tog}`; })()}
  ${needsSetup(x) && (!machOf(mk(x)).unit || x._setup) ? setupBox(x) : ""}${!isTA(x) && machOf(mk(x)).bar != null && hasTag(mk(x), "plate", "smith") && (!minPlate(mk(x)) || x._setup) ? plateSetup(x) : ""}${machOf(mk(x)).sides === "uni" && x._sidehint ? `<p class="sub">Log what one side moves. On a pin stack moved by one arm, that is the whole stack.</p>` : ""}
  ${varPick(x)}<div class="sh"><span>Set</span><span style="text-align:center">${uni ? "Reps L · R" : "Reps"}</span><span style="text-align:center">Reps in reserve</span><span></span></div>`;
  for (let k = 0; k < Math.max(1, n); k++) {
    const s = x.s[k], saved = s.reps !== "";
    h += `<div class="set ${saved ? "saved" : ""}" data-k="${k}" data-part="${esc(s.part || "")}"><button type="button" class="n" data-a="part" aria-label="Set ${k + 1}: add sloppy or partial reps">${k + 1}${s.part ? `<small>+${esc(s.part)}<span class="pw">${+s.part === 1 ? "partial" : "partials"}</span></small>` : ""}${s.v && saved ? `<small class="vtag">${esc(varLabel(s.v))}</small>` : ""}</button>
    <span class="repw">${uni ? (sd => `<div class="lr"><input inputmode="numeric" aria-label="Set ${k + 1} reps, left" placeholder="L" value="${esc(sd[0] ?? "")}" data-a="repsL"><input inputmode="numeric" aria-label="Set ${k + 1} reps, right" placeholder="R" value="${esc(sd[1] ?? (sd.length ? "" : s.reps))}" data-a="repsR"></div>`)(s.side ? s.side.split("/") : (s.reps !== "" ? [s.reps] : [])) : `<input inputmode="numeric" aria-label="Set ${k + 1} reps" placeholder="${esc(co.none ? (lastReps[k] || clo) : co.reps)}" value="${esc(s.reps)}" data-a="reps">`}${k === Math.max(1, n) - 1 ? rpBadge(x) : ""}</span>
    <div class="rir" role="group" aria-label="Set ${k + 1} reps in reserve">${["0","1","2","3","4"].map(v => `<button type="button" data-a="rir" data-v="${v}" class="${s.v !== "str" && s.rir !== "" && String(Math.min(4, +s.rir)) === v ? "on" : ""}">${v === "4" ? "4+" : v}</button>`).join("")}${strOK(x) ? `<button type="button" data-a="rir" data-v="S" class="str ${s.v === "str" && s.reps !== "" ? "on" : ""}" aria-label="Strength set: near your best, no RIR">STR</button>` : ""}</div>
    <button class="save" type="button" data-a="save" aria-label="Save set ${k + 1}">${saved ? "✓" : "Save"}</button></div>`;
    if (k === Math.max(1, n) - 1) h += finRow(x);
  }
  if (x._fresh != null) h += freshAsk(x);
  const r3h = r3Box(x); h += r3h;
  if (x._bump && !r3h) h += `<div class="bump ${x._bump.up ? "up" : "down"}"><span>${esc(x._bump.msg)}</span><button type="button" data-a="bump" data-w="${x._bump.w}">Use ${esc(fmtL(mk(x), x._bump.w))}</button><button type="button" class="bumpx" data-a="bumpx" aria-label="Keep my load">✕</button></div>`;
  if (x._pain) h += `<div class="bump down painstop"><span>Pain ${x._pain}/10. Stop this lift for today.</span>${loggedSets(x) || x.added ? "" : `<button type="button" data-a="painswap">Swap</button>`}</div>`;
  if (x._kept) h += `<div class="bump keep"><span>${esc(x._kept)}</span></div>`;
  if (mods.length) h += finText(mods);
  const fl = x.flag, pm = fl.match(/\bP(\d+)(?:@([\w-]+))?/), pv = pm && pm[1], ploc = pm && pm[2] ? pm[2].split("-") : [], fk = fatKey(fl);
  h += `<div class="flaglbl">What stopped the set?</div><div class="chips flags">
    <button type="button" data-a="fF" class="${fk ? "on" : ""}" aria-label="Something else tired first">${ico("F")}${fk ? esc(fk === "OM" && omOf(fl) ? omOf(fl) : FATLOC[fk][0]) : "Tired"}</button>
    ${Object.entries(TECH).map(([k, [l]]) => `<button type="button" data-a="fT" data-v="${k}" class="${FATRX(k).test(fl) ? "on" : ""}" aria-label="${k === "FM" ? "Form broke down" : "Range got shorter"}">${ico(k)}${l}</button>`).join("")}
    <button type="button" data-a="fS" class="${/\bS\b/.test(fl) ? "on" : ""}">${ico("S")}Balance</button>
    <button type="button" data-a="fP" class="${pv ? "on" : ""}">${ico("P")}Pain${pv ? ` ${pv}/10` : ""}</button>
    </div>${pv ? `<div class="limfix">Pain ${pv}/10${ploc[0] ? " · " + esc(PAINLOC[ploc[0]] || ploc[0]) + (ploc[1] ? " (" + ({ l: "left", r: "right", b: "both sides" })[ploc[1]] + ")" : "") : ""}</div>` : ""}${limiterLine(fl)}
    <div class="painbox fatbox" hidden><div class="pq">What gave out before the muscle you are training?</div><div class="fatopts" data-grp="floc">${Object.entries(FATLOC).map(([k, [l, , d]]) => `<button type="button" data-a="fat" data-v="${k}" class="${fk === k ? "on" : ""}"><b>${l}</b><small>${d}</small></button>`).join("")}</div>
      ${fk === "OM" ? `<div class="pq">Which muscle?</div><div class="chips sm">${FGRP.map(([g], j) => `<button type="button" data-a="fom" data-v="${j}" class="${omOf(fl) === g ? "on" : ""}">${esc(g)}</button>`).join("")}</div>` : ""}
      <p class="sub">It counts as ½ set for the muscle you train, and the card shows the fix.</p>
      ${fk ? `<button type="button" class="linkbtn" data-a="fat" data-v="${fk}">Remove fatigue flag</button>` : ""}</div>
    <div class="painbox" hidden><div class="pq">Where?</div><div class="chips sm" data-grp="ploc">${Object.entries(PAINLOC).map(([k, l]) => `<button type="button" data-a="ploc" data-v="${k}" class="${ploc[0] === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="chips sm" data-grp="pside">${[["l", "Left"], ["r", "Right"], ["b", "Both"]].map(([k, l]) => `<button type="button" data-a="pside" data-v="${k}" class="${ploc[1] === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="pq">How bad? 1 = barely there, 10 = had to stop</div><div class="chips sm nums">${[1,2,3,4,5,6,7,8,9,10].map(v => `<button type="button" data-a="pv" data-v="${v}" class="${String(v) === pv ? "on" : ""}">${v}</button>`).join("")}</div>
      ${pv ? `<button type="button" class="linkbtn" data-a="pv" data-v="0">Remove pain flag</button>` : ""}</div>
  ${issueHint(x.plain)}
  <div class="notes"><input placeholder="Notes" value="${esc(x.notes)}" data-a="notes" aria-label="Notes">
  <select data-a="swap" aria-label="Swap exercise"><option value="">Swap…</option>${x.added ? "" : [p.alt1, p.alt2, ...(prog[x.orig] && x.orig !== x.plain ? [prog[x.orig].alt1, prog[x.orig].alt2] : [])].filter(Boolean).map(a => `<option>${esc(a)}</option>`).join("")}${x.added ? "" : `<option value="__other">Other exercise…</option>`}${!x.added && x.plain !== x.orig ? `<option value="__undo">Back to ${esc(nice(x.orig))}</option>` : ""}</select></div>
  ${x._fwdDone ? `<div class="fwdbar done">Swapped in ${x._fwdDone} later session${x._fwdDone > 1 ? "s" : ""} too.</div>` : ""}${x._fwd ? `<div class="fwdbar"><span>Use ${esc(nice(x._fwd))} in the later weeks too?</span><button type="button" class="btn sm" data-a="fwdyes">Every week</button><button type="button" class="btn alt sm" data-a="fwdno">Just today</button></div>` : ""}
  <div class="pendline"${rowWaiting(x.r) ? ' data-w="1"' : " hidden"}>${rowWaiting(x.r) ? PEND_TXT : ""}</div>
  <div class="fb">${feedback(x)}</div>
  ${loggedSets(x) || x.flag || x.notes ? `<div class="hint">To clear one set: tap its ✓ twice.</div><button type="button" class="reset" data-a="reset">Reset this exercise</button>` : ""}
  ${x.added ? `<button type="button" class="reset" data-a="remove">Remove from this session</button>` : ""}${lastFin(x)}</section>`;
  return h;
}
// Kyle 16 Dec 18:47: the last exercise of the day ends with Finish session, so finishing does not need the Add slide
const lastFin = x => { const rs = dayRows(x.week, x.day), sl = slides(rs), g = sl[sl.length - 1] || [];
  return g[g.length - 1] !== x ? "" : !sessFinished(x.week, x.day) ? `<button type="button" class="btn alt full lastfin" data-act="finish">Finish session</button>` : sdOpen.has(x.week + "|" + x.day) ? `<button type="button" class="btn alt full lastfin" data-act="sdback">Back to the recap</button>` : ""; };
function feedback(x) {
  const bits = [];
  if (loggedSets(x)) bits.push("Hard sets <b>" + esc(x.hard || "0") + "</b>");
  if (x.vs) bits.push("Set 1 vs last week <b>" + esc(x.vs) + "</b>");
  return bits.join(" · ");
}
/* time / energy mode: compress today's session, keep the first compound lift intact */
/* travel: what each exercise needs, and the closest swap the gym you are in can do */
const KITS = { full: "Full gym", db: "Dumbbells + bench", mc: "Machines + cables", bw: "Bodyweight only" };
// kit class of an exercise, for the block builder's Equipment question and the away-from-gym swaps.
// 1.66.0: the tags the person set themselves (Machines col K) come first, then the catalogue, then the name.
const eqFromTags = t => t.includes("bw") && !t.some(v => ["pin", "plate", "cable", "smith", "bar", "free"].includes(v)) ? "bw" : t.includes("free") ? "db" : t.includes("bar") ? "bar" : t.includes("cable") ? "cable" : t.some(v => ["pin", "plate", "smith"].includes(v)) ? "machine" : "";
function eqOf(n) { { const own = machOf(n).tags, k = own ? eqFromTags(own.split(",").map(v => v.trim())) : ""; if (k) return k; }
  const ce = catOf(n); if (ce) { const t = ce.tags.split(","); return t.includes("bw") ? "bw" : t.includes("free") ? "db" : t.includes("bar") ? "bar" : t.includes("cable") ? "cable" : "machine"; }
  if (/push-up|inverted row|plank|pull-up|chin-up|\bdip|single-leg calf/i.test(n)) return "bw"; if (/\bDB\b|dumbbell|goblet|bulgarian/i.test(n)) return "db"; if (/romanian|barbell|t-bar/i.test(n)) return "bar"; if (/cable|pulldown|pushdown|crunch/i.test(n)) return "cable"; return "machine"; }
/* Kyle 17 Dec 18:02: on chin-ups and pull-ups the load box is the weight ADDED to the body (belt, dumbbell); 0 = bodyweight only.
   The strength score already adds the bodyweight (stdOf(...).bw). Not on an assisted machine, where the box is the stack. */
const bwLift = x => eqOf(x.plain) === "bw" && !isAssist(mk(x));
const kitHas = (kit, e) => !kit || kit === "full" || (kit === "db" ? ["db", "bw"].includes(e) : kit === "mc" ? ["machine", "cable", "bw"].includes(e) : e === "bw");
function travelSwap(x) {
  const kit = (ls.get("gl.mode", {})[x.week + "|" + x.day] || {}).kit; if (!kit || kitHas(kit, eqOf(x.plain))) return null;
  const me = libList().find(e => e.name === x.plain); if (!me) return null;
  const c = [...libList(), ...catList()].filter(e => e.name !== me.name && kitHas(kit, eqOf(e.name)) && !(settings.avoid || []).includes(e.name)).map(e => ({ ...e, sim: simil(me.cred, e.cred) })).sort((a, b) => b.sim - a.sim)[0];
  return c && c.sim > 0.3 ? c : null;
}
function travelLine(x) { const c = travelSwap(x); return c ? `<div class="travel"><span><b>Away</b> ${esc(KITS[(ls.get("gl.mode", {})[x.week + "|" + x.day] || {}).kit])}: do <b>${esc(nice(c.name))}</b> instead</span><button type="button" class="btn alt" data-tswap="${esc(c.name)}">Swap</button><button type="button" class="linkbtn" data-tavoid="${esc(c.name)}">Never suggest</button></div>` : ""; }
document.addEventListener("click", ev => { const b = ev.target.closest("[data-tavoid]"); if (!b) return; settings.avoid = [...new Set([...(settings.avoid || []), b.dataset.tavoid])]; saveSettings(); render(); });
document.addEventListener("click", async ev => { const b = ev.target.closest("[data-tswap]"); if (!b) return; const c = b.closest(".card[data-i]"); if (!c) return; const x = rows[+c.dataset.i]; await setPlain(x, b.dataset.tswap, "swap: " + b.dataset.tswap + " (away)"); });
function setLpd(k, on) {
  const all = ls.get("gl.mode", {}), m = all[k] || {}; m.lpd = on || null; all[k] = m; ls.set("gl.mode", all);
  const [w, d] = k.split("|"), p = planFor(today0());
  if (p && String(p.week) === w && p.code === d) { const i = dailyIndexFor(today0()); if (i >= 0 && i < D.daily.length) { const row = D.daily[i] || (D.daily[i] = []); while (row.length <= 7) row.push(""); row[7] = on ? "Y" : ""; enqueue([{ range: `Daily!H${D0 + i}`, values: [[row[7]]] }]); } }
}
/* "Steal this workout" (roadmap 32): the session travels inside the link, so no server is needed */
const b64u = str => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
/* ===== Machine profile link and QR code (1.66.0, roadmap item 10) =====
   A saved machine travels inside a link, like a shared workout: no server. The link holds only how the machine works
   (exercise, machine name, pulley ratio, start load, step, bar, unit, equipment tags, set-up note, the exercise's muscle
   credits). It holds no gym, no loads and no history. Opening the link (a QR sticker or an NFC tag on the machine holds
   the same link) offers to save it as one more machine for that exercise; nothing is saved without a tap. */
function machProfile(key) {
  const m = machOf(key), n = baseOf(key), vr = key.includes(VSEP) ? key.slice(n.length + VSEP.length) : "", e = libList().find(v => v.name === n);
  return [1, n, vr, m.ratio, m.start, m.step ?? "", m.bar ?? "", m.unit, tagsOf(key).join(","), m.sides, m.setup, /^https:\/\//.test(m.demo) ? m.demo : "", e && e.cred.some(Number) ? e.cred : []];
}
const machLinkOf = key => location.href.split("#")[0] + "#machine=" + b64u(JSON.stringify(machProfile(key)));
/* a link is other people's text: every field is checked and cut to size before it is shown or saved */
function machParse(data) {
  let a; try { a = JSON.parse(unb64u(data)); } catch (_) { return null; }
  if (!Array.isArray(a) || a[0] !== 1) return null;
  const str = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n), nn = v => v === "" || v == null || !isFinite(+v) ? "" : +v;
  const name = str(a[1], 60); if (!name) return null;
  const ratio = +a[3] > 0 && +a[3] <= 4 ? +a[3] : 1, start = Math.abs(+a[4]) <= 200 ? +a[4] || 0 : 0, step = nn(a[5]), bar = nn(a[6]);
  return { name, vr: str(a[2], 40).replace(/@/g, ""), ratio, start, step: step !== "" && step > 0 && step <= 50 ? step : "", bar: bar !== "" && bar >= 0 && bar <= 100 ? bar : "",
    unit: UNITS.some(u => u[0] === a[7]) ? a[7] : "", tags: str(a[8], 60).split(",").filter(t => EQTAGS.some(e => e[0] === t)).join(","), sides: ["each", "uni"].includes(a[9]) ? a[9] : "",
    setup: str(a[10], 120), demo: /^https:\/\/[^\s"'<>]{4,200}$/.test(a[11] || "") ? a[11] : "", cred: Array.isArray(a[12]) && (a[12].length === 19 || a[12].length === 24) && a[12].every(v => +v >= 0 && +v <= 1) ? a[12].map(Number) : null };
}
const machFacts = p => [p.tags && p.tags.split(",").map(t => (EQTAGS.find(e => e[0] === t) || [, t])[1]).join(" · "), p.unit && "Shows " + (UNITS.find(u => u[0] === p.unit) || [, p.unit])[1], p.ratio !== 1 && "Pulley ratio " + p.ratio, p.start ? "Start load " + fmtKg(p.start) + " kg" : "", p.step !== "" && "Step " + fmtKg(p.step), p.bar !== "" && "Bar or sled " + fmtKg(p.bar) + " kg", p.sides === "each" && "Load typed per side"].filter(Boolean);
function machSheet(html, title) {
  let el = $("machsheet"); if (!el) { el = document.createElement("div"); el.id = "machsheet"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="machclose" aria-label="Close">✕</button><h2>${esc(title)}</h2><span></span></div><div class="sheetbody">${html}</div>`;
  requestAnimationFrame(() => el.classList.add("on")); return el;
}
function openMachShare(key) {
  const url = machLinkOf(key), p = machParse(url.split("#machine=")[1]), svg = qrSvg(url, 240);
  const el = machSheet(`<section class="card machshare"><h2>${esc(nice(p.name))}${p.vr ? ` <span class="sub">${esc(p.vr)}</span>` : ""}</h2>
    <p class="sub">${esc(machFacts(p).join(" · ") || "Standard settings")}${p.setup ? "<br>Set-up: " + esc(p.setup) : ""}</p>
    ${svg ? `<div class="qrbox">${svg}</div><p class="sub">Print this code and put it on the machine. A scan opens the app with these settings ready to save.</p>` : `<p class="sub">This machine has too much text for a QR code. Shorten the set-up note, or send the link.</p>`}
    <button type="button" class="btn full" data-act="machsend">Send the link</button>
    ${svg ? `<button type="button" class="btn alt full" data-act="machqr" style="margin-top:10px">Save the QR code as a picture</button>` : ""}
    ${"NDEFReader" in window ? `<button type="button" class="btn alt full" data-act="machnfc" style="margin-top:10px">Write to an NFC tag</button>` : ""}
    <p class="sub">The link holds the machine's settings only. It does not hold your gym, your loads or your history.</p></section>`, "Share this machine");
  el._url = url; el._name = p.name + (p.vr ? " - " + p.vr : "");
}
function openMachLink(data) {
  const p = machParse(data); if (!p) return alertMsg("That machine link is broken.");
  const el = machSheet(`<section class="card machshare"><h2>${esc(nice(p.name))}</h2>
    <p class="sub">${esc(machFacts(p).join(" · ") || "Standard settings")}${p.setup ? "<br>Set-up: " + esc(p.setup) : ""}</p>
    <label class="f wide" for="machlinkname">Name for this machine</label><input type="text" class="txt" id="machlinkname" maxlength="40" value="${esc(p.vr || "Shared machine")}">
    <p class="sub">Saves this as one more machine for ${esc(nice(p.name))}. It gets its own settings and its own coach history, so your other numbers do not change.${libList().some(e => e.name === p.name) ? "" : " This exercise is not in your Library yet" + (p.cred ? ": it is added too." : ". Add it in Plan › Library to use the machine.")}</p>
    <button type="button" class="btn full" data-act="machkeep">Save to my machines</button><p class="sub" id="machlinkmsg" role="status"></p></section>`, "Machine from a link");
  el._p = p;
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=machshare],[data-act=machclose],[data-act=machsend],[data-act=machqr],[data-act=machnfc],[data-act=machkeep]"); if (!b) return;
  ev.stopImmediatePropagation(); const el = $("machsheet"), act = b.dataset.act;
  if (act === "machshare") return openMachShare(b.dataset.k);
  if (act === "machclose") return el.classList.remove("on");
  if (act === "machsend") {
    try { if (navigator.share) { await navigator.share({ title: el._name, url: el._url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(el._url); b.textContent = "Link copied"; } catch (_) { prompt("Copy this link", el._url); }
    return;
  }
  if (act === "machqr") {   // a PNG with a white border: sticker printers and photo apps take PNG, not SVG
    const q = qrMatrix(el._url); if (!q) return; const sc = 12, n = q.length + 8, c = document.createElement("canvas"); c.width = c.height = n * sc; const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#000"; q.forEach((row, r) => row.forEach((v, k) => { if (v) g.fillRect((k + 4) * sc, (r + 4) * sc, sc, sc); }));
    c.toBlob(blob => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = el._name.replace(/[^\w -]+/g, "").trim().replace(/\s+/g, "-") + "-qr.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, "image/png");
    return;
  }
  if (act === "machnfc") {
    try { b.textContent = "Hold the tag to the back of the phone…"; await new NDEFReader().write({ records: [{ recordType: "url", data: el._url }] }); b.textContent = "Written to the tag"; }
    catch (_) { b.textContent = "Could not write the tag. Try again"; }
    return;
  }
  if (act === "machkeep") {
    const p = el._p, nm = $("machlinkname").value.trim().replace(/@/g, ""), msg = $("machlinkmsg"); if (!nm) { $("machlinkname").focus(); return; }
    const key = p.name + VSEP + nm; if (machRow(key) >= 0) { msg.textContent = "You already have a machine with this name for this exercise. Change the name."; return; }
    b.disabled = true;
    if (p.cred && !libList().some(e => e.name === p.name)) { try { await ensureLibrary(p.name, p.cred); } catch (_) {} }
    saveMach(key, { 1: p.ratio, 2: p.start || "", 3: p.step, 4: p.bar, 5: p.demo, 8: p.sides, 9: p.unit, 10: p.tags, 12: p.setup });
    haptic("ok"); el.classList.remove("on"); $("banner").innerHTML = `<div class="msg ok">Saved "${esc(nm)}". Pick it on the lift's card: Equipment › Machine.</div>`; render();
  }
}, true);
/* QR code maker (byte mode, error level L, versions 1 to 20, up to 858 bytes). Returns rows of 0 / 1. */
const QR_L = [[1, 19, 7], [1, 34, 10], [1, 55, 15], [1, 80, 20], [1, 108, 26], [2, 68, 18], [2, 78, 20], [2, 97, 24], [2, 116, 30], [4, 68, 18, 2], [4, 81, 20], [4, 92, 24, 2], [4, 107, 26], [4, 115, 30, 3], [6, 87, 22, 5], [6, 98, 24, 5], [6, 107, 28, 1], [6, 120, 30, 5], [7, 113, 28, 3], [8, 107, 28, 3]];   // blocks, data bytes in a short block, EC bytes a block, number of short blocks (all when absent)
const QR_AL = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90]];
function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const cap = v => { const [b, d, , s] = QR_L[v - 1]; return b * d + (s == null ? 0 : b - s); };
  let v = 1; while (v <= 20 && bytes.length + (v < 10 ? 2 : 3) > cap(v)) v++; if (v > 20) return null;
  // data bits: mode 0100, length, bytes, terminator, pad bytes
  const bits = []; const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8)); const total = cap(v) * 8;
  put(0, Math.min(4, total - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  for (let i = 0; data.length < cap(v); i++) data.push(i % 2 ? 17 : 236);
  // Reed-Solomon over GF(256), polynomial 0x11d
  const exp = [], log = []; for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  const mul = (a, b) => a && b ? exp[(log[a] + log[b]) % 255] : 0;
  const [nb, dShort, ne, nShortRaw] = QR_L[v - 1], nShort = nShortRaw == null ? nb : nShortRaw;
  let gen = [1]; for (let i = 0; i < ne; i++) { const g = gen.concat(0); for (let j = 0; j < gen.length; j++) g[j + 1] ^= mul(gen[j], exp[i]); gen = g; }
  const blocks = [], ecs = []; let at = 0;
  for (let b = 0; b < nb; b++) { const len = dShort + (b < nShort ? 0 : 1), d = data.slice(at, at + len); at += len;
    const r = Array(ne).fill(0); for (const x of d) { const f = x ^ r.shift(); r.push(0); for (let j = 0; j < ne; j++) r[j] ^= mul(gen[j + 1], f); }
    blocks.push(d); ecs.push(r); }
  const out = []; for (let i = 0; i <= dShort; i++) blocks.forEach(d => { if (i < d.length) out.push(d[i]); }); for (let i = 0; i < ne; i++) ecs.forEach(r => out.push(r[i]));
  // matrix: function patterns first (res marks cells that data must not use)
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(0)), res = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (r, c, val) => { if (r >= 0 && r < n && c >= 0 && c < n) { m[r][c] = val ? 1 : 0; res[r][c] = true; } };
  const finder = (r, c) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) set(r + i, c + j, i >= 0 && i <= 6 && j >= 0 && j <= 6 && (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4))); };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  const al = QR_AL[v - 1]; for (const r of al) for (const c of al) { if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }
  for (let i = 8; i < n - 8; i++) { if (!res[6][i]) set(6, i, i % 2 === 0); if (!res[i][6]) set(i, 6, i % 2 === 0); }
  set(n - 8, 8, 1);
  for (let i = 0; i < 9; i++) { if (!res[8][i]) set(8, i, 0); if (!res[i][8]) set(i, 8, 0); } for (let i = 0; i < 8; i++) { set(8, n - 1 - i, 0); if (!res[n - 1 - i][8]) set(n - 1 - i, 8, 0); }
  if (v >= 7) { let rem = v; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25); const vb = (v << 12) | rem; for (let i = 0; i < 18; i++) { const bit = (vb >> i) & 1, a = n - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, bit); set(b, a, bit); } }
  // data, in the zigzag from the bottom right
  const cells = []; for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < n; k++) { const up = ((right + 1) & 2) === 0, r = up ? n - 1 - k : k; for (const c of [right, right - 1]) if (!res[r][c]) cells.push([r, c]); } }
  cells.forEach(([r, c], i) => { m[r][c] = i < out.length * 8 ? (out[i >> 3] >> (7 - (i & 7))) & 1 : 0; });
  const MASK = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
  const build = k => { const q = m.map(r => r.slice()); cells.forEach(([r, c]) => { if (MASK[k](r, c)) q[r][c] ^= 1; });
    let f = (1 << 3) | k, rem = f; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537); f = ((f << 10) | rem) ^ 0x5412;
    const bit = i => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) q[i][8] = bit(i); q[7][8] = bit(6); q[8][8] = bit(7); q[8][7] = bit(8); for (let i = 9; i < 15; i++) q[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) q[8][n - 1 - i] = bit(i); for (let i = 8; i < 15; i++) q[n - 15 + i][8] = bit(i);
    return q; };
  const penalty = q => { let p = 0;
    for (let a = 0; a < 2; a++) for (let i = 0; i < n; i++) { let run = 1; for (let j = 1; j <= n; j++) { const cur = j < n ? (a ? q[j][i] : q[i][j]) : -1, prev = a ? q[j - 1][i] : q[i][j - 1]; if (cur === prev) run++; else { if (run >= 5) p += run - 2; run = 1; } }
      const line = Array.from({ length: n }, (_, j) => a ? q[j][i] : q[i][j]).join(""); for (const pat of ["10111010000", "00001011101"]) { let k = -1; while ((k = line.indexOf(pat, k + 1)) >= 0) p += 40; } }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) if (q[r][c] === q[r][c + 1] && q[r][c] === q[r + 1][c] && q[r][c] === q[r + 1][c + 1]) p += 3;
    const dark = q.flat().reduce((a, b) => a + b, 0); p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; return p; };
  let best = null, bp = Infinity; for (let k = 0; k < 8; k++) { const q = build(k), p = penalty(q); if (p < bp) { bp = p; best = q; } }
  return best;
}
function qrSvg(text, px) { const q = qrMatrix(text); if (!q) return ""; const n = q.length, s = n + 8; let d = ""; q.forEach((row, r) => row.forEach((b, c) => { if (b) d += `M${c + 4} ${r + 4}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${px || 240}" height="${px || 240}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
function workoutData(w, d) {
  const rs = dayRows(w, d).filter(x => x.sets > 0);
  return { v: 1, n: sessNames[d] || d, by: settings.name || "", ex: rs.map(x => { const e = libList().find(v => v.name === x.plain); return [x.plain, x.setsBase ?? x.sets, String(x.reps), String(x.rirBase ?? x.rir), (prog[x.plain] || {}).rest || "", e ? e.cred : []]; }) };
}
async function shareWorkout(btn) {
  const url = new URL("w.html", location.href.split("#")[0]).href + "#" + b64u(JSON.stringify(workoutData(week, day)));
  try { if (navigator.share) { await navigator.share({ title: "Steal this workout", url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); btn.textContent = "Link copied"; } catch (_) { prompt("Copy this link", url); }
}
function openSteal(data) {
  let w; try { w = JSON.parse(unb64u(data)); } catch (_) { return alertMsg("That workout link is broken."); }
  if (!w || !Array.isArray(w.ex)) return;
  let el = $("stealsheet"); if (!el) { el = document.createElement("div"); el.id = "stealsheet"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="stealclose" aria-label="Close">✕</button><h2>${esc(w.n || "Workout")}</h2><span></span></div><div class="sheetbody"><section class="card">
    ${w.by ? `<p class="sub">Shared by ${esc(w.by)}</p>` : ""}<div class="plist">${w.ex.map(e => `<div class="busyrow"><b>${esc(nice(e[0]))}</b><span>${esc(e[1])} × ${esc(e[2])} · RIR ${esc(e[3])}</span></div>`).join("")}</div>
    <p class="sub">Adds these as extra exercises to the session open on Train (${week === 0 ? "Intro" : "Week " + week} ${esc(day)}). They count toward your weekly sets.</p>
    <button type="button" class="btn full" data-act="stealadd">Add to this session</button></section></div>`;
  el._w = w; requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=stealclose],[data-act=stealadd]"); if (!b) return;
  ev.stopImmediatePropagation(); const el = $("stealsheet");
  if (b.dataset.act === "stealclose") return el.classList.remove("on");
  b.disabled = true; b.textContent = "Adding…";
  for (const e of el._w.ex) { if (Array.isArray(e[5]) && (e[5].length === 19 || e[5].length === 24) && e[5].some(Number)) await ensureLibrary(e[0], MUSC.map((_, k) => +e[5][k] || 0)); await addExercise(e[0], +e[1] || 3, e[2] || "8-12", e[3] || "1-2"); }
  el.classList.remove("on");
});
const isDl = w => w === 9 || (settings.deloadW || []).includes(w);   // week 9 of the plan, or a deload week the person accepted in the review (R7)
function applyMode() {
  applyMode0();
  /* after the time / energy / low-priority modes: R3 (first set under par) and the R1 effort cap. The stricter rule wins. */
  const rs = dayRows(week, day), r3 = r3Mode(week, day), cap = capToday(week, day);
  const rir2 = (x, note) => { if (rirT(x.rir) < 2) { x.rir = "2"; x.rirNote = note; } };
  for (const e of r3) for (const x of rs) {
    if (x.lpd === "skip" || !(x.r === e.r || (e.g && exInfo(x).group === e.g))) continue;
    const n = loggedSets(x), g = (e.g || "this muscle").toLowerCase();
    if (e.lvl === "stop") { x.sets = n; x.modeNote = "hard work for " + g + " is done for today"; }
    else { x.sets = Math.max(n, 1, x.sets - (x.sets === x.setsBase ? 1 : 0)); x.modeNote = "first set under par · 1 set fewer"; rir2(x, "first set under par"); x.r3cut = true; }
  }
  if (cap) rs.forEach(x => { x.capped = true; rir2(x, "effort cap today"); });
  rs.forEach(x => { const d = gapOf(x); x.gap = d; if (!d || x.lpd === "skip") return; const n = loggedSets(x);   // R12
    x.sets = Math.max(n, 1, Math.min(x.sets, d >= 28 ? Math.round(x.setsBase * 0.5) : x.setsBase - 1)); if (!x.modeNote) x.modeNote = `back after ${d} days · ${d >= 28 ? "half the sets" : "1 set fewer"}`; });
  const ill = illState(week, day);   // R10 return steps: fewer sets and more reps in reserve; logged sets always stay
  if (ill && (ill.stage === 2 || ill.stage === 3)) rs.forEach(x => { if (x.lpd === "skip") return; const n = Math.max(loggedSets(x), 1, Math.ceil(x.setsBase * (ill.stage === 2 ? 0.5 : 0.75)));
    if (n < x.sets) { x.sets = n; x.modeNote = "step back in"; } const need = ill.stage === 2 ? 4 : 2; if (rirT(x.rir) < need) { x.rir = String(need); x.rirNote = "step back in"; } x.capped = true; });
}
/* BS28 coach strictness (Kyle 17 Dec 22:11 ✅, "depend on their goals"): Careful plans 1 more rep in reserve, Push 1 fewer,
   Standard is the plan as written. Auto (the default) = Careful when the first goal is Health or Mobility, else Standard.
   Push is never a default. Deload weeks, low-priority days, effort caps and step-backs still set their own reps in reserve. */
const STRICT = { careful: ["Careful", 1], std: ["Standard", 0], push: ["Push", -1] };
const strictAuto = () => ["health", "mobility"].includes((settings.goals || [])[0]) ? "careful" : "std";
const strictOf = () => STRICT[settings.strict] ? settings.strict : strictAuto();
const shiftRir = (t, d) => { const v = String(t ?? "").replace(/\d+(\.\d+)?/g, n => String(Math.max(0, +n + d))); const m = v.match(/^(\d+)\s*[-–]\s*(\d+)$/); return m && m[1] === m[2] ? m[1] : v; };
function applyMode0() {
  const rs = dayRows(week, day), m = ls.get("gl.mode", {})[week + "|" + day] || {};
  rs.forEach(x => { if (x.setsBase == null) x.setsBase = x.sets; if (x.rirBase == null) x.rirBase = x.rir; x.sets = x.setsBase; x.rir = x.rirBase; x.modeNote = ""; x.lpd = ""; x.rirNote = ""; x.capped = false; x.r3cut = false; });
  { const d = STRICT[strictOf()][1]; if (d) rs.forEach(x => { x.rir = shiftRir(x.rirBase, d); }); }   // BS28: Careful +1 / Push −1 reps in reserve
  if ((settings.deloadW || []).includes(week)) rs.forEach(x => { x.sets = Math.max(1, Math.round(x.setsBase * 0.6)); x.rir = "3–4"; x.rirNote = x.modeNote = "deload week · fewer sets, same loads"; });
  if (m.lpd) {   // plan: first 2 exercises for the priority group, machines or cables, 2-3 sets at 0-1 RIR, drop set or partials on the last set; no heavy free weights, no RDL
    const pri = ["Chest", "Quads", "Back"], g0 = (rs.map(x => exInfo(x).group).find(g => pri.includes(g))) || exInfo(rs[0] || {}).group;
    const ok = x => ["machine", "cable"].includes(eqOf(x.plain)) && !/romanian|RDL/i.test(x.plain);
    const keep = rs.filter(x => exInfo(x).group === g0 && ok(x)).slice(0, 2);
    rs.forEach(x => { if (keep.includes(x)) { x.sets = Math.min(3, Math.max(2, x.setsBase)); x.rir = "0–1"; x.lpd = "keep"; x.modeNote = "low-priority day · last set: drop set (D) or partials (LP)"; }
      else if (!loggedSets(x)) { x.sets = 0; x.lpd = "skip"; x.modeNote = "low-priority day: skip"; } });
    return;
  }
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
  const sl = slides(rs); if (curEx > sl.length) curEx = 0;
  trainHeader();
  if (rs.length && sessFinished(week, day) && !sdOpen.has(sessKey())) { $("view").innerHTML = sessDone(rs, sl); $("exstrip")?.remove(); countUp($("view")); pfxScan($("view")); return; }
  const addCard = `<section class="card addcard"><h2>Add an exercise</h2><p class="sub">Extra work counts toward your weekly sets per muscle, like the plan's own exercises.</p><button type="button" class="btn full" data-act="addex">＋ Add exercise</button>${sessFinished(week, day) && sdOpen.has(sessKey()) ? `<button type="button" class="btn alt full" data-act="sdback" style="margin-top:10px">Back to the recap</button>` : `<button type="button" class="btn alt full" data-act="finish" style="margin-top:10px">Finish session</button>`}</section>`;
  // Kyle 18 Dec 19:20: a finished session opened again from the recap says so, and has a way back to the recap
  const sdBack = rs.length && sessFinished(week, day) && sdOpen.has(sessKey()) ? `<div class="sdbackbar"><span>This session is finished. You can still change sets.</span><button type="button" class="btn" data-act="sdback">Back to the recap</button></div>` : "";
  $("view").innerHTML = rs.length ? `${sdBack}${pauseBar()}<div class="deck" id="deck">${sl.map(g => g.length === 1 ? card(g[0], rows.indexOf(g[0])) : `<div class="ssgroup"><div class="ssh"><b>${modBadge("SS", ssLabel(rs, ssOf(g[0])))}</b> ${g.length > 2 ? `Giant set: one set of ${g.map(y => esc(shortName(y))).join(", then ")}, with no rest between. Then rest. Repeat.` : `One set of ${esc(shortName(g[0]))}, straight into one set of ${esc(shortName(g[1]))}, then rest. Repeat. <button type="button" class="linkbtn ssx" data-ssx="split" data-a1="${esc(g[0].plain)}" data-a2="${esc(g[1].plain)}">Too far apart</button>`}</div>${g.map(x => card(x, rows.indexOf(x))).join("")}</div>`).join("")}${addCard}</div>` : `<div class="empty">No session here. Pick another day.</div>`;
  const deck = $("deck"); if (!deck) return;
  deck.scrollLeft = curEx * deck.clientWidth;
  requestAnimationFrame(() => $("exstrip")?.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" }));
  let t; deck.addEventListener("scroll", () => { fitDeck(); clearTimeout(t); t = setTimeout(() => { const k = Math.round(deck.scrollLeft / deck.clientWidth); if (k !== curEx) { curEx = k; markStrip(); } fitDeck(); }, 80); }, { passive: true });
  new MutationObserver(() => fitDeck()).observe(deck, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "class"] });
  deck.addEventListener("toggle", () => fitDeck(), true);
  // any size change of a slide (a section closing, a box appearing, fonts loading) refits the deck: no dead scroll under the card
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => fitDeck()); [...deck.children].forEach(c => ro.observe(c)); }
  fitDeck();
  wake(true);
  gymCheck().then(() => gymKit());
}
/* the deck is as tall as the slide on screen (while swiping: the taller of the two in view), so a short card has no
   empty scroll space under "Reset this exercise" left over from a taller card next to it */
let fitRaf = 0;
function fitDeck() {
  cancelAnimationFrame(fitRaf);
  if (DSK) { const d = $("deck"); if (d) d.style.height = ""; return; }   // PC: every card at its own height, no swiping
  fitRaf = requestAnimationFrame(() => { const d = $("deck"); if (!d) return; const w = d.clientWidth || 1, a = d.scrollLeft / w, ch = d.children;
    const h = Math.max(ch[Math.floor(a)]?.offsetHeight || 0, ch[Math.ceil(a)]?.offsetHeight || 0); if (h) d.style.height = h + "px"; });
}
addEventListener("resize", () => fitDeck());
function markStrip() {
  const st = $("exstrip"); if (!st) return;
  st.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === curEx));
  st.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  ls.set("gl.ui", { week, day, ex: curEx });
  dskCur();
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
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") return; if (route === "train") wake(true);
  if (!$("timer").classList.contains("on")) restRestore(); else if (typeof tick === "function") tick(); });   // the phone may pause the timer while the app is away
function rowVals(x) { return [x.load, ...x.s.flatMap(s => [s.reps, s.rir])]; }
const sideStr = x => x.s.some(z => z.side) ? x.s.map(z => z.side || "").join(",") : "";
const varStr = x => x.s.some(z => z.v && z.reps !== "") ? x.s.map(z => z.reps !== "" && z.v || "").join(",") : "";
const setLoads = x => x.s.map(z => z.reps === "" ? "" : (z.load || x.load));
const sLoad = (x, z) => num(z.load) ?? num(x.load);
const nowStamp = () => { const d = new Date(); return isoDay(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
/* BS92 (17 Dec): phone and PC on the same row. Before a set is written, read the row from the sheet. A set that the
   sheet has and this device never saw (its cached row was empty there) is kept: if this device just saved a set in the
   same slot, its set moves to the next free slot. Offline or no answer: write as before. */
async function mergeRemote(x) {
  if (!navigator.onLine || !token()) return false;
  const base = (D.log[x.r - 5] || []).slice();
  let rv, lv; try { [rv, lv] = await Promise.race([getRanges([`Log!H${x.r}:R${x.r}`, `Log!AD${x.r}:AH${x.r}`]), new Promise((_, no) => setTimeout(no, 4000))]); } catch (_) { return false; }
  const R = (rv || [])[0] || [], L = (lv || [])[0] || [];
  let changed = false;
  for (let k = 0; k < x.s.length; k++) {
    const rr = String(R[1 + 2 * k] ?? ""), br = String(base[8 + 2 * k] ?? "");
    if (rr === "" || br !== "") continue;   // nothing new from the other device in this slot
    const remote = { reps: rr, rir: String(R[2 + 2 * k] ?? ""), load: String(L[k] || R[0] || ""), part: "", side: "", v: "" }, mine = x.s[k];
    if (mine.reps !== "" && (mine.reps !== remote.reps || mine.rir !== remote.rir)) {
      const j = x.s.findIndex((z, q) => q > k && z.reps === "" && String(R[1 + 2 * q] ?? "") === ""); if (j < 0) continue;
      x.s[j] = mine;
    } else if (mine.reps !== "") continue;
    x.s[k] = remote; changed = true;
  }
  if (changed) { const bn = $("banner"); if (bn) bn.innerHTML = `<div class="msg">Another device saved sets on ${esc(nice(x.plain))}. Both are kept.</div>`; if (route === "train") render(); }
  return changed;
}
async function writeLog(x, kind) {
  if (kind === "sets") pracTick("log");
  if (kind === "sets" || kind === "all") { if (!loggedSets(x)) x.at = ""; else if (!x.at) x.at = nowStamp(); }   // Done at: when the first set of the row was logged
  const data = kind === "sets" ? [{ range: `Log!AS${x.r}:AV${x.r}`, values: [["'" + sideStr(x), textSafe(vrJoin(x)), varStr(x), x.at ? "'" + x.at : ""]] }, { range: `Log!H${x.r}:R${x.r}`, values: [rowVals(x)] }, { range: `Log!AD${x.r}:AH${x.r}`, values: [setLoads(x)] }, { range: `Log!AI${x.r}:AM${x.r}`, values: [x.s.map(z => z.split ? "'" + z.split : "")] }, { range: `Log!AN${x.r}:AR${x.r}`, values: [x.s.map(z => z.part || "")] }]
    : kind === "all" ? [{ range: `Log!H${x.r}:T${x.r}`, values: [[...rowVals(x), textSafe(x.flag), textSafe(x.notes)]] }, { range: `Log!AD${x.r}:AH${x.r}`, values: [setLoads(x)] }, { range: `Log!AI${x.r}:AM${x.r}`, values: [x.s.map(z => z.split ? "'" + z.split : "")] }, { range: `Log!AV${x.r}`, values: [[x.at ? "'" + x.at : ""]] }]
    : [{ range: `Log!S${x.r}:T${x.r}`, values: [[textSafe(x.flag), textSafe(x.notes)]] }];
  if (kind === "sets" && await mergeRemote(x)) return writeLog(x, "all");   // BS92: another device saved sets here first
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
  while (v.length < 45) v.push(""); setLoads(x).forEach((val, k) => v[29 + k] = val); x.s.forEach((z, k) => { v[34 + k] = z.split || ""; v[39 + k] = z.part || ""; }); v[44] = sideStr(x); while (v.length < 48) v.push(""); v[46] = varStr(x); v[47] = x.at || "";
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
/* Smart rest (1.44.0, roadmap item 5; Hypertrophy Encyclopedia 2026.1 rest rules): the plan's rest is the base. The set just
   logged can move it: a compound lift at 0-1 RIR gets at least 3 min; an isolation lift at 2+ RIR gets 90-120 s. Inside a
   superset (partner still to do) the plan's rest stays. The timer keeps -15 / +15 / Done, so one tap overrides it. */
function restIsComp(x) {
  const e = libList().find(v => v.name === x.plain); if (!e) return false;
  const gs = Object.keys(PB_GROUPS), top = gs.reduce((m, g) => pbGcred(e.cred, g) > pbGcred(e.cred, m) ? g : m, "Abs");
  return gs.filter(g => pbGcred(e.cred, g) >= 0.5).length >= 2 && ["Chest", "Back", "Quads", "Hamstrings", "Glutes"].includes(top);
}
function smartRest(x, k, base, inSuperset) {
  const z = x.s[k], rir = z && z.rir !== "" ? +z.rir : null;
  if (settings.smartRest === false || inSuperset || rir == null || isNaN(rir)) return { sec: base, why: "" };
  if (restIsComp(x)) { if (rir <= 1 && base < 180) return { sec: 180, why: "hard set: 3 min" }; }
  else if (rir >= 2) { const s = Math.max(90, Math.min(120, base)); if (s !== base) return { sec: s, why: s < base ? "easy set: shorter rest" : "rest 90 s" }; }
  return { sec: base, why: "" };
}
function startRest(x, k) {
  pracTick("rest");
  const p = prog[x.plain] || {}, rs = dayRows(week, day), ss = (x.name.match(/\(SS-([A-Z])\)/) || [])[1];
  const partner = ss ? rs.find(y => y !== x && y.name.includes("(SS-" + ss + ")")) : null;
  // short names: the full name ran past two lines on a phone and ended in "…"
  let txt = x.sets - loggedSets(x) > 0 ? "Set " + (loggedSets(x) + 1) + " next · " + shortName(x) : "Exercise done · next exercise";
  // in a group: no rest inside a round (a short walk), the plan's rest after the round. Smart rest does not apply.
  const nx = ssNext(x), kind = nx && nx.n > 2 ? "Giant set" : "Superset";
  if (nx) txt = nx.round ? "Round done · rest, then " + shortName(nx.y) : kind + " · straight into " + shortName(nx.y);
  const sr = nx && !nx.round ? { sec: SS_GAP, why: "" } : smartRest(x, k, restSec(p.rest), !!nx);
  $("tX").textContent = txt + (sr.why ? " · " + sr.why : ""); tEnd = Date.now() + sr.sec * 1000; tTot = sr.sec * 1000;
  $("timer").classList.add("on", "keep"); $("timer").classList.remove("go"); tick(); clearInterval(tInt); tInt = setInterval(tick, 250);
}
/* The rest timer survives a reload (1.50.0): phones often restart the app when the screen locks or another app opens.
   The end time and the line of text are kept on the phone and the running timer comes back on the next open.
   A rest that ended while the app was closed does not come back. */
let tKept = 0;
function restKeep() { if (tEnd !== tKept) { tKept = tEnd; ls.set("gl.rest", { end: tEnd, txt: $("tX").textContent }); } }
function restRestore() {
  // Kyle 17 Dec 17:44: the phone closed the app during the rest and the timer was gone on return. A rest that ended up to
  // 15 min ago now comes back as "Go" (no beep), so the next set is one tap away.
  const r = ls.get("gl.rest", null); if (!r || !(r.end > Date.now() - 15 * 60000)) { ls.del("gl.rest"); return; }
  const over = r.end <= Date.now(), next = String(r.txt || "").replace(/^Rest over · /, "");
  tEnd = tKept = r.end; $("tX").textContent = over ? "Rest over · " + (next || "next set") : r.txt || "Rest"; $("timer").classList.add("on", "keep"); $("timer").classList.toggle("go", over); tick(); clearInterval(tInt); tInt = setInterval(tick, 250);
}
let tTot = 0;   // full length of this rest in ms: the bar on the timer drains against it
function tick() { restKeep(); { const rem = tEnd - Date.now(); if (rem > tTot) tTot = rem; $("timer").style.setProperty("--rest", tTot ? Math.max(0, Math.min(1, rem / tTot)).toFixed(3) : 0); } const s = Math.max(0, Math.round((tEnd - Date.now()) / 1000)); $("tT").textContent = fmtT(s); restTab(s); if (s === 0 && !$("timer").classList.contains("go")) { $("timer").classList.add("go"); $("tX").textContent = "Go — next set"; beep(); } }
/* TN13: +15 drops a small block onto the end of the timer bar, -15 lifts one off, so the tap is seen */
function restBlk(up) {
  const t = $("timer"); if (reduceMotion || !t.animate) return;
  const b = document.createElement("i"); b.className = "tblk"; b.setAttribute("aria-hidden", "true"); b.style.left = `max(0px, calc(${((+t.style.getPropertyValue("--rest") || 0) * 100).toFixed(1)}% - 16px))`; t.append(b);
  b.animate(up ? [{ transform: "translateY(-24px)", opacity: 0 }, { transform: "none", opacity: 1, offset: .55 }, { transform: "none", opacity: 1, offset: .8 }, { transform: "none", opacity: 0 }] : [{ transform: "none", opacity: 1 }, { transform: "translateY(-24px)", opacity: 0 }], { duration: up ? 520 : 300, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = () => b.remove();
}
$("tMinus").onclick = () => { tEnd -= 15000; tick(); restBlk(false); };
$("tPlus").onclick = () => { tEnd += 15000; $("timer").classList.remove("go"); tick(); restBlk(true); };
$("tSkip").onclick = () => { ls.del("gl.rest"); clearInterval(tInt); $("timer").classList.remove("on", "go", "keep"); document.querySelector(".tabs .trest")?.remove(); restTabS = -1; };

/* ================= PROGRESS ================= */
const RV = { week: 0, start: 1, bw: 2, chg: 3, kcal: 4, prot: 5, steps: 6, sleep: 7, rest: 8, rec: 9, hrv: 10, rhr: 11, sessions: 23 };
const REGIONS = ["Chest - upper","Chest - mid/lower","Quads - vasti","Quads - rectus femoris","Hamstrings","Adductors","Glutes","Calves - gastrocnemius","Front delts","Side delts","Rear delts","Lats","Upper back","Traps","Biceps","Triceps - long head","Triceps - lateral/medial","Forearms","Abs","Lower back","Neck","Hip flexors","Shins","Calves - soleus"];
const PRI = new Set(["Chest - upper","Chest - mid/lower","Quads - vasti","Lats","Upper back"]);
/* Sunday review groups = the person's own top 3 muscles (settings.priority). The Weekly Review keeps 3 group slots;
   a slot keeps its columns (index, suggestion, decision, soreness average, Daily soreness column) and only its muscle,
   its 2 anchor lifts and its labels change. Slot muscle = the label in row 6 of the index column ("Chest index"). */
const RV_SLOTS = [
  { idx: "AY", vs: "AZ", vs2: "BA", sug: "BB", dec: "BC", savg: "S", sore: "BB", anc: ["AS", "AX"] },
  { idx: "BD", vs: "BE", vs2: "BF", sug: "BG", dec: "BH", savg: "T", sore: "BC", anc: ["AR", "AW"] },
  { idx: "BI", vs: "BJ", vs2: "BK", sug: "BL", dec: "BM", savg: "U", sore: "BD", anc: ["AT", "AU"] }];
const RV_DEF = ["Chest", "Quads", "Back"], RV_LAST = 31;   // review rows 7..31 = weeks 0..24
const rvHead = (r, col) => String(((D && D.rvHead) || [])[r - 3]?.[colIdx(col)] ?? "").trim();
function reviewMuscles() { return RV_SLOTS.map((s, k) => { const m = rvHead(6, s.idx).replace(/\s+index$/i, ""); return PB_GROUPS[m] ? m : RV_DEF[k]; }); }
function reviewGroups() { const m = reviewMuscles(); return [...RV_SLOTS.map((s, k) => [m[k], s.sug, s.dec, s.idx, s.vs]), ["Everything else", "BN", "BO", null, null]]; }
function soreCol() { const m = reviewMuscles(); return Object.fromEntries(m.map((g, k) => [g, RV_SLOTS[k].sore])); }
/* Weekly suggestion, rule R5 (Recovery Encyclopedia 24.3): HOLD sets for a muscle only when its soreness that week is
   above the person's own baseline AND a lift of that muscle was under par 2 sessions in a row (R4). This replaces
   "weekly soreness average 3 or more = HOLD". Older sheets still hold that clause in their SUGGESTED formula, so the
   app reads the sheet's answer, takes a soreness-only HOLD back out, and then adds R5.
   Baseline = median of that muscle's ratings in the 28 days before the week (6 ratings or more); above = 1 point or more. */
const pctNum = v => { const n = num(v); return n == null ? null : /%/.test(String(v)) ? n / 100 : n; };
function soreAbove(w, g) {
  const col = soreCol()[g]; if (!col || !D) return false;
  const ix = D.daily.map((_, i) => i).filter(i => String(dval(i, "C")) === String(w)), wk = ix.map(i => num(dval(i, col))).filter(v => v != null); if (!wk.length) return false;
  const base = []; for (let i = Math.max(0, ix[0] - 28); i < ix[0]; i++) { const v = num(dval(i, col)); if (v != null) base.push(v); }
  if (base.length < 6) return false;
  base.sort((a, b) => a - b); const med = (base[Math.floor((base.length - 1) / 2)] + base[Math.ceil((base.length - 1) / 2)]) / 2;
  return wk.reduce((a, v) => a + v, 0) / wk.length >= med + 1;
}
/* Goal rules (1.53.0): the goals from setup now change two coach decisions. Both come from the Hypertrophy Encyclopedia 2026.1.
   "cut" = Lose fat leads (it is ahead of Build muscle, or Build muscle is not picked): the same test that sets calories under
   maintenance. Part 8, interaction 7 "Energy x volume": deficits lower tolerance, keep RIR low but do not add sets while
   cutting. So the Sunday review never suggests ADD in a cut; it says HOLD. Strength is not impaired in a deficit (Murphy &
   Koehler 2022, PMID 34623696), so loads still progress set by set as before.
   "strength" = Get stronger is the first goal: heavy loads win for strength (Schoenfeld 2017, PMID 28834797; Part 2 load
   rule "5-8 on stable compounds"). So a new block puts compound lifts at 5-8 reps with longer rests. Accessory lifts stay.
   Goals with no research in the encyclopedias yet (Health, Sport, Mobility) change nothing. */
/* ===== R7 deload ladder and R9 maintenance week, in the Sunday review (Recovery Encyclopedia 23.5-23.7; Grade D rules) =====
   Lift trend: a lift with 3 or more sessions in the 21 days to the end of week w, where the first work set (e1RM) of the
   last session is down by the threshold against the first session (14+ days earlier) and the session before it is down too.
   Left out: deload weeks, eased sessions, lifts with pain 3+, sets over 12 reps or RIR 4+ (see firstSet).
   Level 2 = 2 or more lifts down 2.5% (5% in a cut) AND a second signal on 7 or more of the last 14 days: Readiness 7-day
   mean 1 point under the own baseline, or a 7-day sleep mean under 6 h, or the HRV / resting heart rate flag on all 14 days.
   Needs week 4 or later and Readiness on 10 of the last 14 days. Not within 3 weeks after a deload week, or 2 weeks
   after a skip. No suggestion within 14 days of an "I feel ill" day (that span and 7 days after). The person accepts or skips.
   Level 3 = 2 weeks after an accepted deload, 2 or more of those lifts are still 2.5% under their start: one more
   deload week (in a cut: the maintenance week). Levels 0 and 1 are R3 and R4. Level 4 is not built.
   R9 (cut only) = 2 of 3 on two 7-day means in a row: Hunger 1 point above the own baseline, Readiness 1 point under,
   2 or more lifts down 5%. Accept = calories at maintenance for 7 days (automatic targets only).
   Order with R7 (23.6): hunger raised = maintenance week first; the deload shows beside it only when all 3 are flagged. */
function liftTrend(w, thr) {
  const end = (w - 1) * 7 + 6, by = {};
  for (const y of rows) {
    if (y.week < 1 || isDl(y.week) || !loggedSets(y) || painHi(y) || illSess(y) || gapOf(y)) continue;
    const d = dnum(y); if (d > end || end - d > 21) continue;
    const f = firstSet(y); if (!f) continue;
    (by[y.plain + "|" + vk(y)] = by[y.plain + "|" + vk(y)] || []).push({ d, e: f.e, n: y.plain });
  }
  const out = [];
  for (const g of Object.values(by)) { g.sort((a, b) => a.d - b.d); if (g.length < 3) continue;
    const a = g[0], z = g[g.length - 1], q = g[g.length - 2];
    if (z.d - a.d >= 14 && z.e <= a.e * (1 - thr) && q.e < a.e) out.push({ n: a.n, base: a.e, drop: 1 - z.e / a.e }); }
  return out;
}
const rvEndIdx = w => Math.min(dailyIndexFor(today0()), (w - 1) * 7 + 6 + 4, D.daily.length - 1);
function r7Support(i) {
  let n = 0, auto = 0;
  for (let k = i - 13; k <= i; k++) { if (k < 0) continue;
    const b = baseOfSig(k, "ready"), hs = []; for (let j = k; j > k - 7 && j >= 0; j--) { const h = nightH(j); if (h != null) hs.push(h); }
    if ((b.ready && b.cur != null && b.cur - b.centre <= -1) || (hs.length >= 4 && hs.reduce((a, v) => a + v, 0) / hs.length < 6)) n++;
    if (autoFlag(k)) auto++; }
  return auto >= 14 ? 14 : n;
}
function deloadSug(w) {
  const next = w + 1, dl = settings.deloadW || []; if (!D || w < 4 || next > 24 || isDl(next)) return dl.includes(next) ? { on: next } : null;
  const i = rvEndIdx(w), lastDl = Math.max(0, ...[9, ...dl].filter(v => v < next)), userDl = Math.max(0, ...dl.filter(v => v < next));
  for (let k = 0; k < 14; k++) if (illOut(i - k)) return null;
  { const end = (w - 1) * 7 + 6; if (rows.some(y => y.week >= 1 && loggedSets(y) && dnum(y) <= end && end - dnum(y) <= 21 && gapOf(y))) return null; }   // 24.5: 21 days after a gap of 14 days or more
  const cut = goalMode() === "cut", base = (settings.deloadBase || {})[userDl];
  if (userDl && w === userDl + 2 && base) {   // level 3
    const end = (w - 1) * 7 + 6, still = Object.entries(base).filter(([n, e0]) => { const ys = rows.filter(y => y.plain === n && y.week > userDl && dnum(y) <= end && loggedSets(y) && firstSet(y)).sort((a, b) => dnum(b) - dnum(a)); return ys.length && firstSet(ys[0]).e < e0 * 0.975; }).map(([n]) => n);
    if (still.length >= 2) return { lvl: 3, next, lifts: still.map(n => ({ n })), cut };
  }
  if (lastDl && next - lastDl <= 3) return null;
  if (settings.deloadSkip && next - settings.deloadSkip < 2 && next >= settings.deloadSkip) return null;
  let chk = 0; for (let k = i - 13; k <= i; k++) if (k >= 0 && num(dval(k, "AZ")) != null) chk++;
  if (chk < 10) return null;
  const lifts = liftTrend(w, cut ? 0.05 : 0.025); if (lifts.length < 2) return null;
  if (r7Support(i) < 7) return null;
  return { lvl: 2, next, lifts, cut };
}
const hungerBase = i => baseStat(i, d => illOut(d) ? null : num(dval(d, "BL")), { floor: 0.5, need: 10, bad: 1 });
function maintSug(w) {
  if (!D || goalMode() !== "cut") return null;
  const mw = settings.maintWk, t = isoDay(today0());
  if (mw && t <= mw.to) return { on: mw };
  if (mw && t <= isoDay(new Date(new Date(mw.to + "T00:00:00").getTime() + 14 * dayMs))) return null;   // check again 14 days after the week
  if (settings.maintSkip && t <= isoDay(new Date(new Date(settings.maintSkip + "T00:00:00").getTime() + 14 * dayMs))) return null;
  const i = rvEndIdx(w); if (i < 25) return null;
  // in a deficit for 21 days: logged calories under maintenance on average, or the 7-day weight average is lower than 21 days ago
  const np = nutriPlan(), ks = []; for (let k = i - 20; k <= i; k++) { const v = num(dval(k, "K")); if (v != null) ks.push(v); }
  const wNow = num(dval(i, "J")), wOld = num(dval(i - 21, "J"));
  const def = np && ks.length >= 10 ? ks.reduce((a, v) => a + v, 0) / ks.length < np.maint - 100 : wNow != null && wOld != null && wNow < wOld;
  if (!def) return null;
  const two = f => f(i) && f(i - 7);
  const hunger = two(k => { const b = hungerBase(k); return b.ready && b.cur != null && b.cur - b.centre >= 1; });
  const ready = two(k => { const b = baseOfSig(k, "ready"); return b.ready && b.cur != null && b.cur - b.centre <= -1; });
  const perf = liftTrend(w, 0.05).length >= 2;
  if (hunger + ready + perf < 2) return null;
  return { hunger, ready, perf, kcal: np ? Math.round(np.maint / 10) * 10 : null, auto: settings.nutri === "auto" && !!np };
}
function recReviewHTML(w) {
  let h = ""; const names = a => a.map(l => esc(nice(l.n))).join(" and ");
  let ms = maintSug(w); const ds = deloadSug(w), d2 = ds && ds.lvl === 3 && ds.cut ? null : ds;
  const forceM = ds && ds.lvl === 3 && ds.cut && !(ms && ms.on);
  if (ms && !ms.on && !ms.hunger && d2 && d2.lvl === 2) ms = null;   // 23.6 case A: lifts and readiness down, hunger quiet = the deload week only
  if (ms && ms.on) h += `<div class="grp" id="rvmaint"><div class="tr"><b>Maintenance week is on</b></div><div class="sub">Calories are at maintenance until ${esc(fmtDate(new Date(ms.on.to + "T00:00:00")))}. Train as planned. Your target goes back by itself.</div><button type="button" class="linkbtn" data-rec="mwundo">Undo</button></div>`;
  else if (ms || forceM) { const np = nutriPlan(), kcal = ms ? ms.kcal : np ? Math.round(np.maint / 10) * 10 : null, auto = ms ? ms.auto : settings.nutri === "auto" && !!np;
    const why = ms ? [ms.hunger && "hunger above your normal", ms.ready && "readiness under your normal", ms.perf && "two lifts down"].filter(Boolean).join(", ") + " for 2 weeks in your cut" : "your lifts did not come back after the deload week";
    h += `<div class="grp" id="rvmaint"><div class="tr"><b>A week at maintenance calories is suggested</b></div><div class="sub">Why: ${why}. ${kcal ? "About " + kcal + " kcal a day for 7 days. " : ""}Train as planned. Then the cut goes on.</div>
      <div class="dec dec2">${auto ? `<button type="button" class="sug" data-rec="mwyes">Use it</button>` : ""}<button type="button" data-rec="mwno">Skip</button></div>${auto ? "" : `<div class="sub">Your targets are set by hand, so change the calorie target yourself.</div>`}</div>`; }
  if (d2 && d2.on) h += `<div class="grp" id="rvdeload"><div class="tr"><b>Deload week set for week ${d2.on}</b></div><div class="sub">Fewer sets, same loads, 3–4 reps in reserve. Then back to the normal plan.</div><button type="button" class="linkbtn" data-rec="dlundo" data-w="${d2.on}">Undo</button></div>`;
  else if (d2 && !(ms && !ms.on && ms.hunger && !(ms.ready && ms.perf))) h += `<div class="grp" id="rvdeload"><div class="tr"><b>${d2.lvl === 3 ? "One more deload week is suggested" : "A deload week is suggested"}</b></div><div class="sub">${names(d2.lifts.slice(0, 3))} ${d2.lvl === 3 ? "are not back to where they were" : "have slipped over the last 3 weeks, and your check-ins are under your normal"}. Week ${d2.next}: about 40% fewer sets, same loads, 3–4 reps in reserve. Every session stays in.</div>
      <div class="dec dec2"><button type="button" class="sug" data-rec="dlyes" data-w="${d2.next}" data-base="${esc(JSON.stringify(Object.fromEntries(d2.lifts.filter(l => l.base).map(l => [l.n, Math.round(l.base * 10) / 10]))))}">Use it for week ${d2.next}</button><button type="button" data-rec="dlno" data-w="${d2.next}">Skip</button></div></div>`;
  return h;
}
function recReview(a, b) {
  const w = +b.dataset.w;
  const tdI = dailyIndexFor(today0()), touch = new Set([tdI]), ixOf = k => k ? dailyIndexFor(new Date(k + "T00:00:00")) : -1;
  if (a === "dlyes") settings.deloadAt = Object.assign({}, settings.deloadAt, { [w]: dayKey(tdI) });
  if (a === "dlundo" && settings.deloadAt) { touch.add(ixOf(settings.deloadAt[w])); delete settings.deloadAt[w]; }
  if (a === "mwundo" && settings.maintWk) touch.add(ixOf(settings.maintWk.from));
  if (a === "dlyes") { settings.deloadW = [...new Set([...(settings.deloadW || []), w])]; let base = {}; try { base = JSON.parse(b.dataset.base || "{}"); } catch (_) {} if (Object.keys(base).length) settings.deloadBase = Object.assign({}, settings.deloadBase, { [w]: base }); }
  if (a === "dlno") settings.deloadSkip = w;
  if (a === "dlundo") { settings.deloadW = (settings.deloadW || []).filter(v => v !== w); if (settings.deloadBase) delete settings.deloadBase[w]; }
  if (a === "mwyes") settings.maintWk = { from: isoDay(today0()), to: isoDay(new Date(today0().getTime() + 6 * dayMs)) };
  if (a === "mwno") settings.maintSkip = isoDay(today0());
  if (a === "mwundo") delete settings.maintWk;
  saveSettings(); if (a[0] === "m") nutriApply();
  if (/^(dlyes|dlundo|mwyes|mwundo)$/.test(a)) touch.forEach(i => marksWrite(i));
}
function goalMode() {
  const gs = settings.goals || [], fi = gs.indexOf("fatloss"), mi = gs.indexOf("muscle");
  return fi >= 0 && (mi < 0 || fi < mi) ? "cut" : gs[0] === "strength" ? "strength" : "";
}
const r4For = (w, g) => { const lib = libList(); return r4Week(w).filter(y => { const e = lib.find(v => v.name === y.plain); return e && pbGcred(e.cred, g) >= 1; }); };
function sugOf(w, k) {
  const [g, sug] = reviewGroups()[k], slot = RV_SLOTS[k]; let s = String(rv(w, sug) || "");
  if (!slot) return s;
  if (/^HOLD/i.test(s)) { const st = num(rv(w, "R")), so = num(rv(w, slot.savg)), v2 = pctNum(rv(w, slot.vs2)); if (!(st != null && st >= 4) && so != null && so >= 3 && !(v2 != null && v2 < 0.0105)) s = "ADD"; }
  if (/^ADD/i.test(s) && soreAbove(w, g) && r4For(w, g).length) s = "HOLD";
  if (/^ADD/i.test(s) && goalMode() === "cut") s = "HOLD (fat loss goal: no added sets)";
  return s;
}
// 2 anchor lifts for a muscle from the Program tab: direct work (credit 1), multi-muscle lifts first, then plan order;
// the second one on another day when the plan allows it
function pickAnchors(g) {
  const lib = libList(), seen = new Set(), c = [];
  (D.prog || []).forEach((v, k) => {
    const code = String(v[0] || "").trim(), n = v[16]; if (!/^D\d$/.test(code) || !n || seen.has(code + "|" + n)) return; seen.add(code + "|" + n);
    const e = lib.find(x => x.name === n); if (!e || pbGcred(e.cred, g) < 1) return;
    c.push({ code, n, k, multi: Object.keys(PB_GROUPS).filter(h => pbGcred(e.cred, h) >= 0.5).length >= 2 });
  });
  c.sort((a, b) => (b.multi - a.multi) || (a.k - b.k));
  const a = c[0]; if (!a) return [];
  const b = c.find(x => x.n !== a.n && x.code !== a.code) || c.find(x => x.n !== a.n);
  return b ? [a, b] : [a];
}
/* Make the sheet's review match the ranking. Writes only what differs, so it is a no-op once done. A slot is rebuilt when
   its muscle changes or when its anchors are not in the Program tab (a friend's own plan never has the owner's lifts). */
async function syncReview() {
  if (!D || !D.rvHead || !(D.prog || []).length || !libList().length) return false;
  const cur = reviewMuscles(), want = (settings.priority || []).filter(m => PB_GROUPS[m]).slice(0, 3);
  let next = cur;
  if (want.length === 3) { next = cur.map(m => want.includes(m) ? m : null); const rest = want.filter(m => !next.includes(m)); next = next.map(m => m || rest.shift()); }
  const inProg = (code, n) => (D.prog || []).some(v => String(v[0] || "").trim() === code && v[16] === n);
  const data = [], WR = "'Weekly Review'!";
  RV_SLOTS.forEach((s, k) => {
    const g = next[k], have = s.anc.map(c => [rvHead(3, c), rvHead(4, c)]).filter(([, n]) => n);
    if (g === cur[k] && have.length && have.every(([code, n]) => inProg(code, n))) return;
    const an = pickAnchors(g), lc = g.toLowerCase();
    s.anc.forEach((c, j) => { const x = an[j]; data.push({ range: `${WR}${c}3:${c}4`, values: [[x ? x.code : ""], [x ? x.n : ""]] }, { range: `${WR}${c}6`, values: [[x ? `${x.n} (${x.code})` : ""]] }); });
    [[s.idx, `${g} index`], [s.vs, `${g} vs last week`], [s.vs2, `${g} vs 2 weeks ago`], [s.sug, `SUGGESTED: ${g}`], [s.dec, `DECISION: ${g}`], [s.savg, `Soreness ${lc} avg`]]
      .forEach(([c, t]) => data.push({ range: `${WR}${c}6`, values: [[t]] }));
    const [p, q] = s.anc, f = [];   // index = sum of the anchors that are set; blank until every set anchor is logged
    for (let r = 7; r <= RV_LAST; r++) f.push([`=IF(AND(COUNTA(${p}$4,${q}$4)>0,COUNT(${p}${r},${q}${r})=COUNTA(${p}$4,${q}$4)),SUM(${p}${r},${q}${r}),"")`]);
    data.push({ range: `${WR}${s.idx}7:${s.idx}${RV_LAST}`, values: f }, { range: `Daily!${s.sore}5`, values: [[`Soreness ${lc} 1-5`]] });
  });
  if (!data.length) return false;
  await api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data });
  return true;
}
let pWeek = null;
const rv = (w, col) => (D.review[w] || [])[typeof col === "number" ? col : colIdx(col)] ?? "";
function reviewWeekDefault() {
  const d = Math.round((today0() - start) / dayMs);
  if (d < 6) return 0;                      // nothing to review before the first Sunday of week 1
  return Math.min(24, Math.floor((d + 1) / 7));  // on Sunday of week w, review week w
}
// Progress opens on the week you are in today, not the last week with a review (Kyle 15 Dec: it kept opening on Intro)
function progWeekDefault() {
  const d = Math.round((today0() - start) / dayMs);
  return d < 0 ? 0 : Math.min(24, Math.floor(d / 7) + 1);
}
/* projected body weight: the slope of the 7-day average over the last 14 days (least squares), drawn 14 days ahead
   from today. Needs 7+ days of averages. */
function bwProjection(avg, tIdx) {
  const a = avg.filter(p => p[0] >= tIdx - 14 && p[0] <= tIdx); if (a.length < 7) return null;
  const n = a.length, mx = a.reduce((s, p) => s + p[0], 0) / n, my = a.reduce((s, p) => s + p[1], 0) / n;
  const sxx = a.reduce((s, p) => s + (p[0] - mx) ** 2, 0); if (!sxx) return null;
  const k = a.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx, last = avg[avg.length - 1];
  return { from: last, to: [last[0] + 14, last[1] + k * 14], rate: k * 7 };
}
function lineChart(pts, avg, proj, band) {
  const W = 340, H = 140, L = 30, R = 8, T = 10, B = 22;
  const all = [...pts, ...avg, ...(proj ? [proj.to] : [])].map(p => p[1]); if (!all.length) return `<div class="empty" style="padding:20px">No weigh-ins yet.</div>`;
  const xs = [...pts, ...avg, ...(proj ? [proj.to] : [])].map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 6);
  let y0 = Math.floor(Math.min(...all) - .5), y1 = Math.ceil(Math.max(...all) + .5);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  const lblS = d => { const dt = dateForIndex(d); return dt.getDate() + " " + dt.toLocaleDateString("en-GB", { month: "short" }); };
  const sp = avg.map(p => [+X(p[0]).toFixed(1), +Y(p[1]).toFixed(1), lblS(p[0]) + " · " + p[1].toFixed(1) + " kg"]);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Body weight chart"${sp.length > 1 ? ` data-scrub='${esc(JSON.stringify(sp))}'` : ""}>`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${yv.toFixed(1)}</text>`; }
  s += pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="var(--mut)" opacity=".6"/>`).join("");
  if (avg.length > 1) s += `<polyline fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round" points="${avg.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>`;
  if (proj && band && band.lo != null && band.hi != null) { const wk = (proj.to[0] - proj.from[0]) / 7, f = proj.from;   // DY1: goal range, from today at the target gain rates
    const yl = f[1] + band.lo * wk, yh = f[1] + band.hi * wk; s += `<polygon class="goalband" points="${X(f[0])},${Y(f[1])} ${X(proj.to[0])},${Y(Math.min(yh, y1))} ${X(proj.to[0])},${Y(Math.max(yl, y0))}" fill="color-mix(in srgb,var(--grn) 18%,transparent)"/>`; }
  if (proj) s += `<line class="proj" x1="${X(proj.from[0])}" y1="${Y(proj.from[1])}" x2="${X(proj.to[0])}" y2="${Y(proj.to[1])}" stroke="var(--cyan,#19D3DA)" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/><circle cx="${X(proj.to[0])}" cy="${Y(proj.to[1])}" r="3" fill="none" stroke="var(--cyan,#19D3DA)" stroke-width="2"/><line x1="${X(proj.from[0])}" x2="${X(proj.from[0])}" y1="${T}" y2="${H - B}" stroke="var(--line)" stroke-dasharray="2 3"/><text x="${X(proj.from[0]) + 3}" y="${T + 8}">Today</text>`;
  const lbl = d => { const dt = dateForIndex(d); return dt.getDate() + " " + dt.toLocaleDateString("en-GB", { month: "short" }); };
  s += `<text x="${L}" y="${H - 6}">${lbl(x0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${lbl(x1)}</text></svg>`;
  return s;
}
function spark(vals) {
  const v = vals.map((y, x) => [x, y]).filter(p => p[1] != null); if (v.length < 2) return "";
  const W = 80, H = 24, ys = v.map(p => p[1]), a = Math.min(...ys), b = Math.max(...ys) || a + 1, xm = v[v.length - 1][0] || 1;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline fill="none" stroke="var(--red)" stroke-width="2" points="${v.map(p => (p[0] / xm * (W - 4) + 2) + "," + (H - 3 - (p[1] - a) / ((b - a) || 1) * (H - 6))).join(" ")}"/></svg>`;
}
/* TR7 reps race bar removed in 1.120.0 (Kyle 16 Dec: he does not want the fill in the reps field). */
/* CH4: drag a finger across a chart: a ruler snaps to each point with a tick, and its value shows above. */
function scrubAt(svg, ev) {
  let P; try { P = JSON.parse(svg.dataset.scrub); } catch (_) { return; } if (!P || P.length < 2) return;
  const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, x = (ev.clientX - r.left) / r.width * vb.width;
  let k = 0; P.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(P[k][0] - x)) k = i; });
  let g = svg.querySelector(".scrub");
  if (!g) { g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "scrub"); g.innerHTML = `<line y1="0" y2="${vb.height - 16}"/><circle r="5"/><rect height="18" rx="4"/><text text-anchor="middle"></text>`; svg.append(g); }
  if (svg._k === k) return; svg._k = k;
  const [px, py, lb] = P[k], t = g.querySelector("text"), w = lb.length * 6.2 + 12, tx = Math.min(vb.width - w / 2 - 2, Math.max(w / 2 + 2, px));
  g.querySelector("line").setAttribute("x1", px); g.querySelector("line").setAttribute("x2", px);
  g.querySelector("circle").setAttribute("cx", px); g.querySelector("circle").setAttribute("cy", py);
  const rc = g.querySelector("rect"); rc.setAttribute("x", tx - w / 2); rc.setAttribute("width", w); rc.setAttribute("y", 1);
  t.setAttribute("x", tx); t.setAttribute("y", 14); t.textContent = lb;
  g.classList.add("on"); haptic("tick");
}
document.addEventListener("pointerdown", ev => { const s = ev.target.closest("svg[data-scrub]"); if (!s) return; s._k = -1; s._drag = true; scrubAt(s, ev); });
document.addEventListener("pointermove", ev => { const s = ev.target.closest("svg[data-scrub]"); if (s && (s._drag || ev.pointerType === "mouse")) scrubAt(s, ev); });
const scrubEnd = () => document.querySelectorAll("svg[data-scrub]").forEach(s => { if (!s._drag) return; s._drag = false; const g = s.querySelector(".scrub"); if (g) setTimeout(() => { if (!s._drag) g.classList.remove("on"); }, 1400); });
document.addEventListener("pointerup", scrubEnd); document.addEventListener("pointercancel", scrubEnd);
document.addEventListener("pointerleave", ev => { const s = ev.target.closest?.("svg[data-scrub]"); if (s && !s._drag) s.querySelector(".scrub")?.classList.remove("on"); }, true);
function viewProgress() {
  if (pWeek == null) pWeek = progWeekDefault();
  const w = pWeek;
  const sub = ["overview", "strength", "pl", "body", "review"].includes(subRoute) ? subRoute : "overview";
  $("top").innerHTML = head("Progress", `Week ${w === 0 ? "0 (intro)" : w}${rv(w, 1) ? " · from " + esc(rv(w, 1)) : ""}`,
    `<div class="row2">${stepper("pdown", "pup", w === 0 ? "Intro" : "Week " + w)}</div>${segs("progress", sub, [["overview", "Overview"], ["strength", "Strength"], ["pl", "SBD"], ["body", "Body"], ["review", "Review"]])}`);
  if (sub === "pl") { $("view").innerHTML = plView(); gemsOn($("view")); return; }   // powerlifting section, part 1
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
    h += `<section class="card"><div class="ch"><div><h2>Sunday review</h2><div class="sub">Your decision sets the sets for week ${w + 1}. Blue outline = the plan's suggestion. Blank = HOLD. Groups = your top 3 muscles from your setup ranking.</div></div></div>`;
    const r4 = r4Week(w);
    if (r4.length) h += `<div class="grp"><div class="tr"><b>First set under par, 2 sessions in a row</b></div><div class="sub">${r4.map(y => esc(nice(y.plain))).join(" · ")}. Hold the sets for ${r4.length > 1 ? "these lifts" : "this lift"} this week and look at your sleep and food before you add more.</div></div>`;
    h += recReviewHTML(w) + rvAutoLine(w);
    for (const [k, [g, sug, dec, idx, vs]] of reviewGroups().entries()) {
      const s = sugOf(w, k), d = rv(w, dec);
      h += `<div class="grp"><div class="tr"><b>${g}</b><span class="sub">${idx ? "Index " + esc(rv(w, idx) || "–") + (rv(w, vs) ? " · " + esc(rv(w, vs)) + " vs last wk" : "") : ""}</span></div>
        <div class="sub">Suggested: <b>${esc(s || "–")}</b></div>
        <div class="dec" data-dec="${dec}">${["ADD","HOLD","CUT","DELOAD"].map(o => `<button type="button" data-v="${o}" class="${d === o ? "on" : ""} ${String(s).toUpperCase().startsWith(o) ? "sug" : ""}">${o}</button>`).join("")}</div></div>`;
    }
    h += `<button type="button" class="btn alt full" data-act="acceptall" style="margin-top:12px">Accept all suggestions</button>`;
    h += `${cardioNote() ? `<p class="sub" id="rvcardio"><b>Cardio</b> ${esc(cardioNote())}</p>` : ""}<div class="notes"><input placeholder="Review note" value="${esc(rv(w, "BP"))}" data-act="rnote" aria-label="Review note"></div></section>`;
  } else h += `<section class="card"><h2>Sunday review</h2><p class="sub">The first review is on the Sunday of week 1. Use ‹ › to pick a week.</p></section>`;
  S.review = h; h = "";
  // body weight
  const pts = [], avg = [];
  // only up to today: the sheet's 7-day average formula repeats the last value on days that have not happened yet
  const tIdx = dailyIndexFor(today0());
  D.daily.forEach((r, i) => { if (i > tIdx) return; const a = num(r[colIdx("I")]), b = num(r[colIdx("J")]); if (r[colIdx("I")] !== undefined && r[colIdx("I")] !== "" && a != null) pts.push([i, a]); if (r[colIdx("J")] !== "" && b != null && pts.length) avg.push([i, b]); });
  const lastAvg = avg.length ? avg[avg.length - 1][1] : null, sw = num(tgt("Start bodyweight"));
  h += `<section class="card"><h2>Body weight</h2><div class="kpis">
    <div class="kpi"><div class="v">${lastAvg != null ? lastAvg.toFixed(1) : "–"}</div><div class="l">7-day avg kg</div></div>
    <div class="kpi"><div class="v">${esc(rv(w, RV.chg) || "–")}</div><div class="l">Change this week</div></div>
    <div class="kpi"><div class="v ${lastAvg != null && sw != null ? (lastAvg - sw >= 0 ? "up" : "down") : ""}">${lastAvg != null && sw != null ? (lastAvg - sw >= 0 ? "+" : "") + (lastAvg - sw).toFixed(1) : "–"}</div><div class="l">Since start${sw != null ? ` (${sw} kg)` : ""}</div></div></div>
    ${(() => { const pr = bwProjection(avg, tIdx), bd = { lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")) }; return lineChart(pts, avg, pr, bd) + `<div class="hint">Dots = morning weigh-ins. Red line = 7-day average.${pr ? ` <span class="projkey">Dashed line</span> = where you are heading at your current rate (${pr.rate >= 0 ? "+" : "−"}${Math.abs(pr.rate).toFixed(2)} kg a week). Not a weigh-in.${bd.lo != null && bd.hi != null ? ` <span class="dyk" style="--k:color-mix(in srgb,var(--grn) 30%,var(--card))"></span> = your goal range at the target gain.` : ""}` : ""}`; })()} Target gain from week 3: ${esc(tgt("Target gain, low"))}–${esc(tgt("Target gain, high"))} kg a week.</div>
    <div class="hint">${esc(tgt("Calorie advice"))}</div></section>`;
  S.weight = h; h = "";
  // sets per region
  const vals = REGIONS.map((n, k) => [n, num(rv(w, k < 19 ? 24 + k : 68 + k - 19)) || 0]).filter(([, v], k) => k < 19 || v > 0);   // EQ5 regions (Weekly Review BQ:BU) show once they have sets
  const mx = Math.max(10, ...vals.map(v => v[1]));
  h += `<section class="card"><h2>Hard sets this week</h2><div class="sub">Sessions done: ${esc(rv(w, RV.sessions) || "0")}. Red = priority muscles.</div><div class="bars">${vals.map(([n, v]) => `<div class="bar ${PRI.has(n) ? "p" : ""}"><span>${esc(n)}</span><span class="tr2"><i style="width:${100 * v / mx}%"></i></span><span class="v">${v ? (Math.round(v * 10) / 10) : "–"}</span></div>`).join("")}</div></section>`;
  S.sets = h; h = "";
  // anchors
  const anchorCols = [43,44,45,46,47,48,49];
  const names = ["Pendulum squat (D1)","Incline press machine (30°) (D2)","Chest-supported T-bar row (D2)","Lat pulldown, neutral close (D2)","Romanian deadlift (D3)","Hack squat (D3)","Converging chest press (D4)"];
  h += `<section class="card"><h2>Anchor lifts</h2><div class="sub">First-set index by week. Up = stronger.</div><table class="t"><tr><th>Lift</th><th></th><th style="text-align:right">Wk ${w}</th></tr>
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
  S.exlist = `<section class="card"><details class="more big"><summary><h2>Every exercise</h2><span class="sub">${exs.length} · tap for history</span></summary><div class="plist exgrid">${exs.map(n => `<button type="button" data-hist="${esc(n)}"><b>${esc(nice(n))}</b><span>${(k => k + (k === 1 ? " session" : " sessions"))(sessionsOf({ plain: n, week: 99, day: "D6" }).length)}</span></button>`).join("") || `<p class="sub">Nothing logged yet.</p>`}</div></details></section>`;
  const st = streaks(), bd = badges(), recs = records(), bdNew = ls.get("gl.badgesNew", []) || [], bdWhen = ls.get("gl.badgeWhen", {}) || {};
  S.streak = `<section class="card"><div class="kpis"><div class="kpi kfire">${streakFire(st.train)}<div class="v">${st.train}</div><div class="l">Session streak</div></div><div class="kpi"><div class="v">${st.check}</div><div class="l">Check-in streak</div></div><div class="kpi"><div class="v">${bd.filter(b => b[2]).length}<small>/${bd.length}</small></div><div class="l">Badges</div></div></div>
    ${bdTiles(bd, bdNew)}<details class="bdall"${bd.some(x => x[2] && bdNew.includes(x[1])) ? " open" : ""}><summary>See every badge</summary>
    ${[...new Set(bd.map(b => b[0]))].map(f => { const fb = bd.filter(b => b[0] === f), lv = bdLevel(f, fb);
      return `<div class="bdfam"><b>${f}${lv.k ? ` <em class="bdlv lv${lv.k}${lv.up ? " up" : ""}">${lv.n}</em>` : ""}</b><div class="badges">${fb.map(([, n, ok, r, p, how]) => { const nw = ok && bdNew.includes(n), back = (ok ? "Earned" + (bdWhen[n] ? " " + new Date(bdWhen[n] + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "") + " · " : "") + how;
        const owl = ok && n === "Night owl";
        return `<span class="badge ${ok ? "ok" : "lock"}${rarityPat(r) ? " rp" : ""}${nw ? " bnew" : ""}${owl ? " owl" : ""}" ${nw ? `data-bnew="${esc(n)}" role="button" tabindex="0" aria-label="New badge: ${esc(n)}. Tap to collect."` : how ? `data-bflip role="button" tabindex="0" aria-label="${esc(n)}. Tap to see how it is earned."` : ""} style="--rc:${rarityCol(r)};--p:${(+p || 0).toFixed(2)}" title="${RARITY_N[r]}">${owl ? `<canvas class="bdsky" data-pfx="weather/shooting-stars||.6" data-loop="1" aria-hidden="true"></canvas>` : ""}<i class="bf">${ok ? "✓ " : ""}${esc(n)}</i>${how ? `<i class="bb">${esc(back)}</i>` : ""}</span>`; }).join("")}</div></div>`; }).join("")}
    </details>
    <div class="rlegend">${RARITY.map((_, k) => `<span><i class="${rarityPat(k) ? "rp" : ""}" style="background:${rarityCol(k)}"></i>${RARITY_N[k]}</span>`).join("")}</div></section>`;
  S.prs = recCard();
  const pick = { overview: [statusCard(w), strengthCard(), S.nut, S.streak], strength: (() => { const M = strengthMore(); return [stTag("compete", compCard()), stTag("compete", M.place), stTag("lifts", M.fore), stTag("lifts", M.plateau), stTag("lifts", M.anchors || S.anchors), stTag("lifts", M.vars), stTag("lifts", asymCard()), stTag("lifts", valueCard()), stTag("records", S.prs), stTag("records", M.cal), stTag("records", dexCard()), stTag("lifts", techCard()), stTag("totals", M.tot), stTag("lifts", S.exlist)]; })(), body: [S.weight, bodyCharts(tIdx), tapeCard(), photoCard(), healthCard(), S.recovery], review: [S.review] }[sub];
  const stTabs = sub === "strength" ? `<div class="chips eq sttabs" style="--n:4" data-sttabs>${[["lifts", "Lifts"], ["records", "Records"], ["compete", "Compete"], ["totals", "Totals"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${stTab === v ? "on" : ""}" aria-pressed="${stTab === v}">${l}</button>`).join("")}</div>` : "";
  $("view").innerHTML = stTabs + pick.join("");
  if (sub === "strength") $("view").dataset.stt = stTab; else delete $("view").dataset.stt;
  if (sub === "strength") gemsOn($("view"));
  if (sub === "body" && settings.drive) drawPhotos();
}

/* D15 = DB3 (Kyle 16 Dec): badges as family tiles. One tile per family: tier word, a dot per tier (up to 12 shown), the next
   badge to earn. Every single badge stays in the "See every badge" fold below (tap to flip, tap to collect a new one). */
function bdTiles(bd, bdNew) {
  return `<div class="bdtiles">${[...new Set(bd.map(b => b[0]))].map(f => {
    const fb = bd.filter(b => b[0] === f), lv = bdLevel(f, fb), k = fb.filter(b => b[2]).length, nx = fb.find(b => !b[2]), last = [...fb].reverse().find(b => b[2]);
    const a = Math.max(0, Math.min(k - 5, fb.length - 12)), win = fb.slice(a, a + 12), nw = fb.some(b => b[2] && bdNew.includes(b[1]));
    return `<button type="button" class="bdtile${nw ? " new" : ""}" data-bdfam="${esc(f)}" style="--rc:${last ? rarityCol(last[3]) : "var(--line)"}" aria-label="${esc(f)}: ${k} of ${fb.length} earned. Show these badges."><b>${esc(f)}</b><span class="bdtw">${lv.k ? esc(lv.n) : k ? k + " earned" : "Not started"}</span><span class="bddots">${win.map(x => `<i class="${x[2] ? "on" : ""}" style="--rc:${rarityCol(x[3])}"></i>`).join("")}</span><span class="bdtn">${nw ? "New badge to collect" : nx ? "Next: " + esc(nx[1]) : "All earned"}</span></button>`; }).join("")}</div>`;
}
document.addEventListener("click", ev => { const t = ev.target.closest("[data-bdfam]"); if (!t) return;
  const d = document.querySelector(".bdall"); if (!d) return; d.open = true;
  const fam = [...d.querySelectorAll(".bdfam")].find(x => x.firstElementChild && x.firstElementChild.firstChild && x.firstElementChild.firstChild.textContent.trim() === t.dataset.bdfam);
  if (fam) fam.scrollIntoView({ block: "center", behavior: "smooth" }); });

/* D23 = DE3 (Kyle 16 Dec, app and web): one page per exercise. Key numbers, best estimated max by week with sets as bars,
   rep maxes from the best estimate, history, muscles worked, machine setup and swaps. Opened from the history sheet. */
let exPage = "";
function exPageHTML(n) {
  if (!n) return `<section class="card"><p class="sub">Pick an exercise: tap its name anywhere in the app, then "Open the exercise page".</p></section>`;
  const all = vrows().filter(y => y.plain === n && loggedSets(y) && num(y.load) != null).sort((a, b) => tkey(a) - tkey(b));
  const e1 = y => { try { return sessE1(y, { bw: false }, bwAt(dIndexOf(y))).e1 || 0; } catch (e) { return rowE1(y); } };
  const wk = {}; all.forEach(y => { const k = Math.floor(dIndexOf(y) / 7), v = e1(y); const o = wk[k] = wk[k] || { e: 0, sets: 0, w: y.week }; o.e = Math.max(o.e, v); o.sets += loggedSets(y); });
  const ks = Object.keys(wk).map(Number).sort((a, b) => a - b).slice(-12), best = all.length ? Math.max(...all.map(e1)) : 0, last = all[all.length - 1];
  const nowK = Math.floor(dailyIndexFor(today0()) / 7), old = ks.filter(k => k <= nowK - 4).pop(), ch = old != null && wk[old].e && ks.length ? (wk[ks[ks.length - 1]].e / wk[old].e - 1) * 100 : null;
  const lib = libList().find(e => e.name === n) || catList().find(e => e.name === n) || catOf(n) || {}, cred = lib.cred || MUSC.map(() => 0);
  const mus = Object.keys(PB_GROUPS).map(g => [g, pbGcred(cred, g)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const pr = prog[n] || {}, inPlan = weekCodes().map(c => dayRows(planWeek || 1, c).find(x => x.plain === n) && c).filter(Boolean), px = inPlan.length ? dayRows(planWeek || 1, inPlan[0]).find(x => x.plain === n) : null;
  const M = machOf(n), fam = (() => { try { return e1Kind(n); } catch (e) { return "bb"; } })();
  const kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  // chart: best estimate line + sets bars
  let chart = "";
  if (ks.length >= 2) { const W = 380, H = 190, L = 22, R = 22, T = 18, B = 22, es = ks.map(k => wk[k].e), y0 = Math.min(...es) * 0.98, y1 = Math.max(...es) * 1.02, sm = Math.max(...ks.map(k => wk[k].sets));
    const X = i => L + i / (ks.length - 1) * (W - L - R), Y = v => T + (y1 - v) / ((y1 - y0) || 1) * (H - T - B), YB = v => H - B - v / sm * (H - T - B) * 0.45;
    chart = `<svg class="expc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Best estimated max by week">${ks.map((k, i) => `<rect x="${X(i) - 9}" y="${YB(wk[k].sets)}" width="18" height="${H - B - YB(wk[k].sets)}" fill="currentColor" opacity=".16"/>`).join("")}
      <polyline fill="none" stroke="var(--grn)" stroke-width="2.5" points="${ks.map((k, i) => X(i) + "," + Y(wk[k].e)).join(" ")}"/>${ks.map((k, i) => `<circle cx="${X(i)}" cy="${Y(wk[k].e)}" r="4" fill="var(--card)" stroke="var(--grn)" stroke-width="2"/><text x="${X(i)}" y="${Y(wk[k].e) - 9}" text-anchor="middle" font-size="11">${fmtKg(Math.round(wk[k].e * 2) / 2)}</text><text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--mut)">${wk[k].w === 0 ? "Intro" : "Wk " + wk[k].w}</text>`).join("")}</svg>
      <div class="hint"><span class="dyk" style="--k:var(--grn)"></span> Best estimated max that week, kg. Grey bars = sets logged.</div>`; }
  const reps = [1, 3, 5, 8, 10, 12], rm = r => { try { return plN25(best * pctFor(r, fam) / 100); } catch (e) { return plN25(best / (1 + r / 30)); } };
  const hist = [...all].reverse().slice(0, 10).map(y => `<tr><td>${y.week === 0 ? "Intro" : "Week " + y.week}</td><td>${esc(fmtKg(num(y.load)))} kg</td><td>${y.s.filter(z => z.reps !== "").map(z => esc(z.reps)).join(", ")}</td><td class="n">${fmtKg(Math.round(e1(y) * 2) / 2)} kg</td></tr>`).join("");
  const setup = [M.setup && ["Setup", M.setup], M.pin && ["Pin", M.pin], M.gym && ["Gym", M.gym], pr.rest && ["Rest", pr.rest]].filter(Boolean);
  const swaps = [pr.alt1, pr.alt2].filter(Boolean);
  return `<div class="expage"><section class="card exmain"><div class="nutlabel">Exercise${mus.length ? " · " + esc(mus.slice(0, 2).map(m => m[0]).join(", ")) : ""}</div><h2>${esc(nice(n))}</h2>
      <p class="sub">${px ? `In your plan on ${inPlan.map(wdName).join(", ")}: ${px.sets} × ${esc(px.reps)}, RIR ${esc(px.rir)}.` : "Not in this week's plan."}${pr.cue ? " Cue: " + esc(pr.cue) : ""}</p>
      <div class="kpis expk">${kpi(best ? fmtKg(Math.round(best * 2) / 2) : "–", "Best estimated max, kg")}${kpi(ch == null ? "–" : (ch > 0 ? "+" : "") + ch.toFixed(1) + "%", "Change in 4 weeks")}${kpi(all.reduce((a, y) => a + loggedSets(y), 0), "Sets logged")}${kpi(last ? esc(fmtKg(num(last.load))) : "–", "Last load, kg")}</div>
      ${chart || `<p class="hint">The chart shows once you have 2 weeks with this lift logged.</p>`}<button type="button" class="btn alt" data-hist="${esc(n)}">Every session</button></section>
    <div class="excol">${best ? `<section class="card"><div class="nutlabel">Rep maxes from your best estimate</div><table class="t"><tr><th>Reps</th>${reps.map(r => `<th class="n">${r}</th>`).join("")}</tr><tr><td>kg</td>${reps.map(r => `<td class="n">${plKg(rm(r))}</td>`).join("")}</tr></table><p class="hint">Estimates for a set taken close to failure. Your real numbers decide.</p></section>` : ""}
      ${hist ? `<section class="card"><div class="nutlabel">History</div><table class="t"><tr><th>Week</th><th>Load</th><th>Reps</th><th class="n">Est. max</th></tr>${hist}</table></section>` : ""}
      <section class="card">${mus.length ? `<div class="nutlabel">Muscles worked</div><div class="exmus">${mus.map(([g, v]) => `<span>${esc(g)}</span><span class="exbar"><i style="width:${Math.min(100, v * 100)}%"></i></span><span class="n">${Math.round(Math.min(1, v) * 100)}%</span>`).join("")}</div>` : ""}
        ${setup.length ? `<div class="nutlabel plgap">Machine setup</div><div class="kpis expk">${setup.map(([l, v]) => kpi(esc(v), l)).join("")}</div>` : ""}
        ${swaps.length ? `<div class="nutlabel plgap">Swaps</div><div class="chips sm">${swaps.map(a => `<button type="button" data-expage="${esc(a)}">${esc(nice(a))}</button>`).join("")}</div>` : ""}</section></div></div>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-expage]"); if (!b) return; exPage = b.dataset.expage; $("history")?.classList.remove("on");
  if (location.hash === "#plan/ex") { render(); scrollTo(0, 0); } else location.hash = "#plan/ex"; });
/* D16 (Kyle 16 Dec, web + phone tabs Lifts / Records / Compete / Totals): DS4 plateau finder, DS9 records calendar,
   DS11 forecast, DS13 lifetime totals, DS15 variants and gyms, DS16 anchor lifts from the log, DS17 competition place. */
let stTab = "lifts";
function strengthMore() {
  const out = {}, done = rows.filter(y => loggedSets(y)), t0 = today0(), nowI = dailyIndexFor(t0), nowWk = Math.floor(nowI / 7);
  const dOf = y => dateForIndex(dIndexOf(y)), dd = d => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const e1Row = y => { try { return sessE1(y, { bw: false }, bwAt(dIndexOf(y))).e1 || 0; } catch (e) { return rowE1(y); } };
  // DS16 anchor lifts: the first lift of each plan day, best estimated max per week from the log
  { const w = Math.max(1, ...done.map(y => y.week)), codes = weekCodes(), wks = [...Array(4)].map((_, k) => w - 3 + k).filter(k => k >= 1);
    const lines = codes.map(c => { const x = dayRows(w, c)[0] || dayRows(1, c)[0]; if (!x) return null;
      const v = wks.map(k => { const ys = rows.filter(y => y.week === k && y.plain === x.plain && loggedSets(y) && num(y.load) != null); return ys.length ? Math.max(...ys.map(e1Row)) : null; });
      const f = v.find(n => n), l = [...v].reverse().find(n => n); return { n: nice(x.plain), c, v, ch: f && l && f !== l ? (l / f - 1) * 100 : null }; }).filter(Boolean);
    if (lines.some(r => r.v.some(Boolean))) out.anchors = `<section class="card dsanch"><h2>Anchor lifts</h2><div class="sub">Estimated max by week, from your log. The first lift of each plan day.</div><table class="t"><tr><th>Lift</th>${wks.map(k => `<th class="n">Wk ${k}</th>`).join("")}<th class="n">Change</th></tr>
      ${lines.map(r => `<tr><td>${esc(r.n)} <span class="sub">(${esc(r.c)})</span></td>${r.v.map(n => `<td class="n">${n ? fmtKg(Math.round(n * 2) / 2) : "–"}</td>`).join("")}<td class="n ${r.ch > 0 ? "up" : r.ch < 0 ? "down" : ""}">${r.ch == null ? "–" : (r.ch > 0 ? "+" : "") + r.ch.toFixed(1) + "%"}</td></tr>`).join("")}</table></section>`; }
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
      ${ks.map(k => { const o = P[k], f = n => { const F = plForecast(o, nowWk + n, nowWk); if (!F) return "–"; const r = o.e1 * (0.01 + 0.005 * n); return `${plKg(plN25(F.at - r))}–${plKg(plN25(F.at + r))}`; }; return `<tr><td>${PL_NAME[k]}</td><td class="n">${plKg(plN25(o.e1))}</td><td class="n">${f(4)}</td><td class="n">${f(8)}</td></tr>`; }).join("")}</table><p class="hint">A forecast, not a promise. Lifts need 3 weeks with a logged set to show here.</p></section>`;
    if (PL_KEYS.every(k => P[k])) { const tot = PL_KEYS.reduce((a, k) => a + P[k].e1, 0), bw = bwAt(), L = compLadder("pl_total", bw);
      if (L) { const tiers = [[2, "Local"], [3, "Regional"], [4, "National"], [6, "Continental"]];
        out.place = `<section class="card dsplace"><h2>Competition place</h2><div class="sub">${settings.std === "f" ? "Women" : "Men"}, ${esc(L[0])} kg class, raw. Your estimated total: <b>${plKg(plN25(tot))} kg</b>${PL_KEYS.some(k => P[k].typed) ? " (part typed in)" : ""}.</div><table class="t"><tr><th>Meet</th><th class="n">Typical winning total</th><th class="n">You</th></tr>
          ${tiers.map(([i, n]) => { const v = L[2][i], gap = tot - v; return `<tr><td>${n}</td><td class="n">${plKg(v)}</td><td class="n ${gap >= 0 ? "up" : ""}">${gap >= 0 ? "Would win" : plKg(plN25(-gap)) + " kg short"}</td></tr>`; }).join("")}</table>
          <p class="hint">Typical winning total = the middle winner's total at meets of that level in your class, from open meet results. A full placing needs every lifter's total, which the app does not hold. Upcoming meets near you wait for your decision on a data source.</p></section>`; } } }
  // DS15 variants and gyms
  { const by = {}; for (const y of done.filter(y => num(y.load) != null)) { const v = vk(y) || "Standard", e = e1Row(y); if (!e) continue; const o = by[y.plain] = by[y.plain] || {}; o[v] = Math.max(o[v] || 0, e); }
    const ls = Object.entries(by).filter(([, o]) => Object.keys(o).length >= 2).sort((a, b) => Math.max(...Object.values(b[1])) - Math.max(...Object.values(a[1]))).slice(0, 8);
    if (ls.length) out.vars = `<section class="card dsvar"><h2>Variants and gyms</h2><div class="sub">Best estimated max of the same lift on each machine, gym or variant.</div>${ls.map(([n, o]) => { const st = o.Standard || Math.max(...Object.values(o));
      return `<div class="dsrow"><b>${esc(nice(n))}</b><span class="sub">${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([v, e]) => `${esc(v)} ${fmtKg(Math.round(e * 2) / 2)}${v !== "Standard" && o.Standard ? ` (${Math.round(e / st * 100)}%)` : ""}`).join(" · ")}</span></div>`; }).join("")}<p class="hint">Machines differ between gyms, so their numbers are not compared with each other.</p></section>`; }
  // DS13 lifetime totals
  { let kg = 0, reps = 0; const per = {};
    for (const y of done) for (const z of y.s) { if (z.reps === "" || !(+z.reps > 0)) continue; const w = num(sLoad(y, z)) || 0; kg += w * +z.reps; reps += +z.reps; const p = per[y.plain] = per[y.plain] || { kg: 0, sets: 0 }; p.kg += w * +z.reps; p.sets++; }
    const hard = done.reduce((a, y) => a + (num(y.hard) || 0), 0), sess = new Set(done.map(y => y.week + "|" + y.day)).size, best = recs.filter(r => r.kind === "best").length;
    const nf = v => Math.round(v).toLocaleString("en-GB"), top = Object.entries(per).sort((a, b) => b[1].kg - a[1].kg).slice(0, 5);
    out.tot = `<section class="card dstot"><h2>Lifetime totals</h2><div class="sub">Everything logged in this sheet.</div><div class="kpis dskp"><div class="kpi"><div class="v">${nf(kg)}</div><div class="l">kg lifted</div></div><div class="kpi"><div class="v">${nf(hard)}</div><div class="l">Hard sets</div></div><div class="kpi"><div class="v">${nf(reps)}</div><div class="l">Reps</div></div><div class="kpi"><div class="v">${sess}</div><div class="l">Sessions</div></div><div class="kpi"><div class="v">${best}</div><div class="l">New bests</div></div></div>
      ${top.length ? `<table class="t"><tr><th>Lift</th><th class="n">kg lifted</th><th class="n">Sets</th></tr>${top.map(([n, p]) => `<tr><td>${esc(nice(n))}</td><td class="n">${nf(p.kg)}</td><td class="n">${p.sets}</td></tr>`).join("")}</table>` : ""}</section>`; }
  return out;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-sttabs] button"); if (!b) return; stTab = b.dataset.v; render(); scrollTo(0, 0); });
const stTag = (t, h) => h ? h.replace("<section ", `<section data-stt="${t}" `) : "";
/* D18 = DY1-DY6 (Kyle 16 Dec, phone and PC): more Body charts, own SVG (no chart library). Each card shows only when it has data. */
function bodyCharts(tIdx) {
  const W = 340, H = 150, L = 34, R = 34, T = 12, B = 24, n = v => num(v);
  const ax = (x0, x1, y0, y1) => ({ X: x => L + (x - x0) / ((x1 - x0) || 1) * (W - L - R), Y: y => T + (y1 - y) / ((y1 - y0) || 1) * (H - T - B) });
  const lb = i => { const d = dateForIndex(i); return d.getDate() + " " + d.toLocaleDateString("en-GB", { month: "short" }); };
  const card = (t, sub, svg, hint) => `<section class="card dych"><h2>${t}</h2><div class="sub">${sub}</div>${svg}${hint ? `<div class="hint">${hint}</div>` : ""}</section>`;
  let out = "";
  // DY2 weigh-in calendar: last 5 weeks, colour = change from the previous weigh-in
  { const end = tIdx, start = Math.max(0, end - 34), cells = []; let prev = null, any = 0;
    for (let i = Math.max(0, start - 14); i <= end; i++) { const v = n(dval(i, "I")); if (i >= start) { const d = v != null && prev != null ? v - prev : null; cells.push([i, v, d]); if (v != null) any++; } if (v != null) prev = v; }
    if (any >= 3) { const off = (dateForIndex(start).getDay() + 6) % 7, cw = 40, ch = 22;
      const col = (v, d) => v == null ? "var(--soft)" : d == null || Math.abs(d) < 0.05 ? "color-mix(in srgb,var(--mut) 35%,var(--card))" : d < 0 ? `color-mix(in srgb,var(--grn) ${Math.min(100, 35 + Math.abs(d) * 140)}%,var(--card))` : `color-mix(in srgb,var(--red) ${Math.min(100, 35 + d * 140)}%,var(--card))`;
      const rowsN = Math.ceil((cells.length + off) / 7), svgH = rowsN * (ch + 4) + 18;
      let g = `<svg class="chart dycal" viewBox="0 0 ${7 * (cw + 4)} ${svgH}" role="img" aria-label="Weigh-in calendar">` + "MTWTFSS".split("").map((d, k) => `<text x="${k * (cw + 4) + cw / 2}" y="11" text-anchor="middle">${d}</text>`).join("");
      cells.forEach(([i, v, d], k) => { const q = k + off, x = (q % 7) * (cw + 4), y = 16 + Math.floor(q / 7) * (ch + 4); g += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="4" fill="${col(v, d)}"><title>${lb(i)}${v != null ? " · " + v.toFixed(1) + " kg" + (d != null ? " (" + (d >= 0 ? "+" : "−") + Math.abs(d).toFixed(1) + ")" : "") : " · no weigh-in"}</title></rect>${i === end ? `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="4" fill="none" stroke="var(--ink)" stroke-width="2"/>` : ""}`; });
      out += card("Weigh-in calendar", "Last 5 weeks. Each square is one day.", g + "</svg>", `<span class="dyk" style="--k:var(--grn)"></span> lighter than the weigh-in before. <span class="dyk" style="--k:var(--red)"></span> heavier. <span class="dyk" style="--k:var(--soft)"></span> no weigh-in. The outlined square is today.`); } }
  // DY3 hard sets per week against weekly HRV
  { const wk = []; for (let w = 1; w < (D.review || []).length; w++) { const sets = Array.from({ length: 19 }, (_, k) => n(rv(w, 24 + k)) || 0).reduce((a, b) => a + b, 0), hrv = n(rv(w, RV.hrv)); if (sets || hrv != null) wk.push([w, sets, hrv]); }
    const last = wk.slice(-8); if (last.filter(x => x[1]).length >= 2) { const sm = Math.max(...last.map(x => x[1]), 10), hv = last.map(x => x[2]).filter(v => v != null), h0 = hv.length ? Math.min(...hv) - 3 : 0, h1 = hv.length ? Math.max(...hv) + 3 : 1;
      const bw = (W - L - R) / last.length, Yb = v => H - B - v / sm * (H - T - B), Yh = v => T + (h1 - v) / ((h1 - h0) || 1) * (H - T - B);
      let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Hard sets and HRV by week">`;
      last.forEach(([w, st], k) => { g += `<rect x="${L + k * bw + bw * .18}" y="${Yb(st)}" width="${bw * .64}" height="${H - B - Yb(st)}" fill="color-mix(in srgb,var(--mut) 45%,var(--card))"/><text x="${L + k * bw + bw / 2}" y="${H - 8}" text-anchor="middle">W${w}</text>`; });
      const hp = last.map(([, , v], k) => v != null ? [L + k * bw + bw / 2, Yh(v)] : null).filter(Boolean);
      if (hp.length > 1) g += `<polyline fill="none" stroke="var(--red)" stroke-width="2.5" points="${hp.map(p => p.join(",")).join(" ")}"/>` + hp.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--red)"/>`).join("");
      g += `<text x="${L - 4}" y="${T + 8}" text-anchor="end">${Math.round(sm)}</text>${hv.length ? `<text x="${W - R + 4}" y="${T + 8}">${Math.round(h1)}</text><text x="${W - R + 4}" y="${H - B}">${Math.round(h0)}</text>` : ""}</svg>`;
      out += card("Training load and recovery", "Hard sets each week against your average HRV that week.", g, "Grey bars = hard sets (left axis). Red line = average HRV in ms (right axis). A drop in HRV after a heavy week is the signal to watch."); } }
  // DY4 sleep against next-day HRV
  { const pts = []; for (let i = Math.max(0, tIdx - 90); i < tIdx; i++) { const sl = n(hoursIn(dval(i + 1, "AC"))), hv = n(dval(i + 1, "U")); if (sl != null && sl > 0 && hv != null) pts.push([sl, hv]); }
    if (pts.length >= 5) { const x0 = Math.floor(Math.min(...pts.map(p => p[0]))), x1 = Math.ceil(Math.max(...pts.map(p => p[0]))), y0 = Math.min(...pts.map(p => p[1])) - 3, y1 = Math.max(...pts.map(p => p[1])) + 3, A = ax(x0, x1, y0, y1);
      const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length, sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0), b = sxx ? pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx : 0;
      let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sleep against HRV">` + pts.map(p => `<circle cx="${A.X(p[0])}" cy="${A.Y(p[1])}" r="3.5" fill="var(--mut)" opacity=".6"/>`).join("");
      g += `<line x1="${A.X(x0)}" y1="${A.Y(my + b * (x0 - mx))}" x2="${A.X(x1)}" y2="${A.Y(my + b * (x1 - mx))}" stroke="var(--red)" stroke-width="2.5"/><text x="${L}" y="${H - 6}">${x0} h</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${x1} h</text><text x="${L - 4}" y="${T + 8}" text-anchor="end">${Math.round(y1)}</text><text x="${L - 4}" y="${H - B}" text-anchor="end">${Math.round(y0)}</text></svg>`;
      out += card("Sleep and HRV", `${pts.length} nights. Hours of sleep against HRV the next morning.`, g, `Red line = the trend. ${b > 0.3 ? `About ${b.toFixed(1)} ms more HRV for each extra hour of sleep.` : b < -0.3 ? "Your HRV did not rise with longer sleep in these nights." : "No clear link between sleep length and HRV in these nights."}`); } }
  // DY5 calories against target, protein as dots
  { const days = []; for (let i = Math.max(0, tIdx - 13); i <= tIdx; i++) days.push([i, n(dval(i, "K")), n(dval(i, "L"))]);
    const kt = n(tgt("Calorie target, now")), pt = n(tgt("Protein target")); if (days.filter(d => d[1] != null).length >= 3) {
      const km = Math.max(...days.map(d => d[1] || 0), kt || 0) * 1.1, pm = Math.max(...days.map(d => d[2] || 0), pt || 0) * 1.15 || 1, bw = (W - L - R) / days.length, Yk = v => H - B - v / km * (H - T - B), Yp = v => H - B - v / pm * (H - T - B);
      let g = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Calories and protein, last 14 days">`;
      days.forEach(([i, k, pr], j) => { if (k != null) g += `<rect x="${L + j * bw + bw * .15}" y="${Yk(k)}" width="${bw * .7}" height="${H - B - Yk(k)}" fill="${kt && Math.abs(k - kt) <= kt * .1 ? "color-mix(in srgb,var(--grn) 60%,var(--card))" : "color-mix(in srgb,var(--mut) 45%,var(--card))"}"/>`; if (pr != null) g += `<circle cx="${L + j * bw + bw / 2}" cy="${Yp(pr)}" r="3.5" fill="var(--red)"/>`; });
      if (kt) g += `<line x1="${L}" x2="${W - R}" y1="${Yk(kt)}" y2="${Yk(kt)}" stroke="var(--ink)" stroke-dasharray="4 3"/><text x="${L - 4}" y="${Yk(kt) + 4}" text-anchor="end">${Math.round(kt)}</text>`;
      g += `<text x="${L}" y="${H - 6}">${lb(days[0][0])}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${lb(days[days.length - 1][0])}</text><text x="${W - R + 4}" y="${T + 8}">${Math.round(pm)} g</text></svg>`;
      const on = days.filter(d => d[1] != null && kt && Math.abs(d[1] - kt) <= kt * .1).length, logged = days.filter(d => d[1] != null).length;
      out += card("Food against target", `Last 14 days. ${kt ? `${on} of ${logged} logged days within 10% of ${Math.round(kt)} kcal.` : ""}`, g, `Bars = calories (<span class="dyk" style="--k:var(--grn)"></span> within 10% of the target, dashed line). Red dots = protein in grams (right axis)${pt ? `, target ${Math.round(pt)} g` : ""}.`); } }
  // DY6 tape change per site
  { const Tp = typeof tapeRows === "function" ? tapeRows().filter(t => tMean(t) != null) : [], sites = [...new Set(Tp.map(t => t.site))];
    const ch = sites.map(st => { const r = Tp.filter(t => t.site === st).sort((a, b) => a.week - b.week); return r.length > 1 ? [st, tMean(r[r.length - 1]) - tMean(r[0])] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]);
    if (ch.length) { const m = Math.max(...ch.map(c => Math.abs(c[1])), 0.5), rh = 22, Hh = ch.length * rh + 8, mid = 200, sc = 120 / m;
      let g = `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Tape change per site"><line x1="${mid}" x2="${mid}" y1="0" y2="${Hh}" stroke="var(--line)"/>`;
      ch.forEach(([st, d], k) => { const y = 4 + k * rh, w = Math.abs(d) * sc; g += `<text x="${mid - 6 - (d < 0 ? w : 0)}" y="${y + 14}" text-anchor="end">${esc(st)}</text><rect x="${d < 0 ? mid - w : mid}" y="${y + 3}" width="${Math.max(1, w)}" height="${rh - 8}" rx="3" fill="${d >= 0 ? "var(--red)" : "var(--grn)"}"/><text x="${(d < 0 ? mid : mid + w) + 4}" y="${y + 14}">${d >= 0 ? "+" : "−"}${fmtKg(Math.abs(d))}</text>`; });
      out += card("Tape: change per site", "Change since your first measurement, in cm. Largest gain first.", g + "</svg>", `<span class="dyk" style="--k:var(--red)"></span> bigger. <span class="dyk" style="--k:var(--grn)"></span> smaller.`); } }
  return out;
}

/* Program folds (D22): which days the person opened or closed this visit */
const pgOpen = new Set(), pgShutS = new Set();
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-pgtog]"); if (t && !ev.target.closest("button")) { const c = t.closest(".pgday"), k = t.dataset.pgtog, shut = !c.classList.contains("shut");
    c.classList.toggle("shut", shut); t.setAttribute("aria-expanded", String(!shut)); if (shut) { pgShutS.add(k); pgOpen.delete(k); } else { pgOpen.add(k); pgShutS.delete(k); } if (DSK) dskTop(); return; }
  const a = ev.target.closest("[data-pgall]"); if (!a) return;
  document.querySelectorAll(".pgday").forEach(c => { const k = c.dataset.pg, open = a.dataset.pgall === "open" || (a.dataset.pgall === "today" && c.classList.contains("today")); c.classList.toggle("shut", !open); c.querySelector("[data-pgtog]")?.setAttribute("aria-expanded", String(open)); pgOpen.delete(k); pgShutS.delete(k); (open ? pgOpen : pgShutS).add(k); });
  if (DSK) dskTop(); });
document.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches("[data-pgtog]")) { ev.preventDefault(); ev.target.click(); } });

/* One side behind (1.46.0, roadmap item 7): Progress > Strength lists each one-side lift where the same side was over 10%
   behind in the last 3 logged weeks in a row (the Train card's +1 set rule uses the same test, sideInfo). Reads the
   left/right reps already logged; no new field. No such lift = no card. */
function asymList() {
  const out = [];
  for (const n of [...new Set(rows.filter(y => y.s.some(z => String(z.side || "").includes("/"))).map(y => y.plain))]) {
    const hist = rows.filter(y => y.plain === n && loggedSets(y)).sort((a, b) => tkey(b) - tkey(a)).map(y => ({ week: y.week, g: sideGap(y) })).filter(h => h.g);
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
const rowE1 = y => Math.max(0, ...y.s.filter(z => z.reps !== "" && +z.reps >= 1 && +z.reps <= 12).map(z => (trueLoad(y, sLoad(y, z)) || 0) * (1 + +z.reps / 30)));
function valueList() {
  const by = new Map();
  for (const y of rows) { if (!loggedSets(y) || isDl(y.week)) continue; const k = y.plain + "|" + vk(y); (by.get(k) || by.set(k, []).get(k)).push(y); }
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
let dexQ = "";
function dexData() {
  const by = new Map();
  for (const y of rows) { if (!loggedSets(y)) continue; const c = catMatch(y.plain), k = c ? c.name : y.plain; const e = by.get(k) || by.set(k, { name: k, cat: c, ys: [] }).get(k); e.ys.push(y); }
  return [...by.values()].map(e => { const n = new Set(e.ys.map(tkey)).size, lv = DEX_LV.filter(([m]) => n >= m).length; return Object.assign(e, { n, lv }); });
}
function dexCard() {
  const F = dexData(); if (!F.length) return "";
  const found = F.filter(e => e.cat), own = F.filter(e => !e.cat), tot = CAT.length;
  const mainOf = c => { let k = c.cred.indexOf(1); if (k < 0) k = c.cred.findIndex(v => v > 0); return k < 0 ? "Other" : String(MUSC[k]).split(" - ")[0]; };   // group = first fully credited muscle
  const grpOf = e => e.cat ? mainOf(e.cat) : "Other";
  const left = {}; const have = new Set(found.map(e => e.name)); CAT.forEach(c => { if (!have.has(c.name)) { const g = mainOf(c); left[g] = (left[g] || 0) + 1; } });
  const ent = e => { const y = e.ys.slice().sort((a, b) => tkey(b) - tkey(a)), lvN = (DEX_LV[e.lv - 1] || [, ""])[1];
    const best = e.lv >= 2 ? y.flatMap(r => r.s.filter(z => z.reps !== "").map(z => ({ L: sLoad(r, z) || 0, r: +z.reps, x: r }))).sort((a, b) => b.L * (1 + b.r / 30) - a.L * (1 + a.r / 30))[0] : null;
    const note = e.lv >= 3 ? (y.find(r => r.notes) || {}).notes : "";
    const next = DEX_LV[e.lv] ? `${DEX_LV[e.lv][0] - e.n} more session${DEX_LV[e.lv][0] - e.n === 1 ? "" : "s"} to ${DEX_LV[e.lv][1]}.` : "";
    return `<div class="dexe lv${e.lv}" data-q="${esc((e.name + " " + (e.cat?.al || "")).toLowerCase())}"><b>${esc(nice(e.name))}</b><span class="dexlv">${lvN} · ${e.n} session${e.n === 1 ? "" : "s"}</span>
      ${e.cat ? `<small>${esc(credText(e.cat.cred))}</small>` : ""}${best && best.L ? `<small>Best set: ${esc(fmtL(mk(best.x), best.L))} × ${best.r}</small>` : ""}${note ? `<small>Your note: ${esc(note)}</small>` : ""}${next ? `<small class="dexnext">${next}</small>` : ""}</div>`; };
  const groups = [...new Set([...found.map(grpOf), ...Object.keys(left)])].sort();
  return `<section class="card dexcard" id="dexc"><details class="more"><summary><h2>Exercise dex</h2><span class="sub">${found.length} of ${tot.toLocaleString("en-GB")} found. ${found.filter(e => e.lv >= 3).length} mastered.</span></summary>
    <p class="sub">An entry fills in as you use the lift: 1 session shows the muscles, 5 show your best set, 20 show your latest note.</p>
    <input type="search" class="txt" data-dexq placeholder="Search your dex" aria-label="Search your dex" value="${esc(dexQ)}">
    ${groups.map(g => { const fs = found.filter(e => grpOf(e) === g).sort((a, b) => b.lv - a.lv || b.n - a.n); return `<div class="dexg"><h3>${esc(g)} <span>${fs.length} found${left[g] ? `, ${left[g]} still to find` : ""}</span></h3>${fs.map(ent).join("")}</div>`; }).join("")}
    ${own.length ? `<div class="dexg"><h3>Your own <span>${own.length}</span></h3>${own.map(ent).join("")}</div>` : ""}</details></section>`;
}
document.addEventListener("input", ev => { if (!ev.target.matches?.("[data-dexq]")) return; dexQ = ev.target.value.trim().toLowerCase();
  for (const e of document.querySelectorAll("#dexc .dexe")) e.hidden = !!dexQ && !e.dataset.q.includes(dexQ); });
/* BS26 technique tree (Kyle 17 Dec: suggest only, nothing locked). Order and grades from the Hypertrophy book 2026.1:
   Part 9 training age (NOV: low volume, RIR is inaccurate; INT: volume and long-length selection; ADV: specialization),
   table row "Hard/effective sets" A, "ROM / long length" A-B, 8.2 antagonist supersets B, 3.3 drop sets A / rest-pause B
   (similar growth to straight sets, mainly less time), 3.4 lengthened partials B-C, stretch holds C.
   The month marks (0, 3, 6, 12, 36) are OUR spacing of the book's novice / intermediate / advanced stages, not study numbers. */
const TECHTREE = [
  { k: "hard", m: 0, g: "A", name: "Hard straight sets", how: "Take each set to 0 to 3 reps short of failure with full range. Most of your growth comes from these." },
  { k: "long", m: 0, g: "A-B", name: "Lifts that load the stretch", how: "Pick lifts that are hardest where the muscle is longest, such as incline curls and Romanian deadlifts." },
  { k: "SS", m: 3, g: "B", name: "Antagonist supersets", how: "Pair two lifts for opposite muscles and rest after both. Use it when time is short." },
  { k: "DS", m: 6, g: "A", name: "Drop sets", how: "On the last set of an isolation lift, take about 25% off and go again. Growth is about the same as straight sets in less time." },
  { k: "RP", m: 6, g: "B", name: "Rest-pause", how: "On the last isolation set, rest 20 seconds and go again with the same load. Growth is about the same as straight sets in less time." },
  { k: "LP", m: 12, g: "B-C", name: "Lengthened partials", how: "After the last full rep, do 3 to 6 half reps in the stretched part of the range." },
  { k: "SH", m: 12, g: "C", name: "Stretch holds", how: "After the last rep, hold the stretched position for 5 to 30 seconds." },
  { k: "spec", m: 36, g: "B", name: "Specialization blocks", how: "For one block, give one or two lagging muscles more sets and hold the rest at maintenance." }
];
const EXP_MO = { start: 0, lt1: 6, "1to3": 24, "3plus": 48 };
function techMonths() {   // months of training: the setup answer plus the weeks logged in this app since
  const wk = new Set(rows.filter(loggedSets).map(y => y.week)).size;
  return (EXP_MO[settings.exp] ?? 0) + Math.floor(wk / 4.33);
}
function techUsed() {
  const u = new Set(); let near = 0, all = 0;
  for (const y of rows) { if (!loggedSets(y)) continue; all++;
    modsOf(y.name).forEach(k => u.add(k)); if (y.name && ssOf(y)) u.add("SS");
    for (const t of String(y.flag || "").split(/[\s,]+/)) { const m = t.match(/^(RP|LP|SH)\d*$/); if (m) u.add(m[1]); }
    if (y.s.some(z => z.reps !== "" && z.rir !== "" && z.rir != null && +z.rir <= 3)) near++; }
  if (all && near / all >= 0.5) u.add("hard");
  return u;
}
function techCard() {
  if (!featOn("techTree")) return "";
  if (!rows.some(loggedSets)) return "";
  const mo = techMonths(), u = techUsed(), next = TECHTREE.find(t => t.m <= mo && t.k !== "long" && !u.has(t.k));   // "long" cannot be seen in the log, so it is never the "Next" line
  const row = t => { const st = u.has(t.k) ? "Used" : t.m <= mo ? "Suggested now" : `Suggested from month ${t.m}`;
    return `<div class="tech ${u.has(t.k) ? "used" : t.m <= mo ? "now" : "later"}"><b>${esc(t.name)}</b><span class="techst">${st} · evidence ${t.g}</span><small>${esc(t.how)}</small></div>`; };
  return `<section class="card techcard" id="techc"><details class="more"><summary><h2>Techniques to try</h2><span class="sub">${next ? `Next: ${esc(next.name)}.` : "You have used every technique suggested for your training age."}</span></summary>
    <p class="sub">You have trained for about ${mo} month${mo === 1 ? "" : "s"}. The list is in the order the research suggests. Nothing is locked: you can use any of them now.</p>
    ${TECHTREE.map(row).join("")}</details></section>`;
}
function asymCard() {
  const a = asymList(); if (!a.length) return "";
  return `<section class="card" id="asymcard"><h2>One side behind</h2><p class="sub">Same side over 10% behind for 3 weeks in a row. Start each set with that side and let it set the reps for both. Check that the seat, the handle and the range are the same on both sides.</p><div class="plist">${a.map(x => `<button type="button" data-hist="${esc(x.name)}"><b>${esc(nice(x.name))}</b><span>${x.weak} side · ${Math.round(x.gap * 100)}% fewer reps · weeks ${x.week - 2}–${x.week}</span></button>`).join("")}</div></section>`;
}

/* ================= PLAN ================= */
let planWeek = null;
function viewPlan() {
  const sub0 = subRoute === "library" ? "machines" : subRoute, sub = ["week", "program", "machines", "cardio", "build", "import", "ex"].includes(sub0) ? sub0 : "week";
  const cur = planFor(today0()); if (planWeek == null) planWeek = cur ? cur.week : 0;
  const w = planWeek;
  $("top").innerHTML = head("Plan", sub === "week" || sub === "program" ? (w === 0 ? "Intro days" : "Week " + w) : (sub === "cardio" ? "Cardio and steps" : sub === "build" ? "Block builder" : sub === "import" ? "Your own plan" : sub === "ex" ? "Exercise" : "Exercises and machines"),
    `${sub === "week" || sub === "program" ? `<div class="row2">${stepper("plw-", "plw+", w === 0 ? "Intro" : "Week " + w)}</div>` : ""}${segs("plan", sub === "ex" ? "machines" : sub, [["week", "Week"], ["program", "Program"], ["machines", "Exercises"], ["cardio", "Cardio"], ["build", "Build"]])}`);
  let h = "";
  const codes = w === 0 ? ["I1", "I2", "I3"] : weekCodes();
  const nameOf = c => (w === 0 ? INTRO[c][1] : (sessNames[c] || c)).replace(" - ", ": ");
  if (sub === "build") { $("view").innerHTML = viewBuilder(); return; }
  if (sub === "import") { $("view").innerHTML = viewImport(); return; }
  if (sub === "week") {
    const base = w === 0 ? dateForIndex(0) : dateForIndex((w - 1) * 7 + 4);
    h += `<section class="card ${w > 0 && isDl(w) ? "dlweek" : ""}"><h2>${w === 0 ? "Intro days" : "Week " + w}${w > 0 && isDl(w) ? ` <span class="dlchip">Deload week</span>` : ""}</h2><div class="plist">`;   // PL3 (lab 2): a deload week looks lighter
    const days = w === 0 ? 4 : 7;
    for (let k = 0; k < days; k++) {
      const dt = new Date(base.getTime() + k * dayMs), c = w === 0 ? codes[k] : planFor(dt)?.code, isT = dt.getTime() === today0().getTime();
      const rs = c ? dayRows(w, c) : [], done = c && rs.length && rs.every(x => loggedSets(x) >= x.sets), some = c && rs.some(loggedSets);
      h += c ? `<a class="dayrow ${isT ? "today" : ""}" href="#train" data-act="totrain" data-w="${w}" data-d="${c}"><span class="dd">${esc(fmtDate(dt)).replace(" ", "<br>")}</span><b>${esc(nameOf(c))}${some ? (hl => hl ? `<small class="hl">${esc(hl)}</small>` : "")(sessHeadline(w, c)) : ""}</b><span class="st ${done ? "ok" : some ? "part" : ""}">${done ? "Done" : some ? "Started" : isT ? "Today" : ""}</span></a>`
              : `<div class="dayrow rest ${isT ? "today" : ""}"><span class="dd">${esc(fmtDate(dt)).replace(" ", "<br>")}</span><b>Rest</b><span class="st"></span></div>`;
    }
    h += `</div></section>`;
  } else if (sub === "program") {
    /* D22 = DP1 (Kyle 16 Dec, phone and PC): every day folds, today starts open, no trend line. Each exercise is 2 short lines on the
       phone (sets x reps and RIR; last time and next target) so an 8-exercise day fits one screen. The PC table adds muscles, rest and best e1RM. */
    const p0 = planFor(today0()), tc = codes.find(c => p0 && p0.code === c && p0.week === w), lib = libList();
    if (codes.length) h += `<div class="pgtools"><span class="sub"><b>Week ${w === 0 ? "Intro" : w}</b> · ${codes.length} training days · ${codes.reduce((a, c) => a + dayRows(w, c).reduce((q, x) => q + (x.sets || 0), 0), 0)} sets planned</span><button type="button" class="chip" data-pgall="open">Open all</button><button type="button" class="chip" data-pgall="shut">Close all</button><button type="button" class="chip" data-pgall="today">Open today only</button></div>`;
    for (const c of codes) {
      const rs = dayRows(w, c), key = w + "|" + c, isT = c === tc, shut = pgOpen.has(key) ? false : pgShutS.has(key) ? true : !(isT || (!tc && c === codes[0]));
      const sets = rs.reduce((a, x) => a + (x.sets || 0), 0), mins = Math.round((8 + rs.reduce((a, x) => a + (x.sets || 0) * (restSec((prog[x.plain] || {}).rest) / 60 + 0.75), 0)) / 5) * 5;
      const musOf = x => { const e = lib.find(v => v.name === x.plain); return (e ? Object.keys(PB_GROUPS).filter(g => pbGcred(e.cred, g) >= 1) : [guessGroup(x.plain || x.name || "")]).filter(Boolean); };
      const dmus = [...new Set(rs.flatMap(musOf))], done = rs.length && rs.every(x => loggedSets(x) >= x.sets), some = rs.some(loggedSets);
      h += `<section class="card pgday${isT ? " today" : ""}${shut ? " shut" : ""}" data-pg="${esc(key)}"><div class="pghead" data-pgtog="${esc(key)}" role="button" tabindex="0" aria-expanded="${!shut}"><span class="pgwd">${w === 0 ? INTRO[c][0] : wdName(c)}</span><h2>${esc(nameOf(c))}</h2><span class="pgsum">${rs.length} exercises · ${sets} sets · about ${mins} min</span><span class="pgmus">${dmus.map(m => `<i>${esc(m)}</i>`).join("")}</span><span class="pgst ${done ? "ok" : isT ? "now" : ""}">${done ? "Done" : some ? "Started" : isT ? "Today" : "Planned"}</span></div>
        <table class="t pgt"><tr><th>Exercise</th><th class="w">Muscles</th><th>Sets × reps</th><th class="w">RIR</th><th class="w">Rest</th><th>Last time</th><th class="w">Best e1RM</th><th>Next target</th><th></th></tr>
        ${rs.map(x => { const q = prevDone(x), co = (() => { try { return coach(x); } catch (_) { return null; } })(), hs = sessionsOf(x).slice(0, 3), bw = bwAt(dIndexOf(x)), best = Math.max(0, ...hs.map(y => sessE1(y, { bw: false }, bw).e1 || 0));
          const last = q && num(q.load) != null ? fmtKg(num(q.load)) + " kg × " + q.s.filter(z => z.reps !== "").map(z => esc(z.reps)).join(", ") : "–", nx = co && !co.none && co.load != null ? fmtKg(co.load) + " kg × " + co.reps : "–";
          return `<tr><td class="pn"><button type="button" class="linkbtn" data-hist="${esc(x.plain)}">${esc(nice(x.plain))}</button></td><td class="w">${esc(musOf(x).join(", "))}</td><td class="sr">${x.sets} × ${esc(x.reps)}<span class="rirp"> · RIR ${esc(x.rir).replace(", last set F", " · F")}</span></td><td class="w">${esc(x.rir).replace(", last set F", " · F")}</td><td class="w">${esc((prog[x.plain] || {}).rest || "")}</td><td class="plst"><span class="lbl">Last </span>${last}</td><td class="w">${best ? fmtKg(Math.round(best * 2) / 2) + " kg" : "–"}</td><td class="px"><span class="lbl">Next </span>${nx}</td><td class="ed">${w > 0 && (D.prog || []).some(v => v && v[0] === c && v[16] === x.orig) ? `<button type="button" class="editbtn" data-pedit="${esc(c + "|" + x.orig)}" aria-label="Edit ${esc(nice(x.orig))}">Edit</button>` : ""}</td></tr>`; }).join("")}</table></section>`;
    }
    h += `<p class="hint" style="text-align:center">Tap Edit to change sets, reps, RIR, rest or the cue. Sets still follow your Sunday review.</p>`;
    h = `<button type="button" class="btn full" data-act="pled" style="margin-bottom:12px">Edit plan: days and exercises</button>` + h;
  } else if (sub === "ex") {
    h += exPageHTML(exPage);
  } else if (sub === "cardio") {
    h += viewCardio();
  } else {
    // every lift in the plan plus every lift swapped or added in the log, grouped by main muscle, closed by default
    // plus every exercise in your Library tab and the app's built-in list: lifts you use show their settings, the rest open on tap
    const used = new Set([...Object.keys(prog), ...rows.map(x => x.plain)].filter(Boolean)), lib = libList(), cat = catList();
    const names = [...new Set([...used, ...lib.map(e => e.name), ...cat.map(e => e.name)])].filter(Boolean).sort((a, b) => nice(a).localeCompare(nice(b), "en", { sensitivity: "base" }));
    const credOf = n => (lib.find(e => e.name === n) || cat.find(e => e.name === n) || catOf(n) || {}).cred || MUSC.map(() => 0);
    // one block per exercise (its settings, edit button and saved machines), so search shows or hides the whole block
    const row = n => `<div class="mitem" data-mq="${esc(normQ(n))}"${machQ && !qHit(n, machQ) ? " hidden" : ""}>` + (used.has(n) || machRow(n) >= 0 ? machRowHTML(n) + libEdBtn(n) + variantsOf(n).map(v => machRowHTML(n + VSEP + v.name)).join("")
      : `<details class="mrow mlite" data-mname="${esc(normQ(n))}" data-lite="${esc(n)}"><summary><b>${esc(nice(n))}</b><span class="sub">${esc(credText(credOf(n)))}</span></summary></details>`) + `</div>`;
    const grpOf = n => (FGRP.find(([g]) => inGrp(credOf(n), g) && credOf(n).some(Boolean)) || ["Other"])[0];
    const open = ls.get("gl.machOpen", {});
    h += `<section class="card"><h2>Exercises</h2><p class="sub">${names.length} exercises. The ones you use show their machine settings. Tap any other one to set it up.</p><input id="machSearch" type="search" class="search" placeholder="Search exercises" autocomplete="off" value="${esc(machQ)}">
      ${[...FGRP.map(f => f[0]).sort((a, b) => a.localeCompare(b)), "Other"].map(g => { const ns = names.filter(n => grpOf(n) === g), hits = machQ ? ns.filter(n => qHit(n, machQ)).length : ns.length; return ns.length ? `<details class="mgrp" data-mg="${esc(g)}" ${(machQ ? hits : open[g]) ? "open" : ""}${hits ? "" : " hidden"}><summary><b>${esc(g)}</b><span class="sub">${ns.length}</span></summary>${ns.map(row).join("")}</details>` : ""; }).join("")}</section>`;
  }
  $("view").innerHTML = h;
}
document.addEventListener("toggle", ev => { const d = ev.target; if (!d.matches || !d.matches(".mlite") || !d.open || d.dataset.filled) return; d.dataset.filled = 1; d.insertAdjacentHTML("beforeend", machRowHTML(d.dataset.lite) + libEdBtn(d.dataset.lite)); }, true);
const libEdBtn = n => libRowOf(n) >= 0 ? `<button type="button" class="linkbtn libedbtn" data-libedit="${esc(n)}">Edit name and muscles</button>` : "";
function machRowHTML(n) {
  const p = prog[n] || {}, base = baseOf(n), isV = base !== n;
  const li = libRowOf(base), ta = li >= 0 && String(D.lib[li][20] || "") === "TA";
  const mp = machOf(n), mi = machRow(n), raw = (D.mach || [])[mi] || [], T = tagsOf(n), has = (...z) => z.some(t => T.includes(t));
  const stack = has("pin", "cable"), plates = has("plate", "smith", "bar");
  // only the fields that can apply to how this lift is done (a barbell bench has no pulley or torque arm). No sled / start kg field:
  // the sled is not counted in the load (1.36.0); a scale reading (Measure) is the only thing that adds a start weight
  const f = [
    stack && `<label>Pulley<select data-pf="1">${[["1", "1:1"], ["0.5", "2:1"], ["0.333", "3:1"], ["0.25", "4:1"]].map(([v, l]) => `<option value="${v}" ${String(mp.ratio) === v ? "selected" : ""}>${l}</option>`).join("")}${[1, 0.5, 0.333, 0.25].includes(mp.ratio) ? "" : `<option value="${mp.ratio}" selected>× ${mp.ratio} measured</option>`}</select></label>`,
    stack && `<label>Unit<select data-pf="9">${UNITS.map(([v, l]) => `<option value="${v}" ${(mp.unit || "kg") === v ? "selected" : ""}>${v === "num" ? "Number" : v === "pin" ? "Pin" : l}</option>`).join("")}</select></label>`,
    !has("bw", "band") || stack || plates || has("free") ? `<label>Step<input inputmode="decimal" data-pf="3" value="${esc(raw[3] ?? "")}" placeholder="${has("free") ? "2" : "2.5"}"></label>` : "",
    plates && `<label>${has("bar") ? "Bar kg" : "Empty kg"}<input inputmode="decimal" data-pf="4" value="${esc(raw[4] ?? "")}" placeholder="${has("bar") ? "20" : "0"}"></label>`,
    isV && `<label>Gym<input type="text" data-pf="11" value="${esc(raw[11] ?? "")}" placeholder="optional"></label>`].filter(Boolean).join("");
  return `<div class="mrow" data-mname="${esc(normQ(n))}"><b>${esc(isV ? nice(base) + " · " + n.slice(base.length + VSEP.length) : nice(n))}</b>${isV ? `<p class="sub">Saved machine. Its own settings and coach history.</p>` : prog[n] ? `<input type="text" class="txt" data-mach="${esc(n)}" value="${esc(p.machine || "")}" placeholder="Machine, seat, settings">` : `<p class="sub">Swapped in. Seat and pin notes go in the card's Notes.</p>`}
    <div class="chips sm eqtags" data-eqkey="${esc(n)}">${EQTAGS.map(([t, l]) => `<button type="button" data-mtag="${t}" class="${T.includes(t) ? "on" : ""}" aria-pressed="${T.includes(t)}">${l}</button>`).join("")}</div>
    <div class="mprof" data-prof="${esc(n)}">${f}</div>
    ${has("plate") && !has("uni") ? sidesPick(n, "data-meach") : ""}
    ${!isV && isAdmin() ? `<input type="url" class="txt" data-pf="5" data-profurl="${esc(n)}" value="${esc(mp.demo)}" placeholder="Demo video link (YouTube)">` : ""}${!isV && has("plate") ? `<button type="button" class="tatog ${ta ? "on" : ""}" data-taplain="${esc(n)}" role="switch" aria-checked="${ta}"><span class="trk"><i></i></span>Torque arm</button>` : ""}
    ${stack ? `<div class="calrow"><span>${mp.cal === "scale" ? `Measured: stack × ${mp.ratio}${mp.start ? (mp.start > 0 ? " + " : " − ") + fmtKg(Math.abs(mp.start)) + " kg" : ""} at the handles` : "Not measured. The strength score uses the number on the stack."}</span><button type="button" class="btn alt" data-cal="${esc(n)}">${mp.cal === "scale" ? "Measure again" : "Measure"}</button></div>` : ""}</div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-mtag],[data-meach]"); if (!b) return;
  if (b.dataset.meach) { const k = b.dataset.meach, mp0 = minPlate(k); saveMach(k, { 8: b.dataset.v }); if (mp0) saveMach(k, { 3: plateStep(k, mp0) }); }
  else setTag(b.closest("[data-eqkey]").dataset.eqkey, b.dataset.mtag);
  const row = b.closest(".mrow"), n = b.dataset.meach || b.closest("[data-eqkey]").dataset.eqkey; if (row) row.outerHTML = machRowHTML(n);
});
document.addEventListener("toggle", ev => { const d = ev.target; if (!d.matches || !d.matches(".eqbox")) return; const c = d.closest(".card[data-i]"); const x = c && rows[+c.dataset.i]; if (x) d.open ? eqOpen.add(x.plain) : eqOpen.delete(x.plain); }, true);
// search: whole exercise blocks only (a group never shows lifts that do not match), and the words stay after the page redraws
let machQ = "";
document.addEventListener("input", ev => { if (ev.target.id !== "machSearch") return; const q = machQ = ev.target.value.trim() ? ev.target.value : "";
  document.querySelectorAll(".mgrp").forEach(d => { let any = 0; d.querySelectorAll(".mitem").forEach(r => { const hit = qHit(r.dataset.mq, q); r.hidden = !hit; any += hit; }); d.hidden = !any; d.open = q ? !!any : !!ls.get("gl.machOpen", {})[d.dataset.mg]; }); });
document.addEventListener("toggle", ev => { const d = ev.target; if (!d.matches || !d.matches(".mgrp") || $("machSearch")?.value) return; const o = ls.get("gl.machOpen", {}); o[d.dataset.mg] = d.open; ls.set("gl.machOpen", o); }, true);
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
document.addEventListener("click", async ev => {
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
});
/* rename everywhere the app keys on the name: Library A (+ credit), Machines A, Log AA and the planned name in Log C,
   Program D (keeps its tags) and Q. One batch, so the sheet never holds half a rename. */
async function renameLift(from, to, cred) {
  const data = [], rep = v => String(v || "").replace(from, to);
  const li = libRowOf(from); if (li >= 0) { const v = D.lib[li]; v[0] = to; libCredSet(v, cred); data.push({ range: `Library!A${LIB0 + li}`, values: [[textSafe(to)]] }, ...libCredRanges(LIB0 + li, cred)); }
  if (to !== from) {
    const mi = machRow(from); if (mi >= 0) { D.mach[mi][0] = to; data.push({ range: `Machines!A${mi + 2}`, values: [[textSafe(to)]] }); }
    (D.log || []).forEach((v, k) => { if (!v) return; const r = k + 5;
      if (v[26] === from) { v[26] = to; data.push({ range: `Log!AA${r}`, values: [[textSafe(to)]] }); }
      if (stripTags(v[2]) === from) { v[2] = rep(v[2]); data.push({ range: `Log!C${r}`, values: [[textSafe(v[2])]] }); } });
    (D.prog || []).forEach((v, k) => { if (!v) return; const r = k + 5;
      if (v[16] === from) { v[16] = to; data.push({ range: `Program!Q${r}`, values: [[textSafe(to)]] }); if (stripTags(v[3]) === from) { v[3] = rep(v[3]); data.push({ range: `Program!D${r}`, values: [[textSafe(v[3])]] }); } } });
  }
  ls.set("gl.cache", D); digest();
  if (data.length) await enqueue(data);
}
document.addEventListener("input", ev => { if (ev.target.id === "libSearch") $("libList").innerHTML = libHTML(ev.target.value); });
document.addEventListener("change", ev => { if (ev.target.dataset?.act !== "issueother") return; settings.issueOther = Object.assign(issOther(), { [ev.target.dataset.k]: ev.target.value.trim() }); saveSettings(); });
document.addEventListener("change", ev => {
  const el = ev.target; const pn = el.closest("[data-prof]")?.dataset.prof || el.dataset.profurl; if (!pn || el.dataset.pf == null) return;
  let i = machRow(pn); D.mach = D.mach || [];
  if (i < 0) { i = D.mach.findIndex(v => !v || !v[0]); if (i < 0) i = D.mach.length; D.mach[i] = [pn, 1, "", "", "", "", ""]; }
  const row = D.mach[i]; while (row.length < 12) row.push(""); row[+el.dataset.pf] = el.value.trim(); if (el.dataset.pf === "1" && [1, 0.5, 0.333, 0.25].includes(+el.value)) row[7] = ""; ls.set("gl.cache", D);
  enqueue([{ range: `Machines!A${i + 2}:L${i + 2}`, values: [row.slice(0, 12).map(v => textSafe(String(v ?? "")))] }]);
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
/* BS85 bests per gym (Kyle 17 Dec 22:11 ✅): a session's gym = the gym of its machine variant if it has one, else the
   day's "gym:" mark, else the main gym. Records can be filtered to one gym; the bests are then worked out from that gym's
   sessions only. Machine variants already keep their own bests. */
let recGym = "";
function rowGym(y) {
  const v = y.vr && variantsOf(y.plain).find(v => v.name === y.vr); if (v && v.gym) return v.gym;
  const i = sessIdx(y.week, y.day), m = i >= 0 ? ((ls.get("gl.marks", {}) || {})[dayKey(i)] || {}) : {}; return m.gym || settings.gymMain || "";
}
/* BS86 session headlines (Kyle 17 Dec 22:11 ✅): each logged session in the plan list gets its biggest true fact as a
   plain sentence: a new best if there was one (the heaviest), else the heaviest set by estimated 1RM. */
function sessHeadline(w, c) {
  const rs = dayRows(w, c).filter(loggedSets); if (!rs.length) return "";
  const top = y => y.s.filter(z => z.reps !== "").reduce((a, z) => { const L = sLoad(y, z) || 0, e = (trueLoad(y, L) || 0) * (1 + +z.reps / 30); return !a || e > a.e ? { L, r: +z.reps, e } : a; }, null);
  const best = rs.filter(isPR).map(y => ({ y, t: top(y) })).filter(o => o.t && o.t.L).sort((a, b) => b.t.e - a.t.e)[0];
  if (best) return `${nice(shortName(best.y))} ${fmtL(mk(best.y), best.t.L)} × ${best.t.r}, a new best.`;
  const any = rs.map(y => ({ y, t: top(y) })).filter(o => o.t && o.t.L).sort((a, b) => b.t.e - a.t.e)[0];
  return any ? `Top set: ${nice(shortName(any.y))} ${fmtL(mk(any.y), any.t.L)} × ${any.t.r}.` : "";
}
function records(gymId) {
  // every logged session, newest first, with what it achieved
  const out = [], byEx = {};
  const sess = vrows().filter(y => loggedSets(y) && num(y.load) != null && (!gymId || rowGym(y) === gymId)).sort((a, b) => tkey(a) - tkey(b));
  for (const y of sess) {
    const c = capOf(y, rirT(y.rir)).cap, hist = byEx[keyOf(y) + "|" + vk(y)] || [], tags = lifeTags(y);
    const best = hist.length ? Math.max(...hist.map(h => h.c)) : null;
    const top = y.s.filter(z => z.reps !== "").reduce((a, z) => { const w = sLoad(y, z) || 0; return !a || w > a.w || (w === a.w && +z.reps > a.r) ? { w, r: +z.reps } : a; }, null);
    if (best != null && c > best * 1.005) out.push({ y, kind: "best", label: "New best", tags, top });
    else if (best != null && tags.length) {
      for (const [k, l] of tags) {
        const same = hist.filter(h => h.tags.some(t => t[0] === k));
        if ((!same.length || c > Math.max(...same.map(h => h.c))) && c >= best * 0.95) { out.push({ y, kind: k, label: "Best on " + l.toLowerCase().replace(/^slept /, "") , tags, top }); break; }
      }
    }
    hist.push({ c, tags }); byEx[keyOf(y) + "|" + vk(y)] = hist;
  }
  return out.reverse();
}
/* ===== Records card (Kyle 16 Dec 20:27: 300+ records must not be one long list; F4 = A): the 3 newest records, then one row
   per exercise (best set, last record, count) in a fold per muscle, with a search box. */
const recWhen = r => r.y.arch ? `Block ${r.y.arch} · ${r.y.bw === 0 ? "intro" : "week " + r.y.bw}` : r.y.week === 0 ? "Intro" : "Week " + r.y.week;
const recTop = r => r.top ? fmtKg(r.top.w) + " kg × " + r.top.r : "";
const recName = r => nice(keyOf(r.y)) + (vk(r.y) ? " @ " + vk(r.y) : "");
const recGroup = r => ({ Legs: "Adductors" })[exInfo(r.y).group] || exInfo(r.y).group || "Other";
const recQ = s => esc(String(s).toLowerCase());
const recBtn = r => `<button type="button" data-hist="${esc(keyOf(r.y))}"><b>${esc(recName(r))}</b><span><em class="rk rk-${r.kind}">${esc(r.label)}</em> ${recWhen(r)} · ${recTop(r)}${r.tags.length && r.kind === "best" ? " · " + r.tags.map(t => t[1]).join(", ") : ""}</span></button>`;
const REC_GORD = ["Chest", "Back", "Shoulders", "Arms", "Quads", "Hamstrings", "Glutes", "Adductors", "Calves", "Abs", "Other"];
function recByEx(recs) {   // one row per exercise (and variant): its newest record, its best top set, how many records
  const m = new Map();
  for (const r of recs) { const k = keyOf(r.y) + "|" + vk(r.y); const e = m.get(k) || { r, n: 0, hard: 0, top: null }; e.n++; if (r.kind !== "best") e.hard++; if (r.top && (!e.top || r.top.w > e.top.w || (r.top.w === e.top.w && r.top.r > e.top.r))) e.top = r.top; m.set(k, e); }
  return [...m.values()];
}
const recExBtn = e => `<button type="button" data-hist="${esc(keyOf(e.r.y))}" data-q="${recQ(recName(e.r))}"><b>${esc(recName(e.r))}</b><span>Best set ${e.top ? fmtKg(e.top.w) + " kg × " + e.top.r : "–"} · last record ${recWhen(e.r).toLowerCase()} · ${e.n} record${e.n === 1 ? "" : "s"}${e.hard ? ` (${e.hard} on a hard day)` : ""}</span></button>`;
function recFolds(recs) {
  const by = {}; for (const e of recByEx(recs)) (by[recGroup(e.r)] = by[recGroup(e.r)] || []).push(e);
  return REC_GORD.filter(g => by[g]).map(g => { const es = by[g].sort((a, b) => recName(a.r).localeCompare(recName(b.r))), n = es.reduce((a, e) => a + e.n, 0);
    return `<details class="recgrp"><summary><b>${esc(g)}</b><span class="sub">${es.length} exercise${es.length === 1 ? "" : "s"} · ${n} record${n === 1 ? "" : "s"}</span></summary><div class="plist">${es.map(recExBtn).join("")}</div></details>`; }).join("");
}
const recSearch = id => `<input type="search" class="search recq" data-recq="${id}" placeholder="Find an exercise" autocomplete="off" enterkeyhint="search" aria-label="Find an exercise">`;
const recIntro = (recs) => { const ex = recByEx(recs).length; return `<p class="sub">${recs.length} record${recs.length === 1 ? "" : "s"} on ${ex} exercise${ex === 1 ? "" : "s"}. A record is a new best, or a best on a hard day (low sleep, red recovery, a deficit, a comeback).</p>`; };
function recCard() {
  if (recGym && !gymBy(recGym)) recGym = "";
  const recs = records(recGym), gc = gyms().length > 1 ? `<div class="chips sm recgyms" role="group" aria-label="Gym">${[["", "All gyms"], ...gyms().map(g => [g.id, g.name])].map(([v, l]) => `<button type="button" data-act="recgym" data-v="${esc(v)}" class="${recGym === v ? "on" : ""}">${esc(l)}</button>`).join("")}</div>` : "";
  if (!recs.length) return `<section class="card"><h2>Records</h2>${gc}<p class="sub">No records yet${recGym ? " at this gym" : ""}.</p></section>`;
  return `<section class="card recs" id="reca"><h2>Records</h2>${gc}${recIntro(recs)}<h3>Newest</h3><div class="plist">${recs.slice(0, 3).map(recBtn).join("")}</div><h3>By muscle</h3>${recSearch("reca")}<p class="sub recn"></p>${recFolds(recs)}</section>`;
}
function recFilter(card) {   // hide exercises that do not match the search; open folds that hold a hit
  const q = (card.querySelector("[data-recq]")?.value || "").trim().toLowerCase();
  let n = 0;
  for (const d of card.querySelectorAll("details.recgrp")) {
    let m = 0;
    for (const b of d.querySelectorAll("[data-q]")) { const ok = !q || b.dataset.q.includes(q); b.hidden = !ok; if (ok) m++; }
    d.hidden = !m; n += m; d.open = !!(q && m);
  }
  const t = card.querySelector(".recn"); if (t) t.textContent = q ? `${n} exercise${n === 1 ? "" : "s"} found.` : "";
}
document.addEventListener("input", ev => { const id = ev.target.dataset && ev.target.dataset.recq; if (id && $(id)) recFilter($(id)); });
const illDay = i => { const t = isoDay(dateForIndex(i)), il = settings.ill; return !!(il && t >= il.from && (!il.better || t <= il.better)) || (settings.illLog || []).some(e => t >= e[0] && t <= e[1]); };
function streaks() {
  const t = today0(); let train = 0, check = 0;
  // training streak: planned sessions done in a row (rest days skip), counting back from the last planned day before or on today
  for (let i = Math.min(D.daily.length - 1, dailyIndexFor(t)); i >= 0; i--) {
    const p = planFor(dateForIndex(i)); if (!p || !p.code) continue;
    const done = dayRows(p.week, p.code).some(loggedSets);
    if (done) train++; else if (dateForIndex(i).getTime() === t.getTime() || illDay(i)) continue; else break;   // a day the person said they were ill does not break the streak
  }
  for (let i = Math.min(D.daily.length - 1, dailyIndexFor(t)); i >= 0; i--) {
    if (dval(i, "I") !== "") check++; else if (dateForIndex(i).getTime() === t.getTime()) continue; else break;
  }
  return { train, check };
}
/* unlock pop-up: a badge earned since the last check shows for a few seconds. The first check on a phone only
   records what is already earned, so old badges never pop up. */
const BADGE_VER = 7;   // raise when badges are added, so ones already earned from old logs are recorded without a pop-up
let bdQueue = [];
function badgeCheck() {
  if (!D || !rows.length) return;
  // 1.123.0 (Kyle 16 Dec): strength scores were re-tuned, so Strength badges earned from the old scores are cleared once
  if (ls.get("gl.badgeVer", 0) < 5) { const strip = n => !/^(First muscle|Overall) /.test(n); ls.set("gl.badgesSeen", (ls.get("gl.badgesSeen", null) || []).filter(strip));
    ls.set("gl.badgesNew", (ls.get("gl.badgesNew", []) || []).filter(strip)); const w = ls.get("gl.badgeWhen", {}) || {}; Object.keys(w).forEach(n => { if (!strip(n)) delete w[n]; }); ls.set("gl.badgeWhen", w); }
  // 1.135.0 (Kyle 16 Dec 23:57-23:58): badges were kept from estimates and from the wrong lifts (pendulum squat, dip machine). All badges are
  // worked out again once under the strict rules; one that is no longer earned is taken away, with no pop-up for the rest.
  if (ls.get("gl.badgeVer", 0) < 6 && ls.get("gl.badgesSeen", null)) { ls.set("gl.badgesSeen", []); const ok = new Set(badges().filter(b => b[2]).map(b => b[1]));
    ls.set("gl.badgesNew", (ls.get("gl.badgesNew", []) || []).filter(n => ok.has(n))); const w = ls.get("gl.badgeWhen", {}) || {}; Object.keys(w).forEach(n => { if (!ok.has(n)) delete w[n]; }); ls.set("gl.badgeWhen", w); }
  const key = "gl.badgesSeen", seen = ls.get(key, null), now = badges().filter(b => b[2]).map(b => b[1]), newVer = ls.get("gl.badgeVer", 0) !== BADGE_VER;
  ls.set(key, [...new Set([...(seen || []), ...now])]); ls.set("gl.badgeVer", BADGE_VER); if (!seen || newVer) return;
  const fresh = now.filter(n => !seen.includes(n)); if (!fresh.length) return;
  const when = ls.get("gl.badgeWhen", {}) || {}; fresh.forEach(n => { when[n] = isoDay(today0()); }); ls.set("gl.badgeWhen", when);
  ls.set("gl.badgesNew", [...new Set([...ls.get("gl.badgesNew", []), ...fresh])].slice(-30));   // these show a NEW tag on Progress until tapped
  const idle = !bdQueue.length; bdQueue.push(...fresh); if (idle) badgeShow();
}
/* a badge that is new shows a NEW tag on Progress until it is tapped (no shake, no chest: Kyle 16 Dec) */
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-bnew]"); if (!b) return;
  ls.set("gl.badgesNew", (ls.get("gl.badgesNew", []) || []).filter(n => n !== b.dataset.bnew));
  b.classList.remove("bnew"); b.removeAttribute("data-bnew"); b.removeAttribute("role"); b.removeAttribute("tabindex"); b.removeAttribute("aria-label");
  if (b.querySelector(".bb")) { b.setAttribute("data-bflip", ""); b.setAttribute("role", "button"); b.setAttribute("tabindex", "0"); }
  haptic("ok"); celebrate(b, 16);
});
/* BD5: each badge family has a metal level from the share of its badges you hold: Bronze, Silver, Gold, then Prism for all.
   The level name spins once the first time it is shown higher. */
const BD_LV = [["", 0], ["Bronze", 0.01], ["Silver", 0.4], ["Gold", 0.75], ["Prism", 1]];
function bdLevel(f, fb) {
  const share = fb.filter(b => b[2]).length / fb.length; let k = 0; BD_LV.forEach(([, t], i) => { if (share >= t && t > 0) k = i; });
  const seen = ls.get("gl.bdLv", {}) || {}, up = k > (seen[f] || 0) && f in seen; if (seen[f] !== k) { seen[f] = k; ls.set("gl.bdLv", seen); }
  return { k, n: BD_LV[k][0], up };
}
/* BD8: tap a badge and it flips to show how it is earned: the rule, your number, and the day (for badges earned from 1.107 on) */
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-bflip]"); if (!b) return;
  const go = () => { b.classList.toggle("flip"); haptic("tap"); };
  if (reduceMotion || !b.animate) return go();
  b.animate([{ transform: "none" }, { transform: "rotateX(90deg)" }], { duration: 140, easing: "ease-in" }).onfinish = () => { go(); b.animate([{ transform: "rotateX(-90deg)" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.3,1.4,.5,1)" }); };
});
// one pop-up at a time, 3 s each; more than 3 waiting become one "and N more"
function badgeShow() {
  if (!bdQueue.length) return;
  let el = $("bdtoast"); if (!el) { el = document.createElement("a"); el.id = "bdtoast"; el.href = "#progress"; el.setAttribute("role", "status"); document.body.append(el); }
  const n = bdQueue.length > 3 ? bdQueue.length : 1, items = bdQueue.splice(0, n);
  el.innerHTML = `<i aria-hidden="true">★</i><span><b>${n > 1 ? n + " badges unlocked" : "Badge unlocked"}</b>${esc(n > 1 ? items.slice(0, 2).join(" · ") + " and " + (n - 2) + " more" : items[0])}</span>`;
  el.classList.add("on"); haptic && haptic("ok"); clearTimeout(el._t);
  el._t = setTimeout(() => { el.classList.remove("on"); setTimeout(badgeShow, 450); }, 3000);
}
/* Badges (1.31.0): only from real progress. [family, name, earned, rarity 0-5]. Rarity uses the game ladder: grey common,
   green uncommon, blue rare, purple epic, gold legendary, red mythic. Once earned, a badge stays earned (gl.badgesSeen). */
const RARITY = ["#A29D93", "#3CCB5A", "#3B8CFF", "#A45CFF", "#FFC23D", "#FF3B4E"], RARITY_N = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"];
function badges() {
  const done = rows.filter(loggedSets), sessions = new Set(done.map(x => x.week + "|" + x.day)).size, recs = records(), st = streaks();
  const bests = recs.filter(r => r.kind === "best").length, hard = rows.reduce((a, x) => a + (num(x.hard) || 0), 0);
  const fullW = w => ["D1","D2","D3","D4","D5","D6"].filter(d => dayRows(w, d).length).every(d => dayRows(w, d).every(x => loggedSets(x) > 0 && loggedSets(x) >= x.sets)) && dayRows(w, "D1").length > 0;
  let run = 0, bestRun = 0; for (let w = 1; w <= 9; w++) { run = fullW(w) ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
  const fullN = [1,2,3,4,5,6,7,8,9].filter(fullW).length;
  const S = done.length ? strength("best") : null, top = S ? Math.max(-1, ...S.groups.filter(g => g.score != null).map(g => tierOf(g.score).k)) : -1, ov = S && S.overall != null ? tierOf(S.overall).k : -1;
  // bodyweight ratios from a load actually lifted (Kyle 16 Dec 23:57: an estimate is not a lift): the heaviest set of 1+ reps on the
  // competition lift itself (same rule as the SBD page: no pendulum or hack squat, no machine or touch-and-go bench), against bodyweight that day
  const ratio = key => Math.max(0, ...done.filter(x => { const c = compOf(x.plain), vm = vMeta[keyOf(x)]; if (!c || c[0] !== key) return false; const paused = (vm && vm.code === "paused") || /competition|\bcomp\b/i.test(x.plain); return vm ? key === "bench" && paused : key !== "bench" || paused; })
    .flatMap(x => { const bw = bwAt(dIndexOf(x)); return bw ? x.s.filter(z => +z.reps >= 1).map(z => (trueLoad(x, sLoad(x, z)) || 0) / bw) : []; }));
  const pull = done.filter(x => /pull-?up|chin-?up/i.test(x.plain) && !/assist|band/i.test(x.plain)), pullMax = Math.max(0, ...pull.flatMap(x => x.s.map(z => +z.reps || 0)));
  const B = [];
  // [family, name, earned, rarity, progress 0-1, how: the rule and your number, shown on the back of the badge]
  const add = (f, list) => list.forEach(([n, ok, r, p, how]) => B.push([f, n, !!ok, r, ok ? 1 : Math.max(0, Math.min(1, +p || 0)), how || ""]));
  const of = (have, need, unit) => [have / need, `${unit}: ${(+have).toLocaleString("en-GB")} of ${(+need).toLocaleString("en-GB")}`];
  add("Sessions", [[1, 0], [10, 0], [25, 1], [50, 2], [100, 3], [250, 4], [500, 5]].map(([n, r]) => [n === 1 ? "First session" : n + " sessions", sessions >= n, r, ...of(sessions, n, "Sessions logged")]));
  add("Full weeks in a row", [[1, 0], [2, 1], [3, 2], [4, 3], [6, 4], [9, 5]].map(([n, r]) => [n === 1 ? "Full week" : n + " full weeks", bestRun >= n, r, ...of(bestRun, n, "Best run of weeks with every planned set")]));
  add("Check-in streak", [[3, 0], [7, 1], [30, 2], [60, 3], [100, 4], [365, 5]].map(([n, r]) => [n + "-day check-in streak", st.check >= n, r, ...of(st.check, n, "Check-in days in a row")]));
  add("New bests", [[1, 0], [10, 1], [25, 2], [50, 3], [100, 4], [250, 5]].map(([n, r]) => [n === 1 ? "First new best" : n + " new bests", bests >= n, r, ...of(bests, n, "New bests")]));
  add("Hard sets", [[50, 0], [100, 1], [500, 2], [1000, 3], [5000, 4], [10000, 5]].map(([n, r]) => [n.toLocaleString("en-GB") + " hard sets", hard >= n, r, ...of(Math.round(hard), n, "Hard sets")]));
  add("Strength", [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5]].map(([k, r]) => ["First muscle " + TIERS[k][0], top >= k, r, k ? Math.max(0, top) / k : +(top >= 0), "Best muscle now: " + (top >= 0 ? TIERS[top][0] : "no score yet")]).concat([[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5]].map(([k, r]) => ["Overall " + TIERS[k][0], fullN >= 1 && ov >= k, r, fullN >= 1 ? (k ? Math.max(0, ov) / k : +(ov >= 0)) : 0, fullN >= 1 ? "Overall now: " + (ov >= 0 ? TIERS[ov][0] : "no score yet") : "Overall badges start after your first full week of sessions"])));
  const lifeN = recs.filter(r => r.kind !== "best").length;
  add("Blocks", [...[[1, 0], [3, 1], [5, 2], [10, 3], [20, 4], [40, 5]].map(([n, r]) => [n === 1 ? "Life-adjusted record" : n + " life-adjusted records", lifeN >= n, r, ...of(lifeN, n, "Bests on a hard day (low sleep, red recovery, a deficit or a comeback)")]), ["Deload done", dayRows(9, "D1").some(loggedSets), 2, 0, "Log the deload week"], ["Block finished", fullN === 9, 3, ...of(fullN, 9, "Full weeks in this block")]]);
  // BD6 new badges (Kyle's lab 2 picks). Dawn patrol is not built.
  const sess = [...new Set(done.map(x => dIndexOf(x)))].sort((a, b) => a - b), gap = Math.max(0, ...sess.slice(1).map((v, k) => v - sess[k]));
  const lenSets = done.filter(x => modsOf(x.name).some(m => m === "LP" || m === "SH")).length;
  const ssN = new Set(done.filter(x => /\(SS-[A-Z]\)/.test(x.name) && ssLive(x)).map(x => x.week + "|" + x.day + "|" + x.name.match(/\(SS-([A-Z])\)/)[1])).size;
  const topKg = Math.max(0, ...done.flatMap(x => x.s.filter(z => z.reps !== "").map(z => sLoad(x, z) || 0)));
  // PX31 Night owl: the Daily tab holds the time of the last set of a session (BO), so a late session can be counted
  const lateN = (D.daily || []).filter(r => { const m = String((r && r[colIdx("BO")]) || "").match(/^(\d{1,2}):\d{2}/); return m && (+m[1] >= 22 || +m[1] < 4); }).length;
  add("Milestones", [["Night owl", lateN >= 1, 1, 0, "Log the last set of a session at 22:00 or later. Late sessions so far: " + lateN], ["Comeback", gap >= 14, 1, 0, "Train again after 14 or more days off. Longest gap so far: " + gap + " days"],
    ...[[5, 0], [10, 1], [20, 2], [40, 3], [75, 4], [100, 5]].map(([n, r]) => [n === 20 ? "Deep end" : "Deep end " + n, lenSets >= n, r, ...of(lenSets, n, "Lengthened finishers (partials or stretch holds)")]),
    ...[[5, 0], [10, 1], [25, 2], [50, 3], [100, 4], [200, 5]].map(([n, r]) => [n === 10 ? "Tag team" : "Tag team " + n, ssN >= n, r, ...of(ssN, n, "Supersets done")]),
    ...[[60, 0], [100, 1], [150, 2], [200, 3], [250, 4], [300, 5]].map(([n, r]) => ["First " + n + " kg lift", topKg >= n, r, ...of(Math.round(topKg), n, "Heaviest set, kg")])]);
  const rb = ratio("bench"), rs = ratio("squat"), rd = ratio("deadlift");
  // best reps in one set of a bodyweight move (assisted, banded, machine, knee and incline versions do not count)
  const repMax = re => Math.max(0, ...done.filter(x => re.test(x.plain) && !/assist|band|machine|seated|bench dip|knee|incline|kneel/i.test(x.plain)).flatMap(x => x.s.map(z => +z.reps || 0)));
  const bwr = (label, re, steps) => { const m = repMax(re); return steps.map(([n, r]) => [n === 1 ? "First " + label.replace(/s$/, "") : n + " " + label, m >= n, r, ...of(m, n, "Best " + label + " in a set")]); };
  add("Bodyweight", [...[[1, 0], [5, 1], [10, 2], [15, 3], [20, 4], [30, 5]].map(([n, r]) => [n === 1 ? "First pull-up" : n + " pull-ups", pullMax >= n, r, ...of(pullMax, n, "Best pull-ups in a set")]),
    ...bwr("push-ups", /push-?up|press-?up/i, [[10, 0], [20, 1], [30, 2], [50, 3], [75, 4], [100, 5]]),
    ...bwr("dips", /\bdips?\b/i, [[5, 0], [10, 1], [20, 2], [30, 3], [40, 4], [50, 5]]),
    ...bwr("inverted rows", /inverted row/i, [[5, 0], [10, 1], [15, 2], [20, 3], [25, 4], [30, 5]]),
    ...bwr("pistol squats", /pistol/i, [[1, 0], [3, 1], [5, 2], [8, 3], [10, 4], [15, 5]]),
    ...bwr("muscle-ups", /muscle-?up/i, [[1, 0], [2, 1], [3, 2], [5, 3], [8, 4], [10, 5]]),
    ...bwr("hanging leg raises", /hanging (leg|knee) raise|toes[- ]to[- ]bar/i, [[5, 0], [10, 1], [15, 2], [20, 3], [25, 4], [30, 5]])]);
  // load lifted ÷ bodyweight; goals to aim for; top steps are flat numbers just under the best raw ratios on record (2026: bench 2.96x, squat 4.81x, deadlift 5.16x).
  add("Bench × bodyweight", [[1, 0], [1.25, 1], [1.5, 2], [1.75, 3], [2, 4], [2.5, 5]].map(([x, r]) => ["Bench " + x + "×", rb >= x, r, rb / x, "Heaviest paused bench lifted: " + rb.toFixed(2) + "× bodyweight"]));
  add("Squat × bodyweight", [[1.5, 0], [2, 1], [2.5, 2], [3, 3], [3.5, 4], [4, 4], [4.5, 5]].map(([x, r]) => ["Squat " + x + "×", rs >= x, r, rs / x, "Heaviest barbell back squat lifted: " + rs.toFixed(2) + "× bodyweight"]));
  add("Deadlift × bodyweight", [[2, 0], [2.5, 1], [3, 2], [3.5, 3], [4, 4], [4.5, 4], [5, 5]].map(([x, r]) => ["Deadlift " + x + "×", rd >= x, r, rd / x, "Heaviest barbell deadlift lifted: " + rd.toFixed(2) + "× bodyweight"]));
  const kept = ls.get("gl.badgesSeen", []) || []; B.forEach(b => { if (kept.includes(b[1])) b[2] = true; });
  return B;
}
function regionPlan(w) {
  // planned weekly sets per region = sum over the week's exercises of sets x credit
  const plan = Object.fromEntries(REGIONS.map(r => [r, 0]));
  for (const x of rows.filter(y => y.week === w)) { const e = (D.lib || []).find(v => v && v[0] === x.plain); if (!e) continue; REGIONS.forEach((r, k) => plan[r] += x.sets * (num(e[lcol(k)]) || 0)); }
  return plan;
}
/* ================= ME =================
   Grouped sections with a sticky search (the jump bar went in 1.18.0: all sections fit on about one screen when closed). Sections start closed; the open ones are kept on this phone.
   Search hides every row whose text (or data-k words) does not hold all the typed words. */
const ME_SECS = [["profile", "Profile"], ["targets", "Targets"], ["look", "Look and feel"], ["wear", "Wearable"], ["gyms", "Gyms"], ["access", "Accessibility"], ["demos", "Demos and coach"], ["import", "Import"], ["quick", "Shortcuts"], ["fields", "Check-in fields"], ["patch", "Patch Notes"], ["coachlog", "Coach changes"], ["practice", "Practice session"], ["sheetchk", "Sheet check"], ["app", "App and account"], ...(settings.sheetMode !== "own" ? [["friends", "Friends' feedback"]] : [])];
let meOpen = new Set(ls.get("gl.meOpen", [])), meSubDone = "", meQ = "", meOS = /android/i.test(navigator.userAgent) ? "android" : "iphone";
const meSec = (id, sub, body) => `<details class="sec msec" id="ms-${id}" data-ms="${id}"${meOpen.has(id) ? " open" : ""}><summary><div><h2>${(ME_SECS.find(x => x[0] === id) || [, id])[1]}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div><i class="chev" aria-hidden="true"></i></summary><div class="secbody">${body}</div></details>`;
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
/* BS89 "Patch Notes" (Kyle 18 Dec, decisions page A with a change: 'Call it "Patch Notes". Make it easy to understand
   and read. Only the important updates for the user; small fixes and backend need not be mentioned').
   Me > Patch Notes: newest first, grouped by day, one plain sentence or two per change. A dot shows until it is opened.
   Add a line here only for a change a user would notice. Coach rule changes stay in Me > Coach changes (GC16). */
const PATCH_NOTES = [   // [version, date, note]: newest first; one short sentence (Kyle 18 Dec: less text, clearer)
  ["1.182.0", "2026-12-18", "Coaches can open a lifter's shared sheet to view it without changing it."],
  ["1.181.0", "2026-12-18", "Me > Patch Notes lists what is new in the app."],
  ["1.180.0", "2026-12-18", "The week number on Today fills a ring as you finish this week's training days."],
  ["1.180.0", "2026-12-18", "When Google signs you out, a slim bar at the top lets you sign in again."],
  ["1.178.0", "2026-12-18", "Progress opens with this week's hard sets for each muscle group."],
  ["1.177.0", "2026-12-18", "The rest timer has +15 and -15 second buttons."],
  ["1.176.0", "2026-12-18", "The SBD page links to federation meet calendars."],
  ["1.175.0", "2026-12-18", "New badge: Night owl."],
  ["1.173.0", "2026-12-18", "Setup shows your progress as plates on a bar."],
  ["1.172.0", "2026-12-18", "If you skip the Sunday review, its suggestions apply on Monday at 04:00."],
  ["1.169.0", "2026-12-18", "Tap the chip on a coach line to see the research behind it."],
  ["1.168.0", "2026-12-18", "The Train tab shows when you will finish, from your own pace."],
  ["1.168.0", "2026-12-18", "Set a leave-by or gym closing time in Session tools to get a warning if you will run out of time."],
  ["1.167.0", "2026-12-18", "Sport and Mobility goals have their own weekly plan."],
  ["1.166.0", "2026-12-18", "A finished session you open again has a button back to the recap."],
  ["1.165.0", "2026-12-18", "The recap shows your start time, finish time and session length."],
  ["1.164.0", "2026-12-18", "Paste stats from Whoop or another app into Today with the \"Paste stats\" tile."],
  ["1.163.0", "2026-12-18", "You can start from an Excel file. The app makes a Google Sheet copy."],
  ["1.157.0", "2026-12-18", "The app opens faster when nothing has changed."],
  ["1.156.0", "2026-12-18", "A weekly backup of your sheet goes to \"Gym Nut backups\" in Google Drive."],
  ["1.155.0", "2026-12-18", "The app can only open the sheet you pick, nothing else in your Drive."],
  ["1.150.0", "2026-12-18", "Spotify is removed."],
  ["1.149.0", "2026-12-18", "Me > App and account can export or delete all your data."]
];
const patchNew = () => PATCH_NOTES.filter(n => verNum(n[0]) > verNum(ls.get("gl.patchSeen", "0"))).length;
function patchBody() {
  const days = []; for (const n of PATCH_NOTES) { const d = days[days.length - 1]; if (d && d[0] === n[1]) d[1].push(n); else days.push([n[1], [n]]); }
  const seen = verNum(ls.get("gl.patchSeen", "0"));
  return `<div class="pnotes" data-k="patch notes updates new changes what's new version">${days.map(([d, ns]) => `<div class="pnday"><h3>${esc(new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }))}</h3><ul>${ns.map(n => `<li${verNum(n[0]) > seen ? ` class="pnnew"` : ""}>${esc(n[2])}</li>`).join("")}</ul></div>`).join("")}</div>`;
}
function myCoachNotes() {
  const gs = settings.goals || [], has = t => t === "all" || gs.includes(t) || (t === "nutri" && settings.nutri === "auto") || (t === "cplan" && !!settings.cplan)
    || (t === "ready" && (() => { const i = dailyIndexFor(today0()); for (let k = i; k > i - 28 && k >= 0; k--) if (dval(k, "AZ") !== "") return true; return false; })());
  return COACH_NOTES.filter(n => n[2].some(has));
}
/* BS73 (Kyle 17 Dec 22:11 ✅): a guided practice session with light weights that saves nothing. Offered once, on first
   use ("Do you want a guided practice session?"), and again from Me > App and account. Steps tick as you do them. */
const PRAC_STEPS = [["log", "Log a set: type the reps and the reps in reserve, then tap ✓."], ["rest", "Start the rest timer, then tap Done on it."], ["swap", "Swap an exercise: tap Swap on a card and pick one."], ["fin", "Finish the session: tap Finish session on the last card, or Session tools."]];
let pracDone = new Set();
function startPractice() {
  const p = planFor(today0()), fb = p && p.code ? p : { week: 1, code: (weekCodes()[0] || "D1") };
  ls.set("gl.practiceAsked", 1); PRACTICE = true; PRAC.clear(); pracDone = new Set();
  week = fb.week; day = fb.code; curEx = 0; document.body.classList.add("practice"); location.hash = "#train"; render(); pracBar();
}
function endPractice() { PRACTICE = false; PRAC.clear(); document.body.classList.remove("practice"); location.hash = "#today"; location.reload(); }
function pracTick(k) { if (!PRACTICE || pracDone.has(k)) return; pracDone.add(k); pracBar(); }
function pracBar() {
  let el = $("pracbar"); if (!PRACTICE) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "pracbar"; document.body.append(el); }
  const all = PRAC_STEPS.every(([k]) => pracDone.has(k));
  el.innerHTML = `<div class="pbhead"><b>Practice session</b><span>Nothing is saved. Use light weights.</span><button type="button" class="btn alt" data-act="pracend">${all ? "Done, start for real" : "End practice"}</button></div><ol>${PRAC_STEPS.map(([k, t]) => `<li class="${pracDone.has(k) ? "ok" : ""}">${pracDone.has(k) ? "✓ " : ""}${esc(t)}</li>`).join("")}</ol>`;
}
/* BS97: when the privacy page changes, Today shows one quiet line until it is read or closed. A new user (not set up yet)
   reads the page at sign-in, so the line is only for people who were here before the change. */
const PRIVACY_AT = "2026-12-17", PRIVACY_WHAT = "Your settings are now also saved in your own sheet, feedback is kept for 12 months, and sign out ends the app's access at Google.";
const privacyLine = () => !ls.get("gl.onboarded") || ls.get("gl.privacySeen", "") >= PRIVACY_AT ? "" :
  `<div class="privline"><span>The privacy page changed on 17 December 2026. ${esc(PRIVACY_WHAT)}</span><a href="privacy.html" target="_blank" rel="noopener" data-act="privseen">Read it</a><button type="button" class="x" data-act="privseen" aria-label="Close">×</button></div>`;
const pracOffer = () => !featOn("practice") || PRACTICE || ls.get("gl.practiceAsked") || !ls.get("gl.onboarded") || (D?.log || []).some(r => (r[8] || "") !== "") ? "" :
  `<section class="card pracoffer"><h2>Do you want a guided practice session?</h2><p class="sub">It shows how to log a set, rest, swap and finish, with light weights. Nothing is saved to your sheet.</p><div class="ssbtns"><button type="button" class="btn" data-act="pracgo">Start practice</button><button type="button" class="btn alt" data-act="pracno">No thanks</button></div></section>`;
function viewMe() {
  // a link such as #me/wear opens its section once when you arrive; a later redraw (Refresh, weight saved) keeps what you opened
  if (ME_SECS.some(x => x[0] === subRoute) && meSubDone !== subRoute) { meSubDone = subRoute; if (!meOpen.has(subRoute)) { meOpen = new Set([subRoute]); ls.set("gl.meOpen", [subRoute]); } }
  const email = ls.get("gl.email", "");
  $("top").innerHTML = `${auroraHead()}<div class="wrap"><div class="tr"><div class="ttl"><h1>You</h1><div class="sub">${esc(settings.name || "")} · ${esc(email || "Signed in with Google")}</div></div><button type="button" class="iconbtn" data-act="meback" aria-label="Close">✕</button></div>
    <div class="msearch"><input id="meQ" type="search" class="txt" placeholder="Search settings" autocomplete="off" enterkeyhint="search" value="${esc(meQ)}" aria-label="Search settings"></div></div>`;
  const src = settings.source, wh = WEAR_HOW[src], hid = (settings.hideF || []).length, skin = (SKINS[settings.skin || "nut"] || ["Nut"])[0];
  let h = meSec("profile", esc(settings.name || "Name, body, goals"), `
    <div class="f" data-k="name"><label for="pName">Name</label><input id="pName" type="text" class="txt" data-set="name" value="${esc(settings.name)}"></div>
    <div class="f" data-k="height tall"><label for="pH">Height<span class="u">cm</span></label><input id="pH" inputmode="numeric" data-set="height" value="${esc(settings.height)}"></div>
    <div class="f" data-k="age years old birthday"><label for="pAge">Age<span class="u">years</span></label><input id="pAge" inputmode="numeric" data-set="age" value="${esc(settings.age || "")}" placeholder="–"></div>
    <div class="f" data-k="bodyweight weight scale"><label for="pW">Weight today<span class="u">kg · goes in today's log</span></label><input id="pW" inputmode="decimal" data-act="bwnow" value="${esc(todayWeight())}" placeholder="${esc(bwNow() || "–")}"></div>
    <div class="f" data-k="bodyweight weight average"><label>7-day average<span class="u">kg</span></label><div class="ro">${esc(bwNow() || tgt("Current bodyweight") || "–")}</div></div>
    ${profileRows()}
    <div class="f wide" data-k="coach strictness careful standard push reps in reserve effort how hard"><label>How hard the coach pushes<span class="u">Careful plans 1 more rep in reserve on every set. Push plans 1 fewer. Auto picks from your first goal: ${STRICT[strictAuto()][0]} now.</span></label>${chipsRow("strict", [["", "Auto"], ["careful", "Careful"], ["std", "Standard"], ["push", "Push"]], settings.strict || "")}</div>
    <div class="f wide" data-k="day ends midnight late night session after midnight"><label>Your training day ends at<span class="u">A set logged before this hour counts for the day before. Use it if you train late at night.</span></label>${chipsRow("dayEnd", [["", "Midnight"], ["1", "1 AM"], ["2", "2 AM"], ["3", "3 AM"], ["4", "4 AM"]], settings.dayEnd || "")}</div>`);
  const auto = settings.nutri === "auto", np = auto ? nutriApply() : null;
  h += meSec("targets", "Calories, macros, block start", `
    <div class="f wide" data-k="calories macros auto worked out manual"><label>Calories and macros<span class="u">${auto ? "Worked out from your body, activity, training and goals. Changes when they change." : "You set calories. Protein and fat follow your bodyweight."}</span></label>${chipsRow("nutri", [["auto", "Work them out for me"], ["", "I set them"]], auto ? "auto" : "")}</div>
    <div class="f wide" data-col="tcal" data-k="calories kcal diet"><label>Calories<span class="u">kcal a day · change when the advice says</span></label><div class="row"><button class="step" type="button" data-act="cal-" aria-label="Less">−</button><span class="ro" id="calV" style="flex:1">${esc(tgt("Calorie target, now") || "–")}</span><button class="step" type="button" data-act="cal+" aria-label="More">+</button></div><div class="fx">${esc(tgt("Calorie advice"))}</div></div>
    ${auto ? `<div class="f wide" data-k="fat share percent carbs more carbohydrate macros split"><label>Fat share<span class="u">Part of your calories from fat. Less fat means more carbs. 25% is the lowest the research supports.</span></label>${chipsRow("fatPct", [["", "Auto"], ["25", "25%"], ["30", "30%"], ["35", "35%"]], settings.fatPct || "")}</div>` : ""}
    <div class="g3" data-k="macros protein fat carbs carbohydrate"><div><span>Protein g</span><b>${esc(tgt("Protein target") || "–")}</b></div><div><span>Fat g</span><b>${esc(tgt("Fat target") || "–")}</b></div><div><span>Carbs g</span><b>${esc(tgt("Carbohydrate target") || "–")}</b></div></div>
    ${np ? how([`Resting burn ${np.rmr} kcal (${np.eq}${np.ageSet ? "" : ", age taken as 30 until you add it"}).`, `× ${np.act[3]} for ${np.act[1].toLowerCase()}, + ${np.train} kcal a day for training${np.cardio ? ` + ${np.cardio} kcal a day for the cardio you logged (28-day mean)` : ""} = maintenance about ${np.maint} kcal.`, (() => { const e = 0.15 * np.rmr * np.act[3], r = v => Math.round(v / 50) * 50; return `For one person the resting burn equations can be about 15% too high or too low. That puts your real maintenance between about ${r(np.maint - e)} and ${r(np.maint + e)} kcal.`; })(), `${np.mw ? "Maintenance week until " + settings.maintWk.to + ", then back to your goal" : NGOAL[np.goal]}${np.adj ? ` (${np.adj > 0 ? "+" : ""}${Math.round(np.adj * 100)}%)` : ""}${num(settings.kcalAdj) ? `, ${settings.kcalAdj > 0 ? "+" : ""}${settings.kcalAdj} kcal from your own changes` : ""}.`, `Protein ${np.pPer} g per kg${np.adj < 0 ? ", higher while losing fat to keep muscle" : ""}${np.heavy ? " (worked out from a BMI 27.5 weight, not your full weight)" : ""}. Fat ${np.fPer} g per kg. Carbs fill the rest.`, "This is a start point. From week 3 the advice above checks it against your weight trend."], "How it is worked out") : (auto ? `<p class="sub">Add your height and weight in Profile to work these out.</p>` : "")}
    <div class="f" data-k="caffeine coffee pre workout"><label>Caffeine before training<span class="u">mg</span></label><div class="ro">${esc(tgt("Caffeine dose") || "–")}</div></div>
    <div class="f" data-k="block date monday week start"><label for="pStart">Week 1 start<span class="u">A Monday. Move it if you miss days.</span></label><input id="pStart" type="date" data-act="start" value="${esc(tgt("Week 1 start"))}"></div>`);
  h += meSec("look", `${esc(skin)} · ${esc((settings.theme || "auto")[0].toUpperCase() + (settings.theme || "auto").slice(1))}`, `
    <div class="f wide" data-k="dark mode light mode night"><label>Light or dark<span class="u">Auto follows your phone.</span></label>${chipsRow("theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], settings.theme || "auto")}</div>
    ${themeRow()}${dskCan() ? `
    <div class="f wide" data-k="desktop website layout phone layout computer pc"><label>Layout on this computer<span class="u">Website uses the side bar and wide pages. Phone shows the app as it looks on a phone. This only changes this computer.</span></label><div class="chips eq" style="--n:2">${[["0", "Website"], ["1", "Phone"]].map(([v, l]) => `<button type="button" data-act="phonelay" data-v="${v}" class="${String(+!!ls.get("gl.phonelay", false)) === v ? "on" : ""}">${l}</button>`).join("")}</div></div>` : ""}`);
  h += meSec("access", accSub(), accRows());
  h += meSec("gyms", gyms().length ? gyms().length + (gyms().length === 1 ? " gym" : " gyms") + " · kept in your sheet" : "None yet", gymRows());
  h += meSec("wear", esc(src || "Not set"), `
    <div class="f wide" data-k="whoop garmin fitbit apple watch device tracker"><label>Your wearable${src === "None" ? `<span class="u">Recovery and sleep-stage fields are hidden on Today.</span>` : ""}</label><div class="chips" data-set="source">${WEAR_SRC.map(v => `<button type="button" data-v="${v}" class="${src === v ? "on" : ""}">${v}</button>`).join("")}</div></div>
    ${wh ? `<div class="f" data-k="import sync zip export ${esc(src)} sleep recovery"><label>Import ${esc(src)} data<span class="u">Fills ${esc(wh.fills)}. Keeps what you typed.</span></label><label class="btn alt">Choose zip<input id="whoopFile" type="file" accept=".zip,.csv,.json" hidden></label>
      <div class="fx">${how(wh.get, "How to get the zip")}</div><div class="fx" id="whoopStatus">${esc(whoopMsg)}</div></div>`
    : src && src !== "None" ? `<div class="f" data-k="import sync csv export file ${esc(src)} sleep hrv steps"><label>Import a data file<span class="u">Any CSV or zip export. The app finds the date, sleep, HRV, resting heart rate and steps columns. Keeps what you typed.</span></label><label class="btn alt">Choose file<input id="whoopFile" type="file" accept=".zip,.csv,.tsv,.txt,.json" hidden></label>
      <div class="fx" id="whoopStatus">${esc(whoopMsg)}</div></div>` : !src ? `<p class="fx mrow">Pick yours to see how to import its data.</p>` : ""}
    <div class="f" data-k="delete my data remove account erase gdpr"><label>Delete my Gym Nut data<span class="u">Downloads an export first, then deletes the tabs the app added to your sheet, ends the app's access to your Google account and clears this phone. Your training sheet stays in your Google Drive.</span></label><button type="button" class="btn alt" data-act="deleteall">Delete</button></div>
    <div class="f" data-k="export everything download all data zip backup strong hevy"><label>Export everything<span class="u">One zip file: your sets in the Strong CSV format (Hevy and others import it), your daily data, and every setting and note kept on this phone.</span></label><button type="button" class="btn alt" data-act="exportall">Export</button></div>
    <div class="f" data-k="export csv download daily data backup"><label>Export your daily data<span class="u">One CSV file, a row a day. It opens in any spreadsheet, and this app can read it back.</span></label><button type="button" class="btn alt" data-act="dailycsv">Download CSV</button></div>
    ${src && src !== "None" ? `<div class="f" data-k="new device changed wearable watch ring strap baseline normal"><label>New device?<span class="u">${settings.wearSince ? `Your HRV and resting heart rate normal starts again from ${esc(settings.wearSince)}. It takes about 3 weeks.` : "Devices measure in different ways. Tap this on the day you change, and your HRV and resting heart rate normal starts again."}</span></label>${settings.wearSince ? `<button type="button" class="btn alt" data-rec="wearnew" data-v="0">Undo</button>` : `<button type="button" class="btn alt" data-rec="wearnew" data-v="1">I changed my device today</button>`}</div>` : ""}`);
  h += meSec("demos", myRole() === "admin" ? "Admin" : myRole() === "coach" ? "Coach · " + esc(myOwner()) : coachCode(settings.coach) ? "Coach " + esc(coachCode(settings.coach)) : "Coach code", demoRows() + cvRow());
  h += meSec("import", "Came from another app?", histRow());
  h += friendFeedbackSec();
  h += meSec("quick", "Log a set from your home screen", quickRows());
  h += meSec("fields", hid ? hid + " hidden" : "All shown", `<div class="mrow" data-k="check-in check in daily fields hide show today complete"><h3>Day complete needs</h3><div class="chips eq" style="--n:2"><button type="button" data-act="daycore" data-v="0" class="${settings.dayCore ? "" : "on"}">Every field shown</button><button type="button" data-act="daycore" data-v="1" class="${settings.dayCore ? "on" : ""}">Core only</button></div><p class="sub">Core: session, weight, sleep, calories and protein. Turn off what you never track.</p><p class="sub">Fields with a note in brackets are extras. Track them if you like them: the coach does not use them, and an import still saves them when they are off.</p>${SECS.map(([k, title]) => `<h3>${title}</h3><div class="chips ftog">${F[k].filter(f => f.length > 1 && f[3] !== "ro" && f[3] !== "session").map(f => `<button type="button" data-act="fieldtog" data-col="${f[0]}" class="${hiddenF(f[0]) ? "" : "on"}" aria-pressed="${!hiddenF(f[0])}">${esc(f[1])}${EXTRA_F[f[0]] ? ` <small>(${esc(EXTRA_F[f[0]])})</small>` : ""}</button>`).join("")}</div>`).join("")}</div>`);
  { const nw = patchNew(); h += meSec("patch", nw ? `<span class="cndot" aria-hidden="true"></span>${nw} new` : "What changed in the app", patchBody()); }
  { const ns = myCoachNotes(), nw = ns.filter(n => verNum(n[0]) > verNum(ls.get("gl.notesSeen", "0"))).length;
    if (ns.length) h += meSec("coachlog", nw ? `<span class="cndot" aria-hidden="true"></span>${nw} new` : "Rule changes that touch your goals", `<p class="sub" data-k="coach changes rules notes">Changes to the coach rules that touch your goals or what you track. Other changes are left out.</p><div class="cnlist">${ns.map(n => `<div class="cn${verNum(n[0]) > verNum(ls.get("gl.notesSeen", "0")) ? " new" : ""}" data-k="coach changes ${esc(n[3])}"><b>${esc(n[0])} · ${esc(fmtDate(new Date(n[1] + "T00:00:00")))}</b><p>${esc(n[3])}</p></div>`).join("")}</div>`); }
  h += meSec("practice", "Learn the buttons with nothing saved", `<div class="f wide" data-k="practice session guided tutorial learn how to"><label>Practice session<span class="u">A guided session with light weights. Nothing goes to your sheet, and ending it puts everything back.</span></label><button type="button" class="btn alt full" data-act="pracgo">Start a practice session</button></div>`);
  if (featOn("sheetCheck")) h += meSec("sheetchk", hcRes ? (hcRes.bad.length ? `${hcRes.bad.length} problem${hcRes.bad.length > 1 ? "s" : ""} found` : "No problems found") : "Find moved or renamed columns", hcBody());
  h += meSec("app", `v${esc(CFG.version || "")} · ${queue.length ? queue.length + " waiting" : "all saved"}`, `
    ${!ls.get("gl.preview") ? `<div class="f" data-k="backup copy weekly drive restore version undo"><label>Weekly backup copy<span class="u">Once a week the app copies your sheet into the folder "Gym Nut backups" in your Google Drive. It keeps the newest 4 copies. <span id="bakLine">${bakLine()}</span></span></label><button type="button" class="btn alt" data-act="backupnow">Back up now</button></div>` : ""}
    <div class="f wide" data-k="google sheet spreadsheet id link"><label for="pSheet">Google Sheet ID<span class="u">The app reads and writes this sheet. <a href="https://docs.google.com/spreadsheets/d/${esc(settings.sheetId)}/edit" target="_blank" rel="noopener">Open it</a></span></label><input id="pSheet" type="text" class="txt" data-set="sheetId" value="${esc(settings.sheetId)}" style="font-size:16px"></div>
    <div class="f" data-k="data sync refresh reload saved offline"><label>Data<span class="u">${D?.at ? "Loaded " + new Date(D.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}${D?.chk > D?.at ? " · checked " + new Date(D.chk).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) + ", no change" : ""}${queue.length ? " · " + queue.length + " waiting" : " · all saved"}</span></label><button class="btn alt" type="button" data-act="reload">Reload</button></div>
    <div class="f" data-k="coach effort rir calibration failure"><label>Effort calibration<span class="u">${(b => b.n ? `${b.n} failure-set check${b.n > 1 ? "s" : ""}: your RIR runs ${b.bias >= 0 ? "+" : ""}${b.bias.toFixed(1)} reps` : "Learns from sets you take to failure")(rirBias())}</span></label><div class="ro" style="color:var(--mut)">${(b => b.n ? (b.bias >= 0 ? "+" : "") + b.bias.toFixed(1) : "–")(rirBias())}</div></div>
    <div class="f" data-k="intro onboarding questions setup"><label>Intro<span class="u">Ask the first-open questions again</span></label><button class="btn alt" type="button" data-act="intro">Replay</button></div>
    ${settings.sheetMode !== "own" && !ls.get("gl.preview") ? `<div class="f" data-k="preview new user friend test fresh start trial"><label>See it as a new user<span class="u">Sheet setup, onboarding and an empty log, as a friend sees them. Your log is put aside and comes back when you tap Exit.</span></label><button class="btn alt" type="button" data-act="pvstart">Preview</button></div>` : ""}
    <div class="f" data-k="version update cache new"><label>App version<span class="u">${esc(CFG.version || "")}</span></label><button class="btn alt" type="button" data-act="update">Update</button></div>
    <div class="f" data-k="google account log out logout sign out"><label>Google account<span class="u">${esc(email || "")}</span></label><button class="btn alt" type="button" data-act="signout">Sign out</button></div>
    ${settings.sheetMode === "own" && CFG.feedbackForm ? `<div class="f wide" data-k="error crash reports bug send"><label>Send error reports<span class="u">When the app hits an error, it sends the error text, the screen and the version to the app's maker. No sheet data and no name. At most 3 a day.</span></label>${chipsRow("errReports", [["", "Off"], ["1", "On"]], settings.errReports || "")}</div>` : ""}
    <div class="f" data-k="clear phone shared sold sign out delete"><label>Shared or sold phone<span class="u">Signs out and deletes your settings and data from this phone. Your sheet keeps everything.</span></label><button class="btn alt" type="button" data-act="signoutall">Sign out and clear</button></div>`);
  $("view").innerHTML = `<div class="mempty" id="meNone" hidden>No setting matches “<b></b>”.</div>` + h;
  if (meQ) meFilter();
}
/* Colour vision (Kyle 15 Dec, B13: every type gets its own colours). Modes: protan (red-weak), deutan (green-weak),
   tritan (blue-yellow), safe (one set for all three, the mode of 1.18.0), grey (no colour vision). Each type mode changes
   the status colours, the modifier badge colours, the 6 rank colours and the 10 competition level colours. The colours were
   chosen with a simulation of each type (Machado 2009): tools/test/cases/colour-vision-types.js holds the numbers. */
const CV_MODES = [["", "Standard"], ["protan", "Red-weak"], ["deutan", "Green-weak"], ["tritan", "Blue-yellow"], ["safe", "All-round safe"], ["grey", "Greyscale"]];
const cvMode = () => CV_MODES.some(m => m[0] && m[0] === settings.cv) ? settings.cv : "";
const accSub = () => [cvMode() ? "Colour vision: " + CV_MODES.find(m => m[0] === cvMode())[1] : "", settings.ts === "l" ? "Large text" : settings.ts === "xl" ? "Larger text" : "", settings.motion === "less" ? "Less motion" : "", settings.contrast === "more" ? "More contrast" : ""].filter(Boolean).join(" · ") || "Colours, text size, motion, sound";
function accRows() {
  return `    <div class="f wide" data-k="colour blind color blind colourblind protanopia deuteranopia tritanopia achromatopsia red green blue yellow greyscale grayscale vision"><label>Colour vision<span class="u">Red-weak and green-weak: the two kinds of red-green colour blindness. Blue-yellow: the rare kind. All-round safe: one set for all three. Greyscale: for no colour vision.</span></label>${chipsRow("cv", CV_MODES, cvMode())}${cvPreview()}</div>
    ${matchMedia("(display-mode: standalone)").matches ? `<div class="f wide" data-k="top gap header blur status bar iphone notch space"><label>Space above the header<span class="u">Moves the header down, clear of the iPhone status-bar blur. The change shows at once.</span></label>${chipsRow("topgap", [[0, "0"], [6, "6"], [12, "12"], [18, "18"], [24, "24"], [30, "30"]], settings.topgap ?? 12)}</div>` : ""}
    <div class="f wide" data-k="text size font size bigger larger zoom read"><label>Text size<span class="u">Makes everything in the app bigger.</span></label>${chipsRow("ts", [["", "Standard"], ["l", "Large"], ["xl", "Larger"]], settings.ts || "")}</div>
    <div class="f wide" data-k="contrast high contrast faint grey text readability"><label>Contrast<span class="u">Darker small text and lines.</span></label>${chipsRow("contrast", [["", "Standard"], ["more", "More"]], settings.contrast || "")}</div>
    <div class="f wide" data-k="motion animation reduce motion dizzy vestibular"><label>Motion<span class="u">Less stops slides and confetti. Auto follows your phone.</span></label>${chipsRow("motion", [["", "Auto"], ["less", "Less"]], settings.motion || "")}</div>
    <div class="f wide" data-k="rest timer beep audio sound hearing"><label>Rest timer sound<span class="u">A beep when rest is over.</span></label>${chipsRow("sound", [[true, "On"], [false, "Off"]], settings.sound)}</div>
    <div class="f wide" data-k="haptics vibrate vibration buzz tap"><label>Haptics<span class="u">A small tap when you save a set.</span></label>${chipsRow("haptics", [[true, "On"], [false, "Off"]], settings.haptics !== false)}</div>
    <div class="f wide" data-k="dictation diction speak voice talk typing microphone mic"><label>Speak instead of typing<span class="u">Tap the mic on your keyboard in any text box.</span></label></div>
    <div class="f wide" data-k="screen reader voiceover talkback blind read aloud"><label>Screen readers<span class="u">VoiceOver (iPhone) and TalkBack (Android) read the app aloud. Turn them on in your phone's Accessibility settings.</span></label></div>`;
}
function meFilter() {
  const words = meQ.toLowerCase().split(/\s+/).filter(Boolean); let any = false;
  document.querySelectorAll("details.msec").forEach(sec => {
    const title = sec.querySelector("summary h2").textContent.toLowerCase(), units = [...sec.querySelector(".secbody").children];
    let hit = 0;
    units.forEach(u => { const t = title + " " + u.textContent.toLowerCase() + " " + (u.dataset.k || ""); const ok = !words.length || words.every(w => t.includes(w)); u.classList.toggle("mhide", !ok); if (ok) hit++; });
    sec.hidden = words.length > 0 && !hit; sec.open = words.length ? hit > 0 : meOpen.has(sec.dataset.ms); if (hit) any = true;
  });
  const n = $("meNone"); if (n) { n.hidden = !words.length || any; n.querySelector("b").textContent = meQ; }
}
document.addEventListener("input", ev => { if (ev.target.id !== "meQ") return; meQ = ev.target.value; meFilter(); scrollTo(0, 0); });
document.addEventListener("toggle", ev => {
  const s = ev.target; if (!s.matches || !s.matches("details.msec") || meQ) return;
  s.open ? meOpen.add(s.dataset.ms) : meOpen.delete(s.dataset.ms); ls.set("gl.meOpen", [...meOpen]);
  if (s.dataset.ms === "patch" && s.open && patchNew()) ls.set("gl.patchSeen", PATCH_NOTES[0][0]);
  if (s.dataset.ms === "coachlog" && s.open) { const top = myCoachNotes()[0]; if (top && verNum(top[0]) > verNum(ls.get("gl.notesSeen", "0"))) ls.set("gl.notesSeen", top[0]); }
}, true);
/* light / dark change: the new look grows out of the button that was tapped, as a ripple (Kyle, 13 Dec).
   Where the browser has no view transitions, or with reduced motion, the look changes at once. */
// Badge merge, "chain reaction": the labels stand at full size, then one after the other each label rumbles, is pulled into
// itself and lands as an icon tile. Script-driven, so the start state is the real label on every browser.
// Badge unfold, "crumble then spring out" (Kyle 14 Dec, the smoother 1b): the tiles shake, the removed ones crumble into
// falling bits while their gap closes, and the ones that stay spring back out into full labels, one after the other.
function unmergeFx(tags, oldHTML) {
  if (!tags || reduceMotion || !tags.animate) return;
  const newHTML = tags.innerHTML, key = b => [...b.classList].find(c => /^mb-/.test(c));
  const nb = [...tags.querySelectorAll(".mb")]; if (!nb.length) return;
  const W = {}, cs0 = getComputedStyle(nb[0]); nb.forEach(b => W[key(b)] = b.offsetWidth);
  const lbBg = cs0.backgroundColor, lbBd = cs0.borderTopColor;
  tags.innerHTML = oldHTML; tags.classList.add("compact"); tags.style.position = "relative"; tags.style.contain = "layout";
  const bs = [...tags.querySelectorAll(".mb")], stay = bs.filter(b => key(b) in W), go = bs.filter(b => !(key(b) in W));
  let ended = false; const end = () => { if (ended) return; ended = true; if (tags.isConnected) { tags.getAnimations({ subtree: true }).forEach(a => a.cancel()); tags.innerHTML = newHTML; tags.classList.remove("compact"); tags.style.position = ""; tags.style.contain = ""; } };
  const T = (x, y, r) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg)`;
  const rum = []; for (let j = 0; j < 9; j++) { const g = (j + 1) / 9, sg = j % 2 ? 1 : -1; rum.push({ transform: T(sg * 1.8 * g, ((j % 3) - 1) * .9 * g, sg * 2 * g) }); } rum.push({ transform: "none" });
  setTimeout(() => {
    if (!tags.isConnected) return;
    bs.forEach(b => b.animate(rum, { duration: 380, easing: "linear" }));
    setTimeout(() => {
      if (!tags.isConnected) return;
      const rt = tags.getBoundingClientRect();
      go.forEach((b, j) => setTimeout(() => {
        const r = b.getBoundingClientRect(), col = getComputedStyle(b).getPropertyValue("--c").trim() || "#555";
        b.style.visibility = "hidden";
        for (let i = 0; i < 16; i++) { const p = document.createElement("i"), z = 3 + (i % 3) * 2; p.className = "mbbit"; p.style.cssText = `width:${z}px;height:${z}px;background:${col};left:${r.left - rt.left + Math.random() * (r.width - z)}px;top:${r.top - rt.top + Math.random() * (r.height - z)}px`; tags.appendChild(p);
          const dx = (Math.random() - .5) * 26, rr = (Math.random() - .5) * 300;
          p.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx * .4}px,-6px) rotate(${rr * .2}deg)`, offset: .15 }, { transform: `translate(${dx}px,46px) rotate(${rr}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 260, delay: i * 16, easing: "cubic-bezier(.45,0,.8,.7)", fill: "both" }).finished.catch(() => {}).then(() => p.remove()); }
        setTimeout(() => b.animate([{ width: b.offsetWidth + "px", marginRight: "0px" }, { width: "0px", marginRight: "-8px", padding: "0px", borderWidth: "0px" }], { duration: 560, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }), 90);
      }, j * 130));
      setTimeout(() => {
        if (!tags.isConnected) return;
        stay.forEach(b => b.classList.add("tile")); tags.classList.remove("compact");
        stay.forEach((b, i) => setTimeout(() => {
          if (!b.isConnected) return;
          const w = W[key(b)], col = getComputedStyle(b).getPropertyValue("--c").trim() || "#555", t = b.querySelector(".mbt");
          b.style.setProperty("--ic", col); haptic();
          b.animate([{ width: "30px", height: "30px", borderRadius: "7px", background: col, borderColor: col, transform: "scale(.85)" }, { width: w * 1.04 + "px", height: "26px", borderRadius: "4px", background: lbBg, borderColor: lbBd, transform: "none", offset: .62 }, { width: w + "px", height: "26px", borderRadius: "4px", background: lbBg, borderColor: lbBd, transform: "none" }], { duration: 700, easing: "cubic-bezier(.3,1.12,.45,1)", fill: "forwards" });
          if (t) t.animate([{ maxWidth: "0px", opacity: 0, paddingLeft: "0px" }, { maxWidth: "220px", opacity: 0, paddingLeft: "5px", offset: .3 }, { maxWidth: "220px", opacity: 1, paddingLeft: "5px" }], { duration: 650, easing: "cubic-bezier(.25,.8,.35,1)", fill: "forwards" });
          if (i === stay.length - 1) setTimeout(end, 760);
        }, i * 150));
        if (!stay.length) setTimeout(end, 1000);
      }, 260);
    }, 380);
  }, 700);
  setTimeout(end, 5500);   // safety: the final labels are always put back
}
function mergeFx(tags) {
  if (!tags) return;
  const done = () => { tags.style.gap = ""; if (tags.isConnected) tags.classList.add("compact"); };
  const bs = [...tags.querySelectorAll(".mb")];
  if (reduceMotion || !bs.length || !bs[0].animate) { done(); return; }
  tags.style.gap = "8px";
  const T = (x, y, r) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg)`;
  const rum = []; for (let j = 0; j < 9; j++) { const g = (j + 1) / 9, sg = j % 2 ? 1 : -1; rum.push({ transform: T(sg * 1.8 * g, ((j % 3) - 1) * .9 * g, sg * 2 * g) }); } rum.push({ transform: "none" });
  const IN = "cubic-bezier(.6,0,.9,.4)", W0 = 700, ST = 110, RD = 300, CD = 200;
  bs.forEach((b, i) => setTimeout(() => {
    if (!b.isConnected) return;
    b.animate(rum, { duration: RD, easing: "linear" });
    setTimeout(() => {
      if (!b.isConnected) return;
      const cs = getComputedStyle(b), col = cs.getPropertyValue("--c").trim() || "#555", t = b.querySelector(".mbt");
      b.animate([{ width: b.offsetWidth + "px", height: "26px", borderRadius: "4px", background: cs.backgroundColor, borderColor: cs.borderTopColor, transform: "none" },
        { width: "30px", height: "30px", borderRadius: "7px", background: col, borderColor: col, transform: "scale(.45)" }], { duration: CD, easing: IN, fill: "forwards" });
      if (t) t.animate([{ maxWidth: "220px", opacity: 1, paddingLeft: "5px" }, { maxWidth: "0px", opacity: 0, paddingLeft: "0px" }], { duration: CD * .85, easing: IN, fill: "forwards" });
      setTimeout(() => b.style.setProperty("--ic", "#fff"), CD * .55);
      setTimeout(() => {
        b.getAnimations({ subtree: true }).forEach(a => a.cancel()); b.classList.add("tile"); b.style.removeProperty("--ic");
        if (!b.isConnected) return;
        haptic();
        b.animate(["scale(.45)", "scale(1.2)", "none"].map(x => ({ transform: x })), { duration: 300, easing: "cubic-bezier(.3,1.3,.5,1)" });
        if (i === bs.length - 1) setTimeout(done, 320);
      }, CD);
    }, RD);
  }, W0 + ST * i));
}
// Reps in reserve: the dark block slides from the old number to the new one and stretches on the way.
function rirSlide(b, r0) {
  if (reduceMotion || !b.animate) return;
  const r1 = b.getBoundingClientRect(), dx = r0.left - r1.left;
  if (!dx) return;
  b.style.animation = "none";
  b.animate([{ transform: `translateX(${dx}px)`, zIndex: 1 }, { transform: `translateX(${dx * .45}px) scaleX(${1 + Math.min(.6, Math.abs(dx) / r1.width * .22)})`, zIndex: 1, offset: .45 }, { transform: "none", zIndex: 1 }],
    { duration: 240, easing: "cubic-bezier(.3,.9,.3,1)" });
}
// Body figure: the muscle groups take their colour in a wave, one group after the other.
function flipHeat(root) {
  if (reduceMotion) return;
  const ord = {};
  (root || document).querySelectorAll("svg.body [data-sg]").forEach(p => {
    if (!p.animate) return;
    const k = p.dataset.sg; if (!(k in ord)) ord[k] = Object.keys(ord).length;
    p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 140 + ord[k] * 45, easing: "ease-out", fill: "backwards" });
  });
}
// C1: the tab bar line stretches from the old tab to the new one, and the new tab's icon makes its own small move.
function tabFx(from, to) {
  if (reduceMotion) return;
  const nav = $("tabs"); if (!nav || !nav.animate) return;
  let ind = nav.querySelector(".tind"); if (!ind) { ind = document.createElement("i"); ind.className = "tind"; ind.setAttribute("aria-hidden", "true"); nav.appendChild(ind); }
  ind.animate([{ left: from * 25 + "%", width: "25%" }, { left: Math.min(from, to) * 25 + "%", width: (Math.abs(to - from) + 1) * 25 + "%", offset: .45 }, { left: to * 25 + "%", width: "25%" }], { duration: 460, easing: "cubic-bezier(.4,0,.2,1)" });
  const svg = nav.querySelectorAll("a")[to]?.querySelector("svg"); if (!svg) return;
  const K = [[{ transform: "rotate(-90deg) scale(.8)" }, { transform: "none" }],
    [{ transform: "rotate(0)" }, { transform: "rotate(-28deg) translateY(-4px)", offset: .4 }, { transform: "rotate(10deg)", offset: .75 }, { transform: "none" }],
    [{ transform: "translateY(3px) scaleY(.6)" }, { transform: "translateY(-3px) scaleY(1.1)", offset: .6 }, { transform: "none" }],
    [{ transform: "perspective(60px) rotateX(80deg) translateY(-3px)" }, { transform: "none" }]][to];
  svg.animate(K, { duration: 520, easing: "cubic-bezier(.3,1.3,.5,1)", composite: "add" });
}
// C3: while a rest runs and you are on another tab, its seconds sit on the Train tab. The last 3 seconds thump, and at zero the tab jumps.
let restTabS = -1;
function restTab(s) {
  const a = document.querySelector('.tabs a[data-r="train"]'); if (!a) return;
  let b = a.querySelector(".trest");
  const show = $("timer").classList.contains("on") && route !== "train" && s > 0;
  if (!show) { if (b) b.remove(); if (s === 0 && restTabS > 0 && route !== "train" && !reduceMotion && a.animate) a.animate([{ transform: "none" }, { transform: "translateY(-10px)", offset: .3 }, { transform: "none", offset: .6 }, { transform: "translateY(-5px)", offset: .8 }, { transform: "none" }], { duration: 700 }); restTabS = s; return; }
  if (!b) { b = document.createElement("b"); b.className = "trest num"; b.setAttribute("aria-hidden", "true"); a.appendChild(b); }
  b.textContent = s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : s;
  if (s <= 3 && s !== restTabS && !reduceMotion && b.animate) b.animate([{ transform: "scale(1.4)" }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.3,1.3,.5,1)" });
  restTabS = s;
}
// I3: drawers come up fast, go a little too far and settle; the first rows inside rise after it. Charts in a drawer draw themselves.
new MutationObserver(ms => {
  for (const m of ms) {
    const el = m.target; if (!el.classList || !el.classList.contains("sheet") || !el.classList.contains("on") || (m.oldValue || "").split(" ").includes("on")) continue;
    if (reduceMotion || !el.animate) continue;
    el.animate([{ transform: "translateY(100%)" }, { transform: "translateY(-12px)", offset: .62 }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.3,1)" });
    [...el.querySelectorAll(".sheetbody > *")].slice(0, 8).forEach((c, k) => c.animate([{ transform: "translateY(16px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, delay: 170 + k * 55, easing: "cubic-bezier(.3,1.2,.5,1)", fill: "backwards" }));
    setTimeout(() => drawCharts(el), 260);
  }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
// I6: an odd number asks once when you save, and never blocks: "Yes, save it" saves at once. Two cases offer the likely fix.
function oddAsk(x, k, lv, reps) {
  const r = +reps; if (r > 50) return { msg: `Are you sure? That is ${r} reps in one set.` };
  const u = unitOf(mk(x)); if (u === "pin" || u === "num" || lv === "") return null;
  const v = num(lv); if (!(v > 0)) return null;
  const prev = [...x.s].filter((z, j) => j !== k && z.reps !== "" && num(z.load) > 0).map(z => num(z.load)).pop() || num(String(x.last || "").split(" x ")[0]) || 0;
  const U = u === "lb" ? " lb" : " kg", f = n => fmtKg(n) + U;
  if (!prev) return v > 250 ? { msg: `Are you sure? ${f(v)} is a big first set on this lift.` } : null;
  if (v > prev * 1.5 && v - prev >= 20) { const d = v / 10; return { msg: `Are you sure? Your last set was ${f(prev)}.` + (Math.abs(d - prev) <= prev * .25 ? ` Did you mean ${f(d)}?` : ""), fix: Math.abs(d - prev) <= prev * .25 ? fmtKg(d) : null, fixL: f(d) }; }
  if (v < prev * .5 && prev - v >= 10) return { msg: `Are you sure? Your last set was ${f(prev)}.` };
  return null;
}
function showOdd(setEl, ld, q) {
  setEl.querySelector(".oddask")?.remove();
  const d = document.createElement("div"); d.className = "oddask"; d.setAttribute("role", "alert");
  d.innerHTML = `<span></span><div class="oddb">${q.fix ? `<button type="button" class="btn sm" data-a="oddfix" data-v="${q.fix}">Use ${q.fixL}</button>` : ""}<button type="button" class="btn sm alt" data-a="oddyes">Yes, save it</button><button type="button" class="btn sm alt" data-a="oddno">Change it</button></div>`;
  d.firstChild.textContent = q.msg; setEl.appendChild(d); haptic("warn");
  if (reduceMotion || !d.animate) return;
  d.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
  const inp = ld && ld.isConnected ? ld : setEl.querySelector("[data-a=reps]");
  inp && inp.animate([{ transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "none" }], { duration: 300, easing: "ease-in-out" });
}
// B4: a status text flips in letter by letter, like a station board, and each letter takes the colour as it lands.
function flapText(el, txt) {
  if (reduceMotion || !el.animate) { el.textContent = txt; return; }
  el.textContent = ""; const G = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  [...txt].forEach((ch, i) => { const s = document.createElement("span"); s.className = "flap"; s.textContent = ch === " " ? " " : G[(i * 7) % 26]; el.appendChild(s);
    if (ch === " ") return; let n = 0; const t = setInterval(() => { if (!s.isConnected) return clearInterval(t); if (++n >= 3 + i % 3) { clearInterval(t); s.textContent = ch; s.classList.add("in"); s.animate([{ transform: "rotateX(90deg)" }, { transform: "none" }], { duration: 120 }); } else s.textContent = G[(i * 7 + n * 5) % 26]; }, 45 + i * 6); });
  setTimeout(() => { if (el.isConnected && el.querySelector(".flap")) el.textContent = txt; }, 1400);
}
// I1: on a screen that is empty because the account is new, big letters drop in and bounce. Each word plays twice in an account's life at most.
function dropWords(root) {
  if (reduceMotion) return;
  (root || document).querySelectorAll(".empty[data-drop]").forEach(e => {
    const w = e.dataset.drop, seen = ls.get("gl.dropSeen", {}) || {}; if ((seen[w] || 0) >= 2 || e.querySelector(".dropL")) return;
    seen[w] = (seen[w] || 0) + 1; ls.set("gl.dropSeen", seen);
    const row = document.createElement("div"); row.className = "droprow"; row.setAttribute("aria-hidden", "true"); e.prepend(row);
    [...w].forEach((ch, i) => { const L = document.createElement("span"); L.className = "dropL"; L.textContent = ch; row.appendChild(L); const r = [-9, 7, -5, 10, -6][i % 5], y = i % 2 ? 3 : -2;
      L.animate([{ transform: `translateY(-260px) rotate(${r - 80}deg)`, easing: "cubic-bezier(.5,0,1,.6)" }, { transform: `translateY(${y}px) rotate(${r + 6}deg)`, offset: .52, easing: "ease-out" }, { transform: `translateY(${y - 16}px) rotate(${r - 3}deg)`, offset: .7, easing: "cubic-bezier(.5,0,1,.6)" }, { transform: `translateY(${y}px) rotate(${r}deg)`, offset: .86 }, { transform: `translateY(${y}px) rotate(${r}deg)` }], { duration: 900, delay: 120 + i * 90, fill: "both" }); });
  });
}
new MutationObserver(() => { if (document.querySelector(".empty[data-drop]:not(:has(.droprow))")) dropWords(document); }).observe(document.body, { childList: true, subtree: true });
// I5: a button marked data-hold works only when held: it fills while you hold, drains back if you let go early.
(() => {
  let cur = null;
  const stop = () => { if (!cur) return; const { b, a } = cur; cur = null; if (a.playState === "running") { a.reverse(); } };
  document.addEventListener("pointerdown", ev => { const b = ev.target.closest("[data-hold]"); if (!b) return;
    let f = b.querySelector(".holdfill"); if (!f) { f = document.createElement("i"); f.className = "holdfill"; f.setAttribute("aria-hidden", "true"); b.prepend(f); }
    const a = f.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 900, easing: "linear", fill: "forwards" }); cur = { b, a };
    a.finished.then(() => { if (cur && cur.b === b) { cur = null; haptic("ok"); b.dataset.held = "1"; b.click(); delete b.dataset.held; } }).catch(() => {});
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => document.addEventListener(t, stop, true));
  // a tap does nothing; keyboard (Enter or Space, ev.detail 0) still works
  document.addEventListener("click", ev => { const b = ev.target.closest("[data-hold]"); if (!b || b.dataset.held === "1" || ev.detail === 0) return; ev.stopImmediatePropagation(); ev.preventDefault();
    if (!b.querySelector(".holdtip")) { const t = document.createElement("small"); t.className = "holdtip"; t.textContent = "Hold it"; b.appendChild(t); setTimeout(() => t.remove(), 1200); } }, true);
})();
// The stepped load rolls like a counter: the old number leaves the way the load went, the new one follows it in.
function rollFx(inp, was, now, dir) {
  if (reduceMotion || !inp || !inp.animate || !inp.isConnected) return;
  document.querySelectorAll(".rollfx").forEach(z => { if (z._inp) z._inp.style.color = ""; z.remove(); });
  const r = inp.getBoundingClientRect(), cs = getComputedStyle(inp), g = document.createElement("div");
  g.className = "rollfx"; g._inp = inp; g.setAttribute("aria-hidden", "true");
  g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;font:${cs.font};color:${cs.color};line-height:${r.height}px`;
  g.innerHTML = `<span></span><span></span>`; g.children[0].textContent = was; g.children[1].textContent = now;
  document.body.appendChild(g); inp.style.color = "transparent";
  const d = dir > 0 ? -1 : 1, o = { duration: 190, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" };
  g.children[0].animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${d * 70}%)`, opacity: 0 }], o);
  g.children[1].animate([{ transform: `translateY(${-d * 70}%)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], o)
    .finished.catch(() => {}).then(() => { if (g.isConnected) { inp.style.color = ""; g.remove(); } });
}
/* AP16: a picked review call stamps down; "Accept all" stamps every row in a wave. */
function decStamp(b, delay) {
  if (!delay) haptic("tap"); if (reduceMotion || !b || !b.animate) return;
  b.animate([{ transform: "scale(1.5) rotate(-7deg)", opacity: .2 }, { transform: "scale(.92) rotate(-1deg)", opacity: 1, offset: .6 }, { transform: "none" }], { duration: 340, delay, easing: "cubic-bezier(.3,.9,.4,1)", fill: "backwards" });
}
/* AP1: the first time a day is complete, "Day complete" lands on the plan card like a rubber stamp. */
function dayStamp() {
  const d = document.querySelector(".plancard .dayok"); haptic("done"); if (!d || reduceMotion || !d.animate) return;
  d.animate([{ transform: "scale(2.3) rotate(-9deg)", opacity: 0 }, { transform: "scale(.94) rotate(-2deg)", opacity: 1, offset: .55 }, { transform: "scale(1.04) rotate(-1deg)", offset: .78 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.3,.9,.4,1)" });
}
/* AP24: main buttons fill from the point you tap. */
document.addEventListener("pointerdown", ev => {
  const b = ev.target.closest && ev.target.closest(".btn"); if (!b || b.disabled || reduceMotion) return;
  const r = b.getBoundingClientRect(); b.style.setProperty("--tx", (ev.clientX - r.left) + "px"); b.style.setProperty("--ty", (ev.clientY - r.top) + "px");
  b.classList.remove("tapfill"); void b.offsetWidth; b.classList.add("tapfill"); setTimeout(() => b.classList.remove("tapfill"), 520);
}, { passive: true });
function themeFx(btn, go) {
  if (reduceMotion || !document.startViewTransition || !btn) { go(); return; }
  const R = document.documentElement, r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  R.style.setProperty("--vx", x + "px"); R.style.setProperty("--vy", y + "px");
  R.style.setProperty("--vr", Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + "px");
  R.classList.add("vtwipe"); document.startViewTransition(go).finished.finally(() => R.classList.remove("vtwipe"));
}
function applyTheme() {
  applyAccent(); const R = document.documentElement, t = settings.theme || "auto"; if (t === "auto") delete R.dataset.theme; else R.dataset.theme = t;
  // accessibility: colour vision (safe / grey), text size (l / xl), motion (less), contrast (more)
  const put = (k, v) => v ? (R.dataset[k] = v) : delete R.dataset[k];
  put("cv", cvMode()); put("ts", ["l", "xl"].includes(settings.ts) ? settings.ts : "");
  put("motion", settings.motion === "less" ? "less" : ""); put("contrast", settings.contrast === "more" ? "more" : "");
  reduceMotion = motionMQ.matches || settings.motion === "less";
  // Kyle 16 Dec 18:12: the iOS status-bar blur height changes by phone and iOS version, so the top gap is his to set (Home Screen app only)
  if (settings.topgap !== undefined && settings.topgap !== "") R.style.setProperty("--topgap", (+settings.topgap || 0) + "px"); else R.style.removeProperty("--topgap");
}

/* ================= events ================= */
document.addEventListener("click", async ev => {
  const b = ev.target.closest("button,a[data-act]"); if (!b) return;
  const act = b.dataset.act;
  // global
  if (act === "signin") return signIn(false);
  if (act === "reauth") return signIn(false);   // a tap = normal Google sign-in; the silent one runs on its own at start
  if (act === "exportall") { exportAll(); return; }
  if (act === "backupnow") { b.disabled = true; const l = $("bakLine"); if (l) l.textContent = "Making a copy now.";
    backupSheet(true).then(r => { if (l) l.innerHTML = r === "skip" ? "The app cannot make a copy now. Sign in and try again." : bakLine(); }, () => { if (l) l.innerHTML = bakLine(); }).finally(() => { b.disabled = false; }); return; }
  if (act === "shpshare") { sharePlan(); return; }
  if (act === "shpuse") { useSharedPlan(($("shpLink") || {}).value); return; }
  if (act === "deleteall") { deleteAll(); return; }
  if (act === "appupdate") { location.reload(); return; }
  if (act === "phonelay") { ls.set("gl.phonelay", b.dataset.v === "1"); dskSet(); render(); return; }
  if (act === "flush") return flush();
  if (act === "drop") { queue.shift(); ls.set("gl.queue", queue); syncBadge(); flush(); return; }   // only the change Google refused; the sets behind it still save
  if (act === "reload") { await refresh(true); return; }
  if (act === "intro") { showOnboarding(); return; }
  if (act === "update") {
    b.textContent = "…";
    try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (_) {}
    location.reload(); return;
  }
  if (act === "signoutall") { signOutAll(); return; }
  if (act === "sheetchk") { sheetCheck(); return; }
  if (act === "sheetfix") { sheetFix(); return; }
  if (act === "signout") { revokeToken(); ls.del(AUTH); ls.del("gl.signedIn"); ls.del("gl.email"); ls.del("gl.cache"); D = null; showSignIn(); return; }
  // today
  if (act === "me") { meBack = location.hash || "#today"; location.hash = "#me"; return; }
  if (act === "meback") { location.hash = meBack || "#today"; return; }
  if (act === "dtoday") { tDay = null; render(); return; }
  if (act === "dprev" || act === "dnext") { tDay = Math.min(D.daily.length - 1, Math.max(0, tDay + (act === "dnext" ? 1 : -1))); render(); return; }
  if (act === "totrain") { week = +b.dataset.w; day = b.dataset.d; curEx = 0; return; }
  const fc = b.closest(".f .chips[data-col]");
  if (fc) { const was = b.classList.contains("on"); fc.querySelectorAll("button").forEach(z => z.classList.remove("on")); if (!was) b.classList.add("on"); queueCell(fc.dataset.col, was ? "" : b.dataset.v, fc.closest(".f")); return; }
  // me
  if (act === "issuepick") { const t = b.dataset.t; issSel.has(t) ? issSel.delete(t) : issSel.add(t); render(); return; }
  if (act === "issuearea" || act === "issuedel") {
    const g = new Set(settings.issues || []), v = b.dataset.v, sel = [...issSel], cur = g.has(v) ? issueKinds(v) : [], T = Object.assign({}, settings.issueType);
    // Where: tap adds the picked kinds to the area; tap again (it has them all) takes them off; ✕ in the list clears the area
    const next = act === "issuedel" ? [] : sel.length && sel.every(t => cur.includes(t)) ? cur.filter(t => !sel.includes(t)) : [...new Set([...cur, ...sel])];
    if (next.length) { g.add(v); T[v] = next; } else { g.delete(v); delete T[v]; }
    settings.issues = [...g]; settings.issueType = T;
    saveSettings(); if (pb) { pb.o.inj = (settings.issues || []).slice(); pb.plan = null; } render(); return; }
  if (act === "actset") { settings.activity = b.dataset.v; saveSettings(); nutriApply(); render(); return; }
  if (act === "prioup" || act === "priodn") { const l = prioDraft || prioCur(), a = l.indexOf(b.dataset.v), c = a + (act === "prioup" ? -1 : 1); if (a < 0 || c < 0 || c >= l.length) return;
    l.splice(a, 1); l.splice(c, 0, b.dataset.v); prioDraft = l; haptic("tick"); const y = scrollY; render(); scrollTo(0, y); return; }
  if (act === "priocancel") { prioDraft = null; render(); return; }
  if (act === "priosave") { if (!prioDraft) return; settings.priority = prioDraft.slice(); prioDraft = null; saveSettings(); render(); if (token()) refresh(true).then(() => { if (route === "me") render(); }).catch(() => {}); return; }
  if (act === "goaltog") { const g = new Set(settings.goals || []), v = b.dataset.v; g.has(v) ? g.delete(v) : g.add(v); settings.goals = [...g]; saveSettings(); nutriApply(); render(); return; }
  const sc = b.closest(".chips[data-set],.swatches[data-set]");
  if (sc && sc.dataset.set === "gender") { genderSet(b.dataset.v); nutriApply(); render(); return; }
  if (sc && sc.dataset.set === "source") { sourceSet(b.dataset.v); render(); return; }
  if (sc) { const k = sc.dataset.set; let v = b.dataset.v; if (k === "sound" || k === "haptics") v = v === "true"; settings[k] = v; saveSettings();
    const go = () => { applyTheme(); if (k === "activity" || k === "nutri" || k === "fatPct") nutriApply(); render(); };
    if (k === "theme") themeFx(b, go); else go();
    return; }
  if ((act === "cal-" || act === "cal+") && settings.nutri === "auto") {   // worked-out calories: keep the change as an offset, so it survives the next re-calculation
    settings.kcalAdj = (num(settings.kcalAdj) || 0) + (act === "cal+" ? 50 : -50); saveSettings(); nutriApply(); render(); return;
  }
  if (act === "cal-" || act === "cal+") {
    const r = tgtRow("Calorie target, now"); const cur = num(tgt("Calorie target, now")) || 2300; const nv = cur + (act === "cal+" ? 50 : -50);
    D.targets[r - 1][1] = String(nv); ls.set("gl.cache", D); $("calV").textContent = nv;
    clearTimeout(viewMe.t); viewMe.t = setTimeout(async () => { if (await enqueue([{ range: `Targets!B${r}`, values: [[nv]] }])) refresh(false); }, 700);
    return;
  }
  // progress
  if (act === "plw-" || act === "plw+") { const w0 = planWeek; planWeek = Math.min(maxWeek(), Math.max(0, planWeek + (act === "plw+" ? 1 : -1))); render(); if (planWeek !== w0) dealDays($("view"), act === "plw+" ? 1 : -1); return; }
  if (act === "pdown" || act === "pup") { rollFrom = [...document.querySelectorAll("#view .kpi .v")].map(kpiNum); rollDir = act === "pup" ? 1 : -1; pWeek = Math.min(24, Math.max(0, pWeek + rollDir)); render(); if (rollFrom) countUp($("view")); return; }
  if (act === "acceptall") {
    const data = [], r = WR0 + pWeek, rowv = D.review[pWeek] || (D.review[pWeek] = []);
    for (const [k, [, sug, dec]] of reviewGroups().entries()) { const sv = String(sugOf(pWeek, k)).toUpperCase(), o = ["ADD","HOLD","CUT","DELOAD"].find(z => sv.startsWith(z)); if (!o) continue; while (rowv.length <= colIdx(dec)) rowv.push(""); rowv[colIdx(dec)] = o; data.push({ range: `'Weekly Review'!${dec}${r}`, values: [[o]] }); }
    render(); document.querySelectorAll("#view .dec button.on").forEach((z, n) => decStamp(z, n * 90)); if (data.length && await enqueue(data)) refresh(false); return;
  }
  const dc = b.closest(".dec[data-dec]");
  if (dc) {
    const was = b.classList.contains("on"), v = was ? "" : b.dataset.v;
    dc.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === b && !was)); if (!was) decStamp(b, 0);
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
  if (act === "pracgo") { startPractice(); return; }
  if (act === "privseen") { ls.set("gl.privacySeen", PRIVACY_AT); if (b.tagName !== "A") render(); else setTimeout(render, 300); return; }
  if (act === "pracno") { ls.set("gl.practiceAsked", 1); render(); return; }
  if (act === "pracend") { endPractice(); return; }
  if (act === "finish") { pracTick("fin"); const f = ls.get("gl.fin", {}); f[sessKey()] = 1; ls.set("gl.fin", f); sdOpen.delete(sessKey()); nutshell(); render(); return; }
  if (act === "sdopen") { sdOpen.add(sessKey()); curEx = +b.dataset.k || 0; render(); return; }
  if (act === "sdback") { sdOpen.delete(sessKey()); render(); window.scrollTo(0, 0); return; }
  if (act === "sdrecap") { nutshell(); return; }
  if (act === "pm") { const inp = $(b.dataset.for); if (!inp) return; const v = inp.value.trim(); inp.value = v.startsWith("-") ? v.slice(1) : v === "" ? "-" : "-" + v; if (inp.value !== "-") inp.dispatchEvent(new Event("change", { bubbles: true })); inp.focus(); return; }
  if (act === "skiprest" || act === "unskip") {
    const i = tDay, cols = fieldsOf(b.dataset.sec, i).filter(f => f.length > 1 && f[3] !== "ro" && !hiddenF(f[0]) && dval(i, f[0]) === "").map(f => f[0]), cur = ls.get(skipKey(i), []) || [];
    ls.set(skipKey(i), act === "skiprest" ? [...new Set([...cur, ...cols])] : cur.filter(c => !cols.includes(c)));
    render(); if (act === "skiprest") { const el = document.querySelector(`details[data-sec="${b.dataset.sec}"] .tick`); if (el) { celebrate(el, 12); secFold(el.closest("details")); } } return;
  }
  if (act === "daycore") { settings.dayCore = b.dataset.v === "1"; saveSettings(); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); return; }
  if (act === "fieldtog") { const c = b.dataset.col, hs = new Set(settings.hideF || []); hs.has(c) ? hs.delete(c) : hs.add(c); settings.hideF = [...hs]; saveSettings(); b.classList.toggle("on", !hs.has(c)); b.setAttribute("aria-pressed", String(!hs.has(c))); return; }
  if (act === "illask") { const w = b.dataset.w, d = b.dataset.d; b.outerHTML = `<div class="illask"><button type="button" class="chipbtn" data-act="illset" data-v="head">Blocked nose or sore throat</button><button type="button" class="chipbtn" data-act="illset" data-v="body">Fever or aches all over</button>${d ? `<button type="button" class="chipbtn" data-act="shrink" data-w="${w}" data-d="${d}" data-v="1">Just run down</button>` : ""}</div>`; return; }
  if (act === "illset") { illSet(b.dataset.v); render(); return; }
  if (act === "illbetter") { illBetter(); render(); return; }
  if (act === "illclear") { illClear(); render(); return; }
  if (act === "gymloc") { b.textContent = "Asking…"; const pos = await getPos(); settings.gymGeo = !!pos; saveSettings(); geoSt = ""; await geoRead(); if (!pos && geoSt !== "blocked") gymMsg = "No location yet. Try again outside, or allow it in the browser."; render(); return; }
  if (act === "gymhere") { const g = gymBy(b.dataset.id); b.textContent = "Finding…"; const pos = await getPos(); if (pos && g) { g.pts = [...(g.pts || []), pos].slice(-5); settings.gymGeo = true; saveSettings(); gymMsg = "Saved this place for " + g.name + "."; } else gymMsg = "Could not find you. Check Location above."; geoSt = ""; await geoRead(); render(); return; }
  if (act === "gymmain") { settings.gymMain = b.dataset.id; saveSettings(); render(); return; }
  if (act === "gymaddme") { const nm = (($("meGym") || {}).value || "").trim(); if (!nm) { $("meGym")?.focus(); return; } addGym(nm, null); render(); return; }
  if (act === "resume") { resumeSession(); render(); return; }
  if (act === "recgym") { recGym = b.dataset.v; render(); return; }
  if (act === "enjoy") { const e = b.closest(".enjoy"); enjoySet(+e.dataset.w, e.dataset.d, +b.dataset.v); e.outerHTML = enjoyRow(+e.dataset.w, e.dataset.d); haptic("tap"); return; }
  if (act === "shrink") { setLpd(b.dataset.w + "|" + b.dataset.d, +b.dataset.v === 1); render(); return; }
  if (act === "todayrecap") { week = +b.dataset.w; day = b.dataset.d; nutshell(); return; }
  const cardEl = b.closest(".card[data-i]"); if (!cardEl) return;
  const x = rows[+cardEl.dataset.i], a = b.dataset.a, ld = cardEl.querySelector("[data-a=load]");
  const rerender = () => { trainHeader(); const fresh = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`) || cardEl; fresh.outerHTML = card(x, rows.indexOf(x)); };
  if (a === "r3") {   // apply or undo the in-session rule for this muscle, then draw the session again
    const on = b.dataset.v === "1"; setR3(x, on ? b.dataset.lvl : null);
    x._bump = null; render(); return;
  }
  if (a === "painswap") { x._pain = null; openPicker("swap", x); return; }
  if (a === "bump") {
    const W = +b.dataset.w;
    if (isTA(x)) { const hs = cardEl.querySelectorAll("[data-a=horn]"), tot = [...hs].reduce((s2, h) => s2 + (num(h.value) || 0), 0); hs[0].value = fmtKg(Math.max(0, (num(hs[0].value) || 0) + W - tot)); hs[0].dispatchEvent(new Event("input", { bubbles: true })); }
    else { ld.value = fmtKg(W); x.load = x.load || ld.value; draftLoad(x); }
    x._bump = null; b.closest(".bump").remove(); return;
  }
  if (a === "bumpx") {   // keep my load: the logged sets still drive the next load, so say what happens next
    const [lo, hi] = range(x.reps), L = num(ld.value), t = rirT(x.rir);
    x._bump = null; x._kept = `Kept ${fmtL(mk(x), L || 0)}. Aim for ${lo}–${hi} reps at RIR ${fmtRir(t)}. Reach ${hi} and the coach adds load next time.`;
    rerender(); return;
  }
  if (a === "fresh") {   // first time on this lift, logged 4+: how many were left? The real number goes in the RIR cell
    const k = x._fresh, v = +b.dataset.v; x._fresh = null;
    if (x.s[k] && x.s[k].reps !== "") { x.s[k].rir = String(v); liveCalibrate(x, k); if (v >= 16) x._bump = null, x._kept = "Too light to learn from. Clear this set (tap its ✓ twice), then try single reps with more load until one feels like a real set of 10–15."; }
    rerender(); await writeLog(x, "sets"); rerender(); return;
  }
  if (a === "msetup") { x._setup = !x._setup; rerender(); return; }
  if (a === "fwdyes") { await swapForward(x); return; }
  if (a === "fwdno") { x._fwd = ""; rerender(); return; }
  if (a === "munit") { const v = b.dataset.v; saveMach(mk(x), v === "pin" ? { 9: v, 3: "1" } : { 9: v }); x._setup = true; rerender(); return; }
  if (a === "mstep") { saveMach(mk(x), { 3: b.dataset.v }); x._setup = false; rerender(); return; }
  if (a === "mdone") { x._setup = false; rerender(); return; }
  if (a === "eqtag") { const k = mk(x), plateOn = setTag(k, b.dataset.v); eqOpen.add(x.plain); if (plateOn) x._setup = true; if (b.dataset.v === "uni") x._sidehint = hasTag(k, "uni"); rerender(); return; }
  if (a === "eachtog") { const k = mk(x), on = b.dataset.v === "each", mp0 = minPlate(k); if ((machOf(k).sides === "each") === on) return; saveMach(k, { 8: on ? "each" : "" }); if (mp0) saveMach(k, { 3: plateStep(k, mp0) }); eqOpen.add(x.plain); rerender(); return; }
  if (a === "vcancel") { x._vnew = false; rerender(); return; }
  if (a === "vsave") { const box = b.closest(".vnew"), nm = box.querySelector("[data-vn=name]").value.trim().replace(/@/g, ""), gym = box.querySelector("[data-vn=gym]").value.trim();
    if (!nm) { box.querySelector("[data-vn=name]").focus(); return; }
    const src = (D.mach || [])[machRow(mk(x))] || [], key = x.plain + VSEP + nm, row = src.slice(1, 11); while (row.length < 10) row.push("");
    const v = {}; row.forEach((val, j) => v[j + 1] = j === 4 ? "" : val); v[11] = gym; if (!src.length) v[1] = 1; saveMach(key, v);
    x._vnew = false; setVariant(x, nm); eqOpen.add(x.plain); rerender(); return; }
  if (a === "plateedit") { plateOpen.has(x.plain) ? plateOpen.delete(x.plain) : plateOpen.add(x.plain); rerender(); return; }
  if (a === "platedone") { plateOpen.delete(x.plain); rerender(); return; }
  if (a === "plategym") { const v = +b.dataset.v, g = new Set(gymPlates()); g.has(v) ? g.delete(v) : g.add(v); if (!g.size) return; settings.plates = [...g].sort((p, q) => q - p); saveSettings(); rerender(); return; }
  if (["plateadd", "platepop", "plateclear"].includes(a)) { const mx = settings.plateMix = settings.plateMix || {}, cur = (mx[x.plain] || []).slice();
    if (a === "plateadd") cur.push(+b.dataset.v); else if (a === "platepop") cur.splice(+b.dataset.k, 1); else cur.length = 0;
    if (cur.length) mx[x.plain] = cur; else delete mx[x.plain]; saveSettings(); rerender(); return; }
  if (a === "platetog") { const on = machOf(mk(x)).bar == null; saveMach(mk(x), on ? { 4: "0", 9: "kg", 3: "" } : { 4: "", 3: "" }); x._setup = on; rerender(); return; }
  if (a === "minp") { saveMach(mk(x), { 3: plateStep(mk(x), +b.dataset.v) }); x._setup = false; rerender(); return; }
  if (a === "assisttog") { eqOpen.add(x.plain); setAssist(mk(x), !isAssist(mk(x))); rerender(); return; }
  if (a === "tatoggle") {
    const li = libRowOf(x.plain); if (li < 0) { alertMsg("This exercise is not in the library yet."); return; }
    const on = !isTA(x); const v = D.lib[li]; while (v.length < 21) v.push(""); v[20] = on ? "TA" : ""; ls.set("gl.cache", D);
    rerender(); enqueue([{ range: `Library!U${LIB0 + li}`, values: [[on ? "TA" : ""]] }]);
    // the card was drawn again, so the thumb is rolled across by script (motion lab I4)
    const th = document.querySelector(`.card[data-i="${cardEl.dataset.i}"] .tatog .trk i`);
    if (th && th.animate && !reduceMotion) th.animate([{ transform: on ? "none" : "translateX(20px)" }, { transform: on ? "translateX(20px) rotate(90deg)" : "rotate(-90deg)" }], { duration: 320, easing: "cubic-bezier(.3,1.4,.5,1)" });
    return;
  }
  if (a === "ld-" || a === "ld+") { const v = num(ld.value) || 0, st = stepFor(x, v); const was = ld.value, lid = ld.id; ld.value = fmtKg(Math.max(0, lbStack(x) ? lbSnap(x, v + (a === "ld+" ? st : -st), v) : v + (a === "ld+" ? st : -st))); const now = ld.value; ld.dispatchEvent(new Event("change", { bubbles: true })); if (now !== was) rollFx(document.getElementById(lid) || ld, was, now, a === "ld+" ? 1 : -1); return; }
  if (a === "part") { const se = b.closest(".set"), cur = +(se.dataset.part || 0), nx = (cur + 1) % 5; se.dataset.part = nx ? String(nx) : ""; b.innerHTML = (+se.dataset.k + 1) + (nx ? `<small>+${nx}<span class="pw">${nx === 1 ? "partial" : "partials"}</span></small>` : ""); if (x.s[+se.dataset.k].reps !== "") { x.s[+se.dataset.k].part = se.dataset.part; writeLog(x, "sets"); } return; }
  const setEl = b.closest(".set");
  if (a === "oddyes" || a === "oddfix") { if (a === "oddfix") { ld.value = b.dataset.v; ld.dispatchEvent(new Event("change", { bubbles: true })); } const se = document.querySelector(`.card[data-i="${cardEl.dataset.i}"] .set[data-k="${setEl.dataset.k}"]`) || setEl; se.dataset.oddok = "1"; se.querySelector(".oddask")?.remove(); se.querySelector("[data-a=save]").click(); return; }
  if (a === "oddno") { setEl.querySelector(".oddask")?.remove(); (document.getElementById(ld.id) || ld).focus(); return; }
  if (a === "rir") { const was = setEl.querySelector(".rir button.on"), r0 = was && was !== b ? was.getBoundingClientRect() : null; setEl.querySelectorAll(".rir button").forEach(z => z.classList.toggle("on", z === b)); if (r0) rirSlide(b, r0); return; }
  if (a === "reset") {
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Tap again to clear load, sets, flags and notes"; setTimeout(() => { if (b.isConnected) { b.classList.remove("arm"); b.textContent = "Reset this exercise"; } }, 4000); return; }
    x.load = ""; x.s = x.s.map(() => ({ reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" })); x.flag = ""; x.notes = ""; x.vs = ""; x.hard = ""; b.textContent = "…";
    rerender(); await writeLog(x, "all"); rerender(); return;
  }
  if (a === "remove") {
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Tap again to remove"; setTimeout(() => { if (b.isConnected) { b.classList.remove("arm"); b.textContent = "Remove from this session"; } }, 4000); return; }
    const r = x.r; rows.splice(rows.indexOf(x), 1); D.log[r - 5] = []; ls.set("gl.cache", D); curEx = Math.max(0, curEx - 1); render();
    enqueue([{ range: `Log!A${r}:F${r}`, values: [["", "", "", "", "", ""]] }, { range: `Log!H${r}:T${r}`, values: [Array(13).fill("")] }, { range: `Log!AA${r}`, values: [[""]] }, { range: `Log!AD${r}:AR${r}`, values: [Array(15).fill("")] }]);
    return;
  }
  if (a === "var") { x._var = b.dataset.v || ""; rerender(); return; }
  if (a === "setupedit") { x._sedit = !x._sedit; rerender(); return; }
  if (a === "setupsave") { const box = b.closest(".setupedit"), v = SETUP_F.map(([k, l]) => { const t = box.querySelector(`[data-sf="${k}"]`).value.trim().replace(/[·|]/g, " "); return t ? (k === "other" ? t : l + " " + t) : ""; }).filter(Boolean).join(" · ");
    saveMach(mk(x), { 12: v, 13: (box.querySelector("[data-sf=pin]")?.value || "").trim().slice(0, 40) }); x._sedit = false; rerender(); return; }
  if (a === "save") {
    haptic("tap");
    const k = +setEl.dataset.k, on = setEl.querySelector(".rir .on"), cur = x.s[k], coSave = coach(x);
    const lrL = setEl.querySelector("[data-a=repsL]"), lrR = setEl.querySelector("[data-a=repsR]");
    const sv = lrL ? [lrL.value.trim(), lrR.value.trim()] : null, side = sv && sv.some(Boolean) ? sv.join("/") : "";
    const reps = sv ? (sv.filter(Boolean).length ? String(Math.min(...sv.filter(Boolean).map(Number))) : "") : setEl.querySelector("[data-a=reps]").value.trim();   // one-side lifts: the weaker side counts (plan: match it)
    if (cur.reps !== "" && reps === String(cur.reps) && (cur.side || "") === (sv ? side : (cur.side || "")) && on && (on.dataset.v === "S" ? cur.v === "str" : cur.v !== "str" && String(Math.min(4, +cur.rir)) === on.dataset.v)) {
      if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Clear"; setTimeout(() => { if (b.isConnected && b.classList.contains("arm")) { b.classList.remove("arm"); b.textContent = "✓"; } }, 3000); return; }
      x.s[k] = { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }; if (!loggedSets(x)) { x.vs = ""; x.hard = ""; }
      rerender(); await writeLog(x, "sets"); rerender(); return;
    }
    if (sv && sv.some(v => v && !/^\d{1,3}$/.test(v))) { flash(setEl, "Reps must be whole numbers"); return; }
    if (!/^\d{1,3}$/.test(reps) || !on) { flash(setEl, !reps ? "Enter reps" : !on ? "Pick RIR" : "Reps must be a whole number"); return; }
    if (setEl.dataset.oddok !== "1") { const q = oddAsk(x, k, ld.value.trim(), reps); if (q) { showOdd(setEl, ld, q); return; } }
    delete setEl.dataset.oddok; setEl.querySelector(".oddask")?.remove();
    const wasPR = isPR(x);
    const lv = ld.value.trim(); if (!x.load || k === 0 || !x.s.some((z, j) => j !== k && z.reps !== "")) x.load = lv; const str = on.dataset.v === "S"; x.s[k] = { reps, rir: str ? "" : on.dataset.v, load: lv, part: setEl.dataset.part || "", side, v: str ? "str" : x._var || "", split: isTA(x) ? [...cardEl.querySelectorAll("[data-a=horn]")].map(h => num(h.value) || 0).join("/") : "" };
    x._kept = null; x._fresh = on.dataset.v === "4" && !sessionsOf(x).length && !x.s.some((z, j) => j !== k && z.reps !== "" && +z.rir >= 4) ? k : null;
    audioInit(); startRest(x, k); stampSession(); liveCalibrate(x, k); rerender(); const fx0 = Date.now(); savedFx(cardEl.dataset.i, k, fx0); if (!wasPR && isPR(x)) pbFx(cardEl.dataset.i); comboFx(x, cardEl.dataset.i); markSessionDone();
    if (dayDone(week, day)) setTimeout(nutshell, 600); else autoAdvance(x);
    // Kyle 16 Dec 18:47: the done screen showed only after leaving the day; when the last planned set is saved, draw the Train tab again
    const ok = await writeLog(x, "sets"); if (dayDone(week, day) && route === "train") { render(); } else { rerender(); savedFx(cardEl.dataset.i, k, fx0); }   // the card was drawn again: the stamp goes on from where it was
    return;
  }
  const tg = k => f => f.includes(k) ? f.filter(t => t !== k) : [...f, k];
  if (a === "ploc" || a === "pside") { const grp = b.closest("[data-grp]"), was = b.classList.contains("on"); grp.querySelectorAll("button").forEach(q => q.classList.remove("on")); if (!was) b.classList.add("on"); return; }
  const pbox = cardEl.querySelector(".painbox:not(.fatbox)"), pl = pbox?.querySelector("[data-grp=ploc] .on")?.dataset.v, ps = pbox?.querySelector("[data-grp=pside] .on")?.dataset.v;
  const fkey = t => t.split("@")[0];
  const flagActs = { fS: tg("S"), fat: f => { const v = b.dataset.v, had = f.some(t => fkey(t) === v), o = f.filter(t => !(fkey(t) in FATLOC)); return had ? o : [...o, v]; },
    fom: f => [...f.filter(t => fkey(t) !== "OM"), "OM@" + b.dataset.v], fT: tg(b.dataset.v),
    fSH: f => f.some(t => /^SH/.test(t)) ? f.filter(t => !/^SH/.test(t)) : [...f, "SH15"], fLP: f => [...f.filter(t => !/^LP/.test(t)), "LP" + b.dataset.v],
    fRoll: f => { const t = b.dataset.t, v = t + b.dataset.v, had = f.includes(v), o = f.filter(z => !new RegExp("^" + t + "\\d").test(z)); return had ? o : [...o, v]; },
    ntv: f => { const v = "NT:" + b.dataset.v, had = f.includes(v); x._ntOpen = false; return [...f.filter(t => !/^NT:/.test(t)), ...(had ? [] : [v])]; },
    pv: f => [...f.filter(t => !/^P\d/.test(t)), ...(+b.dataset.v > 0 ? ["P" + b.dataset.v + (pl ? "@" + pl + (ps ? "-" + ps : "") : "")] : [])] };
  if (a === "nt") { x._ntOpen = !x._ntOpen; keepTyped(cardEl, rerender, x); return; }
  if (a === "fF") { const fb = cardEl.querySelector(".fatbox"); fb.hidden = !fb.hidden; if (!fb.hidden) pbox.hidden = true; return; }
  if (a === "fP") { const fb = cardEl.querySelector(".fatbox"); if (fb) fb.hidden = true; pbox.hidden = !pbox.hidden; if (!pbox.hidden) pbox.classList.add("open"); return; }
  if (flagActs[a]) { x.flag = flagActs[a](x.flag.split(/\s+/).filter(Boolean)).join(" "); if (a === "pv") painAct(x, +b.dataset.v, num(ld && ld.value)); keepTyped(cardEl, rerender, x);
    if ((a === "fat" && b.dataset.v === "OM" && fatKey(x.flag) === "OM") || a === "fom") { const fb2 = document.querySelector(`.card[data-i="${rows.indexOf(x)}"] .fatbox`); if (fb2) fb2.hidden = false; }
    await writeLog(x, "flags"); return; }
});
/* Recovery rule R11, training changes only (Kyle 13 Dec: the app adjusts when the lifter says it hurts; no card, no health words).
   Pain 0-2: nothing. 3-5: offer a load about 15% lower (the lifter can keep the load, or swap). 6+: stop this lift today;
   a swap is offered only while no set is logged, because a swap renames the whole row. Pain never feeds the readiness rules. */
function painAct(x, v, w) {
  x._pain = null; if (x._bump && x._bump.pain) x._bump = null;
  if (v >= 6) { x._bump = null; x._pain = v; return; }
  const K = assistK(x);   // assisted machine: 15% less work = more help
  if (v >= 3 && w > 0 && K) { const st = stepFor(x, w), W0 = snapFrom(K - (K - w) * 0.85, w, st, x), W = W0 <= w ? w + st : W0; x._bump = { up: false, pain: true, w: W, msg: `Pain ${v}/10. Use more help, keep it, or swap.` }; return; }
  if (v >= 3 && w > 0) { const st = stepFor(x, w); let W = snapFrom(w * 0.85, w, st, x); if (W >= w) W = lbStack(x) ? lbSnap(x, w - st, w) : w - st; if (W > 0) x._bump = { up: false, pain: true, w: W, msg: `Pain ${v}/10. Lower the load, keep it, or swap.` }; }
}
/* Kyle 17 Dec 17:26: a tap on a modifier (stretch hold, partials, pain, fatigue) drew the card again and wiped reps and RIR
   that were typed but not saved yet. Read the unsaved values first, draw, then put them back. */
function keepTyped(cardEl, redraw, x) {
  const keep = [...cardEl.querySelectorAll(".set:not(.saved)")].map(el => ({ k: el.dataset.k, part: el.dataset.part,
    ins: [...el.querySelectorAll("input")].map(i => [i.dataset.a, i.value]), rir: (el.querySelector(".rir .on") || {}).dataset?.v }));
  const ld = cardEl.querySelector("[data-a=load]"), lv = ld && ld.value;
  redraw();
  const fresh = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`); if (!fresh) return;
  const fl = fresh.querySelector("[data-a=load]"); if (fl && lv != null) fl.value = lv;
  keep.forEach(o => { const el = fresh.querySelector(`.set[data-k="${o.k}"]:not(.saved)`); if (!el) return;
    if (o.part) el.dataset.part = o.part;
    o.ins.forEach(([a, v]) => { const i = el.querySelector(`input[data-a="${a}"]`); if (i && v !== "") i.value = v; });
    if (o.rir != null) el.querySelectorAll(".rir button").forEach(q => q.classList.toggle("on", q.dataset.v === o.rir)); });
}
function sessKey() { return week + "|" + day; }
/* BS82 split a session across the day (Kyle 17 Dec 22:11 ✅): "Pause" in Session tools keeps the session open and stops
   the clock; the next set resumes it, and both parts count as one session. A gap of over 60 minutes between two sets
   counts as a pause too. Minutes = end - start - paused time; each gap keeps 3 minutes as normal rest. */
const PAUSE_GAP = 60 * 60000, PAUSE_REST = 3 * 60000;
function stampGym() {   // BS85: a session at a gym other than the main one marks the day "gym:<id>" (Day marks, Daily BM)
  const g = gymNow(); if (!g || g.id === settings.gymMain) return; const i = dailyIndexFor(today0()), all = ls.get("gl.marks", {}) || {}, k = dayKey(i);
  if ((all[k] || {}).gym === g.id) return; all[k] = Object.assign({}, all[k], { gym: g.id }); ls.set("gl.marks", all); markMemo = null; try { marksWrite(i); } catch (_) {}
}
function stampSession() {
  try { stampGym(); } catch (_) {}
  const m = ls.get("gl.sess", {}), k = sessKey(), n = Date.now(); m[k] = m[k] || { start: n }; const e = m[k];
  if (e.end && (e.pausedAt || n - e.end > PAUSE_GAP)) e.paused = (e.paused || 0) + Math.max(0, n - e.end - PAUSE_REST);
  delete e.pausedAt; e.end = n; ls.set("gl.sess", m);
}
const sessMins = m => m && m.start && m.end ? Math.max(1, Math.round((m.end - m.start - (m.paused || 0)) / 60000)) : null;
/* GC15 minutes left (Kyle 18 Dec, decisions page: A + D). A: one line on the Train tab with a finish-time range,
   "Finish about 19:40 to 19:55.", from his own pace. D: silent unless he sets a leave-by time (today only) or a closing
   time for the gym he is at; then one warning line when the late end of the range passes it.
   Pace = minutes per logged set. History: earlier sessions in gl.sess (start, end, paused) with 6+ sets and 15+ minutes,
   last 6, low = 25th percentile, high = 75th. Today: elapsed / sets done once 4+ sets are logged; it is blended 50/50
   with history, or used alone (plus and minus 10%) with no history. No history and fewer than 4 sets today: the plan's
   rest times (rest + 0.75 min a set, the Time trim formula), plus 0 to 20%. The range is always 10 minutes or wider. */
const hhmmAt = t => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})$/); if (!m) return null; const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); return d.getTime(); };
function paceHistory(skip) {
  const all = ls.get("gl.sess", {}) || {}, out = [];
  for (const [k, m] of Object.entries(all)) {
    if (k === skip || !m || !m.start || !m.end || m.pausedAt) continue;
    const [w, d] = k.split("|"), mins = sessMins(m), sets = rows.filter(x => String(x.week) === w && x.day === d).reduce((a, x) => a + loggedSets(x), 0);
    if (sets >= 6 && mins >= 15) out.push({ at: m.end, p: mins / sets });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 6).map(o => o.p);
}
const pctl = (a, q) => { const s = a.slice().sort((x, y) => x - y), i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
function finishEst(w, d, now = Date.now()) {
  const k = w + "|" + d, m = (ls.get("gl.sess", {}) || {})[k], rs = dayRows(w, d);
  if (!m || !m.start || m.pausedAt || !rs.length || sessFinished(w, d)) return null;
  const left = rs.reduce((a, x) => a + Math.max(0, x.sets - loggedSets(x)), 0), done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0);
  if (!left) return null;
  const hist = paceHistory(k), el = Math.max(0, ((m.end || now) - m.start - (m.paused || 0)) / 60000), today = done >= 4 && el > 0 ? el / done : null;
  let lo, hi, basis;
  if (hist.length >= 3) { lo = pctl(hist, 0.25); hi = pctl(hist, 0.75); basis = `your last ${hist.length} sessions`;
    if (today) { lo = (lo + today * 0.9) / 2; hi = (hi + today * 1.1) / 2; basis += " and today's pace"; } }
  else if (today) { lo = today * 0.9; hi = today * 1.1; basis = "today's pace so far"; }
  else { const per = rs.filter(x => loggedSets(x) < x.sets).reduce((a, x) => a + (x.sets - loggedSets(x)) * (restSec((prog[x.plain] || {}).rest) / 60 + 0.75), 0) / left; lo = per; hi = per * 1.2; basis = "the plan's rest times. It gets closer after 3 sessions"; }
  let a = left * lo, b = left * hi; if (b - a < 10) { const c = (a + b) / 2; a = Math.max(1, c - 5); b = c + 5; }
  const r5 = t => Math.round(t / 300000) * 300000, from = r5(now + a * 60000), to = Math.max(r5(now + b * 60000), from + 600000);
  const g = gymNow(), lb = settings.leaveBy && settings.leaveBy.day === isoDay(today0()) ? hhmmAt(settings.leaveBy.t) : null, gc = g ? hhmmAt((settings.gymClose || {})[g.id]) : null;
  const lim = [lb && { t: lb, why: "You need to leave by " + settings.leaveBy.t }, gc && { t: gc, why: esc(g.name) + " closes at " + settings.gymClose[g.id] }].filter(Boolean).sort((x, y) => x.t - y.t)[0] || null;
  let warn = "";
  if (lim && now + b * 60000 > lim.t) { const fit = Math.max(0, Math.floor((lim.t - now) / 60000 / ((lo + hi) / 2))), cut = Math.max(1, left - fit);
    warn = `${lim.why}. At your pace, about ${cut} of the ${left} sets left will not fit. Session tools > Time can trim the session.`; }
  return { from, to, left, basis, warn };
}
const finishLine = () => { const e = finishEst(week, day); return e ? `<div class="finline"><b>Finish about ${clockOf(e.from)} to ${clockOf(e.to)}.</b> <span>${e.left} set${e.left === 1 ? "" : "s"} left. From ${e.basis}.</span>${e.warn ? `<div class="finwarn" role="status">${e.warn}</div>` : ""}</div>` : ""; };
const sessPaused = () => (ls.get("gl.sess", {})[sessKey()] || {}).pausedAt || null;
function pauseSession() { const m = ls.get("gl.sess", {}), k = sessKey(); if (!m[k]) return; m[k].pausedAt = Date.now(); ls.set("gl.sess", m); try { ls.del("gl.rest"); } catch (_) {} }
function resumeSession() { const m = ls.get("gl.sess", {}), k = sessKey(); if (!m[k]) return; const e = m[k]; if (e.pausedAt && e.end) e.paused = (e.paused || 0) + Math.max(0, Date.now() - e.end - PAUSE_REST); if (e.pausedAt) e.end = Date.now(); delete e.pausedAt; ls.set("gl.sess", m); }
const pauseBar = () => { const p = sessPaused(); return p ? `<section class="card pausebar"><div><b>Session paused at ${esc(new Date(p).toTimeString().slice(0, 5))}</b><div class="sub">Finish it any time today. Both parts count as one session.</div></div><button type="button" class="btn alt" data-act="resume">Resume</button></section>` : ""; };
const setIdx = (L, s) => L * (1 + (+s.reps + (s.rir === "" ? 0 : +s.rir)) / 30);
// first set of the session against first sets of earlier sessions of the same lift; variant sets only against that variant
function isPR(x) {
  const L = num(x.load); if (L == null) return false;
  const V = vrows(), first = y => y.s.find(z => z.reps !== ""), K = assistK(x), ew = v => K ? Math.max(0.5, K - v) : v;   // assisted: less help = more
  return V.filter(p => (p._real || p) === x && first(p)).some(p => {
    const me = setIdx(ew(sLoad(p, first(p)) ?? L), first(p)); let best = 0, any = false;
    for (const y of V) if ((y._real || y) !== x && keyOf(y) === keyOf(p) && vk(y) === vk(x) && tkey(y) < tkey(x) && first(y) && num(y.load) != null) { any = true; best = Math.max(best, setIdx(ew(sLoad(y, first(y)) ?? num(y.load)), first(y))); }
    return any && me > best * 1.005; });
}
/* strength set (Kyle 15 Dec): a low-rep set near your best, logged with STR in place of an RIR. Its hard-set credit grows with
   its reps: 0.15 per rep, at most 0.5 (1 rep = 0.15, 2 = 0.3, 3 or more = 0.5). Why (Kyle 16 Dec: "use research best
   practices"; "0.5 is way too high" for 1-2 rep sets): 7 sets of 3RM grew muscle like 3 sets of 10RM (Schoenfeld 2014,
   PMID 24714538), i.e. ~0.43 of a set per 3-rep set = ~0.14 per rep; 1RM attempts alone grew muscle less than 4 sets to
   failure (Mattocks 2017, PMID 28463902). The per-rep scale is our own extrapolation [EXTRAPOLATION]. The count is the
   sheet's (Log col W, HARDW below; AU holds the set variants by position, I/K/M/O/Q the reps).
   The coach's load rules and the mid-session drop / raise skip the set (like a variant set), but it feeds the lift's own e1RM and
   PBs (taken as ~1 RIR). Offered on free-weight and machine compounds; anything with a 1-5 rep range or a barbell. */
const HARDW = r => `=MAX(0,${[["I", "J"], ["K", "L"], ["M", "N"], ["O", "P"], ["Q", "R"]].map(([a, b]) => `AND($${a}${r}<>"",$${b}${r}<>"",N($${b}${r})<=3)*1`).join("+")}+${["I", "K", "M", "O", "Q"].map((c, k) => `IFERROR(INDEX(SPLIT($AU${r}&",,,,,",",",TRUE,FALSE),1,${k + 1})="str",FALSE)*MIN(0.5,0.15*N($${c}${r}))`).join("+")}-0.5*(REGEXMATCH($S${r},"(^|[^A-Za-z@-])(G|LB|B|OM)([^A-Za-z]|$)")+REGEXMATCH($S${r},"(^|[^A-Za-z@-])S([^A-Za-z]|$)")))`;
const strOK = x => !isTA(x) && (tagsOf(mk(x)).some(t => ["bar", "smith"].includes(t)) || /bench|squat|deadlift|press|row|pull-?up|dip/i.test(x.plain));
/* session done (Kyle 15 Dec): once a session is finished, the Train tab shows a done screen for that day in place of the
   exercise cards, so it no longer looks like you are still on exercise 5. Each exercise opens its card for edits.
   The week strip builds up: "That's 2 in the books". Finished = every planned set logged, or "Finish" tapped. */
const sdOpen = new Set();
const sessPast = (w, d) => { const i = w === 0 ? DAYI[d] : (w - 1) * 7 + 4 + DAYI[d], dt = dateForIndex(i); return !!dt && dt < today0(); };
// finished = every planned set logged, or "Finish" tapped, or a past day with sets logged (it can't be carried on)
const sessFinished = (w, d) => dayDone(w, d) || (dayRows(w, d).some(loggedSets) && (!!ls.get("gl.fin", {})[w + "|" + d] || sessPast(w, d)));
// 15 Dec 20:31 (Kyle): the exercise list folds; no "in the books" card; the exercise bar goes once the session is done
let sdExOpen = false;
document.addEventListener("toggle", ev => { if (ev.target.matches?.("[data-sdex]")) sdExOpen = ev.target.open; }, true);
// 24-hour local clock (Kyle 17 Dec 22:44: the done and recap screens show when the last set was saved)
const clockOf = t => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
// the done screen: stamp the session end the first time it shows, right after the session (the phone logged a set in the last 30 min)
function sdTime(m) {
  if (!lastSetOf(week, day) && m && m.end && Date.now() - m.end < 30 * 60000) { const n = Date.now(); lastSetWrite(week, day, clockOf(n), m.start ? Math.max(1, Math.round((n - m.start) / 60000)) : null); }
  const fin = lastSetOf(week, day), mins = sessMinOf(week, day), st = m && m.start ? `Started at ${clockOf(m.start)}. ` : "";
  return fin ? `<p class="sub sdtime">${st}Finished at ${esc(fin)}.${mins ? ` Session time ${minsTxt(mins)}.` : ""}</p>` : m && m.end ? `<p class="sub sdtime">${m.start && m.start !== m.end ? st : ""}Last set saved at ${clockOf(m.end)}.</p>` : "";
}
/* GC1 set review (Kyle 17 Dec 22:11 ✅): each logged working set gets a plain label against its plan, and the session gets
   a plan accuracy. Neutral words only, never "mistake". Sets with no rep plan and strength sets get no label.
   On plan = reps in the range and reps in reserve within 1 of the target. Room to add = 2+ reps in reserve over the target,
   or reps over the top of the range. Short = 2+ reps under the range. Close = the rest (1 rep under the range, or 2+ reps
   in reserve under the target). Accuracy = (On plan + half of Close) / labelled sets. */
const SETLAB = { on: "On plan", close: "Close", short: "Short", room: "Room to add" };
function setLabel(x, z) {
  if (!z || z.reps === "" || z.v === "str" || !/\d/.test(String(x.reps || ""))) return null;
  const [lo, hi] = range(x.reps), r = +z.reps, t = rirT(x.rir), qq = String(z.rir).trim();
  if (!isFinite(r)) return null;
  const q = qq === "" ? t : /\+/.test(qq) ? Math.max(5, parseInt(qq) || 5) : +qq; if (!isFinite(q)) return null;
  if (r > hi || q >= t + 2) return "room";
  if (r <= lo - 2) return "short";
  if (r >= lo && Math.abs(q - t) <= 1) return "on";
  return "close";
}
function setReview(rs) {
  const rows = rs.map(x => ({ x, labs: x.s.slice(0, x.sets).map(z => setLabel(x, z)) })).filter(o => o.labs.some(Boolean));
  const all = rows.flatMap(o => o.labs.filter(Boolean)); if (!all.length) return "";
  const n = k => all.filter(l => l === k).length, acc = Math.round((n("on") + n("close") / 2) / all.length * 100);
  const sum = ["on", "close", "short", "room"].filter(k => n(k)).map(k => `${n(k)} ${SETLAB[k].toLowerCase()}`).join(", ");
  return `<details class="card setrev"><summary><h2>Set review</h2><span class="sub">Plan accuracy ${acc}%. ${esc(sum)}.</span></summary>
    <p class="sub">Each working set against its plan: the rep range and the reps in reserve. Close counts as half.</p>
    <div class="srlist">${rows.map(o => `<div class="srrow"><b>${esc(shortName(o.x))}</b><span class="sub">${esc(o.x.reps)} reps, ${esc(o.x.rir)} in reserve</span><div class="srlabs">${o.labs.map((l, k) => l ? `<span class="srl sr-${l}">Set ${k + 1}: ${SETLAB[l]}</span>` : "").join("")}</div></div>`).join("")}</div></details>`;
}
function sessDone(rs, sl) {
  const m = ls.get("gl.sess", {})[sessKey()] || {}, done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0), plan = rs.reduce((a, x) => a + x.sets, 0);
  const hard = rs.reduce((a, x) => a + (num(x.hard) || 0), 0), prs = rs.filter(isPR), mins = sessMins(m);
  const vol = rs.reduce((a, x) => a + x.s.reduce((b, z) => b + (trueLoad(x, sLoad(x, z)) || 0) * (+z.reps || 0), 0), 0);
  const codes = week === 0 ? ["I1", "I2", "I3"] : weekCodes(), fin = codes.filter(c => sessFinished(week, c));
  const nm = c => (week === 0 ? INTRO[c][1] : (sessNames[c] || c)).split(/[:\-–]/)[0].trim();
  const left = codes.filter(c => !fin.includes(c) && !sessPast(week, c));
  return `<section class="card sdone"><div class="sdtop"><span class="sdtick" aria-hidden="true">✓</span><div><div class="nutlabel">Session done</div><h2>${esc(nm(day))}</h2></div></div>
    <div class="kpis"><div class="kpi"><div class="v">${done}<small>/${plan}</small></div><div class="l">Sets</div></div><div class="kpi"><div class="v">${Math.round(hard * 10) / 10}</div><div class="l">Hard sets</div></div><div class="kpi"><div class="v">${mins ?? "–"}</div><div class="l">Minutes</div></div><div class="kpi"><div class="v">${(vol / 1000).toFixed(1)}</div><div class="l">Tonnes</div></div></div>
    ${sdTime(m)}
    ${prs.length ? `<div class="prs"><b>${prs.length} new best${prs.length > 1 ? "s" : ""}</b>${prs.map(x => `<span>${esc(shortName(x))}</span>`).join("")}</div>` : ""}
    <p class="sub sdnext">${left.length ? `Next: ${esc(nm(left[0]))}${week ? " on " + esc(wdName(left[0])) : ""}.` : (week === 0 ? "The intro is done." : `Every session this week is done.<canvas class="pfxstar" data-pfx="pickups/power-star|gold|.5" data-loop="1" aria-hidden="true"></canvas>`)}</p>
    ${enjoyRow(week, day)}
    <div class="ssbtns"><button type="button" class="btn alt" data-act="sdrecap">Recap</button><button type="button" class="btn alt" data-act="shareSession">Share</button></div></section>
    ${setReview(rs)}
    <details class="card sdex" data-sdex ${sdExOpen ? "open" : ""}><summary><h2>Exercises</h2><span class="sub">${sl.length} · tap one to see or change its sets</span></summary><div class="sdlist">${sl.map((g, k) => g.map(x => `<button type="button" data-act="sdopen" data-k="${k}"><b>${esc(shortName(x))}${isPR(x) ? ' <span class="sdpb">PB</span>' : ""}</b><span>${loggedSets(x) ? esc(relabel(mk(x), setsText(x))) : "Not done"}</span><i aria-hidden="true">›</i></button>`).join("")).join("")}</div></details>`;
}
function nutshell() {
  const rs = dayRows(week, day), m = ls.get("gl.sess", {})[sessKey()] || {};
  const done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0), plan = rs.reduce((a, x) => a + x.sets, 0);
  const hard = rs.reduce((a, x) => a + (num(x.hard) || 0), 0), prs = rs.filter(isPR);
  const mins = sessMins(m);
  const vol = rs.reduce((a, x) => a + x.s.reduce((b, z) => b + (trueLoad(x, sLoad(x, z)) || 0) * (+z.reps || 0), 0), 0);
  const nm = (week === 0 ? INTRO[day][1] : (sessNames[day] || day)).split(/[:\-–]/)[0].trim();
  let el = $("nutshell"); if (!el) { el = document.createElement("div"); el.id = "nutshell"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheetbody nut"><div class="nutlabel">${esc(nm)} in a nutshell</div>
    <div class="nutbig num">${done}<small>/${plan} sets</small></div>
    <div class="kpis"><div class="kpi"><div class="v">${Math.round(hard * 10) / 10}</div><div class="l">Hard sets</div></div>
    <div class="kpi"><div class="v">${mins ?? "–"}</div><div class="l">Minutes</div></div>
    <div class="kpi"><div class="v">${(vol / 1000).toFixed(1)}</div><div class="l">Tonnes moved</div></div></div>
    ${sdTime(m)}
    ${prs.length ? `<div class="prs"><b>${prs.length} new best${prs.length > 1 ? "s" : ""}</b>${prs.map(x => `<span>${esc(shortName(x))} · ${esc(fmtL(mk(x), num(x.load) || 0))} × ${esc(x.s[0].reps)}</span>`).join("")}</div>` : `<div class="prs"><b>No new bests</b><span>No lift went above your best today.</span></div>`}
    ${(eqs => eqs.length ? `<div class="eqs">${eqs.map(t => `<p>${esc(t)}</p>`).join("")}</div>` : "")(equivalents(rs, "s|" + sessKey()))}
    ${(ru => ru.length ? `<div class="rankup"><div class="nutlabel">Rank up</div>${ru.map(r => `<div class="rurow">${badgeSVG(r.k, 34)}<b>${esc(r.g)}</b><span>${esc(r.label)}</span></div>`).join("")}</div>` : "")(rankUps())}
    <div class="ssbtns" style="margin-top:18px"><button type="button" class="btn alt" data-act="shareSession">Share</button><button type="button" class="btn alt" data-act="sticker">Sticker</button><button type="button" class="btn" data-act="nutclose">Done</button></div></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
  // the numbers count up when the sheet has arrived; new bests get a small burst (motion lab H1)
  setTimeout(() => { if (!el.classList.contains("on")) return; countUp(el); if (prs.length) celebrate(el.querySelector(".prs b"), 24); }, 430);
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-act=nutclose]")) { $("nutshell")?.classList.remove("on"); } });
/* first-set calibration: if a set was clearly easier or harder than planned, offer a new load for the next sets */
/* first time on a lift and the set was 4+ in reserve: 4+ can mean 5 or 25, and the next load depends on which */
function freshAsk(x) {
  return `<div class="fresh"><div class="pq">First time on this one. About how many reps were left?</div><div class="chips sm">${[[5, "4–6"], [8, "7–10"], [13, "11–15"], [16, "16+"]].map(([v, l]) => `<button type="button" data-a="fresh" data-v="${v}">${l}</button>`).join("")}</div></div>`;
}
function liveCalibrate(x, k) {
  x._bump = null;
  if (k >= x.sets - 1 || isDl(x.week) || x.gap) return;
  if (x.s[k].v === "str") return;   // strength set: no "go lower / go higher" from a near-max single
  const z = x.s[k], q = +z.rir > 4 ? +z.rir : +z.rir >= 4 ? 5 : +z.rir, r = +z.reps, t = rirT(x.rir), [lo, hi] = range(x.reps), w = sLoad(x, z); if (!w) return;
  const K = assistK(x), ew = v => K ? K - v : v;   // assisted machine: work = K - stack, so "stronger" = less help
  const c = ew(w) * (1 + (r + effQ(q)) / 30), st = stepFor(x, w), target = Math.max(lo, Math.min(hi, coach(x).reps || lo));
  const W = snapFrom(ew(c / (1 + (target + t) / 30)), w, st, x), harder = K ? W < w : W > w, easier = K ? W > w : W < w;
  if (q >= t + 2 && harder) x._bump = { up: true, w: W, msg: K ? "Stronger than the plan today. Use less help." : "Stronger than the plan today." };
  else if ((x.week <= 2 ? r < lo : (q <= t - 2 || r < lo)) && easier) x._bump = { up: false, w: W, msg: K ? "Harder than planned. Add a little help to stay on target." : "Heavier than planned. Drop a little to stay on target." };
}
/* G2 (1.75.0): a lift moved in Session tools is picked up (lifts on a bigger shadow) and the other rows slide under it (FLIP) */
function reorderFx(picked, redraw) {
  const q = () => [...document.querySelectorAll("#tools .busyrow[data-r]")], at = new Map(q().map(e => [e.dataset.r, e.getBoundingClientRect().top]));
  redraw();
  if (reduceMotion || !document.body.animate) return;
  q().forEach(e => {
    const y0 = at.get(e.dataset.r); if (y0 == null) return; const dy = y0 - e.getBoundingClientRect().top; if (!dy && +e.dataset.r !== picked) return;
    if (+e.dataset.r === picked) { e.classList.add("lift"); setTimeout(() => e.classList.remove("lift"), 560);
      e.animate([{ transform: `translateY(${dy}px)` }, { transform: `translateY(${dy * .5}px) scale(1.04) rotate(-1.5deg)`, offset: .4 }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.3,.9,.4,1)" }); }
    else e.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 420, delay: 40, easing: "cubic-bezier(.34,1.2,.5,1)", fill: "backwards" });
  });
  if (picked != null) haptic("tap");
}
document.addEventListener("change", ev => {   // GC15 D: leave-by (today only) and the closing time of the gym you are at
  const t = ev.target; if (t.id === "leaveBy") { settings.leaveBy = t.value ? { day: isoDay(today0()), t: t.value } : null; saveSettings(); trainHeader(); }
  else if (t.id === "gymClose" && gymNow()) { const c = Object.assign({}, settings.gymClose); if (t.value) c[gymNow().id] = t.value; else delete c[gymNow().id]; settings.gymClose = c; saveSettings(); trainHeader(); }
});
function openTools() {
  const k = week + "|" + day, m = ls.get("gl.mode", {})[k] || {}, rs = dayRows(week, day);
  let el = $("tools"); if (!el) { el = document.createElement("div"); el.id = "tools"; el.className = "sheet"; document.body.append(el); }
  const ch = (key, opts) => `<div class="chips eq" style="--n:${opts.length}" data-mode="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(m[key] || "") === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="toolsclose" aria-label="Close">✕</button><h2>Session tools</h2><span></span></div><div class="sheetbody">
    <section class="card"><h2>Time</h2><p class="sub">Trims isolation sets first. The first big lift stays whole.</p>${ch("time", [["", "Full"], [60, "60 min"], [45, "45 min"], [35, "35 min"]])}</section>
    <section class="card"><h2>Leave by</h2><p class="sub">Only used for a warning. When the late end of your finish time passes it, the Train tab says how many sets will not fit.</p><div class="lbrow"><label>Today I need to leave by <input type="time" id="leaveBy" value="${esc(settings.leaveBy && settings.leaveBy.day === isoDay(today0()) ? settings.leaveBy.t : "")}"></label>${gymNow() ? `<label>${esc(gymNow().name)} closes at <input type="time" id="gymClose" value="${esc((settings.gymClose || {})[gymNow().id] || "")}"></label>` : ""}</div></section>
    <section class="card"><h2>Low-priority day</h2><p class="sub">A short session for a rough day. 25–35 min: the first 2 machine exercises for the main muscle, 2–3 sets at 0–1 RIR, drop set or partials on the last set. On a day with the effort cap, sets stop with 2+ reps in reserve.</p><div class="chips eq" style="--n:2" data-lpd="1"><button type="button" data-v="0" class="${m.lpd ? "" : "on"}">Normal</button><button type="button" data-v="1" class="${m.lpd ? "on" : ""}">Low-priority</button></div></section>
    <section class="card"><h2>Energy</h2><p class="sub">80%: one set less on isolation. 60%: one set less on everything but the first big lift.</p>${ch("energy", [["", "100%"], [80, "80%"], [60, "60%"]])}</section>
    <section class="card"><h2>Away from your gym?</h2><p class="sub">Pick what the gym has. Each exercise you cannot do shows the closest swap for the same muscles.</p><div class="chips eq" style="--n:2" data-mode="kit">${Object.entries(KITS).map(([v, l]) => `<button type="button" data-v="${v}" class="${(m.kit || "full") === v ? "on" : ""}">${l}</button>`).join("")}</div></section>
    ${(ls.get("gl.sess", {})[sessKey()] || {}).start && !sessFinished(week, day) ? `<section class="card"><h2>Finish later today</h2><p class="sub">Stops the session clock. Come back later today and carry on; both parts count as one session.</p>${sessPaused() ? `<button type="button" class="btn alt full" data-act="resume">Resume now</button>` : `<button type="button" class="btn alt full" data-act="pause">Pause the session</button>`}</section>` : ""}
    <section class="card"><h2>Share this workout</h2><p class="sub">A link a friend can open in one tap. People without the app see a preview page.</p><button type="button" class="btn alt full" data-act="steal">Share link</button></section>
    <section class="card"><h2>Equipment busy?</h2><p class="sub">Tap Later to move a lift to the end. Warm-ups follow the new order.</p><div class="plist">${rs.filter(x => loggedSets(x) < x.sets).map(x => `<div class="busyrow" data-r="${x.r}"><b>${esc(shortName(x))}</b><button type="button" class="btn alt" data-busy="${x.r}">Later</button><button type="button" class="btn alt" data-busyswap="${x.r}">Swap</button></div>`).join("") || `<p class="sub">Everything is done.</p>`}</div>
    ${(ls.get("gl.order", {})[k] || []).length ? `<button type="button" class="btn alt full" data-act="resetorder" style="margin-top:10px">Back to the planned order</button>` : ""}</section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("#tools button, [data-act=toolsclose]"); if (!t) return;
  ev.stopImmediatePropagation();
  const k = week + "|" + day;
  if (t.dataset.act === "toolsclose") { $("tools").classList.remove("on"); render(); return; }
  if (t.dataset.act === "steal") return shareWorkout(t);
  if (t.dataset.act === "pause") { pauseSession(); $("tools").classList.remove("on"); render(); return; }
  if (t.dataset.act === "resume") { resumeSession(); $("tools").classList.remove("on"); render(); return; }
  const lp = t.closest("[data-lpd]"); if (lp) { setLpd(k, t.dataset.v === "1"); openTools(); return; }
  const mc = t.closest("[data-mode]");
  if (mc) { const all = ls.get("gl.mode", {}), m = all[k] || {}; m[mc.dataset.mode] = mc.dataset.mode === "kit" ? (t.dataset.v === "full" ? null : t.dataset.v) : (t.dataset.v ? +t.dataset.v : null); all[k] = m; ls.set("gl.mode", all); openTools(); return; }
  if (t.dataset.busy || t.dataset.busyswap) {
    const r = +(t.dataset.busy || t.dataset.busyswap), rs = dayRows(week, day), all = ls.get("gl.order", {});
    if (t.dataset.busy) { const ord = rs.map(x => x.r).filter(v => v !== r); ord.push(r); all[k] = ord; ls.set("gl.order", all); reorderFx(r, openTools); return; }
    $("tools").classList.remove("on"); openPicker("swap", rows.find(x => x.r === r)); return;
  }
  if (t.dataset.act === "resetorder") { const all = ls.get("gl.order", {}); delete all[k]; ls.set("gl.order", all); reorderFx(null, openTools); }
}, true);
function autoAdvance(x) {
  const rs = dayRows(week, day), sl = slides(rs), k = slideIx(rs, x), g = sl[k] || [x];
  const sn = ssNext(x), partner = sn && sn.y !== x ? sn.y : null;
  if (partner) { setTimeout(() => document.querySelector(`.card[data-i="${rows.indexOf(partner)}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 500); return; }
  if (!g.every(y => y.sets && loggedSets(y) >= y.sets)) return;
  const nx = sl.findIndex((h, j) => j > k && h.some(y => loggedSets(y) < y.sets));
  if (nx >= 0) setTimeout(() => goEx(nx), 700);
}
async function setPlain(x, plain, note) {
  { const g = gymNow(), o = x.orig || x.plain; if (g && g.id !== settings.gymMain && /^swap:/.test(note || "") && plain !== o) { g.has[o] = false; g.swaps[o] = plain; saveSettings(); } }
  x.plain = plain; x.notes = note; x.last = ""; x.vs = "";
  const v = D.log[x.r - 5]; if (v) { while (v.length < 27) v.push(""); v[26] = plain; v[19] = note; v[6] = ""; } ls.set("gl.cache", D);
  render();
  if (await enqueue([{ range: `Log!AA${x.r}`, values: [[plain]] }, { range: `Log!T${x.r}`, values: [[textSafe(note)]] }])) {
    try { const [v2] = await getRanges([`Log!G${x.r}:G${x.r}`]); x.last = (v2[0] || [])[0] || ""; if (D.log[x.r - 5]) D.log[x.r - 5][6] = x.last; ls.set("gl.cache", D); if (route === "train") render(); } catch (_) {}
  }
}
/* one way to swap: the row's exercise changes at once (card, L/R boxes, coach, sets). An alt that is not in the
   Library yet joins it with the muscle credit of the exercise it replaces, so search and Plan › Exercises find it. */
async function swapTo(x, name, cred) {
  pracTick("swap");
  if (!libList().some(e => e.name === name)) { const src = libList().find(e => e.name === x.orig) || libList().find(e => e.name === x.plain); ensureLibrary(name, cred || (src ? src.cred : MUSC.map(() => 0))); }
  const keep = x.notes && !/^swap:/.test(x.notes) ? " · " + x.notes : (x.notes || "").split(" · ").slice(1).map(t => " · " + t).join("");
  x._bump = null; x._fresh = null; x._fwd = name !== x.orig && laterSlots(x).length ? name : "";
  await setPlain(x, name, name === x.orig ? keep.replace(/^ · /, "") : "swap: " + name + keep);
}
/* partials and stretch hold on the last set (Kyle 14-15 Dec): a compact rolling number strip right under the last set,
   in place of the fixed "4 / 5 / 6 partials" and "15 s" chips. Any count or any number of seconds can be logged
   (he held 8 s of a planned 15 s). Tokens stay LP<n> and SH<n> in the Log flag column. Tap the picked number again to clear. */
// 1.124.0 (Kyle 16 Dec): an arrow at the right edge shows that the strip scrolls to bigger numbers; it goes at the end
document.addEventListener("scroll", ev => { const r = ev.target; if (r.classList && r.classList.contains("roll")) r.parentElement.classList.toggle("end", r.scrollLeft + r.clientWidth >= r.scrollWidth - 4); }, true);
/* Kyle 16 Dec 18:03: extra rest-pause reps on the last set sit on its reps box as a small count, like an app's message badge.
   Stored as the token RP<n> in the Log flag column (S), like LP<n> partials; nothing in the hard-set formula reads it. */
const rpOf = x => +((String(x.flag || "").match(/(?:^|\s)RP(\d+)/) || [])[1] || 0);
const rpBadge = x => { const n = rpOf(x); return n && modsOf(x.name).includes("RP") ? `<b class="rpb num" aria-label="plus ${n} rest-pause reps">${n}</b>` : ""; };
/* F6 = C (Kyle 17 Dec 18:53): all modifiers of the last set show at once as number boxes side by side; any number can be
   typed ("better freedom for the user"). Units are written out: "seconds", never a bare "s". Tokens stay RP<n>, LP<n>, SH<n>. */
const FINBOX = [["RP", 50, "Rest-pause reps"], ["LP", 30, "Partial reps"], ["SH", 120, "Stretch hold, seconds"]];
function finRow(x) {
  const mods = modsOf(x.name), fl = String(x.flag || ""), ks = FINBOX.filter(k => mods.includes(k[0]));
  if (!ks.length) return "";
  const cur = t => +((fl.match(new RegExp("(?:^|\\s)" + t + "(\\d+)")) || [])[1] || 0);
  return `<div class="finall">${ks.map(([t, max, lbl]) => `<label class="fdbox"><span class="fl">${lbl}</span><input inputmode="numeric" data-fnum="${t}" data-max="${max}" value="${cur(t) || ""}" placeholder="0" aria-label="${lbl}"></label>`).join("")}${mods.includes("RP") ? `<p class="hint fdhint">Rest-pause: put your set in the reps box above. Here, add up only the reps after the pauses (for example 5 + 3 = 8).</p>` : ""}</div>`;   // Kyle 17 Dec 19:02: he typed set + pauses (11 + 7) as 18
}
document.addEventListener("change", ev => { const i = ev.target.closest && ev.target.closest("[data-fnum]"); if (!i) return; const cardEl = i.closest(".card[data-i]"); if (!cardEl) return;
  const x = rows[+cardEl.dataset.i], t = i.dataset.fnum, v = Math.max(0, Math.min(+i.dataset.max || 99, Math.round(num(i.value) || 0))), f = String(x.flag || "").split(/\s+/).filter(Boolean).filter(z => !new RegExp("^" + t + "\\d").test(z));
  x.flag = (v ? [...f, t + v] : f).join(" "); keepTyped(cardEl, () => { cardEl.outerHTML = card(x, rows.indexOf(x)); }, x); writeLog(x, "flags"); });   // drawn again so the rest-pause badge shows; typed reps stay
function rollSnap() { document.querySelectorAll(".roll").forEach(r => { const on = r.querySelector(".on") || r.children[r.dataset.roll === "SH" ? 9 : 2]; if (on) r.scrollLeft = on.offsetLeft - r.clientWidth / 2 + on.offsetWidth / 2; }); }
/* TR6 (lab 2): after a swap the card turns over once, so the change of exercise is seen and not missed */
function swapFlip(x) {
  if (reduceMotion) return;
  const el = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`); if (!el || !el.animate) return;
  el.animate([{ transform: "perspective(900px) rotateY(-88deg)", opacity: .3 }, { transform: "perspective(900px) rotateY(8deg)", opacity: 1, offset: .7 }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.3,.9,.4,1)" });
}
/* keep a swap in later weeks (Kyle 15 Dec: the D2 card still said T-bar row although he uses another machine every week).
   Later rows of the same day and the same planned lift, with no sets logged, take the new exercise. */
const laterSlots = x => x.week >= 1 ? rows.filter(y => y !== x && y.week > x.week && y.day === x.day && y.orig === x.orig && !loggedSets(y)) : [];
async function swapForward(x) {
  const name = x._fwd, ys = laterSlots(x); x._fwd = ""; if (!name || !ys.length) return render();
  const data = [];
  for (const y of ys) { y.plain = name; y.notes = "swap: " + name; y.last = ""; const v = D.log[y.r - 5]; if (v) { while (v.length < 27) v.push(""); v[26] = name; v[19] = y.notes; }
    data.push({ range: `Log!AA${y.r}`, values: [[name]] }, { range: `Log!T${y.r}`, values: [[textSafe(y.notes)]] }); }
  x._fwdDone = ys.length; ls.set("gl.cache", D); render(); await enqueue(data);
}
const MUSC = ["Chest - upper","Chest - mid/lower","Quads - vasti","Quads - rectus femoris","Hamstrings","Adductors","Glutes","Calves - gastrocnemius","Front delts","Side delts","Rear delts","Lats","Upper back","Traps","Biceps","Triceps - long head","Triceps - lateral/medial","Forearms","Abs","Lower back","Neck","Hip flexors","Shins","Calves - soleus"];
/* built-in catalogue (exercises.js): listed next to the person's Library; written to the Library tab only when used */
const CAT_K = ["cu", "cm", "qv", "qr", "hm", "ad", "gl", "ca", "fd", "sd", "rd", "la", "ub", "tr", "bi", "tl", "tm", "fa", "ab", "lb", "nk", "hf", "sh", "so"];
/* Library credit columns: the first 19 muscles in B:T, the 5 added by EQ5 (16 Dec 2026: lower back, neck, hip flexors,
   shins, calves - soleus) in AH:AL, after the weekly-set columns V:AG, so no sheet formula moves. */
const LIBX = 33, lcol = k => k < 19 ? 1 + k : LIBX + k - 19;
const libCredOf = v => MUSC.map((_, k) => num((v || [])[lcol(k)]) || 0);
function libCredSet(v, cred) { while (v.length < LIBX + 5) v.push(""); cred.forEach((c, k) => v[lcol(k)] = String(c)); }
const libCredRanges = (row, cred) => [{ range: `Library!B${row}:T${row}`, values: [cred.slice(0, 19)] }, { range: `Library!AH${row}:AL${row}`, values: [MUSC.slice(19).map((_, k) => cred[19 + k] || 0)] }];
const CAT = (window.GN_EXERCISES || []).map(([name, c, tags, al]) => { const cred = CAT_K.map(() => 0); String(c).split(" ").forEach(t => { const [k, h] = t.split(":"), i = CAT_K.indexOf(k); if (i >= 0) cred[i] = h ? 0.5 : 1; }); return { name, cred, tags, al: al || "", cat: true }; });
const catOf = n => CAT.find(e => e.name.toLowerCase() === String(n).toLowerCase());
/* name first, then the other names (aliases) */
const catMatch = n => { const q = String(n).toLowerCase().trim(); return catOf(q) || CAT.find(e => e.al && e.al.toLowerCase().split(" · ").includes(q)); };
const catList = () => { const have = new Set([...libList(), ...altList()].map(e => e.name.toLowerCase())); return CAT.filter(e => !have.has(e.name.toLowerCase())); };
const libList = () => (D.lib || []).filter(v => v[0]).map(v => ({ name: v[0], cred: libCredOf(v) }));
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
      <div class="f wide"><label>Extras<span class="u">Tap all that apply.</span></label><div class="chips modpick">${["DS", "RP", "LP", "SH", "BFR"].map(k => `<button type="button" data-pmod="${k}" aria-pressed="${(pick.mods || []).includes(k)}" class="${(pick.mods || []).includes(k) ? "on" : ""}">${modBadge(k, MODFULL[k])}</button>`).join("")}</div></div>
      <div class="f wide"><label for="pSS">Superset or giant set with</label><select id="pSS" class="txt"><option value="">No superset</option>${dayRows(week, day).filter(y => loggedSets(y) < y.sets || !y.sets).map(y => `<option value="${y.r}" ${String(pick.ssWith || "") === String(y.r) ? "selected" : ""}>${esc(nice(y.plain))}${ssOf(y) ? " (already in a superset)" : ""}</option>`).join("")}</select></div>
      <div class="g2"><div class="f tile"><label for="pReps">Reps</label><input id="pReps" type="text" class="txt" value="${esc(pick.reps)}" style="text-align:center"></div>
      <div class="f tile"><label for="pRir">RIR</label><input id="pRir" type="text" class="txt" value="${esc(pick.rir)}" style="text-align:center"></div></div>
      <button type="button" class="btn full" data-act="paddok" style="margin-top:12px">Add to ${week === 0 ? INTRO[day][1].split(":")[0] : (sessNames[day] || day).split(" - ")[0]}</button>`;
  } else {
    body = `<input id="pSearch" type="search" class="search" placeholder="Search exercises" value="${esc(pick.q)}" autocomplete="off">${fgrpChips(pick.g, "pg")}${kitChips(pick.k)}<div class="plist" id="plist">${plistHTML()}</div>`;
  }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="pback" aria-label="Back">${pick.custom || pick.chosen ? "‹" : "✕"}</button><h2>${esc(title)}</h2><span></span></div><div class="sheetbody">${body}</div>`;
}
function simil(a, b) { let d = 0, na = 0, nb = 0; for (let k = 0; k < a.length; k++) { d += a[k] * b[k]; na += a[k] * a[k]; nb += b[k] * b[k]; } return na && nb ? d / Math.sqrt(na * nb) : 0; }
/* muscle filter for exercise lists: a lift is in a group when it is a main muscle there (credit 1), or the group holds its biggest credit */
const FGRP = [["Chest", [0, 1]], ["Back", [11, 12, 13, 19, 20]], ["Shoulders", [8, 9, 10]], ["Arms", [14, 15, 16, 17]], ["Quads", [2, 3]], ["Hams + glutes", [4, 5, 6]], ["Calves", [7, 22, 23]], ["Abs", [18, 21]]];
const inGrp = (cred, g) => { const ix = (FGRP.find(f => f[0] === g) || [])[1]; if (!ix) return true; const mx = Math.max(...cred); return ix.some(k => cred[k] === 1 || (mx > 0 && cred[k] === mx)); };
const fgrpChips = (cur, attr) => `<div class="chips fgrp" role="group" aria-label="Filter by muscle"><button type="button" data-${attr}="" class="${cur ? "" : "on"}">All</button>${FGRP.map(([g]) => `<button type="button" data-${attr}="${esc(g)}" class="${cur === g ? "on" : ""}">${esc(g)}</button>`).join("")}</div>`;
const normQ = t => String(t || "").toLowerCase().replace(/[()\-–,]/g, " ").replace(/\s+/g, " ").trim();
// Kyle 17 Dec 18:25: the name itself must contain every typed word (anywhere, any order). Other names (aliases) do not count.
const qHit = (name, q) => { const n = normQ(name); return normQ(q).split(" ").every(w => !w || n.includes(w)); };
/* the plan's Alt 1 / Alt 2 that are not in the Library yet: searchable too, with the muscle credit of the lift they replace */
function altList() {
  const have = new Set(libList().map(e => e.name.toLowerCase())), out = [];
  for (const [plain, p] of Object.entries(prog)) for (const a of [p.alt1, p.alt2]) { if (!a || have.has(a.toLowerCase())) continue; const src = libList().find(e => e.name === plain); have.add(a.toLowerCase()); out.push({ name: a, cred: src ? src.cred : MUSC.map(() => 0), alt: true }); }
  return out;
}
/* Kit filter in Add exercise and Swap (1.49.0; roadmap "Equipment tags: other places to use them"): a second chip row
   under the muscle chips. It reads the equipment tags (Machines col K for your own lifts, the catalogue's tags for the rest). */
const PKITS = [["machine", "Machine", ["pin", "plate", "smith"]], ["cable", "Cable", ["cable"]], ["free", "Free weights", ["bar", "free"]], ["bw", "Bodyweight", ["bw"]]];
const inKit = (name, k) => { const want = (PKITS.find(p => p[0] === k) || [])[2]; if (!want) return true; const ce = catOf(name), t = ce ? String(ce.tags || "").split(",") : tagsOf(name); return want.some(w => t.includes(w)); };
const kitChips = cur => `<div class="chips fgrp" role="group" aria-label="Filter by equipment"><button type="button" data-pk="" class="${cur ? "" : "on"}">Any kit</button>${PKITS.map(([k, l]) => `<button type="button" data-pk="${k}" class="${cur === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
function plistHTML() {
  const q = pick.q;
  let list = [...libList(), ...altList(), ...catList()].filter(e => qHit(e.name, q) && inGrp(e.cred, pick.g) && inKit(e.name, pick.k));
  // Kyle 17 Dec 18:25: the muscle order stays while typing; only names that contain the typed text show
  if (pick.mode === "swap") { const me = libList().find(e => e.name === pick.x.plain); if (me) { list = list.filter(e => e.name !== me.name).map(e => ({ ...e, sim: simil(me.cred, e.cred) })).sort((a, b) => b.sim - a.sim); return `<div class="nutlabel" style="margin:6px 0">Same muscles first</div>` + (list.length ? "" : `<div class="empty" style="padding:16px">No match.</div>`) + list.map(e => `<button type="button" data-pick="${esc(e.name)}"><b>${esc(nice(e.name))}${e.sim > 0.8 ? ` <em class="rk">Match</em>` : ""}</b><span>${esc(credText(e.cred))}</span></button>`).join("") + (q ? `<button type="button" data-act="pnew"><b>＋ New exercise: ${esc(q)}</b><span>Name it and pick the muscles it trains</span></button>` : ""); } }
  return (list.map(e => `<button type="button" data-pick="${esc(e.name)}"><b>${esc(nice(e.name))}</b><span>${esc(credText(e.cred))}</span></button>`).join("") || `<div class="empty" style="padding:16px">No match.</div>`)
    + `<button type="button" data-act="pnew"><b>＋ New exercise${pick.q ? ": " + esc(pick.q) : ""}</b><span>Name it and pick the muscles it trains</span></button>`;
}
// mods = modifier tags (DS, MR, LP, SH, BFR); ssRow = the Log row of today's exercise to superset with (it gets the same letter)
async function addExercise(name, sets, reps, rir, mods = [], ssRow = 0) {
  const used = new Set(D.log.map((v, i) => (v && v[0] !== undefined && v[0] !== "") ? i + 5 : 0));
  let r = ADD0; while (r <= ADDN && used.has(r)) r++;
  if (r > ADDN) { alertMsg("The sheet has no free rows for added exercises."); return; }
  const w = [], partner = ssRow ? rows.find(y => y.r === ssRow) : null; let ssTag = "";
  if (partner) {
    let l = ssOf(partner);
    if (!l) { const have = new Set(dayRows(week, day).map(ssOf).filter(Boolean)); l = "ABCDEFGHIJ".split("").find(c => !have.has(c)); const pv = D.log[partner.r - 5];
      // the partner's name gets the letter before its other tags: "Leg curl [LP]" -> "Leg curl (SS-B) [LP]"
      const nn = partner.name.replace(/(\s*\[(?:LP|SH|DS|MR|RP|BFR)\])*(\s*\(added\))?$/, m => " (SS-" + l + ")" + m); pv[2] = nn; w.push({ range: `Log!C${partner.r}`, values: [[nn]] }); }
    ssTag = " (SS-" + l + ")";
  }
  const full = name + ssTag + mods.map(k => " [" + k + "]").join("") + " (added)";
  const v = [String(week), day, full, String(sets), reps, rir, "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", name];
  D.log[r - 5] = v; ls.set("gl.cache", D); digest();
  { const rs = dayRows(week, day); curEx = slideIx(rs, rs.find(x => x.r === r)); } render();
  await enqueue([...w, { range: `Log!A${r}:F${r}`, values: [[week, day, full, sets, reps, rir]] }, { range: `Log!AA${r}`, values: [[name]] }]);
}
async function ensureLibrary(name, cred) {
  if (libList().some(e => e.name.toLowerCase() === name.toLowerCase())) return;
  let i = (D.lib || []).findIndex(v => !v || !v[0]); if (i < 0) i = (D.lib || []).length;
  if (LIB0 + i > LIBN) return;
  const v = [name], c = MUSC.map((_, k) => cred[k] || 0); libCredSet(v, c); (D.lib = D.lib || [])[i] = v; ls.set("gl.cache", D);
  await enqueue([{ range: `Library!A${LIB0 + i}`, values: [[name]] }, ...libCredRanges(LIB0 + i, c)]);
}
function alertMsg(t) { $("banner").innerHTML = `<div class="msg bad">${esc(t)}</div>`; }
document.addEventListener("click", async ev => {
  const b = ev.target.closest("#picker button"); if (!b || !pick) return;
  ev.stopImmediatePropagation();
  const act = b.dataset.act;
  if (b.dataset.pk != null) { pick.k = b.dataset.pk; b.parentElement.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === b)); $("plist").innerHTML = plistHTML(); return; }
  if (b.dataset.pg != null) { pick.g = b.dataset.pg; b.parentElement.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === b)); $("plist").innerHTML = plistHTML(); return; }
  if (act === "pback") { if (pick.custom) pick.custom = null; else if (pick.chosen) pick.chosen = null; else return closePicker(); return drawPicker(); }
  if (act === "pnew") { pick.custom = { name: pick.q, cred: MUSC.map(() => 0) }; return drawPicker(); }
  if (b.dataset.mc != null) { const k = +b.dataset.mc, c = pick.custom; c.name = $("cName").value; c.cred[k] = c.cred[k] === 0 ? 1 : c.cred[k] === 1 ? 0.5 : 0; return drawPicker(); }
  if (act === "pcustomok") {
    const c = pick.custom; c.name = $("cName").value.trim();
    if (!c.name) { $("cName").focus(); return; }
    if (!c.cred.some(Boolean)) { b.textContent = "Pick at least one muscle"; return; }
    await ensureLibrary(c.name, c.cred); pick.custom = null; return choose(c.name, c.cred);
  }
  if (b.dataset.pick) { const e = [...libList(), ...altList(), ...catList()].find(z => z.name === b.dataset.pick); return choose(e.name, e.cred); }
  if (b.closest("[data-pf=sets]")) { pick.sets = +b.dataset.v; pick.ssWith = $("pSS")?.value || ""; return drawPicker(); }
  if (b.dataset.pmod) { const m = pick.mods = pick.mods || [], k = b.dataset.pmod; m.includes(k) ? m.splice(m.indexOf(k), 1) : m.push(k); pick.ssWith = $("pSS")?.value || ""; return drawPicker(); }
  if (act === "paddok") { const reps = $("pReps").value.trim() || "8-12", rir = $("pRir").value.trim() || "1-2", n = pick.sets || 3, nm = pick.chosen.name, mods = (pick.mods || []).slice(), ssr = +($("pSS")?.value || 0); closePicker(); return addExercise(nm, n, reps, rir, mods, ssr); }
}, true);
document.addEventListener("input", ev => { if (ev.target.id === "pSearch" && pick) { pick.q = ev.target.value; $("plist").innerHTML = plistHTML(); } });
function choose(name, cred) {
  if (pick.mode === "swap") { const x = pick.x; closePicker(); return swapTo(x, name, cred); }
  if (!libList().some(e => e.name === name)) ensureLibrary(name, cred);
  pick.chosen = { name, cred }; pick.sets = 3; pick.reps = "8-12"; pick.rir = "1-2"; drawPicker();
}
function flash(setEl, t) { let e = setEl.querySelector(".err"); if (!e) { e = document.createElement("span"); e.className = "err"; setEl.append(e); } e.textContent = t; nope(setEl); }
/* AP22: a wrong entry shakes side to side, like a head that says no, with its own vibration. */
function nope(el) {
  haptic("nope"); if (reduceMotion || !el || !el.animate) return;
  el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(3px)" }, { transform: "none" }], { duration: 360, easing: "ease-out" });
}
function draftLoad(x) { const d = ls.get("gl.loaddraft", {}); d[x.r] = x.load; ls.set("gl.loaddraft", d); }

document.addEventListener("change", async ev => {
  const el = ev.target;
  if (el.dataset.hm) {   // hours + minutes boxes -> decimal hours
    const fEl = el.closest(".f"), box = el.closest(".hm"), h = box.querySelector("[data-hm=h]").value.trim(), m = box.querySelector("[data-hm=m]").value.trim(), fx = fEl.querySelector(".fx");
    if (h === "" && m === "") { if (dval(tDay, el.dataset.col) !== "") queueCell(el.dataset.col, "", fEl); return; }
    const H = num(h || "0"), Mi = num(m || "0");
    if (H == null || Mi == null || Mi > 59 || H > 24) { fEl.classList.add("bad"); fx.classList.add("bad"); fx.textContent = "Hours 0–24, minutes 0–59"; return; }
    fEl.classList.remove("bad"); fx.classList.remove("bad"); const v = String(Math.round((H + Mi / 60) * 100) / 100);
    if (String(dval(tDay, el.dataset.col)) !== v) queueCell(el.dataset.col, v, fEl); return;
  }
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
  if (el.dataset.set === "coach" || el.dataset.set === "coachOwn") { settings[el.dataset.set] = coachCode(el.value); saveSettings(); render(); demoLibLoad(true); return; }
  if (el.dataset.set) { settings[el.dataset.set] = el.value.trim(); saveSettings(); if (el.dataset.set === "sheetId") refresh(true); if (["height", "age"].includes(el.dataset.set) && nutriApply()) render(); return; }
  if (el.dataset.act === "bwnow") { const v = num(el.value); if (v == null || v < 25 || v > 350) { if (el.value.trim()) nope(el); return; } setTodayWeight(v); if (nutriApply()) render(); return; }
  if (el.dataset.act === "start") { const r = tgtRow("Week 1 start"); if (!el.value) return; D.targets[r - 1][1] = el.value; digest(); if (await enqueue([{ range: `Targets!B${r}`, values: [[el.value]] }])) refresh(false); return; }
  if (el.dataset.act === "rnote") { const r = WR0 + pWeek; enqueue([{ range: `'Weekly Review'!BP${r}`, values: [[textSafe(el.value.trim())]] }]); return; }
  // train
  const cardEl = el.closest(".card[data-i]"); if (!cardEl) return;
  const x = rows[+cardEl.dataset.i];
  if (el.dataset.a === "load") { x.load = el.value.trim(); draftLoad(x); const pl = cardEl.querySelector("[data-plates]"), nh = platesLine(x, num(el.value)); if (pl) pl.outerHTML = nh || "<span data-plates></span>"; else if (nh) cardEl.querySelector(".load").insertAdjacentHTML("beforebegin", nh); const wl = cardEl.querySelector("[data-wu]"); if (wl) wl.outerHTML = wuLine(x, num(el.value)) || "<span data-wu></span>"; return; }
  if (el.dataset.a === "horn") return;
  if (el.dataset.a === "variant") { const c = el.closest(".card[data-i]"); eqOpen.add(x.plain); if (el.value === "__new") x._vnew = true; else { x._vnew = false; setVariant(x, el.value); } if (c) c.outerHTML = card(x, rows.indexOf(x)); return; }
  if (el.dataset.a === "sides") { const mp0 = minPlate(mk(x)); saveMach(mk(x), { 8: el.value }); if (mp0) saveMach(mk(x), { 3: plateStep(mk(x), mp0) }); x._sidehint = el.value === "uni"; const c = el.closest(".card[data-i]"); if (c) c.outerHTML = card(x, rows.indexOf(x)); return; }
  if (el.dataset.a === "mstepin") { const v = num(el.value); if (v > 0 && v < 100) { saveMach(mk(x), { 3: String(v) }); x._setup = false; el.blur(); setTimeout(() => { const c = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`); if (c) c.outerHTML = card(x, rows.indexOf(x)); }, 0); } return; }
  if (el.dataset.a === "notes" || el.dataset.a === "swap") {
    if (el.dataset.a === "swap" && el.value === "__other") { el.value = ""; openPicker("swap", x); return; }
    if (el.dataset.a === "swap" && el.value === "__undo") { el.value = ""; await setPlain(x, x.orig, ""); return; }
    if (el.dataset.a === "swap") { if (!el.value) return; const nm = el.value; el.value = ""; await swapTo(x, nm); swapFlip(x); return; }   // the card becomes the new exercise at once (was: a note only, so sets still counted for the old one)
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
  const el = ev.target;
  if (el.dataset.hm) {   // jump to minutes once the hours are clear (2+ or two digits); save when typing stops
    if (el.dataset.hm === "h" && (el.value.length >= 2 || +el.value >= 3)) el.closest(".hm").querySelector("[data-hm=m]").focus();
    if (el.dataset.hm === "m" && el.value.length > 2) el.value = el.value.slice(0, 2);
    clearTimeout(el._t); el._t = setTimeout(() => el.dispatchEvent(new Event("change", { bubbles: true })), 1200); return;
  }
  if (!el.dataset.col || !el.dataset.type || ["time","hours"].includes(el.dataset.type)) return;
  clearTimeout(el._t); el._t = setTimeout(() => el.dispatchEvent(new Event("change", { bubbles: true })), 1200);
});


/* the tick lands like a stamp on the set that was saved just now */
function savedFx(i, k, t0) {
  const dt = Date.now() - t0; if (reduceMotion || dt > 600) return;
  const el = document.querySelector(`.card[data-i="${i}"] .set[data-k="${k}"]`); if (el) { el.style.setProperty("--fxd", -dt + "ms"); el.classList.add("justsaved"); }   // PX36 orb burst removed in 1.120.0 (Kyle 16 Dec)
}
/* a set that makes a new best gets a sticker slapped on its card (motion lab E2). The sticker sits above the page,
   so it stays when the card is drawn again. With reduced motion it shows and goes with no movement. */
/* ===== Pixel effects, game layer only (new bests, streaks, badges, cards, session end). pfx.js loads on first use.
   pfxPlay(canvas, name, options, cfg) draws one pixelfx effect; cfg: ramp (brand colour), scale (css px per effect px),
   smooth (soft look), loop, speed, onEnd. pfxAt(el, ...) plays a one-shot centred over an element and removes itself. ===== */
const PFX_RAMP = { orange: ["#140804", "#4a1606", "#a8300e", "#FF5A1F", "#ff9a5c", "#ffd2b0", "#fff6ee"], cyan: ["#031416", "#073c40", "#0E9EA4", "#19D3DA", "#8cf2f4", "#e8ffff"], pink: ["#16020a", "#4a0626", "#a8124e", "#FF2E7E", "#ff8ab4", "#ffe0ec"], gold: ["#140c00", "#4a3000", "#a86c00", "#E8A100", "#ffd25a", "#fff4c8"], mono: ["#0e0e0e", "#3a3833", "#7a756c", "#b9b3a6", "#ECE8DF", "#ffffff"] };
let pfxWait = null;
function pfxLoad() {
  return pfxWait || (pfxWait = new Promise((ok, no) => { if (window.GNPFX) return ok();
    const sc = document.createElement("script"); sc.src = "pfx.js?v=" + (CFG.version || ""); sc.onload = () => ok(); sc.onerror = () => { pfxWait = null; no(new Error("pfx.js did not load")); }; document.head.append(sc); }));
}
function pfxPal(def, ramp) {
  const r = PFX_RAMP[ramp], hx = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), lum = c => { const [a, b, d] = hx(c); return (0.299 * a + 0.587 * b + 0.114 * d) / 255; };
  return def.map(c => { const t = Math.min(0.999, lum(c)) * (r.length - 1), k = Math.floor(t), A = hx(r[k]), B = hx(r[k + 1]); return "#" + A.map((v, n) => Math.round(v + (B[n] - v) * (t - k)).toString(16).padStart(2, "0")).join(""); });
}
function pfxPlay(cv, name, o = {}, cfg = {}) {
  let stopped = false, raf = 0;
  if (!featOn("effects")) return () => {};
  pfxLoad().then(() => {
    if (stopped || !cv.isConnected) return;
    const P = window.GNPFX, mod = P.fx[name]; if (!mod) return;
    const m = mod.meta, [w, h] = m.size, [ox, oy] = m.origin || [w / 2, h / 2], opts = Object.assign({ x: ox, y: oy }, o), sc = cfg.scale || 2;
    if (cfg.ramp && m.options && m.options.palette) opts.palette = pfxPal(m.options.palette, cfg.ramp);
    cv.width = w; cv.height = h; cv.style.width = w * sc + "px"; cv.style.height = h * sc + "px"; cv.style.imageRendering = cfg.smooth ? "auto" : "pixelated"; if (cfg.smooth) cv.style.filter = "blur(.6px) saturate(1.15)";
    const g = cv.getContext("2d"), fr = P.createFrame(w, h), img = new ImageData(w, h), fx = P.createFx(mod, opts), dur = m.duration || 1;
    const paint = () => { P.clearFrame(fr); fx.draw(fr); P.composite(fr, img.data, null); g.putImageData(img, 0, 0); };
    if (reduceMotion) { fx.update(dur * 0.6); paint(); return; }   // one still frame
    let last = performance.now();
    const step = t => { if (stopped) return; if (!cv.isConnected) { stopped = true; return; }
      try { const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t; fx.update(dt * (cfg.speed || 1)); paint();
        if (!(m.loop || cfg.loop) && fx.t >= dur + 0.05) { stopped = true; cfg.onEnd && cfg.onEnd(); return; } raf = requestAnimationFrame(step);
      } catch (e) { stopped = true; cfg.onEnd && cfg.onEnd(); } };
    raf = requestAnimationFrame(step);
  }).catch(() => { cfg.onEnd && cfg.onEnd(); });
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
function pfxAt(el, name, o, cfg = {}) {
  if (reduceMotion || !el) return;
  const r = el.getBoundingClientRect(), cv = document.createElement("canvas"); cv.className = "pfxfly"; cv.setAttribute("aria-hidden", "true");
  cv.style.left = (r.left + r.width / 2 + (cfg.dx || 0)) + "px"; cv.style.top = (r.top + r.height / 2 + (cfg.dy || 0)) + "px";
  document.body.append(cv); pfxPlay(cv, name, o, Object.assign({}, cfg, { onEnd: () => cv.remove() })); setTimeout(() => cv.remove(), 8000);
}
/* loops that sit in a page (data-pfx="name|ramp|scale|smooth"): started after each render */
function pfxScan(root) {
  if (!featOn("effects")) return;
  (root || document).querySelectorAll("canvas[data-pfx]:not([data-on])").forEach(cv => { cv.dataset.on = "1"; const [name, ramp, sc, sm] = cv.dataset.pfx.split("|");
    let o = {}; try { o = JSON.parse(cv.dataset.pfxo || "{}"); } catch (_) {}
    pfxPlay(cv, name, o, { ramp: ramp || "", scale: +sc || 1, smooth: sm === "1", loop: cv.dataset.loop === "1", onEnd: () => { if (cv.dataset.once === "1") cv.remove(); } }); });
}
/* PX8, PX9: a fire beside the session streak. It grows with the streak; from 30 it is a brazier. No fire under 2 (a broken streak shows nothing). */
/* PX33: on a rest day the Train tab is iced over; it thaws on the next training day. */
function tabFrost() {
  const a = document.querySelector('#tabs a[data-r="train"]'); if (!a || !D) return;
  let rest = false; try { const p = planFor(today0()); rest = !!p && !p.pre && !p.code && rows.some(loggedSets); } catch (_) {}
  const cv = a.querySelector("canvas.pfxfrost");
  if (rest && !cv) { a.insertAdjacentHTML("beforeend", `<canvas class="pfxfrost" data-pfx="status/frozen|cyan|.6" aria-hidden="true"></canvas>`); a.classList.add("iced"); pfxScan(a); }
  else if (!rest && cv) { cv.remove(); a.classList.remove("iced"); }
}
/* PX27: each finished round of a superset from the second one shows x2, x3 as a combo counter. */
function comboFx(x, i) {
  if (reduceMotion) return; let nx = null; try { nx = ssNext(x); } catch (_) {}
  if (!nx || !nx.round) return; const n = loggedSets(x); if (n < 2) return;
  pfxAt(document.querySelector(`.card[data-i="${i}"]`) || $("view"), "ui/combo-counter", { count: n, label: "ROUND" }, { ramp: "orange", scale: 1.3, dy: -40 });
}
/* PX30: the first time a deload week opens on Train, feathers burst: it is lighter on purpose. Once per week. */
function deloadFx() {
  if (reduceMotion || !week || !isDl(week)) return; const seen = ls.get("gl.dlfx", []); if (seen.includes(week)) return;
  ls.set("gl.dlfx", [...seen, week].slice(-12)); setTimeout(() => pfxAt($("top") || $("view"), "holy/feather-burst", {}, { ramp: "cyan", scale: 1.8, dy: 120 }), 350);
}
/* PX39: from 100 logged sessions an aurora moves behind the header of You. */
function auroraHead() {
  let n = 0; try { n = new Set(rows.filter(loggedSets).map(x => x.week + "|" + x.day)).size; } catch (_) {}
  return n >= 100 ? `<canvas class="pfxaur" data-pfx="weather/aurora|cyan|1.25" aria-hidden="true"></canvas>` : "";
}
function streakFire(n) {
  if (n < 2) return "";
  return n >= 30 ? `<canvas class="pfxfire big" data-pfx="fire/brazier|orange|.36" aria-hidden="true"></canvas>`
    : `<canvas class="pfxfire" data-pfx="fire/campfire|orange|${(0.22 + Math.min(n, 29) / 29 * 0.16).toFixed(2)}" data-pfxo='{"height":${Math.round(14 + Math.min(n, 29) / 29 * 14)}}' aria-hidden="true"></canvas>`;
}
function pbFx(i) {
  const card = document.querySelector(`.card[data-i="${i}"]`); if (!card) return;
  const r = card.getBoundingClientRect(), el = document.createElement("div");
  el.className = "pbstick"; el.setAttribute("role", "status"); el.textContent = "New best"; haptic("pb");
  el.style.left = Math.max(8, r.right - 132) + "px"; el.style.top = Math.max(70, Math.min(innerHeight - 160, r.top + 10)) + "px";
  document.body.append(el); haptic("ok"); celebrate(el, 18);
  pfxAt(el, "ui/crit-number", { text: "PB!", label: "NEW" }, { ramp: "orange", scale: 1.5, dx: -70, dy: 70 });   // PX1
  setTimeout(() => el.classList.add("off"), 2400); setTimeout(() => el.remove(), 2900);
}
/* ================= Whoop import (zip from Whoop's data export) ================= */
function loadFflate() { return window.fflate ? Promise.resolve(window.fflate) : new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "vendor/fflate.min.js"; sc.onload = () => ok(window.fflate); sc.onerror = no; document.head.append(sc); }); }
function parseCSV(t, dl = ",") {
  const out = []; let row = [], f = "", q = false;
  t = String(t || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === dl) { row.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); out.push(row); row = []; f = ""; } else f += c; }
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
/* Garmin and Fitbit (roadmap 33): same design as Whoop, from each brand's own data export. Field names follow the
   exports as documented by users; missing fields are skipped, never guessed. */
const WEAR_HOW = {
  Whoop: { fills: "sleep, recovery, strain and workouts", get: ["Whoop app → More → App Settings → Data Export.", "Open the email on this phone.", "Tap Choose zip and pick the file."] },
  Garmin: { fills: "sleep, steps, resting heart rate and calories", get: ["Garmin account → Data Management → Export Your Data.", "Open the email link on this phone.", "Tap Choose zip and pick the file."] },
  Fitbit: { fills: "sleep, steps, resting heart rate and calories", get: ["Google Takeout → select Fitbit only → export.", "Open the email link on this phone.", "Tap Choose zip and pick the file."] }
};
const jparse = t => { try { return JSON.parse(t); } catch (_) { return null; } };
const locHM = v => { if (v == null || v === "") return ""; if (typeof v === "number") { const d = new Date(v); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); } const m = String(v).match(/T?(\d{2}):(\d{2})/); return m ? m[1] + ":" + m[2] : ""; };
const hrs = (sec, div = 3600) => sec == null || sec === "" || isNaN(+sec) ? "" : String(Math.round(+sec / div * 100) / 100);
function garminRows(files) {
  const out = {}, put = (d, c, v) => { if (v === "" || v == null || (typeof v === "number" && isNaN(v))) return; (out[d] = out[d] || {})[c] = String(v); };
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
  const out = {}, put = (d, c, v) => { if (v === "" || v == null || (typeof v === "number" && isNaN(v))) return; (out[d] = out[d] || {})[c] = String(v); };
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
  const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') : v, lines = [["Date", ...cols.map(c => c[1])].map(q).join(",")];
  (D.daily || []).forEach((row, i) => { const vals = cols.map(c => String(dval(i, c[0]) ?? "")); if (vals.some(v => v !== "")) lines.push([isoOf(dateForIndex(i)), ...vals].map(q).join(",")); });
  return lines.join("\n");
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
    let [map, brand] = wearRows(files), matched = ""; const data = []; let days = 0;
    if (!brand) { const g = genericRows(files); if (!Object.keys(g.out).length) { say("No columns found that the app can read. The file needs a date column and one of: sleep, HRV, resting heart rate, steps."); return; } map = g.out; brand = "File"; matched = " Matched: " + g.used.join("; ") + "."; }
    D.daily.forEach((row, i) => {
      const v = map[isoOf(dateForIndex(i))]; if (!v) return; days++;
      for (const [c, val] of Object.entries(v)) { if (dval(i, c) !== "" && ls.get("gl.whoopOverwrite") !== true) continue; data.push({ range: `Daily!${c}${D0 + i}`, values: [[val]] }); }
    });
    if (!data.length) { say((days ? "Nothing new: those days are already filled." : "No " + (brand === "File" ? "" : brand + " ") + "days inside the block dates yet.") + matched); return; }
    say("Saving " + data.length + " values…");
    const ok = await enqueue(data);
    say((ok ? `${brand}: ${data.length} values over ${days} day${days > 1 ? "s" : ""}.` : "Saved on this phone; it goes to the sheet when you are back online.") + matched);
    if (ok) refresh(false);
  } catch (e) { say("Could not read that file. Use the zip or the CSV file from your wearable's data export."); }
}
document.addEventListener("change", ev => { if (ev.target.id === "whoopFile" && ev.target.files[0]) importWhoop(ev.target.files[0], $("whoopStatus")); });
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=dailycsv]"); if (!b || !D) return; ev.stopImmediatePropagation();
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([dailyCsv()], { type: "text/csv" })); a.download = "gym-nut-daily-" + isoOf(new Date()) + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}, true);

/* SC23 export everything (Kyle 17 Dec 22:11 ✅). The sheet already holds the data; this adds what lives only on the phone
   and a file other apps import. Sets use the Strong CSV layout (Date, Workout Name, ... RPE), which Hevy also reads. */
const csvCell = v => { const t = String(v ?? ""); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function setsCsv() {
  const out = [["Date", "Workout Name", "Duration", "Exercise Name", "Set Order", "Weight", "Reps", "Distance", "Seconds", "Notes", "Workout Notes", "RPE"]];
  const all = [...rows, ...(typeof hrows !== "undefined" ? hrows : [])].filter(y => y && y.s && loggedSets(y));
  for (const y of all) { const i = y.week === 0 && !y.arch ? DAYI[y.day] : (y.week - 1) * 7 + 4 + DAYI[y.day], dt = start ? isoOf(dateForIndex(i)) + " 00:00:00" : "";
    const wn = (y.arch ? y.arch + " " : "") + (y.week === 0 ? "Intro" : "W" + y.week) + " " + y.day;
    y.s.forEach((z, k) => { if (z.reps === "") return; const L = sLoad(y, z); out.push([dt, wn, "", nice(stripTags(y.name)), k + 1, L ?? "", z.reps, "", "", k === 0 ? (y.notes || "") : "", "", z.rir === "" || z.rir == null ? "" : Math.max(0, 10 - +z.rir)]); }); }
  return out.map(r => r.map(csvCell).join(",")).join("\n");
}
function exportData() {
  const keep = {}; for (const k of Object.keys(localStorage)) if (k.startsWith("gl.") && !/^gl\.(auth|signedIn|authErr|cache|queue)$/.test(k)) { try { keep[k] = JSON.parse(localStorage.getItem(k)); } catch (_) { keep[k] = localStorage.getItem(k); } }
  return { app: "Gym Nut", version: CFG.version, exported: new Date().toISOString(), sheetId: settings.sheetId, phone: keep, sheetCopy: D, waitingChanges: queue };
}
async function exportAll() {
  const ff = await loadFflate(), en = t => ff.strToU8(t);
  const z = ff.zipSync({ "sets-strong-format.csv": en(setsCsv()), "daily.csv": en(D ? dailyCsv() : ""), "gym-nut-everything.json": en(JSON.stringify(exportData(), null, 1)),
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
  try { layoutP = null; const m = await layoutRead(), ids = (m.sheets || []).filter(z => SC24_TABS.includes(z.properties.title)).map(z => z.properties.sheetId);
    if (ids.length) await api("POST", ":batchUpdate", { requests: ids.map(sheetId => ({ deleteSheet: { sheetId } })) }); } catch (_) {}
  const sid = settings.sheetId;
  alert("Done. Your training sheet is still in your Google Drive" + (sid ? " (docs.google.com/spreadsheets/d/" + sid + ")" : "") + ". Delete it there if you want it gone too.");
  queue.length = 0; ls.set("gl.queue", queue); await signOutAll(); return true;
}
/* ================= onboarding (first open after sign-in) =================
   One question per screen, so each answer feels like it counts. Answers stay on this phone (settings):
   name, gender (sets the body map and strength standards), height in cm, units, goals (pick order kept:
   goals[0] is the main one). Weight goes to today's Daily row in kg, only if the person moved the wheel.
   Wearable is not asked: it starts as None and the last screen says where to change it. */
const GENDERS = [["male", "Male"], ["female", "Female"], ["nonbinary", "Non-binary"], ["other", "Other"], ["na", "Prefer not to say"]];
const GOALS = [
  ["muscle", "Build muscle", "Size and shape", '<path d="M7 14c-2-1-3-4-1-6s4-1 5 0l2 2c2-2 5-2 7 0s1 6-2 7l-5 2H8z"/>'],
  ["strength", "Get stronger", "Lift heavier", '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>'],
  ["fatloss", "Lose fat", "Lean out", '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3 0-3-1-5 1-8z"/>'],
  ["fitness", "Get fitter", "All-round fitness", '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'],
  ["cardio", "Better cardio", "Heart and lungs", '<path d="M3 12h4l2-5 4 10 2-5h6"/>'],
  ["health", "Health", "Live longer, feel better", '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'],
  ["sport", "Sport", "Perform in my sport", '<path d="M5 19 19 5M14 5h5v5M5 14v5h5"/>'],
  ["mobility", "Mobility", "Move freely through full range", '<path d="M12 4v4M8 21l4-8 4 8M5 10l7 2 7-2"/><circle cx="12" cy="3" r="1"/>']
];
const OB_MUSCLES = ["Chest", "Back", "Shoulders", "Quads", "Glutes", "Hamstrings", "Biceps", "Triceps", "Calves", "Abs"];
const PRI_LABEL = { Chest: "Chest", Back: "Back", Quads: "Quads", Shoulders: "Shoulders", Biceps: "Arms", Triceps: "Arms", Hamstrings: "Hamstrings + glutes", Glutes: "Hamstrings + glutes", Calves: "Calves" };
const OB = ["hello", "name", "gender", "age", "height", "weight", "act", "goals", "focus", "prio", "exp", "sched", "split", "start", "gym", "why", "phone", "done"];
// pages where one tap answers and moves on: no Continue button (a second tap on it skipped a page)
const OB_AUTO = ["gender", "act", "focus", "exp", "start"];
// activity outside training (for the calorie target): steps a day is the plain measure people know
// keys match settings.activity in the calorie code (desk, some, most, hard)
const OB_ACT = [["desk", "Mostly sitting", "Desk job, under 5,000 steps a day"], ["some", "Some walking", "5,000 to 8,000 steps"], ["most", "On my feet a lot", "8,000 to 12,000 steps"], ["hard", "Physical job", "Over 12,000 steps, or manual work"]];
/* muscle focus presets: a starting order for the ranking, which they can still drag. Plain reasons, no science claims */
const OB_FOCUS = [
  ["bigger", "Look bigger for less", "Shoulders, back, arms: the size people see.", ["Shoulders", "Back", "Triceps", "Chest", "Biceps", "Quads", "Glutes", "Hamstrings", "Calves", "Abs"]],
  ["balanced", "Balanced", "Chest, back and legs first. Even growth.", ["Chest", "Back", "Quads", "Shoulders", "Hamstrings", "Glutes", "Biceps", "Triceps", "Calves", "Abs"]],
  ["lower", "Glutes and legs", "Lower body first, upper body kept strong.", ["Glutes", "Quads", "Hamstrings", "Back", "Shoulders", "Chest", "Calves", "Abs", "Triceps", "Biceps"]],
  ["upper", "Upper body", "Chest, back and shoulders first.", ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Quads", "Hamstrings", "Glutes", "Abs", "Calves"]],
  ["arms", "Arms", "Biceps and triceps first.", ["Biceps", "Triceps", "Shoulders", "Back", "Chest", "Quads", "Hamstrings", "Glutes", "Calves", "Abs"]]
];
const WDN3 = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const OB_EXP = [["start", "Just starting", "new", "New to the gym"], ["lt1", "Under a year", "new", "Still learning the lifts"], ["1to3", "1 to 3 years", "int", "The lifts feel natural"], ["3plus", "3 years or more", "adv", "Gains come slowly now"]];
/* splits the block builder can make. Rules (Hypertrophy Encyclopedia 1.6, 1.7, 8.2, Part 9): frequency spreads the weekly sets,
   so each muscle 2-3x a week; at most ~11 sets per muscle per session; short sessions favour full body;
   new lifters need less volume, so 3 full-body days is the start point even when more days are free. */
const SPLITS = {
  fb1: { days: 1, name: "Full body ×1", code: "F", why: "One full session a week keeps what you have and still builds a little." },
  fb2: { days: 2, name: "Full body ×2", code: "FF", why: "Every muscle twice a week. Most results for the least gym time." },
  fb3: { days: 3, name: "Full body ×3", code: "FFF", why: "Everything three times a week. Short, focused sessions." },
  ul4: { days: 4, name: "Upper / Lower", code: "ULUL", why: "Upper one day, lower the next. Each muscle twice a week with room to push hard." },
  ulppl5: { days: 5, name: "Upper / Lower + Push / Pull / Legs", code: "ULPPL", why: "Five days, each muscle about twice a week." },
  ppl6: { days: 6, name: "Push / Pull / Legs ×2", code: "PPLPPL", why: "Six days, every muscle twice. Most volume, for people who love the gym." }
};
const SPLIT_BY_DAYS = { 1: "fb1", 2: "fb2", 3: "fb3", 4: "ul4", 5: "ulppl5", 6: "ppl6", 7: "ppl6" };
const SPLIT_DAYS = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
function splitRecs(exp, days, mins) {
  const tier = (OB_EXP.find(e => e[0] === exp) || [])[2] || "int", main = SPLIT_BY_DAYS[days] || "fb3", out = [];
  if (tier === "new" && days >= 5) out.push(["fb3", "Start here: three full-body days. Add days once the weights stop moving."]);
  if (mins && mins <= 45 && days >= 4 && !out.length) out.push(["fb3", "Short sessions work best as full body."]);
  out.push([main, days === 7 ? "Six days of lifting and one full rest day. Muscle grows between sessions." : ""]);
  if (days >= 4 && days <= 6 && !out.some(o => o[0] === SPLIT_BY_DAYS[days - 1])) out.push([SPLIT_BY_DAYS[days - 1], "One day fewer, same results if life gets busy."]);
  return out.slice(0, 3);
}
const WEAR_SRC = ["None", "Whoop", "Garmin", "Fitbit", "Apple Watch", "Other"];
let ob = null, obInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); obInstall = e; });

/* haptics: Android has navigator.vibrate. iPhone Safari (iOS 18+) gives a light tap when a switch checkbox toggles,
   so a hidden one is clicked. Off with settings.haptics = false. */
/* AP25: each big moment has its own pattern (Android). iPhone has one tap strength, so there the count of taps differs. */
const HAP = { pb: [14, 40, 14, 40, 36], done: [24, 70, 24, 70, 60], badge: [8, 30, 8, 30, 8, 30, 24], nope: [28, 46, 28] }, HAPN = { pb: 3, done: 3, badge: 4, nope: 2 };
const haptic = (() => { let lb; return (kind = "tick") => {
  if (settings.haptics === false) return;
  try {
    if (navigator.vibrate) { navigator.vibrate(HAP[kind] || (kind === "ok" ? [10, 50, 16] : kind === "tap" ? 14 : 6)); return; }
    if (!lb) { const box = document.createElement("div"), i = document.createElement("input"); box.setAttribute("aria-hidden", "true"); box.style.cssText = "position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none"; i.type = "checkbox"; i.setAttribute("switch", ""); i.id = "gnHap"; i.tabIndex = -1; lb = document.createElement("label"); lb.htmlFor = "gnHap"; box.append(i, lb); document.body.append(box); }
    lb.click(); if (kind === "ok") setTimeout(() => lb.click(), 90); for (let n = 1; n < (HAPN[kind] || 0); n++) setTimeout(() => lb.click(), n * 95);
  } catch (_) {}
}; })();

const cmToFtIn = cm => { const t = Math.round(cm / 2.54); return [Math.floor(t / 12), t % 12]; };
const kgToStLb = kg => { const t = Math.round(kg / 0.45359237); return [Math.floor(t / 14), t % 14]; };
const hLabel = (cm, u) => u === "ftin" ? (([f, i]) => `${f}′ ${i}″`)(cmToFtIn(cm)) : Math.round(cm) + " cm";
const wLabel = (kg, u) => u === "lb" ? Math.round(kg / 0.45359237) + " lb" : u === "st" ? (([s, l]) => `${s} st ${l} lb`)(kgToStLb(kg)) : (Math.round(kg * 2) / 2) + " kg";
function genderSet(g) {
  settings.gender = g;
  if (g === "male") { settings.figure = "m"; settings.std = "m"; }
  else if (g === "female") { settings.figure = "f"; settings.std = "f"; }
  else settings.figure = "n";
  saveSettings();
}
// Me › Profile: gender sets the body map and strength standards; the two rows under it can override each one
/* Me > Profile > Muscle ranking (1.48.0): the ranking from setup can now be changed later. The list is a draft until Save:
   a ranking that was never saved stays unsaved (the Sunday review and the sheet stay as they are). Save writes
   settings.priority; the next load makes the Weekly Review follow the top 3 (syncReview). */
let prioDraft = null;
// no ranking saved yet: the list starts with the 3 groups the Sunday review uses now, so Save with the same top 3 changes nothing in the sheet
const prioCur = () => { const base = ((settings.priority || []).length ? settings.priority : D && D.rvHead ? reviewMuscles() : []).filter(m => OB_MUSCLES.includes(m)); return base.concat(OB_MUSCLES.filter(m => !base.includes(m))); };
function prioRow() {
  const cur = prioCur(), list = prioDraft || cur, dirty = !!prioDraft && (prioDraft.join() !== cur.join() || !(settings.priority || []).length), saved = (settings.priority || []).length > 0;
  return `<div class="f wide" data-k="muscle ranking priority priorities focus top three order review"><label>Muscle ranking<span class="u">${saved ? "Your top 3 lead your Sunday review and new blocks." : "Not set. Your Sunday review uses the plan's own 3 groups."} Move a muscle with the arrows.</span></label>
    <ol class="prk" id="prioList">${list.map((m, n) => `<li class="${n < 3 ? "top" : ""}"><em>${n + 1}</em><b>${m}</b><button type="button" data-act="prioup" data-v="${m}" aria-label="Move ${m} up"${n === 0 ? " disabled" : ""}>↑</button><button type="button" data-act="priodn" data-v="${m}" aria-label="Move ${m} down"${n === list.length - 1 ? " disabled" : ""}>↓</button></li>`).join("")}</ol>
    ${dirty ? `<p class="sub">Saving changes the 3 review groups in your sheet's Weekly Review tab to ${list.slice(0, 3).join(", ")}, with 2 anchor lifts each from your own plan.</p><div class="chips eq" style="--n:2"><button type="button" data-act="priosave" class="on">Save ranking</button><button type="button" data-act="priocancel">Cancel</button></div>` : ""}</div>`;
}
function profileRows() {
  const gs = settings.goals || [];
  return `<div class="f wide" data-k="gender sex male female"><label>Gender<span class="u">Sets the body map and standards below.</span></label><div class="chips" data-set="gender">${GENDERS.map(([v, l]) => `<button type="button" data-v="${v}" class="${settings.gender === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide" data-k="activity steps job active outside calories"><label>Activity outside the gym<span class="u">Sets your calorie target.</span></label><div class="chips">${OB_ACT.map(([v, l]) => `<button type="button" data-act="actset" data-v="${v}" class="${settings.activity === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide" data-k="issues injury injuries pain joint knee shoulder back neck wrist ankle hip"><label>Existing issues<span class="u">Pick the kind of issue, then where. Active pain: new blocks leave out lifts that load it. Train flags those lifts in your plan now.</span></label>${issuesHTML()}</div>
    <div class="f wide" data-k="goals aim"><label>Goals<span class="u">Pick all that fit. The first leads.</span></label><div class="chips">${GOALS.map(([v, l]) => { const n = gs.indexOf(v); return `<button type="button" data-act="goaltog" data-v="${v}" class="${n >= 0 ? "on" : ""}">${n >= 0 ? n + 1 + " · " : ""}${l}</button>`; }).join("")}</div></div>
    ${prioRow()}
    <div class="f wide" data-k="body map muscle map figure drawing"><label>Body map<span class="u">Changes the drawing only.</span></label><div class="chips eq" style="--n:3" data-set="figure">${[["m", "Male"], ["f", "Female"], ["n", "Neutral"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${(settings.figure || "m") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="f wide" data-k="strength standards score rank compare"><label>Strength standards<span class="u">Who your strength score compares you with.</span></label><div class="chips eq" style="--n:2" data-set="std">${[["m", "Men's"], ["f", "Women's"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${(settings.std || "m") === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
}
/* wearable-only fields on Today: hidden when the wearable is None (they can be turned back on in Check-in fields) */
/* optional extras: fields that failed the Recovery research as inputs to a decision (Recovery Encyclopedia 24.1, 24.10).
   No rule reads them. Imports still store them. A new person starts with them off and can switch any of them on
   (Me › Check-in fields); a log that already shows them keeps them. The label says in plain words how far to trust each. */
const EXTRA_F = { T: "brand score", W: "not checked", X: "rough, ±3–6%", Y: "trend only", AD: "brand value", AF: "brand score", AG: "rough", AH: "brand score", AI: "rough", AJ: "rough", AK: "rough", AM: "rough", AN: "rough", AP: "activity only", AO: "activity only", AY: "follows heart rate" };
const WEAR_ONLY = ["T", "U", "V", "W", "X", "Y", "AD", "AF", "AG", "AH", "AI", "AJ", "AK", "AM", "AN", "AP", "AQ", "AR", "AS", "AT", "AU", "AV", "AO", "AW", "AY"];
function sourceSet(src) {
  const was = settings.source, hs = new Set(settings.hideF || []);
  settings.source = src;
  if (src === "None") WEAR_ONLY.forEach(c => hs.add(c));
  else if (was === "None" || !was) WEAR_ONLY.forEach(c => EXTRA_F[c] ? hs.add(c) : hs.delete(c));
  settings.hideF = [...hs]; saveSettings();
}

/* ================= Preview as a new user (owner) =================
   Puts this phone's own data aside (every gl.* key except the Google sign-in), so the app opens exactly as it does for
   a friend: sheet setup, onboarding, empty log. Exit puts everything back. Nothing in the owner's sheet changes; a sheet
   made during the preview is a new file in the owner's Drive. */
const PV_KEEP = ["gl.auth", "gl.email", "gl.signedIn", "gl.authstate", "gl.authErr"], PV_BAK = "glpreview.backup";
const glKeys = () => Object.keys(localStorage).filter(k => k.startsWith("gl.") && !PV_KEEP.includes(k));
function previewStart() {
  if (queue.length) return alertMsg ? alertMsg("Wait until every change is saved, then try again.") : null;
  const bak = {}; for (const k of glKeys()) bak[k] = localStorage.getItem(k);
  localStorage.setItem(PV_BAK, JSON.stringify(bak));
  for (const k of glKeys()) localStorage.removeItem(k);
  ls.set("gl.preview", true); location.hash = ""; location.reload();
}
function previewExit() {
  const bak = JSON.parse(localStorage.getItem(PV_BAK) || "null"); if (!bak) { ls.del("gl.preview"); return location.reload(); }
  for (const k of glKeys()) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(bak)) localStorage.setItem(k, v);
  localStorage.removeItem(PV_BAK); location.hash = "#me"; location.reload();
}
function previewBar() {
  if (!ls.get("gl.preview") || $("pvbar")) return;
  const b = document.createElement("div"); b.id = "pvbar"; b.innerHTML = `<span>New-user preview</span><button type="button" data-act="pvexit">Exit</button>`; document.body.append(b);
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=pvstart],[data-act=pvexit]"); if (!b) return; ev.stopImmediatePropagation(); b.dataset.act === "pvstart" ? previewStart() : previewExit(); }, true);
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
    fbIn = { rows: v.slice(1).filter(r => r[ix.note]).map(r => ({ t: r[ix.t] || "", screen: r[ix.screen] || "", kind: r[ix.kind] || "", note: r[ix.note] || "", name: r[ix.name] || "Someone", ver: r[ix.ver] || "" })).reverse() };
  } catch (e) { fbIn = { rows: [], err: "Could not read friends' feedback: " + (e.msg || e.code || "error") }; }
}
function friendFeedbackSec() {
  if (settings.sheetMode === "own") return "";
  if (!fbIn) { fbIn = { loading: true, rows: [] }; loadFriendFeedback().then(() => { if (route === "me") render(); }); }
  const seen = ls.get("gl.fbseen", 0), n = fbIn.rows.length, fresh = Math.max(0, n - seen);
  return meSec("friends", (fresh ? `<span class="fbbadge">${fresh} new</span> ` : "") + (fbIn.loading ? "Loading…" : n ? n + " note" + (n > 1 ? "s" : "") + " from friends' Feedback button" : "Notes from friends' Feedback button show here"), `
    ${fbIn.err ? `<p class="sub mrow">${esc(fbIn.err)}</p>` : ""}
    ${fbIn.rows.slice(0, 60).map((r, k) => `<div class="mrow fbitem${k < fresh ? " new" : ""}"><div class="fbmeta"><b>${esc(r.name)}</b><span>${esc(r.kind)} · ${esc(r.t)}</span></div><p>${esc(r.note)}</p><div class="fbwhere">${esc(r.screen)}${r.ver ? " · v" + esc(r.ver) : ""}</div></div>`).join("")}
    <button type="button" class="btn alt full" data-act="fbinload" style="margin-top:8px">Refresh</button>`);
}
document.addEventListener("toggle", ev => { if (ev.target.dataset && ev.target.dataset.ms === "friends" && ev.target.open && fbIn && fbIn.rows) ls.set("gl.fbseen", fbIn.rows.length); }, true);
document.addEventListener("click", async ev => { const b = ev.target.closest("[data-act=fbinload]"); if (!b) return; ev.stopImmediatePropagation(); b.textContent = "Loading…"; await loadFriendFeedback(); ls.set("gl.fbseen", fbIn.rows.length); render(); }, true);
/* ================= Old workouts import (Strong, Hevy, any spreadsheet saved as CSV) =================
   One row per set goes to a History tab. Nothing in Log changes. Field names follow real exports:
   Strong: Date, Workout Name, Duration, Exercise Name, Set Order, Weight, Reps, Distance, Seconds, Notes, Workout Notes, RPE
   Hevy: title, start_time, end_time, description, exercise_title, superset_id, exercise_notes, set_index, set_type, weight_kg|weight_lbs, reps, distance_km, duration_seconds, rpe */
const HIST = "History", HIST_HEAD = ["Date", "Time", "Source", "Workout", "Exercise", "Set", "Type", "Weight kg", "Reps", "RPE", "RIR", "Distance", "Seconds", "Notes", "Matches"];
const LB = 0.45359237, MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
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
const kgOf = (w, unit) => { const n = num(w); if (n == null) return ""; return Math.round((/lb/i.test(unit) ? n * LB : n) * 100) / 100; };
// generic header names, lower case, without spaces or symbols
const GEN = { date: /^(date|day|workoutdate|starttime|datetime|when)$/, ex: /^(exercise|exercisename|exercisetitle|movement|lift|name)$/, w: /^(weight|load|kg|weightkg|lbs|lb|weightlbs|weightlb|resistance)$/,
  reps: /^(reps|rep|repetitions)$/, set: /^(set|sets|setorder|setindex|setno|setnumber)$/, rpe: /^(rpe)$/, rir: /^(rir|repsinreserve)$/, notes: /^(notes|note|comment|comments)$/, wo: /^(workout|workoutname|title|session)$/ };
function histRows(text, unit) {   // -> {source, rows:[...HIST_HEAD order], err}
  const first = text.replace(/^﻿/, "").split(/\r?\n/)[0] || "", dl = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : first.includes("\t") && !first.includes(",") ? "\t" : ",";
  const recs = parseCSV(text, dl), H = Object.keys(recs[0] || {}), has = k => H.includes(k), out = [];
  if (!recs.length) return { err: "The file has no rows." };
  if (has("exercise_title") && has("start_time")) {
    const wk = H.find(h => /^weight_(kg|lbs?)$/.test(h)) || "weight_kg";
    for (const r of recs) { const d = histDate(r.start_time); if (!d || !r.exercise_title) continue;
      const ty = (r.set_type || "normal").toLowerCase();
      out.push([d[0], d[1], "Hevy", r.title || "", r.exercise_title, (+r.set_index || 0) + 1, ty === "dropset" ? "drop" : ty, kgOf(r[wk], wk), nz(r.reps), nz(r.rpe), "", num(r.distance_km) || "", num(r.duration_seconds) || "", r.exercise_notes || "", ""]); }
    return { source: "Hevy", rows: out };
  }
  if (has("Exercise Name") && has("Set Order") && has("Date")) {
    let n = {};
    for (const r of recs) { const d = histDate(r.Date); if (!d || !r["Exercise Name"]) continue;
      if (/^rest timer$/i.test(r["Exercise Name"]) || (!num(r.Reps) && !num(r.Weight) && !num(r.Seconds) && !num(r.Distance))) continue;
      const so = String(r["Set Order"] || "").trim(), key = r.Date + "|" + r["Exercise Name"]; n[key] = (n[key] || 0) + 1;
      const ty = /^w/i.test(so) ? "warmup" : /^d/i.test(so) ? "drop" : /^f/i.test(so) ? "failure" : "normal";
      out.push([d[0], d[1], "Strong", r["Workout Name"] || "", r["Exercise Name"], num(so) || n[key], ty, kgOf(r.Weight, r["Weight Unit"] || unit), nz(r.Reps), nz(r.RPE), "", num(r.Distance) || "", num(r.Seconds) || "", r.Notes || "", ""]); }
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
    out.push([d[0], d[1], label, key.wo ? r[key.wo] : "", r[key.ex], key.set ? (num(r[key.set]) || n[k2]) : n[k2], "normal", key.w ? kgOf(r[key.w], wu) : "", nz(r[key.reps]), key.rpe ? nz(r[key.rpe]) : "", rir, "", "", key.notes ? r[key.notes] : "", ""]); }
  return { source: label, rows: out };
}
// Library match: shared words, and the kit (barbell, dumbbell, cable, machine, smith) must not clash
const KIT = [["barbell", /barbell|\bbb\b/], ["dumbbell", /dumbbell|\bdb\b/], ["cable", /cable/], ["smith", /smith/], ["machine", /machine|lever|plate.?loaded|hammer strength/]];
const STOPW = /^(the|with|and|on|of|a|to|deg|grip|style|exercise)$/;
const words = s => String(s).toLowerCase().replace(/\(.*?\)/g, m => " " + m.slice(1, -1) + " ").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 1 && !STOPW.test(w)).map(w => w.replace(/(es|s)$/, ""));
function libMatch(name) {
  const lib = (D?.lib || []).map(v => v && v[0]).filter(Boolean); if (!lib.length) return "";
  const kitOf = s => KIT.filter(([, re]) => re.test(s.toLowerCase())).map(([k]) => k), wa = words(name), ka = kitOf(name); let best = "", bs = 0;
  for (const l of lib) { const kb = kitOf(l); if (ka.length && kb.length && !ka.some(k => kb.includes(k))) continue;
    const wb = words(l), kitW = new Set(KIT.map(([k]) => k)), A = wa.filter(w => !kitW.has(w)), B = wb.filter(w => !kitW.has(w));
    const common = A.filter(w => B.includes(w)).length, sc = common / Math.max(1, new Set([...A, ...B]).size);
    if (sc > bs) { bs = sc; best = l; } }
  return bs >= 0.5 ? best : "";
}
let histMsg = "";
async function importHistory(file) {
  const say = t => { histMsg = t; const el = $("histStatus"); if (el) el.textContent = t; };
  try {
    say("Reading…");
    const text = await file.text(), res = histRows(text, settings.histUnit || "kg");
    if (res.err) return say(res.err);
    if (!res.rows.length) return say("No sets found in that file.");
    histLast = { rows: res.rows, source: res.source };
    say(await saveHistory(res.rows, res.source, say));
  } catch (e) { say(e && e.code === "offline" ? "No signal. Try again when you are online." : e && e.code === "auth" ? "Sign in again, then try again." : "Could not read that file. Use a CSV export."); }
  finally { if (histLast && route === "me") render(); }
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
    return `${res.source}: ${fresh.length} sets over ${days} workout day${days > 1 ? "s" : ""}. ${matched} of ${ex.size} exercises matched to the Library.`;
}
/* Read the user's own tabs (their old tracking sheet): every tab that is not one of the app's, where a header row in the
   first 15 rows has a date, an exercise and a reps column. Tabs without dates (plans, one tab per week) are listed, not guessed. */
const APP_TABS = ["Start Here", "Log", "Daily", "Weekly Review", "Program", "Insights", "Tape", "Tape Summary", "Targets", "Library", "Stages", "Machines", "Feedback", HIST];
async function importOwnTabs() {
  const say = t => { histMsg = t; const el = $("histStatus"); if (el) el.textContent = t; };
  const src = settings.sheetFrom || settings.sheetId;
  try {
    say("Reading your tabs…");
    const m = await sheetsCall("GET", SS + "/" + encodeURIComponent(src) + "?fields=sheets.properties.title");
    const tabs = (m.sheets || []).map(s => s.properties.title).filter(t => !APP_TABS.includes(t));
    if (!tabs.length) return say("Your sheet has no tabs of its own to read.");
    const j = await sheetsCall("GET", SS + "/" + encodeURIComponent(src) + "/values:batchGet?" + tabs.map(t => "ranges=" + encodeURIComponent(`'${t.replace(/'/g, "''")}'!A1:Z3000`)).join("&") + "&valueRenderOption=FORMATTED_VALUE");
    const scan = [], skipped = [];
    (j.valueRanges || []).forEach((vr, k) => {
      const v = vr.values || []; let hi = -1, best = 1;   // header row = the row in the first 15 with the most known column names (at least 2)
      for (let r = 0; r < Math.min(15, v.length); r++) { const n = Object.keys(genKeys(v[r] || [])).length; if (n > best) { best = n; hi = r; } }
      if (hi < 0) { skipped.push(tabs[k]); return; }
      const H = v[hi].map((h, c) => String(h || "").trim() || "Column " + colName(c)), body = v.slice(hi + 1).filter(r => r.some(x => String(x).trim()));
      const map = Object.fromEntries(Object.entries(genKeys(H)).map(([f, h]) => [h, f]));
      for (const [h, f] of Object.entries(map)) if (f === "date") { const ci = H.indexOf(h), vals = body.map(r => r[ci]).filter(x => String(x || "").trim()); if (vals.filter(x => histDate(x)).length < vals.length / 2) map[h] = "wo"; }   // "Day: Mon" is a plan day, not a date
      scan.push({ tab: tabs[k], H, body, map: Object.assign(map, (settings.colMap || {})[tabs[k]] || {}) });
    });
    if (!scan.length) return say(`No training tabs found. Tabs read: ${tabs.join(", ")}.`);
    if (scan.some(s => s.H.some(h => !s.map[h]))) { say("Match your columns…"); await askColumns(scan); }
    const all = [], plans = [];
    for (const s of scan) {
      const key = {}; for (const [h, f] of Object.entries(s.map)) if (GEN[f] && !key[f]) key[f] = h;
      const recs = s.body.map(r => Object.fromEntries(s.H.map((h, c) => [h, r[c] ?? ""])));
      if (key.date && key.ex && key.reps) { const res = histGeneric(recs, s.H, settings.histUnit || "kg", "My sheet: " + s.tab, key); if (res.rows) all.push(...res.rows); }
      else if (key.ex) plans.push(s.tab);
    }
    settings.planTabs = plans; saveSettings();
    const tail = (plans.length ? ` Plan tab${plans.length > 1 ? "s" : ""} kept for your plan: ${plans.join(", ")}.` : "") + (skipped.length ? ` Not training tabs: ${skipped.join(", ")}.` : "");
    if (!all.length) return say("No dated sets found." + tail);
    say((await saveHistory(all, "Your sheet", say)) + tail);
  } catch (e) { say(e && e.code === "offline" ? "No signal. Try again when you are online." : e && e.code === "auth" ? "Sign in again, then try again." : "Could not read your sheet: " + ((e && (e.msg || e.message)) || "error") + "."); }
}
const colName = c => (c >= 26 ? String.fromCharCode(64 + Math.floor(c / 26)) : "") + String.fromCharCode(65 + c % 26);
/* "What does this column do?" for every column the auto-match could not name. Options = the app's fields, best guess
   from the column's values first; Other lets them type it, and that answer is sent to the owner with the feedback. */
const COLF = [["date", "Date"], ["ex", "Exercise"], ["w", "Weight"], ["reps", "Reps"], ["set", "Set or sets"], ["rpe", "RPE"], ["rir", "RIR"], ["notes", "Notes"], ["wo", "Workout or day"], ["skip", "Not needed"]];
function guessCol(vals) {
  const v = vals.map(x => String(x || "").trim()).filter(Boolean).slice(0, 20); if (!v.length) return ["skip"];
  const all = re => v.every(x => re.test(x)), nums = v.map(num).filter(n => n != null);
  const g = [];
  if (v.every(x => histDate(x))) g.push("date");
  if (nums.length === v.length) { const mx = Math.max(...nums); if (mx <= 10 && v.some(x => /\./.test(x))) g.push("rpe"); if (mx <= 5) g.push("rir", "set"); if (mx <= 30) g.push("reps"); if (mx > 5) g.push("w"); }
  else if (all(/^\d+\s*[-–x×]\s*\d+$/)) g.push("reps");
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

function histRow() {   // Me › Import; ids histFile / histStatus and data-act histunit / histtabs are used by the import code
  const own = settings.sheetMode === "own", n = histLast ? new Set(histLast.rows.map(r => r[0])).size : 0;
  return `<p class="sub mrow" data-k="import another app switch strong hevy fitbod">Bring your workouts here. The app turns your last 4 weeks into a plan.</p>
    <div class="f" data-k="old workouts history strong hevy fitbod csv spreadsheet import export"><label>From another app<span class="u">Strong, Hevy, Fitbod, or any CSV file</span></label><label class="btn alt">Choose file<input id="histFile" type="file" accept=".csv,text/csv,text/plain" hidden></label>
    <div class="fx hrow"><div class="chips mini" data-act="histunit" aria-label="Weight unit in the file">${["kg", "lb"].map(u => `<button type="button" data-v="${u}" class="${(settings.histUnit || "kg") === u ? "on" : ""}">${u}</button>`).join("")}</div>${how([
      "<b>Strong</b>: Profile → Settings → Export data. Save the CSV to Files.",
      "<b>Hevy</b>: Profile → Settings → Export &amp; import data → Export workouts.",
      "<b>Fitbod</b>: Log → Settings → Export workout data. It comes by email.",
      "<b>Other apps or a spreadsheet</b>: save it as CSV with Date, Exercise, Weight and Reps columns.",
      "Pick kg or lb to match the file. Then tap Choose file.",
      "No export in your app? Make the plan in Plan → Build."], "How to export")}</div>
    <div class="fx" id="histStatus">${esc(histMsg)}</div>
    ${histLast ? `<button type="button" class="btn full" data-act="histplan" style="grid-column:1/-1;margin-top:6px">Make it my plan</button><div class="fx">From your last 4 weeks of ${esc(histLast.source)} workouts (${n} day${n === 1 ? "" : "s"} in the file). You see the plan before it is saved.</div>` : ""}</div>
    ${own ? `<div class="f wide" data-k="own sheet tabs plan read import"><label>Your own sheet<span class="u">Read sets and a plan from your own tabs.</span></label><div class="b2"><button type="button" class="btn alt" data-act="histtabs">Read my tabs</button><a class="btn alt" href="#plan/import">Use my plan</a></div></div>` : ""}`;
}
/* Plan from imported history: apps export workouts, not routines, so the routine is rebuilt from the last 4 weeks.
   Sessions = workout names (or weekdays when there is none), exercises in their usual order, sets = median per session,
   reps = the middle half of the reps done, RIR from RPE when the file has it. */
let histLast = null;   // { rows, source } from the last CSV read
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
      return { name: e.name, sets: Math.max(1, Math.min(10, Math.round(med(Object.values(e.sets))))), reps: lo === hi ? String(lo) : lo + "-" + hi, rir: rpe != null ? String(Math.max(0, Math.round(10 - rpe))) : "1-2", group: guessGroup(e.name) };
    }) };
  }).filter(s => s.ex.length);
  if (!list.length) return null;
  const days = list.map(s => s.day); if (!(days.every(Boolean) && new Set(days).size === days.length)) list.forEach(s => s.day = "");
  else list.sort((a, b) => WDN.indexOf(a.day) - WDN.indexOf(b.day));
  return { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: list })) };
}
document.addEventListener("click", ev => {
  if (!ev.target.closest("[data-act=histplan]") || !histLast) return; ev.stopImmediatePropagation();
  const plan = planFromHistory(histLast.rows);
  if (!plan) { histMsg = "No working sets with reps in the last 4 weeks of that file."; return render(); }
  imp = { plan, msg: "", src: histLast.source }; location.hash = "#plan/import";
}, true);
document.addEventListener("change", ev => { if (ev.target.id === "histFile" && ev.target.files[0]) { importHistory(ev.target.files[0]); ev.target.value = ""; } });
document.addEventListener("click", ev => { if (ev.target.closest("[data-act=histtabs]")) { ev.stopImmediatePropagation(); importOwnTabs(); } }, true);
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=histunit] button"); if (!b) return; ev.stopImmediatePropagation();
  settings.histUnit = b.dataset.v; saveSettings(); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); }, true);

/* Age rule (Kyle 18 Dec 12:23): Gym Nut is for ages 13 and over; ages 13 to 17 need permission from a parent, guardian
   or supervisor. Onboarding asks it with the age wheel. Everyone else (people who skipped onboarding, and everyone who
   joined before this rule) answers once on a full-screen check. The answer is kept in settings.ageOk, so it also goes
   to the sheet's App settings tab and a new phone does not ask again. Under 13 cannot get past the check. */
const AGE_MIN = 13, AGE_ADULT = 18;
const ageOkNow = () => { const a = settings.ageOk; return !!a && (a.band === "adult" || (a.band === "teen" && a.guardian)); };
const GUARD_TEXT = "A parent, guardian or supervisor has said that I can use Gym Nut.";
function obGuardHtml() {
  return `<div id="obGuard" ${ob.age >= AGE_ADULT ? "hidden" : ""}><p class="obnote">You are under 18, so you need permission from a parent, guardian or supervisor.</p>
    <button type="button" class="agetick ${ob.guard ? "on" : ""}" data-ob="guard" aria-pressed="${!!ob.guard}"><i aria-hidden="true"></i>${GUARD_TEXT}</button></div>`;
}
let ageAns = null, ageGuard = false;
function ageGate() {
  const old = $("agegate");
  if (ageOkNow() || ($("onboard") && !$("onboard").hidden)) { if (old) old.remove(); return; }
  const el = old || Object.assign(document.createElement("div"), { id: "agegate", className: "agegate" });
  el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "ageH");
  const ch = (v, t) => `<button type="button" class="chip ${ageAns === v ? "on" : ""}" data-age="${v}" aria-pressed="${ageAns === v}">${t}</button>`;
  const ok = ageAns === "adult" || (ageAns === "teen" && ageGuard);
  el.innerHTML = `<div class="agebox"><h2 id="ageH">How old are you?</h2>
    <p class="sub">Gym Nut is for people aged 13 and over. People aged 13 to 17 need permission from a parent, guardian or supervisor.</p>
    <div class="chips">${ch("u13", "Under 13")}${ch("teen", "13 to 17")}${ch("adult", "18 or over")}</div>
    ${ageAns === "teen" ? `<button type="button" class="agetick ${ageGuard ? "on" : ""}" data-age="guard" aria-pressed="${ageGuard}"><i aria-hidden="true"></i>${GUARD_TEXT}</button>` : ""}
    ${ageAns === "u13" ? `<p class="msg warn">Gym Nut is for people aged 13 and over, so you cannot use it yet.</p>` : `<button type="button" class="btn full" data-age="go" ${ok ? "" : "disabled"}>Continue</button>`}
    <p class="hint"><a href="privacy.html#age" target="_blank" rel="noopener">Why we ask</a></p></div>`;
  if (!old) document.body.append(el);
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("#agegate [data-age]"); if (!b) return;
  const v = b.dataset.age;
  if (v === "go") { if (!(ageAns === "adult" || (ageAns === "teen" && ageGuard))) return; settings.ageOk = { band: ageAns, guardian: ageAns === "teen", at: isoOf(new Date()) }; saveSettings(); ageGate(); return; }
  if (v === "guard") ageGuard = !ageGuard; else { ageAns = v; if (v !== "teen") ageGuard = false; }
  ageGate();
});
function showOnboarding() {
  const us = /^en-US|^en-LR|^my/i.test(navigator.language || "");
  const g = settings.gender || "", base = g === "female" ? [164, 65] : g === "male" ? [178, 80] : [171, 72];
  const tw = num(D ? tgt("Current bodyweight") : "");
  ob = { step: 0, dir: 1, name: settings.name || "", gender: g, std: settings.std || "",
    hcm: num(settings.height) || base[0], hu: settings.units?.h || (us ? "ftin" : "cm"),
    wkg: tw || base[1], wu: settings.units?.w || (us ? "lb" : "kg"), wTouched: false,
    goals: [...(settings.goals || [])], skin: settings.skin || "nut",
    prio: (settings.priority || []).filter(m => OB_MUSCLES.includes(m)).concat(OB_MUSCLES.filter(m => !(settings.priority || []).includes(m))),
    exp: settings.exp || "", days: settings.days || 0, mins: settings.mins || 0, split: settings.split || "",
    act: settings.activity || "", age: Math.max(AGE_MIN, num(settings.age) || 30), guard: !!settings.ageOk?.guardian, focus: settings.focus || "", wdays: (settings.wdays || []).slice(), start: "" };
  if (!ob.wdays.length && ob.days) ob.wdays = (SPLIT_DAYS[ob.days] || []).slice();
  let el = $("onboard"); if (!el) { el = document.createElement("div"); el.id = "onboard"; el.className = "onboard"; document.body.append(el); }
  el.innerHTML = `<div class="obwrap"><div class="obbar"><button type="button" class="obback" data-ob="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="obprog plates" aria-hidden="true">${OB.slice(1).map(() => "<i><b></b></i>").join("")}</div><div class="obans" id="obChips" aria-hidden="true"></div></div>
    <div class="obdepth" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="obstage" id="obStage"></div>
    <div class="obfoot"><button type="button" class="btn obgo" data-ob="next" id="obGo">Continue</button><button type="button" class="linkbtn obskip" data-ob="skip" id="obSkip">I have used it before</button></div></div>`;
  obShow();
  requestAnimationFrame(() => el.classList.add("on"));
}
function obValid() {
  const k = OB[ob.step];
  if (k === "name") return ob.name.trim().length > 0;
  if (k === "age") return ob.age >= AGE_ADULT || !!ob.guard;
  if (k === "gender") return !!ob.gender && (["male", "female"].includes(ob.gender) || !!ob.std);
  if (k === "goals") return ob.goals.length > 0;
  if (k === "exp") return !!ob.exp;
  if (k === "sched") return ob.wdays.length > 0 && !!ob.mins;
  if (k === "act") return !!ob.act;
  if (k === "start") return !!ob.start;
  if (k === "split") return !!ob.split;
  return true;
}
function obFoot() {
  const k = OB[ob.step], go = $("obGo"), el = $("onboard");
  go.textContent = k === "hello" ? "Let's go" : k === "done" ? (ob.split && ob.split !== "own" ? "Build my plan" : "Start training") : "Continue";
  go.disabled = !obValid();
  go.hidden = OB_AUTO.includes(k);
  $("obSkip").hidden = k !== "hello";
  el.querySelector(".obback").style.visibility = ob.step ? "visible" : "hidden";
  el.querySelectorAll(".obprog i").forEach((p, n) => p.classList.toggle("on", n < ob.step));
  el.querySelector(".obbar").classList.toggle("hide", k === "hello");
  el.style.setProperty("--obs", ob.step); obChips();
}
/* OB19: your answers pile up as small chips under the progress bar. OB26: on the last page they drop into the page.
   OB23: three dim shapes behind the pages move slower than the page (CSS, from --obs). */
/* OB9: the goals you pick stand in a row in pick order; a new one flies up from its tile. */
function obGstack() {
  return ob.goals.length ? ob.goals.map((g, n) => `<span data-g="${g}"><em>${n + 1}</em><b>${esc((GOALS.find(x => x[0] === g) || [])[1] || g)}</b></span>`).join("") : "Pick all that fit. Your first pick leads.";
}
/* when many goals are picked, the later ones show only their number (it matches the number on the tile), so every pick stays in view (Kyle 16 Dec) */
/* last setup page: the themes open in a sheet at full size, 3 to a row, with their names */
function obThemeSheet(on) {
  const root = $("onboard"); let sh = root && root.querySelector(".obthsheet"); if (!root) return;
  if (!on) { if (sh) { sh.classList.remove("on"); setTimeout(() => sh.remove(), 300); } return; }
  if (sh) sh.remove();
  root.insertAdjacentHTML("beforeend", `<div class="obthsheet" role="dialog" aria-label="Pick a theme"><div class="obthpanel"><div class="obthhead"><b>Pick a theme</b><button type="button" class="obsmall" data-obthx="1">Done</button></div><div class="themes">${Object.entries(SKINS).map(([s, [n]]) => `<button type="button" class="thtile th-${s} ${ob.skin === s ? "on" : ""}" data-obskin="${s}" aria-label="${n} theme"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span><span class="thname">${n}</span></button>`).join("")}</div><p class="obnote left">You can change it any time in You › Look and feel.</p></div></div>`);
  sh = root.querySelector(".obthsheet"); requestAnimationFrame(() => sh.classList.add("on"));
  sh.addEventListener("click", e => { if (e.target === sh) obThemeSheet(false); });
}
function obGfit(box) {
  box.querySelector(".obgmore")?.remove(); const ps = [...box.querySelectorAll("span[data-g]")]; ps.forEach(p => { p.hidden = false; });
  // when the row is full, the later picks fold into one "+N more" chip; the tiles below still show every pick's number (Kyle 16 Dec)
  for (let n = 1; n < ps.length && box.scrollWidth > box.clientWidth + 1; n++) {
    ps.slice(ps.length - n).forEach(p => { p.hidden = true; }); box.querySelector(".obgmore")?.remove();
    box.insertAdjacentHTML("beforeend", `<span class="obgmore">+${n} more</span>`);
  }
}
function obGstackFx(btn, g, added) {
  const box = $("obGstack"); if (!box) return;
  box.innerHTML = obGstack(); obGfit(box); const pill = box.querySelector(`[data-g="${g}"]`);
  if (!added || !pill || reduceMotion || !pill.animate) return;
  const a = btn.getBoundingClientRect(), p = pill.getBoundingClientRect();
  pill.animate([{ transform: `translate(${(a.left + a.width / 2 - p.left - p.width / 2).toFixed(0)}px,${(a.top + a.height / 2 - p.top).toFixed(0)}px) scale(1.5)`, opacity: .2 }, { transform: "translate(0,-4px) scale(1.06)", opacity: 1, offset: .75 }, { transform: "none", opacity: 1 }], { duration: 460, easing: "cubic-bezier(.3,.9,.4,1)" });
}
/* OB12: the experience answers stand as stairs; a marker hops to the step you pick. */
function obHop(list) {
  const hop = list && list.querySelector(".obhop"), on = list && list.querySelector(".obopt.on"); if (!hop || !on) return;
  hop.hidden = false; hop.style.setProperty("--at", [...list.querySelectorAll(".obopt")].indexOf(on)); hop.style.setProperty("--oy", (on.offsetTop + on.offsetHeight / 2 - 7) + "px");
}
/* OB24: on the why page each reason types out, one after the other. The full text holds its place, so nothing moves. */
function obType(pg) {
  const els = [...pg.querySelectorAll("[data-obtype]")]; if (!els.length || reduceMotion) return;
  let wait = 520;
  els.forEach(el => { const txt = el.textContent, n = txt.length; el.setAttribute("aria-label", txt);
    el.innerHTML = `<i class="tyon"></i><i class="tyoff">${esc(txt)}</i>`; const on = el.firstChild, off = el.lastChild; let k = 0;
    setTimeout(() => { el.classList.add("typing"); const id = setInterval(() => { if (!el.isConnected) return clearInterval(id); k = Math.min(n, k + 2); on.textContent = txt.slice(0, k); off.textContent = txt.slice(k); if (k >= n) { clearInterval(id); el.classList.remove("typing"); } }, 26); }, wait);
    wait += n * 13 + 260; });
}
function obChipList() {
  const at = k => OB.indexOf(k), out = [], add = (k, t) => { if (ob.step > at(k) && t) out.push([k, String(t)]); };
  add("name", ob.name.trim().split(/\s+/)[0]); add("age", ob.age ? ob.age + " y" : "");
  add("height", ob.hu === "ftin" ? (f => f[0] + " ft " + f[1])(cmToFtIn(ob.hcm)) : Math.round(ob.hcm) + " cm");
  add("weight", ob.wu === "lb" ? Math.round(ob.wkg / 0.45359237) + " lb" : ob.wu === "st" ? (v => v[0] + " st " + v[1])(kgToStLb(ob.wkg)) : Math.round(ob.wkg) + " kg");
  add("goals", (GOALS.find(g => g[0] === ob.goals[0]) || [])[1]); add("sched", ob.wdays.length ? ob.wdays.length + " days" : "");
  return out;
}
function obChips() {
  const box = $("obChips"); if (!box) return;
  const k = OB[ob.step], list = k === "hello" ? [] : obChipList(), had = new Set([...box.children].map(c => c.dataset.k));
  // the name chip always stays first and in view: when the row is full, the oldest answers after it fold into one "+N" chip (Kyle 16 Dec)
  const draw = cut => { box.innerHTML = list.map(([c, t], n) => n && n <= cut ? (n === 1 ? `<span data-k="more" class="obmore">+${cut}</span>` : "") : `<span data-k="${c}">${esc(t)}</span>`).join(""); };
  let cut = 0; draw(0); while (box.scrollWidth > box.clientWidth + 1 && cut < list.length - 2) draw(++cut);
  if (reduceMotion) return;
  [...box.children].forEach(c => { if (!had.has(c.dataset.k) && c.animate) c.animate([{ transform: "translateY(46px) scale(.4)", opacity: 0 }, { transform: "translateY(-3px) scale(1.08)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 160, easing: "cubic-bezier(.3,1.2,.5,1)", fill: "backwards" }); });
  if (k === "done" && !box.dataset.fin) { box.dataset.fin = "1";
    [...box.children].forEach((c, n) => c.animate && c.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${(box.clientWidth / 2 - c.offsetLeft - c.offsetWidth / 2).toFixed(0)}px,120px) scale(.5)`, opacity: 0 }], { duration: 520, delay: 250 + n * 80, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }));
    const pg = document.querySelector("#obStage .obpage:not(.out-f):not(.out-b)"); const d = 250 + box.children.length * 80 + 300;
    if (pg && pg.animate) setTimeout(() => { haptic("ok"); pg.animate([{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.3,.5,1)" }); }, d);
  } else if (k !== "done") delete box.dataset.fin;
}
const obInitials = n => n.trim().split(/\s+/).filter(w => /^[\p{L}]/u.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";
// body map preview for a gender answer (male and female maps; everyone else the neutral one)
function obFig(g) { const f = settings.figure; settings.figure = g === "female" ? "f" : g === "male" ? "m" : "n"; const svg = bodySVG(null, { front: true, nohit: true }); settings.figure = f; return svg; }
// a name in a headline is shown at full size on one line, or the headline is used without it (never cut, never tiny)
function obFit(root) {
  root.querySelectorAll("h1[data-alt]").forEach(h => { const el = h.querySelector(".obnm"); if (el && el.scrollWidth > el.clientWidth + 1) h.innerHTML = h.dataset.alt; });
  const i = root.querySelector("#obName"); if (i) obNameSize(i);
}
// the next dates on their training days, for "When do you want to start?"
function obStarts() {
  const out = [], t = today0(); for (let d = 0; d < 21 && out.length < 5; d++) { const x = new Date(t.getTime() + d * dayMs); if (ob.wdays.includes((x.getDay() + 6) % 7)) out.push(x); }
  return out;
}
const isoDay = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const obSchedTxt = () => { const n = ob.wdays.length; if (!n) return "Tap your days"; const h = n * (ob.mins || 0) / 60; return `<b>${n}</b> day${n > 1 ? "s" : ""}${ob.mins ? ` · <b>${h % 1 ? h.toFixed(1) : h}</b> h a week` : ""}`; };
const obNameSize = i => { i.style.fontSize = Math.max(18, Math.min(32, Math.round(32 * 13 / Math.max(13, i.value.length)))) + "px"; };
const obRankRows = () => ob.prio.map((m, n) => `${n === 3 ? '<li class="obcut" aria-hidden="true"><span>The rest</span></li>' : ""}<li class="obrk ${n < 3 ? "top" : ""}" data-m="${m}"><em>${n + 1}</em><b>${m}</b><button type="button" class="rh" aria-label="Move ${m}. Use the arrow keys" data-rh="${m}"><svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button></li>`).join("");
/* drag to rank: the handle follows the finger, the other rows slide out of the way, a tick on each new position */
function rankInit(root) {
  const list = root.querySelector("#obRank"); if (!list) return;
  const redraw = () => { list.innerHTML = obRankRows(); };
  list.addEventListener("keydown", e => { const h = e.target.closest(".rh"); if (!h || !["ArrowUp", "ArrowDown"].includes(e.key)) return; e.preventDefault();
    const m = h.dataset.rh, a = ob.prio.indexOf(m), b = Math.max(0, Math.min(ob.prio.length - 1, a + (e.key === "ArrowUp" ? -1 : 1))); if (a === b) return;
    ob.prio.splice(a, 1); ob.prio.splice(b, 0, m); haptic("tick"); redraw(); list.querySelector(`[data-rh="${m}"]`).focus(); });
  list.addEventListener("pointerdown", e => {
    const h = e.target.closest(".rh"); if (!h) return; e.preventDefault();
    const row = h.closest("li"), rows = [...list.querySelectorAll(".obrk")], from = rows.indexOf(row);
    const tops = rows.map(r => r.offsetTop), y0 = e.clientY; let to = from;
    row.classList.add("drag"); h.setPointerCapture(e.pointerId); haptic("tap");
    const move = ev => {
      const dy = ev.clientY - y0, y = tops[from] + dy; row.style.transform = `translateY(${dy}px) scale(1.03)`;
      let t = 0; tops.forEach((tp, n) => { if (y > tp - rows[n].offsetHeight / 2) t = n; });
      if (t !== to) { to = t; haptic("tick"); }
      rows.forEach((r, n) => { if (r === row) return; const shift = (from < to && n > from && n <= to) ? tops[n - 1] - tops[n] : (from > to && n >= to && n < from) ? tops[n + 1] - tops[n] : 0; r.style.transform = shift ? `translateY(${shift}px)` : ""; });
    };
    const up = () => { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
      const m = ob.prio.splice(from, 1)[0]; ob.prio.splice(to, 0, m); redraw(); const nr = list.querySelector(`[data-m="${m}"]`); if (nr) { nr.classList.add("tapped"); } };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
  });
}
const st = (n, html, cls = "") => `<div class="st ${cls}" style="--i:${n}">${html}</div>`;
function obPage() {
  const k = OB[ob.step], nm = esc(ob.name.trim().split(/\s+/)[0] || "");
  if (k === "hello") return `<div class="blocks" aria-hidden="true"><i style="right:-40px;top:4%;width:110px;height:150px;background:#FF5A1F"></i><i style="right:52px;top:calc(4% + 104px);width:36px;height:36px;background:#19D3DA"></i><i style="left:-24px;bottom:10%;width:70px;height:120px;background:#FF5A1F;opacity:.9"></i><i style="left:38px;bottom:5%;width:28px;height:28px;background:#FF2E7E"></i></div><div class="obhello">${st(0, `<img src="icons/mark.svg" class="obmark" alt="Gym Nut"><i class="obring" aria-hidden="true"></i>`)}
    ${st(1, `<div class="wordmark obwm" aria-label="Training Log by Gym Nut"><span class="obwl" aria-hidden="true">Training</span> <span class="obwr" aria-hidden="true">Log</span><i class="obul" aria-hidden="true"></i><span class="k" aria-hidden="true">BY GYM NUT</span></div>`)}
    ${st(2, `<p class="oblead">Not just a log. A coach that tells you what to lift next.</p>`)}</div>`;
  if (k === "name") return `${st(0, `<h1>What should we call you?</h1>`)}${st(1, `<div class="obava" id="obAva" aria-hidden="true"><span>${esc(obInitials(ob.name))}</span></div>`)}
    ${st(2, `<input id="obName" class="obbig" type="text" maxlength="60" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" value="${esc(ob.name)}" aria-label="Your name">`)}
    ${st(3, `<p class="obnote">Your coach uses it. Nobody else sees it.</p>`)}`;
  if (k === "gender") return `${st(0, `<h1 data-alt="Nice to meet you.">${nm ? `Nice to meet you,<span class="obnm">${nm}.</span>` : "About you"}</h1>`)}${st(1, `<p class="oblead">How do you describe yourself?</p>`)}
    ${st(2, `<div class="obgrow"><div class="oblist" data-obg="1">${GENDERS.map(([v, l]) => `<button type="button" class="obopt ${ob.gender === v ? "on" : ""}" data-v="${v}">${l}<i></i></button>`).join("")}</div><div class="obgfig" id="obGfig">${obFig(ob.gender)}</div></div>`)}
    ${ob.gender && !["male", "female"].includes(ob.gender) ? st(3, `<div class="obfollow"><p>Strength scores compare you with men's or women's standards. Which fits your body better?</p><div class="obseg" data-obstd="1">${[["m", "Men's"], ["f", "Women's"]].map(([v, l]) => `<button type="button" class="${ob.std === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div></div>`, "pop") : ""}`;
  if (k === "age") return `${st(0, `<h1>How old are you?</h1>`)}${st(1, `<div class="obread num" id="obRead">${ob.age}</div>${wheels([["age", obRange(AGE_MIN, 90, 1), ob.age, "years"]])}`)}${st(2, obGuardHtml())}
    ${st(2, `<p class="obnote">Sets your calorie target. Nobody else sees it.</p>`)}`;
  if (k === "height") return `${st(0, `<h1>How tall are you?</h1>`)}${st(1, `<div class="obseg obunit" data-obu="hu">${[["cm", "cm"], ["ftin", "ft / in"]].map(([v, l]) => `<button type="button" class="${ob.hu === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`)}
    ${st(2, `<div class="obread num" id="obRead">${hLabel(ob.hcm, ob.hu)}</div>${ob.hu === "cm" ? wheels([["hcm", obRange(120, 230, 1), Math.round(ob.hcm), "cm"]]) : (([f, i]) => wheels([["hft", obRange(4, 7, 1), f, "ft"], ["hin", obRange(0, 11, 1), i, "in"]]))(cmToFtIn(ob.hcm))}`)}`;
  if (k === "weight") return `${st(0, `<h1>What do you weigh?</h1>`)}${st(1, `<div class="obseg obunit" data-obu="wu">${[["kg", "kg"], ["lb", "lb"], ["st", "st / lb"]].map(([v, l]) => `<button type="button" class="${ob.wu === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`)}
    ${st(2, `<div class="obread num" id="obRead">${wLabel(ob.wkg, ob.wu)}</div>${ob.wu === "kg" ? wheels([["wkg", obRange(35, 250, 0.5), Math.round(ob.wkg * 2) / 2, "kg"]]) : ob.wu === "lb" ? wheels([["wlb", obRange(75, 550, 1), Math.round(ob.wkg / 0.45359237), "lb"]]) : (([s, l]) => wheels([["wst", obRange(5, 39, 1), s, "st"], ["wsl", obRange(0, 13, 1), l, "lb"]]))(kgToStLb(ob.wkg))}`)}
    ${st(3, `<p class="obnote">Sets your strength score and food targets. Log it each morning to see the trend.</p>`)}`;
  if (k === "act") return `${st(0, `<h1>How active are you outside the gym?</h1>`)}${st(1, `<p class="oblead">Work, walking, daily life. It sets your calorie target.</p>`)}
    ${st(2, `<div class="oblist" data-obact="1">${OB_ACT.map(([v, l, d]) => `<button type="button" class="obopt two ${ob.act === v ? "on" : ""}" data-v="${v}"><span>${l}<small>${d}</small></span><i></i></button>`).join("")}</div>`)}`;
  if (k === "focus") return `${st(0, `<h1>What do you want most?</h1>`)}${st(1, `<p class="oblead">It sets your muscle order. Fine-tune it next.</p>`)}
    ${st(2, `<div class="oblist" data-obfocus="1">${OB_FOCUS.map(([v, l, d]) => `<button type="button" class="obopt two tall ${ob.focus === v ? "on" : ""}" data-v="${v}"><span>${l}<small>${d}</small></span><i></i></button>`).join("")}
      <button type="button" class="obopt ${ob.focus === "own" ? "on" : ""}" data-v="own">I will rank them myself<i></i></button></div>`)}`;
  if (k === "goals") return `${st(0, `<h1>What are you training for?</h1>`)}${st(1, `<p class="oblead obgstack" id="obGstack">${obGstack()}</p>`)}
    ${st(2, `<div class="obgoals">${GOALS.map(([v, l, d, ic]) => { const n = ob.goals.indexOf(v); return `<button type="button" class="obgoal ${n >= 0 ? "on" : ""}" data-goal="${v}" aria-pressed="${n >= 0}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><b>${l}</b><span>${d}</span><em>${n >= 0 ? n + 1 : ""}</em></button>`; }).join("")}</div>`)}`;
  if (k === "prio") return `${st(0, `<h1>Your muscle order</h1>`)}${st(1, `<p class="oblead">Drag to reorder. Top 3 get the most work.</p>`)}
    ${st(2, `<ol class="obrank" id="obRank">${obRankRows()}</ol>`)}`;
  if (k === "exp") return `${st(0, `<h1>How long have you been lifting?</h1>`)}${st(1, `<p class="oblead">Count the time you trained regularly.</p>`)}
    ${st(2, `<div class="oblist obstairs" data-obexp="1"><b class="obhop" aria-hidden="true" style="--at:${Math.max(0, OB_EXP.findIndex(e => e[0] === ob.exp))}" ${ob.exp ? "" : "hidden"}></b>${OB_EXP.map(([v, l, , d], n) => `<button type="button" style="--n:${n}" class="obopt two ${ob.exp === v ? "on" : ""}" data-v="${v}"><span>${l}<small>${d}</small></span><i></i></button>`).join("")}</div>`)}`;
  if (k === "sched") return `${st(0, `<h1>How often can you train?</h1>`)}${st(1, `<p class="oblead">Days a week you can really make, not the dream week.</p>`)}
    ${st(2, `<div class="obnums n7" data-obn="days">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" class="${ob.wdays.length === d ? "on" : ""}" data-v="${d}"><b>${d}</b></button>`).join("")}</div>
      <p class="obnote left">Then tap the days you can train.</p><div class="obweek tap" data-obwd="1">${WDN3.map((l, n) => `<button type="button" class="${ob.wdays.includes(n) ? "on" : ""}" style="--n:${n}" data-v="${n}" aria-pressed="${ob.wdays.includes(n)}" aria-label="${l}">${l.slice(0, 2)}</button>`).join("")}</div>`)}
    ${st(3, `<h3 class="obh3">Time per session</h3><div class="obseg" data-obn="mins">${[[45, "45 min"], [60, "1 h"], [75, "1 h 15"], [90, "1 h 30+"]].map(([v, l]) => `<button type="button" class="${ob.mins === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`)}${st(4, `<div class="obsched" id="obSched">${obSchedTxt()}</div>`)}`;
  if (k === "split") {
    const recs = splitRecs(ob.exp, ob.wdays.length, ob.mins);
    if (!ob.split || (ob.split !== "own" && !recs.some(r => r[0] === ob.split))) ob.split = recs[0][0];
    const strip = id => { const use = ob.wdays.slice(0, SPLITS[id].days); return `<div class="obstrip">${"MTWTFSS".split("").map((l, n) => { const at = use.indexOf(n); return `<i class="${at >= 0 ? "on" : ""}"><small>${l}</small>${at >= 0 ? SPLITS[id].code[at] : ""}</i>`; }).join("")}</div>`; };
    return `${st(0, `<h1>Your best fit</h1>`)}${st(1, `<p class="oblead">From your goals, experience and week. Pick one; the app builds it.</p>`)}
    ${recs.map(([id, note], n) => st(2 + n, `<button type="button" class="obsplit ${ob.split === id ? "on" : ""}" data-split="${id}">${n === 0 ? `<em>Best fit</em>` : ""}<b>${SPLITS[id].name}</b>${strip(id)}<span>${esc(note || SPLITS[id].why)}</span></button>`)).join("")}
    ${st(5, `<button type="button" class="obsplit own ${ob.split === "own" ? "on" : ""}" data-split="own"><b>I have my own plan</b><span>Build it yourself in Plan, or bring it in from your spreadsheet.</span></button>`)}`;
  }
  if (k === "start") {
    const ds = obStarts(), t = today0(), lbl = d => { const n = Math.round((d - t) / dayMs); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "long" }); };
    return `${st(0, `<h1>When do you want to start?</h1>`)}${st(1, `<p class="oblead">Your first session. Before it, look around and log a check-in if you like.</p>`)}
    ${st(2, `<div class="oblist" data-obstart="1">${ds.map(d => `<button type="button" class="obopt two ${ob.start === isoDay(d) ? "on" : ""}" data-v="${isoDay(d)}"><span>${lbl(d)}<small>${d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</small></span><i></i></button>`).join("")}</div>`)}`;
  }
  if (k === "gym") return `${st(0, `<h1>Where do you train?</h1>`)}${st(1, `<p class="oblead">We'll notice when you're somewhere new, like on holiday, so your plan stays right.</p>`)}
    ${st(2, `<input id="obGym" class="obbig" type="text" maxlength="40" autocapitalize="words" enterkeyhint="next" placeholder="Gym name" value="${esc(ob.gym || "")}" aria-label="Gym name">`)}
    ${st(3, `<div class="obrow"><div><b>Find it for me</b><span>${ob.gymPos ? "Got it. Only this gym's spot is saved, on your phone." : ob.gymPos === null ? "Couldn't find you. The name is enough." : "Uses your location once now, then only while the app is open."}</span></div><button type="button" class="obsmall" data-ob="gymfind">${ob.gymPos ? "✓" : "Find"}</button></div>`)}
    ${st(4, `<p class="obnote">Optional. Leave it empty to skip.</p>`)}`;
  if (k === "why") {
    const how = (ic, t, d) => `<div class="obhow"><svg viewBox="0 0 24 24">${ic}</svg><div><b>${t}</b><span data-obtype>${d}</span></div></div>`;
    return `${st(0, `<h1>Other apps log.<br><span class="hl">This one coaches.</span></h1>`)}
    ${st(1, how('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', "Today", "Each morning, log your weight, sleep and how you feel."))}
    ${st(2, how('<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', "Train", "Every set has a target load from your last session."))}
    ${st(3, how('<path d="M3 20h18M5 16l4-5 4 3 6-8"/>', "Progress", "Each week it says which muscles get more sets, the same, or fewer."))}
    ${st(4, `<p class="obnote">Your data stays in your own Google Sheet.</p>`)}`;
  }
  if (k === "phone") {
    const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const inst = standalone ? ""   // already installed: nothing to do, so no row
      : obInstall ? `<div class="obrow"><div><b>Add to home screen</b><span>Full screen, opens in one tap.</span></div><button type="button" class="obsmall" data-ob="install">Add</button></div>`
      : ios ? `<div class="obrow col"><div><b>Add to home screen</b><span>Tap <svg class="ishare" viewBox="0 0 24 24" aria-label="Share"><path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/></svg> then “Add to Home Screen”. It then opens full screen, like an app.</span></div></div>`
      // no install prompt from the browser (yet): say where the menu item is, so the step is never missing (Kyle 16 Dec)
      : `<div class="obrow col"><div><b>Add to home screen</b><span>Open your browser menu (⋮ or ⋯) and tap “Install app” or “Add to Home screen”. It then opens full screen, like an app.</span></div></div>`;
    const tog = (key, l, d) => `<div class="obrow"><div><b>${l}</b><span>${d}</span></div><button type="button" class="obsw ${settings[key] !== false ? "on" : ""}" data-obsw="${key}" role="switch" aria-checked="${settings[key] !== false}" aria-label="${l}"><i></i></button></div>`;
    return `${st(0, `<h1>Set up your phone</h1>`)}${st(1, `<p class="oblead">Change any of it later in You.</p>`)}
      ${inst ? st(2, inst) : ""}${st(3, tog("sound", "Rest timer sound", "A beep when rest is over."))}${st(4, tog("haptics", "Vibration", "A small buzz when you save a set or pick an answer."))}
      ${st(5, `<div class="obrow"><div><b>Light or dark</b></div><div class="obseg sm" data-obtheme="1">${["auto", "light", "dark"].map(v => `<button type="button" class="${(settings.theme || "auto") === v ? "on" : ""}" data-v="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>`)}`;
  }
  // done: a summary that can be tapped to change, plus what lives in You
  const gl = ob.goals.map(g => (GOALS.find(x => x[0] === g) || [])[1]).filter(Boolean);
  const row = (to, l, v) => `<button type="button" class="obsum" data-jump="${to}"><span>${l}</span><b>${esc(v)}</b></button>`;
  return `${st(0, `<h1 data-alt="You're set.">${nm ? `You're set,<span class="obnm">${nm}.</span>` : "You're set."}</h1>`)}<div class="obdone">${st(1, `<div class="obfig">${bodySVG(null, { front: true, nohit: true })}</div>`)}<div>
    ${st(2, `<div class="obsums">${row("gender", "You", (GENDERS.find(g => g[0] === ob.gender) || ["", "–"])[1])}${row("age", "Age", ob.age + "")}${row("height", "Height", hLabel(ob.hcm, ob.hu))}${row("weight", "Weight", wLabel(ob.wkg, ob.wu))}${row("goals", "Goals", gl.join(", ") || "–")}${row("prio", "Focus", ob.prio.slice(0, 3).join(", "))}${row("split", "Plan", ob.split === "own" ? "My own" : (SPLITS[ob.split] || {}).name || "–")}${ob.start ? row("start", "Start", new Date(ob.start + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })) : ""}</div>`)}</div></div>
    ${st(3, `<div class="obrow obthrow"><span class="obthsw th-${esc(ob.skin || "nut")}" aria-hidden="true"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span></span><div><b>Theme · <span id="obSkinN">${esc((SKINS[ob.skin] || SKINS.nut || [""])[0])}</span></b><span>Change it any time in You › Look and feel.</span></div><button type="button" class="obsmall" data-obthemes="1">Change</button></div>`)}
    ${st(4, `<p class="obnote left">Change any answer later in You (tap your initials).</p>`)}`;
}
const obRange = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(Math.round(v * 10) / 10); return o; };
/* scroll wheel: CSS scroll-snap does the physics; JS reads the centre item */
const WH = 44;
function wheels(cols) {
  return `<div class="wheels">${cols.map(([id, vals, sel, unit]) => `<div class="wheelc"><div class="wheel" id="wh_${id}" data-wh="${id}" tabindex="0" role="spinbutton" aria-label="${unit}" aria-valuenow="${sel}" data-sel="${Math.max(0, vals.indexOf(sel))}"><div class="wl">${vals.map(v => `<div class="wi">${v}</div>`).join("")}</div></div><span class="whu">${unit}</span></div>`).join("")}</div>`;
}
function wheelInit(root) {
  root.querySelectorAll(".wheel").forEach(w => {
    const items = [...w.querySelectorAll(".wi")]; let cur = +w.dataset.sel, raf = 0;
    w.scrollTop = cur * WH;
    const paint = () => { raf = 0; const t = w.scrollTop / WH, k = Math.max(0, Math.min(items.length - 1, Math.round(t)));
      for (let n = Math.max(0, k - 5); n <= Math.min(items.length - 1, k + 5); n++) { const d = n - t; items[n].style.transform = `rotateX(${(-d * 18).toFixed(1)}deg) scale(${(1 - Math.min(Math.abs(d), 3) * 0.06).toFixed(3)})`; items[n].style.opacity = String(Math.max(0.15, 1 - Math.abs(d) * 0.28).toFixed(2)); items[n].classList.toggle("on", n === k); }
      if (k !== cur) { cur = k; w.setAttribute("aria-valuenow", items[k].textContent); haptic("tick"); obWheel(w.dataset.wh, +items[k].textContent); } };
    paint();
    w.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
    w.addEventListener("click", e => { const it = e.target.closest(".wi"); if (it) w.scrollTo({ top: items.indexOf(it) * WH, behavior: "smooth" }); });
    w.addEventListener("keydown", e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); w.scrollTo({ top: Math.max(0, Math.min(items.length - 1, cur + (e.key === "ArrowDown" ? 1 : -1))) * WH, behavior: "smooth" }); } });
  });
}
function obWheel(id, v) {
  const g = i => { const w = $("wh_" + i); return w ? +w.querySelector(".wi.on")?.textContent || 0 : 0; };
  if (id === "age") { ob.age = v; const r = $("obRead"); if (r) r.textContent = v; const g = $("obGuard"); if (g) g.hidden = v >= AGE_ADULT; obFoot(); return; }
  if (id === "hcm") ob.hcm = v;
  else if (id === "hft" || id === "hin") ob.hcm = (g("hft") * 12 + g("hin")) * 2.54;
  else { ob.wTouched = true;
    if (id === "wkg") ob.wkg = v; else if (id === "wlb") ob.wkg = v * 0.45359237; else ob.wkg = (g("wst") * 14 + g("wsl")) * 0.45359237; }
  const r = $("obRead"); if (r) r.textContent = OB[ob.step] === "height" ? hLabel(ob.hcm, ob.hu) : wLabel(ob.wkg, ob.wu);
}
function obShow(swap) {
  const stage = $("obStage"); if (!stage) return;
  const old = stage.querySelector(".obpage:not(.out-f):not(.out-b)"), pg = document.createElement("div");
  pg.className = "obpage " + (old ? (ob.dir > 0 ? "in-f" : "in-b") : "in-0") + " ob-" + OB[ob.step];
  pg.innerHTML = obPage(); if (!swap) obWords(pg);
  if (old && swap) { old.replaceWith(pg); pg.classList.remove("in-f", "in-b"); pg.classList.add("same"); }
  else { if (old) { old.classList.add(ob.dir > 0 ? "out-f" : "out-b"); setTimeout(() => old.remove(), ob.dir > 0 ? 380 : 220); } stage.append(pg); stage.scrollTop = 0; }
  wheelInit(pg); rankInit(pg); obFit(pg); if ($("obGstack")) obGfit($("obGstack")); obFoot(); obHop(pg.querySelector(".obstairs")); if (!swap) obType(pg);
  if (OB[ob.step] === "name" && !swap) { const i = $("obName"); i.addEventListener("input", () => { ob.name = i.value; obNameSize(i); const a = $("obAva"), t = esc(obInitials(i.value)); if (a && a.firstChild.textContent !== obInitials(i.value)) { a.innerHTML = `<span>${t}</span>`; a.classList.remove("tapped"); void a.offsetWidth; a.classList.add("tapped"); } obFoot(); }); setTimeout(() => i.focus({ preventScroll: true }), 60); }
}
/* the headline of a setup page rises word by word (motion lab A3) */
function obWords(pg) {
  const h = pg.querySelector("h1"); if (reduceMotion || !h) return;
  let n = 0; const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  for (const t of nodes) {
    const f = document.createDocumentFragment();
    for (const part of t.textContent.split(/(\s+)/)) {
      if (!part) continue; if (/^\s+$/.test(part)) { f.append(" "); continue; }
      const s = document.createElement("span"), i = document.createElement("i"); s.className = "obw"; s.style.setProperty("--w", n++); i.textContent = part; s.append(i); f.append(s);   // OB18: each word rises out of a slot
    }
    t.replaceWith(f);
  }
}
function obGo(d) {
  if (d > 0 && !obValid()) return;
  if (Date.now() - (ob.t || 0) < 420) return; ob.t = Date.now();   // one page per tap, even when a tap lands mid-transition
  document.activeElement?.blur?.();
  ob.dir = d; ob.step = Math.max(0, Math.min(OB.length - 1, ob.step + d));
  haptic("tap"); obShow();
  if (d > 0 && !reduceMotion) { const g = $("obGo"); if (g && !g.hidden) { g.classList.remove("ticked"); void g.offsetWidth; g.classList.add("ticked"); setTimeout(() => g.classList.remove("ticked"), 460); } }   // OB22: the button flashes a tick as the page turns
}
/* A2 (1.75.0): the wait at the end of setup. Plates slide onto a bar, one pair per step, each step ticks, then the bar
   lifts and the plan is stamped ready. About 2.4 s; a tap anywhere skips it. */
function planBuildFx(host) {
  if (reduceMotion || !host || !host.animate) return Promise.resolve();
  const steps = ["Reading your goals", "Picking your split", "Setting start loads"], P = [[64, "var(--red)"], [50, "var(--blu)"], [36, "var(--grn)"]];
  const o = document.createElement("div"); o.className = "pbuild";
  o.innerHTML = `<div class="pbin"><div class="pbb"><div class="pbbar"></div></div><ul>${steps.map(t => `<li><b></b>${t}</li>`).join("")}</ul><span class="pbstamp">Plan ready</span></div>`;
  host.append(o);
  const bar = o.querySelector(".pbbar"), li = [...o.querySelectorAll("li")], st = o.querySelector(".pbstamp"), E = "cubic-bezier(.34,1.4,.5,1)";
  let done = false, tm = [];
  return new Promise(res => {
    const fin = () => { if (done) return; done = true; tm.forEach(clearTimeout); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished.then(() => { o.remove(); res(); }); };
    o.addEventListener("pointerdown", fin);
    const at = (ms, f) => tm.push(setTimeout(() => { if (!done) f(); }, ms));
    P.forEach(([h, c], k) => {
      at(250 + k * 520, () => {
        [-1, 1].forEach(sd => { const p = document.createElement("i"); p.style.cssText = `height:${h}px;margin-top:${-h / 2}px;background:${c};${sd < 0 ? "left" : "right"}:${18 + (2 - k) * 13}px`; bar.append(p);
          p.animate([{ transform: `translateX(${sd * -80}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 360, easing: E }); });
      });
      at(250 + k * 520 + 320, () => { bar.animate([{ transform: "translateY(2px)" }, { transform: "translateY(-1px)" }, { transform: "none" }], { duration: 180 }); haptic();
        li[k].classList.add("on"); li[k].firstChild.textContent = "✓"; li[k].firstChild.animate([{ transform: "scale(1.9) rotate(-14deg)" }, { transform: "none" }], { duration: 300, easing: E }); });
    });
    at(1900, () => { bar.parentElement.animate([{ transform: "none" }, { transform: "translateY(-16px)" }], { duration: 380, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" });
      st.animate([{ transform: "scale(2.2) rotate(-12deg)", opacity: 0 }, { transform: "rotate(-8deg)", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "forwards" }); haptic("ok"); });
    at(2700, fin); at(6000, fin);
  });
}
async function obFinish(quick) {
  if (ob && ob.building) return;
  if (!quick && ob) { ob.building = true; await planBuildFx($("onboard")); if (!ob) return; }
  if (!quick && (ob.gym || "").trim()) { const g = addGym(ob.gym.trim(), ob.gymPos || null); settings.gymMain = settings.gymMain || g.id; if (ob.gymPos) settings.gymGeo = true; saveSettings(); }
  if (!quick) {
    settings.name = ob.name.trim() || settings.name; settings.height = String(Math.round(ob.hcm));
    settings.units = { h: ob.hu, w: ob.wu }; settings.goals = ob.goals; settings.priority = ob.prio.slice();
    Object.assign(settings, { exp: ob.exp, days: ob.wdays.length, mins: ob.mins, split: ob.split, activity: ob.act, focus: ob.focus, age: ob.age });
    settings.ageOk = { band: ob.age >= AGE_ADULT ? "adult" : "teen", guardian: ob.age < AGE_ADULT, at: isoOf(new Date()) };
    // their own week: training days and the first session date. Only for someone with nothing logged yet, so an
    // existing log (the owner's) keeps its Monday-to-Saturday week
    if (ob.start && D && !rows.some(loggedSets)) {
      settings.wdays = ob.wdays.slice(); settings.startDate = ob.start;
      const tr = tgtRow("Week 1 start");
      if (tr) { D.targets[tr - 1][1] = ob.start; ls.set("gl.cache", D); digest(); enqueue([{ range: `Targets!B${tr}`, values: [[ob.start]] }]); }
    }
    if (ob.gender) genderSet(ob.gender); if (ob.std && !["male", "female"].includes(ob.gender)) settings.std = ob.std;
    if (settings.nutri == null) settings.nutri = "auto";   // new people: calories and macros follow their answers
  }
  if (!settings.source && !ls.get("gl.onboarded")) sourceSet("None");   // new people only: an existing log keeps its fields
  ls.set("gl.onboarded", true); saveSettings(); setTimeout(ageGate, 0);
  const w = quick || !ob.wTouched ? null : Math.round(ob.wkg * 10) / 10, el = $("onboard"), sp = quick ? null : SPLITS[ob.split];
  // a picked split opens the block builder with the answers filled in (it does not save anything by itself)
  if (sp) { ls.set("gl.pb", Object.assign(ls.get("gl.pb", {}), { exp: (OB_EXP.find(e => e[0] === ob.exp) || [])[2] || "int", days: Math.min(sp.days, 6), mins: ob.mins || 60, pri: [...new Set(ob.prio.map(m => PRI_LABEL[m]).filter(Boolean))].slice(0, 3) })); pb = null; }
  ob = null; haptic("ok");
  el.classList.add("bye"); el.classList.remove("on"); setTimeout(() => el.remove(), 450);
  if (w != null) setTodayWeight(w);
  nutriApply();
  if (sp) location.hash = "#plan/build"; else if (!quick && settings.split === "own") location.hash = "#plan/import"; else render();
  if (!quick && !sp) setTimeout(() => celebrate(document.querySelector(".plancard") || $("top"), 36, true), 380);
}
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target.id === "obName" && ob) { ev.preventDefault(); obGo(1); } });
document.addEventListener("input", ev => { if (ev.target.id === "obGym" && ob) ob.gym = ev.target.value; });
document.addEventListener("click", ev => {
  const b = ev.target.closest("#onboard button"); if (!b || !ob) return;
  ev.stopImmediatePropagation();
  const a = b.dataset.ob, pop = () => { b.classList.remove("tapped"); void b.offsetWidth; b.classList.add("tapped"); };
  if (a === "next") { if (OB[ob.step] === "done") return obFinish(); return obGo(1); }
  if (a === "back") return obGo(-1);
  if (a === "skip") return obFinish(true);
  if (a === "guard") { ob.guard = !ob.guard; b.setAttribute("aria-pressed", ob.guard); b.classList.toggle("on", ob.guard); haptic("tap"); return obFoot(); }
  if (a === "gymfind") { b.textContent = "…"; getPos().then(pos => { if (!ob) return; ob.gym = ($("obGym") || {}).value || ob.gym || ""; ob.gymPos = pos; obShow(true); }); return; }
  if (a === "install" && obInstall) { obInstall.prompt(); obInstall.userChoice.finally(() => { obInstall = null; obShow(true); }); return; }
  if (b.closest("[data-obg]")) {
    ob.gender = b.dataset.v; haptic("tap");
    if (["male", "female"].includes(ob.gender)) { ob.std = ob.gender === "male" ? "m" : "f"; const gf = $("obGfig"); if (gf) { gf.innerHTML = obFig(ob.gender); gf.classList.remove("swap"); void gf.offsetWidth; gf.classList.add("swap"); } b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); setTimeout(() => ob && OB[ob.step] === "gender" && obGo(1), 280); return; }
    ob.std = ""; return obShow(true);
  }
  // one-tap pages: pick, show it, move on (the same pick moves on too, so Back never leaves anyone stuck)
  const one = [["obexp", "exp"], ["obact", "act"], ["obfocus", "focus"], ["obstart", "start"]].find(([a]) => b.closest(`[data-${a}]`));
  if (one) { const [, key] = one, at = ob.step; ob[key] = b.dataset.v; haptic("tap");
    if (key === "focus" && b.dataset.v !== "own") ob.prio = (OB_FOCUS.find(f => f[0] === b.dataset.v) || [])[3].slice();
    b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); obHop(b.parentElement); setTimeout(() => ob && ob.step === at && obGo(1), key === "exp" && !reduceMotion ? 520 : 280); return; }
  const syncDays = () => { const n = ob.wdays.length; ob.days = n; $("onboard").querySelectorAll("[data-obn=days] button").forEach(q => q.classList.toggle("on", +q.dataset.v === n));
    $("onboard").querySelectorAll("[data-obwd] button").forEach(q => { const on = ob.wdays.includes(+q.dataset.v); q.classList.toggle("on", on); q.setAttribute("aria-pressed", String(on)); });
    const ss = $("obSched"); if (ss) ss.innerHTML = obSchedTxt(); ob.start = ""; obFoot(); };
  if (b.closest("[data-obwd]")) { const d = +b.dataset.v, k = ob.wdays.indexOf(d); k >= 0 ? ob.wdays.splice(k, 1) : ob.wdays.push(d); ob.wdays.sort((x, y) => x - y); haptic("tap"); return syncDays(); }
  const nb = b.closest("[data-obn]"); if (nb) { haptic("tap");
    if (nb.dataset.obn === "days") { ob.wdays = (SPLIT_DAYS[+b.dataset.v] || []).slice(); pop(); return syncDays(); }
    ob[nb.dataset.obn] = +b.dataset.v; nb.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); const ss = $("obSched"); if (ss) ss.innerHTML = obSchedTxt(); obFoot(); return; }
  if (b.dataset.split) { ob.split = b.dataset.split; haptic("tap"); $("onboard").querySelectorAll(".obsplit").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); return; }
  if (b.closest("[data-obstd]")) { ob.std = b.dataset.v; haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); obFoot(); setTimeout(() => ob && OB[ob.step] === "gender" && obGo(1), 280); return; }
  const u = b.closest("[data-obu]"); if (u) { if (ob[u.dataset.obu] === b.dataset.v) return; ob[u.dataset.obu] = b.dataset.v; haptic("tap"); return obShow(true); }
  if (b.dataset.goal) {
    const g = b.dataset.goal, n = ob.goals.indexOf(g); n >= 0 ? ob.goals.splice(n, 1) : ob.goals.push(g); haptic("tap");
    $("onboard").querySelectorAll(".obgoal").forEach(q => { const k = ob.goals.indexOf(q.dataset.goal); q.classList.toggle("on", k >= 0); q.setAttribute("aria-pressed", String(k >= 0)); q.querySelector("em").textContent = k >= 0 ? k + 1 : ""; });
    obGstackFx(b, g, n < 0);
    if (n < 0) pop(); obFoot(); return;
  }
  if (b.dataset.obsw) { const k = b.dataset.obsw, on = settings[k] === false; settings[k] = on; saveSettings(); b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); if (on) haptic("tap"); if (k === "sound" && on) { audioInit(); beep(); } return; }
  if (b.closest("[data-obtheme]")) { settings.theme = b.dataset.v; saveSettings(); themeFx(b, applyTheme); haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); return; }
  if (b.dataset.obthemes) { obThemeSheet(true); return; }
  if (b.dataset.obthx) { obThemeSheet(false); return; }
  if (b.dataset.obskin) { ob.skin = settings.skin = b.dataset.obskin; saveSettings(); applyTheme(); haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b));
    const sw = document.querySelector(".obthsw"); if (sw) sw.className = "obthsw th-" + ob.skin; if (b.closest(".obthsheet")) setTimeout(() => obThemeSheet(false), 380); if ($("obSkinN")) $("obSkinN").textContent = (SKINS[ob.skin] || [""])[0]; pop(); return; }
  if (b.dataset.jump) { ob.dir = -1; ob.step = OB.indexOf(b.dataset.jump); haptic("tap"); obShow(); return; }
}, true);

/* ================= STRENGTH SCORE (replaces the heatmap) =================
   Per exercise: estimated 1RM from setE1/blendE1 (RIR-credited reps, per-lift curve, soft ceiling; rules.js), machine pulley ratio applied against
   community standards for that movement, scaled to your bodyweight. Per muscle: credit-weighted average of the
   exercises that train it (Library credits). Machines differ between gyms, so this is an estimate, not a world rank. */
// Strength standards: our own tables (standards.js, window.GN_STD): squat, bench and deadlift from OpenPowerlifting (public domain),
// other lifts from published study ratios (grade B/C) or our estimates (grade D, shown as "estimate"). Men and women,
// bodyweight rows 50-140 kg, interpolated at the lifter's bodyweight on the day. First matching regex wins (specific first).
const GSTD = ((window.GN_STD || {}).lifts || []).map(x => Object.assign({}, x, { rx: new RegExp(x.re, "i") })), GSTD_BW = (window.GN_STD || {}).bw || [];
const FREE = /\bDB\b|dumbbell|barbell|romanian|\brdl\b|pull-?up|chin-?up|\bdip/i;
const stdOf = n => {
  const m = ((prog[n] || {}).machine || "") + " " + (((D.mach || [])[machRow(n)] || [])[6] || ""); if (/cable fly/i.test(n) && /pec|hoist|machine/i.test(m)) n = "machine fly";
  const e0 = GSTD.find(s => s.rx.test(n)); if (!e0 || e0.g === "-" || !e0.M) return null;
  const e = e0.k === "dip" && isMachDip(n) ? stdMachDip() : e0.k === "calf" ? (isStandCalf(n) ? stdCalf("calf") : stdCalf0(e0)) : e0.k === "seated_calf" ? stdCalf("seated_calf") || e0 : e0.k === "bench" ? stdTng(e0) : e0;
  return { t: e, g: e.g, key: e.k, unit: e.u, bw: /^bodyweight/.test(e.u), est: e.g === "D", measured: machOf(n).cal === "scale" };
};
/* 1.37.0 (feedback items 2 and 5). A seated dip machine is not a bodyweight dip: the number on the machine is the load, no
   bodyweight added (120 kg x 16 used to read as a 300 kg 1RM). A standing calf raise carries the body too: load = machine +
   bodyweight, against its own table with a higher top end. Seated and leg-press calf raises stay machine-only. */
const isMachDip = n => /\bdip/i.test(n) && !/assist|band/i.test(n) && (/machine|seated/i.test(n) || tagsOf(n).some(t => ["pin", "plate"].includes(t)));
const isStandCalf = n => /calf/i.test(n) && !/seated|leg press|sled|single/i.test(n);
const RULES = () => window.GN_RULES || {};
const stdCache = {};
function stdDerived(key, base, f, extra) {
  if (stdCache[key]) return stdCache[key];
  const mk2 = rows0 => rows0.map((r, i) => r.map((v, j) => Math.round(f(v, j, GSTD_BW[i]) * 2) / 2));
  return (stdCache[key] = Object.assign({}, base, { k: key, M: mk2(base.M), F: base.F ? mk2(base.F) : mk2(base.M) }, extra));
}
function stdMachDip() { const d = GSTD.find(s => s.k === "dip"), c = RULES().machineDip || {}; return stdDerived("machine_dip", d, v => v * (c.factor ?? 1), { g: c.grade || "D", u: "total", re: "machine dip" }); }
// calf tables from the research file (rules.js): standing = total incl. bodyweight, seated = machine only
function stdCalf(k) {
  const b = GSTD.find(s => s.k === (k === "calf" ? "calf" : "seated_calf")), c = (RULES().calf || {})[k]; if (!b) return null;
  if (!c) return k === "calf" ? stdDerived("calf_standing", b, (v, j, bw) => v * (1 + 0.35 * j / 4) + bw, { g: "D", u: "bodyweight + added" }) : b;
  const key = k === "calf" ? "calf_standing" : "seated_calf_v2";
  return stdCache[key] || (stdCache[key] = Object.assign({}, b, { k: key, M: c.M, F: c.F, g: c.grade || b.g, u: c.bw ? "bodyweight + added" : "total" }));
}
// leg-press / smith / donkey calf raises that do not carry the body keep the old machine-only table
const stdCalf0 = e0 => e0;
// the bench table is competition (paused) bench from OPL; a normal touch-and-go gym bench is ~4% stronger (Garcia-Ramos 2021)
const TNG = 1.04;
const stdTng = e0 => stdDerived("bench_tng", e0, v => v * TNG, { g: e0.g });
// uncertainty of one lift as a fraction of the load (SCORING-RULES.md rule 1): standard grade term + machine term
const SIG_G = { A: 0.05, B: 0.15, C: 0.25, D: 0.40 };
function sigOf(n, st) { const T = tagsOf(n), mach = !st.measured && !T.some(t => ["bar", "free", "bw"].includes(t)) && T.some(t => ["pin", "plate", "cable", "smith"].includes(t)) ? 0.2 : 0, g = SIG_G[st.g] ?? 0.4; return Math.sqrt(g * g + mach * mach); }
const wOf = sg => 1 / (0.01 + sg * sg);   // trust weight: A barbell 80, B machine 14, D machine 5
const TIERS = [["Beginner", 0, "#A29D93"], ["Novice", 20, "#3CCB5A"], ["Intermediate", 40, "#3B8CFF"], ["Advanced", 60, "#A45CFF"], ["Elite", 80, "#FFC23D"], ["World Class", 95, "#FF3B4E"]];
// rank colours per theme: Beginner -> World Class, from quiet to loud in that theme's palette
// colour-blind safe ranks (cividis): ordered from dark to light, so they stay apart for red-green, blue-yellow and no-colour sight
const TIER_CVD = ["#163770", "#4f576c", "#777777", "#a39a74", "#d4c15f", "#fee838"];
const TIER_SKIN = {
  nut: ["#A29D93", "#3CCB5A", "#3B8CFF", "#A45CFF", "#FFC23D", "#FF3B4E"],   // game rarity: common grey, uncommon green, rare blue, epic purple, legendary gold, mythic red
  sugar: ["#8E6F7E", "#D9468F", "#B0127A", "#8A3FD1", "#5B2FB5", "#C99700"],   // darker: the pale pinks were unreadable on the pink card
  raven: ["#5E5662", "#5B4A7A", "#8E74C0", "#8E1B3A", "#D12A52", "#C9A227"],
  amp: ["#5C5C5C", "#A8B2BD", "#F2B705", "#FF7A00", "#E3242B", "#FFD400"],
  rodeo: ["#A08A70", "#2E9C9C", "#8FB352", "#D98A3D", "#B5482C", "#E8C547"],
  daisy: ["#C9B79C", "#A9BB4E", "#E8A33D", "#D9622B", "#B23A48", "#7E4CA0"],
  flannel: ["#7A766C", "#5A6630", "#9AA85A", "#C27A2C", "#B23A3A", "#D4A017"],
  varsity: ["#A7A99F", "#4A7BB7", "#3FA27A", "#C9A44C", "#B3243A", "#6B3FA0"],
  arcade: ["#6A5A9A", "#00F0FF", "#39FF14", "#FFE600", "#FF3CAC", "#FF9100"]
};
const TIER_TRI = ["#2A0A3A", "#6A1B5A", "#A8325A", "#DB5A4A", "#F49A6C", "#FDE0C0"];   // blue-yellow type: a dark-to-light ramp on the red axis, which that type sees well
function applyTierColours() { const own = TIER_SKIN[settings.skin] || TIER_SKIN.nut, m = cvMode(); const p = ["protan", "deutan"].includes(m) ? own.map((c, i) => i === 5 ? "#2B2B2B" : c) : m === "tritan" ? own : m ? TIER_CVD : own; TIERS.forEach((t, i) => t[2] = p[i]); }   // B13 rework: own colours, swap only what the type cannot see
const SG = [["Chest", [0, 1]], ["Shoulders", [8, 9, 10]], ["Back", [11, 12]], ["Traps", [13]], ["Biceps", [14]], ["Triceps", [15, 16]], ["Forearms", [17]], ["Abs", [18]], ["Quads", [2, 3]], ["Hamstrings", [4]], ["Glutes", [6]], ["Adductors", [5]], ["Calves", [7]]];
function tierOf(s) {
  let k = 0; TIERS.forEach((t, i) => { if (s >= t[1]) k = i; });
  const t = TIERS[k], hi = (TIERS[k + 1] || [0, 100.01])[1], span = (hi - t[1]) / 3, sub = Math.min(2, Math.floor((s - t[1]) / span));
  const next = k === 5 ? null : t[1] + span * (sub + 1), nk = sub === 2 ? k + 1 : k;
  return { k, name: t[0], color: t[2], label: t[0] + (k === 5 ? "" : " " + ["I", "II", "III"][sub]), sub, next, nextLabel: next == null ? null : TIERS[nk][0] + (nk === 5 ? "" : " " + ["I", "II", "III"][sub === 2 ? 0 : sub + 1]) };
}
// score <-> 1RM ratio, piecewise linear through the standards
function curve(st, bw) {
  const rows = st.t[settings.std === "f" ? "F" : "M"], B = GSTD_BW;
  let k = 0; while (k < B.length - 2 && bw > B[k + 1]) k++;
  const f = Math.max(0, Math.min(1, (bw - B[k]) / (B[k + 1] - B[k]))), lo = rows[k], hi = rows[k + 1];
  // below 50 kg or above 140 kg: hold the end row (no straight-line guess past the data)
  const t = lo.map((v, i) => v + (hi[i] - v) * (bw < B[0] ? 0 : bw > B[B.length - 1] ? 1 : f));
  return [[0, 0], [t[0], 10], [t[1], 20], [t[2], 40], [t[3], 60], [t[4], 80], [t[4] * 1.3, 95], [t[4] * 1.6, 100]];
}
function scoreFor(st, e1, bw) { const c = curve(st, bw); if (e1 >= c[7][0]) return 100; for (let i = 1; i < c.length; i++) if (e1 <= c[i][0]) return c[i - 1][1] + (e1 - c[i - 1][0]) / (c[i][0] - c[i - 1][0]) * (c[i][1] - c[i - 1][1]); return 100; }
function e1For(st, s, bw) { const c = curve(st, bw); if (s >= 100) return c[7][0]; for (let i = 1; i < c.length; i++) if (s <= c[i][1]) return c[i - 1][0] + (s - c[i - 1][1]) / (c[i][1] - c[i - 1][1]) * (c[i][0] - c[i - 1][0]); return c[7][0]; }
function bwAt(i) {
  for (let j = Math.min(i ?? 1e9, D.daily.length - 1); j >= 0; j--) { const v = num(dval(j, "J")) ?? num(dval(j, "I")); if (v) return v; }
  return num(tgt("Current bodyweight")) || num(tgt("Start bodyweight")) || 77;
}
/* Lift variants (1.39.0, feedback item 11, agreed 13 Dec). A variant (paused, close grip, Larsen ...) is a tag on a set, or
   part of the exercise name ("Paused bench press"). It has its own PB, e1RM, history and strength table (parent table x ratio,
   rules.js), does NOT feed the parent lift's score or PBs, and still feeds the muscle scores. Flat / incline / decline stay
   their own standard lifts. Competition levels take bench from paused sets (competition form) when there are any. */
const VAR_LBL = { str: "Strength", paused: "Paused", longpause: "Long pause", closegrip: "Close grip", larsen: "Larsen", spoto: "Spoto", feetup: "Feet up", tempo: "Tempo", tempo5: "Slow tempo", pin: "Pin", floor: "Floor press", board: "Board", box: "Box", deficit: "Deficit", block: "Block pull", rackpull: "Rack pull", snatchgrip: "Snatch grip", pushpress: "Push press", zpress: "Z press" };
const VAR_FAM = { bench: ["paused", "longpause", "closegrip", "larsen", "spoto", "pin", "floor", "board", "tempo", "tempo5"], squat: ["paused", "box", "pin", "tempo"], deadlift: ["paused", "deficit", "block", "rackpull", "snatchgrip", "tempo"], ohp: ["paused", "pushpress", "zpress", "tempo"], any: ["paused", "tempo"] };
// our code -> the research file's variant tag (start of it); ratio and grade come from rules.js
const VAR_TAG = { bench: { paused: "paused", longpause: "long pause", closegrip: "close grip", larsen: "larsen", feetup: "larsen", spoto: "spoto", pin: "dead stop", floor: "floor press", board: "board press", tempo: "tempo 3-4", tempo5: "tempo 5" },
  squat: { paused: "paused", tempo: "tempo", pin: "pin", box: "box" }, deadlift: { paused: "paused", deficit: "deficit", block: "block pull", rackpull: "rack pull", snatchgrip: "snatch grip", tempo: "tempo" },
  ohp: { pushpress: "push press", zpress: "z press", paused: "paused", tempo: "paused" } };
function varRatio(fam, code) {
  const tag = (VAR_TAG[fam] || {})[code], v = tag && (RULES().variants || []).find(x => x.parent === fam && x.tag.startsWith(tag));
  return v ? { ratio: v.ratio, grade: v.grade } : { ratio: 0.93, grade: "D" };   // a lift with no study: paused / tempo ~7% down, estimate
}
const varLabel = c => VAR_LBL[c] || c;
function varFam(n) {
  n = String(n || "");
  if (/bench|larsen|spoto/i.test(n) && !/incline|decline|\bdb\b|dumbbell|machine|smith/i.test(n)) return "bench";
  if (/squat/i.test(n) && !/front|hack|smith|goblet|split|leg press|belt|pendulum|sissy|v-squat|\bdb\b|dumbbell/i.test(n)) return "squat";
  if (/dead ?lift/i.test(n) && !/romanian|\brdl\b|stiff|trap|hex|single|\bdb\b|dumbbell|smith/i.test(n)) return "deadlift";
  if (/overhead press|military|\bohp\b|push press/i.test(n) && !/\bdb\b|dumbbell|machine|seated|smith/i.test(n)) return "ohp";
  return "any";
}
const varChoices = n => /machine|cable|smith|\bdb\b|dumbbell/i.test(n) && varFam(n) === "any" ? [] : VAR_FAM[varFam(n)];
// a variant written into the exercise name -> { parent, code }
const VAR_NAME = [["paused", /\bpause[ds]?\b/i, /\s*\bpause[ds]?\b\s*/i], ["closegrip", /close[- ]grip/i, /\s*close[- ]grip\s*/i], ["larsen", /larsen/i, null], ["spoto", /spoto/i, null], ["feetup", /feet[- ]up/i, /\s*feet[- ]up\s*/i],
  ["tempo", /\btempo\b/i, /\s*\btempo\b\s*/i], ["deficit", /deficit dead/i, /\s*deficit\s*/i], ["rackpull", /rack pull/i, null], ["block", /block pull/i, null], ["snatchgrip", /snatch[- ]grip dead/i, /\s*snatch[- ]grip\s*/i], ["box", /box squat/i, /\s*box\s*/i], ["pin", /pin (press|squat)|anderson/i, null], ["floor", /floor press/i, null], ["board", /board press/i, null], ["pushpress", /push press/i, null], ["zpress", /\bz[- ]press/i, null]];
function varOfName(n) {
  for (const [code, rx, strip] of VAR_NAME) if (rx.test(n)) {
    if (code === "deficit" && /push-?up/i.test(n)) return null;
    const fam = ["larsen", "spoto", "board", "floor"].includes(code) || (code === "pin" && /press/i.test(n)) ? "bench" : ["block", "rackpull"].includes(code) ? "deadlift" : ["pushpress", "zpress"].includes(code) ? "ohp" : code === "box" || (code === "pin" && /squat|anderson/i.test(n)) ? "squat" : varFam(n);
    const parent = strip ? n.replace(strip, " ").replace(/\s+/g, " ").trim().replace(/^./, c => c.toUpperCase()) : { bench: "Bench press", squat: "Squat", deadlift: "Deadlift", ohp: "Overhead press" }[fam] || n;
    if (VAR_FAM[fam] && VAR_FAM[fam].includes(code)) return { parent, code, fam }; }
  return null;
}
const varKey = (parent, code) => parent + " · " + varLabel(code);
// rows as the analysis sees them: one row per (lift, variant). A logged row with tagged sets splits into a standard part and
// one part per variant; each part keeps the real row's sheet position but gets .key (the lift it counts for).
let vrMemo = null, vMeta = {};
function vrows() {
  if (vrMemo && vrMemo.src === rows && vrMemo.n === rows.length) return vrMemo.out;
  const out = []; vMeta = {};
  for (const y of hrows.concat(rows)) {   // earlier blocks first (read-only, x.arch = block number), then this block
    const cv = z => z.v === "str" ? "" : (z.v || "");   // a strength set is the lift itself, not a variant (own PB and score stay shared)
    const nv = varOfName(y.plain), codes = [...new Set(y.s.filter(z => z.reps !== "").map(cv))];
    if (!nv && !codes.some(Boolean)) { out.push(y); continue; }
    for (const c of codes.length ? codes : [""]) {
      const parent = nv ? nv.parent : y.plain, code = c || (nv ? nv.code : ""), fam = nv && !c ? nv.fam : varFam(parent);
      const key = code ? varKey(parent, code) : y.plain;
      if (code) vMeta[key] = { parent, code, fam, own: y.plain };
      out.push(Object.assign({}, y, { s: y.s.map(z => cv(z) === c ? z : Object.assign({}, z, { reps: "" })), key, _code: code, _real: y }));
    }
  }
  vrMemo = { src: rows, n: rows.length, out };
  queueMicrotask(() => { vrMemo = null; });
  return out;
}
const keyOf = y => y.key || y.plain;
// standard + credits for a lift key; a variant uses its parent's table x the variant ratio (estimate until research)
function liftInfo(key) {
  const m = vMeta[key];
  if (!m) return { st: stdOf(key), cred: libCred(key) };
  const ps = stdOf(m.parent) || stdOf(m.own), cred = libCred(m.own) || libCred(m.parent); if (!ps) return { st: null, cred };
  // ratio against the parent's own table (bench: the paused competition table, not the touch-and-go one)
  const vr = varRatio(m.fam, m.code), base = ps.key === "bench_tng" ? GSTD.find(s => s.k === "bench") : ps.t, G = "ABCD", g = G[Math.max(G.indexOf(base.g), G.indexOf(vr.grade))] || "D";
  const t = stdDerived("v_" + base.k + "_" + m.code, base, v => v * vr.ratio, { g, re: key, ratio: vr.ratio });
  return { st: { t, g: t.g, key: t.k, unit: t.u, bw: ps.bw, est: t.g === "D", measured: ps.measured, variant: m }, cred };
}
/* e1RM (1.37.0 / 1.39.0, feedback item 5). L1: reps in reserve count as reps (full stated RIR, max 5; Kyle 13 Dec).
   L2: measured rep curve per lift family (Nuzzo 2024 meta-regression; it already tapers at high reps).
   L3: soft ceiling near the raw record for the lift at this bodyweight (no hard cap; a logged single is never cut).
   Per set a spread (curve + RIR error); per session the best set; sessions blended on ln(e1RM), shown as a range.
   Machine leverage is NOT in here; it stays in the score's sigma. Numbers: rules.js (tools/make-rules.py). */
const E1R = () => RULES().e1 || {};
const LOWER_RX = /squat|leg press|lunge|split|step-?up|dead ?lift|\brdl\b|romanian|good ?morning|hip thrust|glute|leg ext|leg curl|hamstring|calf|adduct|abduct|hack|pendulum|nordic|kickback/i;
// curve family of a lift: from its standard key (research key_to_family), else by name, else the main curve
function e1Fam(n, st) {
  const R = E1R(), kf = R.keyFam || {}, key = st && st.variant ? (stdOf(st.variant.parent) || {}).key : st && st.key;
  if (key && kf[key]) return kf[key];
  if (key === "machine_dip") return "press_machine";
  if (/calf/i.test(n)) return "calf";
  if (/leg press/i.test(n)) return "leg_press";
  if (/leg (ext|curl)|adduct|abduct/i.test(n)) return "knee_single";
  if (/curl|raise|fly|pec deck|face pull/i.test(n)) return "arm_curl";
  if (/pushdown|extension|skull|kickback/i.test(n)) return "triceps";
  if (/pulldown|pull-?up|chin-?up/i.test(n)) return "pulldown";
  if (/row/i.test(n)) return "row";
  if (/squat|lunge|split/i.test(n)) return "squat";
  if (/dead ?lift|rdl|romanian|hip thrust|good ?morning|shrug/i.test(n)) return "hinge";
  if (/press|dip/i.test(n)) return tagsOf(n).some(t => ["pin", "plate", "cable"].includes(t)) ? "press_machine" : "bench";
  return "main";
}
const e1Kind = n => e1Fam(n, stdOf(n));
// L1: reps in reserve as reps. "partial" (agreed 13 Dec): full to 2 RIR, a quarter rep per RIR from 3 to 5. "full": stated RIR, max 5.
function rirCredit(q) { const R = E1R(); if (q == null || !(q > 0)) return 0; if (R.rirMode === "full") return Math.min(q, R.rirMax ?? 5); const f = R.rirFull ?? 2; return q <= f ? q : f + (Math.min(q, R.rirMax ?? 5) - f) * (R.rirPart ?? 0.25); }
// L2: %1RM for R reps to failure on the measured curve (Nuzzo 2024), bent per family; it already tapers at high reps
const pctMain = r => { const R = E1R(), P = R.pct || [100, 15], M = (R.repsMain || [1, 88]).map(Math.log), lr = Math.log(Math.max(r, 1));
  if (lr >= M[M.length - 1]) return P[P.length - 1];
  for (let i = 0; i < M.length - 1; i++) if (lr >= M[i] && lr <= M[i + 1]) return P[i] + (lr - M[i]) / (M[i + 1] - M[i]) * (P[i + 1] - P[i]);
  return 100; };
function pctFor(R, fam) {
  const F = (E1R().fam || {})[fam] || [1, 1], kOf2 = p => { const kk = F[0] + (F[1] - F[0]) * Math.min(1, Math.max(0, (85 - p) / 30)); return 1 + (kk - 1) * Math.min(1, (R - 1) / 4); };
  let p = pctMain(R); for (let i = 0; i < 25; i++) p = pctMain(R / kOf2(p)); return p;
}
const countedReps = (r, q) => r + rirCredit(q);
// spread of one set as a fraction of its e1RM: curve spread between people + RIR guess error (research model)
function relSd(R, q, fam) {
  const sdRir = !(q > 0) ? 0.5 : 0.6 + 0.35 * q + 0.08 * Math.max(0, R - 10);
  const sdCurve = R <= 1 ? 0 : R * (R <= 10 ? 0.26 : Math.max(0.22, 0.26 - 0.04 * (R - 10) / 4.8)) * Math.min(1, (R - 1) / 3);
  const p = pctFor(R, fam) / 100, sl = (pctFor(Math.max(1, R - 0.5), fam) - pctFor(R + 0.5, fam)) / 100;
  return Math.max(0.01, Math.hypot(sl * sdCurve, sl * sdRir) / p) + (q == null ? 0.02 : 0);
}
// L3: soft ceiling. Above T x record, each extra kg of raw estimate counts 1 / (1 + ((u - T R) / (h R))^k). A logged single is never cut.
function ceilE1(w, x, rec) {
  const C = E1R().ceil || {}, t = (C.T ?? 0.9) * rec, h = (C.h ?? 0.12) * rec, k = C.k ?? 3; if (x <= t) return x;
  const a = Math.max(w, t); let g = 0; if (x > a) { const n = 100, du = (x - a) / n; for (let i = 0; i < n; i++) { const u = a + (i + 0.5) * du; g += du / (1 + ((u - t) / h) ** k); } }
  return a + g;
}
// one set: w = effective load (kg), r = reps, q = RIR (null if not logged), fam = curve family, ref = record 1RM (or null)
function setE1(w, r, q, fam, ref) {
  const R = countedReps(r, q), raw = w * 100 / pctFor(R, fam);
  return { e: ref ? ceilE1(w, raw, ref) : raw, sd: relSd(R, q, fam), n: R };
}
// load that would give this e1RM at r reps to failure (the curve's inverse; for "what gets you to the next rank")
const loadFor = (e1, r, fam) => e1 * pctFor(Math.max(1, r), fam) / 100;
// blend: per session keep the set with the highest e1RM x (1 - spread); weighted mean of ln(e1RM), weight 1 / spread^2,
// halved every halfLife days before "now"; range = +-1 combined spread (never narrower than the best single set)
function blendE1(list, now) {
  if (!list.length) return null;
  const bySess = {}; for (const x of list) { const k = x.sk ?? 0; if (!bySess[k] || x.e * (1 - x.sd) > bySess[k].e * (1 - bySess[k].sd)) bySess[k] = x; }
  const use = Object.values(bySess), hl = E1R().halfLife ?? 28;
  const wt = x => 1 / (x.sd * x.sd) * (now == null || x.di == null ? 1 : Math.pow(0.5, Math.max(0, now - x.di) / hl));
  let W = 0, mu = 0, minSd = 1; for (const x of use) { W += wt(x); mu += wt(x) * Math.log(x.e); minSd = Math.min(minSd, x.sd); }
  mu /= W; const sd = Math.max(Math.sqrt(1 / W), minSd), e1 = Math.exp(mu), top = list.reduce((a, x) => (x.e > a.e ? x : a)).top;
  return { e1, lo: Math.exp(mu - sd), hi: Math.exp(mu + sd), sd, top, n: use.length };
}
// every logged set of one row as an estimate (effective load: pulley ratio, scale start weight; bodyweight for dips, pull-ups, standing calf)
function rowSets(y, st, bw, ref) {
  const out = [], fam = e1Fam(y.plain, st), T = tagsOf(mk(y)), assist = st.bw && isAssist(mk(y));
  if (T.includes("band")) return out;   // bands or chains: no score
  for (const z of y.s) { if (z.reps === "" || !(+z.reps > 0)) continue;
    let w = trueLoad(y, sLoad(y, z)); if (w == null) continue; if (machOf(mk(y)).sides === "uni") w *= 0.9; if (st.bw) w = assist ? bw - w : w + bw; if (!(w > 0)) continue;
    const q = z.v === "str" ? 1 : z.rir === "" ? null : effQ(+z.rir), x = setE1(w, +z.reps, q, fam, ref); x.top = { w: sLoad(y, z), r: +z.reps }; x.di = dIndexOf(y); x.sk = tkey(y); out.push(x); }
  return out;
}
// record 1RM for the soft ceiling: raw OPL record for squat / bench / deadlift at this bodyweight row, else Elite x factor
function refOf(st, bw) {
  if (!st || !st.t || !st.t.M) return null;
  const C = E1R().ceil || {}, sx = settings.std === "f" ? "F" : "M", base = st.variant ? (stdOf(st.variant.parent) || {}).key : st.key;
  const an = { bench: "bench", bench_tng: "bench", squat: "squat", deadlift: "deadlift" }[base], rr = an && C.rec && C.rec[sx] && C.rec[sx][an];
  if (rr) { let k = 0; GSTD_BW.forEach((b, i) => { if (b <= bw + 2.5) k = i; }); return rr[k] * (st.variant ? st.t.ratio || 1 : 1); }
  return curve(st, bw)[5][0] * ((C.elite || {})[sx] || 1.64);
}
// e1RM of one logged session
function sessE1(y, st, bw) { const b = blendE1(rowSets(y, st, bw, st.t ? refOf(st, bw) : null)); return b ? Object.assign(b, { e1: b.e1 }) : { e1: 0, top: null }; }
/* Baseline (1.37.0, feedback item 4; replaces "Day 1"): frozen at the end of calibration (weeks 0-2) from the last two
   calibration sessions of each lift. A lift first logged after week 2 gets its own baseline from its first two sessions.
   Until week 3 starts the card says "Baseline: building". Same rule for new lifters. */
const CALIB_END = 2;
const baseDone = () => rows.some(y => y.week > CALIB_END && loggedSets(y));
function baseRows(list) {   // list: this lift's logged rows, oldest first
  const cal = list.filter(y => y.week <= CALIB_END);
  if (cal.length) return { use: cal.slice(-2), building: !baseDone() };
  return { use: list.slice(0, 2), building: list.length < 2 };
}
const libCred = n => { const v = (D.lib || []).find(r => r && r[0] === n); return v ? libCredOf(v) : null; };
// window: "now" = last 28 days of training, "start" = first session of each lift, "best" = all time
function strength(win = "now") {
  const logged = vrows().filter(y => loggedSets(y) && num(y.load) != null);
  if (!logged.length) return null;
  const last = Math.max(...logged.map(dIndexOf));
  const ex = {}, byLift = {}, unsc = {};
  for (const y of logged.sort((a, b) => tkey(a) - tkey(b))) (byLift[keyOf(y) + (vk(y) ? VSEP + vk(y) : "")] = byLift[keyOf(y) + (vk(y) ? VSEP + vk(y) : "")] || []).push(y);   // each machine (brand / model / gym) is its own lift: own PB and e1RM
  const building = win === "start" && !baseDone();
  for (const [n, list] of Object.entries(byLift)) {
    // a machine key "Lift @ Machine" scores on the movement's table; its own Machines row decides "measured" and the trust weight
    const mkey = mk(list[0]), li = liftInfo(n.split(VSEP)[0]), cred = li.cred, st = li.st && list[0].vr ? Object.assign({}, li.st, { measured: machOf(mkey).cal === "scale" }) : li.st; if (!st || !cred) continue;
    // "now" = sets of the last 2 sessions within 28 days blended; "start" = baseline sessions blended; "best" = best single session
    let groups;
    if (win === "now") groups = [list.filter(y => dIndexOf(y) >= last - 28).slice(-2)];
    else if (win === "start") { const b = baseRows(list); if (!b.use.length || (b.building && baseDone())) continue; groups = [b.use]; }
    else groups = list.map(y => [y]);
    for (const g of groups) { if (!g.length) continue;
      const y = g[g.length - 1], bw = bwAt(dIndexOf(y)), ref = refOf(st, bw);
      const b = blendE1(g.flatMap(r => rowSets(r, st, bwAt(dIndexOf(r)), ref)), dIndexOf(y));
      if (!b || !b.e1) { if (!ex[n]) unsc[n] = { name: n, mkey, cred, unit: unitOf(mkey), y, date: sessDate(y) }; continue; }
      const sc = scoreFor(st, b.e1, bw);
      if (!ex[n] || sc > ex[n].score) ex[n] = { name: n, mkey, st, cred, e1: b.e1, e1lo: b.lo, e1hi: b.hi, esd: b.sd, top: b.top, bw, score: sc, y, date: sessDate(y) }; }
  }
  // rule 2: band from the standard table x and / (1 + sigma); rule 3: level L = weighted median, guard +-25 for sigma >= 0.25
  const all = Object.values(ex);
  all.forEach(e => { e.sig = Math.sqrt(sigOf(e.mkey, e.st) ** 2 + (e.esd || 0) ** 2); e.w = wOf(sigOf(e.mkey, e.st)); e.lo = scoreFor(e.st, e.e1 / (1 + e.sig), e.bw); e.hi = scoreFor(e.st, e.e1 * (1 + e.sig), e.bw); });
  const srt = [...all].sort((a, b) => a.score - b.score), half = all.reduce((a, e) => a + e.w, 0) / 2; let acc = 0, L = srt.length ? srt[srt.length - 1].score : 0;
  for (const e of srt) { acc += e.w; if (acc >= half) { L = e.score; break; } }
  all.forEach(e => { e.used = e.score; });
  // guard (15 Dec, Kyle's traps and leg-extension notes): an untrusted machine lift is pulled to within 25 points of the
  // OTHER lifts for the same muscle (their weighted median score), not of the whole body. A muscle's only lift is never pulled.
  const wmed = ps => { const o = [...ps].sort((a, b) => a.e.score - b.e.score), h = o.reduce((a, p) => a + p.c * p.e.w, 0) / 2; let acc = 0; for (const p of o) { acc += p.c * p.e.w; if (acc >= h) return p.e.score; } return null; };
  const groups = SG.map(([g, idx]) => {
    const parts = Object.values(ex).map(e => ({ e, c: Math.max(...idx.map(k => e.cred[k])) })).filter(p => p.c >= 0.5);
    const unscored = Object.values(unsc).filter(u => !ex[u.name] && Math.max(...idx.map(k => u.cred[k])) >= 0.5);
    if (!parts.length) return { g, score: null, parts: [], unscored };
    parts.forEach(p => { const others = parts.filter(q => q !== p), ref = others.length ? wmed(others) : null;
      p.ref = ref; p.used = ref != null && p.e.sig >= 0.25 ? Math.max(ref - 25, Math.min(ref + 25, p.e.score)) : p.e.score; p.guard = Math.abs(p.used - p.e.score) > 0.5; });
    const cs = parts.reduce((a, p) => a + p.c * p.e.w, 0), score = parts.reduce((a, p) => a + p.used * p.c * p.e.w, 0) / cs;
    // below the weight of two grade-B machine lifts the muscle tier is an estimate (striped)
    return { g, score, parts: parts.sort((a, b) => b.c * b.e.w - a.c * a.e.w), cs, est: cs < 28, unscored };
  });
  // calves with no calf lift: leg press / hack squat give a starting guess (striped estimate) until a calf raise is logged
  // standing calf total = 0.55 x leg press e1RM or 1.45 x hack squat e1RM (research start guess), scored on the calf table
  const cg = groups.find(x => x.g === "Calves"), CG = RULES().calfGuess || { legPress: 0.55, hack: 1.45 }, sc0 = stdCalf("calf");
  const legs = all.filter(e => /leg press|hack squat|v-squat/i.test(e.name) && !/calf/i.test(e.name)).map(e => ({ e, tot: e.e1 * (/leg press/i.test(e.name) ? CG.legPress : CG.hack) }));
  if (cg && cg.score == null && legs.length && sc0) { const st = { t: sc0 }; Object.assign(cg, { score: legs.reduce((a, l) => a + scoreFor(st, l.tot, l.e.bw), 0) / legs.length, est: true, guess: legs.map(l => l.e.name) }); }
  const ow = all.reduce((a, e) => a + e.w * Math.max(...e.cred), 0);
  return { groups, ex, L, building, overall: ow ? all.reduce((a, e) => a + e.used * e.w * Math.max(...e.cred), 0) / ow : null };
}
/* body figures: drawings from react-native-body-highlighter (MIT, ELABBASSI Hicham), loaded from body.js.
   Each piece is mapped to one of our muscle groups; pieces we do not track (obliques, lower back, neck, shins, knees, hands, feet) are plain body. */
const BODY = () => { const g = window.GN_BODY || {}; return settings.figure === "f" ? g.f : g.m; };
const noHair = () => settings.figure === "n";

const sgColor = (S, g) => { const x = S && S.groups.find(v => v.g === g); return x && x.score != null ? (x.est ? `url(#est${tierOf(x.score).k})` : tierOf(x.score).color) : "url(#nosc)"; };
// single lift: one tier, or a band when the uncertainty crosses a tier line
const liftRank = e => { const a = tierOf(e.lo), b = tierOf(e.hi), t = tierOf(e.score); return a.k === b.k ? { label: t.label, color: t.color, band: false } : { label: a.name + " to " + b.name, color: t.color, band: true, c2: b.color, c1: a.color }; };
// muscles with no scored lift: which logged lift would give them a score (indirect work such as bracing or grip does not)
function bodySVG(S, opts = {}) {
  const B = BODY(); if (!B) return "";
  const sel = opts.sel || "", views = opts.front ? [["front", 0, "FRONT"]] : [["front", 0, "FRONT"], ["back", 230, "BACK"]];
  const dim = g => sel && g !== sel ? ' opacity=".3"' : "";
  const one = (v, x, l, hit) => { const V = B[v]; return `<svg x="${x}" y="0" width="220" height="430" viewBox="${V.vb.join(" ")}">${hit ? "" : `<path d="${V.o}" class="sil" stroke-width="6"/>`}${V.p.map(([g, ps]) => ps.map(d =>
      hit ? (g && g[0] !== "_" ? `<path d="${d}" data-sg="${g}" fill="transparent" stroke="transparent" stroke-width="10"/>` : "")
      : g === "_hair" ? (noHair() ? "" : `<path d="${d}" class="hair"/>`)
      : g ? `<path d="${d}" fill="${sgColor(S, g)}"${dim(g)} stroke="var(--card)" stroke-width="3"/><path d="${d}" fill="url(#gsh)"${dim(g)} pointer-events="none"/>`
      : `<path d="${d}" class="neu" stroke="var(--card)" stroke-width="2.5"/>`).join("")).join("")}</svg>${hit ? "" : `<text x="${x + 110}" y="446" text-anchor="middle" class="bl">${l}</text>`}`; };
  const W = opts.front ? 220 : 450;
  return `<svg class="body" viewBox="0 0 ${W} 452" role="img" aria-label="Strength by muscle"><defs><pattern id="nosc" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="var(--soft)"/><rect width="3" height="8" fill="var(--line)" opacity=".25"/></pattern>${TIERS.map((t, i) => `<pattern id="est${i}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${t[2]}"/><rect width="3" height="8" fill="var(--soft)" opacity=".55"/></pattern>`).join("")}<linearGradient id="gsh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs>${views.map(([v, x, l]) => one(v, x, l)).join("")}${opts.nohit ? "" : views.map(([v, x]) => one(v, x, "", true)).join("")}</svg>`;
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
/* Competition levels (1.35.0, Kyle 12-13 Dec 2026): only lifts with real leaderboards (powerlifting, weightlifting, strongman
   max-load lifts). Cut-offs from comp.js (tools/make-comp.py). Tested and untested pooled. Level 1 Personal = under 80% of
   Local, 2 Gym / Club = 80% to Local. Colours must differ from the heatmap rarity colours: Slate, Copper, Amber, Peridot,
   Malachite, Diamond (Aether), Cobalt, Amethyst, Crimson, Prismatic. Levels the data file marks as an estimate show "est.". */
const COMP_PRISM = "linear-gradient(115deg,#FF6B8B,#FFB648 25%,#7BE38A 45%,#4FC6FF 65%,#B98CFF 85%,#FF6B8B)";
// names (Kyle 15 Dec 21:19, one word each, in real meet order): 6 = podium at international opens (Arnold, Commonwealths),
// 8 = world top 10, 9 = best active lifter, 10 = world record. Change the names here only.
const COMP_LV = [["Novice", "#5E6B7A"], ["Club", "#B87333"], ["Local", "#E58A1F"], ["Regional", "#A9C934"], ["National", "#0F9E7B"],
  ["Invitational", "#8FE3EE"], ["Continental", "#2343C6"], ["Elite", "#D45CC8"], ["Champion", "#99142E"], ["Legend", COMP_PRISM]];
/* Colour-blind safe and Greyscale (Me > Accessibility > Colour vision), 1.52.0: the parts added after that setting was built
   now follow it. Badge rarity uses the same 6 dark-to-light steps as the strength ranks (TIER_CVD); the 10 competition
   levels use 10 dark-to-light steps of the same scale (cividis), so a higher level is always lighter, for red-green,
   blue-yellow and no-colour sight. Level 10 loses its rainbow there: a rainbow has no order without colour. */
const cvOn = () => !!cvMode();
const COMP_TRI = ["#1B0626", "#3D0F47", "#63195A", "#882460", "#AD325C", "#CE4A52", "#E66B50", "#F3915F", "#F9B786", "#FDE0C0"];
const hexLum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/* the row under the Colour vision choice: the colours of the chosen mode, as the app uses them */
function cvPreview() {
  const sw = (bg, t, ink) => `<i style="background:${bg};color:${ink || (hexLum(bg) > 0.18 ? "#0D0D0F" : "#fff")}">${t}</i>`;
  return `<div class="cvprev" aria-label="The colours of this mode"><div><span>Good · watch · accent</span><b>${["var(--grn)", "var(--amb)", "var(--red)"].map((c, i) => `<i style="background:${c}">${["Aa", "Aa", "Aa"][i]}</i>`).join("")}</b></div>
    <div><span>Modifier badges</span><b class="cvmb">${["ss", "lp", "sh", "ds", "rp", "bfr"].map(k => `<i class="mb-${k}"></i>`).join("")}</b></div>
    <div><span>Ranks, Beginner to World Class</span><b class="cvrk">${TIERS.map((t, i) => sw(t[2], i + 1).replace("<i ", `<i class="${rarityPat(i) ? "rp" : ""}" `)).join("")}</b></div>
    <div><span>Competition levels 1 to 10</span><b>${COMP_LV.map((l, k) => sw(compBg(k), k + 1, compInk(k))).join("")}</b></div></div>`;
}
const COMP_CVD = ["#00224E", "#123570", "#3B496C", "#575D6D", "#707173", "#8A8678", "#A59C74", "#C3B369", "#E1CC55", "#FEE838"];
/* B13 rework: the rank colours stay the app's own; red-weak / green-weak swap only Mythic red (seen as dark olive) to charcoal.
   The second rank of each hue the type can see gets stripes (rarityPat). safe and grey keep the one shared set. */
const RAR_PAT = { protan: [3, 4, 5], deutan: [3, 4, 5], tritan: [2, 3, 4] };
const rarityCol = r => ["protan", "deutan"].includes(cvMode()) ? (r === 5 ? "#2B2B2B" : RARITY[r]) : cvMode() === "tritan" ? RARITY[r] : cvOn() ? TIER_CVD[r] : RARITY[r];
const rarityPat = r => (RAR_PAT[cvMode()] || []).includes(r);
const compBg = k => cvMode() === "tritan" ? COMP_TRI[k] : cvOn() ? COMP_CVD[k] : COMP_LV[k][1];
const compInk = k => cvOn() ? (hexLum(compBg(k)) > 0.18 ? "#0D0D0F" : "#fff") : [0, 1, 4, 6, 8].includes(k) ? "#fff" : "#0D0D0F";
const COMP_SQ_X = /front|smith|safety|ssb|hack|goblet|split|box|belt|\bdb\b|dumbbell|machine|sissy|pistol|cyclist|v-squat|sumo squat|spanish|zercher|overhead|\bpin\b|anderson|cambered|kettlebell|landmine|pendulum|jump|pause|tempo/i;
const COMP_BP_X = /incline|decline|close|smith|\bdb\b|dumbbell|machine|floor|board|\bpin\b|spoto|larsen|feet[- ]?up|reverse|swiss|football|cambered|1[- ]?arm|single|tempo/i;
const COMP_DL_X = /romanian|\brdl\b|stiff|trap|hex|smith|single|deficit|block|rack|axle|snatch|\bdb\b|dumbbell|kettlebell|jefferson|suitcase|elevated|pause|band|partial|silver|elephant|hummer|\bcar\b|frame|tempo/i;
// [key, label, test]; first match wins, so the strongman lifts come before the barbell lifts
const COMP_LIFTS = [
  ["axle_deadlift", "Axle deadlift", n => /\baxle\b/i.test(n) && /dead ?lift/i.test(n)],
  ["axle_press", "Axle press", n => /\baxle\b/i.test(n) && /press|jerk/i.test(n)],
  ["log_press", "Log press", n => /\blog\b/i.test(n) && /press|jerk|clean/i.test(n)],
  ["atlas_stone", "Atlas stone", n => /atlas|\bstones?\b/i.test(n) && !/carry|hold|walk/i.test(n)],
  ["cleanjerk", "Clean and jerk", n => /clean\s*(and|&|\+|n)\s*jerk|\bc\s*&\s*j\b/i.test(n)],
  ["snatch", "Snatch", n => /\bsnatch\b/i.test(n) && !/power|hang|pull|grip|balance|block|muscle|press|dead|high|squat|push/i.test(n)],
  ["squat", "Squat", n => /squat/i.test(n) && (/back|barbell|low-?bar|high-?bar|competition/i.test(n) || /^\s*squat\s*$/i.test(n)) && !COMP_SQ_X.test(n)],
  ["bench", "Bench press", n => /bench press|^\s*bench\s*$/i.test(n) && !COMP_BP_X.test(n)],
  ["deadlift", "Deadlift", n => /dead ?lift/i.test(n) && !COMP_DL_X.test(n)]];
const compOf = n => { const c = COMP_LIFTS.find(l => l[2](n)); return c && (window.GN_COMP || {})[c[0]] ? c : null; };
function compLadder(key, bw) {
  const d = (window.GN_COMP || {})[key]; if (!d) return null;
  const L = d[settings.std === "f" ? "F" : "M"]; if (!L || !L.length) return null;
  return L.find(c => c[1] == null || bw <= c[1]) || L[L.length - 1];
}
function compPlace(key, kg, bw) {
  const c = compLadder(key, bw); if (!c) return null;
  let k = 0; c[2].forEach((v, i) => { if (kg >= v) k = i; });
  while (k < 9 && c[2][k + 1] === c[2][k] && kg >= c[2][k + 1]) k++;
  const nk = c[2].findIndex((v, i) => i > k && v > kg);
  return { key, kg, bw, cls: c[0], open: c[1] == null, cut: c[2], est: c[3], k, next: nk < 0 ? null : nk };
}
// best single estimate per competition lift: a 1-rep max from sets of 10 reps or fewer (setE1: RIR-credited, lift curve, soft ceiling at the record; a true single = the load)
function compBest() {
  const out = {};
  for (const y of vrows().filter(y => loggedSets(y) && num(y.load) != null)) {
    const vm = vMeta[keyOf(y)], c = compOf(vm ? vm.parent : y.plain); if (!c) continue;
    const paused = (vm && vm.code === "paused") || /competition|\bcomp\b/i.test(y.plain); if (vm && !(paused && c[0] === "bench")) continue;   // other variants never count
    if (c[0] === "bench" && !paused) continue;   // competition bench is paused: touch-and-go sets never count (Kyle 16 Dec 23:56)
    const bw0 = bwAt(dIndexOf(y)), lad = compLadder(c[0], bw0), ref = lad ? lad[2][9] : null, kind = e1Fam(y.plain, stdOf(y.plain));
    for (const z of y.s) { if (z.reps === "" || +z.reps < 1 || +z.reps > 10) continue;
      const w = trueLoad(y, sLoad(y, z)); if (!w) continue;
      let e = setE1(w, +z.reps, z.rir === "" ? null : effQ(+z.rir), kind, ref).e;
      const slot = c[0];
      if (!out[slot] || e > out[slot].e1) out[slot] = { key: c[0], label: c[1], e1: e, w: sLoad(y, z), r: +z.reps, y, bw: bwAt(dIndexOf(y)), paused }; } }
  return out;
}
function compData() {
  const B = compBest(), list = [];
  for (const key of ["squat", "bench", "deadlift", "snatch", "cleanjerk", "log_press", "axle_press", "axle_deadlift", "atlas_stone"]) { const b = B[key], label = (COMP_LIFTS.find(l => l[0] === key) || [])[1]; if (!b) continue; const p = compPlace(key, b.e1, b.bw); if (p) list.push(Object.assign(p, { label, b })); }
  const bw = bwAt(), tot = (k, parts, label) => { if (parts.every(p => B[p])) { const kg = parts.reduce((a, p) => a + B[p].e1, 0), p = compPlace(k, kg, bw); if (p) list.push(Object.assign(p, { label, parts })); } };
  tot("pl_total", ["squat", "bench", "deadlift"], "Powerlifting total"); tot("wl_total", ["snatch", "cleanjerk"], "Weightlifting total");
  const ord = ["squat", "bench", "deadlift", "pl_total", "snatch", "cleanjerk", "wl_total", "log_press", "axle_press", "axle_deadlift", "atlas_stone"];
  return list.sort((a, b) => ord.indexOf(a.key) - ord.indexOf(b.key));
}
/* competition section (Kyle 15 Dec 21:15): scoreboard + attempt strip, levels shown as cut gems with no number (gem.js, drawn
   with pixelfx) and a colour key. The names live only in COMP_LV. Attempts: about 91%, 96% and 100% of the estimated max,
   rounded down to 2.5 kg (never plan above the estimate). */
const r25 = v => Math.floor(v / 2.5 + 1e-9) * 2.5;
const compGem = (k, px = 2) => `<canvas class="cgem" data-gem="${k}" width="36" height="34" style="width:${36 * px / 2}px" role="img" aria-label="${esc(COMP_LV[k][0])}"></canvas>`;
const gemCol = k => k === 9 && !cvOn() ? "prism" : compBg(k);   // level 10 = moving rainbow, except in the colour-vision modes
const gemLive = new Set(), gemIO = typeof IntersectionObserver === "function" ? new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? gemLive.add(e.target) : gemLive.delete(e.target))) : null;
let gemRaf = 0;
function gemTick(ms) {
  gemRaf = 0; if (!window.GNGEM) return;
  const still = reduceMotion, t = still ? 1 : ms / 1000;
  for (const c of gemLive) { if (!c.isConnected) { gemLive.delete(c); continue; } const k = +c.dataset.gem; GNGEM.draw(c, k, gemCol(k), t + k * 0.37); }
  if (gemLive.size && !still) gemRaf = requestAnimationFrame(gemTick);
}
function gemsOn(root) {
  if (!gemIO || !window.GNGEM) return;
  root.querySelectorAll("canvas.cgem").forEach(c => { gemIO.observe(c); GNGEM.draw(c, +c.dataset.gem, gemCol(+c.dataset.gem), 1); });
  setTimeout(() => { if (!gemRaf) gemRaf = requestAnimationFrame(gemTick); }, 50);
}
let cpaSel = null;
document.addEventListener("click", ev => { const b = ev.target.closest("[data-cpk]"); if (!b) return; cpaSel = +b.dataset.cpk; if (typeof haptic === "function") haptic("tap"); render(); });
function compCard() {
  const L = compData(), sex = settings.std === "f" ? "women's" : "men's";
  if (!L.length) return `<section class="card comp"><h2>Competition levels</h2><p class="sub">Log a squat, bench press or deadlift (or a weightlifting or strongman lift) to see its level at a meet.</p></section>`;
  const kgT = v => (Math.round(v * 2) / 2).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const tots = L.filter(p => p.parts), T = tots[0], lifts = L.filter(p => !p.parts);
  const tag = p => ({ squat: "S", bench: "B", deadlift: "D", snatch: "Sn", cleanjerk: "C&J" })[p.key] || p.label;
  const togo = p => p.next != null && p.cut[p.next] ? Math.max(0, p.cut[p.next] - p.kg) : null;
  const bar = p => { const lo = p.cut[p.k] || 0, hi = p.next != null ? p.cut[p.next] : lo, pc = hi > lo ? Math.max(3, Math.min(100, (p.kg - lo) / (hi - lo) * 100)) : 100;
    return `<div class="cpbar"><i style="width:${pc}%;background:${p.k === 9 && !cvOn() ? COMP_PRISM : compBg(p.k)}"></i></div>`; };
  const nextTxt = p => togo(p) != null ? `<b>${kgT(togo(p))} kg</b> to ${esc(COMP_LV[p.next][0])}` : "Top level";
  const lvl = p => `<span class="cpa-lv">${esc(COMP_LV[p.k][0])}${p.est[p.k] ? ' <i class="cest" title="Our own estimate: meet results for this level are thin">est.</i>' : ""}</span>`;
  const att = p => [0.91, 0.96, 1].map(f => r25(p.kg * f));
  const cls = (T || L[0]).open ? "open class" : esc((T || L[0]).cls) + " kg class";
  // RW1 (Kyle, powerlifting lab round 2): the ten-colour strip under the total with your marker; tap a block or a gem and the note names that level
  const strip = P => { const lo = P.cut[P.k] || 0, hi = P.next != null ? P.cut[P.next] : lo, f = hi > lo ? Math.max(0, Math.min(1, (P.kg - lo) / (hi - lo))) : 1, pos = Math.min(99.5, (P.k + f) * 10), sel = cpaSel == null ? P.k : cpaSel;
    return `<div class="cpa-strip"><div class="cpa-sg">${COMP_LV.map((l, k) => `<button type="button" data-cpk="${k}" aria-label="${esc(l[0])}" aria-pressed="${k === sel}" class="${k === sel ? "on" : ""}" style="background:${k === 9 && !cvOn() ? COMP_PRISM : compBg(k)}"></button>`).join("")}</div><i class="cpa-you" style="left:${pos}%"></i><span class="cpa-yt" style="left:${pos}%">You</span></div>
      <div class="cpa-note">${compGem(sel, 2)}<div><b>${esc(COMP_LV[sel][0])}</b>${sel === P.k ? ' <span class="cpa-me">You</span>' : ""}<div class="sub">${sel ? (P.cut[sel] ? "Total from " + kgT(P.cut[sel]) + " kg" : "No meet data for this level") : "The start"}${sel > P.k && P.cut[sel] ? " · " + kgT(P.cut[sel] - P.kg) + " kg to go" : ""}</div></div></div>`; };
  const hero = (P, big) => `<div class="cpa-hero${big ? "" : " sm"}"><div><span class="num">${kgT(P.kg)}</span><small>kg${big ? "" : " " + esc(P.label.toLowerCase())}</small></div><span data-cpk="${P.k}">${compGem(P.k, big ? 5 : 3)}</span></div>${lvl(P)}${big && P.key === "pl_total" ? strip(P) : bar(P)}<div class="cpa-nx">${nextTxt(P)}</div>`;
  return `<section class="card comp cpa"><div class="nutlabel">${T ? esc(T.label) : "Competition lifts"} · ${cls}</div>
    ${T ? hero(T, true) : ""}${tots.slice(1).map(P => hero(P, false)).join("")}
    <div class="cpa-tiles${lifts.length < 3 ? " few" : ""}">${lifts.map(p => `<div class="cpa-t"><div class="cpa-th"><span class="cpa-l">${esc(tag(p))}</span><span data-cpk="${p.k}">${compGem(p.k, 3)}</span></div><span class="num">${kgT(p.kg)}</span>${lvl(p)}${bar(p)}<small>${nextTxt(p)}</small>
      <div class="cpa-att">${att(p).map((a, i) => `<div><i>${["1st", "2nd", "3rd"][i]}</i><b>${kgT(a)}</b></div>`).join("")}</div>${p.b && p.b.tng ? `<small class="cpa-tng">From touch-and-go sets. Log a paused set for meet form.</small>` : ""}</div>`).join("")}</div>
    <details class="more cpa-key"><summary>Level key</summary><div class="cpa-keyg">${COMP_LV.map((l, i) => `<div>${compGem(i)}<span>${esc(l[0])}</span></div>`).join("")}</div>
      <p class="hint">Estimated 1-rep max from your best set of 10 reps or fewer, against ${sex} meet results in your class. Level 1 is under 80% of a typical local meet win and level 2 is 80% up to it. Levels 3 to 7 are typical winning (or podium) lifts at ${COMP_LV.slice(2, 7).map(l => esc(l[0])).join(", ")} meets. ${esc(COMP_LV[7][0])} is world top 10, ${esc(COMP_LV[8][0])} the best active lifter and ${esc(COMP_LV[9][0])} the world record. <b>est.</b> = our own estimate where meet results are thin.</p>
      <p class="hint">Attempts: about 91%, 96% and 100% of the estimated max, rounded down to 2.5 kg. A plan, not a promise: adjust on the day.</p></details></section>`;
}
/* Powerlifting section, parts 1 and 2: training tools (Progress > SBD). Picked by Kyle in the powerlifting lab, 15 Dec 2026:
   countdown home (HB1), today's top set (WS4), peaking blocks as a bar (PK1), trend chart with the goal line (RF2),
   the next milestone and the ladder that fills itself (RW4, RW5), three scores and "what total do I need" (PT1, PT3).
   Part 2: fatigue check that offers and never decides (RW6, RW7), Prilepin table and tonnage (IN2, IN3), overload dial (OL3),
   weight class path with no water cuts (WC1, WC3), clubs and badges earned only by logged singles (XT5, decision B11).
   Reads the same sets as the competition scoreboard (compBest in app.js). Everything is worked out from the log;
   the only saved values are the meet date, the meet name and a goal per lift (settings.pl).
   Our own estimates, not research: the block split, the "realistic" limits and the straight-line projection.
   Points: published DOTS, IPF GL and Wilks coefficients. Scores are only comparable inside one division. */
let plLift = "bench", plWk = null, plReps = 3, plRpe = 8, plEdit = false, plDotsGoal = 0, plTool = "", plOver = 105, plTon = null;
const PL_KEYS = ["squat", "bench", "deadlift"], PL_NAME = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };
const PL_BLK = { vol: ["Volume", "#2563EB"], str: ["Strength", "#E8B400"], peak: ["Peaking", "#FF5A1F"], tap: ["Taper", "#1F9D55"] };
const plCfg = () => settings.pl || (settings.pl = { date: "", name: "", goal: {} });
/* D25/D34 (Kyle 18 Dec 22:35, option A): no meet data is copied into the app, because no calendar states free reuse terms.
   The app links to the federations' own calendars, and the user types the meet in (date, name, federation). */
const PL_FEDS = [["British Powerlifting", "https://www.britishpowerlifting.org/calendar", "IPF affiliate, tested"], ["BDFPA", "https://www.bdfpa.co.uk/competitions/", "Drug free"], ["IPF", "https://www.powerlifting.sport/championships/calendar", "International"]];
const plFind = () => `<div class="plfind plgap"><div class="nutlabel">Find a meet</div><p class="hint">These links open each federation's own calendar. Pick a meet there, then type its date, name and federation here.</p><div class="plfeds">${PL_FEDS.map(([n, u, d]) => `<a class="plfed" href="${u}" target="_blank" rel="noopener noreferrer"><b>${esc(n)}</b><span>${esc(d)}</span></a>`).join("")}</div></div>`;
const plN25 = v => Math.round(v / 2.5) * 2.5, plUp25 = v => Math.ceil(v / 2.5 - 1e-9) * 2.5;
const plKg = v => (Math.round(v * 2) / 2).toLocaleString(undefined, { maximumFractionDigits: 1 });

/* per lift: best estimate (the scoreboard's own number), the best estimate of each week, and the heaviest load done for 1, 2, 3 and 5 reps */
function plData() {
  const B = compBest(), out = {};
  for (const k of PL_KEYS) if (B[k]) out[k] = { key: k, e1: B[k].e1, tng: !!B[k].tng, fam: e1Fam(B[k].y.plain, stdOf(B[k].y.plain)), wk: {}, rep: {}, repAt: {}, single: 0, sets: {}, wn: {} };
  for (const y of vrows().filter(y => loggedSets(y) && num(y.load) != null)) {
    const vm = vMeta[keyOf(y)], c = compOf(vm ? vm.parent : y.plain); if (!c || !out[c[0]]) continue;
    const paused = (vm && vm.code === "paused") || /competition|\bcomp\b/i.test(y.plain); if (vm && !(paused && c[0] === "bench")) continue;
    if (c[0] === "bench" && !paused) continue;
    const o = out[c[0]], di = dIndexOf(y), wkI = Math.floor(di / 7), lad = compLadder(c[0], bwAt(di)), ref = lad ? lad[2][9] : null;
    for (const z of y.s) { if (z.reps === "" || +z.reps < 1 || +z.reps > 10) continue;
      const w = trueLoad(y, sLoad(y, z)); if (!w) continue;
      let e = setE1(w, +z.reps, z.rir === "" ? null : effQ(+z.rir), o.fam, ref).e;
      if (!(o.wk[wkI] >= e)) o.wk[wkI] = e;
      o.wn[wkI] = y.week;
      if (+z.reps === 1 && w > o.single) o.single = w;   // a true single: the only thing that proves a level or a club
      (o.sets[wkI] || (o.sets[wkI] = [])).push({ w, r: +z.reps, q: z.rir === "" ? null : +z.rir, plan: rirT(y.rirBase ?? y.rir) });
      for (const r of [1, 2, 3, 5]) if (+z.reps >= r && !(o.rep[r] >= w)) { o.rep[r] = w; o.repAt[r] = di; } } }
  // Kyle 18 Dec: a powerlifter can start before logging each lift. A typed-in max stands in until a logged set exists.
  const st = plCfg().start || {}, nm = { squat: "Squat", bench: "Bench press", deadlift: "Deadlift" };
  for (const k of PL_KEYS) if (!out[k] && num(st[k]) >= 20) { let fam = "bb"; try { fam = e1Fam(nm[k], stdOf(nm[k])); } catch (e) {}
    out[k] = { key: k, e1: num(st[k]), tng: false, fam, wk: {}, rep: {}, repAt: {}, single: 0, sets: {}, wn: {}, typed: true }; }
  for (const k in out) out[k].series = Object.keys(out[k].wk).map(Number).sort((a, b) => a - b).map(w => [w, out[k].wk[w]]);
  return out;
}
const plStartForm = (ks, D0) => `<div class="plform plstart">${ks.map(k => `<label>${PL_NAME[k]} best, kg<input type="number" inputmode="decimal" step="2.5" min="20" max="600" data-plf="start:${k}" value="${esc((plCfg().start || {})[k] || "")}" placeholder="${k === "bench" ? "Paused, 1 rep" : "1 rep"}"></label>`).join("")}</div>
  <p class="hint">Type your best single, or a recent heavy single you are sure of. Logged sets replace it as soon as you log that lift.</p>`;
const plLoadFor = (o, e, reps, rir) => e * pctFor(countedReps(reps, rir), o.fam) / 100;   // load for reps at an estimated max
const plGoal = o => num(plCfg().goal[o.key]) || plUp25(o.e1 * 1.03);
function plMeet() {
  const d = plCfg().date; if (!/^\d{4}-\d\d-\d\d$/.test(d)) return null;
  const t = new Date(d + "T00:00:00"), days = Math.round((t - today0()) / 864e5); if (!(days >= 0)) return null;
  return { days, weeks: Math.max(1, Math.ceil(days / 7)), date: t };
}
/* blocks, worked back from the meet: taper 1 week, peaking 2 to 3, strength and volume share the rest */
function plPeak(o, n) {
  n = Math.max(2, Math.min(24, n));
  const tap = 1, pk = Math.min(n - tap, n >= 10 ? 3 : n >= 5 ? 2 : 1), rest = n - tap - pk, str = Math.round(rest * 0.45), vol = rest - str, goal = plGoal(o), W = [];
  for (let i = 0; i < n; i++) {
    const b = i < vol ? "vol" : i < vol + str ? "str" : i < n - tap ? "peak" : "tap", j = b === "vol" ? i : b === "str" ? i - vol : b === "peak" ? i - vol - str : 0, len = { vol, str, peak: pk, tap }[b], f = len > 1 ? j / (len - 1) : 1;
    const pct = b === "vol" ? 70 + 7.5 * f : b === "str" ? 80 + 8 * f : b === "peak" ? [88, 92, 95][Math.min(2, j + (3 - pk))] : 91, reps = b === "vol" ? 5 : b === "str" ? (f > 0.6 ? 2 : 3) : 1, sets = b === "vol" || b === "str" ? 4 : b === "peak" ? 2 : 1;
    const base = o.e1 + (goal - o.e1) * Math.min(1, (i + 1) / Math.max(1, n - 1)), kg = plN25(base * pct / 100);
    W.push({ i, b, reps, sets, kg, of: kg / o.e1 * 100 }); }
  const perWk = (goal / o.e1 - 1) * 100 / n;
  return { W, goal, ok: perWk <= 0.35 ? 0 : perWk <= 0.7 ? 1 : 2, blocks: [["vol", vol], ["str", str], ["peak", pk], ["tap", tap]].filter(b => b[1] > 0) };
}
/* straight line through the last 8 weekly bests, read at the meet week */
function plForecast(o, meetWk, nowWk) {
  const p = o.series.slice(-8); if (p.length < 3) return null;
  const mx = p.reduce((a, q) => a + q[0], 0) / p.length, my = p.reduce((a, q) => a + q[1], 0) / p.length, den = p.reduce((a, q) => a + (q[0] - mx) ** 2, 0); if (!den) return null;
  // early jumps do not last: the weekly rate is held between -1% and +0.5% of the estimated max, and counted only from this week on
  const sl = Math.max(-0.01 * o.e1, Math.min(0.005 * o.e1, p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / den)), last = p[p.length - 1];
  return { sl, at: last[1] + sl * Math.max(0, meetWk - Math.max(last[0], nowWk == null ? last[0] : nowWk)), from: last };
}
/* points */
const PL_DOTS = { m: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.0000010930], f: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706] };
const PL_WILKS = { m: [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-06, -1.291e-08], f: [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 4.731582e-05, -9.054e-08] };
const PL_GL = { m: [1199.72839, 1025.18162, 0.00921], f: [610.32796, 1045.59282, 0.03048] };   // classic (raw / sleeves)
const plPoly = (c, x) => c.reduce((a, k, i) => a + k * x ** i, 0), plClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plSex = () => settings.std === "f" ? "f" : "m";
const plDotsK = (sx, bw) => 500 / plPoly(PL_DOTS[sx], plClamp(bw, 40, sx === "m" ? 210 : 150));
const plWilksK = (sx, bw) => 500 / plPoly(PL_WILKS[sx], sx === "m" ? plClamp(bw, 40, 201.9) : plClamp(bw, 26.51, 154.53));
const plGlK = (sx, bw) => { const [A, Bc, C] = PL_GL[sx]; return 100 / (A - Bc * Math.exp(-C * bw)); };

/* part 2 helpers */
const plWkName = (o, wi) => o.wn && o.wn[wi] != null ? (o.wn[wi] === 0 ? "Intro" : "Week " + o.wn[wi]) : "Week";
// fatigue: weeks where the logged effort ran at least 1 rep harder than planned, and weeks where the estimated max fell
function plFatigue(o) {
  const wks = Object.keys(o.sets).map(Number).sort((a, b) => a - b), rowsW = wks.map(w => { const S = o.sets[w].filter(z => z.q != null); if (!S.length) return null; const top = S.reduce((a, z) => z.w > a.w || (z.w === a.w && z.q < a.q) ? z : a, S[0]); return { w, plan: top.plan, got: top.q, hard: top.q <= top.plan - 1 }; }).filter(Boolean).slice(-3);
  const s = o.series, n = s.length, dip = n >= 3 && s[n - 1][1] < s[n - 2][1] && s[n - 2][1] < s[n - 3][1];
  const run = rowsW.length >= 2 && rowsW[rowsW.length - 1].hard && rowsW[rowsW.length - 2].hard;
  return { rows: rowsW, dip, run, flag: dip || run, wk: n ? s[n - 1][0] : null };
}
const plEase = (o, nowWk) => { const e = (plCfg().ease || {})[o.key]; return e && e.pick === "y" && nowWk <= e.wk + 1 ? 0.95 : 1; };   // a taken lighter week lasts until the week after the flag
// Prilepin's chart: zone, reps a set, range and best count of reps (an old coaching rule, not research)
const PL_PRI = [[55, 70, "3–6", 18, 30, 24], [70, 80, "3–6", 12, 24, 18], [80, 90, "2–4", 10, 20, 15], [90, 999, "1–2", 4, 10, 7]];
const PL_TOOLS = { sl: ["Slingshot bench", "bench", "Full reps. The sling helps most at the chest."], rb: ["Reverse band bench", "bench", "Bands hang from the rack and help at the bottom."], wo: ["Squat walk-out", "squat", "Unrack, stand, rack. No squat."], rp: ["Rack pull", "deadlift", "The bar starts just below the knee."] };
function plWeight(meet) {
  const tIdx = dailyIndexFor(today0()), pts = [], avg = [];
  D.daily.forEach((r, i) => { if (i > tIdx || i < tIdx - 41) return; const a = num(r[colIdx("I")]), b = num(r[colIdx("J")]); if (r[colIdx("I")] !== undefined && r[colIdx("I")] !== "" && a != null) pts.push([i, a]); if (r[colIdx("J")] !== "" && b != null && pts.length) avg.push([i, b]); });
  const lad = compLadder("squat", bwAt()), cls = num(plCfg().cls) || (lad && lad[1]) || null, now = avg.length ? avg[avg.length - 1][1] : pts.length ? pts[pts.length - 1][1] : null;
  if (now == null) return `<section class="card plx"><h2>Weight class</h2><p class="sub">Log your morning weight on Today. This card then shows your 7-day average against your class limit.</p></section>`;
  if (!cls) return `<section class="card plx"><h2>Weight class</h2><p class="sub">You are in the open class at ${now.toFixed(1)} kg, so there is no limit to make. Set a class under "Change" to track one.</p></section>`;
  const need = now - cls, wk = meet ? meet.weeks : null, rate = need > 0 && wk ? need / now * 100 / wk : 0, st = need <= 0 ? 0 : !wk ? 4 : rate <= 0.5 ? 1 : rate <= 1 ? 2 : 3;
  const ST = [["In your class", "ok", "Hold your weight. Nothing to do."], ["Easy pace", "ok", "A small daily cut in food gets you there."], ["Firm pace", "warn", "It can be done with a steady plan. Start this week."], ["Too fast", "bad", "Do not chase it. Lift in the class above or pick a later meet."], ["Over the limit", "warn", "Set a meet date to get a weekly pace."]][st];
  const W = 340, H = 130, L = 34, R = 10, T = 10, B = 20, all = pts.concat(avg), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(tIdx, x0 + 6), ys = all.map(p => p[1]).concat([cls]), y0 = Math.floor(Math.min(...ys) - 0.5), y1 = Math.ceil(Math.max(...ys) + 0.5);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  let s = `<svg class="chart pltrend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Body weight against the ${cls} kg class limit">`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)" opacity=".35"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${yv.toFixed(1)}</text>`; }
  s += `<line x1="${L}" x2="${W - R}" y1="${Y(cls)}" y2="${Y(cls)}" stroke="var(--pink,#FF2E7E)" stroke-width="2" stroke-dasharray="5 4"/><text x="${W - R}" y="${Y(cls) + 12}" text-anchor="end" fill="var(--pink,#FF2E7E)">${cls} KG CLASS</text>`;
  s += pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="var(--mut)" opacity=".6"/>`).join("") + (avg.length > 1 ? `<polyline fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" points="${avg.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>` : "") + `</svg>`;
  return `<section class="card plx"><h2>Weight class</h2><div class="plrow"><div class="plnw"><span class="num plbig">${now.toFixed(1)}</span> <span class="plunit">kg</span><div class="sub">7-day average</div></div><div class="plright"><span class="plchip ${ST[1]}">${ST[0]}</span>${need > 0 && wk ? `<div class="plgap"><b class="num">${(need / wk).toFixed(2)} kg a week</b></div><div class="sub">${rate.toFixed(2)}% of body weight, ${wk} week${wk === 1 ? "" : "s"}</div>` : need > 0 ? `<div class="plgap"><b class="num">${need.toFixed(1)} kg over</b></div>` : ""}</div></div>
    ${s}<p class="sub plgap">${ST[2]}</p><p class="hint">Dots are morning weigh-ins, the line is the 7-day average. The app supports up to 1% of body weight a week by food. It does not plan water cuts.</p></section>`;
}
const plChips = (act, opts, cur) => `<div class="chips eq" style="--n:${opts.length}">${opts.map(([v, l]) => `<button type="button" data-pl="${act}" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join("")}</div>`;
const plPlates = w => { const p = platesFor((w - 20) / 2); return w > 20 ? "Each side: " + (p.out.join(" + ") || "–") + (p.left > 0.01 ? " (" + plKg(p.left) + " kg short with your plates)" : "") : "Bar only"; };

/* Powerlifting section, part 3: meet day. Picked by Kyle in the powerlifting lab, 15-16 Dec 2026:
   attempt plan by meet style with a make chance (WS1), work back from a goal total (WS3), warm-up room as a rail moved by
   a lifter count (RX2), attempts where only the referees' call moves the plan (RW3), kit list (XT4).
   The make chance is our own rough curve (95% of the max goes about 9 times in 10, 100% about 6 in 10), not research.
   Saved: settings.pl.style, settings.pl.att {d, res, w, take}, settings.pl.kit; the lifter count is kept on this phone (gl.plwu). */
const PL_STYLE = { safe: ["Bank it", [0.90, 0.95, 0.985], "Nine good lifts first. Best for a first meet or a qualifying total."], std: ["Standard", [0.91, 0.96, 1], "An opener you could triple, a 3rd attempt at your estimated max."], send: ["Send it", [0.92, 0.975, 1.025], "A 3rd attempt above your estimated max. A PR if it goes."] };
const PL_KIT = [["Singlet", 1], ["Belt", 1], ["Knee sleeves", 1], ["Wrist wraps", 1], ["Lifting shoes", 1], ["Long socks for the deadlift", 1], ["T-shirt, plain", 1], ["Membership card and ID", 0], ["Food and drink for the day", 0], ["Chalk and a towel", 0]];
const PL_WU = [[0, 8, 24], [0.38, 5, 20], [0.55, 3, 16], [0.7, 2, 12], [0.82, 1, 8], [0.91, 1, 4]];
let plGoalTot = 0, plWuLift = "", plTotT = 0;
const plOdds = (w, e) => Math.max(2, Math.min(99, Math.round(100 / (1 + Math.exp((w / e * 100 - 100.8) / 2.1)))));
const plOddCls = c => c > 80 ? "ok" : c > 50 ? "warn" : "bad";
const plStyleK = () => PL_STYLE[plCfg().style] ? plCfg().style : "std";
const plAtt = o => PL_STYLE[plStyleK()][1].map(f => r25(o.e1 * f));
function plWuLadder(op) { return PL_WU.map(([f, r, at], i) => ({ w: i ? Math.max(25, plN25(op * f)) : 20, r, at })).filter((x, i, a) => !i || x.w < op && x.w > a[i - 1].w).concat([{ w: op, r: 1, at: 0, op: 1 }]); }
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
  if (full) { const sum = A.reduce((a, x) => a + x.o.e1, 0), g = plGoalTot || plUp25(sum), PG = compPlace("pl_total", g, bwAt());
    h += `<section class="card plx"><h2>Goal total</h2><label class="plrange"><span>Goal <b>${plKg(g)} kg</b>${PG ? " · " + esc(COMP_LV[PG.k][0]) : ""}</span><input type="range" data-plf="gtot" min="${plN25(sum * 0.9)}" max="${plN25(sum * 1.08)}" step="2.5" value="${g}" aria-label="Goal total"></label>
      <table class="t pltab"><tr><th>Lift</th><th>3rd needed</th><th>% max</th><th>Make</th></tr>${A.map(x => { const w = plUp25(x.o.e1 / sum * g), c = plOdds(w, x.o.e1); return `<tr><td><b>${PL_NAME[x.k]}</b></td><td class="n">${plKg(w)}</td><td class="n">${(w / x.o.e1 * 100).toFixed(0)}%</td><td class="n"><span class="plchip ${plOddCls(c)}">${c}%</span></td></tr>`; }).join("")}</table>
      <p class="sub plgap">${g <= sum * 0.985 ? "In reach today. Plan it as a Bank it meet." : g <= sum * 1.01 ? "A full day: every 3rd attempt at your max." : `You need about <b>${plKg(g - sum)} kg</b> more across the three lifts. That is a training block, not a meet-day jump.`}</p>
      <p class="hint">The goal is split across the lifts by your current maxes.</p></section>`; }
  // warm-up room: a rail moved by a lifter count (RX2)
  const wl = D0[plWuLift] ? plWuLift : ord[0], op = plAtt(D0[wl])[0], L = plWuLadder(op), out = Math.max(0, Math.min(30, ls.get("gl.plwu", 24))), cur = Math.max(0, L.filter(x => out <= x.at).length - 1);
  h += `<section class="card plx"><h2>Warm-up room</h2>${plChips("wul", ord.map(k => [k, PL_NAME[k]]), wl)}
    <div class="plwu"><div class="plbox"><span class="sub">Lifts out</span><b class="num plbig">${out}</b></div><button type="button" class="btn" data-pl="wu" data-v="-1">Lifter done</button><button type="button" class="btn alt" data-pl="wu" data-v="1" aria-label="Undo">↶</button></div>
    <div class="plrail">${L.map((x, i) => `<div class="${i < cur ? "done" : i === cur ? "now" : ""}"><span class="plat">${x.at}</span><i></i><div><b class="num">${plKg(x.w)} × ${x.r}${x.op ? " · opener" : ""}</b>${i === cur ? `<span class="plchip ok">${x.op && out === 0 ? "You are up" : "Now"}</span><div class="sub">${esc(plPlates(x.w))}</div>` : ""}</div></div>`).join("")}</div>
    <p class="hint">Left column: lifts before yours when the set starts. Tap Lifter done each time someone in your flight lifts. Meets run late, so the count is the trigger, not the clock. ${out === 24 ? "" : `<button type="button" class="linkbtn" data-pl="wu" data-v="reset">Start again at 24</button>`}</p></section>`;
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

function plView() {
  const D0 = plData(), have = PL_KEYS.filter(k => D0[k]);
  if (!have.length) return `<section class="card plx plempty"><h2>Squat, bench, deadlift</h2><p class="sub">Type your current best for each lift to start now, or log a squat, a paused bench press or a deadlift. This page then plans the road to your next best lift: a top set for today, blocks back from your meet date, a forecast and your next milestone.</p>${plStartForm(PL_KEYS, D0)}</section>`;
  if (!D0[plLift]) plLift = have[0];
  const o = D0[plLift], cfg = plCfg(), meet = plMeet(), goal = plGoal(o), nowWk = Math.floor(dailyIndexFor(today0()) / 7), n = meet ? Math.min(24, meet.weeks) : 12;
  const P = plPeak(o, n), tot = have.length === 3 ? PL_KEYS.reduce((a, k) => a + D0[k].e1, 0) : null, goalTot = have.length === 3 ? PL_KEYS.reduce((a, k) => a + plGoal(D0[k]), 0) : null;
  const liftChips = plChips("lift", have.map(k => [k, PL_NAME[k]]), plLift);
  let h = "";
  // home: the meet drives the page
  const easeK = plEase(o, nowWk), thisWk = Object.assign({}, P.W[0], easeK < 1 ? { kg: plN25(P.W[0].kg * easeK), eased: true } : {});
  h += `<section class="card plx plhome"><div class="plrow"><div class="nutlabel">${meet ? esc(cfg.name || "Your meet") + (cfg.fed ? " · " + esc(cfg.fed) : "") : "No meet date yet"}</div><button type="button" class="btn alt sm" data-pl="edit">${plEdit ? "Close" : meet ? "Change" : "Set meet and goals"}</button></div>
    ${meet ? `<div class="plrow"><div><span class="num plbig">${meet.days}</span> <span class="plunit">day${meet.days === 1 ? "" : "s"}</span></div><div class="plright"><div class="sub">${meet.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</div>${goalTot ? `<div><b class="num">${plKg(goalTot)}</b> <span class="sub">goal total</span></div>` : ""}</div></div>` : `<p class="sub">Add a meet date and the page counts back from it. With no date it plans a 12-week run-in.</p>`}
    ${plEdit ? `<div class="plform"><label>Meet date<input type="date" data-plf="date" value="${esc(cfg.date || "")}" min="${isoDay(today0())}"></label><label>Meet name<input type="text" data-plf="name" maxlength="40" value="${esc(cfg.name || "")}" placeholder="Optional"></label><label>Federation<input type="text" data-plf="fed" maxlength="40" list="plfeds" value="${esc(cfg.fed || "")}" placeholder="Optional"></label><datalist id="plfeds">${PL_FEDS.map(f => `<option value="${esc(f[0])}">`).join("")}</datalist>
      ${have.map(k => `<label>${PL_NAME[k]} goal, kg<input type="number" inputmode="decimal" step="2.5" min="20" max="600" data-plf="goal:${k}" value="${esc(cfg.goal[k] || "")}" placeholder="${plGoal(D0[k])}"></label>`).join("")}<label>Weight class limit, kg<input type="number" inputmode="decimal" step="0.5" min="30" max="200" data-plf="cls" value="${esc(cfg.cls || "")}" placeholder="From your body weight"></label><p class="hint">An empty goal means your estimated max plus 3%.</p></div>${PL_KEYS.some(k => D0[k] && D0[k].typed) ? `<div class="nutlabel plgap">Typed-in bests</div>${plStartForm(PL_KEYS.filter(k => D0[k] && D0[k].typed), D0)}` : ""}` : ""}${plEdit || !meet ? plFind() : ""}${PL_KEYS.some(k => !D0[k]) ? `<div class="nutlabel plgap">Not logged yet</div>${plStartForm(PL_KEYS.filter(k => !D0[k]), D0)}` : ""}
    <div class="plnow"><div class="nutlabel">This week · ${thisWk.eased ? "Lighter week" : PL_BLK[thisWk.b][0]}</div><div class="plrow"><span><b class="num plmid">${PL_NAME[plLift]} ${plKg(thisWk.kg)} × ${thisWk.reps}</b></span><span class="sub">${thisWk.sets > 1 ? thisWk.sets + " sets" : "1 set"}</span></div></div></section>`;
  const close = meet && meet.days <= 14; if (close) h += plMeetDay(D0, have, meet) + `<h3 class="plhead">Training</h3>`;
  // today's top set
  const tw = plN25(plLoadFor(o, o.e1, plReps, 10 - plRpe));
  h += `<section class="card plx"><h2>Today's top set</h2>${liftChips}${o.typed ? `<p class="hint">${PL_NAME[plLift]}: from the best you typed in (${plKg(o.e1)} kg). Log a set of it to use your real numbers.</p>` : ""}${D0.bench ? "" : `<p class="hint">Bench counts only paused reps, the competition standard. Mark a bench set as paused to see it here.</p>`}<div class="nutlabel plgap">Reps</div>${plChips("reps", [1, 2, 3, 5].map(r => [r, r]), plReps)}<div class="nutlabel plgap">Reps left in the tank</div>${plChips("rpe", [[7, "3"], [8, "2"], [9, "1"], [10, "0"]], plRpe)}
    <div class="plbox"><div><span class="num plbig">${plKg(tw)}</span> <span class="plunit">kg × ${plReps}</span></div><div class="sub">${(tw / o.e1 * 100).toFixed(0)}% of your ${plKg(o.e1)} kg estimated max. ${esc(plPlates(tw))}</div></div>
    <div class="pl3"><div><span class="sub">Felt easy</span><b class="num">${plKg(tw + 2.5)}</b></div><div><span class="sub">As planned</span><b class="num">${plKg(tw)}</b></div><div><span class="sub">Felt heavy</span><b class="num">${plKg(plN25(tw * 0.96))}</b></div></div>
    ${o.tng ? `<p class="hint">Bench numbers come from touch-and-go sets, lowered 4% for a paused lift.</p>` : ""}</section>`;
  // peaking blocks
  const sel = P.W[Math.min(plWk == null ? 0 : plWk, P.W.length - 1)];
  h += `<section class="card plx"><h2>Road to ${plKg(P.goal)} kg</h2><div class="plrow"><span class="sub">${PL_NAME[plLift]} · ${plKg(o.e1)} kg now · ${P.goal > o.e1 ? "+" + plKg(P.goal - o.e1) + " kg" : "at your goal"} in ${n} week${n === 1 ? "" : "s"}${meet ? "" : " (no meet date)"}</span><span class="plchip ${["ok", "warn", "bad"][P.ok]}">${["Realistic", "A stretch", "Too much"][P.ok]}</span></div>
    <div class="plbar">${P.W.map(x => `<button type="button" data-pl="wk" data-v="${x.i}" aria-label="Week ${x.i + 1}, ${PL_BLK[x.b][0]}" aria-pressed="${x.i === sel.i}" class="${x.i === sel.i ? "on" : ""}" style="background:${PL_BLK[x.b][1]}">${x.i + 1}</button>`).join("")}</div>
    <div class="plkey">${P.blocks.map(([b, c]) => `<span><i style="background:${PL_BLK[b][1]}"></i>${PL_BLK[b][0]} ${c} wk</span>`).join("")}</div>
    <div class="plbox"><div class="nutlabel">Week ${sel.i + 1} · ${PL_BLK[sel.b][0]} · ${n - sel.i - 1} week${n - sel.i - 1 === 1 ? "" : "s"} out</div><div class="plrow"><span><b class="num plmid">${plKg(sel.kg)} kg × ${sel.reps}</b>${sel.sets > 1 ? ` <span class="sub">${sel.sets} sets</span>` : ""}</span><span class="sub">${sel.of.toFixed(0)}% of today's max</span></div>${sel.b === "tap" ? `<div class="sub">One single at your opener early in the week, then rest.</div>` : ""}</div>
    <p class="hint">Taper 1 week, peaking up to 3, then strength and volume share the rest. The split and the "realistic" mark are our estimate, not research.</p></section>`;
  // trend and forecast
  const meetWk = nowWk + n, F = plForecast(o, meetWk, nowWk);
  h += `<section class="card plx"><h2>Forecast</h2>${plTrend(o, goal, nowWk, meetWk, F)}
    ${F ? `<div class="pl3"><div><span class="sub">Max now</span><b class="num">${plKg(o.e1)}</b></div><div><span class="sub">${meet ? "Meet day" : "In " + n + " weeks"}</span><b class="num">${plKg(F.at)}</b></div><div class="dk"><span class="sub">Goal</span><b class="num">${plKg(goal)}</b></div></div>
      <p class="sub plgap">${F.at >= goal ? `On this trend you have <b>${plKg(F.at - goal)} kg</b> in hand.` : `On this trend you land <b>${plKg(goal - F.at)} kg</b> short of your goal.`}</p>` : `<p class="sub">Three weeks with a logged ${PL_NAME[plLift].toLowerCase()} set of 10 reps or fewer draw the forecast.</p>`}
    <p class="hint">Each dot is the best estimated max of a week. The dashed line carries the rate of your last 8 weeks forward, held to 0.5% a week at most, because early jumps do not last. Our estimate, not research.</p></section>`;
  // milestones: the next one, and the ladder that fills itself
  // a milestone must beat the estimated max, not only the last load: the lightest load for 5, 3, 2 or 1 reps that does so, closest to a logged best first
  const cand = [5, 3, 2, 1].map(r => { const cur = o.rep[r] || 0, t = Math.max(cur + 2.5, plUp25(plLoadFor(o, o.e1, r, 0) + 0.01)); return { r, cur, t, gap: cur ? t - cur : 1e3 + r }; }).sort((a, b) => a.gap - b.gap), nx = cand[0];
  const rungs = [[5, 0.25], [3, 0.5], [2, 0.75], [1, 1]].map(([r, f]) => { const e = o.e1 + (goal - o.e1) * f, w = r === 1 ? goal : plUp25(plLoadFor(o, e, r, 0)); return { r, w, done: (o.rep[r] || 0) >= w }; });
  h += `<section class="card plx"><h2>Next milestone</h2><div class="plbox"><div class="plrow"><span><span class="num plbig">${plKg(nx.t)}</span> <span class="plunit">kg × ${nx.r}</span></span>${nx.cur ? `<span class="plchip ok">+${plKg(nx.t - nx.cur)} kg on your best</span>` : ""}</div><div class="sub">${nx.cur ? `Your heaviest set of ${nx.r === 1 ? "1 rep" : nx.r + " reps"} or more is ${plKg(nx.cur)} kg.` : `No set of ${nx.r} or more logged yet.`} This one beats your estimated max. The app ticks it when you log the set.</div></div>
    <details class="more"><summary>Ladder to ${plKg(goal)} kg</summary><div class="plrungs">${rungs.slice().reverse().map(g => `<div class="${g.done ? "done" : ""}"><i></i><b class="num">${plKg(g.w)} × ${g.r}</b><span class="sub">${g.done ? "Done" : g.r === 1 ? (meet ? "Meet day" : "The goal") : (o.rep[g.r] ? "Best so far " + plKg(o.rep[g.r]) : "Not logged yet")}</span></div>`).join("")}</div></details></section>`;
  // fatigue check: planned against logged effort (RW6) and a fall of the estimated max (RW7). The app offers, the lifter decides.
  const FT = plFatigue(o), ease = (cfg.ease || {})[o.key], asked = ease && ease.wk === FT.wk;
  h += `<section class="card plx"><h2>Fatigue check</h2>${FT.rows.length ? `<table class="t pltab"><tr><th>${PL_NAME[plLift]} top set</th><th>Planned</th><th>Logged</th><th></th></tr>${FT.rows.map(r => `<tr><td>${plWkName(o, r.w)}</td><td class="n">${r.plan}</td><td class="n"><b>${r.got}</b></td><td class="n"><span class="plchip ${r.hard ? "warn" : "ok"}">${r.hard ? "Harder" : "As planned"}</span></td></tr>`).join("")}</table><p class="hint">Reps left in the tank on the heaviest set of the week.</p>` : `<p class="sub">Log reps left in the tank on your ${PL_NAME[plLift].toLowerCase()} sets to compare them with the plan.</p>`}
    ${FT.flag ? `<div class="plbox plwarn"><b>${FT.run && FT.dip ? "Two hard weeks, and your estimated max fell twice." : FT.run ? "Two weeks ran harder than planned." : "Your estimated max fell two weeks in a row."}</b><div class="sub">Offer: top sets 5% lighter for one week, then back to the plan.</div></div>
      ${plChips("ease", [["y", "Take the lighter week"], ["n", "Keep the plan"]], asked ? ease.pick : "")}<p class="hint">${asked && ease.pick === "y" ? "Done. This week's top set is 5% lighter." : asked ? "Plan kept. The app asks again only if next week also flags." : "The app never changes the plan without your tap."}</p>` : `<p class="sub plgap">${FT.rows.length || o.series.length >= 3 ? "No flag. One hard or down week is normal." : ""}</p>`}</section>`;
  // workload: Prilepin table for the latest logged week (IN2) and tonnage by week (IN3)
  const wkAll = [...new Set(have.flatMap(k => Object.keys(D0[k].sets).map(Number)))].sort((a, b) => a - b).slice(-8), lastW = Object.keys(o.sets).map(Number).sort((a, b) => b - a)[0];
  const ton = wkAll.map(w => { let t = 0, pw = 0; have.forEach(k => (D0[k].sets[w] || []).forEach(z => { t += z.w * z.r; pw += z.w * z.r * (z.w / D0[k].e1 * 100); })); return { w, t, pc: t ? pw / t : 0 }; }), tsel = ton.find(x => x.w === plTon) || ton[ton.length - 1], tmax = Math.max(1, ...ton.map(x => x.t));
  if (tsel) h += `<section class="card plx"><h2>Workload</h2><div class="sub">${PL_NAME[plLift]}, latest logged week, against Prilepin's chart.</div><table class="t pltab"><tr><th>Zone</th><th>Reps a set</th><th>Your reps and the range</th></tr>${PL_PRI.map(([lo, hi, rs, mn, mx, opt]) => { const mine = (o.sets[lastW] || []).filter(z => z.w / o.e1 * 100 >= lo && z.w / o.e1 * 100 < hi).reduce((a, z) => a + z.r, 0), X = v => Math.min(100, v / 36 * 100), st = !mine ? "" : mine < mn ? "under the range" : mine > mx ? "over the range" : "in range";
      return `<tr><td><b>${hi > 100 ? "90%+" : lo + "–" + (hi - 1) + "%"}</b></td><td class="n">${rs}</td><td><div class="plpri"><i class="rg" style="left:${X(mn)}%;width:${X(mx) - X(mn)}%"></i><i class="op" style="left:${X(opt)}%"></i>${mine ? `<i class="me${st === "in range" ? "" : " off"}" style="left:${X(mine)}%"></i>` : ""}</div><span class="sub">${mine ? mine + " reps · " + st : "none"} (${mn}–${mx})</span></td></tr>`; }).join("")}</table>
    <div class="plrow plgap"><div><div class="nutlabel">Squat + bench + deadlift</div><span class="num plmid">${(tsel.t / 1000).toFixed(1)} tonnes</span></div><div class="plright"><b class="num">${tsel.pc.toFixed(0)}%</b><div class="sub">average of max</div></div></div>
    <div class="plton">${ton.map(x => `<button type="button" data-pl="ton" data-v="${x.w}" class="${x === tsel ? "on" : ""}" aria-pressed="${x === tsel}" aria-label="${(x.t / 1000).toFixed(1)} tonnes"><i style="height:${Math.max(4, x.t / tmax * 100)}%"></i></button>`).join("")}</div>
    <p class="hint">Green band: the chart's range. Dashed line: its best number. Bar: you. Prilepin's chart is an old coaching rule from weightlifting, not research, so it is a hint and never changes your plan. Percent uses today's estimated max.</p></section>`;
  // overload dial (OL3)
  const tools = Object.entries(PL_TOOLS).filter(([, t]) => D0[t[1]]);
  if (tools.length) { const tk = PL_TOOLS[plTool] && D0[PL_TOOLS[plTool][1]] ? plTool : tools[0][0], t = PL_TOOLS[tk], oo = D0[t[1]], w = Math.floor(oo.e1 * plOver / 100 / 2.5 + 1e-9) * 2.5;
    h += `<section class="card plx"><h2>Overload</h2><div class="chips">${tools.map(([k, v]) => `<button type="button" data-pl="tool" data-v="${k}" class="${k === tk ? "on" : ""}" aria-pressed="${k === tk}">${v[0]}</button>`).join("")}</div>
      <label class="plrange"><span><b>${plOver}%</b> of your max</span><input type="range" data-plf="over" min="100" max="110" step="0.5" value="${plOver}" aria-label="Percent of your max"></label>
      <div class="plbox"><div><span class="num plbig">${plKg(w)}</span> <span class="plunit">kg</span></div><div class="sub">${esc(plPlates(w))}. ${t[2]} ${plKg(Math.max(0, w - oo.e1))} kg above your ${plKg(oo.e1)} kg max.</div></div><p class="hint">The dial stops at 110%. Keep these to 1 to 3 reps, in the strength and peaking blocks.</p></section>`; }
  h += plWeight(meet);
  // clubs and badges (XT5). Decision B11: a badge is earned only from logged true singles; an estimate shows "est."
  { const bw = bwAt(), proven = have.length === 3 && PL_KEYS.every(k => D0[k].single) ? PL_KEYS.reduce((a, k) => a + D0[k].single, 0) : 0, B = [];
    if (tot) { const c0 = Math.max(100, Math.floor(tot / 100) * 100); [c0, c0 + 100].forEach(c => B.push([c + " club", proven >= c, tot >= c, proven >= c ? "Total " + plKg(proven) + " kg from singles" : tot >= c ? "Total about " + plKg(tot) + " kg. Prove it with singles." : plKg(c - tot) + " kg to go"])); }
    [["squat", 2], ["bench", 1.5], ["deadlift", 2.5]].forEach(([k, m]) => { if (!D0[k]) return; const t = bw * m; B.push([m + "× body weight " + PL_NAME[k].toLowerCase(), D0[k].single >= t, D0[k].e1 >= t, D0[k].single >= t ? plKg(D0[k].single) + " kg single" : D0[k].e1 >= t ? "Prove it with a single of " + plKg(plUp25(t)) + " kg." : plKg(plUp25(t)) + " kg needed"]); });
    h += `<section class="card plx"><h2>Clubs and badges</h2><div class="plbadges">${B.map(b => `<div class="${b[1] ? "got" : b[2] ? "est" : ""}"><b>${esc(b[0])}</b><span class="sub">${b[1] ? "Earned · " : b[2] ? "est. · " : ""}${esc(b[3])}</span></div>`).join("")}</div><p class="hint">A badge is earned by logged singles (1 rep). An estimate from heavier reps shows as est. until then.</p></section>`; }
  // points
  if (tot) { const sx = plSex(), bw = bwAt(), dk = plDotsK(sx, bw), dots = tot * dk, g = plDotsGoal || Math.ceil((dots + 1) / 25) * 25, need = g / dk;
    h += `<section class="card plx"><h2>Points</h2><div class="sub">Total ${plKg(tot)} kg at ${bw.toFixed(1)} kg body weight, ${sx === "f" ? "women" : "men"}.</div>
      <div class="pl3"><div class="dk"><span class="sub">DOTS</span><b class="num">${dots.toFixed(1)}</b></div><div><span class="sub">IPF GL</span><b class="num">${(tot * plGlK(sx, bw)).toFixed(2)}</b></div><div><span class="sub">Wilks</span><b class="num">${(tot * plWilksK(sx, bw)).toFixed(1)}</b></div></div>
      <label class="plrange"><span>What total for <b>${g}</b> DOTS?</span><input type="range" data-plf="dots" min="200" max="600" step="5" value="${g}" aria-label="DOTS goal"></label>
      <div class="plbox"><div class="plrow"><span><b class="num plmid">${plKg(plUp25(need))} kg total</b></span><span class="sub">${need > tot ? plKg(plUp25(need - tot)) + " kg to go" : "You have it"}</span></div><div class="sub">One more kg of body weight costs about ${(g / plDotsK(sx, bw + 1) - need).toFixed(1)} kg of total for the same score.</div></div>
      <p class="hint">IPF GL uses the classic (raw, sleeves) numbers. DOTS and Wilks are the same in every division, so compare scores only inside one division.</p></section>`; }
  else h += `<section class="card plx"><h2>Points</h2><p class="sub">DOTS, IPF GL and Wilks need a total. Still to log: ${PL_KEYS.filter(k => !D0[k]).map(k => PL_NAME[k].toLowerCase()).join(" and ")}.</p></section>`;
  if (!close) h += plMeetDay(D0, have, meet);
  return h;
}
function plTrend(o, goal, nowWk, meetWk, F) {
  const p = o.series.slice(-10); if (!p.length) return "";
  const W = 340, H = 150, L = 34, R = 10, T = 12, B = 22, ys = p.map(q => q[1]).concat([goal], F ? [F.at] : []), y0 = Math.floor((Math.min(...ys) - 2) / 5) * 5, y1 = Math.ceil((Math.max(...ys) + 2) / 5) * 5, x0 = p[0][0], x1 = Math.max(meetWk, x0 + 1);
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B);
  let s = `<svg class="chart pltrend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${PL_NAME[o.key]} estimated max by week, with your goal of ${plKg(goal)} kg">`;
  for (let g = 0; g <= 2; g++) { const yv = y0 + (y1 - y0) * g / 2; s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" stroke="var(--line)" opacity=".35"/><text x="${L - 4}" y="${Y(yv) + 4}" text-anchor="end">${Math.round(yv)}</text>`; }
  s += `<line x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="var(--pink,#FF2E7E)" stroke-width="2" stroke-dasharray="5 4"/><text x="${L + 4}" y="${Y(goal) - 4}" fill="var(--pink,#FF2E7E)">GOAL ${plKg(goal)}</text>`;
  if (F) s += `<line x1="${X(F.from[0])}" y1="${Y(F.from[1])}" x2="${X(meetWk)}" y2="${Y(F.at)}" stroke="var(--red)" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round"/><circle cx="${X(meetWk)}" cy="${Y(F.at)}" r="4" fill="none" stroke="var(--red)" stroke-width="2"/>`;
  if (p.length > 1) s += `<polyline fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" points="${p.map(q => X(q[0]) + "," + Y(q[1])).join(" ")}"/>`;
  s += p.map((q, i) => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="${i === p.length - 1 ? 4.5 : 3}" fill="${i === p.length - 1 ? "var(--red)" : "var(--card)"}" stroke="var(--ink)" stroke-width="2"/>`).join("");
  return s + `<text x="${L}" y="${H - 4}">${p.length} wk logged</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${plMeet() ? "MEET" : "+" + (meetWk - nowWk) + " WK"}</text></svg>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-pl]"); if (!b) return;
  const a = b.dataset.pl, v = b.dataset.v;
  if (a === "lift") { plLift = v; plWk = null; } else if (a === "wk") plWk = +v; else if (a === "reps") plReps = +v; else if (a === "rpe") plRpe = +v; else if (a === "edit") plEdit = !plEdit; else if (a === "tool") plTool = v; else if (a === "ton") plTon = +v;
  else if (a === "style") { plCfg().style = v; saveSettings(); }
  else if (a === "wul") plWuLift = v;
  else if (a === "wu") ls.set("gl.plwu", v === "reset" ? 24 : Math.max(0, Math.min(30, ls.get("gl.plwu", 24) + +v)));
  else if (a === "att" || a === "attundo" || a === "attreset" || a === "take") { const t = plCfg().att; if (!t) return; if (a === "att") t.res.push(v === "1"); else if (a === "attundo") { t.res.pop(); if (t.res.length < 8) t.take = 0; } else if (a === "attreset") { t.res = []; t.take = 0; } else t.take = +v; saveSettings(); }
  else if (a === "kit") { const c = plCfg(), j = +v; c.kit = (c.kit || []).includes(j) ? c.kit.filter(x => x !== j) : (c.kit || []).concat(j); saveSettings(); }
  else if (a === "ease") { const o = plData()[plLift], f = o && plFatigue(o); if (!f || f.wk == null) return; const cfg = plCfg(); (cfg.ease || (cfg.ease = {}))[plLift] = { wk: f.wk, pick: v }; saveSettings(); }
  else return;
  if (typeof haptic === "function") haptic("tap"); render();
});
document.addEventListener("change", ev => {
  const i = ev.target.closest("[data-plf]"); if (!i) return;
  const f = i.dataset.plf, cfg = plCfg();
  if (f === "dots") { plDotsGoal = +i.value; return render(); }
  if (f === "gtot") { plGoalTot = +i.value; return render(); }
  if (f === "over") { plOver = Math.max(100, Math.min(110, +i.value || 105)); return render(); }
  if (f === "cls") { const n = num(i.value); if (n != null && n >= 30 && n <= 200) cfg.cls = n; else delete cfg.cls; saveSettings(); return render(); }
  if (f === "date") cfg.date = /^\d{4}-\d\d-\d\d$/.test(i.value) ? i.value : "";
  else if (f === "name") cfg.name = i.value.trim().slice(0, 40);
  else if (f === "fed") { const v = i.value.trim().slice(0, 40); if (v) cfg.fed = v; else delete cfg.fed; }
  else if (f.startsWith("start:")) { const n = num(i.value), k = f.slice(6), st = cfg.start || (cfg.start = {}); if (n != null && n >= 20 && n <= 600) st[k] = plN25(n); else delete st[k]; }
  else if (f.startsWith("goal:")) { const n = num(i.value), k = f.slice(5); if (n != null && n >= 20 && n <= 600) cfg.goal[k] = plN25(n); else delete cfg.goal[k]; }
  plWk = null; saveSettings(); render();
});
let sWin = "now", sSel = "";
function strengthCard() {
  let S = strength(sWin);
  if (sWin === "start" && (!S || S.overall == null)) { sWin = "now"; S = strength("now"); }
  if (!S || S.overall == null) return `<section class="card sscore ssempty"><div class="ssh"><div class="ssl"><div class="nutlabel">Strength score</div></div><div class="ssc"><div class="sst" style="--tc:var(--mut)">Not ranked yet</div></div><div class="ssn"><span class="num">–</span><small>of 100</small></div></div>
    <p class="sub">Log a session to get your first score. Each muscle gets a rank from Beginner to World Class, by what you lift against your bodyweight.</p>
    <div class="bodywrap">${bodySVG(null, { nohit: true })}</div>
    <div class="tlegend">${TIERS.map(x => `<span><i style="background:${x[2]}"></i>${x[0]}</span>`).join("")}</div>
    <div class="sglist">${SG.map(([g]) => `<button type="button" disabled><span class="sgn">${esc(g)}</span><span class="sgb"><i style="width:0"></i></span><span class="sgv">–</span><span class="sgt">Not ranked yet</span></button>`).join("")}</div></section>`;   // Kyle 18 Dec: empty map and ranks, not a blank card
  const t = tierOf(S.overall), start = sWin === "now" ? strength("start") : null;
  return `<section class="card sscore"><div class="ssh"><div class="ssb">${badgeSVG(t.k, 54)}</div><div class="ssl"><div class="nutlabel">Strength score</div></div><div class="ssc"><div class="sst" style="--tc:${t.color}">${esc(t.label)}</div>
      </div>
      <div class="ssn"><span class="num">${Math.round(S.overall)}</span><small>of 100</small></div></div>
    ${(() => { const lo = t.next != null ? t.next - (TIERS[t.k + 1] ? (TIERS[t.k + 1][1] - TIERS[t.k][1]) / 3 : 0) : 0, pct = t.next != null ? Math.max(4, Math.min(100, (S.overall - lo) / (t.next - lo) * 100)) : 100, pts = t.next != null ? Math.max(1, Math.ceil(t.next - S.overall)) : 0;
      return `<div class="ssnext" style="--tc:${t.color}"><div class="ssbar" role="img" aria-label="${Math.round(pct)}% of the way to ${esc(t.nextLabel || "the top")}"><i style="width:${pct}%"></i></div><span>${t.next != null ? `<b>${pts} pt${pts > 1 ? "s" : ""}</b> to ${esc(t.nextLabel)}` : "Top rank"}${start && !start.building && start.overall != null && S.overall - start.overall >= 0.5 ? `<span class="up">+${Math.round(S.overall - start.overall)} since baseline</span>` : ""}</span></div>`; })()}
    <div class="chips eq" style="--n:3" data-swin>${[["now", "Now"], ["start", "Baseline"], ["best", "All-time best"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${sWin === v ? "on" : ""}">${l}</button>`).join("")}</div>
    ${sWin === "start" && S.building ? `<p class="hint"><b>Baseline: building.</b> It locks in when week ${CALIB_END + 1} starts, from your last 2 sessions of each lift in the calibration weeks.</p>` : ""}
    <div class="bodywrap">${bodySVG(S, { sel: sSel })}</div>
    <div class="tlegend">${TIERS.map((x, k) => `<span class="${k === t.k ? "you" : k < t.k ? "past" : ""}"><i style="background:${x[2]}"></i>${x[0]}</span>`).join("")}</div>
    ${S.groups.some(g => g.est) ? `<p class="hint">Colour stripes = estimate: only machine lifts with a loose standard score that muscle so far. A free-weight lift or a measured machine firms it up.</p>` : ""}
    ${S.groups.some(g => g.score == null) ? `<p class="hint nosc"><b>Grey stripes = no score yet.</b> Only lifts that train a muscle directly score it.</p>` : ""}
    <div class="sglist">${S.groups.filter(g => g.score != null).sort((a, b) => b.score - a.score).map(g => { const tt = tierOf(g.score);
      return `<button type="button" data-sg="${g.g}" class="${sSel === g.g ? "on" : ""}"><span class="sgn">${esc(g.g)}</span><span class="sgb"><i style="width:${g.score}%;background:${tt.color}"></i></span><span class="sgv" style="color:${tt.color}">${Math.round(g.score)}</span><span class="sgt">${esc(tt.label)}${g.est ? " · est." : ""}</span></button>`; }).join("")}</div>
    <div class="ssbtns"><button type="button" class="btn alt" data-act="compare">Baseline vs now</button><button type="button" class="btn alt" data-act="shareStrength">Share</button></div>
    </section>`;
}
// e1RM as a range
const e1Txt = e => { const a = Math.round(e.e1lo ?? e.e1), b = Math.round(e.e1hi ?? e.e1); return (b - a >= 2 ? fmtKg(a) + "–" + fmtKg(b) : fmtKg(Math.round(e.e1))) + " kg"; };
function openMuscle(g) {
  const S = strength(sWin), G = S && S.groups.find(v => v.g === g); if (!G || (G.score == null && !(G.unscored || []).length)) return;
  const t = tierOf(G.score ?? 0);
  let tip = "";
  if (G.score != null && t.next != null && G.parts.length && G.parts.some(q => !q.guard)) {   // what the top lift needs for the next rank (a capped machine lift can't move it)
    // the weakest lift that can still close the gap on its own: most room to grow
    const opts = G.parts.map(q => ({ q, need: q.used + (t.next - G.score) * G.cs / (q.c * q.e.w) + 0.3 })).filter(o => o.need <= 100 && o.need > o.q.e.score && !(o.q.e.sig >= 0.25 && o.q.ref != null && o.need > o.q.ref + 25)).sort((a2, b2) => a2.q.e.score - b2.q.e.score);
    const o = opts[0] || { q: G.parts.find(q => !q.guard), need: 100 }, p = o.q, need = o.need, e = p.e, e1 = e1For(e.st, Math.min(100, need), e.bw);
    const [lo, hi] = range((e.y || {}).reps || "8-12"), R = Math.round((lo + hi) / 2), m = machOf(e.mkey);
    let w = loadFor(e1, R, e1Fam(e.name, e.st)); if (e.st.bw) w = isAssist(e.mkey) ? Math.max(0, e.bw - w) : w - e.bw; w = w / sideK(e.mkey) / (m.sides === "uni" ? 0.9 : 1); w = (w - (m.cal === "scale" ? m.start : 0)) / (m.ratio || 1);
    if (m.unit === "lb" && m.cal !== "scale") w = w / 0.4536;   // the stack shows lb: say it in lb
    const stp = m.step || 2.5; w = Math.ceil(w / stp) * stp;
    tip = `<div class="nexttip"><b>Next: ${esc(t.nextLabel)}</b> ${esc(nice(e.name))} at <b>${esc(fmtL(e.mkey, w))} × ${R}</b> to failure gets you there.</div>`;
  }
  let el = $("muscle"); if (!el) { el = document.createElement("div"); el.id = "muscle"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="muscleclose" aria-label="Close">✕</button><h2>${esc(g)}</h2><span></span></div><div class="sheetbody">
    ${G.score != null ? `<section class="card"><div class="ssh"><div class="ssb">${badgeSVG(t.k, 54)}</div><div class="ssl"><div class="nutlabel">Rank</div></div><div class="ssc"><div class="sst" style="--tc:${t.color}">${esc(t.label)}</div><div class="sub">${t.next != null ? Math.max(1, Math.ceil(t.next - G.score)) + " points to " + esc(t.nextLabel) : "Top rank"}</div></div><div class="ssn"><span class="num">${Math.round(G.score)}</span><small>of 100</small></div></div>${tip}</section>` : `<section class="card"><p class="sub">No score yet. The lifts below are logged, but the app has no weight in kg for them.</p></section>`}
    ${G.guess ? `<section class="card"><p class="sub">${G.unscored.length ? `Your ${esc(G.unscored.map(u => nice(u.name)).join(" and ").toLowerCase())} is logged but has no score yet (see below)` : "No calf raise logged yet"}, so this rank is a starting guess from your ${esc(G.guess.map(nice).join(" and ").toLowerCase())}.</p></section>` : ""}${G.parts.length ? `<section class="card"><h2>Lifts that count</h2><div class="plist">${G.parts.map(p => { const tt = liftRank(p.e);
      return `<button type="button" data-hist="${esc(p.e.name)}"><b>${esc(nice(p.e.name))}</b><span><em class="rk" style="background:${tt.band ? `linear-gradient(90deg,${tt.c1},${tt.c2})` : tt.color}">${esc(tt.label)}</em> est. 1RM ${e1Txt(p.e)}${p.e.top ? " · best set " + fmtL(p.e.mkey, p.e.top.w) + " × " + p.e.top.r : ""}${p.c < 1 ? " · half credit" : ""}</span><span class="calst ${p.guard ? "warn" : p.e.st.measured ? "ok" : ""}">${p.guard ? `Its score (${Math.round(p.e.score)}) is far ${p.e.score > p.used ? "above" : "below"} your other ${esc(g.toLowerCase())} lifts' scores (${Math.round(p.ref)}). Scores compare each lift with its own table, not kg with kg. One machine's table can be off, so it counts as ${Math.round(p.used)} here.` : p.e.st.measured ? "Measured with a scale" : FREE.test(p.e.name) ? "Free weight" : "Number on the stack, not measured"}</span></button>${!FREE.test(p.e.name) && !p.e.st.measured ? `<button type="button" class="btn alt calbtn" data-cal="${esc(p.e.mkey)}">Measure (optional)</button>` : ""}`; }).join("")}</div></section>` : ""}
    ${G.unscored.length ? `<section class="card"><h2>Logged, not scored yet</h2><div class="plist">${G.unscored.map(u => `<button type="button" data-hist="${esc(u.name)}"><b>${esc(nice(u.name))}</b><span>Last: ${esc(relabel(u.mkey, setsText(u.y)))}${u.date ? " · " + esc(u.date) : ""}</span><span class="calst warn">The machine is set to show ${u.unit === "pin" ? "pin numbers" : "a number with no unit"}, so there is no weight in kg to score. Which unit does it show?</span></button><div class="unitfix"><button type="button" class="btn alt" data-unitfix="kg" data-m="${esc(u.mkey)}">kg</button><button type="button" class="btn alt" data-unitfix="lb" data-m="${esc(u.mkey)}">lb</button><button type="button" class="btn alt" data-cal="${esc(u.mkey)}">Measure it</button></div>`).join("")}</div></section>` : ""}</div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-unitfix]"); if (!b) return; ev.stopImmediatePropagation();
  saveMach(b.dataset.m, { 9: b.dataset.unitfix }); const g = $("muscle")?.querySelector(".sheethead h2")?.textContent; if (g) openMuscle(g); if (route === "progress") render(); }, true);
function openCompare() {
  const A = strength("start"), B = strength("now"); if (!A || !B) return;
  const ta = tierOf(A.overall ?? 0), tb = tierOf(B.overall ?? 0);
  let el = $("compare"); if (!el) { el = document.createElement("div"); el.id = "compare"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="compareclose" aria-label="Close">✕</button><h2>Baseline vs now</h2><span></span></div><div class="sheetbody">
    <section class="card"><div class="cmp"><div><div class="nutlabel">Baseline${A.building ? " (building)" : ""}</div>${bodySVG(A, { front: true, nohit: true })}<div class="sst" style="--tc:${ta.color}">${esc(ta.label)}</div><div class="num">${Math.round(A.overall ?? 0)}</div></div>
      <div class="arrow">›</div><div><div class="nutlabel">Now</div>${bodySVG(B, { front: true, nohit: true })}<div class="sst" style="--tc:${tb.color}">${esc(tb.label)}</div><div class="num">${Math.round(B.overall ?? 0)}</div></div></div>
      <div class="cmplist">${B.groups.filter(g => g.score != null).map(g => { const a = A.groups.find(v => v.g === g.g), d = a && a.score != null ? g.score - a.score : null;
        return `<div class="cmprow"><span>${esc(g.g)}</span><span>${a && a.score != null ? esc(tierOf(a.score).label) : "–"}</span><span>›</span><span class="tl" style="--tc:${tierOf(g.score).color}">${esc(tierOf(g.score).label)}</span><span class="${d > 0.5 ? "up" : ""}">${d == null ? "" : (d >= 0 ? "+" : "") + Math.round(d)}</span></div>`; }).join("")}</div>
      <button type="button" class="btn full" data-act="shareCompare" style="margin-top:14px">Share baseline vs now</button></section></div>`;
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

/* ================= SESSION FACTS THAT FEEL MASSIVE (1.77.0, Kyle 14 Dec) =================
   Kyle's rules: few big things anyone can picture (3 elephants, not 87 zebras), known worldwide or local to the user's
   country, distance facts, and a small feat must feel big. No "if a mouse were as strong as you" facts (Kyle 15 Dec: they
   don't make sense). Honesty rules: every number is true; a distance
   is never inflated (part of a long route = "x% of the way", a long route = the running total of all logged steps);
   "about" where a reference value is a typical size. Variety rule: a theme (elephant, bus, Great Wall ...) does not come back
   in the same block while unused ones are left, then not in the same week, and never twice in one session. The lines for a
   session are stored, so reopening it shows the same lines. Reference values and their sources: FACTS.md. */
// [singular, plural, kg, theme, how to say "one", region]. Region "w" = known worldwide; "gb", "us", "in" = local extras
// that only users in that country see (Kyle 15 Dec: a user in India or the US may not know Big Ben or Loch Ness).
const eqI = a => a.map(([s, p, v, th, one, rg]) => ({ s, p, v, th, one, rg: rg || "w" }));
// Things and sentence formulas live in facts.js (window.GN_FACTS), so they can grow to thousands with no code change.
const FX = window.GN_FACTS || { things: "", templates: [] };
const ALL = FX.things.split("\n").map(r => r.trim()).filter(Boolean).map(r => { const p = r.split("|"); return { s: p[0], p: p[1], v: +p[2], k: p[3] || "o", rg: p[4] || "w", one: p[5] || 0, th: p[0] }; }).filter(it => it.v > 0);
const TPL = FX.templates.map(([id, m, t, k]) => ({ id, m, t, k }));
const G = { Moon: 1.62, Mars: 3.71 }, EARTH_G = 9.81;
// [route, km, theme, partial wording, region]   walking routes, short to very long
const ROUTES = [["a marathon's distance", 42.195, "marathon", "of the way through a marathon"], ["along the Panama Canal", 82, "panama"], ["along the Grand Canyon", 446, "canyon"],
  ["along the River Nile", 6650, "nile"], ["along the Great Wall of China's main wall", 8850, "greatwall"], ["round the equator", 40075, "equator"], ["to the Moon", 384400, "moon"],
  ["across Sydney Harbour Bridge", 1.149, "sydney"],
  ["across Tower Bridge", 0.244, "towerbridge", 0, "gb"], ["along Loch Ness", 36.2, "lochness", 0, "gb"], ["along Hadrian's Wall", 117.5, "hadrian", 0, "gb"],
  ["along the River Thames", 346, "thames", 0, "gb"], ["from Land's End to John o' Groats by road", 1400, "lejog", 0, "gb"],
  ["across the Golden Gate Bridge", 2.737, "goldengate", 0, "us"], ["along Central Park", 4.0, "centralpark", 0, "us"], ["along Route 66", 3940, "route66", 0, "us"],
  ["across the Bandra-Worli Sea Link", 5.6, "sealink", 0, "in"], ["along the Ganges", 2525, "ganges", 0, "in"]].map(([go, km, th, part, rg]) => ({ go, km, th, part, rg: rg || "w" }));
// [name, metres, theme, region]   heights for the climb fact
const EQH = [["the Leaning Tower of Pisa", 56], ["the Statue of Liberty", 93], ["the Great Pyramid of Giza", 139], ["the Eiffel Tower", 330], ["the Empire State Building", 443],
  ["Burj Khalifa", 828], ["Mont Blanc", 4808], ["Everest", 8849], ["Big Ben's tower", 96, "gb"], ["the Shard", 310, "gb"], ["Ben Nevis", 1345, "gb"],
  ["the Washington Monument", 169, "us"], ["the Qutub Minar", 73, "in"], ["the Statue of Unity", 182, "in"]].map(([n, v, rg]) => ({ n, v, th: n, rg: rg || "w" }));
// coins: [name, g, value in that money, how the sum is written]
const COINS = { gb: ["£1 coins", 8.75, 1, v => "£" + v], us: ["quarters", 5.67, 0.25, v => "$" + v] };
function eqRegion() {   // settings.region wins; else the phone's language, then its time zone
  if (settings.region) return settings.region;
  const l = (navigator.language || "").split("-")[1] || "", tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  const r = { GB: "gb", US: "us", IN: "in" }[l.toUpperCase()];
  return r || (tz === "Europe/London" ? "gb" : tz === "Asia/Kolkata" || tz === "Asia/Calcutta" ? "in" : /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Boise)/.test(tz) || tz.startsWith("Pacific/Honolulu") ? "us" : "w");
}
const STEP_M = 0.75, BLINKS = 7, BLOCK_T = 2.5, PYR = k => k * (k + 1) * (2 * k + 1) / 6;   // blocks in a k-layer square pyramid
const nfmt = n => n >= 100 ? Math.round(n).toLocaleString("en-GB") : n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
const cap = s => s[0].toUpperCase() + s.slice(1), one = it => it.one || ((/^[aeiou]/i.test(it.s) ? "an " : "a ") + it.s);
// a count in words that never claims more than the true number: "2 elephants", "almost 3 buses", "1½ hippos", "more than 4 ..."
function howMany(n, it) {
  const k = Math.round(n), f = Math.floor(n), c = Math.ceil(n), w = m => (m === 1 ? one(it) : m + " " + it.p);
  if (n >= 10) return nfmt(n) + " " + it.p;
  if (n >= k && n - k < 0.08) return w(k);
  if (f >= 1 && n >= f + 0.5 && n - f - 0.5 < 0.08) return f + "½ " + it.p;
  if (c - n <= Math.min(0.25, 0.15 * c)) return "almost " + w(c);
  return "more than " + w(f);
}
function frac(n) { return n < 0.15 ? null : n < 0.3 ? "a quarter of" : n < 0.42 ? "a third of" : n < 0.6 ? "half of" : n < 0.8 ? "two-thirds of" : n < 0.95 ? "most of" : n < 1.1 ? "all of" : nfmt(n) + " times"; }
const pct = n => n >= 0.1 ? Math.floor(n * 100) + "%" : (Math.floor(n * 1000) / 10) + "%";
function sessionFacts(rs) {
  const bw = bwAt(dIndexOf(rs[0] || { week: 0, day: "I1" }));
  let ton = 0, reps = 0, top = null, bigSet = null, fail = null, parts = 0, bigLift = null;
  for (const x of rs) { const lt = { x, v: 0, sets: 0, reps: 0 }; for (const z of x.s) { if (z.reps === "") continue; lt.v += (trueLoad(x, sLoad(x, z)) || 0) * +z.reps; lt.sets++; lt.reps += +z.reps; } if (lt.sets && (!bigLift || lt.v > bigLift.v)) bigLift = lt; }
  for (const x of rs) for (const z of x.s) { if (z.reps === "") continue;
    const w = trueLoad(x, sLoad(x, z)) || 0, r = +z.reps; ton += w * r; reps += r; parts += +(z.part || 0);
    const w1 = machOf(mk(x)).sides === "uni" ? w / 2 : w;
    if (!top || w1 > top.w) top = { x, w: w1, r };
    if (!bigSet || w * r > bigSet.v) bigSet = { x, w, r, v: w * r, uni: w1 !== w };
    if (+z.rir === 0 && (!fail || r * w1 > fail.r * fail.w)) fail = { x, w: w1, r }; }
  return { bw, ton, reps, top, bigSet, bigLift, fail, parts, prs: rs.filter(isPR) };
}
// everything logged up to and including this session (kg), and steps on this day and up to it
function lifeFacts(rs) {
  const r0 = rs[0] || { week: 0, day: "I1" }, me = dIndexOf(r0); let life = 0;
  for (const x of rows) { if (dIndexOf(x) > me) continue; for (const z of x.s) if (z.reps !== "") life += (trueLoad(x, sLoad(x, z)) || 0) * +z.reps; }
  let stepsLife = 0; const D0 = (D && D.daily) || []; for (let j = 0; j <= Math.min(me, D0.length - 1); j++) stepsLife += num(dval(j, "AX")) || 0;
  let wk = 0; for (const x of rows) { if (x.week !== r0.week || dIndexOf(x) > me) continue; for (const z of x.s) if (z.reps !== "") wk += (trueLoad(x, sLoad(x, z)) || 0) * +z.reps; }
  return { life, wk, steps: num(dval(me, "AX")) || 0, stepsLife };
}
/* Pure: the fact lines from the numbers. f = sessionFacts, L = lifeFacts + { rg: region, only: [families] (tests and demos) },
   nm = lift name, rnd = seeded random, seen = { blk: Set, wk: Set } of themes already shown. Returns [{ t, th: [themes], fam }]. */
function factLines(f, L, nm, rnd, seen, key) {
  const used = new Set(), out = [], rg = L.rg || "w", P = list => list.filter(i => i.rg === "w" || i.rg === rg);
  const take = (cands, best) => { cands = cands.filter(Boolean);
    for (const bad of [seen.blk, seen.wk, new Set()]) { const ok = cands.filter(c => c.th.every(t => !used.has(t) && !bad.has(t))); if (ok.length) { const pool = best ? ok.slice(0, 3) : ok, c = pool[Math.floor(rnd() * pool.length)]; c.th.forEach(t => used.add(t)); return c; } }
    return null; };
  const T = f.ton / 1000, kg = v => fmtKg(v) + " kg", avg = f.reps ? f.ton / f.reps : 0, tn = v => v >= 1000 ? nfmt(v / 1000) + " tonnes" : Math.round(v) + " kg";
  const fits = (list, n, lo = 0.85, hi = 5.08) => P(list).filter(it => n / it.v >= lo && n / it.v <= hi).sort((a, b) => b.v - a.v);
  const coin = COINS[rg], pairs = seen.pairs || new Set();
  const M = { top: f.top && f.top.w, set: f.bigSet && f.bigSet.v, lift: f.bigLift && f.bigLift.v, ton: f.ton, week: L.wk, life: L.life, rep: avg,
    min: L.mins >= 10 && f.ton / L.mins, moon: f.top && f.top.w * EARTH_G / G.Moon, mars: f.top && f.top.w * EARTH_G / G.Mars };
  const slot = (m, it) => { const n = M[m] / it.v, x = m === "moon" || m === "mars" ? nfmt(EARTH_G / G[m === "moon" ? "Moon" : "Mars"]) : "";
    const lift = m === "top" || m === "moon" || m === "mars" ? f.top : m === "set" ? f.bigSet : m === "lift" ? f.bigLift : null;
    return { thing: howMany(n, it), lift: lift ? nm(lift.x) : "", load: m === "rep" ? kg(Math.round(avg)) : f.top ? kg(f.top.w) : "", total: tn(M[m]), x, mins: L.mins || "",
      reps: m === "lift" ? f.bigLift.reps : m === "set" ? f.bigSet.r : m === "rep" ? f.reps : f.top ? f.top.r : "", sets: f.bigLift ? f.bigLift.sets : "",
      setdesc: f.bigSet ? (f.bigSet.uni ? kg(f.bigSet.w / 2) + " each arm" : kg(f.bigSet.w)) + " × " + f.bigSet.r : "" }; };
  // every template for this metric × every thing that fits (1 to 5 of it); pairs the user has seen go last
  const mass = m => { if (!M[m]) return null; const ts = TPL.filter(t => t.m === m), its = fits(ALL, M[m]); const c = [];
    for (const t of ts) for (const it of its) if (!t.k || t.k.includes(it.k)) c.push({ th: [it.th], pair: t.id + "|" + it.s, t: cap(t.t.replace(/\{(\w+)\}/g, (_, k) => String(slot(m, it)[k] ?? "")).replace(/\b1 (set|rep)s\b/g, "1 $1")) });
    const fresh = c.filter(x => !pairs.has(x.pair)); return take(fresh.length ? fresh : c); };
  const F = {
    passed: () => take(P(ALL).filter(it => it.v >= 10000 && L.life >= it.v && L.life - f.ton < it.v).sort((a, b) => b.v - a.v).map(it => ({ th: [it.th], t: `Milestone: everything you have logged now weighs more than ${one(it)} (${nfmt(it.v / 1000)} t).` })), true),
    ton: () => mass("ton"), lift: () => mass("lift"), set: () => mass("set"), top: () => mass("top"), week: () => L.wk > f.ton * 1.05 && mass("week"),
    life: () => mass("life"), pace: () => mass("min"), space: () => mass(rnd() < 0.5 ? "moon" : "mars") || mass("moon") || mass("mars"), rep: () => f.reps >= 10 && mass("rep"),
    blink: () => f.reps >= 20 && take([{ th: ["blink"], t: `You did ${f.reps} reps today, at an average of ${Math.round(avg)} kg a rep. A person blinks about that many times in ${Math.round(f.reps / BLINKS)} minutes.` }]),
    coins: () => coin && take([{ th: ["coins"], t: `Today's ${nfmt(T)} tonnes is the same weight as ${coin[0]} worth ${(v => coin[3](v >= 1e6 ? nfmt(v / 1e6) + " million" : v >= 1000 ? Number(v.toPrecision(2)).toLocaleString("en-GB") : nfmt(v)))(f.ton * 1000 / coin[1] * coin[2])}.` }]),
    next: () => { const it = P(ALL).filter(i => i.v >= 10000 && i.v > L.life).sort((a, b) => a.v - b.v)[0]; if (!it) return null; const s = Math.ceil((it.v - L.life) / f.ton); return s <= 150 && take([{ th: [it.th], t: `Your all-time total is ${nfmt(L.life / 1000)} tonnes. With ${s} more session${s > 1 ? "s" : ""} like today, it will be more than the weight of ${one(it)} (${nfmt(it.v / 1000)} t).` }]); },
    pyramid: () => { const b = L.life / 1000 / BLOCK_T; let k = 0; while (PYR(k + 1) <= b) k++; if (!k) return null; const s = Math.ceil((PYR(k + 1) - b) * BLOCK_T * 1000 / f.ton);
      return take([{ th: ["pyramid"], t: `Your all-time total equals ${nfmt(b)} Great Pyramid blocks (about ${BLOCK_T} t each), which is enough for a pyramid of ${k} layers. You need ${s} more session${s > 1 ? "s" : ""} like today for layer ${k + 1}.` }]); },
    climb: () => { const h = f.ton * 0.5 / f.bw; return take(P(EQH).map(it => ({ it, n: h / it.v })).filter(c => c.n >= 0.25 && c.n <= 20).map(c => ({ th: [c.it.th], t: `The work from today's session would lift your body about ${nfmt(h)} m. That is ${frac(c.n)} the height of ${c.it.n}.` }))); },
    walk: (km, scope) => take(P(ROUTES).flatMap(({ go, km: len, th, part }) => { const r = km / len, head = `${scope} about ${nfmt(km)} km. `;
      if (r >= 1 && r <= 10) return [{ th: [th], v: len, t: head + `That is ${go} ${r < 1.08 ? "once" : Math.abs(r - 2) < 0.08 ? "twice" : howMany(r, { s: "time", p: "times" })}.` }];
      if (r >= 0.1 && r < 1) return [{ th: [th], v: len, t: head + `That is ${pct(r)} ${part || "of the way " + go}.` }];
      return []; }).sort((a, b) => b.v - a.v), true),
    stepsDay: () => L.steps >= 1000 && F.walk(L.steps * STEP_M / 1000, `Your ${L.steps.toLocaleString("en-GB")} steps today are`),
    stepsLife: () => L.stepsLife >= 20000 && F.walk(L.stepsLife * STEP_M / 1000, `All the steps you have logged add up to`),
    pr: () => f.prs.length && take([{ th: ["pr|" + key], t: `New best today: ${(a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0])(f.prs.map(nm))}.` }]),
    fail: () => f.fail && take([{ th: ["fail|" + key], t: `You took ${nm(f.fail.x)} to failure: ${f.fail.r} reps at ${kg(f.fail.w)}.` }]),
    part: () => f.parts && take([{ th: ["part|" + key], t: `You did ${f.parts} partial rep${f.parts > 1 ? "s" : ""} after your full reps ran out.` }])
  };
  const usedF = new Set(), first = (names) => { for (const n of names) { if (usedF.has(n) || (L.only && !L.only.includes(n))) continue; const c = F[n](); if (c) { usedF.add(n); c.fam = n; return c; } } return null; };
  const shuf = a => a.map(v => [rnd(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  // 1 headline (a milestone passed today beats tonnage), 2 one lift or one set, or reps, 3 a journey, 4 a moment from the session, else one more of 2
  const odd = shuf(["lift", "set", "top", "space", "rep", "week", "pace", "blink", "coins"]);
  for (const slot of [["passed", "ton"], odd, shuf(["next", "pyramid", "stepsDay", "stepsLife", "climb", "life"]), ["pr", "fail", "part", ...odd]]) { const c = first(slot); if (c) out.push(c); }
  return out;
}
function equivalents(rs, key) {
  const map = ls.get("gl.eq3.map", {}); if (map[key]) return map[key];   // eq3 (1.118.0): plain wording, so old saved lines are made again
  const f = sessionFacts(rs); if (!f.ton) return [];
  const hist = ls.get("gl.eq.hist", []), blk = start ? isoDay(start) : "", wk = (rs[0] || {}).week ?? week;
  const seen = { blk: new Set(hist.filter(h => h[2] === blk).map(h => h[0])), wk: new Set(hist.filter(h => h[2] === blk && h[1] === wk).map(h => h[0])), pairs: new Set(ls.get("gl.eq.pairs", [])) };
  const rnd = (() => { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const sm = ls.get("gl.sess", {})[key.replace(/^s\|/, "")] || {}, mins = sessMins(sm) || 0;
  const lines = factLines(f, Object.assign(lifeFacts(rs), { rg: eqRegion(), mins }), x => nice(shortName(x)), rnd, seen, key), out = lines.map(c => c.t);
  lines.forEach(c => c.th.forEach(t => hist.push([t, wk, blk]))); ls.set("gl.eq.hist", hist.slice(-600));
  ls.set("gl.eq.pairs", [...seen.pairs, ...lines.filter(c => c.pair).map(c => c.pair)].slice(-8000));
  map[key] = out; ls.set("gl.eq3.map", map);
  return out;
}

// resolve a theme colour to rgb (theme colours can be light-dark() pairs, which a canvas cannot read)
function cssCol(v, fb) { const d = document.createElement("i"); d.style.color = `var(${v})`; d.style.display = "none"; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c || fb; }
/* ================= SHARE CARDS (drawn on a canvas, shared as a PNG) ================= */
async function shareCard(kind) {
  try { await document.fonts.ready; } catch (_) {}
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const ac = cssCol("--orange", "#FF5A1F"), cy = cssCol("--cyan", "#19D3DA"), pk = cssCol("--pink", "#FF2E7E");
  g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H);
  g.fillStyle = ac; g.fillRect(W - 110, 0, 110, 150); g.fillStyle = cy; g.fillRect(W - 150, 120, 30, 30); 
  const T = (t, x, y, font, col = "#ECE8DF", al = "left") => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(t, x, y); };
  const wrap = (t, x, y, maxW, lh, font, col) => { g.font = font; g.fillStyle = col; g.textAlign = "left"; let line = ""; for (const w of t.split(" ")) { const tt = line ? line + " " + w : w; if (g.measureText(tt).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = tt; } if (line) g.fillText(line, x, y); return y + lh; };
  // draw the figures: sc = pixels per unit of the 450 x 452 layout used on screen
  const body = (S, x0, y0, sc, front) => { const B = BODY(), col = gr => { const q = S && S.groups.find(v => v.g === gr && v.score != null); return q ? tierOf(q.score).color : "#2A2926"; };
    for (const [v, ox] of front ? [["front", 0]] : [["front", 0], ["back", 230]]) {
      const V = B[v], k = Math.min(220 / V.vb[2], 430 / V.vb[3]), w = V.vb[2] * k, h = V.vb[3] * k;
      g.save(); g.translate(x0 + (ox + (220 - w) / 2) * sc, y0 + ((430 - h) / 2) * sc); g.scale(k * sc, k * sc); g.translate(-V.vb[0], -V.vb[1]);
      g.fillStyle = "#3A3833"; g.fill(new Path2D(V.o));
      const sh = g.createLinearGradient(V.vb[0], V.vb[1], V.vb[0] + V.vb[2], V.vb[1] + V.vb[3]); sh.addColorStop(0, "rgba(255,255,255,.3)"); sh.addColorStop(.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.2)");
      for (const [gr, ps] of V.p) for (const d of ps) { if (gr === "_hair" && noHair()) continue; const p = new Path2D(d);
        g.fillStyle = gr === "_hair" ? "#24221F" : gr ? col(gr) : "#4A4742"; g.fill(p); if (gr && gr[0] !== "_") { g.fillStyle = sh; g.fill(p); } g.lineWidth = 3; g.strokeStyle = "#0E0E0E"; g.stroke(p); }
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
    body(S, 90, 370, 2.0, false);
    g.font = "700 22px 'Space Mono', monospace"; TIERS.forEach((tr, i) => { const x = 110 + (i % 3) * 300, y = 1265 + Math.floor(i / 3) * 40; g.fillStyle = tr[2]; g.fillRect(x, y - 18, 20, 20); g.fillStyle = "#ECE8DF"; g.textAlign = "left"; g.fillText(tr[0].toUpperCase(), x + 30, y); });
  } else {
    const A0 = strength("start"), B0 = strength("now"), ta = tierOf(A0.overall ?? 0), tb = tierOf(B0.overall ?? 0);
    T("BASELINE", 230, 210, "400 54px 'Dela Gothic One', sans-serif", "#ECE8DF", "center"); T("NOW", 850, 210, "400 54px 'Dela Gothic One', sans-serif", "#ECE8DF", "center");
    body(A0, 30, 230, 1.95, true); body(B0, 650, 230, 1.95, true);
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

/* H3d (1.76.0): a see-through stats sticker to lay on a gym photo (as running apps do). Three layouts: Stack, Headline,
   Lifts. A day with no new best never prints a zero: the slot goes to the next fact, in this order: new bests, top set,
   this week's sessions, total sets. Each layout change slaps the sticker on again. */
let stkLay = 0;
function stickerFacts() {
  const rs = dayRows(week, day), f = sessionFacts(rs), m = ls.get("gl.sess", {})[sessKey()] || {};
  let top = null; for (const x of rs) for (const z of x.s) { if (z.reps === "") continue; const w = sLoad(x, z) || 0, r = +z.reps, e = w * (1 + r / 30); if (w && (!top || e > top.e)) top = { x, w, r, e }; }
  const codes = week === 0 ? ["I1", "I2", "I3"] : weekCodes(), wkDone = codes.filter(c => { const q = dayRows(week, c); return q.length && q.every(x => loggedSets(x) >= x.sets); }).length;
  const sets = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0), mins = sessMins(m);
  const nm = (week === 0 ? INTRO[day][1] : (sessNames[day] || day)).split(/[:\-–]/)[0].trim();
  const setTxt = (x, w, r) => `${fmtL(mk(x), w)} × ${r}`, best = x => { let b = null; for (const z of x.s) { if (z.reps === "") continue; const w = sLoad(x, z) || 0, r = +z.reps; if (!b || w * (1 + r / 30) > b.e) b = { w, r, e: w * (1 + r / 30) }; } return b; };
  const slots = [];
  if (f.prs.length) slots.push(["New bests", String(f.prs.length)]);
  if (top) slots.push(["Top set", `${shortName(top.x)} ${setTxt(top.x, top.w, top.r)}`]);
  if (codes.length) slots.push(["This week", `${wkDone} of ${codes.length} done`]);
  slots.push(["Sets", String(sets)]);
  return { rs, f, top, slots, nm, mins, sets, setTxt, best,
    vol: f.ton >= 1000 ? Math.round(f.ton).toLocaleString("en-GB") + " kg" : Math.round(f.ton) + " kg",
    date: new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) };
}
async function stickerCanvas(lay) {
  try { await document.fonts.ready; } catch (_) {}
  const F = stickerFacts(), W = 900, c = document.createElement("canvas"), g = c.getContext("2d"), ac = cssCol("--orange", "#FF5A1F");
  const lines = [];   // [kind, a, b]: measured first, drawn second, so the canvas is exactly as tall as it needs
  const head = `${F.nm} · ${F.date}`;
  if (lay === 0) { lines.push(["lbl", head]); lines.push(["row", "Volume", F.vol]); F.slots.slice(0, 2).forEach(sl => lines.push(["row", sl[0], sl[1]])); }
  else if (lay === 1) {
    const pr = F.f.prs;
    lines.push(["lbl", head]);
    if (pr.length) { lines.push(["xl", `${pr.length} new best${pr.length > 1 ? "s" : ""}`]); lines.push(["sub", pr.slice(0, 3).map(x => { const b = F.best(x); return `${shortName(x)} ${b ? F.setTxt(x, b.w, b.r) : ""}`; }).join(" · ")]); }
    else if (F.top) { lines.push(["xl", F.setTxt(F.top.x, F.top.w, F.top.r)]); lines.push(["sub", `${shortName(F.top.x)} · top set today`]); }
    else lines.push(["xl", `${F.sets} sets`]);
    lines.push(["row", "Volume", F.vol + (F.mins ? ` · ${F.mins} min` : "")]);
  } else {
    lines.push(["lbl", F.nm + (F.mins ? ` · ${F.mins} min` : ` · ${F.date}`)]);
    const pr = new Set(F.f.prs);
    F.rs.filter(x => loggedSets(x)).slice(0, 8).forEach(x => { const b = F.best(x); lines.push(["lift", shortName(x) + (pr.has(x) ? " ★" : ""), b ? F.setTxt(x, b.w, b.r) : ""]); });
    lines.push(["tot", "Total", F.vol]);
  }
  const Hs = { lbl: 54, row: 128, xl: 140, sub: 56, lift: 58, tot: 74 };
  const H = 40 + lines.reduce((a, l) => a + Hs[l[0]], 0) + 90;
  c.width = W; c.height = H;
  g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 14; g.shadowOffsetY = 2; g.textBaseline = "alphabetic";
  const T = (t, x, y, font, col = "#fff", al = "left", maxW) => { g.font = font; g.fillStyle = col; g.textAlign = al; let tt = t; if (maxW) while (g.measureText(tt).width > maxW && tt.length > 4) tt = tt.slice(0, -2) + "…"; g.fillText(tt, x, y); };
  const BIG = "400 64px 'Dela Gothic One', sans-serif", MONO = "700 26px 'Space Mono', monospace";
  let y = 40;
  for (const l of lines) {
    if (l[0] === "lbl") { T(l[1].toUpperCase(), 0, y + 34, MONO, "#fff", "left", W); }
    else if (l[0] === "row") { T(l[1].toUpperCase(), 0, y + 32, MONO, "rgba(255,255,255,.85)"); T(l[2], 0, y + 104, BIG, "#fff", "left", W); }
    else if (l[0] === "xl") { T(l[1], 0, y + 112, "400 100px 'Dela Gothic One', sans-serif", "#fff", "left", W); }
    else if (l[0] === "sub") { T(l[1], 0, y + 38, "600 32px Inter, sans-serif", "#fff", "left", W); }
    else if (l[0] === "lift") { T(l[1], 0, y + 42, "600 36px Inter, sans-serif", "#fff", "left", W * .6); T(l[2], W, y + 42, "700 36px Inter, sans-serif", "#fff", "right"); }
    else if (l[0] === "tot") { g.fillStyle = "#fff"; g.fillRect(0, y + 10, W, 3); T("TOTAL", 0, y + 58, MONO); T(l[2], W, y + 60, "400 40px 'Dela Gothic One', sans-serif", "#fff", "right"); }
    y += Hs[l[0]];
  }
  g.fillStyle = ac; g.beginPath(); g.arc(14, H - 46, 14, 0, 7); g.fill();
  T("GYM NUT", 40, H - 36, "700 30px 'Space Mono', monospace");
  return c;
}
async function openSticker(lay) {
  if (lay != null) stkLay = lay;
  let el = $("sticker"); if (!el) { el = document.createElement("div"); el.id = "sticker"; el.className = "sheet"; document.body.append(el); }
  const c = await stickerCanvas(stkLay), src = c.toDataURL("image/png"), first = !el.classList.contains("on");
  const LAYS = ["Stack", "Headline", "Lifts"];
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="stkclose" aria-label="Close">✕</button><h2>Photo sticker</h2><span></span></div><div class="sheetbody">
    <p class="sub">See-through. Lay it on a gym photo in your story or photo app.</p>
    <div class="stkstage"><img class="stkimg" alt="Stats sticker" src="${src}"></div>
    <div class="chips eq" style="--n:3;margin-top:14px">${LAYS.map((t, i) => `<button type="button" data-stk="${i}" class="${i === stkLay ? "on" : ""}">${t}</button>`).join("")}</div>
    <button type="button" class="btn full" data-act="stkshare" style="margin-top:14px">Share sticker</button></div>`;
  if (first) requestAnimationFrame(() => el.classList.add("on"));
  const im = el.querySelector(".stkimg");
  if (!reduceMotion && im.animate) im.animate([{ transform: "scale(1.6) rotate(-10deg)", opacity: 0 }, { transform: "scale(.96) rotate(2deg)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], { duration: 420, delay: first ? 300 : 0, easing: "cubic-bezier(.34,1.4,.5,1)", fill: "backwards" });
  if (!first) haptic("tap");
}
async function shareSticker() {
  const c = await stickerCanvas(stkLay), blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "gym-nut-sticker.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "gym-nut-sticker.png"; document.body.append(a); a.click(); a.remove();
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-act=sticker]")) return openSticker();
  if (ev.target.closest("[data-act=stkclose]")) return $("sticker")?.classList.remove("on");
  if (ev.target.closest("[data-act=stkshare]")) return shareSticker();
  const b = ev.target.closest("#sticker [data-stk]"); if (b) openSticker(+b.dataset.stk);
});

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
  const data = [], iso = isoDay(today0());   // BS80 + BS93: local day, not UTC (00:00-01:00 BST landed on the day before)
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
  const avg = (col, a, b) => { const v = []; for (let i = Math.max(0, a); i <= Math.min(b, D.daily.length - 1); i++) { const x = num(dval(i, col)); if (x != null) v.push(col === "AC" ? (num(hoursIn(dval(i, col))) ?? x) : x); } return v.length >= 3 ? v.reduce((p, q) => p + q, 0) / v.length : null; };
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
    // AP10: the button pulses while the phone hears your voice, and bumps when words land
    rec.onspeechstart = () => b.classList.add("hear"); rec.onspeechend = () => b.classList.remove("hear");
    rec.addEventListener("result", () => { if (!reduceMotion && b.animate) b.animate([{ transform: "scale(1.08)" }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.3,1.3,.5,1)" }); });
    rec.addEventListener("end", () => b.classList.remove("hear"));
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
/* Note from last time (1.45.0, roadmap item 4): the note typed on this lift's last session shows on the card the next time
   the lift comes up, so "seat on 4" or "use straps" is not lost in the sheet. Nothing new is stored: it is the Log note.
   Coach push-back: when the note says to hold the load but the coach's rule (last session's reps and RIR) says go up,
   the card says so and gives the reason. The lifter decides. Voice notes and swap notes keep their own lines. */
const HOLD_NOTE = /\b(don'?t|do not|not)\s+(go|add|increase)\b|\bno\s+(heavier|more weight|increase)\b|\b(stay|hold|keep)\b[^.·]*\b(load|weight|kg|here|same)\b|\bsame\s+(load|weight)\b|\btoo heavy\b/i;
function lastNote(x) {
  const p = sessionsOf(x)[0]; if (!p) return "";
  const txt = String(p.notes || "").split(" · ").map(t => t.trim()).filter(t => t && !/^(Voice|swap):/i.test(t)).join(" · "); if (!txt) return "";
  let push = "";
  if (HOLD_NOTE.test(txt)) { const c = coach(x), was = num(p.load); if (c && c.load != null && was != null && c.load > was) push = `<div class="vlast push"><b>Coach</b> Your note says hold, but last time's reps and RIR say you are ready for ${esc(fmtL(mk(x), c.load))}${c.why ? " (" + esc(c.why) + ")" : ""}. Your call.</div>`; }
  // 1.63.0: the note is closed by default (most notes repeat the setup the card shows already). The "Last note" pill
  // opens it. It starts open only when the coach pushes back on it, because that line refers to the note.
  const open = !!push || noteOpen.has(x.plain);
  return `<div class="vlast" data-lnote${open ? "" : " hidden"}><b>Your note from last time</b> ${esc(txt)}</div>${push}`;
}
const noteOpen = new Set();
const hasLastNote = x => { const p = sessionsOf(x)[0]; return !!p && String(p.notes || "").split(" · ").some(t => t.trim() && !/^(Voice|swap):/i.test(t.trim())); };
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-a=lnote]"); if (!b) return; ev.stopImmediatePropagation();
  const c = b.closest(".card[data-i]"), x = c && rows[+c.dataset.i], el = c && c.querySelector("[data-lnote]"); if (!x || !el) return;
  const on = el.hidden; el.hidden = !on; b.setAttribute("aria-expanded", on); on ? noteOpen.add(x.plain) : noteOpen.delete(x.plain);
}, true);
function lastVoice(x) { const p = sessionsOf(x)[0], m = p ? [...(p.notes || "").matchAll(/Voice: ([^·]*)/g)].map(v => v[1].trim()) : []; return m.length ? `<div class="vlast"><b>You said last time</b> ${esc(m.join(". "))}</div>` : ""; }

/* ================= COLOUR THEMES (brand-safe pairs) ================= */
const ACCENTS = { nut: ["Nut", "#FF5A1F", "#19D3DA", "#FF2E7E"], neon: ["Neon", "#FF2E7E", "#B8F03A", "#19D3DA"], ice: ["Ice", "#19D3DA", "#FF5A1F", "#FF2E7E"], gold: ["Gold", "#FFC83D", "#FF2E7E", "#19D3DA"], lime: ["Lime", "#B8F03A", "#FF2E7E", "#FF5A1F"] };
const SKINS = { nut: ["Nut", "Streetwear"], sugar: ["Sugar", "Sweet and pink"], raven: ["Raven", "Goth"], amp: ["Amp", "Rock"], rodeo: ["Rodeo", "Western"], daisy: ["Daisy", "70s hippie"], flannel: ["Flannel", "Grunge"], varsity: ["Varsity", "Preppy"], arcade: ["Arcade", "8-bit gamer"] };
function applyAccent() {
  applyTierColours();
  const sk = SKINS[settings.skin] ? settings.skin : "nut", R = document.documentElement;
  if (sk === "nut") delete R.dataset.skin; else R.dataset.skin = sk;
  if (sk !== "nut") { ["--orange", "--red", "--cyan", "--pink"].forEach(p => R.style.removeProperty(p)); requestAnimationFrame(() => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.body).backgroundColor || "#0E0E0E")); return; }
  const a = ACCENTS[settings.accent] || ACCENTS.nut, r = document.documentElement.style;
  r.setProperty("--orange", a[1]); r.setProperty("--red", a[1]); r.setProperty("--cyan", a[2]); r.setProperty("--pink", a[3]);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#0E0E0E");
}
const themeRow = () => `<div class="f wide" data-k="theme skin style look font colour color"><label>Theme<span class="u">Each has a light and a dark version.</span></label><div class="themes">${Object.entries(SKINS).map(([k, [n, d]]) => `<button type="button" class="thtile th-${k} ${(settings.skin || "nut") === k ? "on" : ""}" data-skinv="${k}" aria-label="${n} theme"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span><span class="thname">${n}</span><span class="thsub">${d}</span></button>`).join("")}</div></div>${(settings.skin || "nut") === "nut" ? accentRow() : ""}`;
document.addEventListener("click", ev => { const b = ev.target.closest("[data-skinv]"); if (!b) return; settings.skin = b.dataset.skinv; saveSettings(); themeFx(b, () => { applyTheme(); render(); }); celebrate(document.querySelector(".thtile.on") || b, 18); });
const accentRow = () => `<div class="f wide" data-k="colours colors accent share cards"><label>Colours<span class="u">Nut theme accents. Also on share cards.</span></label><div class="swatches" data-set="accent">${Object.entries(ACCENTS).map(([k, a]) => `<button type="button" data-v="${k}" class="${(settings.accent || "nut") === k ? "on" : ""}" aria-label="${a[0]}"><i style="background:${a[1]}"></i><i style="background:${a[2]}"></i><i style="background:${a[3]}"></i><span>${a[0]}</span></button>`).join("")}</div></div>`;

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

/* ================= PLAN EDITOR (Plan › Program › Edit plan) =================
   Anyone can change their own plan: which weekday each session falls on, and the exercises in it (swap, add, remove,
   reorder). Before the first set of the block is logged everything can change, and the weeks are rewritten from the
   first week-1 row (intro rows stay). Once sets are logged, the block keeps its shape: days can move and exercises can
   be swapped from this week on; adding, removing or reordering waits for the next block (the coach compares like with
   like, and logged rows must keep their slots). Kept exercises keep their cue, alts, machine notes, anchor and credit. */
let ped = null;
const pedLocked = () => rows.some(x => x.week > 0 && loggedSets(x));
function openPlanEditor() {
  const ss = {}, m = codeDays() || {};
  (D.prog || []).forEach((v, i) => { const c = String(v?.[0] || "").trim(); if (!/^D[1-6]$/.test(c) || !v[3]) return;
    const S = ss[c] || (ss[c] = { code: c, name: sessNames[c] || c, day: m[c] ?? WDN3.findIndex(d => d === wdName(c)), ex: [] }); S.ex.push({ name: v[3], src: i }); });
  ped = { sessions: Object.values(ss).sort((a, b) => a.day - b.day), locked: pedLocked(), err: "" };
  ped.sessions.forEach(S => { if (S.day < 0) S.day = +S.code.slice(1) - 1; });
  let el = $("pled"); if (!el) { el = document.createElement("div"); el.id = "pled"; el.className = "sheet"; document.body.append(el); }
  drawPlanEditor(); requestAnimationFrame(() => el.classList.add("on"));
}
function drawPlanEditor() {
  const el = $("pled"); if (!el || !ped) return; const L = ped.locked;
  const names = [...new Set([...libList(), ...catList()].map(e => e.name))].sort((a, b) => a.localeCompare(b));
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="pedclose" aria-label="Close">✕</button><h2>Edit plan</h2><span></span></div><div class="sheetbody">
    <p class="sub">${L ? "Your block has started. You can move days and swap exercises from this week on. Adding, removing or reordering exercises comes with your next block." : "Your block has not started, so you can change anything. Sets, reps and RIR per exercise: tap Edit in Program."}</p>
    <datalist id="pedNames">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
    ${ped.sessions.map((S, si) => `<section class="card pedsess"><div class="pedhead"><b>${esc(S.name)}</b><select data-pedday="${si}" aria-label="Day for ${esc(S.name)}">${WDN3.map((d, k) => `<option value="${k}" ${S.day === k ? "selected" : ""}>${d}</option>`).join("")}</select></div>
      ${S.ex.map((x, xi) => `<div class="pedex"><span>${esc(nice(stripTags(x.name)))}${x.src < 0 ? ` <i class="tag g">New</i>` : x.was ? ` <i class="tag">was ${esc(nice(stripTags(x.was)))}</i>` : ""}</span>
        ${L ? "" : `<button type="button" class="iconbtn sm" data-ped="up" data-s="${si}" data-x="${xi}" aria-label="Move up" ${xi ? "" : "disabled"}>↑</button><button type="button" class="iconbtn sm" data-ped="dn" data-s="${si}" data-x="${xi}" aria-label="Move down" ${xi < S.ex.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="iconbtn sm" data-ped="rm" data-s="${si}" data-x="${xi}" aria-label="Remove">✕</button>`}
        <button type="button" class="linkbtn" data-ped="sw" data-s="${si}" data-x="${xi}">Swap</button></div>`).join("")}
      ${ped.pick && ped.pick.s === si ? `<div class="pedpick"><input type="text" class="txt" list="pedNames" id="pedIn" placeholder="${ped.pick.x != null ? "Swap to…" : "Add exercise…"}" autocomplete="off"><button type="button" class="btn alt" data-ped="ok">${ped.pick.x != null ? "Swap" : "Add"}</button><button type="button" class="linkbtn" data-ped="cx">Cancel</button></div>`
        : L ? "" : `<button type="button" class="linkbtn" data-ped="add" data-s="${si}">＋ Add exercise</button>`}</section>`).join("")}
    ${ped.err ? `<div class="msg bad">${esc(ped.err)}</div>` : ""}
    <button type="button" class="btn full" data-act="pedsave">Save plan</button></div>`;
  if (ped.pick) setTimeout(() => $("pedIn")?.focus(), 30);
}
document.addEventListener("change", ev => { const sel = ev.target.closest("[data-pedday]"); if (!sel || !ped) return; ped.sessions[+sel.dataset.pedday].day = +sel.value; ped.err = ""; });
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=pled],[data-act=pedclose],[data-act=pedsave],[data-ped]"); if (!b) return;
  ev.stopImmediatePropagation();
  const a = b.dataset.act;
  if (a === "pled") return openPlanEditor();
  if (a === "pedclose") { $("pled")?.classList.remove("on"); ped = null; return; }
  if (!ped) return;
  if (a === "pedsave") { b.disabled = true; b.textContent = "Saving…"; try { await savePlanEditor(); $("pled")?.classList.remove("on"); ped = null; render(); } catch (e) { ped.err = e.msg || "Could not save the plan."; drawPlanEditor(); } return; }
  const k = b.dataset.ped, S = ped.sessions[+b.dataset.s], xi = +b.dataset.x;
  if (k === "up" || k === "dn") { const j = xi + (k === "up" ? -1 : 1); [S.ex[xi], S.ex[j]] = [S.ex[j], S.ex[xi]]; }
  else if (k === "rm") S.ex.splice(xi, 1);
  else if (k === "sw") ped.pick = { s: +b.dataset.s, x: xi };
  else if (k === "add") ped.pick = { s: +b.dataset.s, x: null };
  else if (k === "cx") ped.pick = null;
  else if (k === "ok") { const n = ($("pedIn")?.value || "").trim(); if (!n) return; const P = ped.sessions[ped.pick.s];
    if (ped.pick.x != null) { const x = P.ex[ped.pick.x], tags = String(x.name).slice(stripTags(x.name).length); if (!x.was) x.was = x.name; x.name = n + (ped.locked ? "" : tags); }
    else { if (P.ex.length >= 10) { ped.err = "Up to 10 exercises a session."; } else P.ex.push({ name: n, src: -1 }); }
    ped.pick = null; }
  ped.err = ""; drawPlanEditor();
});
async function savePlanEditor() {
  const days = ped.sessions.map(S => S.day); if (new Set(days).size !== days.length) throw { msg: "Two sessions are on the same day. Give each its own day." };
  if (ped.sessions.some(S => !S.ex.length)) throw { msg: "Each session needs at least one exercise." };
  const slots = ped.sessions.reduce((a, S) => a + S.ex.length, 0); if (slots > PLAN_MAXROWS) throw { msg: `The plan holds up to ${PLAN_MAXROWS} exercises a week. This has ${slots}.` };
  const [full] = await getRanges(["Program!A5:AM45"]), lib = [...libList(), ...catList()], data = [];
  const order = ped.sessions.slice().sort((a, b) => a.day - b.day);
  const credOf = n => { const e = lib.find(v => v.name.toLowerCase() === n.toLowerCase()); return e ? e.cred : null; };
  for (const S of order) for (const x of S.ex) { const pl = stripTags(x.name); if (!libList().some(e => e.name === pl)) { const c = credOf(pl); if (c) await ensureLibrary(pl, c); } }
  if (ped.locked) {
    // same rows; new weekday in col B, swapped names in D/Q and in this and later weeks' unlogged Log rows
    const cw = Math.max(1, planFor(today0())?.week || 1);
    for (const S of order) for (const x of S.ex) { const v = D.prog[x.src]; if (!v) continue; const r = x.src + 5; v[1] = WDN3[S.day]; data.push({ range: `Program!B${r}`, values: [[v[1]]] });
      if (x.was) { const from = stripTags(v[3]), to = stripTags(x.name);
        v[3] = x.name; v[16] = to; data.push({ range: `Program!D${r}`, values: [[textSafe(x.name)]] }, { range: `Program!Q${r}`, values: [[textSafe(to)]] });
        for (const y of rows) if (y.day === S.code && y.orig === from && y.week >= cw && !loggedSets(y)) { const L = D.log[y.r - 5]; if (L) { L[2] = x.name; L[26] = to; } data.push({ range: `Log!C${y.r}`, values: [[textSafe(x.name)]] }, { range: `Log!AA${y.r}`, values: [[textSafe(to)]] }); } } }
  } else {
    // rewrite Program (kept rows keep every column) and the Log from the first week-1 row
    const prog = [], codeOf = new Map();
    order.forEach((S, si) => { const code = "D" + (si + 1); codeOf.set(S, code); S.ex.forEach((x, xi) => {
      const pl = stripTags(x.name), old = x.src >= 0 ? (full[x.src] || []).slice() : null, g = guessGroup(pl), cred = credOf(pl);
      let v;
      if (old && !x.was) { v = old; while (v.length < 39) v.push(""); }
      else { v = Array(39).fill(""); if (old) { for (const c of [6, 7, 8, 9, 10, 11, 12, 13]) v[c] = old[c] ?? ""; } else { v[6] = v[7] = 3; v[8] = v[9] = 4; v[10] = 2; v[11] = "8-12"; v[12] = "1-2"; v[13] = "2 min"; }
        v[17] = g; (cred || []).forEach((c, k) => v[20 + k] = c || ""); }
      v[0] = code; v[1] = WDN3[S.day]; v[2] = xi === 0 ? S.name : ""; v[3] = x.name; v[16] = pl; prog.push(v); }); });
    while (prog.length < PLAN_MAXROWS) prog.push(Array(39).fill(""));
    const w1 = rows.filter(x => x.week > 0).map(x => x.r), w0 = rows.filter(x => x.week === 0).map(x => x.r);
    const r0 = w1.length ? Math.min(...w1) : w0.length ? Math.max(...w0) + 1 : 5, W = Math.max(1, ...rows.map(x => x.week)), log = [], logX = [];
    const oldSets = (w, S, x) => { const y = rows.find(z => z.week === w && z.day === S.code && z.orig === stripTags(x.was || x.name)); return y ? [(D.log[y.r - 5] || [])[3] || y.sets || "", y.reps, y.rir] : null; };
    for (let w = 1; w <= W; w++) { let k = 0; order.forEach(S => S.ex.forEach(x => { const v = prog[k++], ph = w <= 2 ? 6 : w <= 4 ? 7 : w <= 6 ? 8 : w < W ? 9 : 10, o = x.src >= 0 ? oldSets(w, S, x) : null;
      log.push([w, codeOf.get(S), x.name, (o && o[0]) || v[ph], (o && o[1]) || v[11], (o && o[2]) || v[12]]); logX.push([stripTags(x.name), k, STAGE_G[v[17] || guessGroup(x.name)] || 4]); })); }
    const room = 398 - r0 + 1; if (log.length > room) throw { msg: `The sheet has room for ${room} rows of weeks; this plan needs ${log.length}. Remove some exercises.` };
    while (log.length < room) { log.push(Array(6).fill("")); logX.push(Array(3).fill("")); }
    data.push({ range: "Program!A5:AM45", values: prog.map(v => v.map(c => textSafe(String(c ?? "")))) }, { range: `Log!A${r0}:F398`, values: log.map(v => v.map(c => textSafe(String(c ?? "")))) }, { range: `Log!AA${r0}:AC398`, values: logX });
    D.prog = prog.map(v => v.slice(0, 17));
  }
  cdCache = null; ls.set("gl.cache", D); digest();
  // Daily F: the session code of every day from today on, by the new weekdays
  const i0 = Math.max(4, dailyIndexFor(today0())), daily = [];
  for (let i = i0; i < (D.daily || []).length; i++) { const q = planFor(dateForIndex(i)); daily.push([q && q.week > 0 && q.code ? q.code : "Rest"]); }
  if (daily.length) data.push({ range: `Daily!F${6 + i0}:F${5 + i0 + daily.length}`, values: daily });
  await enqueue(data); await refresh(true);
}
/* ================= iPhone SHORTCUT "+1 set" =================
   A Shortcut opens …/gym-log/#quick. That logs the next set of today's current exercise with the same load,
   reps and RIR as your last set (or the coach's target for set 1), then shows Train so you can fix it. */
const BASE_URL = CFG.redirectUri || location.origin + location.pathname, QUICK_URL = BASE_URL + "#quick";
// "80x10@2", "80 x 10 @ 2", "80*10", "80,10,2": weight, reps, and reps in reserve (optional). Values stay on the phone.
function parseQuick(t) {
  const m = String(t || "").trim().replace(/,/g, " ").match(/^(\d+(?:[.]\d+)?)\s*(?:[x×*]|\s)\s*(\d{1,3})(?:\s*(?:@|\s)\s*(\d{1,2}))?$/i);
  if (!m) return null; const w = +m[1], r = +m[2], q = m[3] != null ? +m[3] : null;
  if (!(w >= 0 && w < 1000 && r >= 1 && r <= 100 && (q == null || q <= 10))) return null;
  return { load: String(w), reps: String(r), rir: q == null ? "" : String(q) };
}
function quickLog() {
  const p = planFor(today0()), qv = ls.get("gl.quickv", null); ls.del("gl.quick"); ls.del("gl.quickv");
  if (!p || !p.code) return quickMsg("No session planned today.");
  week = p.week; day = p.code;
  const rs = dayRows(week, day), x = rs.find(y => loggedSets(y) < y.sets); if (!x) return quickMsg("Every set today is already logged.");
  const k = x.s.findIndex(z => z.reps === ""), prev = [...x.s].reverse().find(z => z.reps !== ""), co = coach(x);
  let load = prev ? (prev.load || x.load) : (co.load != null ? fmtKg(co.load) : x.load), reps = prev ? prev.reps : String(co.reps), rir = prev ? prev.rir : String(Math.round(co.t));
  if (qv) { load = qv.load; reps = qv.reps; if (qv.rir !== "") rir = qv.rir; }   // BS83: values said or typed into the shortcut
  if (!load || !reps) return quickMsg("Log the first set of " + nice(shortName(x)) + " on the card. The shortcut copies it after that.");
  if (!x.load) x.load = load;
  x.s[k] = { reps, rir, load, part: "", split: prev ? prev.split || "" : "" };
  stampSession(); markSessionDone(); writeLog(x, "sets");
  curEx = slideIx(rs, x); ls.set("gl.ui", { week, day, ex: curEx });
  quickMsg(`Logged set ${k + 1} of ${nice(shortName(x))}: ${fmtL(mk(x), num(load) || 0)} × ${reps}, RIR ${rir}. Wrong? Change it on the card.`, true);
}
function quickMsg(t, ok) { $("banner").dataset.kind = "quick"; $("banner").innerHTML = `<div class="msg ${ok ? "" : "warn"}">${esc(t)} <button type="button" data-act="quickok">OK</button></div>`; setTimeout(() => { if ($("banner").dataset.kind === "quick") { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; } }, 9000); }
document.addEventListener("click", ev => { if (ev.target.closest("[data-act=quickok]")) { $("banner").innerHTML = ""; $("banner").dataset.kind = ""; } });
function quickRows() {   // +1 set: iPhone uses a Shortcut; Android uses the installed app's long-press shortcut (manifest "shortcuts")
  const inst = matchMedia("(display-mode: standalone)").matches;
  const steps = meOS === "android" ? [
    inst ? "The app is installed." : `Install the app: Chrome menu ⋮ → <b>Add to Home screen</b> or <b>Install app</b>.${obInstall ? ` <button type="button" class="linkbtn" data-act="meinstall">Install now</button>` : ""}`,
    "Press and hold the app icon. Tap <b>+1 set</b>.", "To make it one tap: drag <b>+1 set</b> from that menu to your home screen."]
    : ["Copy the link.", "Shortcuts app → + → <b>Open URLs</b> → paste the link. Name it “+1 set”.", "Add it to the Home Screen, or to Settings → Accessibility → Touch → <b>Back Tap</b>.", "It opens Safari, so sign in there once."];
  return `<div class="f wide" data-k="shortcut quick log +1 set one tap iphone android back tap home screen"><label>+1 set button<span class="u">One tap logs your next set with the same weight and reps as the last one, so you do not open the app between sets. To change a set, edit it on the card.</span></label>
    <div class="chips eq mini" style="--n:2" data-act="meos">${[["iphone", "iPhone"], ["android", "Android"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${meOS === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <ol class="steps">${steps.map(t => `<li>${t}</li>`).join("")}</ol>
    ${meOS === "iphone" ? `<div class="row"><input readonly value="${esc(QUICK_URL)}" class="txt" id="qurl" aria-label="Link"><button type="button" class="btn alt" data-act="copyq">Copy</button></div>` : ""}</div>
    <div class="f wide" data-k="shortcut voice siri google assistant start today log set weight reps"><label>More shortcut links<span class="u">Put these in a Shortcut the same way. Then you can say "Hey Siri" and the Shortcut's name.</span></label>
    <ol class="steps"><li><b>Start today's session:</b> opens Train on the next set you have not logged.<div class="row"><input readonly value="${esc(BASE_URL + "#start")}" class="txt" aria-label="Start link"></div></li>
    <li><b>Log a set with your numbers:</b> the link ends with weight x reps, and @ reps in reserve if you want, for example <b>80x10@2</b>.<div class="row"><input readonly value="${esc(BASE_URL + "#log/80x10@2")}" class="txt" aria-label="Log link"></div></li>
    <li>For voice: in Shortcuts add <b>Ask for Input</b> (Number) for the weight and again for the reps, then <b>Open URLs</b> with the link and the two answers in place of 80 and 10.</li></ol>
    <p class="sub">The numbers stay on your phone. Do not share a link that holds your numbers.</p></div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=meos] button,[data-act=meinstall]"); if (!b) return; ev.stopImmediatePropagation();
  if (b.dataset.act === "meinstall") { if (obInstall) { obInstall.prompt(); obInstall.userChoice.finally(() => { obInstall = null; render(); }); } return; }
  meOS = b.dataset.v; render();
}, true);
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=copyq]"); if (!b) return; navigator.clipboard?.writeText(QUICK_URL).then(() => { b.textContent = "Copied"; }).catch(() => { $("qurl").select(); }); });

/* ================= YOUR OWN DEMO CLIPS (saved to your Google Drive, played in the app) ================= */
/* the owner (admin): the phone that uses the owner's linked sheet, not in new-user preview. Friends have sheetMode "own". */
const isAdmin = () => settings.sheetMode !== "own" && !ls.get("gl.preview");
function demoBtn(x) {
  const d = machOf(mk(x)).demo, lib = libDemos(x), has = Object.keys(lib).length, inLib = d && d.startsWith("drive:") && Object.values(lib).some(c => c.clip === d.slice(6));
  const libB = has ? ` <button type="button" class="demo" data-demolib="${esc(x.plain)}" data-vr="${esc(x.vr || "")}">▶ Demo</button>` : "";
  if (d && d.startsWith("drive:")) return libB + (inLib ? "" : ` <button type="button" class="demo" data-demoplay="${esc(d.slice(6))}" data-demoname="${esc(x.plain)}" data-vr="${esc(x.vr || "")}">▶ Your demo</button>`);
  if (d && /^https?:\/\//i.test(d)) return libB + ` <a class="demo" href="${esc(d)}" target="_blank" rel="noopener">▶ ${has ? "Link" : "Demo"}</a>`;
  if (!canFilm()) return libB;   // filming is for the owner and for coaches; everyone else only watches
  return libB + (settings.drive ? ` <label class="demo add">＋ Film a demo<input type="file" accept="video/*" data-demofile="${esc(x.plain)}" hidden></label>` : ` <button type="button" class="demo add" data-act="democonnect">＋ Film a demo</button>`);
}
/* ================= DEMO LIBRARY: one central sheet (CFG.demoLib) lists every shared clip =================
   Roles: admin = the owner's phone (owner code "gymnut", the default for everyone); coach = settings.coachOwn is set AND Google
   gives that account edit access to the library sheet (the real lock); user = everyone else. A client types the coach's code
   (settings.coach) and then sees that coach's clip for a tier before the default one. No names or emails are in the library.
   Sheet tab "Demos", row 2 down: Owner code | Exercise | Machine (blank = any) | Tier (setup, feel, opt) | Drive file id or link | Added */
const DEMO_TIERS = [["setup", "Set-up"], ["feel", "Feel it"], ["opt", "Optimise"]], LIB_ADMIN = "gymnut";
let demoLib = ls.get("gl.demolib") || { at: 0, rows: [] };
const coachCode = v => String(v || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
const myOwner = () => isAdmin() ? LIB_ADMIN : coachCode(settings.coachOwn);
const myRole = () => isAdmin() ? "admin" : myOwner() ? "coach" : "user";
const canFilm = () => myRole() !== "user";
const tierKey = t => { t = String(t || "").toLowerCase(); return /^set/.test(t) ? "setup" : /^feel/.test(t) ? "feel" : /^opt/.test(t) ? "opt" : ""; };
const clipId = c => { c = String(c || "").trim().replace(/^drive:/, ""); const m = /\/d\/([\w-]{20,})/.exec(c) || /[?&]id=([\w-]{20,})/.exec(c); return m ? m[1] : c; };
const libUrl = path => "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(CFG.demoLib) + path;
async function demoLibLoad(force) {
  if (!CFG.demoLib || !token(20) || (!force && Date.now() - demoLib.at < 6 * 3600e3)) return;
  try {
    const r = await fetch(libUrl("/values/" + encodeURIComponent("Demos!A2:F2000")), { headers: { Authorization: "Bearer " + token(20) } });
    let vals;
    if (r.ok) vals = (await r.json()).values || [];
    else {   // BS6: the library is public, so people who never picked it read its plain text copy (no row numbers: they cannot edit it anyway)
      const c = await fetch("https://docs.google.com/spreadsheets/d/" + encodeURIComponent(CFG.demoLib) + "/gviz/tq?tqx=out:csv&sheet=Demos"); if (!c.ok) return;
      vals = parseCSV("c0,c1,c2,c3,c4,c5\n" + await c.text()).slice(1).map(o => [o.c0, o.c1, o.c2, o.c3, o.c4, o.c5]);   // parseCSV keys rows by the first line
      vals.forEach(v => v.ro = true);
    }
    const rows = vals.map((v, i) => ({ row: v.ro ? 0 : i + 2, owner: coachCode(v[0]), ex: normQ(v[1]), mach: normQ(v[2]), tier: tierKey(v[3]), clip: clipId(v[4]) })).filter(v => v.owner && v.ex && v.tier && v.clip);
    const was = JSON.stringify(demoLib.rows); demoLib = { at: Date.now(), rows }; ls.set("gl.demolib", demoLib);
    if (was !== JSON.stringify(rows) && D) render();
  } catch (_) {}
}
// the best clip per tier for this lift: the person's coach, then their own, then the default; a clip for this exact machine wins
function libDemos(x) {
  const nm = normQ(x.plain), vr = normQ(x.vr), coach = coachCode(settings.coach), me = myOwner(), out = {};
  for (const v of demoLib.rows || []) {
    if (v.ex !== nm || (v.mach && v.mach !== vr)) continue;
    const sc = (v.owner === coach && coach ? 6 : v.owner === me && me ? 4 : v.owner === LIB_ADMIN ? 2 : 0) + (v.mach ? 1 : 0); if (!sc || sc < 2) continue;
    if (!out[v.tier] || sc > out[v.tier].sc) out[v.tier] = { ...v, sc };
  }
  return out;
}
const tierFirst = lib => { const want = { new: "setup", int: "feel", adv: "opt" }[expLevel()]; return lib[want] ? want : (DEMO_TIERS.find(t => lib[t[0]]) || [""])[0]; };
const clipView = c => /^https?:/.test(c.clip) ? `<p class="sub"><a class="btn alt" href="${esc(c.clip)}" target="_blank" rel="noopener">Open the clip</a></p>` : `<iframe src="https://drive.google.com/file/d/${esc(c.clip)}/preview" allow="autoplay; fullscreen" allowfullscreen title="Demo clip"></iframe>`;
function demoSheetEl() { let el = $("demosheet"); if (!el) { el = document.createElement("div"); el.id = "demosheet"; el.className = "sheet"; document.body.append(el); } return el; }
function demoLibShow(plain, vr, tier) {
  const lib = libDemos({ plain, vr }), t = lib[tier] ? tier : tierFirst(lib), c = lib[t], el = demoSheetEl();
  if (!c) { el.classList.remove("on"); return; }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="democlose" aria-label="Close">✕</button><h2>${esc(nice(plain))}</h2><span></span></div><div class="sheetbody">
    <div class="dtabs" role="tablist">${DEMO_TIERS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === t}" class="${k === t ? "on" : ""}" data-demotier="${k}" data-n="${esc(plain)}" data-vr="${esc(vr || "")}"${lib[k] ? "" : " disabled"}>${l}</button>`).join("")}</div>
    <div class="vidwrap">${clipView(c)}</div>
    <p class="sub dby">${c.owner === LIB_ADMIN ? "Gym Nut demo" : c.owner === coachCode(settings.coach) ? "From your coach" : "Your clip"}${c.mach ? " · this machine" : ""}</p>
    ${c.owner === myOwner() ? `<button type="button" class="linkbtn" data-act="demounpub" data-hold="1" data-row="${c.row}" data-id="${esc(c.clip)}" data-n="${esc(plain)}" data-vr="${esc(vr || "")}">Hold to take this clip out of the library</button>` : ""}</div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
async function demoPublish(id, plain, vr, tier, again) {
  const own = myOwner(); if (!own || !CFG.demoLib) return "The demo library is not set up yet.";
  try {
    await gfetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/permissions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) });
    const r = await fetch(libUrl("/values/" + encodeURIComponent("Demos!A:F") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS"), { method: "POST", headers: { Authorization: "Bearer " + token(20), "Content-Type": "application/json" }, body: JSON.stringify({ values: [[own, plain, vr || "", tier, id, isoDay(today0())]] }) });
    if ((r.status === 403 || r.status === 404) && !again) {   // BS6: coaches pick the library once in Google's file window
      const got = await pickSheet([CFG.demoLib], "Pick the Gym Nut demo library").catch(() => "");
      if (got === CFG.demoLib) return demoPublish(id, plain, vr, tier, true);
    }
    if (r.status === 403 || r.status === 404) return "This account cannot write to the demo library. Ask for edit access, then pick the library when the app asks.";
    if (!r.ok) return "The library did not save it (" + r.status + ").";
    const j = await r.json().catch(() => ({})), m = /!A(\d+)/.exec(j?.updates?.updatedRange || "");
    demoLib.rows.push({ row: m ? +m[1] : 0, owner: own, ex: normQ(plain), mach: normQ(vr), tier, clip: id }); demoLib.at = m ? Date.now() : 0; ls.set("gl.demolib", demoLib);
    return "";
  } catch (e) { return e.code === "auth" ? "Drive needs permission again. Reconnect in Progress › Body." : e.code === "offline" ? "No connection." : (e.msg || "Could not share the clip."); }
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-demolib],[data-demotier],[data-act=demopub],[data-act=demounpub]"); if (!b) return;
  if (b.dataset.demolib) { demoLibShow(b.dataset.demolib, b.dataset.vr, ""); demoLibLoad(); return; }
  if (b.dataset.demotier) { demoLibShow(b.dataset.n, b.dataset.vr, b.dataset.demotier); return; }
  if (b.dataset.act === "demopub") {
    if (!confirm("Anyone who has the link can then watch this clip. Add it to the demo library?")) return;
    const box = b.closest(".dpub"); box.querySelectorAll("button").forEach(x => { x.disabled = true; }); b.textContent = "Adding…";
    const err = await demoPublish(b.dataset.id, b.dataset.n, b.dataset.vr, b.dataset.tier);
    if (err) { box.querySelectorAll("button").forEach(x => { x.disabled = false; }); b.textContent = (DEMO_TIERS.find(t => t[0] === b.dataset.tier) || [])[1]; box.querySelector(".sub").textContent = err; return; }
    render(); demoLibShow(b.dataset.n, b.dataset.vr, b.dataset.tier); return;
  }
  if (b.dataset.act === "demounpub") {   // the row is emptied (other rows keep their numbers) and the public link is closed
    const row = +b.dataset.row, id = b.dataset.id; if (!row) { demoLibLoad(true); return; }
    try {
      const r = await fetch(libUrl("/values/" + encodeURIComponent(`Demos!A${row}:F${row}`) + ":clear"), { method: "POST", headers: { Authorization: "Bearer " + token(20), "Content-Type": "application/json" }, body: "{}" });
      if (!r.ok) { b.textContent = "The library did not change (" + r.status + ")."; return; }
      demoLib.rows = demoLib.rows.filter(v => v.row !== row); ls.set("gl.demolib", demoLib);
      if (!demoLib.rows.some(v => v.clip === id)) gfetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/permissions/anyoneWithLink`, { method: "DELETE" }).catch(() => {});
    } catch (_) { b.textContent = "No connection."; return; }
    render(); demoLibShow(b.dataset.n, b.dataset.vr, "");
  }
});
const demoRows = () => {
  const role = myRole(), n = new Set((demoLib.rows || []).filter(v => v.owner === myOwner()).map(v => v.row)).size;
  return `<div class="f" data-k="coach code client demo clips library"><label for="pCoach">Coach code<span class="u">${coachCode(settings.coach) ? "You see your coach's demo clips first" : "From your coach. You then see their demo clips first"}</span></label><input id="pCoach" type="text" class="txt" data-set="coach" value="${esc(settings.coach || "")}" autocapitalize="none" autocomplete="off" maxlength="24" placeholder="None"></div>
    ${role === "admin" ? `<div class="f" data-k="role admin demo library"><label>Demo library<span class="u">You are the admin. Your clips are the default for everyone · ${n} in the library</span></label><div class="ro">Admin</div></div>` : `<div class="f" data-k="i am a coach role demo library film clients"><label for="pCoachOwn">I coach people<span class="u">${role === "coach" ? `Your clients type this code · ${n} of your clips in the library` : "Pick a code for your clients. Filming needs edit access to the demo library"}</span></label><input id="pCoachOwn" type="text" class="txt" data-set="coachOwn" value="${esc(settings.coachOwn || "")}" autocapitalize="none" autocomplete="off" maxlength="24" placeholder="Not a coach"></div>`}`;
};
async function uploadClip(file, name) {
  const parent = await photoFolder(), type = file.type || "video/quicktime", ext = (file.name.split(".").pop() || "mov").slice(0, 5);
  const r = await gfetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id", { method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(file.size) },
    body: JSON.stringify({ name: `GN demo - ${name}.${ext}`, parents: [parent], mimeType: type, appProperties: { gn: "demo" } }) });
  const loc = r.headers.get("Location"); if (!loc) throw { code: "http", msg: "Drive gave no upload link." };
  const r2 = await fetch(loc, { method: "PUT", headers: { "Content-Type": type }, body: file }); if (!r2.ok) throw { code: "http", msg: "Upload failed (" + r2.status + ")." };
  return (await r2.json()).id;
}
document.addEventListener("change", async ev => {
  const inp = ev.target; if (!inp.dataset || !inp.dataset.demofile || !inp.files[0]) return;
  const lab = inp.closest("label"), n = inp.dataset.demofile; lab.firstChild.textContent = "Uploading… ";
  try { const id = await uploadClip(inp.files[0], n); saveMach(n, { 5: "drive:" + id }); render(); }
  catch (e) { lab.firstChild.textContent = e.code === "auth" ? "Reconnect Drive in Progress › Body " : (e.msg || "Upload failed ") ; }
});
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-demoplay],[data-act=democonnect],[data-act=democlose]"); if (!b) return;
  if (b.dataset.act === "democonnect") { if (confirm("Demo clips are saved in your own Google Drive. Connect Drive now? You come back to the app after.")) { settings.drive = true; saveSettings(); signIn(false); } return; }
  const el = demoSheetEl();
  if (b.dataset.act === "democlose") { el.querySelector("video")?.pause(); el.classList.remove("on"); return; }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="democlose" aria-label="Close">✕</button><h2>${esc(nice(b.dataset.demoname))}</h2><span></span></div><div class="sheetbody"><div class="vidwrap"><div class="sk" style="height:320px"></div></div>${canFilm() && CFG.demoLib ? `<div class="dpub"><h3>Add to the demo library as</h3><div class="chips eq" style="--n:3">${DEMO_TIERS.map(([k, l]) => `<button type="button" data-act="demopub" data-tier="${k}" data-id="${esc(b.dataset.demoplay)}" data-n="${esc(b.dataset.demoname)}" data-vr="${esc(b.dataset.vr || "")}">${l}</button>`).join("")}</div><p class="sub">${myRole() === "admin" ? "Everyone sees it." : "Your clients see it."} Anyone who has the link can watch a library clip.</p></div>` : ""}<button type="button" class="linkbtn" data-act="demoremove" data-hold="1" data-n="${esc(b.dataset.demoname)}">Hold to remove this clip</button></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
  try { const src = await photoSrc(b.dataset.demoplay); el.querySelector(".vidwrap").innerHTML = `<video src="${src}" controls playsinline autoplay muted loop></video>`; }
  catch (e) { el.querySelector(".vidwrap").innerHTML = `<p class="sub">${e.code === "auth" ? "Drive needs permission again. Reconnect in Progress › Body." : esc(e.msg || "Could not load the clip.")}</p>`; }
});
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act=demoremove]"); if (!b) return; saveMach(b.dataset.n, { 5: "" }); $("demosheet")?.classList.remove("on"); render(); });
/* ================= PROGRESS PHOTOS in your own Google Drive (drive.file: the app sees only files it made) ================= */
const DRIVE = "https://www.googleapis.com/auth/drive.file";
async function gfetch(url, opt = {}) {
  if (PRACTICE && opt.method && opt.method !== "GET") return new Response("{}");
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
  const parent = await photoFolder(), blob = await shrink(file), date = isoDay(today0()), w = (planFor(today0()) || {}).week ?? "";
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
function saveMach(n, vals) {
  let i = machRow(n); D.mach = D.mach || [];
  if (i < 0) { i = D.mach.findIndex(v => !v || !v[0]); if (i < 0) i = D.mach.length; D.mach[i] = [n, 1, "", "", "", "", ""]; }
  const row = D.mach[i]; while (row.length < 14) row.push(""); Object.assign(row, vals); ls.set("gl.cache", D);
  enqueue([{ range: `Machines!A${i + 2}:N${i + 2}`, values: [row.slice(0, 14).map(v => textSafe(String(v ?? "")))] }, ...(i === 0 || !ls.get("gl.unithdr") ? (ls.set("gl.unithdr", true), [{ range: "Machines!J1", values: [["Unit (kg, lb, pin, num = number with no unit)"]] }]) : [])]);
}
/* plate-loaded (Bar kg set): the step is the smallest plate the person can add. Per-side machines step by one plate, others by a pair.
   Only the step is stored (Machines col D); the plate is worked back from it, so the sheet needs no new column. */
const plateStep = (n, minp) => String(minp * (sideK(n) > 1 ? 1 : 2));
const minPlate = n => { const m = machOf(n); return m.bar != null && m.step ? m.step / (sideK(n) > 1 ? 1 : 2) : null; };
function plateSetup(x) {
  const m = { minp: minPlate(mk(x)) };
  return `<div class="msetup"><div class="mq">Plate-loaded. Smallest plate you can add, each side?</div><div class="chips">${[0.5, 1.25, 2.5, 5].map(v => `<button type="button" data-a="minp" data-v="${v}" class="${m.minp === v ? "on" : ""}">${v} kg</button>`).join("")}</div>
    <p class="sub">Gyms differ, so this is per machine. ${sideK(mk(x)) > 1 ? "You log one side, so" : "You log the total, so"} + and − move by ${m.minp ? plateStep(mk(x), m.minp) + " kg" : "that much"}.</p>${m.minp ? `<button type="button" class="btn alt" data-a="mdone">Done</button>` : ""}</div>`;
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
    <p>${msg || (settings.sheetMode === "linked" ? "Sign in with the Google account that owns your training sheet." : "Sign in with Google. Next you pick your own training sheet, or start a new one.")}</p>
    ${CFG.clientId ? `<button class="btn full" type="button" data-act="signin">Sign in with Google</button>` : `<div class="msg warn">Setup is not finished: the Google client ID is missing.</div>`}
    <p class="hint">Your training data lives in your own Google account. Gym Nut has no server and keeps no copy. <a href="privacy.html" target="_blank" rel="noopener">Privacy</a></p>
    ${navigator.standalone === false && /iPhone|iPad/.test(navigator.userAgent) ? `<p class="hint">Tip: Share → Add to Home Screen to use it like an app.</p>` : ""}</div>`;
  ageGate();
}
async function refresh(full, maySkip) {
  try {
    await loadAll(maySkip);
    backupSheet(false).catch(() => {});   // SC14: weekly copy, quiet; errors show in Me > App and account
    if (document.activeElement && document.activeElement.matches("input,select,textarea")) return;  // do not re-render under the thumb
    render();
  } catch (e) {
    if (e.code === "auth") { if (!queue.length) signInBanner(); }
    else if (e.code === "noaccess") { if (CV()) { ls.del("gl.cview"); cvMsg("You can no longer open that lifter's sheet. You are back on your own sheet."); return refresh(true); } pickBanner(); }
    else if (e.code === "offline") { if (!D) $("view").innerHTML = `<div class="empty">No signal and nothing saved on this phone yet.</div>`; }
    else { $("banner").innerHTML = `<div class="msg bad">Could not read the sheet: ${esc(e.msg || e.code || (e && e.message) || "")}<br><button type="button" data-act="reload">Try again</button></div>`; $("banner").dataset.kind = "err"; }
    if (full) render();
  }
}
/* ================= SC14: weekly backup copy of the sheet =================
   Once a week, after a good load, the app copies the training sheet into the folder "Gym Nut backups" in the person's
   own Google Drive and keeps the newest 4 copies (older ones go to the Drive bin). With drive.file the app can copy a
   sheet the person picked, and it can see and remove only the copies it made. The 7-day check reads Drive, so two
   phones do not each make a copy. Nothing runs in Practice mode or on a sheet the person only shares. */
const BAK_DAYS = 7, BAK_KEEP = 4, DRV = "https://www.googleapis.com/drive/v3/files";
let bakBusy = false;
const bakStamp = () => (ls.get("gl.bak", {}) || {})[settings.sheetId] || 0;
async function bakList(sid) {
  const q = encodeURIComponent(`appProperties has { key='gn' and value='backup' } and appProperties has { key='src' and value='${sid}' } and trashed=false`);
  const j = await (await gfetch(`${DRV}?q=${q}&orderBy=createdTime desc&pageSize=50&fields=files(id,name,createdTime)`)).json();
  return j.files || [];
}
async function bakFolder() {
  let id = ls.get("gl.bakfolder"); if (id) return id;
  const q = encodeURIComponent("appProperties has { key='gn' and value='bakfolder' } and trashed=false");
  const j = await (await gfetch(`${DRV}?q=${q}&fields=files(id)`)).json();
  id = j.files && j.files[0] && j.files[0].id;
  if (!id) id = (await (await gfetch(`${DRV}?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Gym Nut backups", mimeType: "application/vnd.google-apps.folder", appProperties: { gn: "bakfolder" } }) })).json()).id;
  ls.set("gl.bakfolder", id); return id;
}
// now = true: the person tapped "Back up now" (skips the 7-day check). Resolves "made", "recent", "skip" or throws.
async function backupSheet(now) { if (CV()) return;   // SC19: no backup while a lifter's sheet is open
  const sid = settings.sheetId;
  if (PRACTICE || bakBusy || !sid || ls.get("gl.preview") || !token(20)) return "skip";
  if (!now && Date.now() - bakStamp() < BAK_DAYS * 864e5) return "recent";
  bakBusy = true;
  try {
    const mark = t => { const m = ls.get("gl.bak", {}) || {}; m[sid] = t; ls.set("gl.bak", m); };
    let have = await bakList(sid);
    const last = have[0] ? Date.parse(have[0].createdTime) || 0 : 0;
    if (!now && Date.now() - last < BAK_DAYS * 864e5) { mark(last); return "recent"; }
    let parent; try { parent = await bakFolder(); } catch (e) { ls.del("gl.bakfolder"); throw e; }
    const day = isoDay(new Date());
    const body = { name: `Gym Nut backup ${day}`, parents: [parent], appProperties: { gn: "backup", src: sid, day } };
    let r = await fetch(`${DRV}/${encodeURIComponent(sid)}/copy?fields=id,createdTime`, { method: "POST", headers: { Authorization: "Bearer " + token(20), "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.status === 404 && parent) {   // the saved folder id is gone (deleted by hand): find or make it again once
      ls.del("gl.bakfolder"); body.parents = [await bakFolder()];
      r = await fetch(`${DRV}/${encodeURIComponent(sid)}/copy?fields=id,createdTime`, { method: "POST", headers: { Authorization: "Bearer " + token(20), "Content-Type": "application/json" }, body: JSON.stringify(body) });
    }
    if (r.status === 401) throw { code: "auth" };
    if (!r.ok) throw { code: "http", msg: "Drive copy: HTTP " + r.status };
    mark(Date.now());
    have = await bakList(sid);
    for (const f of have.slice(BAK_KEEP)) await gfetch(`${DRV}/${encodeURIComponent(f.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) }).catch(() => {});
    ls.del("gl.bakErr");
    return "made";
  } catch (e) { ls.set("gl.bakErr", { at: Date.now(), msg: e.msg || e.code || (e && e.message) || "" }); throw e; }
  finally { bakBusy = false; }
}
function bakLine() {
  const t = bakStamp(), err = ls.get("gl.bakErr");
  const when = t ? `The last copy is from ${esc(new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }))}.` : "There is no copy yet.";
  return when + (err && err.at > t ? ` The last try did not work (${esc(err.msg)}).` : "");
}
/* ================= BS6: Google Picker + drive.file =================
   The app asks only for drive.file: it can open the files a person picked in Google's own file window, and the files
   it made. So a person picks their training sheet once (people who joined before this change too), and the app keeps
   that access. The Picker script comes from apis.google.com (allowed in the page's security policy). The key in
   config.js only opens the Picker and only works on lemizalifts.github.io. */
const PICK_APP = (CFG.clientId || "").split("-")[0];   // the Cloud project number is the first part of the client ID
let pickerP = null;
function loadPicker() {
  if (window.google && google.picker) return Promise.resolve();
  if (pickerP) return pickerP;
  pickerP = new Promise((ok, no) => {
    const sc = document.createElement("script"); sc.src = "https://apis.google.com/js/api.js";
    sc.onload = () => window.gapi ? gapi.load("picker", { callback: ok, onerror: no }) : no(new Error("no gapi"));
    sc.onerror = () => { pickerP = null; no(new Error("The Google file window did not load. Check your signal.")); };
    document.head.append(sc);
  });
  return pickerP;
}
// opens Google's file window on spreadsheets; ids = the files to show first. Resolves the picked file id, or "" on cancel.
// opt.convert: an Excel or OpenDocument file is copied as a new Google Sheet and the copy's id is resolved.
async function pickSheet(ids, title, opt = {}) {
  const t = token(60); if (!t) { signIn(false); return ""; }
  if (!CFG.pickerKey) throw new Error("The Google file window is not set up (config.js pickerKey).");
  await loadPicker();
  return new Promise((res, no) => {
    const view = new google.picker.DocsView(google.picker.ViewId.SPREADSHEETS).setMode(google.picker.DocsViewMode.LIST);
    const want = (ids || []).filter(Boolean); if (want.length) view.setFileIds(want.join(","));
    if (opt.shared) view.setOwnedByMe(false);   // SC19: sheets other people shared with you
    new google.picker.PickerBuilder().addView(view).setOAuthToken(t).setDeveloperKey(CFG.pickerKey).setAppId(PICK_APP)
      .setTitle(title || "Pick your training sheet").setCallback(d => {
        if (d.action === google.picker.Action.PICKED) {
          const doc = (d.docs && d.docs[0]) || {};
          // Google's window also lists Excel files, but the Sheets API cannot open them (400 "not supported for this document")
          if (doc.mimeType && doc.mimeType !== GSHEET) {
            if (opt.convert && XL_TYPES.includes(doc.mimeType)) return xlCopy(doc).then(res, no);
            return no(new Error("That file is an Excel file, not a Google Sheet. Pick a Google Sheet here."));
          }
          res(doc.id || "");
        }
        else if (d.action === google.picker.Action.CANCEL) res("");
      }).build().setVisible(true);
  });
}
const GSHEET = "application/vnd.google-apps.spreadsheet";
const XL_TYPES = ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel", "application/vnd.oasis.opendocument.spreadsheet", "text/csv"];
// Drive copies the file and converts it to a Google Sheet. The original file stays as it is. drive.file allows it, because the user picked the file.
async function xlCopy(doc) {
  setupSay("Converting your Excel file to a Google Sheet…");
  const name = String(doc.name || "Training sheet").replace(/\.(xlsx|xlsm|xls|ods|csv)$/i, "") + " (Gym Nut)";
  let r;
  try { r = await gfetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(doc.id) + "/copy?fields=id,mimeType", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: GSHEET }) }); }
  catch (_) { throw new Error("The app could not convert that file. " + XLSX_TIP); }
  const j = await r.json().catch(() => ({}));
  if (!j.id || (j.mimeType && j.mimeType !== GSHEET)) throw new Error("The app could not convert that file. " + XLSX_TIP);
  return j.id;
}
const XLSX_TIP = "You can also do it yourself: open the file in Google Drive or the Google Sheets app, choose File, then Save as Google Sheets, and pick the new copy here.";
const PICK_TIP = "If Google says you do not have access, your browser is blocking Google's sign-in inside this page. In Firefox, tap the shield or lock icon in the address bar and turn off Enhanced Tracking Protection for this site. In Chrome, Edge or Samsung Internet, allow third-party cookies for this site. If you opened the link inside WhatsApp, Instagram or another app, open it in your browser instead.";
function pickBanner(msg) {
  $("banner").dataset.kind = "pick";
  $("banner").innerHTML = `<div class="msg warn">${esc(msg || "Gym Nut now asks for less access to your Google account. Pick your training sheet once, so the app can open it again.")} <button type="button" data-act="repick">Pick my sheet</button><br><span class="pktip">${esc(PICK_TIP)}</span></div>`;
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=repick]"); if (!b) return; ev.stopImmediatePropagation();
  try {
    const id = await pickSheet([settings.sheetId]); if (!id) return;
    if (id !== settings.sheetId) return pickBanner("That is a different sheet. Pick the sheet this app already uses, or sign out to start with another one.");
    $("banner").innerHTML = ""; $("banner").dataset.kind = ""; await flush(); await refresh(true);
  } catch (e) { pickBanner(e.message || "The Google file window did not open."); }
}, true);
function signInBanner() { $("banner").dataset.kind = "auth"; $("banner").innerHTML = `<button type="button" class="authbar" data-act="reauth"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3.5M20.5 12v2.5"/></svg><span>Your Google sign-in ran out. <b>Tap to sign in again.</b></span></button>`; }   // SI5: a slim bar with a key that turns once

/* ================= Trial users: set up their own sheet (first sign-in) =================
   template.json = the owner's sheet with every formula, label, number format, the Library and the starter plan, and none
   of the owner's entries (built by tools/make-template.py). The app adds these tabs inside the user's own sheet and never
   edits the user's tabs; if a tab name is already taken there, it makes a new file instead and reads the user's sheet
   from there. "I don't have one" makes a new file. */
const SERIAL0 = Date.UTC(1899, 11, 30);
function nextMonday(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + (((8 - x.getDay()) % 7) || 7)); return x; }
async function sheetsCall(method, url, body) {
  const t = token(20); if (!t) throw { code: "auth" };
  let r; try { r = await fetch(url, { method, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); } catch (_) { throw { code: "offline" }; }
  if (r.status === 401) { ls.del(AUTH); throw { code: "auth" }; }
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw { code: "http", status: r.status, msg: j?.error?.message || ("HTTP " + r.status) }; }
  return r.json();
}
const SS = "https://sheets.googleapis.com/v4/spreadsheets";
const sheetIdOf = v => (String(v || "").match(/\/d\/([-\w]{25,})/) || String(v || "").match(/^\s*([-\w]{25,})\s*$/) || [])[1] || "";
/* D27 = L2 (Kyle 18 Dec 21:33): while the sheet is set up, the wait screen lists every real step. The current step spins and
   finished steps get a green tick. A step is ticked only after it has finished, so the screen never promises a time. */
let setupSteps = null;
function setupSay(t, retry) {
  const at = setupSteps && !retry ? setupSteps.list.findIndex(x => t.startsWith(x)) : -1;
  if (at >= 0) {
    const note = t.slice(setupSteps.list[at].length).replace(/^[\s·…]+/, ""), ul = $("stList");
    const li = (x, k) => `<li class="${k < at ? "done" : k === at ? "now" : ""}"><i aria-hidden="true"></i><span>${esc(x)}${k === at && note ? ` <small>${esc(note)}</small>` : ""}</span></li>`;
    if (ul) { ul.innerHTML = setupSteps.list.map(li).join(""); return; }   // in place: the spinner keeps turning
    $("tabs").hidden = true; $("top").innerHTML = "";
    $("view").innerHTML = `<div class="splash"><img src="icons/lockup.svg" class="lockup" alt=""><ul class="stlist" id="stList" aria-live="polite">${setupSteps.list.map(li).join("")}</ul></div>`;
    return;
  }
  if (retry) setupSteps = null;
  $("tabs").hidden = true; $("top").innerHTML = "";
  $("view").innerHTML = `<div class="splash"><img src="icons/lockup.svg" class="lockup" alt=""><p>${esc(t)}</p>${retry ? `<button class="btn full" type="button" data-act="setupagain">Try again</button>` : `<div class="spin" aria-hidden="true"></div>`}</div>`;
}
function showSheetSetup(msg) {
  $("tabs").hidden = true; $("top").innerHTML = "";
  $("view").innerHTML = `<div class="splash setup"><img src="icons/lockup.svg" class="lockup" alt="">
    <h1>Your training sheet</h1>
    <p>Pick the Google Sheet or Excel file you track in now. An Excel file is copied as a new Google Sheet first, and the Excel file stays as it is. The app adds its own tabs to the sheet and never changes yours. It can open only the sheets you pick and the ones it makes.</p>
    ${msg ? `<p class="msg warn">${esc(msg)}</p>` : ""}
    <button class="btn full" type="button" data-act="usesheet">Pick my sheet</button>
    <p class="hint pktip">${esc(PICK_TIP)}</p>
    <button class="linkbtn" type="button" data-act="newsheet">I don't have one. Start a new sheet</button></div>`;
}
async function setupSheet(from) {
  try {
    setupSay(from ? "Opening your sheet" : "Making your sheet");
    const tpl = await (await fetch("template.json?v=" + encodeURIComponent(CFG.version || ""))).json();
    const mon = nextMonday(), serial = Math.round((Date.UTC(mon.getFullYear(), mon.getMonth(), mon.getDate()) - SERIAL0) / 864e5);
    const tg = tpl.sheets.find(s => s.properties.title === "Targets");
    for (const d of tg ? tg.data : []) if (d.startRow === 4) (d.rowData[0].values[1 - d.startColumn] || {}).userEnteredValue = { numberValue: serial };   // B5 week 1 start: next Monday
    const names = tpl.sheets.map(s => s.properties.title);
    let target = settings.sheetId, ids = settings.sheetIds;
    if (!target) {
      let have = [];
      if (from) { const m = await sheetsCall("GET", SS + "/" + encodeURIComponent(from) + "?fields=sheets.properties(title,sheetId)"); have = (m.sheets || []).map(s => s.properties.title); }
      if (from && names.every(n => have.includes(n))) { if (setupSteps) setupSteps.list = ["Opening your sheet", "Opening Today"]; settings.sheetId = from; settings.sheetReady = true; settings.sheetFrom = ""; saveSettings(); return "same"; }   // already a Gym Nut sheet: open it as it is
      if (from) setupSay("Adding the app's tabs");
      if (from && !names.some(n => have.includes(n))) {
        const j = await sheetsCall("POST", SS + "/" + encodeURIComponent(from) + ":batchUpdate", { requests: tpl.sheets.map(s => ({ addSheet: { properties: s.properties } })) });
        target = from; ids = j.replies.map(r => r.addSheet.properties.sheetId);
      } else {
        const j = await sheetsCall("POST", SS, { properties: { title: "Gym Nut training log" }, sheets: tpl.sheets.map((s, k) => ({ properties: Object.assign({}, s.properties, { sheetId: k + 1, index: k }) })) });
        target = j.spreadsheetId; ids = tpl.sheets.map((_, k) => k + 1);
      }
      Object.assign(settings, { sheetId: target, sheetIds: ids, sheetReady: false, sheetMode: "own", sheetFrom: from || "" }); saveSettings();
    }
    const reqs = [];
    tpl.sheets.forEach((s, k) => s.data.forEach(d => reqs.push({ updateCells: { start: { sheetId: ids[k], rowIndex: d.startRow, columnIndex: d.startColumn }, rows: d.rowData, fields: "userEnteredValue,userEnteredFormat.numberFormat" } })));
    for (let i = 0; i < reqs.length; i += 250) {
      setupSay(`Adding your plan · ${Math.round(i / reqs.length * 100)}%`);
      await api("POST", ":batchUpdate", { requests: reqs.slice(i, i + 250) });
    }
    settings.sheetReady = true; delete settings.sheetIds; saveSettings();
    return true;
  } catch (e) {
    if (e && e.code === "auth") { signIn(false); return false; }
    if (!settings.sheetId) { showSheetSetup(e && e.status === 404 ? "Could not find that sheet. Check the link, and that you are signed in with the account that owns it." : e && e.code === "offline" ? "No signal. Try again when you are online." : "Could not open that sheet: " + ((e && (e.msg || e.message)) || "error") + "."); return false; }
    setupSay(e && e.code === "offline" ? "No signal. Setup finishes the next time you open the app online." : "Setup stopped: " + ((e && (e.msg || e.message)) || "error") + ".", true);
    return false;
  }
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=usesheet],[data-act=newsheet],[data-act=setupagain]"); if (!b) return; ev.stopImmediatePropagation();
  if (b.dataset.act === "setupagain") return location.reload();
  let from = "";
  if (b.dataset.act === "usesheet") { try { from = await pickSheet(settings.sheetFrom ? [settings.sheetFrom] : [], "", { convert: true }); } catch (e) { return showSheetSetup(e.message); } if (!from) return; settings.sheetFrom = from; saveSettings(); }
  setupSteps = { list: [...(from ? ["Opening your sheet", "Adding the app's tabs"] : ["Making your sheet"]), "Adding your plan", ...(from ? ["Copying your old sets"] : []), "Opening Today"] };
  const done = await setupSheet(from); if (!done) return;
  if (done === "same") ls.set("gl.onboarded", 1);   // their own Gym Nut sheet: a returning user on a new device skips onboarding
  if (from && done !== "same") { setupSay("Copying your old sets…"); try { await loadAll(); } catch (_) {} await importOwnTabs(); }   // no extra step: read their tabs straight away
  setupSay("Opening Today");
  location.reload();
}, true);
/* Trial feedback also goes to the owner's Google Form (config.js feedbackForm), so it reaches them from every user's phone.
   The owner's own phones skip it: their Feedback tab already is the owner's. */
async function formFeedback(row, noName) {
  const F = CFG.feedbackForm; if (!F || !F.id || !Array.isArray(F.entries) || settings.sheetMode !== "own") return true;
  const q = ls.get("gl.formq", []); if (row) q.push(row.concat([noName ? "" : settings.name || ""]));
  while (q.length) {
    const body = new URLSearchParams(); F.entries.forEach((e, k) => { if (e) body.append(e, String(q[0][k] ?? "")); });
    try { await fetch("https://docs.google.com/forms/d/e/" + encodeURIComponent(F.id) + "/formResponse", { method: "POST", mode: "no-cors", body }); q.shift(); }
    catch (_) { ls.set("gl.formq", q); return false; }
  }
  ls.set("gl.formq", []); return true;
}
/* BS55 opt-in error reports (Kyle 17 Dec 22:11 ✅). Off by default. When on, an uncaught error goes to the same Google
   Form as feedback, as Kind "Error report": the message, the first file:line of the stack, the screen and the version.
   No sheet data and no name. The same message is sent once; at most 3 reports a day. */
function errReport(msg, stack) {
  if (settings.errReports !== "1" || PRACTICE) return;
  const day = isoOf(new Date()), st = ls.get("gl.errRep", {}); if (st.day !== day) { st.day = day; st.n = 0; st.seen = []; }
  const m = String(msg || "").slice(0, 200), at = (String(stack || "").match(/(app|sw|pfx|gem|comp|rules|exercises|standards|facts)\.js[^\s)]*:\d+(:\d+)?/) || [""])[0];
  if (!m || st.n >= 3 || st.seen.includes(m)) return; st.n++; st.seen.push(m); ls.set("gl.errRep", st);
  formFeedback([isoOf(new Date()) + " " + new Date().toTimeString().slice(0, 5), CFG.version || "", route, "Error report", m + (at ? " (at " + at + ")" : "")], true).catch(() => {});
}
window.addEventListener("error", e => errReport(e.message, e.error && e.error.stack));
window.addEventListener("unhandledrejection", e => { const r = e.reason; if (r && typeof r === "object" && r.code) return;   // the app's own {code} errors (offline, auth) are not bugs
  errReport(r && r.message || String(r), r && r.stack); });
/* Spotify removed (Kyle 18 Dec 12:23: the app must not touch the music he picks for a set). Clears what the old
   hype-tracks feature kept on the phone, once. */
function dropSpotify() {
  for (const k of ["gl.sp", "gl.hype", "gl.hypeseen", "gl.spsync", "gl.spafter", "gl.settimes"]) if (localStorage.getItem(k) != null) ls.del(k);
  if (settings && "spotifyId" in settings) { delete settings.spotifyId; saveSettings(); }
}
async function boot() {
  loadSwitches();
  dropSpotify();
  if (!D && !CV() && localStorage.getItem("gl.cacheIdb")) D = await bigGet();   // SC16: the copy lives in IndexedDB
  applyTheme(); previewBar();
  handleRedirect();
  // boot() starts before the end of this file is read; this wait lets every later const (stepGoal and others) exist
  // before the first render. The old Spotify sign-in check did this wait by chance, so keep it when that went.
  await Promise.resolve();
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
  if (!settings.sheetId || settings.sheetReady === false) { if (!token()) return showSignIn(); return showSheetSetup(); }
  $("tabs").hidden = false;
  digest(); go(); restRestore();
  if (!ls.get("gl.onboarded")) showOnboarding(); else ageGate();
  if (token()) { fetchEmail(); await flush(); await refresh(false, true); sendFeedback(); formFeedback(); }
  else signInBanner();
  if (Date.now() - ls.get("gl.quick", 0) < 120000) { quickLog(); render(); }
}
/* ================= Plan writer + plan import from the user's own sheet =================
   writePlan(plan) puts any plan in the app's own layout: Program (one row per exercise slot, rows 5-45), Log (one row
   per week x slot, rows 5-398, sets fixed per week as the plan says) and Daily F (which session falls on each date).
   plan = { weeks: [{ w, deload, sessions: [{ code, name, day?, ex: [{ name, group?, sets, reps, rir, rest? }] }] }] }
   (the block builder's pbBuild output, or a plan read from the user's own tabs). Sessions go to weekdays: a session
   named after a weekday keeps it, the rest spread over the week. Refuses when sets are already logged in this block. */
const PLAN_MAXROWS = 41, LOG_ROWS = 394, WDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"];
const SPREAD = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
const GROUP_RE = [["Chest", /bench|chest|pec|fly|flye|dip|push.?up|incline|decline/i], ["Quads", /squat|leg press|lunge|leg ext|hack|split|step.?up|sissy/i],
  ["Back", /row|pulldown|pull.?up|chin|lat\b|lats|pullover|t-bar/i], ["Hamstrings", /rdl|romanian|deadlift|leg curl|ham|good morning|nordic/i], ["Glutes", /hip thrust|glute|kickback|abduct/i],
  ["Shoulders", /shoulder|overhead press|ohp|military|lateral|delt|face pull|upright|arnold/i], ["Biceps", /curl|bicep/i], ["Triceps", /tricep|pushdown|skull|extension|jm press|close.?grip/i],
  ["Calves", /calf|calves/i], ["Abs", /crunch|\bab\b|abs|plank|leg raise|core|sit.?up/i]];
const guessGroup = n => { const s = String(n); if (/leg curl/i.test(s)) return "Hamstrings"; if (/leg ext/i.test(s)) return "Quads"; return (GROUP_RE.find(([, re]) => re.test(s)) || ["Other"])[0]; };
const STAGE_G = { Chest: 1, Quads: 2, Back: 3 };
function planDays(sessions) {   // -> weekday number (1 = Mon) per session; with their own week: session order
  const to = trainOrder(); if (to) return sessions.map((_, i) => Math.min(i, to.length - 1) + 1);
  const named = sessions.map(s => { const m = String(s.day || s.name || "").toLowerCase().match(/\b(mon|tue|wed|thu|fri|sat)/); return m ? WDAYS.indexOf(m[1]) + 1 : 0; });
  if (named.every(Boolean) && new Set(named).size === named.length) return named;
  return SPREAD[Math.min(6, sessions.length)];
}
function planCheck(plan, force) {
  const warn = [], base = plan.weeks[0]; if (!base) return { err: "The plan has no weeks." };
  if (base.sessions.length > 6) return { err: "The app runs up to 6 sessions a week, with one rest day. This plan has " + base.sessions.length + "." };
  const slots = base.sessions.reduce((a, s) => a + s.ex.length, 0); if (!slots) return { err: "The plan has no exercises." };
  if (slots > PLAN_MAXROWS) return { err: `The app holds up to ${PLAN_MAXROWS} exercises a week. This plan has ${slots}.` };
  let weeks = plan.weeks.length; if (weeks * slots > LOG_ROWS) { weeks = Math.floor(LOG_ROWS / slots); warn.push(`Only the first ${weeks} weeks fit.`); }
  if (!force && rows.some(x => x.week > 0 && loggedSets(x))) return { err: "You have already logged sets in this block. Finish it first; a new plan starts a new block." };
  return { warn, weeks, slots };
}
async function writePlan(plan, opt) {   // opt (Start next block): force = sets are logged, extra = more ranges for the same write, done() = called when the write is in
  opt = opt || {}; const chk = planCheck(plan, opt.force); if (chk.err) throw { code: "plan", msg: chk.err };
  const base = plan.weeks[0], days = planDays(base.sessions), lib = libList();
  const slots = []; base.sessions.forEach((s, si) => s.ex.forEach((x, xi) => slots.push({ si, xi, s, x, code: "D" + days[si] })));
  const order = slots.slice().sort((a, b) => days[a.si] - days[b.si] || a.xi - b.xi);
  const at = w => plan.weeks[Math.min(plan.weeks.length, w) - 1];
  const setsAt = (w, sl) => { const s = at(w).sessions[sl.si], x = s && s.ex[sl.xi]; return x ? x.sets : sl.x.sets; };
  const lastW = plan.weeks.length, dl = plan.weeks[lastW - 1].deload ? lastW : 0;
  const prog = [], log = [], logX = [];
  order.forEach((sl, k) => {
    const x = sl.x, plain = stripTags(x.name), g = x.group || guessGroup(x.name), e = lib.find(v => v.name === plain) || lib.find(v => v.name === libMatch(plain));
    const cred = e ? e.cred.slice(0, 19) : Array.from({ length: 19 }, (_, c) => (PB_GROUPS[g] || []).includes(c) ? 1 : "");
    prog.push([sl.code, wdName(sl.code), k === 0 || order[k - 1].code !== sl.code ? sl.s.name : "", x.name, "", "", setsAt(1, sl), setsAt(3, sl), setsAt(5, sl), setsAt(7, sl), dl ? setsAt(dl, sl) : Math.max(1, Math.ceil(x.sets / 2)),
      String(x.reps), String(x.rir ?? ""), x.rest || "", "", "", plain, g, "", "", ...cred.map(v => v === 0 ? "" : v)]);
  });
  for (let w = 1; w <= chk.weeks; w++) order.forEach((sl, k) => {
    const s = at(w).sessions[sl.si], x = (s && s.ex[sl.xi]) || sl.x;
    log.push([w, sl.code, x.name, x.sets, String(x.reps), String(x.rir ?? "")]); logX.push([stripTags(x.name), k + 1, STAGE_G[x.group || guessGroup(x.name)] || 4]);
  });
  while (prog.length < PLAN_MAXROWS) prog.push(Array(39).fill(""));
  while (log.length < LOG_ROWS) { log.push(Array(6).fill("")); logX.push(Array(3).fill("")); }
  const used = new Set(order.map(sl => sl.code));
  const daily = (D.daily || []).map((_, i) => { if (i < 4) return ["Rest"]; const q = planFor(dateForIndex(i)); return [q && q.week > 0 && used.has(q.code) ? q.code : "Rest"]; });
  await api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data: [...(opt.extra || []),
    { range: "Program!A5:AM45", values: prog }, { range: "Log!A5:F398", values: log }, { range: "Log!AA5:AC398", values: logX }, { range: `Daily!F6:F${5 + daily.length}`, values: daily }] });
  if (opt.done) opt.done();
  await loadAll();
  return chk.warn;
}
/* read the plan tabs found by "Read my own tabs" (settings.planTabs, columns from settings.colMap) */
async function readPlanTabs() {
  const src = settings.sheetFrom || settings.sheetId, tabs = settings.planTabs || [];
  if (!tabs.length) return null;
  const j = await sheetsCall("GET", SS + "/" + encodeURIComponent(src) + "/values:batchGet?" + tabs.map(t => "ranges=" + encodeURIComponent(`'${t.replace(/'/g, "''")}'!A1:Z400`)).join("&") + "&valueRenderOption=FORMATTED_VALUE");
  const sessions = [];
  (j.valueRanges || []).forEach((vr, k) => {
    const v = vr.values || [], map = (settings.colMap || {})[tabs[k]] || {};
    let hi = -1; for (let r = 0; r < Math.min(15, v.length); r++) if ((v[r] || []).some(h => map[String(h || "").trim()] === "ex")) { hi = r; break; }
    if (hi < 0) return;
    const H = v[hi].map((h, c) => String(h || "").trim() || "Column " + colName(c)), ci = f => H.findIndex(h => map[h] === f);
    const cEx = ci("ex"), cWo = ci("wo"), cSet = ci("set"), cReps = ci("reps"), cRir = ci("rir"), cRpe = ci("rpe");
    let cur = null;
    for (const r of v.slice(hi + 1)) {
      const name = String(r[cEx] ?? "").trim(), wo = cWo >= 0 ? String(r[cWo] ?? "").trim() : "";
      if (wo || !cur) { const label = wo || tabs[k]; cur = sessions.find(s => s.name === label && s.tab === tabs[k]) || (sessions.push({ name: label, tab: tabs[k], ex: [] }), sessions[sessions.length - 1]); }
      if (!name || map[name] === "ex") continue;
      let sets = num(r[cSet]), reps = cReps >= 0 ? String(r[cReps] ?? "").trim() : "";
      const sx = reps.match(/^(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)$/i); if (sx && !sets) { sets = +sx[1]; reps = sx[2]; }
      const rpe = cRpe >= 0 ? num(r[cRpe]) : null, rir = cRir >= 0 ? String(r[cRir] ?? "").trim() : rpe != null ? String(Math.max(0, Math.round(10 - rpe))) : "";
      cur.ex.push({ name, sets: Math.max(1, Math.min(10, Math.round(sets || 3))), reps: reps || "8-12", rir: rir || "1-2", group: guessGroup(name) });
    }
  });
  const ses = sessions.filter(s => s.ex.length);
  if (!ses.length) return null;
  return { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: ses })) };
}
let imp = null;   // { plan, msg }
function viewImport() {
  const own = settings.sheetMode === "own";
  if (!imp && own && (settings.planTabs || []).length) { imp = { msg: "Reading your plan…" }; readPlanTabs().then(p => { imp = { plan: p, msg: p ? "" : "No exercises found in your plan tabs." }; if (route === "plan" && subRoute === "import") render(); }).catch(e => { imp = { msg: "Could not read your sheet: " + (e.msg || e.code || "error") }; render(); }); }
  const p = imp && imp.plan, chk = p ? planCheck(p) : null;
  if (imp && imp.src) return `<section class="card"><h2>Your plan from ${esc(imp.src)}</h2><p class="sub">Made from your last 4 weeks: each workout, its exercises in your usual order, and your usual sets and reps. The same every week. You can change anything later in Plan.</p></section>` + impPreview(p, chk);
  return `<section class="card"><h2>Bring in your own plan</h2>
    ${!own ? `<p class="sub">This works for people who set up the app with their own Google Sheet. You can also build a plan in Build.</p>` :
      !(settings.planTabs || []).length ? `<p class="sub">No plan tabs found yet. A plan tab has an Exercise column (and usually Day, Sets and Reps). Read your sheet again after you add one.</p>` :
      `<p class="sub">From your tab${settings.planTabs.length > 1 ? "s" : ""}: ${esc(settings.planTabs.join(", "))}. Same sets every week; change anything later in Plan.</p>`}
    ${own ? `<button type="button" class="btn alt full" data-act="impscan">Read my sheet again</button>` : ""}
    ${imp && imp.msg ? `<p class="fx">${esc(imp.msg)}</p>` : ""}</section>
    ${impPreview(p, chk)}`;
}
const impPreview = (p, chk) => p ? `${p.weeks[0].sessions.map((s, si) => `<section class="card"><h3>${esc(wdName("D" + planDays(p.weeks[0].sessions)[si]))} · ${esc(s.name)}</h3><div class="plist">${s.ex.map(x => `<div><b>${esc(x.name)}</b><span>${x.sets} × ${esc(x.reps)} · RIR ${esc(x.rir)}</span></div>`).join("")}</div></section>`).join("")}
      <section class="card">${chk.err ? `<p class="msg warn">${esc(chk.err)}</p>` : `<button type="button" class="btn full" data-act="impuse">Use this plan</button>`}<div class="fx" id="impmsg"></div></section>`  : "";
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-act=impscan],[data-act=impuse],[data-act=pbuse]"); if (!b) return; ev.stopImmediatePropagation();
  if (b.dataset.act === "impscan") { imp = { msg: "Reading your sheet…" }; render(); await importOwnTabs(); imp = null; return render(); }
  const plan = b.dataset.act === "pbuse" ? pb && pb.plan : imp && imp.plan, out = $(b.dataset.act === "pbuse" ? "pbmsg" : "impmsg"); if (!plan) return;
  b.disabled = true; b.textContent = "Saving…";
  try { const warn = await writePlan(plan); haptic && haptic("ok"); out.textContent = "Your plan is set. " + (warn || []).join(" "); b.textContent = "Saved ✓"; setTimeout(() => { imp = null; location.hash = "#plan/week"; }, 900); }
  catch (e) { out.textContent = e.msg || ("Could not save: " + (e.code || "error")); b.disabled = false; b.textContent = "Try again"; }
}, true);
/* ================= Block builder (roadmap 27 + 28) =================
   Builds a multi-week hypertrophy block from a few answers, with the same rules as the plan
   (gym bible): weekly sets per muscle by training age, priority muscles 3x a week, at most 11
   fractional sets per muscle per session, compounds at RIR 1-2 and isolation at 0-1, week 1 at
   RIR 2 for calibration, sets ramp to the peak, last week = deload (half the sets, same loads,
   RIR 3-4). Exercises come from the Library, filtered by equipment, injuries and "never suggest".
   Shares the app's globals (classic scripts share one global scope). */
const PB_GROUPS = {   // group -> Library muscle indexes that count as direct work
  Chest: [0, 1], Back: [11, 12], Quads: [2, 3], Hamstrings: [4], Glutes: [6], Shoulders: [9, 10],
  Biceps: [14], Triceps: [15, 16], Calves: [7, 23], Abs: [18]
};
const PB_PRI = [["Chest", ["Chest"]], ["Back", ["Back"]], ["Quads", ["Quads"]], ["Shoulders", ["Shoulders"]], ["Arms", ["Biceps", "Triceps"]], ["Hamstrings + glutes", ["Hamstrings", "Glutes"]], ["Calves", ["Calves"]]];
const PB_VOL = { new: { pri: 12, grow: 9, low: 4 }, int: { pri: 18, grow: 12, low: 5 }, adv: { pri: 24, grow: 14, low: 5 } };   // weekly fractional sets at the peak
const PB_LOW = ["Calves", "Abs"];   // low volume unless picked as a priority
const PB_SPLITS = {
  1: [["Full body", ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Glutes", "Biceps", "Triceps", "Calves", "Abs"]]],
  2: [["Full body A", ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Biceps", "Calves"]], ["Full body B", ["Back", "Chest", "Glutes", "Quads", "Shoulders", "Triceps", "Abs"]]],
  3: [["Full body A", ["Chest", "Back", "Quads", "Shoulders", "Biceps", "Calves"]], ["Full body B", ["Back", "Hamstrings", "Chest", "Triceps", "Shoulders", "Abs"]], ["Full body C", ["Quads", "Glutes", "Chest", "Back", "Shoulders", "Biceps", "Triceps"]]],
  4: [["Upper 1", ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]], ["Lower 1", ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"]], ["Upper 2", ["Back", "Chest", "Shoulders", "Triceps", "Biceps"]], ["Lower 2", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]]],
  5: [["Upper", ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]], ["Lower", ["Quads", "Hamstrings", "Glutes", "Calves"]], ["Push", ["Chest", "Shoulders", "Triceps"]], ["Pull", ["Back", "Biceps", "Shoulders"]], ["Legs", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]]],
  6: [["Push 1", ["Chest", "Shoulders", "Triceps"]], ["Pull 1", ["Back", "Biceps", "Shoulders"]], ["Legs 1", ["Quads", "Hamstrings", "Glutes", "Calves"]], ["Push 2", ["Chest", "Shoulders", "Triceps", "Abs"]], ["Pull 2", ["Back", "Biceps", "Shoulders"]], ["Legs 2", ["Hamstrings", "Quads", "Glutes", "Calves", "Abs"]]]
};
/* existing issues (settings.issues): exercises that load that area are left out of a new block, and flagged in Train
   with a swap hint when they are already in the plan, so an issue that starts mid-block can still be worked around */
const ISSUES = [["neck", "Neck"], ["collarbone", "Collarbone"], ["shoulder", "Shoulder"], ["arm", "Upper arm"], ["elbow", "Elbow"], ["wrist", "Wrist or forearm"], ["fingers", "Fingers or grip"], ["back", "Lower back"], ["hip", "Hip"], ["knee", "Knee"], ["ankle", "Ankle"], ["toes", "Toes or feet"]];
/* second step per area: what kind of issue. Only "pain" leaves lifts out of a new block (as before); a past surgery or
   fracture and an asymmetry keep the lifts but change the hint on the card. No type saved (older phones) = pain. */
const ISSUE_TYPES = [["pain", "Active pain"], ["past", "Past surgery or fracture"], ["asym", "Asymmetry or stiff"], ["other", "Other"]];
/* 1.36.0: an area can have several kinds at once (e.g. active pain from stiffness = pain + asym). settings.issueType[area]
   is a list (older phones saved one kind as text: read as a list of one). "Other" kind and "Other" area each have a note. */
const issueKinds = k => { const v = (settings.issueType || {})[k]; return Array.isArray(v) ? v : [v || "pain"]; };
const issueType = k => issueKinds(k)[0];
const painIssues = list => (list || []).filter(k => issueKinds(k).includes("pain"));
const issOther = () => Object.assign({ type: settings.issueNote && !/collarbone/i.test(settings.issueNote) ? settings.issueNote : "", where: "" }, settings.issueOther || {});
let issSel = new Set();   // kinds picked above "Where?" (select all that apply); empty = Where stays hidden
function issuesHTML() {
  const on = settings.issues || [], oth = issOther(), sel = [...issSel];
  const nm = k => k === "other" ? (oth.where || "Other") : (ISSUES.find(i => i[0] === k) || [, k])[1];
  const kn = k => ISSUE_TYPES.filter(([t]) => issueKinds(k).includes(t)).map(([t, tl]) => t === "other" && oth.type ? oth.type : tl).join(", ");
  const has = v => on.includes(v) && sel.every(t => issueKinds(v).includes(t));
  return `<div class="pq">What kind of issue? <span class="sub">Select all that apply.</span></div>
    <div class="chips issT">${ISSUE_TYPES.map(([t, tl]) => `<button type="button" data-act="issuepick" data-t="${t}" class="${issSel.has(t) ? "on" : ""}" aria-pressed="${issSel.has(t)}">${tl}</button>`).join("")}</div>
    ${issSel.has("other") ? `<input type="text" class="txt issnote" data-act="issueother" data-k="type" value="${esc(oth.type)}" placeholder="What is it? e.g. Pacemaker" maxlength="80" aria-label="Other issue">` : ""}
    ${sel.length ? `<div class="pq">Where? <span class="sub">Tap each area. Tap again to take it off.</span></div>
    <div class="chips">${[...ISSUES, ["other", "Other"]].map(([v, l]) => `<button type="button" data-act="issuearea" data-v="${v}" class="${has(v) ? "on" : ""}" aria-pressed="${has(v)}">${l}</button>`).join("")}</div>
    ${on.includes("other") || has("other") ? `<input type="text" class="txt issnote" data-act="issueother" data-k="where" value="${esc(oth.where)}" placeholder="Where? e.g. Heart" maxlength="60" aria-label="Other area">` : ""}`
    : `<p class="hint">Pick a kind first, then where.</p>`}
    ${on.length ? `<div class="isslist">${on.map(v => `<div class="issrow"><span><b>${esc(nm(v))}</b> ${esc(kn(v))}</span><button type="button" class="iconbtn" data-act="issuedel" data-v="${v}" aria-label="Remove ${esc(nm(v))}">✕</button></div>`).join("")}</div>` : ""}`;
}
const PB_INJ = { shoulder: /overhead|military|dip|upright row|behind/i, back: /romanian|\bRDL\b|deadlift|bent[- ]over|barbell row|good morning|t-bar/i, knee: /lunge|split|step-up|sissy|jump/i, elbow: /skull|french|overhead.*extension|close[- ]grip/i,
  neck: /shrug|upright row|behind[- ]the[- ]neck|military|neck/i, wrist: /barbell curl|skull|front squat|push-up|\bdip|preacher|wrist/i, fingers: /deadlift|romanian|\bRDL\b|shrug|farmer|pull-?up|chin-?up|hang/i,
  hip: /sumo|adduct|lunge|split|bulgarian|deep squat|step-up/i, ankle: /jump|lunge|split|step-up|sissy|standing calf/i, toes: /standing calf|calf raise|lunge|split|jump|sissy|step-up/i,
  collarbone: /bench|\bdip|push-up|overhead|military|barbell (?:incline|decline)/i, arm: /curl|skull|french|overhead.*extension|close[- ]grip|\bdip/i };
const issueHits = n => (settings.issues || []).filter(k => PB_INJ[k] && PB_INJ[k].test(n));
function issueHint(n) {
  const h = issueHits(n); if (!h.length) return "";
  const nm = k => (ISSUES.find(i => i[0] === k) || [, k])[1].toLowerCase(), by = t => h.filter(k => issueKinds(k).includes(t)).map(nm).join(" and ");
  return [by("pain") && `Loads your ${by("pain")}. If it hurts, use Swap below.`,
    by("past") && `Loads your ${by("past")} (past surgery or fracture). Warm it up well and add load in small steps. Stop if it hurts.`,
    by("asym") && `Loads your ${by("asym")} (asymmetry or limited mobility). Use the range you own without pain; a one-side version lets the weaker side set the reps.`,
    by("other") && `Loads your ${by("other")}${issOther().type ? " (" + issOther().type + ")" : ""}. Go by what your doctor or physio told you.`].filter(Boolean).map(t => `<div class="issuehint">${t}</div>`).join("");
}
let pb = null;
function pbDefaults() { const o = Object.assign({ exp: "adv", days: 6, mins: 75, kit: "full", pri: ["Chest", "Back", "Quads"], inj: [], weeks: 9 }, ls.get("gl.pb", {})); if (settings.issues) o.inj = settings.issues.slice(); o.days = Math.max(1, Math.min(6, o.days)); return o; }
function pbGcred(cred, g) { return Math.max(...PB_GROUPS[g].map(k => cred[k] || 0)); }
function pbBuild(o) {
  const lib = libList(), avoid = new Set(settings.avoid || []), warn = [];
  const priG = new Set(PB_PRI.filter(([l]) => o.pri.includes(l)).flatMap(([, g]) => g));
  const vol = PB_VOL[o.exp];
  const peak = Object.fromEntries(Object.keys(PB_GROUPS).map(g => [g, priG.has(g) ? vol.pri : PB_LOW.includes(g) ? vol.low : vol.grow]));
  // sessions; priority groups to 3x a week where the split has them only 2x
  const ses = PB_SPLITS[o.days].map(([n, gs]) => ({ name: n, groups: gs.slice() }));
  for (const g of priG) {
    let f = ses.filter(s => s.groups.includes(g)).length;
    if (o.days >= 4) while (f < 3) {
      const cand = ses.filter(s => !s.groups.includes(g)).sort((a, b) => a.groups.length - b.groups.length)[0]; if (!cand) break;
      cand.groups.unshift(g); f++;
    }
  }
  ses.forEach(s => s.groups.sort((a, b) => (priG.has(b) ? 1 : 0) - (priG.has(a) ? 1 : 0)));
  // exercise pool per group, best direct credit first, compounds first for big groups
  const ok = e => kitHas(o.kit, eqOf(e.name)) && !avoid.has(e.name) && !painIssues(o.inj).some(k => PB_INJ[k] && PB_INJ[k].test(e.name));
  // compound = real work for 2+ muscle groups, led by a big one (a rear delt fly that touches the upper back stays isolation)
  const mainG = e => Object.keys(PB_GROUPS).reduce((m, g) => pbGcred(e.cred, g) > pbGcred(e.cred, m) ? g : m, "Abs");
  const isComp = e => Object.keys(PB_GROUPS).filter(g => pbGcred(e.cred, g) >= 0.5).length >= 2 && ["Chest", "Back", "Quads", "Hamstrings", "Glutes"].includes(mainG(e));
  const stab = e => ({ machine: 0, cable: 0, bar: 1, db: 2, bw: 3 })[eqOf(e.name)] ?? 1;   // plan: stable machines and cables first
  const pool = Object.fromEntries(Object.keys(PB_GROUPS).map(g => [g, lib.filter(e => ok(e) && pbGcred(e.cred, g) >= 1).sort((a, b) => (isComp(b) - isComp(a)) || (stab(a) - stab(b)) || (b.cred.reduce((x, y) => x + y, 0) - a.cred.reduce((x, y) => x + y, 0)))]));
  Object.entries(pool).forEach(([g, p]) => { if (!p.length && peak[g] > 0) warn.push(`No ${g.toLowerCase()} exercise in your Library fits this equipment. Add one in Plan › Library.`); });
  // allocate peak-week sets, big groups first; each group only gets what its earlier compounds have not already given it
  // (indirect work counts at its Library credit, so squats feed glutes and rows feed biceps); max 4 sets an exercise, 11 a group a session
  const patt = n => n.toLowerCase().replace(/\b(db|dumbbell|barbell|cable|machine|one-arm|single-leg|seated|standing)\b/g, "").replace(/\(.*?\)|[^a-z]/g, "");   // same movement, other tool
  const uses = {};   // the best exercises repeat (plan: anchors stay the same all block), at most twice a week each
  const pick = (g, s) => { for (const e of pool[g]) { if ((uses[e.name] || 0) >= 2 || s.ex.some(x => x.name === e.name || patt(x.name) === patt(e.name))) continue; uses[e.name] = (uses[e.name] || 0) + 1; return e; } return null; };
  const credOf = (g, list) => list.reduce((a, x) => a + x.peak * pbGcred(x.cred, g), 0);
  const all = () => ses.flatMap(s => s.ex);
  ses.forEach(s => s.ex = []);
  const ORDER = ["Chest", "Back", "Quads", "Hamstrings", "Glutes", "Shoulders", "Triceps", "Biceps", "Calves", "Abs"].sort((a, b) => priG.has(b) - priG.has(a));
  for (const g of ORDER) {
    const sg = ses.filter(s => s.groups.includes(g)); if (!sg.length || !pool[g].length) continue;
    const need = Math.round(peak[g] - credOf(g, all())); if (need < 2) continue;
    const nS = Math.max(1, Math.min(sg.length, Math.floor(need / 2)));
    sg.slice(0, nS).forEach((s, i) => {
      const sets = Math.min(11, Math.max(2, Math.round(need / nS + (i < need % nS ? 0.5 : 0)) - Math.floor(credOf(g, s.ex))));
      if (sets < 2) return;
      const nEx = Math.ceil(sets / 4);
      for (let k = 0; k < nEx; k++) { const e = pick(g, s); if (!e) break; s.ex.push({ name: e.name, group: g, comp: isComp(e), cred: e.cred, peak: Math.floor(sets / nEx) + (k < sets % nEx ? 1 : 0) }); }
    });
  }
  const fract = () => { const t = {}; Object.keys(PB_GROUPS).forEach(g => t[g] = credOf(g, all())); return t; };
  let tot = fract();
  // order: priority first, then compounds before isolation; reps, RIR and rest from the plan rules
  const strong = goalMode() === "strength";   // goal rule: heavier compounds, longer rests (see goalMode)
  ses.forEach((s, si) => {
    const rank = x => (x.comp ? 0 : 2) + (priG.has(x.group) ? 0 : 1);   // priority compounds, other compounds, priority isolation, the rest
    s.ex.sort((a, b) => rank(a) - rank(b));
    s.code = "B" + (si + 1);
    s.ex.forEach((x, k) => {
      const first = k === 0 && x.comp, low = PB_LOW.includes(x.group);
      x.reps = x.comp ? (strong ? "5-8" : first ? "6-10" : "8-12") : low ? "12-20" : "10-15";
      x.rir = x.comp ? (/romanian|\bRDL\b|deadlift/i.test(x.name) ? "2" : "1-2") : "0-1";
      x.rest = strong && x.comp ? (first ? "3 min" : "2.5 min") : first ? "2.5 min" : x.comp ? "2 min" : "90 s";
    });
    // time cap at the peak: trim the last isolation sets (never below 2), then report
    const est = () => 8 + s.ex.reduce((a, x) => a + x.peak * (restSec(x.rest) / 60 + 0.75), 0);
    let guard = 60; while (est() > o.mins && guard-- > 0) { const c = s.ex.slice().reverse().find(x => !x.comp && x.peak > 2) || s.ex.slice().reverse().find(x => x.peak > 2); if (!c) break; c.peak--; }
    s.mins = Math.round(est()); if (s.mins > o.mins + 5) warn.push(`${s.name} needs about ${s.mins} min at the peak. Add a day or pick fewer priorities.`);
  });
  tot = fract();
  Object.keys(PB_GROUPS).forEach(g => { if (tot[g] > peak[g] * 1.3 && !all().some(x => x.group === g)) warn.push(`${g} get about ${Math.round(tot[g])} sets a week from compound lifts alone (target ${peak[g]}), so no direct ${g.toLowerCase()} work is added.`); });
  // weeks: start at 65% of the peak, reach it the week before the deload; week 1 at RIR 2 (calibration); last week deload
  const W = o.weeks, weeks = [];
  for (let w = 1; w <= W; w++) {
    const deload = w === W, f = deload ? 0.5 : W <= 2 ? 1 : 0.65 + 0.35 * Math.min(1, (w - 1) / Math.max(1, W - 2));
    weeks.push({ w, deload, sessions: ses.map(s => ({ code: s.code, name: s.name, ex: s.ex.map(x => ({ name: x.name, group: x.group, sets: Math.max(deload ? 1 : 2, Math.round(x.peak * f)), reps: x.reps, rir: deload ? "3-4" : w === 1 ? "2" : x.rir, rest: x.rest, comp: x.comp })) })) });
  }
  return { o, ses, weeks, tot, peak, priG: [...priG], warn };
}
function pbWeekly(plan, w) { const t = {}; Object.keys(PB_GROUPS).forEach(g => t[g] = 0); plan.weeks[w - 1].sessions.forEach(s => s.ex.forEach(x => { const e = libList().find(v => v.name === x.name); Object.keys(PB_GROUPS).forEach(g => t[g] += x.sets * (e ? pbGcred(e.cred, g) : (x.group === g ? 1 : 0))); })); return t; }
function viewBuilder() {
  if (!pb) pb = { o: pbDefaults(), plan: null };
  const o = pb.o, ch = (key, opts, multi, cols) => `<div class="chips ${multi ? "" : "eq"}" ${multi ? "" : `style="--n:${cols || opts.length}"`} data-pb="${key}" ${multi ? 'data-multi="1"' : ""}>${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${(multi ? o[key].includes(v) : String(o[key]) === String(v)) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  let h = `<section class="card"><h2>Build a new block</h2><p class="sub">Answers in, a full block out: weekly sets per muscle, exercises from your Library, a ramp to the peak and a deload. Same rules as your current plan.</p>
    <div class="pbq"><label>Training age</label>${ch("exp", [["new", "Under 1 yr"], ["int", "1–3 yrs"], ["adv", "3+ yrs"]])}</div>
    <div class="pbq"><label>Days a week</label>${ch("days", [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]])}</div>
    <div class="pbq"><label>Minutes a session</label>${ch("mins", [[45, "45"], [60, "60"], [75, "75"], [90, "90"]])}</div>
    <div class="pbq"><label>Equipment</label>${ch("kit", Object.entries(KITS), false, 2)}</div>
    <div class="pbq"><label>Priority muscles <span class="u">up to 3</span></label>${ch("pri", PB_PRI.map(([l]) => [l, l]), true)}</div>
    <div class="pbq"><label>Any existing issues? <span class="u">Pick the kind of issue, then where. Active pain: the block leaves out lifts that load it. Change it any time in You.</span></label>${issuesHTML()}</div>
    <div class="pbq"><label>Block length <span class="u">weeks, deload included</span></label>${ch("weeks", [[6, "6"], [8, "8"], [9, "9"], [12, "12"]])}</div>
    <button type="button" class="btn full pbgo" data-act="pbbuild">Build the block</button></section>`;
  h += nbCard() + sharePlanCard();
  const p = pb.plan;
  if (p) {
    const w1 = pbWeekly(p, 1), wp = pbWeekly(p, Math.max(1, p.weeks.length - 1)), wd = pbWeekly(p, p.weeks.length);
    const gm = goalMode();
    h += `${gm ? `<section class="card" id="pbgoal"><h2>Your goal</h2><p class="sub">${gm === "strength" ? "Get stronger is your first goal, so compound lifts are at 5–8 reps with 2.5–3 min rest. Heavy loads build strength best. Accessory lifts keep the muscle-building ranges." : "Lose fat leads your goals. The plan keeps its sets and effort; in the Sunday review the coach will hold sets, not add them, while you are in a deficit. Your loads still go up when your reps allow."}</p></section>` : ""}${p.warn.length ? `<section class="card warnc">${p.warn.map(t => `<p>${esc(t)}</p>`).join("")}</section>` : ""}
      <section class="card"><h2>Weekly sets per muscle</h2><p class="sub">Fractional sets (indirect work counts half). Week 1 → peak → deload.</p><div class="pbvol">${Object.keys(PB_GROUPS).map(g => `<div class="${p.priG.includes(g) ? "pri" : ""}"><b>${g}</b><span>${Math.round(w1[g])} → ${Math.round(wp[g])} → ${Math.round(wd[g])}</span></div>`).join("")}</div></section>
      <section class="card"><h2>Sessions</h2><p class="sub">Sets shown as week 1 → peak. Week 1 is at RIR 2 to find your loads.</p>${p.ses.map((s, si) => `<details class="pbs"><summary><b>${esc(s.code)} · ${esc(s.name)}</b><span>${s.ex.length} exercises · ~${s.mins} min</span></summary><div class="plist">${s.ex.map((x, k) => `<div class="pbx"><b>${esc(nice(x.name))}</b><span>${p.weeks[0].sessions[si].ex[k].sets}→${x.peak} × ${esc(x.reps)} · RIR ${esc(x.rir)} · ${esc(x.rest)}</span></div>`).join("")}</div></details>`).join("")}</section>
      <section class="card"><h2>Use it</h2><p class="sub">${settings.sheetMode === "own" ? "Use as my plan replaces your current plan now. " : ""}Save to my sheet writes the whole block, week by week, to a \"Next block\" tab. It does not touch your current plan. When this block is finished, \"Start the next block\" on this page puts that tab in place.</p>
      ${settings.sheetMode === "own" ? `<button type="button" class="btn full" data-act="pbuse">Use as my plan</button>` : ""}<button type="button" class="btn ${settings.sheetMode === "own" ? "alt " : ""}full" data-act="pbsave"${settings.sheetMode === "own" ? ' style="margin-top:8px"' : ""}>Save to my sheet</button><div class="fx" id="pbmsg"></div></section>`;
  }
  return h;
}
async function pbSave(btn) {
  const p = pb.plan; if (!p) return;
  const title = "Next block", rows = [["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Muscle"]];
  p.weeks.forEach(w => w.sessions.forEach(s => s.ex.forEach(x => rows.push([w.w + (w.deload ? " (deload)" : ""), s.code, s.name, x.name, x.sets, x.reps, x.rir, x.rest, x.group]))));
  const o = p.o, note = [`Built ${isoDay(new Date())} · ${({ new: "under 1 yr", int: "1–3 yrs", adv: "3+ yrs" })[o.exp]} · ${o.days} days · ${o.mins} min · ${KITS[o.kit]} · priority: ${o.pri.join(", ") || "none"}${painIssues(o.inj).length ? " · avoid: " + painIssues(o.inj).join(", ") : ""}${settings.issueNote ? " · note: " + settings.issueNote : ""}`];
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    const meta = await api("GET", "?fields=sheets.properties.title");
    if (!(meta.sheets || []).some(s => s.properties.title === title)) await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title, gridProperties: { rowCount: Math.max(400, rows.length + 10), columnCount: 9, frozenRowCount: 3 } } } }] });
    await api("POST", "/values/" + encodeURIComponent(`'${title}'!A1:I2000`) + ":clear", {});
    await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: `'${title}'!A1`, values: [note, [], ...rows] }] });
    $("pbmsg").textContent = `Saved: ${rows.length - 1} rows in the "${title}" tab.`; btn.textContent = "Saved ✓";
  } catch (e) { $("pbmsg").textContent = "Could not save: " + (e.msg || e.code || "error") + ". Try again when you are online."; btn.disabled = false; btn.textContent = "Save to my sheet"; }
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-pb] button,[data-act=pbbuild],[data-act=pbsave]"); if (!b || !pb) return;
  ev.stopImmediatePropagation();
  if (b.dataset.act === "pbbuild") { ls.set("gl.pb", pb.o); pb.plan = pbBuild(pb.o); render(); setTimeout(() => document.querySelector(".pbvol")?.closest(".card")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); return; }
  if (b.dataset.act === "pbsave") return pbSave(b);
  const g = b.parentElement, key = g.dataset.pb, v = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
  if (g.dataset.multi) { const a = new Set(pb.o[key]); a.has(v) ? a.delete(v) : a.add(v); if (key === "pri" && a.size > 3) return; pb.o[key] = [...a]; if (key === "inj") { settings.issues = [...a]; saveSettings(); } }
  else pb.o[key] = v;
  pb.plan = null; render();
});

/* ================= Start the next block (1.103.0) =================
   Takes the plan in the "Next block" tab (the block builder's "Save to my sheet") and makes it the running plan.
   Order, so that nothing is lost when a step fails:
   1. read and check the "Next block" tab, and make sure nothing waits in the write queue
   2. archive: copy Log, Program, Daily and Weekly Review to tabs "Block N ..." as plain values (one request, all or nothing)
   3. compare the archived Log with the live Log; stop when they differ
   4. one write: empty the logged cells, put the new plan in, set the new week 1 start
   A second press after a failed step 4 finds the archive that matches the live Log and does not make it again.
   The best set of each lift is kept in settings.lastBlock, so the first card of the new block shows "Last block: ...". */
const NB_TAB = "Next block", NB_ARCH = ["Log", "Program", "Daily", "Weekly Review"];
const nb = { st: "", msg: "", plan: null, n: 0, have: false, date: "" };
const nbBlank = (r, c) => Array.from({ length: r }, () => Array(c).fill(""));
/* Earlier blocks (1.11x, after "Start the next block"): the "Block N Log" tabs are read once each and kept in D.hist
   [{n, start, log}] (logged rows only). digest() turns them into hrows: read-only rows (x.arch = N, x.r = null) whose week is
   moved by the whole weeks between that block's start and this one's, so dates and the order of sessions stay true
   (week 1 of a block that started 12 weeks before this one = week -11). Only vrows() reads them: records, PBs, strength scores,
   the exercise history and charts, the competition and powerlifting numbers. Train, the coach's week rules, trends and the
   day count never see them. Block start: settings.blocks[N].start, written by nbGo; for an older archive, Daily A6 of
   "Block N Daily" (4 days before week 1). */
function histRowsOf() {
  const out = [];
  for (const b of (D && D.hist) || []) {
    const bs = parseDay(b.start) || parseDayText(b.start); if (!bs || !start) continue;
    const off = Math.round((start - bs) / (7 * dayMs));
    (b.log || []).forEach((v, i) => { const x = parseRow(v, i); if (!x.day || !x.plain || !loggedSets(x)) return; x.bw = x.week; x.week -= off; x.r = null; x.arch = b.n; x.added = false; out.push(x); });
  }
  return out;
}
// "10 Dec 26" or "10 Dec 2026" (the Daily tab's date column as shown) -> Date
function parseDayText(t) { const m = String(t || "").trim().match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{2}|\d{4})$/); if (!m) return null; const mi = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[2].toLowerCase()) / 3; if (mi < 0 || mi % 1) return null; const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return new Date(y, mi, +m[1]); }
async function loadBlocks() {
  if (!settings.sheetId || !D) return;
  const known = Object.assign({}, settings.blocks), last = (settings.lastBlock || {}).n || 0; for (let k = 1; k <= last; k++) known[k] = known[k] || {};
  const want = Object.keys(known).map(Number).filter(n => n > 0 && !(D.hist || []).some(b => b.n === n)); if (!want.length) return;
  const got = [];
  for (const n of want) {
    try {
      let st = known[n].start;
      const [log, d6] = await getRanges([`'Block ${n} Log'!A5:AV700`, ...(st ? [] : [`'Block ${n} Daily'!A6:A6`])]);
      if (!st) { const d = parseDay(((d6 || [])[0] || [])[0]) || parseDayText(((d6 || [])[0] || [])[0]); if (d) st = isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 4)); }
      if (!st) continue;
      got.push({ n, start: st, log: (log || []).map(v => (v || []).some((c, k) => k >= 8 && k <= 17 && k % 2 === 0 && String(c ?? "") !== "") ? v : []) });
    } catch (_) {}   // no tab (deleted or renamed): that block is left out
  }
  if (!got.length) return;
  D.hist = [...(D.hist || []), ...got].sort((a, b) => a.n - b.n); ls.set("gl.cache", D); digest(); render();
}
const lastBlockOf = x => ((settings.lastBlock || {}).tops || {})[mk(x)] || ((settings.lastBlock || {}).tops || {})[x.plain] || "";
function nbFirstDay() { const t = today0(); return isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() + (8 - t.getDay()) % 7)); }   // today when it is a Monday, else the next Monday
function nbParse(v) {
  const hi = (v || []).findIndex(r => r && r[0] === "Week" && r[3] === "Exercise"); if (hi < 0) return null;
  const weeks = [];
  for (const r of v.slice(hi + 1)) {
    const w = parseInt(r[0]), name = String(r[3] || "").trim(); if (!w || !name) continue;
    let W = weeks.find(z => z.w === w); if (!W) weeks.push(W = { w, deload: /deload/i.test(String(r[0])), sessions: [] });
    const code = String(r[1] || "").trim() || "D1"; let S = W.sessions.find(z => z.code === code); if (!S) W.sessions.push(S = { code, name: String(r[2] || code).trim(), ex: [] });
    S.ex.push({ name, sets: Math.max(1, parseInt(r[4]) || 1), reps: String(r[5] ?? "").trim(), rir: String(r[6] ?? "").trim(), rest: String(r[7] || "").trim(), group: String(r[8] || "").trim() || undefined });
  }
  weeks.sort((a, b) => a.w - b.w);
  if (!weeks.length || weeks.some((W, i) => W.w !== i + 1)) return null;
  return { weeks };
}
function nbTops() {   // the last logged session of each lift in this block, as the card shows it
  const best = {};
  for (const y of rows) if (loggedSets(y) && num(y.load) != null) { const k = mk(y); if (!best[k] || tkey(y) > tkey(best[k])) best[k] = y; }
  const out = {}; for (const k in best) out[k] = setsText(best[k]); return out;
}
function nbDateErr(v) {
  const d = parseDay(v); if (!d) return "Pick the first day of week 1.";
  if (d < today0()) return "The first day cannot be in the past.";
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
    const name = (settings.name ? settings.name + "'s plan" : "Gym Nut plan") + " " + isoOf(new Date());
    const ns = await sheetsCall("POST", SS, { properties: { title: name }, sheets: [{ properties: { title: NB_TAB } }] });
    await sheetsCall("PUT", SS + "/" + ns.spreadsheetId + "/values/" + encodeURIComponent(`'${NB_TAB}'!A1`) + "?valueInputOption=RAW", { values: v });
    shp = { url: "https://docs.google.com/spreadsheets/d/" + ns.spreadsheetId, msg: "Your plan is in a new sheet with only the plan in it. Open it, tap Share, set General access to Anyone with the link (Viewer), and send that link." };
  } catch (e) { shp = { msg: e.msg || (e.code === "auth" ? "Sign in again, then try." : "Could not make the copy. Try again with signal."), url: "" }; }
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
    const b = plan.weeks[0]; shp = { msg: `Copied: ${plan.weeks.length} weeks, ${b.sessions.length} sessions. It is now in your "${NB_TAB}" tab: check it below, then start it when your block ends.`, url: "" }; nb.plan = null; nb.msg = "";
  } catch (e) { shp = { msg: e.msg || (e.status === 403 || e.status === 404 ? "The app cannot open that sheet. Ask for the link with Anyone with the link: Viewer." : "Could not read it. Try again with signal."), url: "" }; }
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
  const logged = rows.filter(x => loggedSets(x)).length, p = nb.plan, busy = nb.st === "busy", own = !!(settings.wdays && settings.wdays.length);
  let h = `<section class="card" id="nbcard"><h2>Start the next block</h2>`;
  if (nb.st === "done") return h + `<p class="nbok"><b>Block ${nb.n + 1} is set.</b> ${esc(nb.msg)}</p></section>`;
  if (!p) return h + `<p class="sub">Runs the plan in your "${NB_TAB}" tab.</p><button type="button" class="btn alt full" data-act="nbcheck"${busy ? " disabled" : ""}>${busy ? "Reading…" : "Check the plan"}</button><div class="fx" id="nbmsg">${esc(nb.msg)}</div></section>`;
  const b = p.weeks[0], slots = b.sessions.reduce((a, z) => a + z.ex.length, 0), err = nbDateErr(nb.date), kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const m0 = parseDay(nbFirstDay()), mons = [0, 7, 14].map(k => isoOf(new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() + k)));
  h += `<div class="kpis">${kpi(p.weeks.length, "Weeks")}${kpi(b.sessions.length, "Sessions")}${kpi(slots, "Exercises")}</div>
    <div class="nblab">Week 1 starts</div>
    ${own ? `<input id="nbDate" type="date" value="${esc(nb.date)}">` : `<div class="chips eq" style="--n:3" id="nbDays">${mons.map(d => `<button type="button" data-nbd="${d}" class="${d === nb.date ? "on" : ""}">${esc(fmtDate(parseDay(d)))}</button>`).join("")}</div>`}
    <div class="nbrows"><div><b>Kept</b><span>${nb.have ? `"Block ${nb.n}" tabs in your sheet` : `New "Block ${nb.n}" tabs in your sheet`}</span></div><div><b>Resets</b><span>Log and check-ins</span></div></div>
    <details class="more"><summary>Details</summary><ul class="nblist"><li>The copy tabs hold this block as it is now: Log, Program, Daily and Weekly Review (${logged} logged exercise rows).</li>
    <li>Machines, exercises, gyms, targets, tape, cardio and settings stay.</li>
    <li>Records, strength scores, history and charts keep this block. Your own normal for sleep and readiness counts from the new block.</li>
    <li>Each lift shows its last sets of this block on its first card.</li></ul></details>
    <button type="button" class="btn full" data-act="nbgo"${busy || err ? " disabled" : ""}>${busy ? "Working…" : "Archive and start"}</button>
    <div class="nbfoot"><span>Cannot be undone in the app.</span><button type="button" class="linkbtn" data-act="nbcancel"${busy ? " disabled" : ""}>Not now</button></div><div class="fx" id="nbmsg">${esc(nb.msg || err)}</div></section>`;
  return h;
}
const nbErr = e => e && e.code === "plan" ? e.msg : e && e.code === "auth" ? "Sign in again, then try once more." : e && e.code === "offline" ? "No connection. Nothing was changed." : "Google did not answer (" + ((e && (e.msg || e.code)) || "error") + ").";
async function nbMeta() {
  const m = await api("GET", "?fields=sheets.properties(sheetId,title)"), sh = (m.sheets || []).map(z => z.properties);
  const ns = sh.map(z => (String(z.title).match(/^Block (\d+) Log$/) || [])[1]).filter(Boolean).map(Number), last = ns.length ? Math.max(...ns) : 0;
  return { sh, last };
}
const nbSame = (a, b) => { const f = v => JSON.stringify((v || []).map(r => { r = (r || []).map(c => String(c ?? "")); while (r.length && r[r.length - 1] === "") r.pop(); return r; }).filter((r, i, all) => all.slice(i).some(z => z.length))); return f(a) === f(b); };
async function nbCheck() {
  nb.st = "busy"; nb.msg = ""; render();
  try {
    if (!(await flush()) || queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." };
    const { sh, last } = await nbMeta();
    if (!sh.some(z => z.title === NB_TAB)) throw { code: "plan", msg: `There is no "${NB_TAB}" tab yet. Build a block above and tap Save to my sheet.` };
    const [v] = await getRanges([`'${NB_TAB}'!A1:I2000`]), plan = nbParse(v);
    if (!plan) throw { code: "plan", msg: `The app could not read the "${NB_TAB}" tab. Build the block again and save it.` };
    const chk = planCheck(plan, true); if (chk.err) throw { code: "plan", msg: chk.err };
    let have = false;
    if (last) { const [live, old] = await getRanges(["Log!A5:AV700", `'Block ${last} Log'!A5:AV700`]); have = nbSame(live, old); }
    nb.plan = plan; nb.have = have; nb.n = have ? last : last + 1; nb.st = ""; nb.msg = (chk.warn || []).join(" ");
  } catch (e) { nb.st = ""; nb.plan = null; nb.msg = nbErr(e); }
  render();
}
async function nbGo() {
  const plan = nb.plan; if (!plan || nb.st === "busy") return;
  const de = nbDateErr(nb.date); if (de) { nb.msg = de; render(); return; }
  nb.st = "busy"; nb.msg = ""; render();
  let step = "check", written = false; const keep = { prog: D.prog, targets: JSON.parse(JSON.stringify(D.targets || [])) };
  try {
    if (!(await flush()) || queue.length) throw { code: "plan", msg: "Some of your entries are not in your sheet yet. Wait for them to save, then try again." };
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
    const tops = nbTops(), oldStart = isoOf(start), extra = [
      { range: "Log!H5:T700", values: nbBlank(696, 13) }, { range: "Log!AD5:AV700", values: nbBlank(696, 19) },
      { range: `Log!A${ADD0}:F${ADDN}`, values: nbBlank(ADDN - ADD0 + 1, 6) }, { range: `Log!AA${ADD0}:AC${ADDN}`, values: nbBlank(ADDN - ADD0 + 1, 3) },
      { range: `Daily!G${D0}:I${DLAST}`, values: nbBlank(DLAST - D0 + 1, 3) }, { range: `Daily!K${D0}:AD${DLAST}`, values: nbBlank(DLAST - D0 + 1, 20) },
      { range: `Daily!AF${D0}:AK${DLAST}`, values: nbBlank(DLAST - D0 + 1, 6) }, { range: `Daily!AM${D0}:BF${DLAST}`, values: nbBlank(DLAST - D0 + 1, 20) }, { range: `Daily!BK${D0}:BP${DLAST}`, values: nbBlank(DLAST - D0 + 1, 6) },
      ...["BC", "BH", "BM", "BO", "BP"].map(c => ({ range: `'Weekly Review'!${c}7:${c}31`, values: nbBlank(25, 1) })),
      { range: `Targets!B${tr}`, values: [[nb.date]] }];
    // the new week 1 start and an empty Program, so that the plan writer works out days and dates for the new block
    D.targets[tr - 1][1] = nb.date; D.prog = []; digest();
    await writePlan(plan, { force: true, extra, done: () => {
      written = true;
      for (const k of ["gl.mode", "gl.order", "gl.fin", "gl.sess", "gl.loaddraft", "gl.settimes", "gl.dayDone", "gl.rest"]) ls.del(k);
      settings.lastBlock = { n, at: isoOf(today0()), tops }; settings.blocks = Object.assign({}, settings.blocks, { [n]: { start: oldStart } }); saveSettings(); } });
    nb.st = "done"; nb.n = n; nb.plan = null; nb.msg = `Week 1 starts ${fmtDate(parseDay(nb.date))}. Your last block is in the "Block ${n} ..." tabs of your sheet.`;
    const pf = planFor(today0()); week = pf && pf.week > 0 ? pf.week : 1;
  } catch (e) {
    if (written) { nb.st = "done"; nb.plan = null; nb.msg = `The new block is in your sheet, but the app could not read it back. Open the app again when you are online.`; }
    else { D.prog = keep.prog; D.targets = keep.targets; digest(); nb.st = ""; nb.msg = step === "write" && !(e && e.code === "plan") ? "The copy tabs are made, but the new block was not written. Your block is as it was. Try again when you are online." : nbErr(e); }
  }
  render();
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act=nbcheck],[data-act=nbgo],[data-act=nbcancel]"); if (!b || b.disabled) return;
  ev.stopImmediatePropagation();
  if (b.dataset.act === "nbcheck") return nbCheck();
  if (b.dataset.act === "nbcancel") { nb.plan = null; nb.msg = ""; nb.st = ""; render(); return; }
  nbGo();
}, true);
document.addEventListener("change", ev => { if (ev.target.id !== "nbDate") return; nb.date = ev.target.value; nb.msg = ""; render(); });
document.addEventListener("click", ev => { const b = ev.target.closest("[data-nbd]"); if (!b) return; ev.stopImmediatePropagation(); nb.date = b.dataset.nbd; nb.msg = ""; render(); }, true);

boot();
/* ================= Plan › Cardio: steps + a plain cardio log =================
   Steps live in Daily AX (the same cell Whoop / Garmin / Fitbit imports fill). Cardio goes to a "Cardio" tab, one row
   per session: Date, Type, Minutes, Effort, Details, Avg HR, Time, Workload, Conditions, Legs (1.109.0: workload = number + unit, for the fitness trend that
   comes later; Conditions "Hot" takes a session out of comparisons; Legs "hard" on type Other feeds the leg-day line.
   Research: Conditioning 23.5) (1.96.0: the time of day of the session, HH:MM, for the
   leg-day line). The coach reads it: see "Cardio rules" above. */
const CARDIO_T = [["Incline walk"], ["Stair climber"], ["Bike"], ["Rower"], ["Cross-trainer"], ["Run"], ["Other"]].map(a => a[0]);
const CARDIO_E = [["easy", "Easy", "can talk in full sentences"], ["mod", "Moderate", "can talk, but only in short sentences"], ["hard", "Hard", "a few words"]];
const cdForm = { t: "Incline walk", e: "easy" };
const CARDIO_HEAD = ["Date", "Type", "Minutes", "Effort", "Details", "Avg HR", "Time", "Workload", "Conditions", "Legs"], CARDIO_WU = ["W", "km/h", "level"];
const hhmm = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
const stepGoal = () => +settings.stepGoal || ({ desk: 7000, some: 8000, most: 10000, hard: 12000 })[settings.activity] || 8000;
let cdLoading = false;
async function loadCardio() {
  if (cdLoading) return; cdLoading = true;
  try { const [v] = await getRanges(["Cardio!A2:J1000"]); D.cardio = v || []; } catch (e) { D.cardio = e && e.code === "http" && e.status === 400 ? null : D.cardio || []; }
  cdLoading = false; ls.set("gl.cache", D); nutriApply(); if (route === "plan") render();
}
async function cardioTab() {   // make the tab once, the first time someone saves a session
  if (D.cardio !== null) return;
  await api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: "Cardio" } } }] });
  await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: "Cardio!A1:J1", values: [CARDIO_HEAD] }] });
  D.cardio = [];
}
/* steps chart (1.36.0): y axis with round step counts and the goal line, x axis with the days; tap a day to see its count */
let cdSel = -1;
function stepChart(days, g) {
  const top = Math.max(g, ...days.map(d => d.v)) * 1.1, unit = top > 20000 ? 10000 : top > 8000 ? 5000 : 2000, max = Math.ceil(top / unit) * unit;
  const ticks = []; for (let v = 0; v <= max; v += unit) ticks.push(v);
  const k = (v => v >= 1000 ? (v / 1000) + "k" : String(v)), sel = days[cdSel];
  return `<div class="cdchart" role="group" aria-label="Steps, last 7 days">
    <div class="cdy" aria-hidden="true">${ticks.map(v => `<span style="bottom:${100 * v / max}%">${k(v)}</span>`).join("")}</div>
    <div class="cdplot">${ticks.map(v => `<i class="cdgrid" style="bottom:${100 * v / max}%"></i>`).join("")}<i class="cdgoal" style="bottom:${100 * g / max}%"><b>Goal</b></i>
      ${days.map((d, j) => `<button type="button" data-cdday="${j}" class="${d.v >= g ? "ok" : ""} ${j === cdSel ? "on" : ""}" aria-pressed="${j === cdSel}" aria-label="${esc(fmtDate(d.dt))}: ${d.v.toLocaleString("en-GB")} steps"><i style="height:${Math.min(100, 100 * d.v / max)}%"></i></button>`).join("")}</div>
    <div class="cdx" aria-hidden="true">${days.map((d, j) => `<span class="${j === cdSel ? "on" : ""}">${d.dt.toLocaleDateString("en-GB", { weekday: "short" }).slice(0, 2)}</span>`).join("")}</div></div>
    <div class="cdread" aria-live="polite">${sel ? `<b>${sel.v.toLocaleString("en-GB")} steps</b> ${esc(fmtDate(sel.dt))}${sel.v >= g ? " · goal met" : sel.v ? " · " + (g - sel.v).toLocaleString("en-GB") + " short of the goal" : ""}` : `<span class="sub">Tap a day to see its steps.</span>`}</div>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-cdday]"); if (!b) return; const j = +b.dataset.cdday; cdSel = cdSel === j ? -1 : j; haptic && haptic("tap"); render(); });
/* Cardio page (1.71.0, Kyle's pick "C: week strip and quick log", 14 Dec): one 7-day strip shows steps (bar against the
   goal) and cardio minutes (tag) together; the log is type tiles, one-tap minute presets and a 3-part effort switch.
   Heart rate, details and the typed steps / goal are one tap away. Same fields and sheet writes as before. */
let cdPick = "";   // Cardio strip: the day whose numbers show under it (Kyle 14 Dec: a 20,000 next to a 100 day needs the numbers)
document.addEventListener("click", ev => { const b = ev.target.closest("[data-cdpick]"); if (!b) return; cdPick = cdPick === b.dataset.cdpick ? "" : b.dataset.cdpick; render(); });
/* C2 (Kyle 16 Dec: option A, after the preview pictures). The plan starts by itself the first time the Cardio page opens with
   Get fitter, Better cardio or Health as the first goal (settings.cplan = {start: that Monday, goal, novice}); a new first goal
   starts it again. novice = under 2 cardio sessions in the 28 days before the start.
   Conditioning Encyclopedia 23.2-23.3 (Grade D, the editor's synthesis; the ladder numbers are EXTRAPOLATION).
   Plan by the first goal: Get fitter 60 -> 150 min (book: 120-180), 1-2 hard; Better cardio 90 -> 240 (book: 180-300), 2 hard;
   Health floor 60 -> 150, 0-1 hard. Minutes = Moderate or harder; Easy counts in full for someone new to cardio, half for others.
   Raise +15 min after 3 of the last 4 weeks on target, every 4th week holds. Hard sessions only once the minutes target is
   reached and not in the first 4 weeks (8 if 60+ or new to cardio). Fitness test every 6 weeks (Get fitter, Better cardio). */
const CPLAN = { fitness: { n: "Get fitter", a: 60, b: 150, hard: 1, test: 1 }, cardio: { n: "Better cardio", a: 90, b: 240, hard: 2, test: 1 }, health: { n: "Health", a: 60, b: 150, hard: 0, test: 0 } };
// C2 part 2 (Conditioning 23.2): with Mobility first, the cardio plan follows the second-ranked goal.
const cardioGoal = () => { const gs = settings.goals || []; return gs[0] === "mobility" ? gs[1] : gs[0]; };
function cardioPlan() {
  const g = cardioGoal(), P = CPLAN[g]; if (!P || !D || !D.cardio) return null;
  let cp = settings.cplan;
  if (!cp || (cp.goal && cp.goal !== g)) { const t = today0(), m = new Date(t.getTime() - ((t.getDay() + 6) % 7) * dayMs), m0 = isoDay(m), b = isoDay(new Date(m.getTime() - 28 * dayMs));
    cp = settings.cplan = { start: m0, goal: g, novice: (D.cardio || []).filter(r => r && r[0] >= b && r[0] < m0 && num(r[2]) > 0).length < 2 }; saveSettings(); }
  const mon = d => { const t = new Date(d); t.setHours(0, 0, 0, 0); return new Date(t.getTime() - ((t.getDay() + 6) % 7) * dayMs); };
  const start = mon(new Date(cp.start + "T00:00:00")), now = mon(today0()), wk = Math.max(0, Math.round((now - start) / (7 * dayMs)));
  const novice = !!cp.novice, slow = novice || num(settings.age) >= 60, hardFrom = slow ? 8 : 4;
  const minsOf = k => { const a = isoDay(new Date(start.getTime() + k * 7 * dayMs)), b = isoDay(new Date(start.getTime() + (k + 1) * 7 * dayMs));
    const rs = (D.cardio || []).filter(r => r && r[0] >= a && r[0] < b && num(r[2]) > 0);
    return { min: Math.round(rs.reduce((t, r) => t + num(r[2]) * (r[3] === "easy" ? (novice ? 1 : 0.5) : 1), 0)), hard: rs.filter(r => r[3] === "hard").length }; };
  let lvl = P.a; const hit = [];
  for (let k = 0; k < wk; k++) { const m = minsOf(k); hit.push(m.min >= lvl); const last4 = hit.slice(-4);
    if ((k + 1) % 4 !== 3 && last4.filter(Boolean).length >= Math.min(3, last4.length) && last4.length >= 3) lvl = Math.min(P.b, lvl + 15); }
  const cur = minsOf(wk), hold = wk % 4 === 3, nextHold = (wk + 1) % 4 === 3, last4 = hit.slice(-3).concat([cur.min >= lvl]);
  const next = nextHold || lvl >= P.b ? lvl : last4.filter(Boolean).length >= 3 ? Math.min(P.b, lvl + 15) : lvl;
  const hardOn = P.hard && wk >= hardFrom && lvl >= P.b, hardN = hardOn ? (P.hard === 2 || hit.slice(-4).filter(Boolean).length >= 3 ? P.hard : 1) : 0;
  const testIn = P.test ? 6 - (wk % 6) : null;
  return { P, wk: wk + 1, lvl, cur, next, hold, nextHold, hardOn, hardN, hardFrom, testIn, novice, hit: hit.slice(-3).filter(Boolean).length + (cur.min >= lvl ? 1 : 0) };
}
function cardioWeek(c) {   // DC3: this week's cardio, day by day (done, planned, leg day), hard sessions kept off leg days and the day before
  const t0 = today0(), mon = new Date(t0.getTime() - ((t0.getDay() + 6) % 7) * dayMs), WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const legPlan = dt => { try { const p = planFor(dt); if (!p || !p.code) return false; return dayRows(p.week, p.code).filter(legLift).reduce((a, x) => a + (num(x.sets) || 0), 0) >= LEG_HEAVY; } catch (e) { return false; } };
  const ds = WD.map((n, k) => { const dt = new Date(mon.getTime() + k * dayMs), iso = isoDay(dt), rs = (D.cardio || []).filter(r => r && r[0] === iso && num(r[2]) > 0);
    return { n, k, past: dt < t0, now: +dt === +t0, leg: legPlan(dt), legNext: legPlan(new Date(dt.getTime() + dayMs)), done: Math.round(rs.reduce((a, r) => a + num(r[2]), 0)), hard: rs.some(r => r[3] === "hard") }; });
  const left = Math.max(0, c.lvl - c.cur.min), free = ds.filter(d => !d.past && !d.done && !d.leg);
  const n = left ? Math.min(free.length, Math.max(1, Math.ceil(left / 40))) : 0, per = n ? Math.max(15, Math.ceil(left / n / 5) * 5) : 0;
  const pick = n ? [...Array(n)].map((_, i) => free[Math.round(i * (free.length - 1) / Math.max(1, n - 1))]).filter((d, i, a) => a.indexOf(d) === i) : [];
  let hardLeft = c.hardOn ? Math.max(0, c.hardN - c.cur.hard) : 0, lastHard = -9; ds.forEach(d => { if (d.hard) lastHard = d.k; });
  pick.forEach(d => { d.plan = per; if (hardLeft && !d.leg && !d.legNext && d.k - lastHard >= 2) { d.planHard = true; hardLeft--; lastHard = d.k; } });
  const hp = pick.filter(d => d.planHard), ep = pick.filter(d => !d.planHard);   // a hard session is intervals of about 30 min; the rest of the minutes go to the other sessions
  if (hp.length && ep.length) { hp.forEach(d => d.plan = Math.min(per, 30)); const add = Math.ceil((left - hp.length * Math.min(per, 30) - ep.length * per) / ep.length / 5) * 5; if (add > 0) ep.forEach(d => d.plan += add); }
  const easy = c.novice ? "Easy or moderate" : "Moderate";
  const cell = d => { const [t, st, cl] = d.done ? [`${d.done} min${d.hard ? ", hard" : ""}`, "Done", "done"]
      : d.plan ? [`${d.planHard ? "Hard intervals" : easy} ${d.plan} min`, d.now ? "Today" : "Planned", d.now ? "now" : ""]
      : d.leg ? ["Leg day: no cardio planned", d.now ? "Today" : "", "rest"]
      : d.past ? ["No cardio", "", "miss"] : ["Rest from cardio", d.now ? "Today" : "", "rest"];
    return `<div class="cpd ${cl}"><b>${d.n}</b><span>${t}</span><i>${st}</i></div>`; };
  const hardTxt = c.hardOn ? `, ${c.hardN} hard session${c.hardN === 1 ? "" : "s"}` : "";
  return `<h2 class="cplh">This week: ${c.lvl} minutes${hardTxt}</h2><div class="cplw">${ds.map(cell).join("")}</div>
    <p class="hint">${left ? (pick.length ? `${left} minutes left this week, in ${pick.length} session${pick.length === 1 ? "" : "s"}. ` : `${left} minutes left this week, and no free day is left. `) : "This week's target is met. "}${c.hardOn ? "Hard cardio is kept off a leg day and the day before it." : "Leg days have no cardio planned."}</p>`;
}
/* C2 part 2 (Kyle 16 Dec: option A, "then Sport and Mobility"; Conditioning Encyclopedia 23.2, Grade D, the editor's synthesis).
   Sport: sprints, jumps and one repeated-sprint or game session a week; sport practice counts as the hard session;
   2 heavy lower-body lifting sessions a week; at least 2 cardio sessions of 20 min. No minutes ladder.
   Mobility: cardio follows the second goal; full range on every lift, 5 lifts a week done in the long (stretched)
   position, 10 min a week of holds for each tight area, and a reach test every 4 weeks. Planning numbers only. */
function weekSoFar() {   // this week's cardio sessions and heavy lower-body days, Monday to today
  const t0 = today0(), mon = new Date(t0.getTime() - ((t0.getDay() + 6) % 7) * dayMs), monK = isoDay(mon), toK = isoDay(t0);
  const cs = (D.cardio || []).filter(r => r && r[0] >= monK && r[0] <= toK && num(r[2]) > 0);
  let legs = 0; for (let d = new Date(mon); d <= t0; d = new Date(d.getTime() + dayMs)) { try { const p = planFor(d); if (!p || !p.code) continue;
    if (dayRows(p.week, p.code).filter(legLift).reduce((a, x) => a + loggedSets(x), 0) >= LEG_HEAVY) legs++; } catch (e) {} }
  return { n: cs.length, n20: cs.filter(r => num(r[2]) >= 20).length, hard: cs.filter(r => r[3] === "hard").length, legs };
}
function goalPlanCard() {
  const g = (settings.goals || [])[0]; if (!D || !D.cardio || (g !== "sport" && g !== "mobility")) return "";
  const row = (l, v, s) => `<div class="cpl-row"><span class="cl-lab">${l}</span><span class="cpl-v">${v}${s ? `<small>${s}</small>` : ""}</span></div>`, w = weekSoFar();
  if (g === "sport") return `<section class="card cpl"><div class="cl-row"><span class="nutlabel">Your sport plan</span><span class="cpl-goal">Sport · this week</span></div>
    <div class="cplrows">${row("Fast work", "Sprints and jumps", "Short, all-out efforts with full rest. Do them fresh, not after heavy legs.")}
    ${row("Hard session", `${Math.min(w.hard, 1)} of 1`, "One repeated-sprint or game session a week. Sport practice counts as this session: log it as Hard.")}
    ${row("Heavy lower body", `${Math.min(w.legs, 2)} of 2`, "Two heavy lower-body lifting sessions a week.")}
    ${row("Cardio sessions", `${Math.min(w.n20, 2)} of 2`, "At least 2 sessions of 20 min a week.")}
    ${row("Sport test", "Optional", "Use the same test each time, for example a sprint time or a jump height.")}</div>
    <p class="hint">Planning numbers from the Conditioning research. The app never stops you doing more.</p></section>`;
  if (!settings.mstart) { settings.mstart = isoDay(today0()); saveSettings(); }   // the reach-test clock starts the first time this card shows
  const wk = Math.max(0, Math.floor((today0() - new Date(settings.mstart + "T00:00:00")) / (7 * dayMs))), testIn = 4 - (wk % 4);
  const two = (GOALS.find(x => x[0] === (settings.goals || [])[1]) || [])[1];
  return `<section class="card cpl"><div class="cl-row"><span class="nutlabel">Your mobility plan</span><span class="cpl-goal">Mobility · this week</span></div>
    <div class="cplrows">${row("Every lift", "Full range", "Go as deep as you can control, on every rep.")}
    ${row("Long-position lifts", "5 a week", "Lifts that load the muscle when it is stretched, for example deep squats, Romanian deadlifts, incline curls and fly movements.")}
    ${row("Holds", "10 min a week", "For each tight area, in holds of 30 to 60 s.")}
    ${row("Reach test", testIn === 4 ? "This week" : `In ${testIn} week${testIn === 1 ? "" : "s"}`, "Every 4 weeks. Measure the same reach the same way each time.")}
    ${row("Cardio", CPLAN[(settings.goals || [])[1]] ? `As ${esc(two)}` : "At least 2 × 20 min", CPLAN[(settings.goals || [])[1]] ? "Your second goal sets the cardio plan below." : "Pick Get fitter, Better cardio or Health as your second goal for a minutes plan.")}
    ${row("Cardio sessions", `${Math.min(w.n20, 2)} of 2`, "At least 2 sessions of 20 min a week.")}</div>
    <p class="hint">Planning numbers from the Conditioning research. The app never stops you doing more.</p></section>`;
}
function cardioPlanCard() {
  const c = cardioPlan(); if (!c) return "";
  const nf = v => v.toLocaleString("en-GB"), pct = Math.min(100, Math.round(100 * c.cur.min / c.lvl)), steps = (() => { const t0 = today0(), vs = [];
    for (let k = 0; k < 7; k++) { const i = dailyIndexFor(new Date(t0.getTime() - k * dayMs)); const v = i >= 0 ? num(dval(i, "AX")) : null; if (v) vs.push(v); } return vs.length ? Math.round(vs.reduce((a, b) => a + b, 0) / vs.length) : null; })();
  const row = (l, v, s) => `<div class="cpl-row"><span class="cl-lab">${l}</span><span class="cpl-v">${v}${s ? `<small>${s}</small>` : ""}</span></div>`;
  const hardTxt = !c.P.hard ? row("Hard sessions", "Not needed", "Optional: 1 a week if you like it.")
    : c.hardOn ? row("Hard sessions", `${Math.min(c.cur.hard, c.hardN)} of ${c.hardN}`, "48 h apart. Start with 1 min bouts, build to 4 × 4 min.")
    : row("Hard sessions", "Not yet", c.wk <= c.hardFrom ? `They start in week ${c.hardFrom + 1}, once your minutes reach ${c.P.b}.` : `They start once your minutes reach ${c.P.b}.`);
  const nextTxt = c.nextHold && c.lvl < c.P.b ? row("Next week", `${c.lvl} min`, "A hold week: same target, so the body catches up.")
    : c.next > c.lvl ? row("Next week", `${c.lvl} → ${c.next} min`, `You hit the target ${c.hit} of the last 4 weeks.`)
    : c.lvl >= c.P.b ? row("Next week", `${c.lvl} min`, "Target reached. Now it is about holding it.")
    : row("Next week", `${c.lvl} min`, `It goes up after 3 of 4 weeks on target. You have ${c.hit}.`);
  return `<section class="card cpl"><div class="cl-row"><span class="nutlabel">Your cardio plan</span><span class="cpl-goal">${esc(c.P.n)} · week ${c.wk}</span></div>
    <div class="cpl-big"><b>${c.cur.min}</b><span>of ${c.lvl} min this week</span></div>
    <div class="cpl-bar"><i style="width:${pct}%"></i></div><p class="hint">${c.hold ? "Hold week: same target as last week. " : ""}${c.novice ? "Every minute counts, Easy too, while you are new to cardio." : "Moderate and Hard minutes count in full, Easy minutes count half."}</p>
    ${cardioWeek(c)}<div class="cplrows">${hardTxt}${row("Steps", steps ? `${nf(steps)} a day` : "No steps yet", "Aim for 7,000-8,000 a day (7-day average).")}${nextTxt}
    ${(() => { const lh = legHeavyRecent(); return lh ? row("Legs", `Heavy ${lh}`, `You did a heavy leg session ${lh}. Leave 48 h after it before a long run, a fitness test or an event.`) : ""; })()}
    ${c.testIn != null ? row("Fitness test", c.testIn === 6 ? "This week" : `In ${c.testIn} week${c.testIn === 1 ? "" : "s"}`, "Same session as last time, as hard as you can hold. The app compares the workload.") : ""}</div>
    <p class="hint">Planning numbers from the Conditioning research. The app never stops you doing more.</p></section>`;
}
function viewCardio() {
  if (D.cardio === undefined) { loadCardio(); return `<section class="card"><p class="sub">Loading…</p></section>`; }
  const t0 = today0(), ti = dailyIndexFor(t0), g = stepGoal(), nf = v => v.toLocaleString("en-GB");
  const days = [...Array(7)].map((_, k) => { const dt = new Date(t0.getTime() - (6 - k) * dayMs), i = dailyIndexFor(dt); return { dt, iso: isoDay(dt), v: i >= 0 && i < (D.daily || []).length ? num(dval(i, "AX")) || 0 : 0 }; });
  const logged = days.filter(d => d.v), avg = logged.length ? Math.round(logged.reduce((a, d) => a + d.v, 0) / logged.length) : 0, td = days[6].v;
  const mon = new Date(t0.getTime() - ((t0.getDay() + 6) % 7) * dayMs), monK = isoDay(mon);
  const wk = (D.cardio || []).map((r, k) => ({ r, k })).filter(({ r }) => r[0] && r[0] >= monK).sort((a, b) => b.r[0].localeCompare(a.r[0]));
  const mins = e => wk.filter(({ r }) => r[3] === e).reduce((a, { r }) => a + (num(r[2]) || 0), 0), tot = mins("easy") + mins("mod") + mins("hard");
  const eff = v => (CARDIO_E.find(e => e[0] === v) || [, v])[1], dn = dt => ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][dt.getDay()];
  const stepsVal = ti >= 0 && ti < (D.daily || []).length ? esc(String(dval(ti, "AX"))) : "";
  const list = wk.length ? `<div class="plist cl-list">${wk.map(({ r, k }) => `<div class="cditem"><span><b>${esc(r[1])} · ${esc(r[2])} min</b><span class="sub">${esc(fmtDate(new Date(r[0] + "T00:00")))} · ${r[6] ? esc(String(r[6]).slice(0, 5)) + " · " : ""}${esc(eff(r[3]))}${r[7] ? " · " + esc(r[7]) : ""}${r[5] ? " · " + esc(r[5]) + " bpm" : ""}${r[8] ? " · " + esc(r[8]) : ""}${r[4] ? " · " + esc(r[4]) : ""}</span></span><button type="button" class="iconbtn" data-cddel="${k}" aria-label="Delete">✕</button></div>`).join("")}</div>` : `<p class="sub">No cardio logged since Monday.</p>`;
  const note = cardioNote() ? `<p class="sub" id="cdnote">${esc(cardioNote())}</p>` : "";
  const effSeg = `<div class="cl-seg" data-cd="e">${CARDIO_E.map(([v, l, d]) => `<button type="button" data-v="${v}" class="${cdForm.e === v ? "on" : ""}">${l}<small>${d}</small></button>`).join("")}</div>`;
  const stepForm = `<div class="cl-g3"><label class="cl-f"><span class="cl-lab">Today</span><input id="cdSteps" inputmode="numeric" class="cl-in" value="${stepsVal}" placeholder="0"></label><label class="cl-f"><span class="cl-lab">Daily goal</span><input id="cdGoal" inputmode="numeric" class="cl-in" value="${g}"></label><button type="button" class="btn" data-act="cdsteps" style="height:48px">Save</button></div>`;
  const save = `<button type="button" class="btn full" data-act="cdsave" style="margin-top:12px">Save session</button><p class="hint" id="cdmsg"></p>`;
  const byDay = iso => (D.cardio || []).filter(r => r[0] === iso).reduce((a, r) => a + (num(r[2]) || 0), 0);
  return `${goalPlanCard()}${cardioPlanCard()}<section class="card"><h2>Quick log</h2><div class="cl-tiles" data-cd="t">${CARDIO_T.map(t => `<button type="button" data-v="${esc(t)}" class="${cdForm.t === t ? "on" : ""}">${esc(t)}</button>`).join("")}</div>
      <div class="cl-lab" style="margin-top:14px">Minutes</div><div class="cl-pre">${[15, 20, 30, 45, 60].map(v => `<button type="button" data-cdmin="${v}">${v}</button>`).join("")}<input id="cdMin" inputmode="numeric" class="cl-in" placeholder="other"></div>
      <div class="cl-lab" style="margin-top:14px">How hard</div>${effSeg}${legHeavyRecent() === "yesterday" ? `<p class="hint" id="cdLegHard"${cdForm.e === "hard" ? "" : " hidden"}>You did a heavy leg session yesterday. Sprints and hard bouts may be slower today. Do not use today for a fitness test.</p>` : ""}
      <details class="more"><summary>Time, workload and details</summary><label class="cl-f" style="margin-top:4px"><span class="cl-lab">Time of the session</span><input id="cdTime" type="time" class="cl-in" value="${hhmm(new Date())}"></label><div class="cl-g2" style="margin-top:8px"><label class="cl-f"><span class="cl-lab">Avg heart rate</span><input id="cdHr" inputmode="numeric" class="cl-in" placeholder="–"></label><label class="cl-f"><span class="cl-lab">Details</span><input id="cdDet" type="text" class="cl-in t" maxlength="80" placeholder="optional" style="height:48px"></label></div>
        <div class="cl-g2"><label class="cl-f"><span class="cl-lab">Workload</span><input id="cdWork" inputmode="decimal" class="cl-in" placeholder="–"></label><label class="cl-f"><span class="cl-lab">Unit</span><select id="cdWorkU" class="cl-in t" style="height:48px">${CARDIO_WU.map(u => `<option>${u}</option>`).join("")}</select></label></div>
        <p class="hint" style="margin-top:6px">Watts, speed or machine level. The same machine and unit each time shows your progress.</p>
        <label class="calchk"><input type="checkbox" id="cdHot"> Hot day or hot room: keep this session out of comparisons</label>
        <label class="calchk" id="cdLegsRow"${cdForm.t === "Other" ? "" : " hidden"}><input type="checkbox" id="cdLegs"> Legs worked hard</label></details>${save}</section>

    <section class="card"><div class="cl-row"><span class="nutlabel">Last 7 days</span><span class="cl-lab">Steps · cardio min</span></div>
      <div class="cl-week">${days.map((d, k) => `<button type="button" data-cdpick="${d.iso}" aria-pressed="${cdPick === d.iso}" class="${k === 6 ? "now" : ""} ${cdPick === d.iso ? "sel" : ""}" aria-label="${esc(fmtDate(d.dt))}: ${nf(d.v)} steps"><b>${dn(d.dt)}</b><span class="col">${d.v > g ? `<u>${d.v >= 2 * g ? Math.floor(d.v / g) + "×" : "▲"}</u>` : ""}<i class="${d.v >= g ? "hit" : ""}" style="height:${d.v ? Math.max(4, Math.min(100, 100 * d.v / g)) : 0}%"></i></span><small>${d.v ? (d.v / 1000).toFixed(1) + "k" : "–"}</small><em class="${byDay(d.iso) ? "c" : ""}">${byDay(d.iso) || ""}</em></button>`).join("")}</div>
      ${(() => { const d = days.find(z => z.iso === cdPick); if (!d) return `<p class="hint cl-tip">Tap a day for its numbers. Bars stop at your goal; ▲ = over it, 2× = double.</p>`;
        const cs = (D.cardio || []).filter(r => r[0] === d.iso);
        return `<div class="cl-day"><b>${esc(fmtDate(d.dt))}</b><span>${d.v ? `${nf(d.v)} steps · ${Math.round(100 * d.v / g)}% of your ${nf(g)} goal` : "No steps logged"}</span><span>${cs.length ? cs.map(r => `${esc(r[1])} ${esc(r[2])} min, ${esc(eff(r[3]))}`).join(" · ") : "No cardio"}</span></div>`; })()}
      <div class="kpis"><div class="kpi"><div class="v">${nf(td)}</div><div class="l">Steps today</div></div><div class="kpi"><div class="v">${nf(avg)}</div><div class="l">7-day average</div></div><div class="kpi"><div class="v">${tot}<small>/${(cardioPlan() || {}).lvl || 150}</small></div><div class="l">Cardio min</div></div></div>${note}</section>
    <section class="card"><div class="nutlabel">Sessions since Monday</div>${list}<details class="more"><summary>Type in steps or change the goal</summary>${stepForm}</details></section>`;
}
document.addEventListener("input", ev => { if (ev.target.id === "cdMin") document.querySelectorAll("[data-cdmin].on").forEach(z => z.classList.remove("on")); });
document.addEventListener("click", async ev => {
  const pm = ev.target.closest("[data-cdmin]"); if (pm) { $("cdMin").value = pm.dataset.cdmin; pm.parentElement.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === pm)); return; }
  const c = ev.target.closest("[data-cd] button"); if (c) { cdForm[c.parentElement.dataset.cd] = c.dataset.v; if ($("cdLegsRow")) $("cdLegsRow").hidden = cdForm.t !== "Other"; if ($("cdLegHard")) $("cdLegHard").hidden = cdForm.e !== "hard"; c.parentElement.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === c)); return; }
  const del = ev.target.closest("[data-cddel]");
  if (del) { const k = +del.dataset.cddel, r = D.cardio[k]; if (!r) return; D.cardio[k] = ["", "", "", "", "", "", "", "", "", ""]; enqueue([{ range: `Cardio!A${k + 2}:J${k + 2}`, values: [D.cardio[k]] }]); render(); return; }
  const b = ev.target.closest("[data-act=cdsteps],[data-act=cdsave]"); if (!b) return;
  if (b.dataset.act === "cdsteps") {
    const g = Math.round(num($("cdGoal").value)); if (g >= 1000) { settings.stepGoal = g; saveSettings(); }
    const v = String($("cdSteps").value).replace(/[^\d]/g, ""), i = dailyIndexFor(today0());
    if (v !== "" && i >= 0 && i < D.daily.length) { const row = D.daily[i] || (D.daily[i] = []); while (row.length <= colIdx("AX")) row.push(""); row[colIdx("AX")] = v; enqueue([{ range: `Daily!AX${D0 + i}`, values: [[+v]] }]); }
    haptic && haptic("ok"); render(); return;
  }
  const m = Math.round(num($("cdMin").value)); if (!(m > 0 && m < 600)) { $("cdmsg").textContent = "Add the minutes first."; return; }
  const hr = Math.round(num($("cdHr").value)) || "", det = textSafe($("cdDet").value.trim());
  b.disabled = true; b.textContent = "Saving…";
  try { await cardioTab(); } catch (e) { $("cdmsg").textContent = "Could not make the Cardio tab: " + (e.msg || e.code || "error") + ". Try again when you are online."; b.disabled = false; b.textContent = "Save session"; return; }
  const nw = new Date(), at = /^\d{2}:\d{2}$/.test($("cdTime").value) ? $("cdTime").value : hhmm(nw);
  const wv = num($("cdWork").value), work = wv > 0 && wv < 100000 ? wv + " " + $("cdWorkU").value : "";
  const row = [isoDay(today0()), cdForm.t, m, cdForm.e, det, hr, at, work, $("cdHot").checked ? "Hot" : "", cdForm.t === "Other" && $("cdLegs").checked ? "hard" : ""]; D.cardio.push(row);
  enqueue([{ range: "Cardio!G1:J1", values: [CARDIO_HEAD.slice(6)] }, { range: `Cardio!A${D.cardio.length + 1}:J${D.cardio.length + 1}`, values: [row] }]);   // G1:J1: older sheets have no header there
  haptic && haptic("ok"); render();
});

/* ================= PC layout (desktop thread, 16-17 Dec) =================
   Kyle 16 Dec 19:47: on a PC the app should feel like a website, and the phone must not change at all.
   Only on a wide screen with a mouse, in a browser tab: never the home-screen app, never a phone, never a touch tablet.
   Then html gets the class "dsk" (all of desktop.css hangs on it), a side bar with sub-pages replaces the tab bar, and
   after each render a few pages get extra PC parts. Picked layouts: ND, D1A, D2B/DT1, D3C, SBD two columns, D6A, DW2,
   D9C, D12B (decisions page). Nothing here runs on a phone: every function returns at once when DSK is false. */
// D0 (option A): a browser on a PC can show the website layout; Me > Look and feel > "Layout on this computer" can keep the phone layout.
// The choice is kept on this computer only (not in the sheet), so other computers and phones are not changed.
const dskCan = () => dskMQ.matches && !(navigator.standalone || matchMedia("(display-mode: standalone)").matches);
function dskSet() {
  const on = dskCan() && !ls.get("gl.phonelay", false);
  if (on === DSK) return;
  DSK = on; document.documentElement.classList.toggle("dsk", on);
  if (!on) { $("side")?.remove(); $("dtop")?.remove(); document.querySelectorAll("#view>.tside,#view>.tinfo,#view>.dwk").forEach(e => e.remove()); }
  if (D) render();
}
const DSK_SUB = { progress: [["overview", "Overview"], ["strength", "Strength"], ["pl", "SBD"], ["body", "Body"], ["review", "Review"]],
  plan: [["week", "Week"], ["program", "Program"], ["machines", "Exercises"], ["cardio", "Cardio"], ["build", "Build"]] };
const dskSub = () => route === "progress" ? (DSK_SUB.progress.some(x => x[0] === subRoute) ? subRoute : "overview")
  : route === "plan" ? ((subRoute === "library" ? "machines" : subRoute) || "week") : subRoute;
function dskNav() {
  let s = $("side");
  if (!s) { s = document.createElement("nav"); s.id = "side"; s.setAttribute("aria-label", "Sections"); document.body.prepend(s);
    s.addEventListener("click", ev => { const a = ev.target.closest("a[data-dsec],a[data-dday],a[data-dtools]"); if (!a) return; ev.preventDefault();
      if (a.dataset.dtools) { document.querySelector('.top [data-act="tools"]')?.click(); return; }
      if (a.dataset.dday) { document.querySelector(`.top .days button[data-tday="${a.dataset.dday}"]`)?.click(); return; }
      const d = document.querySelector(`#view>details.sec[data-sec="${a.dataset.dsec}"]`); if (!d) return;
      d.open = true; secFolded.delete(dayKey(tDay) + "|" + d.dataset.sec); d.scrollIntoView({ block: "start", behavior: "smooth" }); }); }
  const icon = r => $("tabs")?.querySelector(`a[data-r="${r}"] svg`)?.outerHTML || "";
  const me = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>';
  const sub = dskSub(), link = (href, t, on, data = "") => `<a class="sv ${on ? "on" : ""}" href="${href}" ${data}>${esc(t)}</a>`;
  let subs = "";
  if (route === "today") subs = [...document.querySelectorAll("#view>details.sec")].map(d => link("#today", d.querySelector("h2")?.textContent || "", false, `data-dsec="${esc(d.dataset.sec)}"`)).join("");
  if (route === "train") subs = [...document.querySelectorAll(".top .days button[data-tday]")].map(b => link("#train", b.textContent + " · " + (sessNames[b.dataset.tday] || "").split(" - ")[0], b.classList.contains("on"), `data-dday="${esc(b.dataset.tday)}"`)).join("") + `<a class="sv" href="#train" data-dtools="1">Session tools</a>`;
  if (DSK_SUB[route]) subs = DSK_SUB[route].map(([k, t]) => link(`#${route}/${k}`, t, k === sub)).join("");
  if (route === "me") subs = ME_SECS.map(([k, t]) => link(`#me/${k}`, t, document.querySelector(`#ms-${k}`)?.open)).join("");
  s.innerHTML = `<a class="brand" href="#today"><img class="bmark" src="icons/mark.svg" alt="">Gym Nut</a>` + [["today", "Today"], ["train", "Train"], ["progress", "Progress"], ["plan", "Plan"], ["me", "Me"]].map(([r, t]) =>
    `<a class="nv ${r === route ? "on" : ""}" data-r="${r}" href="#${r}">${r === "me" ? me : icon(r)}<span>${t}</span></a>${r === route && subs ? `<div class="svs">${subs}</div>` : ""}`).join("") +
    `<div class="grow"></div><div class="foot"><b>${esc(settings.name || "Signed in")}</b>Your data lives in your Google Sheet.</div>`;
}
function dskAfter() {
  if (!DSK) return;
  const H = document.documentElement; H.dataset.r = route; H.dataset.s = dskSub() || "";
  if (route === "today") document.querySelectorAll("#view>details.sec:not([open])").forEach(d => { if (!secFolded.has(dayKey(tDay) + "|" + d.dataset.sec)) d.open = true; });
  if (route === "train") dskTrain();
  if (route === "plan" && H.dataset.s === "week") dskWeek();
  if (route === "plan" && H.dataset.s === "program") dskProgram();
  if (route === "me") dskMe();
  dskNav(); dskTop();
}
/* Train (DT1): exercise list on the left, the chosen card in the middle, its history and muscles on the right */
function dskTrain() {
  const deck = $("deck"), strip = $("exstrip"), v = $("view"); if (!deck || !strip) return;
  const sl = slides(dayRows(week, day));
  const side = document.createElement("div"); side.className = "tside";
  side.innerHTML = `<b>Today's exercises</b>` + [...strip.querySelectorAll("button")].map((b, k) => { const x = (sl[k] || [])[0], p = x && prevDone(x);
    return `<button type="button" data-dex="${k}" class="${b.className}">${esc(b.textContent)}${x ? `<small>${x.sets} × ${esc(x.reps)} · RIR ${esc(x.rir)}${p && num(p.load) != null ? " · last " + fmtKg(num(p.load)) + " kg" : ""}</small>` : ""}</button>`; }).join("");
  side.addEventListener("click", ev => { const b = ev.target.closest("button[data-dex]"); if (b) goEx(+b.dataset.dex, false); });
  v.querySelector(".tside")?.remove(); v.prepend(side);
  dskCur();
  // a saved set (and other edits) redraws its card in place, and the new card lost "cur", so the middle column went empty
  // (Kyle 18 Dec). Mark the current card again whenever the deck's cards are replaced.
  if (!deck._curObs) { deck._curObs = new MutationObserver(() => dskMark()); deck._curObs.observe(deck, { childList: true }); }
}
function dskMark() {
  const deck = $("deck"); if (!DSK || route !== "train" || !deck) return;
  [...deck.children].forEach((c, k) => c.classList.toggle("cur", k === curEx));
}
function dskCur() {
  if (!DSK || route !== "train") return;
  const deck = $("deck"), v = $("view"); if (!deck) return;
  [...deck.children].forEach((c, k) => c.classList.toggle("cur", k === curEx));
  v.querySelectorAll(".tside button[data-dex]").forEach(b => b.classList.toggle("on", +b.dataset.dex === curEx));
  v.querySelector(".tinfo")?.remove();
  const rs = dayRows(week, day), x = (slides(rs)[curEx] || [])[0]; if (!x) return;
  const hist = sessionsOf(x).slice(0, 4), bw = bwAt(dIndexOf(x)), best = Math.max(0, ...sessionsOf(x).slice(0, 3).map(y => sessE1(y, { bw: false }, bw).e1 || 0));
  const e = libList().find(v => v.name === x.plain), mus = e ? Object.keys(PB_GROUPS).filter(g => pbGcred(e.cred, g) >= 1) : [guessGroup(x.plain || x.name || "")];
  const done = rs.reduce((a, y) => a + Math.min(loggedSets(y), y.sets || 0), 0), all = rs.reduce((a, y) => a + (y.sets || 0), 0);
  const pg = prog[x.plain] || {}, su = machOf(mk(x)).setup, ss0 = (ls.get("gl.sess", {}) || {})[sessKey()], t0 = ss0 && ss0.start ? ss0.start : null;
  const mins = t0 ? Math.max(0, Math.round(((ss0.end || Date.now()) - t0) / 60000)) : null;
  const moved = rs.reduce((a, y) => a + y.s.reduce((b, z) => b + (num(z.reps) || 0) * (num(z.load != null && z.load !== "" ? z.load : y.load) || 0), 0), 0);
  v.insertAdjacentHTML("beforeend", `<aside class="tinfo"><section class="card"><h3>History</h3>${hist.length ? `<table><tr><th>Week</th><th>Load</th><th>Reps</th></tr>${hist.map(y => `<tr><td>Week ${y.week}</td><td>${num(y.load) != null ? fmtKg(num(y.load)) + " kg" : "–"}</td><td>${y.s.filter(z => z.reps !== "").map(z => esc(z.reps)).join(", ")}</td></tr>`).join("")}</table>` : `<p class="sub">No earlier sessions of this exercise.</p>`}
    ${best ? `<h3 style="margin-top:14px">Estimated max</h3><div class="big">${fmtKg(Math.round(best * 2) / 2)} kg</div><p class="sub">From your best set in the last 3 sessions.</p>` : ""}</section>
    <section class="card"><h3>Muscles</h3><div class="chips">${mus.filter(Boolean).map(m => `<span>${esc(m)}</span>`).join("")}</div>${su ? `<h3 style="margin-top:14px">Setup</h3><p class="txt2">${esc(su.replace(/^Machine /, ""))}</p>` : ""}${pg.cue ? `<h3 style="margin-top:14px">Cue</h3><p class="txt2">${esc(pg.cue)}</p>` : ""}</section>
    <section class="card"><h3>Session</h3><div class="tkpis"><div><b>${done}/${all}</b><span>Sets</span></div><div><b>${mins == null ? "0:00" : Math.floor(mins / 60) + ":" + String(mins % 60).padStart(2, "0")}</b><span>Time</span></div><div><b>${moved >= 1000 ? (Math.round(moved / 100) / 10) + " t" : Math.round(moved) + " kg"}</b><span>Moved</span></div></div><p class="sub">${rs.length} exercises today.</p></section></aside>`);
}
/* Plan week (DW2): seven small days, today's session as a table, and sets per muscle for the week */
const DSK_GRP = [["Chest", ["Chest - upper", "Chest - mid/lower"]], ["Back", ["Lats", "Upper back"]], ["Shoulders", ["Front delts", "Side delts", "Rear delts"]], ["Arms", ["Biceps", "Triceps - long head", "Triceps - lateral/medial"]],
  ["Quads", ["Quads - vasti", "Quads - rectus femoris"]], ["Hamstrings", ["Hamstrings"]], ["Glutes", ["Glutes"]], ["Calves", ["Calves"]]];
function dskWeek() {
  const v = $("view"); v.querySelectorAll(".dwk").forEach(e => e.remove());
  const w = planWeek, p = planFor(today0()), plan = regionPlan(w), done = Object.fromEntries(REGIONS.map(r => [r, 0]));
  for (const x of rows.filter(y => y.week === w)) { const e = (D.lib || []).find(q => q && q[0] === x.plain); if (!e) continue; const n = Math.min(loggedSets(x), x.sets || 0); REGIONS.forEach((r, k) => done[r] += n * (num(e[1 + k]) || 0)); }
  const vol = DSK_GRP.map(([g, rs]) => [g, rs.reduce((a, r) => a + (plan[r] || 0), 0), rs.reduce((a, r) => a + (done[r] || 0), 0)]).filter(x => x[1] > 0);
  let t = "";
  if (p && p.code && p.week === w) {
    const rs = dayRows(w, p.code), sets = rs.reduce((a, x) => a + (x.sets || 0), 0);
    t = `<section class="card dwk"><div class="sub">Today · ${esc(fmtDate(today0()))}</div><h2>${esc((sessNames[p.code] || p.code).replace(" - ", ": "))}</h2><div class="sub">${rs.length} exercises, ${sets} sets.</div>
      <table class="dtab"><tr><th>Exercise</th><th>Sets × reps</th><th>RIR</th><th>Last time</th></tr>${rs.map(x => { const q = prevDone(x);
        return `<tr><td>${esc(nice(x.plain))}</td><td>${x.sets} × ${esc(x.reps)}</td><td>${esc(x.rir)}</td><td>${q && num(q.load) != null ? fmtKg(num(q.load)) + " kg × " + q.s.filter(z => z.reps !== "").map(z => esc(z.reps)).join(", ") : "–"}</td></tr>`; }).join("")}</table>
      <a class="btn" href="#train" data-act="totrain" data-w="${w}" data-d="${p.code}" style="display:inline-grid;place-items:center;text-decoration:none;margin-top:12px;padding:0 18px">Train</a></section>`;
  }
  const vh = vol.length ? `<section class="card dwk"><div class="sub">Sets per muscle · week ${w} · done of planned</div><div class="dvol">${vol.map(([g, pl, dn]) => `<div><span>${g}</span><i><b style="width:${Math.min(100, 100 * dn / pl).toFixed(0)}%"></b></i><em>${Math.round(dn)}/${Math.round(pl)}</em></div>`).join("")}</div></section>` : "";
  v.insertAdjacentHTML("beforeend", t + vh);
}
/* Program (D9C, D22): folds and columns now live in the Program view itself (pgday), for the phone and the PC */
function dskProgram() {}
/* Me (D12B): the sections are listed under Me in the side bar; one section is open at a time */
function dskMe() {
  const v = $("view"), secs = [...v.querySelectorAll(":scope>details.msec")]; if (!secs.length) return;
  if (meQ) return;   // while searching, every match shows
  const want = subRoute && secs.find(d => d.dataset.ms === subRoute) || secs.find(d => d.open) || secs[0];
  secs.forEach(d => { d.open = d === want; });
}
/* back to top: only on a page longer than 2.5 screens, once the page is scrolled down 1 screen */
function dskTop() {
  if (!DSK) return;
  let b = $("dtop"); if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "dtop"; b.textContent = "↑ Top"; b.setAttribute("aria-label", "Back to top"); b.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" })); document.body.append(b); }
  b.classList.toggle("on", document.documentElement.scrollHeight > innerHeight * 2.5 && scrollY > innerHeight);
}
addEventListener("scroll", () => { if (DSK) dskTop(); }, { passive: true });
dskMQ.addEventListener("change", dskSet);
dskSet();

})();
