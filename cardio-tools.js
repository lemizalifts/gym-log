/* AF batch 3, Cardio tools (Kyle's yes on the 200-features page, built 22 Dec): one card under the cardio quick log
   (Train › Cardio and Plan › Cardio) with four tools. Loaded only when someone taps "Cardio tools" (app.js: ctLoad),
   so the start files stay inside their size budget.
   AF123 Interval timer builder: Intervals, Rounds, EMOM and AMRAP run on the Conditioning round timer in tt.js (no
     second timer). Stored as bouts × bout time, effort, rest and modality, the record the Conditioning Encyclopedia
     asks for (4.1, Grade D). Talk test is not used for bouts under 2 min (3.6); first interval session: half the bouts,
     hard but not all-out (4.11, Grade D).
   AF125 Incline walk presets: saved treadmill settings (incline, speed, minutes); one tap fills the quick log.
     Starter preset 12-3-30 (12% incline, 3 mph = 4.8 km/h, 30 min; Cleveland Clinic).
   AF127 Rower split tool: 500 m split, watts, speed and 2 km time for a rower or ski erg. Concept2's published
     formula: watts = 2.80 / pace³, pace in seconds per metre.
   AF130 GPX import: a .gpx file from a watch is read on this device; only the summary (distance, time, pace, climb)
     is saved to the Cardio tab. The route line is drawn from the file's own points, with no map tiles.
   Storage: settings.ctB (last build), settings.ctWalk (presets). Sessions are rows of the Cardio tab with the extra
   fields as JSON in column K ("More"), written by tt.js's addRow (the same save path as runs and conditioning). */
"use strict";
window.GN_CT = A => {
  const { $, esc, num } = A, S = () => A.settings;
  const st = { open: true, tool: "int", res: null, gpx: null, eff: "mod", gEff: "easy" };
  const go = () => A.render();
  const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  const pTime = v => { const p = String(v || "").trim().split(":").map(Number); if (!p.length || p.some(x => !isFinite(x) || x < 0)) return 0; return p.reduce((a, x) => a * 60 + x, 0); };
  const r1 = v => Math.round(v * 10) / 10;
  const seg = (key, opts, cur) => `<div class="cl-seg ct-seg" style="--n:${opts.length}" data-ctk="${key}">${opts.map(([v, l, d]) => `<button type="button" data-v="${esc(v)}" class="${String(cur) === String(v) ? "on" : ""}" aria-pressed="${String(cur) === String(v)}">${esc(l)}${d ? `<small>${esc(d)}</small>` : ""}</button>`).join("")}</div>`;
  const fld = (id, lab, val, unit, mode = "numeric") => `<label class="cl-f"><span class="cl-lab">${lab}</span><input id="${id}" class="cl-in" inputmode="${mode}" value="${esc(String(val ?? ""))}"${unit ? ` aria-label="${esc(lab)}, ${unit}"` : ""}></label>`;
  const EFF = [["easy", "Easy", "full sentences"], ["mod", "Moderate", "short sentences"], ["hard", "Hard", "a few words"]];

  /* ============ AF123 Interval timer builder ============ */
  const FM = [["int", "Intervals"], ["rnd", "Rounds"], ["emom", "EMOM"], ["amrap", "AMRAP"]];
  const MODS = ["Run", "Bike", "Rower", "Cross-trainer", "Stair climber", "Other", "Conditioning"];
  const PRESETS = [   // [label, build]
    ["4 × 4 min", { fmt: "int", work: 240, rest: 180, rounds: 4 }],
    ["10 × 1 min", { fmt: "int", work: 60, rest: 60, rounds: 10 }],
    ["EMOM 12 min", { fmt: "emom", every: 60, rounds: 12 }],
    ["AMRAP 12 min", { fmt: "amrap", cap: 12 }]];
  const B = () => Object.assign({ fmt: "int", work: 60, rest: 60, rounds: 8, sets: 3, setRest: 120, every: 60, cap: 12, mod: "Bike", what: "", warm: 1 }, S().ctB || {});
  const toSess = b => {   // the session object tt.js's timer runs (tt.js segs/totalSec)
    const what = String(b.what || "").trim().slice(0, 60), stn = [{ id: "ct", n: what || (b.mod === "Conditioning" ? "Work" : b.mod), a: "" }];
    if (b.fmt === "int") return { fmt: "int", work: b.work, rest: b.rest, rounds: 1, sets: b.rounds, setRest: b.rest, st: stn };   // one bout per pass, so the timer counts bouts done
    if (b.fmt === "rnd") return { fmt: "int", work: b.work, rest: b.rest, rounds: b.rounds, sets: b.sets, setRest: b.setRest, st: stn };
    if (b.fmt === "emom") return { fmt: "emom", every: b.every, rounds: b.rounds, st: stn };
    return { fmt: "amrap", cap: b.cap * 60, st: stn };
  };
  const total = b => { const s = toSess(b); return s.fmt === "int" ? s.sets * (s.rounds * (s.work + s.rest) - s.rest) + (s.sets - 1) * s.setRest : s.fmt === "emom" ? s.rounds * s.every : s.cap; };
  const okB = b => b.fmt === "amrap" ? b.cap >= 1 && b.cap <= 90 : b.fmt === "emom" ? b.every >= 10 && b.rounds >= 1 && b.rounds <= 120 : b.work >= 5 && b.work <= 3600 && b.rest >= 0 && b.rest <= 1800 && b.rounds >= 1 && b.rounds <= 60 && (b.fmt === "int" || (b.sets >= 1 && b.sets <= 20 && b.setRest >= 0 && b.setRest <= 1800));
  const readB = () => { const b = B(), v = id => $(id) ? pTime($(id).value) : null, n = id => $(id) ? Math.round(num($(id).value)) : null;
    if (b.fmt === "emom") { b.every = v("ctEv") ?? b.every; b.rounds = n("ctRn") ?? b.rounds; }
    else if (b.fmt === "amrap") b.cap = n("ctCap") ?? b.cap;
    else { b.work = v("ctW") ?? b.work; b.rest = v("ctR") ?? b.rest; b.rounds = n("ctRn") ?? b.rounds; if (b.fmt === "rnd") { b.sets = n("ctSets") ?? b.sets; b.setRest = v("ctSR") ?? b.setRest; } }
    if ($("ctWhat")) b.what = $("ctWhat").value.slice(0, 60); if ($("ctWarm")) b.warm = $("ctWarm").checked ? 1 : 0; return b; };
  const sumTxt = b => okB(b) ? `Total ${mmss(total(b))}${b.warm ? " plus 8 min of warm-up and cool-down" : ""}.` : "Check the numbers: each part needs a time and a count.";
  const hadHard = () => (A.D().cardio || []).some(r => r && r[3] === "hard");
  function intView() {
    if (st.res) return resView();
    const b = B(), t = x => mmss(x);
    const flds = b.fmt === "emom" ? `<div class="cl-g2">${fld("ctEv", "Every (m:ss)", t(b.every), "minutes and seconds", "text")}${fld("ctRn", "Minutes, rounds", b.rounds)}</div><p class="hint">At the start of each period, do the work, then rest until the next one starts.</p>`
      : b.fmt === "amrap" ? `<div class="cl-g2">${fld("ctCap", "Time cap, min", b.cap)}</div><p class="hint">As many rounds as you can in the time. ${A.tapWord(1)} +1 round on the timer after each round.</p>`
      : `<div class="cl-g2">${fld("ctW", "Work (m:ss)", t(b.work), "minutes and seconds", "text")}${fld("ctR", "Rest (m:ss)", t(b.rest), "minutes and seconds", "text")}</div><div class="cl-g2">${fld("ctRn", b.fmt === "rnd" ? "Bouts per round" : "Bouts", b.rounds)}${b.fmt === "rnd" ? fld("ctSets", "Rounds", b.sets) : ""}</div>${b.fmt === "rnd" ? `<div class="cl-g2">${fld("ctSR", "Rest between rounds", t(b.setRest), "minutes and seconds", "text")}</div>` : ""}`;
    return `<div class="ct-pre" aria-label="Ready-made sessions">${PRESETS.map(([l], i) => `<button type="button" class="btn alt sm" data-ctp="${i}">${esc(l)}</button>`).join("")}</div>
      <div class="cl-lab ct-l">Format</div>${seg("fmt", FM, b.fmt)}
      <div class="cl-lab ct-l">On</div><div class="chips ct-ch" data-ctk="mod">${MODS.map(m => `<button type="button" data-v="${esc(m)}" class="${b.mod === m ? "on" : ""}" aria-pressed="${b.mod === m}">${esc(m === "Conditioning" ? "Circuit" : m)}</button>`).join("")}</div>
      ${flds}
      <label class="cl-f ct-l"><span class="cl-lab">What you do (optional)</span><input id="ctWhat" class="cl-in t" maxlength="60" value="${esc(b.what || "")}" placeholder="${b.mod === "Conditioning" ? "10 burpees, 15 air squats" : "e.g. 200 W, or 12 km/h"}"></label>
      <label class="calchk"><input type="checkbox" id="ctWarm"${b.warm ? " checked" : ""}> Add the 5-minute warm-up and 3-minute cool-down</label>
      <p class="sub" id="ctSum" aria-live="polite">${sumTxt(b)}</p>
      ${hadHard() ? "" : `<p class="hint">Your first interval session: do about half the bouts, hard but not all-out.</p>`}
      <button type="button" class="btn full" data-ct="istart">Start the timer</button>
      <p class="hint">The timer keeps the screen awake. ${S().sound === false ? "It beeps in the last 3 seconds of each part once Rest timer sound is on in Settings." : "It beeps in the last 3 seconds of each part."}</p>`;
  }
  function resView() {
    const r = st.res, b = r.b, short = b.fmt === "amrap" || (b.fmt === "emom" ? b.every < 120 : b.work < 120);
    const n = b.fmt === "amrap" ? `${fld("ctRr", "Full rounds", r.rounds)}${fld("ctRx", "Extra reps", 0)}` : fld("ctRd", b.fmt === "emom" ? "Periods done" : b.fmt === "rnd" ? "Rounds done" : "Bouts done", r.done);
    return `<h3 class="ct-h">Session done: ${esc(r.title)}</h3><p class="sub">${mmss(r.sec)} in all, ${mmss(r.work)} of work.</p>
      <div class="cl-g2">${n}</div>
      <div class="cl-lab ct-l">How hard</div>${seg("eff", EFF, st.eff)}
      <p class="hint">${short ? "In work bouts under 2 minutes the talk test does not work. Pick how hard the work bouts felt." : "Pick by the talk test in the work bouts: how much could you say?"}</p>
      <label class="calchk"><input type="checkbox" id="ctLegs"${["Run", "Bike", "Rower", "Stair climber", "Cross-trainer"].includes(b.mod) ? " checked" : ""}> Legs worked hard</label>
      <div class="ct-2"><button type="button" class="btn" data-ct="isave">Save session</button><button type="button" class="btn alt" data-ct="idrop">Do not save</button></div>`;
  }
  const titleOf = b => b.fmt === "amrap" ? `AMRAP ${b.cap} min` : b.fmt === "emom" ? `EMOM ${b.rounds} × ${mmss(b.every)}` : b.fmt === "rnd" ? `${b.sets} rounds of ${b.rounds} × ${mmss(b.work)} on, ${mmss(b.rest)} off` : `${b.rounds} × ${mmss(b.work)} on, ${mmss(b.rest)} off`;
  async function iStart() { if (iStart.busy) return; iStart.busy = 1; try { await iStart1(); } finally { iStart.busy = 0; } }   // a second tap while tt.js loads would start a second clock
  async function iStart1() {
    const b = readB(); if (!okB(b)) { A.quickMsg("Check the numbers: each part needs a time and a count."); return; }
    S().ctB = b; A.saveSettings(); A.audioInit();
    const tt = await A.tt(); if (!tt || !tt.timerOpen) { A.quickMsg("The timer could not load. Try again when you are online."); return; }
    tt.timerOpen(toSess(b), { warm: !!b.warm, cool: !!b.warm, done: T => {   // tt.js tDone hands the finished timer here
      const res = T.res || {}, ran = Math.round(T.el || 0);
      if (ran < 20) { go(); return; }   // ended in the first seconds: nothing to save
      st.res = { b, title: titleOf(b), sec: ran, work: Math.round(T.work || 0), done: res.done ?? 0, plan: res.plan ?? 0, rounds: res.rounds ?? 0 };
      st.eff = b.fmt === "amrap" || (b.fmt !== "emom" && b.work <= 240) ? "hard" : "mod"; st.open = true; st.tool = "int"; go();
      setTimeout(() => { const c = $("ctcard"); c && c.scrollIntoView({ block: "start" }); }, 50); } });
  }
  async function iSave(btn) {
    const r = st.res, b = r.b, v = id => Math.max(0, Math.round(num(($(id) || {}).value)));
    const rec = { src: "ct", fmt: b.fmt, w: b.work, r: b.rest, n: b.rounds, set: b.fmt === "rnd" ? b.sets : undefined, sr: b.fmt === "rnd" ? b.setRest : undefined, ev: b.fmt === "emom" ? b.every : undefined, cap: b.fmt === "amrap" ? b.cap * 60 : undefined, wm: Math.round(r.work / 60) };
    if (b.fmt === "amrap") { rec.rounds = v("ctRr"); rec.reps = v("ctRx"); } else { rec.pl = r.plan; rec.dn = Math.min(r.plan || 999, v("ctRd")); }   // pl/dn, not plan/done: the Conditioning ladder in tt.js reads only its own sessions
    if (b.mod === "Run" && b.fmt !== "amrap") rec.k = "Interval";
    const det = A.textSafe(`${titleOf(b)}${b.what ? ". " + String(b.what).trim() : ""}`.slice(0, 80));
    const row = [A.isoDay(A.today0()), b.mod, Math.max(1, Math.round(r.sec / 60)), st.eff, det, "", A.hhmm(new Date()), "", "", $("ctLegs") && $("ctLegs").checked ? "hard" : "", JSON.stringify(rec)];
    btn.disabled = true; if (!(await save(row))) { btn.disabled = false; return; }
    st.res = null; A.haptic("ok"); A.quickMsg(`Saved: ${b.mod}, ${row[2]} min.`, true); go();
  }
  const save = async row => { const tt = await A.tt(); if (!tt || !tt.addRow) { A.quickMsg("Could not save. Try again when you are online."); return false; } return tt.addRow(row); };

  /* ============ AF125 Incline walk presets ============ */
  const walks = () => Array.isArray(S().ctWalk) ? S().ctWalk : [[12, 4.8, 30]];   // 12-3-30: 12% incline, 3 mph, 30 min
  const kmh = v => `${r1(v)} km/h (${r1(v / 1.609)} mph)`;
  const walkView = () => `<p class="sub">${A.tapWord(1)} a preset to fill the quick log above. Then pick how hard and save.</p>
    <ul class="ct-wl">${walks().map(([i, v, m], k) => `<li><button type="button" class="btn alt ct-wb" data-ctw="${k}"><b>${i}% incline · ${r1(v)} km/h · ${m} min</b><small>${r1(v / 1.609)} mph</small></button><button type="button" class="iconbtn" data-ctwdel="${k}" aria-label="Delete the preset ${i}% incline, ${kmh(v)}, ${m} min">✕</button></li>`).join("") || `<li class="sub">No presets yet.</li>`}</ul>
    <details class="more"${walks().length ? "" : " open"}><summary>Add a preset</summary><div class="ct-3">${fld("ctWi", "Incline %", "", "percent", "decimal")}${fld("ctWv", "Speed km/h", "", "km per hour", "decimal")}${fld("ctWm", "Minutes", "")}</div>
      <button type="button" class="btn sm" data-ct="wadd" style="margin-top:10px">Save the preset</button><p class="hint">3 mph is 4.8 km/h. 12% incline, 4.8 km/h for 30 minutes is the 12-3-30 walk.</p></details>`;
  function fill(o) {   // fill the cardio quick log on this page (app.js viewCardio), then the person checks it and saves
    if (A.cdForm) A.cdForm.t = o.t; go();
    const set = (id, v) => { const e = $(id); if (e && v != null) e.value = v; };
    set("cdMin", o.min); set("cdWork", o.work); set("cdWorkU", o.wu); set("cdDet", o.det);
    document.querySelectorAll("[data-cdmin].on").forEach(z => z.classList.remove("on"));
    const q = $("cdMin") && $("cdMin").closest(".card"); if (q) { const d = q.querySelector("details.more"); if (d && (o.work || o.det)) d.open = true; q.scrollIntoView({ block: "start", behavior: "smooth" }); }
    A.haptic("tap"); A.quickMsg("Filled in the quick log. Pick how hard, then save the session.", true);
  }

  /* ============ AF127 Rower split tool ============ */
  // Concept2: watts = 2.80 / pace^3, pace = seconds per metre. Split = 500 m time; speed km/h = 1800 / split.
  const W = sp => 2.8 / Math.pow(sp / 500, 3), SP = w => 500 * Math.cbrt(2.8 / w);
  const spTxt = sp => { const t = Math.round(sp * 10); return `${mmss(Math.floor(t / 10))}.${t % 10}`; };   // 1:45.96 shows 1:46.0, not 1:45.0
  const rowView = () => { const sp = st.sp || 120;
    return `${seg("erg", [["Rower", "Rower"], ["Ski erg", "Ski erg"]], st.erg || "Rower")}<p class="sub ct-l">Type any one box: the others follow.</p>
      <div class="cl-g2">${fld("ctSp", "500 m split", spTxt(sp), "minutes and seconds", "text")}${fld("ctWt", "Watts", Math.round(W(sp)), "watts")}</div>
      <div class="cl-g2">${fld("ctKh", "Speed km/h", r1(1800 / sp), "km per hour", "decimal")}${fld("ctK2", "2,000 m time", mmss(4 * sp), "minutes and seconds", "text")}</div>
      <p class="hint">Concept2's formula: watts = 2.80 ÷ (seconds per metre)³. Halving the split time takes 8 times the watts. The rower and the ski erg use the same formula.</p>
      <button type="button" class="btn alt sm" data-ct="rfill">Put these watts in the quick log</button>`; };
  const spFromSplit = v => { const m = /^(\d{1,2}):(\d{1,2}(?:\.\d)?)$/.exec(String(v).trim()); return m ? +m[1] * 60 + +m[2] : 0; };
  function rowInput(id) {
    const v = $(id).value; let sp = 0;
    if (id === "ctSp") sp = spFromSplit(v); else if (id === "ctWt") { const w = num(v); sp = w > 0 ? SP(w) : 0; } else if (id === "ctKh") { const k = num(v); sp = k > 0 ? 1800 / k : 0; } else if (id === "ctK2") sp = pTime(v) / 4;
    if (!(sp >= 50 && sp <= 600)) return;   // 0:50 to 10:00 per 500 m
    st.sp = sp; const put = (k, x) => { if (k !== id && $(k)) $(k).value = x; };
    put("ctSp", spTxt(sp)); put("ctWt", Math.round(W(sp))); put("ctKh", r1(1800 / sp)); put("ctK2", mmss(4 * sp));
  }

  /* ============ AF130 GPX import ============ */
  const hav = (a, b) => { const R = 6371008.8, t = Math.PI / 180, dLa = (b[0] - a[0]) * t, dLo = (b[1] - a[1]) * t, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); };
  function parseGpx(txt) {
    const x = new DOMParser().parseFromString(txt, "application/xml"); if (x.getElementsByTagName("parsererror").length) return null;
    const tag = (el, n) => el.getElementsByTagNameNS("*", n);
    let ps = [...tag(x, "trkpt")]; if (!ps.length) ps = [...tag(x, "rtept")];
    const P = ps.map(p => { const e = tag(p, "ele")[0], t = tag(p, "time")[0], h = tag(p, "hr")[0]; return [+p.getAttribute("lat"), +p.getAttribute("lon"), e ? +e.textContent : NaN, t ? Date.parse(t.textContent) : NaN, h ? +h.textContent : NaN]; })
      .filter(p => isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
    if (P.length < 2) return null;
    let dist = 0, mov = 0, up = 0, anc = NaN;
    for (let i = 1; i < P.length; i++) { const d = hav(P[i - 1], P[i]), dt = (P[i][3] - P[i - 1][3]) / 1000; dist += d; if (dt > 0 && dt <= 120 && d / dt >= 0.3) mov += dt; }   // moving time: parts slower than 0.3 m/s (stood still) or with a gap over 2 min are left out
    for (const p of P) { if (!isFinite(p[2])) continue; if (!isFinite(anc) || p[2] < anc) anc = p[2]; else if (p[2] - anc >= 3) { up += p[2] - anc; anc = p[2]; } }   // climb counted in steps of 3 m or more, so GPS height noise does not add up
    const ts = P.map(p => p[3]).filter(isFinite), el = ts.length > 1 ? (ts[ts.length - 1] - ts[0]) / 1000 : 0, hrs = P.map(p => p[4]).filter(h => h > 30 && h < 250);
    const ty = ((tag(x, "type")[0] || {}).textContent || "").toLowerCase(), nm = ((tag(x, "name")[0] || {}).textContent || "").trim().slice(0, 40);
    const sec = mov > 60 ? mov : el, kmh = sec > 0 ? dist / sec * 3.6 : 0;
    const kind = /bik|cycl|ride/.test(ty) ? "Bike" : /run/.test(ty) ? "Run" : /walk|hik/.test(ty) ? "Walk" : kmh >= 16 ? "Bike" : kmh >= 7.5 ? "Run" : "Walk";
    return { km: dist / 1000, sec, el, up: Math.round(up), start: ts.length ? new Date(ts[0]) : null, hr: hrs.length ? Math.round(hrs.reduce((a, h) => a + h, 0) / hrs.length) : 0, kind, nm, line: line(P) };
  }
  function line(P) {   // the route as an SVG line: the file's own points, flat projection, no map
    const step = Math.max(1, Math.floor(P.length / 400)), Q = P.filter((p, i) => i % step === 0 || i === P.length - 1), c = Math.cos(Q[0][0] * Math.PI / 180);
    const xs = Q.map(p => p[1] * c), ys = Q.map(p => -p[0]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1e-6, h = Math.max(...ys) - y0 || 1e-6, k = Math.min(300 / w, 150 / h);
    const ox = (320 - w * k) / 2, oy = (170 - h * k) / 2, pt = i => `${(ox + (xs[i] - x0) * k).toFixed(1)},${(oy + (ys[i] - y0) * k).toFixed(1)}`;
    return `<svg class="ct-map" viewBox="0 0 320 170" role="img" aria-label="Route line from the file"><polyline points="${Q.map((_, i) => pt(i)).join(" ")}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pt(0).split(",")[0]}" cy="${pt(0).split(",")[1]}" r="5" class="ct-s"/></svg>`;
  }
  const pace = g => g.kind === "Bike" ? `${r1(g.km / g.sec * 3600)} km/h` : `${mmss(g.sec / g.km)} per km`;
  const gDate = g => { const d = g.start, t0 = A.today0(); if (!d || isNaN(d) || d > new Date(t0.getTime() + 864e5) || d < new Date(t0.getTime() - 365 * 864e5)) return null; return d; };
  function gpxView() {
    const g = st.gpx;
    const pick = `<label class="btn alt ct-file"><input type="file" id="ctGpx" accept=".gpx,application/gpx+xml,application/xml,text/xml">${g ? "Choose another file" : "Choose a .gpx file"}</label>`;
    if (!g) return `<p class="sub">Export the activity from your watch app as GPX, then choose the file. It is read on this device. Only the distance, time, pace and climb are saved to your sheet.</p>${pick}<p class="hint" id="ctGmsg" aria-live="polite">${esc(st.gErr || "")}</p>`;
    const d = gDate(g), dup = (A.D().cardio || []).some(r => r && r[10] && /"src":"gpx"/.test(r[10]) && (() => { try { const m = JSON.parse(r[10]); return Math.abs(m.km - Math.round(g.km * 100) / 100) < 0.02 && r[0] === A.isoDay(d || A.today0()); } catch (e) { return false; } })());
    return `${g.line}<div class="kpis ct-k"><div class="kpi"><div class="v">${(Math.round(g.km * 100) / 100).toFixed(2)}</div><div class="l">km</div></div><div class="kpi"><div class="v">${mmss(g.sec)}</div><div class="l">Moving time</div></div><div class="kpi"><div class="v">${g.up}</div><div class="l">m climb</div></div></div>
      <p class="sub">${esc(g.nm ? g.nm + ". " : "")}${d ? `${esc(A.fmtDate(d))} at ${A.hhmm(d)}. ` : "The file has no date, so it is saved for today. "}Pace ${pace(g)}.${g.el > g.sec + 60 ? ` Stops took ${mmss(g.el - g.sec)}, left out of the time.` : ""}${g.hr && A.hasWearable() ? ` Average heart rate ${g.hr} bpm.` : ""}</p>
      ${dup ? `<p class="hint">A session from a GPX file with this distance is already saved for that day.</p>` : ""}
      <div class="cl-lab ct-l">Type</div>${seg("gk", [["Run", "Run"], ["Bike", "Ride"], ["Walk", "Walk"]], g.kind)}
      <div class="cl-lab ct-l">How hard</div>${seg("geff", EFF, st.gEff)}
      <div class="ct-2"><button type="button" class="btn" data-ct="gsave">Save session</button>${pick}</div><p class="hint" id="ctGmsg" aria-live="polite"></p>`;
  }
  async function gFile(f) {
    st.gErr = ""; if (!f) return;
    if (f.size > 25e6) { st.gErr = "That file is over 25 MB. Export one activity at a time."; st.gpx = null; go(); return; }
    let g = null; try { g = parseGpx(await f.text()); } catch (e) { g = null; }
    if (!g || !(g.km > 0.05) || !(g.sec > 30)) { st.gpx = null; st.gErr = "No track with times was found in that file. Choose a .gpx file of one run, ride or walk."; go(); return; }
    st.gpx = g; st.gEff = g.kind === "Walk" ? "easy" : "mod"; A.haptic("ok"); go();
  }
  async function gSave(btn) {
    const g = st.gpx, d = gDate(g) || new Date(), km = Math.round(g.km * 100) / 100, k = g.kind;
    const rec = { src: "gpx", km, s: Math.round(g.sec), up: g.up }; if (k === "Run") rec.k = "Easy";   // tt.js runs(): km and s, read as an Easy run unless changed there
    const det = A.textSafe(`GPX: ${km} km, ${pace(g)}${g.up ? `, ${g.up} m climb` : ""}${k === "Walk" ? ". Walk" : ""}`.slice(0, 80));
    const row = [A.isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate())), k === "Walk" ? "Other" : k, Math.max(1, Math.round(g.sec / 60)), st.gEff, det, g.hr && A.hasWearable() ? g.hr : "", A.hhmm(d), `${r1(km / g.sec * 3600)} km/h`, "", "", JSON.stringify(rec)];
    btn.disabled = true; if (!(await save(row))) { btn.disabled = false; return; }
    st.gpx = null; A.haptic("ok"); A.quickMsg(`Saved: ${k === "Bike" ? "ride" : k.toLowerCase()} of ${km} km.`, true); go();
  }

  /* ============ The card ============ */
  const TOOLS = [["int", "Interval timer"], ["walk", "Incline walk"], ["row", "Rower split"], ["gpx", "GPX file"]];
  function card() { try { return card1(); } catch (e) { console.error(e); st.res = null; st.gpx = null; return `<section class="card ct" id="ctcard"><p class="sub">Cardio tools hit an error. Reload the app to try again.</p></section>`; } }   // a broken tool never takes the cardio page down
  function card1() {
    if (!st.open) return `<section class="card ct" id="ctcard"><button type="button" class="btn alt full" data-ct="open">Cardio tools</button><p class="hint">An interval timer, incline walk presets, a rower split tool and GPX file import.</p></section>`;
    return `<section class="card ct" id="ctcard"><div class="cl-row"><h2>Cardio tools</h2><button type="button" class="linkbtn" data-ct="close">Close</button></div>
      <div class="ct-tabs" role="tablist" aria-label="Cardio tools">${TOOLS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${st.tool === k}" class="${st.tool === k ? "on" : ""}" data-ctt="${k}">${l}</button>`).join("")}</div>
      <div class="ct-body" role="tabpanel">${st.tool === "walk" ? walkView() : st.tool === "row" ? rowView() : st.tool === "gpx" ? gpxView() : intView()}</div></section>`;
  }

  document.addEventListener("click", ev => {
    const t = ev.target; if (!t.closest || !t.closest("#ctcard")) return;
    const tb = t.closest("[data-ctt]"); if (tb) { st.tool = tb.dataset.ctt; A.haptic("tap"); go(); return; }
    const sg = t.closest("[data-ctk] button"); if (sg) { const k = sg.parentElement.dataset.ctk, v = sg.dataset.v;
      sg.parentElement.querySelectorAll("button").forEach(z => { z.classList.toggle("on", z === sg); z.setAttribute("aria-pressed", z === sg); });
      if (k === "fmt" || k === "mod") { const b = readB(); b[k] = v; S().ctB = b; A.saveSettings(); go(); }
      else if (k === "eff") st.eff = v; else if (k === "geff") st.gEff = v; else if (k === "gk" && st.gpx) { st.gpx.kind = v; go(); } else if (k === "erg") st.erg = v;
      return; }
    const p = t.closest("[data-ctp]"); if (p) { const b = Object.assign(B(), PRESETS[+p.dataset.ctp][1]); S().ctB = b; A.saveSettings(); A.haptic("tap"); go(); return; }
    const w = t.closest("[data-ctw]"); if (w) { const [i, v, m] = walks()[+w.dataset.ctw] || []; if (m) fill({ t: "Incline walk", min: m, work: v, wu: "km/h", det: `Incline ${i}%, ${r1(v)} km/h` }); return; }
    const wd = t.closest("[data-ctwdel]"); if (wd) { const l = walks().slice(); l.splice(+wd.dataset.ctwdel, 1); S().ctWalk = l; A.saveSettings(); go(); return; }
    const b = t.closest("[data-ct]"); if (!b) return; const a = b.dataset.ct;
    if (a === "open" || a === "close") { st.open = a === "open"; go(); return; }
    if (a === "istart") { iStart(); return; }
    if (a === "isave") { iSave(b); return; }
    if (a === "idrop") { st.res = null; go(); return; }
    if (a === "wadd") { const i = num($("ctWi").value), v = num($("ctWv").value), m = Math.round(num($("ctWm").value));
      if (!(i >= 0 && i <= 40 && v > 0 && v <= 25 && m > 0 && m <= 300)) { A.quickMsg("Add the incline (0 to 40%), the speed in km/h and the minutes."); return; }
      const l = walks().slice(); l.push([r1(i), r1(v), m]); S().ctWalk = l.slice(-8); A.saveSettings(); A.haptic("ok"); go(); return; }
    if (a === "rfill") { const sp = st.sp || 120, e = st.erg || "Rower"; fill({ t: e === "Rower" ? "Rower" : "Other", work: Math.round(W(sp)), wu: "W", det: `${e}, ${spTxt(sp)} per 500 m` }); return; }
    if (a === "gsave") { gSave(b); return; }
  });
  document.addEventListener("input", ev => { const id = ev.target.id; if (!/^ct/.test(id) || !document.getElementById("ctcard")) return;
    if (["ctSp", "ctWt", "ctKh", "ctK2"].includes(id)) rowInput(id);
    else if ($("ctSum")) $("ctSum").textContent = sumTxt(readB()); });
  document.addEventListener("change", ev => { if (ev.target.id === "ctGpx") gFile(ev.target.files && ev.target.files[0]); });

  const css = document.createElement("style"); css.textContent = `
.ct h2{margin:0}.ct-l{margin-top:14px}.ct .cl-g2{margin-top:10px}.ct-h{margin:0 0 4px;font-size:17px}
.ct-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0 14px}
.ct-tabs button{min-height:44px;border:1.5px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:600 13px/1.15 Inter,sans-serif;padding:4px 6px}
.ct-tabs button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ct-seg{grid-template-columns:repeat(var(--n),minmax(0,1fr))}.ct-seg button{overflow-wrap:anywhere;padding:6px 3px}
.ct-pre{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-top:6px}.ct-ch button{min-height:44px}.ct-pre .btn{min-height:44px}
.ct-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:14px}.ct-2 .btn{min-height:48px}
.ct-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}
.ct-wl{list-style:none;padding:0;margin:10px 0;display:grid;gap:8px}.ct-wl li{display:flex;gap:8px;align-items:center}
.ct-wb{flex:1;min-height:52px;height:auto;display:flex;flex-direction:column;align-items:flex-start;text-align:left;padding:8px 12px}.ct-wb small{font-size:12px;opacity:.75;font-weight:500}
.ct-file{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:48px;cursor:pointer;margin-top:6px}.ct-file input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.ct-file:focus-within{outline:2px solid var(--ink);outline-offset:2px}
.ct-map{display:block;width:100%;max-width:420px;height:auto;margin:6px auto 0;color:var(--ink);border:1.5px solid var(--line);border-radius:8px}.ct-map .ct-s{fill:var(--orange)}
.ct-k{margin-top:10px}.ct .iconbtn,.ct .linkbtn{min-height:44px;min-width:44px}.ct .cl-in.t{text-align:left}`;
  document.head.append(css);
  return { card, parseGpx, W, SP, spTxt, toSess, total };
};
