/* extras.js: batch 6, logging, sharing and data (Kyle's yeses on the 200-features page, 22 Dec 2026).
   Loaded by app.js (exLoad) the first time Train or Me opens, or at once when settings.ex holds a switch. app.js calls:
   after(route) at the end of each render, card(x, i, html) for each Train card, hist(sheet, rows) when a lift's history
   opens, me(meSec) for the two Me pages, odd(x, load, unit) at the end of the odd-number check.
   AF6 rest alert while the app is closed (installed app, asked once, off switch, never under 18)
   AF11 one-hand mode          AF17 voice note per set        AF52 ask your log (a small parser, no AI)
   AF57 history filter         AF106 gym passport             AF108 machine stars (opt-in)
   AF154 your own tags (opt-in) AF160 event countdown (own dates next to the meet and the race; no second meet field)
   AF165 story pictures        AF172 block-week photo frame   AF177 belt size from the waist tape
   AF184 weight in your usual unit, and lb for one lift   AF185 odd numbers against your usual load
   AF189 tablet layout (768 to 1099 px: card left, history right) */
window.GN_EX_V = "1.402.1";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_EX = A => {
  const { $, esc, num, settings, saveSettings, render, ls, fmtKg, fmtL, lbv, boxTxt, kgTxt, isoDay, today0, dayMs, dateForIndex, sessIdx, DAYI, vrows, keyOf, histKey, tkey, loggedSets, sLoad, mk, machOf, unitOf, needsSetup, saveMach, wUnit, nice, shortName, dayRows, maxWeek, rowGym, gymBy, gyms, tapeRows, tMean, u18, calmMode, stickerFacts, cssCol, haptic, writeLog, openHistory, tapWord, fbSR, NO_SPEECH_HOME, G } = A;
  const X = () => settings.ex || {};   // read only: an empty settings.ex is never stored, so extras.js does not load on every page for nothing
  const setX = (k, v) => { const o = Object.assign({}, settings.ex); if (v == null || v === false) delete o[k]; else o[k] = v; if (Object.keys(o).length) settings.ex = o; else delete settings.ex; saveSettings(); };
  const KG_LB = 0.45359237;
  const pl = (n, w, ws) => n + " " + (n === 1 ? w : ws || w + "s");
  const fmtD = d => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  // the day a logged row was trained (earlier blocks are already shifted onto this block's day numbers)
  const rowDate = y => dateForIndex(y.arch ? (y.week - 1) * 7 + 4 + DAYI[y.day] : sessIdx(y.week, y.day));   // the days of that week: own training days, or a week with changed days
  const done = () => vrows().filter(y => loggedSets(y));
  // e = the set's estimated max, for ranking only. On an assisted machine the load is the work: K - help. No load = 0
  const sets = y => { const K = A.assistK(y); return y.s.map((z, k) => { const w = sLoad(y, z), r = +z.reps; return { z, k, w, r, e: e1(K && w != null ? K - w : w, r) }; }).filter(o => o.z.reps !== ""); };
  const good = y => sets(y).filter(o => o.r > 0);   // a set with 0 reps is a failed set: listed, never a best
  const e1 = (w, r) => (w || 0) * (1 + r / 30);
  const standalone = () => !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches);
  const isDsk = () => document.documentElement.classList.contains("dsk");
  const sheet = (id, title, body) => { let el = $(id); if (!el) { el = document.createElement("div"); el.id = id; el.className = "sheet"; document.body.append(el); }
    el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-xa="close" aria-label="Close">✕</button><h2>${title}</h2><span></span></div><div class="sheetbody">${body}</div>`;
    requestAnimationFrame(() => el.classList.add("on")); return el; };

  const css = document.createElement("style"); css.id = "exCss";
  css.textContent = `
.exrow{margin:10px 0 0}.exrow h3{font-size:16px;margin:0 0 6px}.exbox{border-top:1px solid var(--line);padding:12px 0}.exbox:first-child{border-top:0}
.exconv{font-size:13px;color:var(--mut);margin:4px 0 0}.exunit{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0 0;font-size:14px}
.exstars{display:flex;align-items:center;gap:2px;margin:8px 0 0;font-size:14px}.exstars>span{margin-right:6px;color:var(--mut)}
.exstars button{all:unset;cursor:pointer;font-size:24px;line-height:1;min-width:34px;min-height:34px;text-align:center;color:var(--mut)}.exstars button.on{color:var(--ink)}
.exstars button:focus-visible{outline:2px solid var(--ink);border-radius:4px}
.exvn{display:inline-block;margin:8px 0 2px}.extags{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px max(4vw,14px);font-size:14px}.extags>b{margin-right:2px}
.exfilt{margin:10px 0}.exfilt .chips{margin:6px 0}.exfilt p{margin:4px 0 0}
.hsets>span.exno{display:none}.hrow.exno{display:none}
.exans{margin:10px 0 0;padding:10px 12px;border:2px solid var(--line);border-radius:8px;background:var(--card);white-space:pre-line}
.exask{display:flex;gap:8px}.exask input{flex:1;min-width:0}
.exstamps{display:flex;flex-wrap:wrap;gap:12px;margin:8px 0}.exstamp{width:132px;min-height:132px;border:3px double var(--ink);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px;box-sizing:border-box;transform:rotate(var(--rot,-4deg))}
.exstamp b{font:700 14px/1.15 "Space Mono",monospace;text-transform:uppercase;overflow-wrap:anywhere}.exstamp span{font-size:12px;color:var(--mut)}
.exev{max-width:640px;margin:0 auto 14px;padding:10px 14px;border:2px solid var(--line);border-radius:8px;background:var(--card);font-size:15px}
.exev b{font-weight:700}
.exlist{list-style:none;padding:0;margin:6px 0}.exlist li{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)}
.exform{display:grid;grid-template-columns:1fr auto;gap:8px;margin:8px 0}.exform input{min-width:0}
.exprev{display:block;margin:10px auto;max-width:100%;max-height:56vh;border:2px solid var(--line);border-radius:8px;background:repeating-conic-gradient(#ccc 0 25%,#eee 0 50%) 0 0/16px 16px}
.exask .txt,.exform .txt{height:44px}
.ssbtns{flex-wrap:wrap}
table.exbelt td,table.exbelt th{padding:4px 6px;text-align:left}
#exTab{display:none}
@media (min-width:768px) and (max-width:1099px){
 html.extab:not(.dsk) #view{display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,34%);column-gap:14px;align-items:start;padding-right:14px}
 html.extab:not(.dsk) #view>*{grid-column:1}
 html.extab:not(.dsk) #exTab{display:block;grid-column:2;grid-row:1/span 40;position:sticky;top:12px;max-height:calc(100vh - 160px);overflow:auto;margin:0}
 html.extab:not(.dsk) #exTab .hrow{padding:8px 0;border-top:1px solid var(--line)}
}
@media (max-width:1099px){
 html.exone:not(.dsk) #top{position:fixed;top:auto;bottom:var(--tabh);left:0;right:0;z-index:6;border-top:2px solid var(--line);border-bottom:0;padding-top:8px;padding-bottom:8px}
 html.exone:not(.dsk) body{padding-top:calc(env(safe-area-inset-top) + var(--blurpad))}
 html.exone:not(.dsk) main{padding-bottom:calc(var(--exoh,0px) + 24px)}
 html.exone:not(.dsk) .timer{bottom:calc(var(--tabh) + var(--exoh,0px))}
 html.exone:not(.dsk) .timer.on.away{transform:translateY(calc(100% + var(--tabh) + var(--exoh,0px)))}
}`;
  document.head.append(css);

  /* ===== AF11 one-hand mode: on a phone or tablet the page header with its buttons (week, tools, settings) sits just above
     the tab bar, so every button is in the bottom third. The rest timer sits above it. */
  let oneRO = null;
  const oneApply = () => { const on = !!X().one, R = document.documentElement; R.classList.toggle("exone", on);
    const t = $("top"); if (on && t && !oneRO && window.ResizeObserver) { oneRO = new ResizeObserver(() => R.style.setProperty("--exoh", (R.classList.contains("exone") ? t.offsetHeight : 0) + "px")); oneRO.observe(t); }
    if (!on) R.style.removeProperty("--exoh"); };

  /* ===== AF6 rest alert while you are in another app. The app hands the end time to its service worker when it goes into
     the background; the worker shows the alert at that time unless the app came back first. Phones only allow this in
     the installed app (Android). Asked once on Train after a set; off switch in Me > Extra tools.
     Under 18: no out-of-app reminders (house rule), so it is never offered. */
  // An iPhone or iPad stops the worker with the app, so no alert comes on time: never offered there (Kyle 24 Dec).
  const appleM = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const canRest = () => !appleM() && "Notification" in window && "serviceWorker" in navigator && standalone() && !u18();
  const restOn = () => canRest() && ls.get("gl.exRest", false) && Notification.permission === "granted";
  const swPost = m => { try { navigator.serviceWorker.controller?.postMessage(m); } catch (_) {} };
  const restBody = () => { const r = ls.get("gl.rest", null); if (!r || !(r.end > Date.now() + 2000)) return null; const t = String(r.txt || "");
    const m = t.match(/^Set (\d+) next · (.+?)(?: · .*)?$/); return Object.assign({ at: r.end }, A.restAlert() || { title: "Rest over", body: m ? `${m[2]}, set ${m[1]}` : t.split(" · ")[0] }); };   // not known: no weight
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { if (!restOn() || !$("timer")?.classList.contains("on") || $("timer").classList.contains("go")) return; const b = restBody(); if (b) swPost(Object.assign({ t: "rest" }, b)); }
    else swPost({ t: "rest", at: 0 });
  });
  const restAsk = async yes => { ls.set("gl.exRestAsk", 1); if (!yes) { ls.set("gl.exRest", false); render(); return; }
    let p = Notification.permission; if (p === "default") { try { p = await Notification.requestPermission(); } catch (_) {} } ls.set("gl.exRest", p === "granted"); render(); };
  const restRow = () => {
    if (u18() || appleM()) return "";
    const why = !("Notification" in window) || !("serviceWorker" in navigator) ? "This browser cannot show alerts." : !standalone() ? "Works only in the installed app (Add to Home Screen). Phones do not allow it in a browser tab." : Notification.permission === "denied" ? "Alerts are blocked for this app in your phone's settings. Allow them there, then turn this on." : "";
    const on = !why && restOn();
    return `<div class="f wide" data-needs="adult" data-k="rest alert notification closed background another app timer done"><label>Rest alert when the app is closed<span class="u">${why || `When the rest timer ends while you are in another app, your phone shows the next set, for example “Rest over: ${wUnit() === "lb" ? "155 lb" : "70 kg"} × 8 to 10”. Only on this phone.`}</span></label>${why ? "" : `<div class="chips eq" style="--n:2"><button type="button" data-xa="rest" data-v="0" class="${on ? "" : "on"}">Off</button><button type="button" data-xa="rest" data-v="1" class="${on ? "on" : ""}">On</button></div>`}</div>`;
  };
  const restCard = () => canRest() && Notification.permission === "default" && !ls.get("gl.exRestAsk", 0) && dayRows(G().week, G().day).some(loggedSets)
    ? `<section class="card exrestask"><h2>Rest alerts in other apps?</h2><p class="sub">When the rest timer ends while you are in another app, your phone can tell you. You can turn this off in Me › Extra tools.</p><div class="row2" style="display:flex;gap:10px;margin-top:10px"><button type="button" class="btn" data-xa="restask" data-v="1">Turn on</button><button type="button" class="btn alt" data-xa="restask" data-v="0">No thanks</button></div></section>` : "";

  /* ===== AF184 the weight in your usual unit; lb for one lift. Your usual unit is the bodyweight unit you picked (stones
     count as lb). Machines with their own unit (Machines column J) already log in it; this shows the other unit under
     the load and offers kg or lb for lifts with no plates set up (plate maths is in kg). */
  const myU = () => wUnit() === "kg" ? "kg" : "lb";
  const conv = (v, u) => { const n = num(v); if (!(n > 0)) return ""; const o = u === "lb" ? n * KG_LB : n / KG_LB; return `= ${fmtKg(Math.round(o * 10) / 10)} ${u === "lb" ? "kg" : "lb"} in your usual unit`; };
  const unitOK = x => { const u = unitOf(mk(x)); return (u === "kg" || u === "lb") && machOf(mk(x)).bar == null && !needsSetup(x); };

  /* ===== AF108 machine stars (opt-in, Kyle: not for everyone, it would clutter the card). Kept per machine in settings.ex.st.
     Swap lists put your best-rated machines first. */
  const starsOf = n => (X().st || {})[n] || 0;
  const starRow = x => { const n = mk(x), s = starsOf(n);
    return `<div class="exstars" role="group" aria-label="Your rating of ${esc(nice(x.plain))}"><span>Rate this machine</span>${[1, 2, 3, 4, 5].map(v => `<button type="button" data-xa="star" data-v="${v}" class="${v <= s ? "on" : ""}" aria-label="${pl(v, "star")}" aria-pressed="${v === s}">${v <= s ? "★" : "☆"}</button>`).join("")}</div>`; };

  /* ===== AF17 voice note per set: hold a finished set or its number (or use the link under the sets) and say a short note. It goes into
     the exercise's note column as "Set 3: left knee caved", the same column the voice note uses. */
  const SR = fbSR();
  let vn = null, rec = null;
  const vnOpen = (x, k) => { vn = { x, k };
    const ks = x.s.map((z, j) => z.reps !== "" ? j : -1).filter(j => j >= 0);
    sheet("exvoice", "Note on a set", `<section class="card"><p class="sub">Say a short note for one set, like “left knee caved”. It is saved with this exercise as “Set ${k + 1}: …” and shows next time.</p>
      <div class="chips" role="group" aria-label="Which set">${ks.map(j => `<button type="button" data-xa="vnset" data-v="${j}" class="${j === k ? "on" : ""}">Set ${j + 1}</button>`).join("")}</div>
      ${SR ? `<button type="button" class="btn full" data-xa="vnmic" style="margin-top:12px">● Start talking</button>` : `<p class="hint">${NO_SPEECH_HOME || `${tapWord(1)} the microphone on your keyboard to speak.`}</p>`}
      <textarea id="exvtext" rows="3" maxlength="120" placeholder="e.g. Left knee caved on the last rep" style="width:100%;margin-top:10px"></textarea>
      <button type="button" class="btn full" data-xa="vnsave" style="margin-top:10px">Save note</button></section>`);
  };
  let hold = null;
  document.addEventListener("pointerdown", ev => { if (hold) { clearTimeout(hold.t); hold = null; } const n = ev.target.closest(".card[data-i] .set.saved :is(.n,.fsl)"); if (!n) return;
    const c = n.closest(".card[data-i]"), k = +n.closest(".set").dataset.k;
    hold = { n, t: setTimeout(() => { hold.fired = true; haptic("ok"); vnOpen(G().rows[+c.dataset.i], k); }, 600) }; });
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => document.addEventListener(t, () => { if (hold && !hold.fired) { clearTimeout(hold.t); hold = null; } }, true));
  document.addEventListener("click", ev => { const h0 = hold; if (h0 && h0.fired) hold = null; if (h0 && h0.fired && ev.target.closest(".set :is(.n,.fsl)")) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
  document.addEventListener("contextmenu", ev => { if (ev.target.closest(".card[data-i] .set.saved :is(.n,.fsl)")) ev.preventDefault(); });

  /* ===== AF154 your own tags (opt-in): training words such as "late coffee" or "early shift", put on a session day. After
     3 tagged sessions, Me › Your log compares your sets on those days with your other days (estimated max per lift,
     each lift against its own median). Body words are refused: tags are about training days. */
  const TAGBAN = /\b(fat|weight|weigh|calor|kcal|diet|bmi|skinny|ugly|thin|kg|lbs?|belly|binge|purge|starv)/i;
  const dayIso = () => { const g = G(); return isoDay(rowDate({ week: g.week, day: g.day })); };
  const tagsRow = () => { const t = X().tags || [], on = ((X().dt || {})[dayIso()] || []);
    return `<div class="extags" role="group" aria-label="Tags for this session"><b>Tags</b>${t.length ? t.map(w => `<button type="button" class="${on.includes(w) ? "on" : ""}" data-xa="tagday" data-v="${esc(w)}" aria-pressed="${on.includes(w)}">${esc(w)}</button>`).join("") : `<span class="sub">Add your tags in Me › Extra tools.</span>`}</div>`; };
  const tagStats = () => {
    const dt = X().dt || {}, by = new Map();
    for (const y of done()) { const best = Math.max(...good(y).map(o => o.e)); if (!(best > 0)) continue; const k = keyOf(y); if (!by.has(k)) by.set(k, []); by.get(k).push({ d: isoDay(rowDate(y)), e: best }); }
    const med = a => { const s = a.slice().sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    return (X().tags || []).map(w => { const days = new Set(Object.keys(dt).filter(d => dt[d].includes(w))); let a = [], b = [];
      for (const [, L] of by) { if (L.length < 3) continue; const m = med(L.map(o => o.e)); for (const o of L) (days.has(o.d) ? a : b).push(o.e / m); }
      const avg = v => v.reduce((p, q) => p + q, 0) / v.length;
      return { w, n: days.size, d: a.length >= 3 && b.length >= 3 ? Math.round((avg(a) - avg(b)) * 100) : null }; });
  };

  /* ===== AF57 history filter: rep range and set type. Labels follow Part 5 (top set and back-offs): the top set is the
     session's best set by estimated max; back-offs come after it at 2% or more below its load; warm-ups come before it
     under 80% of its load. Sets with no load (bodyweight) are top or other by reps. On an assisted machine the load is the work: K - help. */
  const label = y => { const K = A.assistK(y), S = good(y).map(o => K && o.w != null ? { ...o, w: K - o.w } : o); if (!S.length) return {}; let top = S[0]; for (const o of S) if (e1(o.w || 1, o.r) > e1(top.w || 1, top.r)) top = o;
    const out = {}; for (const o of S) out[o.k] = o === top ? "top" : !(o.w > 0 && top.w > 0) ? "other" : o.k < top.k && o.w < top.w * 0.8 ? "warm" : o.k > top.k && o.w <= top.w * 0.98 ? "back" : "other"; return out; };
  const REPS = [["", "Any reps"], ["1-5", "1 to 5"], ["6-12", "6 to 12"], ["13-999", "13 or more"]], KIND = [["", "Every set"], ["top", "Top set"], ["back", "Back-off"], ["warm", "Warm-up"]];
  const hist = (el, all) => {
    const body = el.querySelector(".sheetbody"), list = [...el.querySelectorAll(".hrow")]; if (!body || !list.length || list.length !== all.length) return;
    list.forEach((h, k) => { const y = all[k], L = label(y), sp = [...h.querySelectorAll(".hsets>span")]; let j = 0;
      y.s.forEach((z, s) => { if (z.reps === "") return; const e = sp[j++]; if (e) { e.dataset.r = z.reps; e.dataset.l = L[s] || "other"; } }); });
    const f = document.createElement("div"); f.className = "exfilt"; f.innerHTML = `<div class="chips sm" data-xf="r" role="group" aria-label="Rep range">${REPS.map(([v, l]) => `<button type="button" data-v="${v}" class="${v ? "" : "on"}" aria-pressed="${!v}">${l}</button>`).join("")}</div><div class="chips sm" data-xf="l" role="group" aria-label="Set type">${KIND.map(([v, l]) => `<button type="button" data-v="${v}" class="${v ? "" : "on"}" aria-pressed="${!v}">${l}</button>`).join("")}</div><p class="sub" data-xf="n" aria-live="polite"></p>`;
    const first = body.querySelector(".hrow"); body.insertBefore(f, first);
  };
  const histApply = el => { const g = k => el.querySelector(`[data-xf=${k}] .on`)?.dataset.v || "", r = g("r"), l = g("l"), [lo, hi] = r ? r.split("-").map(Number) : [0, 999]; let n = 0, s = 0;
    el.querySelectorAll(".hrow").forEach(h => { let any = false; h.querySelectorAll(".hsets>span[data-r]").forEach(e => { const ok = +e.dataset.r >= lo && +e.dataset.r <= hi && (!l || e.dataset.l === l); e.classList.toggle("exno", !ok); if (ok) { any = true; n++; } }); h.classList.toggle("exno", !any); if (any) s++; });
    el.querySelector("[data-xf=n]").textContent = r || l ? `${pl(n, "set")} in ${pl(s, "session")} match.` : ""; };

  /* ===== AF185 odd number check, second test: far above your usual load on this lift (the median top set of your last 8
     sessions). A kg/lb mix-up (x 2.2) or a missed or extra digit (x 10) is offered as the likely fix. */
  const odd = (x, v, U) => { const f = w => lbv(mk(x)) ? fmtL(mk(x), w) : fmtKg(w) + U; if (x.s.some(z => z.reps !== "" && sLoad(x, z) === v)) return null;   // you already said yes to this load on this lift today
    const k = histKey(x.plain), tops = done().filter(y => keyOf(y) === k && (y.vr || "") === (x.vr || "") && !(y.week === x.week && y.day === x.day)).sort((a, b) => tkey(b) - tkey(a)).slice(0, 8).map(y => Math.max(0, ...good(y).map(o => o.w || 0))).filter(w => w > 0);
    if (tops.length < 2) return null; const s = tops.slice().sort((a, b) => a - b), u = s[s.length >> 1];
    if (!(v > u * 1.8 && v - u >= 15)) return null;   // only too heavy: a light day (practice, technique, a deload) is normal and is not asked about
    const cands = [v / 10, v * 10, v * KG_LB, v / KG_LB].map(c => Math.round(c * 2) / 2).filter(c => Math.abs(c - u) <= u * 0.25).sort((a, b) => Math.abs(a - u) - Math.abs(b - u)), fix = cands[0];
    return { msg: `Are you sure? Your usual top set on this lift is about ${f(u)}.` + (fix ? ` Did you mean ${f(fix)}?` : ""), fix: fix ? boxTxt(mk(x), kgTxt(mk(x), fix)) : null, fixL: fix ? f(fix) : "" }; };
  // the same test over the whole log: rows that look like typos, with Keep (remembered) or open the history to check
  const oddRows = () => { const by = new Map(); for (const y of done()) { const k = keyOf(y) + "|" + (y.vr || ""); if (!by.has(k)) by.set(k, []); by.get(k).push(y); }
    const keep = new Set(X().oddok || []), out = [];
    for (const [k, L] of by) { const Z = L.map(sets), ws = Z.flatMap(l => l.map(o => o.w || 0)).filter(w => w > 0).sort((a, b) => a - b); const u = ws[ws.length >> 1];
      L.forEach((y, n) => { for (const o of Z[n]) if (o.r > (A.TIMED.test(y.plain) ? 3600 : 50) || (ws.length >= 4 && o.w > 0 && ((o.w > u * 2.2 && o.w - u >= 20) || (o.w < u * 0.3 && u - o.w >= 20)))) {
        const id = `${k}|${y.arch || 0}|${y.week}|${y.day}|${o.k}`; if (!keep.has(id)) out.push({ id, k: keyOf(y), y, o, u }); } }); }
    return out.slice(0, 12); };

  /* ===== AF52 ask your log: "when did I last bench 140?", "best squat", "how many sessions this month". A small parser
     on the phone: lift words, a load, reps and date words. Nothing leaves the phone. */
  const SYN = [[/\bbench\b/, "bench"], [/\bohp\b|\boverhead\b|\bshoulder press\b|\bmilitary\b/, "overhead press"], [/\brdl\b/, "romanian deadlift"], [/\bdl\b|\bdeads?\b/, "deadlift"], [/\bsquats?\b/, "squat"], [/\bpull ?-?ups?\b/, "pull up"], [/\bchin ?-?ups?\b/, "chin up"], [/\bcurls?\b/, "curl"], [/\brows?\b/, "row"], [/\bpulldowns?\b|\blat\b/, "pulldown"]];
  const STOP = new Set("when did i last time what my the was is how many much best heaviest max most top a an of in on at for with this that week month year ago since reps rep kg lb lbs times sessions session do done have ever biggest set sets did".split(" "));
  const findLift = q => { const cnt = {}; for (const y of done()) cnt[keyOf(y)] = (cnt[keyOf(y)] || 0) + 1; const keys = Object.keys(cnt); let best = null, bs = 0;
    const qs = SYN.reduce((t, [re, w]) => re.test(t) ? t + " " + w : t, q), words = qs.split(/[^a-z]+/).filter(w => w.length >= 3 && !STOP.has(w));
    for (const k of keys) { const kn = nice(k).toLowerCase(), kw = kn.split(/[^a-z]+/).filter(Boolean); let sc = 0;
      for (const w of words) if (kw.includes(w)) sc += 1; else if (kw.some(v => v.startsWith(w) || (w.length >= 5 && w.startsWith(v)))) sc += 0.6;
      if (/romanian/.test(kn) && !/romanian|rdl/.test(qs)) sc -= 0.5; if (/\b(close|incline|decline|paused|smith|machine)\b/.test(kn) && !kw.some(v => /close|incline|decline|paused|smith|machine/.test(v) && qs.includes(v))) sc -= 0.3;
      sc -= kw.length * 0.01; if (sc > 0) sc += Math.min(cnt[k], 50) * 0.0001;   // a tie goes to the lift you log most
      if (sc > bs) { bs = sc; best = k; } }
    return bs >= 0.6 ? best : null; };
  const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const period = q => { const t = today0(), Y = t.getFullYear();
    if (/\bthis week\b/.test(q)) { const s = new Date(t); s.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return [s, null, "this week"]; }
    if (/\blast week\b/.test(q)) { const s = new Date(t); s.setDate(t.getDate() - ((t.getDay() + 6) % 7) - 7); const e = new Date(s); e.setDate(s.getDate() + 7); return [s, e, "last week"]; }
    if (/\bthis month\b/.test(q)) return [new Date(Y, t.getMonth(), 1), null, "this month"];
    if (/\blast month\b/.test(q)) return [new Date(Y, t.getMonth() - 1, 1), new Date(Y, t.getMonth(), 1), "last month"];
    if (/\bthis year\b/.test(q)) return [new Date(Y, 0, 1), null, "this year"];
    let m = q.match(/\b(?:last|past) (\d{1,3}) days?\b/); if (m) return [new Date(t - +m[1] * dayMs), null, `in the last ${m[1]} days`];
    m = q.match(/\b(?:in|during|since) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/); if (m) { const i = MONTHS.findIndex(n => n.startsWith(m[1])), y = i > t.getMonth() ? Y - 1 : Y; return /since/.test(q) ? [new Date(y, i, 1), null, "since " + MONTHS[i].replace(/^./, c => c.toUpperCase())] : [new Date(y, i, 1), new Date(y, i + 1, 1), "in " + MONTHS[i].replace(/^./, c => c.toUpperCase())]; }
    return null; };
  const ask = raw => {
    const q = " " + String(raw || "").toLowerCase().replace(/(\d),(\d)/g, "$1.$2").replace(/[?!,]|\.(?!\d)/g, " ").replace(/\s+/g, " ") + " ";
    if (!q.trim()) return "";
    const lift = findLift(q), per = period(q), inP = y => { if (!per) return true; const d = rowDate(y); return d >= per[0] && (!per[1] || d < per[1]) && d <= today0(); };
    const wm = q.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|lb|lbs|pounds?)?\s*(?:x|×|for|by)?\s*(\d+)?\s*(reps?)?/g) || [];
    let W = null, R = null, Wu = null;
    for (const t of wm) { const m = t.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|lb|lbs|pounds?)?\s*(?:x|×|for|by)?\s*(\d+)?\s*(reps?)?/); if (!m) continue;
      if (m[4] && !m[3]) { R = +m[1]; continue; } if (W == null && !/days?/.test(q.slice(q.indexOf(t) + t.length, q.indexOf(t) + t.length + 6))) { W = +m[1]; Wu = m[2] ? (/^(lb|lbs|pound)/.test(m[2]) ? "lb" : "kg") : null; if (m[3]) R = +m[3]; } }
    const L = lift ? done().filter(y => keyOf(y) === lift && inP(y)).sort((a, b) => tkey(b) - tkey(a)) : [];
    const nm = lift ? nice(lift) : "", when = y => `${fmtD(rowDate(y))} (${y.arch ? `block ${y.arch}, ` : ""}${y.week === 0 ? "intro week" : "week " + (y.arch ? y.bw : y.week)})`;
    const setT = (y, o) => `${o.w != null ? fmtL(mk(y), o.w) + " × " : ""}${o.r}`, pIn = per ? " " + per[2] : "";
    if (/how many|how often|count/.test(q)) {
      if (!lift) { const ss = new Set(done().filter(inP).map(y => (y.arch || 0) + "|" + y.week + "|" + y.day)); return `${pl(ss.size, "session")}${pIn ? " logged" + pIn : " in your log"}.`; }
      return `${nm}: ${pl(new Set(L.map(y => (y.arch || 0) + "|" + y.week + "|" + y.day)).size, "session")}${pIn || " in your log"}, ${pl(L.reduce((a, y) => a + sets(y).length, 0), "set")}.`; }
    if (!lift) return `I could not find a lift in that. Try a name from your log, like “${nice(done()[0] ? keyOf(done()[0]) : "Bench press")}”.\nExamples: “when did I last bench 100”, “best squat”, “how many sessions this month”.`;
    if (!L.length) return `No logged ${nm} sets${pIn || " yet"}.`;
    if (W != null && !Wu && L.some(y => lbv(mk(y)))) Wu = "lb";
    const Wt = w => Wu ? fmtKg(w) + " " + Wu : fmtL(mk(L[0]), w);
    const conv2 = (y, w) => { const u = unitOf(mk(y)); return Wu && (u === "kg" || u === "lb") && Wu !== u ? (Wu === "lb" ? w * KG_LB : w / KG_LB) : w; };
    const bestQ = /\b(best|heaviest|max|most|biggest|pr|pb|top|record)\b/.test(q);
    if ((bestQ || W != null || R != null) && !L.some(y => good(y).length)) return `No ${nm} set with a full rep${pIn || " yet"}.`;
    if (bestQ) {
      if (/most reps|max reps|reps/.test(q) && !/heaviest|best weight/.test(q)) { let b = null; for (const y of L) for (const o of good(y)) if ((W == null || (o.w || 0) >= conv2(y, W) - 0.01) && (!b || o.r > b.o.r)) b = { y, o };
        return b ? `Most reps on ${nm}${W != null ? ` at ${Wt(W)} or more` : ""}${pIn}: ${setT(b.y, b.o)} on ${when(b.y)}.` : `No ${nm} set${W != null ? " that heavy" : ""}${pIn}.`; }
      let b = null; for (const y of L) for (const o of good(y)) if ((R == null || o.r >= R) && (!b || (o.w || 0) > (b.o.w || 0) || ((o.w || 0) === (b.o.w || 0) && o.r > b.o.r))) b = { y, o };
      let e = null; for (const y of L) for (const o of good(y)) if (o.e > 0 && (!e || o.e > e.o.e)) e = { y, o };
      return b ? `Heaviest ${nm} set${R != null ? ` of ${R} reps or more` : ""}${pIn}: ${setT(b.y, b.o)} on ${when(b.y)}.` + (e && (e.y !== b.y || e.o.k !== b.o.k) && R == null ? `\nBest by estimated max: ${setT(e.y, e.o)} on ${when(e.y)}.` : "") : `No ${nm} set of ${R} reps or more${pIn}.`; }
    if (W != null || R != null) {
      for (const y of L) for (const o of good(y).slice().reverse()) if ((W == null || (o.w || 0) >= conv2(y, W) - 0.01) && (R == null || o.r >= R)) return `You last did ${nm} at ${W != null ? Wt(W) + " or more" : ""}${R != null ? (W != null ? " for " : "") + pl(R, "rep") + " or more" : ""} on ${when(y)}: ${setT(y, o)}.`;
      let b = null; for (const y of L) for (const o of good(y)) if (!b || (o.w || 0) > (b.o.w || 0)) b = { y, o };
      return `No logged ${nm} set at ${W != null ? Wt(W) : ""}${R != null ? (W != null ? " × " : "") + R + " reps" : ""} or more${pIn}. Your heaviest is ${setT(b.y, b.o)} on ${when(b.y)}.`; }
    const y = L[0]; return `Last ${nm}${pIn}: ${when(y)}, ${sets(y).map(o => setT(y, o)).join(", ")}.`;
  };

  /* ===== AF106 gym passport: a stamp for each gym with a logged session (the session's gym as Records use it: a machine
     variant's gym, else the day's gym mark, else your main gym). The city is typed by you: turning a place into a city
     needs a map service, and the free ones need credit lines. */
  const passport = () => { const by = new Map();
    for (const y of done()) { const g = rowGym(y); if (!g) continue; const k = (y.arch || 0) + "|" + y.week + "|" + y.day, d = rowDate(y); const o = by.get(g) || { s: new Set(), first: d }; o.s.add(k); if (d < o.first) o.first = d; by.set(g, o); }
    const cities = X().city || {}, list = [...by].map(([id, o]) => ({ id, g: gymBy(id), n: o.s.size, first: o.first })).filter(o => o.g).sort((a, b) => a.first - b.first);
    const cs = [...new Set(list.map(o => (cities[o.id] || "").trim()).filter(Boolean))];
    if (!list.length) return `<p class="sub">${gyms().length ? "Your gyms get a stamp after your first logged session there." : "Add your gym in Me › Gyms. Each gym gets a stamp after your first logged session there."}</p>`;
    return `<p class="sub">${pl(list.length, "gym")}${cs.length ? ` in ${pl(cs.length, "city", "cities")}` : ""}.</p><div class="exstamps">${list.map((o, i) => `<div class="exstamp" style="--rot:${[-6, 4, -2, 7, -8, 3][i % 6]}deg"><b>${esc(o.g.name)}</b><span>${esc(cities[o.id] || "")}</span><span>Since ${esc(o.first.toLocaleDateString("en-GB", { month: "short", year: "numeric" }))}</span><span>${pl(o.n, "session")}</span></div>`).join("")}</div>
      <details class="how"><summary>Add the city to a stamp</summary>${list.map(o => `<label class="exform"><span>${esc(o.g.name)}</span><input type="text" class="txt" maxlength="30" data-xc="${esc(o.id)}" value="${esc(cities[o.id] || "")}" placeholder="City" aria-label="City of ${esc(o.g.name)}"></label>`).join("")}</details>`; };

  /* ===== AF160 event countdown. The meet (Progress › SBD) and the Hybrid race keep their own fields; this adds any other
     date (a holiday, a wedding) and shows the next one of all of them on Plan: days and weeks left, and where it falls
     against this block. */
  const events = () => { const out = (X().ev || []).map((e, i) => ({ n: e.n, d: new Date(e.d + "T00:00:00"), i }));
    const p = settings.pl; if (p && p.date && !u18()) out.push({ n: p.name || "Your meet", d: new Date(p.date + "T00:00:00"), src: "meet" });
    const r = (settings.ttIron || {}).race; if (r && r.d && !u18()) out.push({ n: "Your race", d: new Date(r.d + "T00:00:00"), src: "race" });
    return out.filter(e => !isNaN(e.d)).sort((a, b) => a.d - b.d); };
  const evLine = () => { const t = today0(), e = events().find(v => v.d >= t); if (!e) return "";
    const days = Math.round((e.d - t) / dayMs), wk = Math.floor(days / 7), mw = maxWeek(), end = mw >= 1 ? dateForIndex(mw * 7 + 3) : null;
    const wkOf = Math.floor((Math.round((e.d - dateForIndex(4)) / dayMs)) / 7) + 1;
    const where = end && e.d <= end && wkOf >= 1 ? `It falls in week ${wkOf} of ${mw} of this block.` : end ? `This block ends on ${fmtD(end)}, ${pl(Math.max(0, Math.round((e.d - end) / dayMs)), "day")} before it.` : "";
    return `<div class="exev" role="status"><b>${esc(e.n)}</b> · ${esc(fmtD(e.d))} · ${days === 0 ? "today" : pl(days, "day") + (wk ? ` (${wk} week${wk > 1 ? "s" : ""}${days % 7 ? ` ${pl(days % 7, "day")}` : ""})` : "") + " to go"}. ${where}</div>`; };
  const evRows = () => { const E = events();
    return `<ul class="exlist">${E.map(e => `<li><span><b>${esc(e.n)}</b> · ${esc(fmtD(e.d))}</span>${e.src ? `<span class="sub">${e.src === "meet" ? "Set in Progress › SBD" : "Set in Hybrid"}</span>` : `<button type="button" class="linkbtn" data-xa="evdel" data-v="${e.i}" aria-label="Remove ${esc(e.n)}">Remove</button>`}</li>`).join("") || `<li class="sub">No dates yet.</li>`}</ul>
      <div class="exform"><input type="text" class="txt" id="exEvN" maxlength="30" placeholder="Holiday" aria-label="Event name"><input type="date" class="txt" id="exEvD" aria-label="Event date"></div><button type="button" class="btn alt" data-xa="evadd">Add date</button>`; };

  /* ===== AF177 belt size from the waist tape. Ranges from the makers' public size charts (21 Dec 2026): SBD belts
     (cm, us.sbdapparel.com/pages/belts-1), Rogue Ohio belt (inches, roguefitness.com), Gymreapers 10mm lever belt
     (core, cm). Belts sit just above the navel, measured with the stomach braced; your tape reads at the navel relaxed,
     so the answer is a range to check, not a size to buy. Tape is hidden under 18 (Part 7.5), so this is too. */
  const BELTS = [["SBD belt", "cm", [["XS", 57.5, 70], ["S", 65, 80], ["M", 72.5, 90], ["L", 80, 100], ["XL", 87.5, 110], ["2XL", 95, 120], ["3XL", 102.5, 130], ["4XL", 110, 140], ["5XL", 117.5, 150]]],
    ["Rogue Ohio belt", "in", [["S", 21, 28], ["M", 26, 33], ["L", 31, 37], ["XL", 34, 41], ["XXL", 38, 45]]],
    ["Gymreapers 10mm lever belt", "cm", [["XS", 61, 79], ["S", 66, 84], ["M", 76, 91], ["L", 86, 104], ["XL", 97, 114], ["2XL", 99, 117]]]];
  const belt = () => { if (u18() || calmMode()) return "";
    const w = tapeRows().filter(t => /waist/i.test(t.site) && tMean(t) != null).sort((a, b) => b.week - a.week)[0];
    if (!w) return `<p class="sub">Add a waist reading in Body › Measurements and the sizes show here.</p>`;
    const cm = tMean(w), fit = ([, u, S]) => { const v = u === "in" ? cm / 2.54 : cm, ok = S.filter(s => v >= s[1] && v <= s[2]); const mid = ok.slice().sort((a, b) => Math.abs(v - (a[1] + a[2]) / 2) - Math.abs(v - (b[1] + b[2]) / 2))[0]; return ok.length ? ok.map(s => s[0] === mid[0] ? `<b>${s[0]}</b>` : s[0]).join(" or ") : "Outside the chart"; };
    return `<p class="sub">Your last waist reading: ${fmtKg(Math.round(cm * 10) / 10)} cm (${fmtKg(Math.round(cm / 2.54 * 10) / 10)} in). Sizes whose range holds it; the bold one has you nearest the middle, which leaves room either way.</p>
      <table class="t exbelt"><tr><th>Belt</th><th>Size</th></tr>${BELTS.map(b => `<tr><td>${b[0]}</td><td>${fit(b)}</td></tr>`).join("")}</table>
      <p class="sub">Makers measure where the belt sits, just above the navel, with your stomach braced. Measure there once before you buy and check the maker's own chart.</p>`; };

  /* ===== AF165 story pictures (six 9:16 looks) and AF172 the block-week photo frame. The share card and the sticker stay
     as they are; these open from "More" on the session summary. */
  let stTpl = 0, photo = null, frPhoto = null;
  const TPL = ["Plain", "Card", "Big number", "Receipt", "Photo", "Dark"];
  // an assisted lift is the top lift only when it is the only kind this week: the machine carries a part of it, and with no bodyweight that part is not known
  const weekTop = () => { const g = G(), L = done().filter(y => !y.arch && y.week === g.week), R = L.filter(y => !A.assistK(y) && good(y).some(o => o.e > 0)); let b = null; for (const y of R.length ? R : L) for (const o of good(y)) if (o.e > 0 && (!b || o.e > b.o.e)) b = { y, o }; return b; };
  const blockNo = () => Math.max(0, ...((G().D || {}).hist || []).map(h => +h.n || 0)) + 1;
  const loadImg = f => new Promise((res, rej) => { const i = new Image(); const u = URL.createObjectURL(f); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(); }; i.src = u; });
  const cover = (g, im, x, y, w, h) => { const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h); };
  async function story(t) {
    try { await document.fonts.ready; } catch (_) {}
    const F = stickerFacts(), W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const ac = cssCol("--orange", "#FF5A1F"), cy = cssCol("--cyan", "#19D3DA"), DG = "'Dela Gothic One', sans-serif", MO = "'Space Mono', monospace", IN = "Inter, sans-serif";
    const T = (s, x, y, font, col, al = "left", maxW) => { g.font = font; g.fillStyle = col; g.textAlign = al; let tt = String(s); if (maxW) while (g.measureText(tt).width > maxW && tt.length > 4) tt = tt.slice(0, -2) + "…"; g.fillText(tt, x, y); };
    const top = F.top ? `${shortName(F.top.x)} ${F.setTxt(F.top.x, F.top.w, F.top.r)}` : "", bests = F.f.prs.length, nm = F.nm.toUpperCase();
    // as on the sticker, a day with no new best never prints a zero
    const stats = [["Volume", F.vol], ["Sets", String(F.sets)]].concat(bests ? [["New bests", String(bests)]] : [], F.mins ? [["Minutes", String(F.mins)]] : []);
    const statBlock = (x, y, ink, mut) => stats.forEach(([l, v], i) => { const cx = x + (i % 2) * 470, cyy = y + Math.floor(i / 2) * 210; T(l.toUpperCase(), cx, cyy, `700 30px ${MO}`, mut); T(v, cx, cyy + 100, `400 84px ${DG}`, ink, "left", 440); });
    const foot = col => { g.fillStyle = ac; g.beginPath(); g.arc(96, H - 120, 16, 0, 7); g.fill(); T("GYM NUT", 126, H - 108, `700 34px ${MO}`, col); };
    if (t === 0 || t === 5) { const dark = t === 5, ink = dark ? "#ECE8DF" : "#14130F", mut = dark ? "#9D978C" : "#6B665C";
      g.fillStyle = dark ? "#0E0E0E" : "#F3EEE4"; g.fillRect(0, 0, W, H); if (dark) { g.fillStyle = ac; g.fillRect(0, 0, W, 16); }
      T(F.date.toUpperCase(), 80, 220, `700 34px ${MO}`, mut); T(nm, 80, 330, `400 96px ${DG}`, ink, "left", W - 160);
      g.fillStyle = dark ? ac : ink; g.fillRect(80, 390, 160, 10);
      statBlock(80, 560, ink, mut); if (top) { T("TOP SET", 80, 1080, `700 30px ${MO}`, mut); T(top, 80, 1160, `600 56px ${IN}`, ink, "left", W - 160); }
      foot(ink); }
    else if (t === 1) { g.fillStyle = ac; g.fillRect(0, 0, W, H); const x = 80, y = 300, w = W - 160, h = 1180;
      g.fillStyle = "#0E0E0E"; g.fillRect(x + 18, y + 18, w, h); g.fillStyle = "#F3EEE4"; g.fillRect(x, y, w, h); g.lineWidth = 6; g.strokeStyle = "#0E0E0E"; g.strokeRect(x, y, w, h);
      g.fillStyle = cy; g.fillRect(x + 60, y + 70, 260, 56); T("SESSION DONE", x + 76, y + 110, `700 30px ${MO}`, "#0E0E0E");
      T(nm, x + 60, y + 250, `400 84px ${DG}`, "#14130F", "left", w - 120); T(F.date, x + 60, y + 320, `600 36px ${IN}`, "#6B665C");
      statBlock(x + 60, y + 470, "#14130F", "#6B665C"); if (top) { T("TOP SET", x + 60, y + h - 150, `700 30px ${MO}`, "#6B665C"); T(top, x + 60, y + h - 80, `600 44px ${IN}`, "#14130F", "left", w - 120); }
      foot("#0E0E0E"); }
    else if (t === 2) { g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H); const big = F.f.ton >= 1000 ? fmtKg(Math.round(F.f.ton / 100) / 10) : String(Math.round(F.f.ton)), unit = F.f.ton >= 1000 ? "TONNES MOVED" : "KG MOVED";
      let fs = 420; g.font = `400 ${fs}px ${DG}`; while (g.measureText(big).width > W - 120 && fs > 120) { fs -= 10; g.font = `400 ${fs}px ${DG}`; }
      T(nm, 80, 300, `400 64px ${DG}`, "#ECE8DF", "left", W - 160); T(F.date.toUpperCase(), 80, 370, `700 30px ${MO}`, "#9D978C");
      T(big, 60, 1050, `400 ${fs}px ${DG}`, ac); T(unit, 70, 1140, `700 40px ${MO}`, cy);
      T(`${pl(F.sets, "set")}${bests ? ` · ${pl(bests, "new best")}` : ""}${F.mins ? ` · ${F.mins} min` : ""}`, 80, 1300, `600 48px ${IN}`, "#ECE8DF", "left", W - 160); foot("#ECE8DF"); }
    else if (t === 3) { g.fillStyle = "#E9E4D8"; g.fillRect(0, 0, W, H); const x = 150, w = W - 300, nL = Math.min(10, F.rs.filter(v => loggedSets(v)).length), ph = 560 + nL * 56 + (F.mins ? 3 : 2) * 58 + (F.f.prs.length ? 60 : 0) + 150, top0 = Math.max(80, (H - ph) / 2);
      g.fillStyle = "#FFFDF8"; g.fillRect(x, top0, w, ph);
      let y = top0 + 140; const line = () => { g.setLineDash([12, 10]); g.strokeStyle = "#14130F"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 50, y); g.lineTo(x + w - 50, y); g.stroke(); g.setLineDash([]); y += 60; };
      T("GYM NUT", W / 2, y, `700 54px ${MO}`, "#14130F", "center"); y += 60; T(F.nm, W / 2, y, `700 32px ${MO}`, "#14130F", "center", w - 100); y += 50; T(F.date, W / 2, y, `700 28px ${MO}`, "#6B665C", "center"); y += 50; line();
      const pr = new Set(F.f.prs);
      for (const x2 of F.rs.filter(v => loggedSets(v)).slice(0, 10)) { const b = F.best(x2); T(shortName(x2).toUpperCase() + (pr.has(x2) ? " *" : ""), x + 50, y, `700 28px ${MO}`, "#14130F", "left", w * 0.58); if (b) T(F.setTxt(x2, b.w, b.r), x + w - 50, y, `700 28px ${MO}`, "#14130F", "right"); y += 56; }
      y += 10; line(); [["SETS", String(F.sets)], ["VOLUME", F.vol]].concat(F.mins ? [["TIME", F.mins + " MIN"]] : []).forEach(([a, b]) => { T(a, x + 50, y, `700 32px ${MO}`, "#14130F"); T(b, x + w - 50, y, `700 32px ${MO}`, "#14130F", "right"); y += 58; });
      if (pr.size) { T("* NEW BEST", x + 50, y + 10, `700 26px ${MO}`, "#6B665C"); y += 60; }
      line(); T("THANK YOU FOR LIFTING", W / 2, y + 20, `700 30px ${MO}`, "#14130F", "center"); }
    else { g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H);
      if (photo) cover(g, photo, 0, 0, W, 1100); else { g.fillStyle = "#2A2926"; g.fillRect(0, 0, W, 1100); T(`${tapWord(1)} “Choose photo” below`, W / 2, 560, `600 44px ${IN}`, "#9D978C", "center"); }
      g.fillStyle = ac; g.fillRect(0, 1100, W, 14); T(nm, 80, 1250, `400 72px ${DG}`, "#ECE8DF", "left", W - 160); T(F.date.toUpperCase(), 80, 1320, `700 30px ${MO}`, "#9D978C");
      statBlock(80, 1440, "#ECE8DF", "#9D978C"); }
    return c; }
  async function frame() {
    try { await document.fonts.ready; } catch (_) {}
    const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), ac = cssCol("--orange", "#FF5A1F"), b = weekTop(), wk = G().week;
    g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H);
    if (frPhoto) cover(g, frPhoto, 36, 36, W - 72, H - 72); else { g.fillStyle = "#2A2926"; g.fillRect(36, 36, W - 72, H - 72); g.font = "600 40px Inter, sans-serif"; g.fillStyle = "#9D978C"; g.textAlign = "center"; g.fillText(`${tapWord(1)} “Choose photo” below`, W / 2, H / 2); }
    g.lineWidth = 36; g.strokeStyle = "#0E0E0E"; g.strokeRect(18, 18, W - 36, H - 36); g.fillStyle = ac; g.fillRect(36, H - 250, W - 72, 10);
    const gr = g.createLinearGradient(0, H - 420, 0, H - 36); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.75)"); g.fillStyle = gr; g.fillRect(36, H - 420, W - 72, 384);
    g.textAlign = "left"; g.fillStyle = "#fff"; g.font = "400 76px 'Dela Gothic One', sans-serif"; g.fillText(`BLOCK ${blockNo()} · ${wk === 0 ? "INTRO" : "WEEK " + wk}`, 80, H - 140, W - 160);
    g.font = "600 40px Inter, sans-serif"; g.fillText(b ? `Top lift this week: ${shortName(b.y)} ${fmtL(mk(b.y), b.o.w)} × ${b.o.r}` : "No lifts logged this week yet", 80, H - 72, W - 160);
    g.fillStyle = ac; g.fillRect(W - 210, 36, 174, 60); g.fillStyle = "#0E0E0E"; g.font = "700 30px 'Space Mono', monospace"; g.textAlign = "center"; g.fillText("GYM NUT", W - 123, 77);
    return c; }
  const shareCanvas = async (c, name) => { const blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = name; document.body.append(a); a.click(); a.remove(); };
  const shareOpen = async () => {
    const el = sheet("exshare", "Share more", `<section class="card"><h2>Story picture</h2><p class="sub">A tall 9:16 picture for a story. Six looks.</p>
      <div class="chips" role="group" aria-label="Look">${TPL.map((t, i) => `<button type="button" data-xa="tpl" data-v="${i}" class="${i === stTpl ? "on" : ""}" aria-pressed="${i === stTpl}">${t}</button>`).join("")}</div>
      <img class="exprev" id="exStoryImg" alt="Story picture preview" width="270" height="480">
      <div class="ssbtns" style="display:flex;gap:10px"><label class="btn alt" id="exPhBtn"${stTpl === 4 ? "" : " hidden"}>Choose photo<input type="file" accept="image/*" data-xa="ph" hidden></label><button type="button" class="btn" data-xa="stshare">Share picture</button></div></section>
      <section class="card"><h2>Week photo frame</h2><p class="sub">A frame for a gym photo with “Block ${blockNo()} · ${G().week === 0 ? "Intro" : "Week " + G().week}” and your top lift of the week.</p>
      <img class="exprev" id="exFrameImg" alt="Photo frame preview" width="270" height="338">
      <div class="ssbtns" style="display:flex;gap:10px"><label class="btn alt">Choose photo<input type="file" accept="image/*" data-xa="fph" hidden></label><button type="button" class="btn" data-xa="frshare">Share frame</button></div></section>`);
    await prev(); };
  const prev = async () => { const a = $("exStoryImg"), b = $("exFrameImg"); if (a) a.src = (await story(stTpl)).toDataURL("image/png"); if (b) b.src = (await frame()).toDataURL("image/png"); };

  /* ===== AF189 tablet (768 to 1099 px, phone layout): Train shows the card on the left and that lift's history on the
     right. The PC layout (desktop.css, 1100 px and up with a mouse) is not touched. */
  let tabDeck = null, tabKey = "";
  const tabHist = () => { const el = $("exTab"), dk = document.querySelector("#view .deck"); if (!el || !dk) return;
    const r = dk.getBoundingClientRect(), mid = r.left + r.width / 2, cards = [...dk.querySelectorAll(".card[data-i]")];
    const c = cards.sort((p, q) => Math.abs(p.getBoundingClientRect().left + p.offsetWidth / 2 - mid) - Math.abs(q.getBoundingClientRect().left + q.offsetWidth / 2 - mid))[0];
    const x = c && G().rows[+c.dataset.i]; if (!x) { el.innerHTML = ""; return; } const k = histKey(x.plain); if (k === tabKey && el.innerHTML) return; tabKey = k;
    const L = done().filter(y => keyOf(y) === k).sort((a, b) => tkey(b) - tkey(a)).slice(0, 8);
    el.innerHTML = `<h2>History</h2><div class="sub">${esc(nice(x.plain))}</div>${L.map(y => `<div class="hrow"><b>${esc(fmtD(rowDate(y)))}</b><div class="sub">${sets(y).map(o => esc((o.w != null ? fmtL(mk(y), o.w) + " × " : "") + o.r)).join(", ")}</div></div>`).join("") || `<p class="sub">No earlier sessions of this exercise.</p>`}<button type="button" class="linkbtn" data-xa="tabfull" data-v="${esc(c.dataset.i)}">All sessions</button>`; };
  const tabSet = route => { const on = route === "train" && innerWidth >= 768 && innerWidth <= 1099 && !isDsk(); document.documentElement.classList.toggle("extab", on);
    if (!on) return; const v = $("view"); if (!v || !v.querySelector(".deck")) return; let a = $("exTab"); if (!a) { a = document.createElement("aside"); a.id = "exTab"; a.className = "card"; a.setAttribute("aria-label", "History of this lift"); }
    if (a.parentNode !== v) v.prepend(a); a.style.gridRow = [...v.children].filter(e => e !== a).indexOf(v.querySelector(".deck")) + 1 + " / span 40"; tabKey = ""; tabHist(); const dk = v.querySelector(".deck"); if (dk !== tabDeck) { tabDeck = dk; let raf = 0; dk.addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tabHist); }, { passive: true }); } };
  addEventListener("resize", () => tabSet(G().route));

  const after = route => { oneApply(); tabSet(route); const v = $("view"); if (!v) return;
    if (route === "plan" && !v.querySelector(".exev")) v.insertAdjacentHTML("afterbegin", evLine());
    if (route === "train" && dayRows(G().week, G().day).length) { const dk = v.querySelector(".deck"), put = t => dk ? dk.insertAdjacentHTML("beforebegin", t) : v.insertAdjacentHTML("afterbegin", t);
      // the rest alert question goes under the deck, so the sets keep their place
      if (!v.querySelector(".exrestask") && dk) dk.insertAdjacentHTML("afterend", restCard()); if (X().tagsOn && !v.querySelector(".extags")) put(tagsRow()); } };
  const card = (x, i, h) => {
    if (["kg", "lb"].includes(unitOf(mk(x)))) { const u = lbv(mk(x)) ? "lb" : unitOf(mk(x)), ld = (h.match(/value="([^"]*)" data-a="load"/) || [])[1] || "";
      if (u === "lb") h = h.replace(/(<label for="ld\d+"[^>]*>)(Load kg|Kg|Added kg)/, (m, a, b) => a + ({ "Load kg": "Load lb", Kg: "Lb", "Added kg": "Added lb" })[b]);
      if (u !== myU()) h = h.replace(/(data-a="ld\+"[^>]*>\+<\/button><\/div>)/, `$1<p class="exconv" data-exconv="${u}" aria-live="polite">${conv(ld, u)}</p>`);
      if (unitOK(x)) { const used = done().some(y => mk(y) === mk(x));   // a unit change would re-read every logged set, so it is offered only before the first one
        h = h.replace(`<p class="sub">Mix and match how you did it. The app works out the load from it.</p>`, m => m + (used ? `<p class="sub exunit">Weights on this lift are in ${u}. The unit can change only before the first logged set, so your history keeps its meaning.</p>` : `<div class="exunit" role="group" aria-label="Unit for this lift"><span>Weights on this lift in</span>${["kg", "lb"].map(v => `<button type="button" class="${u === v ? "on" : ""}" data-xa="unit" data-v="${v}" aria-pressed="${u === v}">${v}</button>`).join("")}</div>`)); } }
    if (X().stars) { h = h.replace(`<div class="notes">`, starRow(x) + `<div class="notes">`);
      const st = X().st || {}; h = h.replace(/(<select data-a="swap"[^>]*><option value="">Swap…<\/option>)((?:<option>[^<]*<\/option>)+)/, (m, a, b) => a + [...b.matchAll(/<option>([^<]*)<\/option>/g)].map(o => o[1]).map(n => [n, st[n.replace(/&amp;/g, "&")] || 0]).sort((p, q) => q[1] - p[1]).map(([n, s]) => `<option value="${n}">${n}${s ? ` · ${s}★` : ""}</option>`).join("")); }
    if (loggedSets(x)) h = h.replace(`<div class="notes">`, `<button type="button" class="linkbtn exvn" data-xa="vnote">Voice note on a set</button><div class="notes">`);
    return h; };
  const me = meSec => {
    const t = X().tags || [];
    const sw = (k, l, u, keys) => `<div class="f wide" data-k="${keys}"><label>${l}<span class="u">${u}</span></label><div class="chips eq" style="--n:2"><button type="button" data-xa="sw" data-k="${k}" data-v="0" class="${X()[k] ? "" : "on"}">Off</button><button type="button" data-xa="sw" data-k="${k}" data-v="1" class="${X()[k] ? "on" : ""}">On</button></div></div>`;
    let h = meSec("extra", [X().one && "One-hand", X().stars && "Stars", X().tagsOn && "Tags", restOn() && "Rest alert"].filter(Boolean).join(" · ") || "Optional tools, all off",
      sw("one", "One-hand mode", "On a phone or tablet the header and its buttons move down above the tab bar, so you reach everything with your thumb.", "one hand thumb reach bottom big phone layout") +
      restRow() +
      sw("stars", "Machine stars", "Rate each machine from 1 to 5 stars on its card. Swap lists show your best-rated first.", "machine stars rating rate favourite") +
      sw("tagsOn", "Your own tags", "Tag a session day with your own training words, like late coffee or early shift. After 3 tagged sessions, Me › Your log shows how your lifts went on those days.", "tags own custom label late coffee shift") +
      (X().tagsOn ? `<div class="f wide" data-k="tags own custom"><label>Your tags<span class="u">Up to 8. Training words only.</span></label><ul class="exlist">${t.map((w, i) => `<li><span>${esc(w)}</span><button type="button" class="linkbtn" data-xa="tagdel" data-v="${i}" aria-label="Remove tag ${esc(w)}">Remove</button></li>`).join("")}</ul>${t.length < 8 ? `<div class="exform"><input type="text" class="txt" id="exTagN" maxlength="20" placeholder="e.g. late coffee" aria-label="New tag"><button type="button" class="btn alt" data-xa="tagadd">Add</button></div>` : ""}<p class="sub" id="exTagMsg" role="status"></p></div>` : ""));
    const ts = X().tagsOn && t.length ? tagStats() : [];
    const odds = oddRows();
    h += meSec("logq", "Ask your log, gym passport, dates", `
      <div class="exbox" data-k="ask your log question search when did i last best heaviest how many"><h3>Ask your log</h3><p class="sub">Ask in plain words, like “when did I last bench 100?”, “best squat”, “how many sessions this month?”. Answered on this phone from your log.</p>
        <form class="exask" data-xa="askf"><input type="text" class="txt" id="exAskQ" maxlength="80" placeholder="When did I last bench 100?" aria-label="Your question" enterkeyhint="search"><button type="submit" class="btn alt">Ask</button></form><div class="exans" id="exAskA" role="status" hidden></div></div>
      <div class="exbox" data-k="event countdown date holiday meet race wedding weeks left"><h3>Dates to count down to</h3><p class="sub">The next one shows on Plan with the days and weeks left.</p>${evRows()}</div>
      <div class="exbox" data-k="gym passport stamps city cities places"><h3>Gym passport</h3>${passport()}</div>
      ${ts.length ? `<div class="exbox" data-k="tags results days"><h3>Your tags</h3><ul class="exlist">${ts.map(s => `<li><span><b>${esc(s.w)}</b> · ${pl(s.n, "session")}</span><span class="sub">${s.d == null ? "Needs 3 tagged sessions with lifts you also did on other days" : s.d === 0 ? "Same as your other days" : `Estimated max ${Math.abs(s.d)}% ${s.d > 0 ? "above" : "below"} your other days`}</span></li>`).join("")}</ul></div>` : ""}
      ${u18() || calmMode() ? "" : `<div class="exbox" data-needs="body adult" data-k="belt size waist lifting belt sbd rogue"><h3>Belt size from your tape</h3>${belt()}</div>`}
      <div class="exbox" data-k="odd numbers typo check mistakes"><h3>Odd numbers in your log</h3>${odds.length ? `<p class="sub">Sets far from your usual load on that lift, or over 50 reps. Keep the ones that are right; fix the others on Train in that week.</p><ul class="exlist">${odds.map(o => `<li><span>${esc(nice(o.k))} · ${esc(fmtD(rowDate(o.y)))} · set ${o.o.k + 1}: ${esc((o.o.w != null ? fmtL(mk(o.y), o.o.w) + " × " : "") + o.o.r)}${o.u ? ` <span class="sub">(usual ${esc(fmtKg(o.u))})</span>` : ""}</span><button type="button" class="linkbtn" data-xa="oddok" data-v="${esc(o.id)}">Keep</button></li>`).join("")}</ul>` : `<p class="sub">No set looks like a typo.</p>`}</div>`);
    return h; };

  document.addEventListener("click", async ev => {
    const fb = ev.target.closest("[data-xf] button"); if (fb) { const grp = fb.parentElement; grp.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b === fb); b.setAttribute("aria-pressed", b === fb); }); histApply(fb.closest(".sheet")); return; }
    if (ev.target.closest("[data-act=exshare]")) { shareOpen(); return; }
    const b = ev.target.closest("[data-xa]"); if (!b || b.tagName === "FORM") return; const a = b.dataset.xa, v = b.dataset.v, c = b.closest(".card[data-i]"), x = c && G().rows[+c.dataset.i];
    if (a === "close") { rec?.stop(); b.closest(".sheet")?.classList.remove("on"); return; }
    if (a === "sw") { setX(b.dataset.k, v === "1" || null); haptic("tap"); render(); return; }
    if (a === "rest") { if (v === "1") { await restAsk(true); } else { ls.set("gl.exRest", false); render(); } return; }
    if (a === "restask") { await restAsk(v === "1"); return; }
    if (a === "star" && x) { const st = Object.assign({}, X().st), n = mk(x); st[n] = st[n] === +v ? 0 : +v; if (!st[n]) delete st[n]; setX("st", Object.keys(st).length ? st : null); haptic("tap"); render(); return; }
    if (a === "unit" && x && !done().some(y => mk(y) === mk(x))) { saveMach(mk(x), { 9: wUnit() === "lb" ? (v === "lb" ? "" : v) : v === "kg" ? "" : v }); haptic("tap"); render(); return; }
    if (a === "vnote" && x) { const k = x.s.map((z, j) => z.reps !== "" ? j : -1).filter(j => j >= 0).pop(); vnOpen(x, k); return; }
    if (a === "vnset" && vn) { vn.k = +v; b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); return; }
    if (a === "vnmic") { if (rec) { rec.stop(); return; } const ta = $("exvtext"); rec = new SR(); rec.lang = "en-GB"; rec.interimResults = false;
      rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) ta.value = (ta.value ? ta.value + " " : "") + e.results[i][0].transcript.trim(); };
      rec.onend = () => { rec = null; b.textContent = "● Start talking"; b.classList.remove("on"); }; rec.onerror = () => { ta.placeholder = "The microphone is not available here. Type the note instead."; };
      try { if (navigator.audioSession) navigator.audioSession.type = "auto"; rec.start(); b.textContent = "■ Stop"; b.classList.add("on"); } catch (_) { rec = null; } return; }
    if (a === "vnsave" && vn) { const t = ($("exvtext")?.value || "").trim().replace(/\s*·\s*/g, " ").slice(0, 120); rec?.stop(); if (t) { const o = vn.x, R = G().rows, y = R.includes(o) ? o : R.find(q => q.week === o.week && q.day === o.day && q.plain === o.plain && q.r === o.r) || R.find(q => q.week === o.week && q.day === o.day && q.plain === o.plain);   // a read of the sheet replaces the rows while the window is open
        if (!y) { A.quickMsg("This exercise is no longer in the session, so the note is not saved. Copy it first if you need it."); return; } y.notes = [y.notes, `Set ${vn.k + 1}: ${t}`].filter(Boolean).join(" · "); writeLog(y, "flags"); }
      $("exvoice")?.classList.remove("on"); vn = null; render(); return; }
    if (a === "tagadd") { const i = $("exTagN"), w = (i?.value || "").trim().toLowerCase().replace(/\s+/g, " "), m = $("exTagMsg");
      if (!w) return; if (TAGBAN.test(w)) { if (m) m.textContent = "Use training words, like late coffee or early shift. Body words are not used as tags."; return; }
      const t = X().tags || []; if (!t.includes(w)) setX("tags", [...t, w].slice(0, 8)); render(); return; }
    if (a === "tagdel") { const t = (X().tags || []).slice(), w = t.splice(+v, 1)[0], dt = Object.assign({}, X().dt); for (const d in dt) { dt[d] = dt[d].filter(z => z !== w); if (!dt[d].length) delete dt[d]; } setX("tags", t.length ? t : null); setX("dt", Object.keys(dt).length ? dt : null); render(); return; }
    if (a === "tagday") { const d = dayIso(), dt = Object.assign({}, X().dt), cur = dt[d] || []; dt[d] = cur.includes(v) ? cur.filter(z => z !== v) : [...cur, v]; if (!dt[d].length) delete dt[d];
      const ks = Object.keys(dt).sort(); while (ks.length > 400) delete dt[ks.shift()]; setX("dt", Object.keys(dt).length ? dt : null); haptic("tap"); b.classList.toggle("on"); b.setAttribute("aria-pressed", b.classList.contains("on")); return; }
    if (a === "evadd") { const n = ($("exEvN")?.value || "").trim().slice(0, 30), d = $("exEvD")?.value || ""; if (!n || !/^\d{4}-\d{2}-\d{2}$/.test(d)) { $("exEvN")?.focus(); return; } setX("ev", [...(X().ev || []), { n, d }].sort((p, q) => p.d < q.d ? -1 : 1).slice(-12)); render(); return; }
    if (a === "evdel") { const e = (X().ev || []).slice(); e.splice(+v, 1); setX("ev", e.length ? e : null); render(); return; }
    if (a === "oddok") { setX("oddok", [...(X().oddok || []), v].slice(-200)); render(); return; }
    if (a === "tpl") { stTpl = +v; b.parentElement.querySelectorAll("button").forEach(q => { q.classList.toggle("on", q === b); q.setAttribute("aria-pressed", q === b); }); const pb = $("exPhBtn"); if (pb) pb.hidden = stTpl !== 4; await prev(); return; }
    if (a === "stshare") { shareCanvas(await story(stTpl), "gym-nut-story.png"); return; }
    if (a === "frshare") { shareCanvas(await frame(), "gym-nut-week-frame.png"); return; }
    if (a === "tabfull") { const y = G().rows[+v]; if (y) openHistory(y); return; }
  });
  document.addEventListener("change", async ev => { const t = ev.target;
    if (t.dataset?.xa === "ph" || t.dataset?.xa === "fph") { const f = t.files && t.files[0]; if (!f) return; try { const im = await loadImg(f); if (t.dataset.xa === "ph") photo = im; else frPhoto = im; await prev(); } catch (_) {} return; }
    if (t.dataset?.xc != null) { const c = Object.assign({}, X().city); const v = t.value.trim().slice(0, 30); if (v) c[t.dataset.xc] = v; else delete c[t.dataset.xc]; setX("city", Object.keys(c).length ? c : null); render(); }
  });
  document.addEventListener("input", ev => { const t = ev.target; if (t.dataset?.a !== "load") return; const p = t.closest(".card")?.querySelector("[data-exconv]"); if (p) p.textContent = conv(t.value, p.dataset.exconv); });
  document.addEventListener("submit", ev => { if (ev.target.dataset?.xa !== "askf") return; ev.preventDefault(); const q = $("exAskQ")?.value || "", o = $("exAskA"); if (!o) return; o.textContent = ask(q); o.hidden = !o.textContent; });

  return { after, card, hist, me, odd, ask, story, frame, restBody, tagStats, oddRows, evLine };
};
