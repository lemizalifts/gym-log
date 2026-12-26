/* Gym Nut: Train › Strength (Kyle 22 Dec, page SL2 = A). Loaded the first time Strength opens (app.js is at its size limit).
   A section of its own beside the muscle plan: only the powerlifting and Olympic lifts the person adds, planned as % of max.
   It reads its maxes, goal and meet date from Progress › SBD, and its sets go back there (strRows in app.js).
   Per lift per week: one top set, then two back-offs at 80% (Androulakis-Korakakis 2021, PMID 34527944). One tap after the
   top set replaces reps in reserve: a fixed % drifts towards failure (Cowley 2025, PMID 39787033) but builds about the same
   strength (Hickmott 2022, PMID 35038063). Olympic lifts have no plan: the books have no rule for them.
   settings.str: today { d, l: [lifts] }, every { weekday 0-6: [lifts] }, off { d, l } (a weekly lift taken off one day),
   max { lift: kg } (typed bests for lifts that are not squat, bench or deadlift), tng (bench reps are not paused). */
window.GN_STR_V = "1.379.0";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_STR = A => {
  const { $, esc, num, plKg, plN25, settings, today0, isoDay, parseDay, fmtDate, STR_KEY, LB, lbv, lbNum, lbKg, boxTxt } = A;
  const POWER = ["Squat", "Bench press", "Deadlift", "Paused bench", "Paused squat", "Sumo deadlift"], OLY = ["Snatch", "Clean and jerk", "Power clean", "Hang snatch", "Overhead squat"], ALL = [...POWER, ...OLY];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], FEEL = ["Easy", "As planned", "Hard", "Missed"], WU = [[0.45, 5], [0.7, 3], [0.85, 2]];
  let cur = "", pick = null, sending = null, retry = 0, armed = "", msg = "", day = "";   // day = the date the screen was drawn for
  const draft = {}, extra = {}, dk = (l, k) => `${iso()}|${un(l)}|${l}|${k}`;   // typed and not saved yet, per day; sets added past the plan
  const shown = () => document.querySelector(".stw"), iso = () => day && shown() ? day : isoDay(today0()), dow = () => parseDay(iso()).getDay(),   // a tap just after midnight still belongs to the day on the screen
     lc = l => l.toLowerCase(), list = v => (Array.isArray(v) ? v : []).filter(l => ALL.includes(l));
  // pounds as on Train: the rows, the sheet and the plan stay in kg; text and boxes convert, and a planned load is one that pound plates make
  const un = l => lbv(l) ? "lb" : "kg", wt = (l, kg) => lbv(l) ? lbNum(kg) + " lb" : plKg(kg), lb5 = (kg, f = Math.round) => lbKg(f(+(kg / LB / 5).toFixed(3)) * 5);
  const cfg = () => settings.str && typeof settings.str === "object" ? settings.str : {}, edit = f => { const c = Object.assign({}, cfg()); f(c); settings.str = c; A.saveSettings(); };
  const onDay = o => o && o.d === iso() ? list(o.l) : [], weekly = () => list((cfg().every || {})[dow()]);
  const live = l => A.strLive().filter(r => r[1] === l), rowOf = (l, d = iso()) => ((A.D() || {}).str || []).find(r => r && r[1] === l && isoOf(r[0]) === d), isoOf = v => { const d = parseDay(v); return d ? isoDay(d) : ""; };
  const setsOf = l => { const r = rowOf(l); return r ? A.strSets(r) : []; }, nSaved = l => setsOf(l).filter(z => z.reps !== "").length;
  const lifts = () => A.CV() ? A.strLive().filter(r => isoOf(r[0]) === iso()).map(r => r[1]) : [...new Set([...weekly().filter(l => !onDay(cfg().off).includes(l)), ...onDay(cfg().today), ...ALL.filter(nSaved)])];

  /* ---- maxes and today's sets ---- */
  function maxOf(l) {   // the max the day is planned from: SBD's own number for squat, bench and deadlift
    const r = rowOf(l), k = STR_KEY[l]; if (r && num(r[3]) > 0) return num(r[3]);
    if (k) { const w = A.strOfWeek(k)[0], o = A.sbdNow()[k]; return w && num(w[3]) > 0 ? num(w[3]) : o ? o.e1 : 0; }
    let m = num((cfg().max || {})[l]) || 0; const c = { Snatch: "snatch", "Clean and jerk": "cleanjerk" }[l], b = c && A.compBest()[c]; if (b) m = Math.max(m, b.e1);
    live(l).forEach(y => A.strSets(y).forEach(z => { const w = num(z.load), n = +z.reps; if (w > 0 && n >= 1 && n <= 10) m = Math.max(m, A.setE1(w, n, null, "bb").e); }));
    return m;
  }
  const lowDay = () => { try { return !!A.recRules(A.dailyIndexFor(today0())).lpd; } catch (e) { return false; } };
  function planOf(l) {   // { w: this week's step, sets: [[label, kg, reps]], why, dl: deload, rest: meet in 2 days or less }
    const max = maxOf(l); if (!max || OLY.includes(l)) return { max, sets: [] };
    const k = STR_KEY[l], o = k && A.sbdNow()[k], m = A.plMeet(), w = o ? A.plThisWk(o, m ? Math.min(24, m.weeks) : 4) : A.strWave(l, max), P = A.strDay(w, max, (rowOf(l) || [])[4]);
    if (lowDay() && P.sets.length > 1) { P.sets = P.sets.slice(0, 1); P.why = "Short session today: the first set only."; }
    if (lbv(l)) P.sets = P.sets.map(([t, kg, n]) => [t, Math.min(lb5(kg, w.miss || w.climb ? Math.floor : Math.round), lb5(max, Math.floor) || kg), n]);   // after a miss never rounded up: 5% lighter is a promise
    return Object.assign(P, { max, w });
  }
  const nSets = (l, P) => { const s = setsOf(l); let last = 0; s.forEach((z, k) => { if (z.reps !== "") last = k + 1; }); return Math.min(8, Math.max(P.sets.length || (A.CV() ? 0 : 3), last, extra[l] || 0)); };

  /* ---- saving ----
     A save goes on the screen and in gl.strPend at once. Then the tab is read again, the row is found by its date and lift (a
     person can sort the tab on a PC, a second phone can add rows), and only then the row is sent. With no signal, or before
     the tab exists, the save waits on this phone. */
  const blank = () => Array(A.STR_HEAD.length).fill("");
  function apply(p) {   // puts one save on the copy in memory; answers its index
    const D = A.D(), rs = D.str || (D.str = []); let i = rs.findIndex(r => r && r[1] === p.l && isoOf(r[0]) === p.d);
    if (p.x) { if (i >= 0) rs[i] = blank(); return i; }
    if (i < 0) { i = rs.length; while (i && !(rs[i - 1] || []).some(v => String(v ?? "").trim())) i--; }   // the first row after the last used one
    const r = blank().map((_, k) => (rs[i] || [])[k] ?? ""); r[0] = p.d; r[1] = p.l; Object.entries(p.c || {}).forEach(([k, v]) => { r[k] = v; }); rs[i] = r; return i;
  }
  function save(l, c, x) { const p = { sid: A.cvSid(), id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d: iso(), l, c, ...(x ? { x: 1 } : {}) };
    if (A.CV()) return; apply(p); A.strPut([...A.strAll(), p]); A.ls.set("gl.cache", A.D()); flush(); }
  function flush() { return sending || (sending = send().then(() => A.syncBadge(), e => { console.warn("strength", e && (e.code || e.message)); clearTimeout(retry); if (e && e.code) A.syncBadge(e); if (!e || !/^(auth|noaccess|old|own|full)$/.test(e.code)) retry = setTimeout(flush, 30000); }).finally(() => { sending = null; note(); })); }
  async function send() {
    const sid = A.cvSid(), here = () => !A.CV() && A.cvSid() === sid && !!A.D() && A.D().sid === sid;   // coach view or another sheet can open while the tab is read: the saves then wait
    let L; while ((L = A.strPend()).length) {
      const ids = new Set(L.map(p => p.id)), done = () => A.strPut(A.strAll().filter(p => p && !ids.has(p.id)));
      if (A.PRACTICE()) { done(); return; }
      if (!here()) return; L.forEach(apply);
      if (!navigator.onLine) throw { code: "offline" }; if (A.layoutLocked()) throw { code: "old" };
      let v = await A.strRead(); if (!here()) return;
      if (!v) { await addTab(); if (!here()) return; v = await A.strRead(); if (!here()) return; if (!v) throw { code: "http", status: 400, msg: "The Strength log tab could not be made." }; }   // read again: another phone can have made it, with rows in it
      if (!v.head) { await put([{ range: `${TAB}A1:W1`, values: [A.STR_HEAD] }]); if (!here()) return; }
      const was = v.rows.slice(), used = r => (r || []).some(c => String(c ?? "").trim()); A.D().str = v.rows;
      const at = [...new Set(L.map(apply))].filter(i => i >= 0), rs = A.D().str; if (at.some(i => i > A.STR_MAX - 2)) throw { code: "full", msg: "The Strength log tab is full." };
      A.strPend().filter(p => !ids.has(p.id)).forEach(apply);   // saved while the tab was read: sent in the next round
      const old = at.filter(i => used(was[i])), add = at.filter(i => !used(was[i]) && used(rs[i])).map(i => rs[i].slice());
      if (old.length) await put(old.map(i => ({ range: `${TAB}A${i + 2}:W${i + 2}`, values: [rs[i].slice()] })));
      if (add.length) { let n = was.length; while (n && !String((was[n - 1] || [])[0] ?? "").trim()) n--; await append(n + 1, add); }
      done(); if (here()) { L.forEach(apply); A.ls.set("gl.cache", A.D()); }   // a full read may have put an older copy back meanwhile
    }
  }
  const TAB = "'Strength log'!", put = async d => { const data = A.dataSafe(d); await A.api("POST", "/values:batchUpdate", { valueInputOption: "USER_ENTERED", data }, 20000); A.didLand(data); };
  // a new row goes in with values:append, so Google picks the row and a row that another phone adds at the same moment stays. last = the last row with a date: one cell of column A, so Google takes the block that starts there
  async function append(last, values) {
    const d = A.dataSafe([{ range: `${TAB}A${last}`, values }]), a = await A.api("POST", "/values/" + encodeURIComponent(d[0].range) + ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS", { values: d[0].values }, 20000), at = a && a.updates && a.updates.updatedRange;
    if (!at) throw { code: "offline" };   // no proof that it landed: the next try reads the tab first
    if (!/!A\d+(:|$)/.test(at)) {   // in other columns the app cannot find the row again: those cells are emptied, and the set waits
      await A.api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: at, values: values.map(r => r.map(() => "")) }] }, 20000);
      throw { code: "own", own: "own", msg: "Google put the new row of the Strength log tab in the wrong columns, so this set is not in your sheet yet. It waits on this phone. Remove empty rows and notes beside the table in that tab, then tap Try again." }; }
    A.didLand([{ range: at, values: d[0].values }]);
  }
  async function addTab() {
    try { await A.api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: "Strength log", gridProperties: { rowCount: A.STR_MAX, columnCount: A.STR_HEAD.length, frozenRowCount: 1 } } } }] }); }
    catch (e) { if (!(e && e.code === "http" && e.status === 400)) throw e; }   // another phone made it a moment ago
  }
  const note = () => { const e = $("strwait"); if (e) e.hidden = !A.strPend().length; };

  /* ---- the screen ---- */
  const chips = (act, a, on) => `<div class="st-ch">${a.map(([v, t]) => `<button type="button" data-st="${act}" data-v="${esc(v)}" class="${on === v ? "on" : ""}" aria-pressed="${on === v}">${esc(t)}</button>`).join("")}</div>`;
  const pct = (kg, max) => kg > 0 && max > 0 ? Math.round(kg / max * 100) + "%" : "–", best = r => A.strSets(r).filter(z => z.reps !== "").reduce((a, z) => !a || (+z.reps > 0) > (+a.reps > 0) || (+z.reps > 0) === (+a.reps > 0) && num(z.load) > num(a.load) ? z : a, null);
  const lbl = l => l.replace(" press", ""), setTx = (l, z) => `${wt(l, num(z.load))} × ${esc(z.reps)}`;
  function weekLine(P, l) {
    const w = P.w; if (!w) return OLY.includes(l) ? `<p class="st-wk"><span>No set plan for Olympic lifts. Log what you do.</span></p>` : "";
    if (P.dl) return `<p class="st-wk"><span><b>Deload week</b> · one light set</span></p>`;
    if (w.b === "wave" && !P.rest) return `<p class="st-wk"><span><b>Week ${w.wi + 1} of 4</b> · ${A.STR_WAVE[w.wi][2]}</span><span class="st-dots" aria-hidden="true">${A.STR_WAVE.map((x, i) => `<i class="${i === w.wi ? "on" : i < w.wi ? "dn" : ""}">${x[0]}</i>`).join("")}</span></p>`;
    if (w.b === "new" && !P.rest) return `<p class="st-wk"><span><b>3 sets of 6 to 8</b> · no heavy singles yet</span></p>`;
    const m = A.plMeet(); return `<p class="st-wk"><span><b>${m && m.days ? `${m.weeks} week${m.weeks === 1 ? "" : "s"} to your meet` : "Meet day"}</b> · ${P.rest ? (m.days ? "rest" : "lift well") : { vol: "volume", str: "strength", peak: "peaking", tap: "taper" }[w.b]}</span></p>`;
  }
  function maxForm(l, P) {
    if (A.noMax() || P.max && !OLY.includes(l)) return ""; if (P.max && !(armed === "max")) return "";
    return `<div class="st-max"><label>Your best ${esc(lc(l))} for 1 rep, ${un(l)}. An estimate is fine.<input id="stMax" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></label><button type="button" class="btn" data-st="max">Save best</button></div><p class="hint">${STR_KEY[l] ? "It also goes to Progress › SBD." : "The app needs it to show % of max."}</p>`;
  }
  function setRow(l, P, k) {
    const z = setsOf(l)[k] || { load: "", reps: "" }, d = draft[dk(l, k)], p = P.sets[k], saved = z.reps !== "", was = saved ? z.load : p ? p[1] : "", kg = d && d.kg != null ? d.kg : boxTxt(l, was), rp = d && d.rp != null ? d.rp : saved ? z.reps : p ? p[2] : "", ok = saved && !d;
    const nm = p ? p[0] : "Set " + (k + 1), ro = A.CV() ? " readonly" : "";
    return `<div class="st-se" data-k="${k}"><div><b class="st-pt">${pct(d && d.kg != null ? toKg(l, kg) : num(was), P.max)}</b><span class="sub">${nm}</span></div><input class="st-v" data-f="kg" type="text" inputmode="decimal" autocomplete="off" aria-label="${nm}, ${un(l)}" data-kg="${esc(was)}" value="${esc(kg)}"${ro}><input class="st-v" data-f="rp" type="text" inputmode="numeric" autocomplete="off" aria-label="${nm}, reps" value="${esc(rp)}"${ro}>${A.CV() ? "<span></span>" : `<button type="button" class="st-b ${ok ? "g" : "r"}" data-st="save" aria-label="${ok ? "Saved" : "Save"}: ${nm}">${ok ? "✓" : "Save"}</button>`}</div>`;
  }
  function card(l) {
    const P = planOf(l), r = rowOf(l), n = nSets(l, P), sv = nSaved(l), last = live(l).filter(y => isoOf(y[0]) < iso()).sort((a, b) => parseDay(b[0]) - parseDay(a[0]))[0], top = P.sets[0], k = STR_KEY[l], wk = k ? A.strOfWeek(k).filter(y => isoOf(y[0]) < iso())[0] : null, felt = r && r[4];
    const wu = top ? WU.map(([f, n]) => [lbv(l) ? lb5(top[1] * f) : plN25(top[1] * f), n]).filter(([w], i, a) => w >= 20 && (!i || w > a[i - 1][0])).map(([w, n]) => `${wt(l, w)} × ${n}`).join(", ") : "", isB = l === "Bench press", paused = r && r[2] ? /^y/i.test(r[2]) : !cfg().tng;
    const every = weekly().includes(l), ro = A.CV();
    return `${weekLine(P, l)}<section class="card st-c" data-l="${esc(l)}"><div class="st-hd"><h2>${esc(l)}</h2><span class="st-k num">${sv}/${n}</span></div>
      <p class="sub">${P.max ? `Max ${wt(l, P.max)}` : "No max yet"}${last ? ` · Last: ${esc(fmtDate(parseDay(last[0])))}, ${setTx(l, best(last))}` : ""}${P.max && !k && !ro && !A.noMax() ? ` · <button type="button" class="linkbtn" data-st="maxopen">Change max</button>` : ""}</p>
      ${ro ? "" : maxForm(l, P)}${wu ? `<p class="st-wu"><b>Warm-up</b> ${wu}</p>` : ""}${isB && !ro ? `<button type="button" class="st-pz${paused ? " on" : ""}" data-st="paused" aria-pressed="${paused}"><i aria-hidden="true">${paused ? "✓" : ""}</i><span><b>Paused reps</b> ${paused ? "These sets count on SBD." : "Off: these sets do not count on SBD."}</span></button>` : ""}
      ${P.why ? `<p class="sub st-why">${P.why}</p>` : ""}${wk && !sv ? `<p class="sub st-why">You did this week's heavy sets on ${esc(fmtDate(parseDay(wk[0])))}. More is your choice.</p>` : ""}
      <div class="st-se st-hh" aria-hidden="true"><span>of max</span><span>${un(l)}</span><span>reps</span><span></span></div>
      ${Array.from({ length: n }, (_, i) => setRow(l, P, i) + (i === 0 && P.sets.length && (setsOf(l)[0] || {}).reps !== "" && sv ? `<p class="st-q">How did it feel?</p><div class="st-fe" role="group" aria-label="How did it feel?">${FEEL.map(f => `<button type="button" data-st="feel" data-v="${f}" class="${felt === f ? "on" : ""}" aria-pressed="${felt === f}"${ro ? " disabled" : ""}>${f}</button>`).join("")}</div>${{ Easy: P.w.b === "tap" || P.dl ? "" : `<p class="sub">Next week's first set gets ${lbv(l) ? "about 5 lb" : "2.5 kg"} more, but never more than your max.</p>`, Hard: P.sets.length > 1 ? `<p class="sub">The next sets are 4% lighter now.</p>` : "", Missed: `<p class="sub">${P.sets.length > 1 ? "The next sets are 4% lighter now. " : ""}Your max stays the same${P.sets.length && A.strCap({ f: "Missed", S: setsOf(l).filter(z => z.reps !== "").map(z => [num(z.load), +z.reps]) }, P.sets[0][1], P.w.b === "new" ? 6 : P.sets[0][2]) ? ", and the next top set is at least 5% lighter" : ""}.</p>` }[felt] || ""}` : "")).join("")}
      <p class="hint st-err" id="stmsg" role="status">${esc(msg)}</p><p class="hint" id="strwait"${A.strPend().length ? "" : " hidden"}>Saved on this phone. It goes to your sheet when there is a signal.</p>
      ${ro ? "" : `<div class="st-ft">${n < 8 ? `<button type="button" class="linkbtn" data-st="more">＋ Add a set</button>` : ""}<button type="button" class="linkbtn" data-st="off">${armed === "off" ? `Delete ${sv} saved set${sv === 1 ? "" : "s"}?` : "Take off today"}</button>${every ? `<button type="button" class="linkbtn" data-st="never">Stop every ${DAYS[dow()]}</button>` : ""}</div>`}</section>`;
  }
  const picker = () => `<section class="card st-c"><h2>Add a lift</h2><h3>Powerlifting</h3>${chips("pl", POWER.map(l => [l, l]), pick.l)}<h3>Olympic</h3>${chips("pl", OLY.map(l => [l, l]), pick.l)}<h3>When</h3>${chips("pw", [["once", "Only today"], ["every", "Every " + DAYS[dow()]]], pick.w)}
      <button type="button" class="st-b r st-w" data-st="add"${pick.l ? "" : " disabled"}>${pick.l ? "Add to Strength" : "Pick a lift first"}</button><button type="button" class="linkbtn st-w" data-st="close">Close</button></section>`;
  const empty = () => `<section class="card st-c st-empty"><h2>No strength lifts today</h2><p>${A.CV() ? "Nothing logged here today." : "Add one when you want it. Your muscle plan stays on the Muscle tab and does not change."}</p>${A.CV() ? "" : `<button type="button" class="st-b r st-w" data-st="open">＋ Add a lift</button>`}</section>`;
  function side(l) {
    const S = A.plData(), k = STR_KEY[l] || "bench", o = S[k], nm = A.PL_NAME[k], nx = o && !A.strNew() && A.plNext(o), m = A.plMeet(), li = (a, b) => `<div class="st-li"><span>${a}</span><b class="num">${b}</b></div>`;
    return `<section class="card st-c"><h3>From your SBD page</h3>${A.PL_KEYS.map(x => li(A.PL_NAME[x] + " max", S[x] ? wt(A.PL_NAME[x], S[x].e1) : "–")).join("")}${o && !A.noMax() ? li(nm + " goal", wt(nm, A.plGoal(o))) : ""}${nx ? li(`Next ${nm.toLowerCase()} milestone`, `${wt(nm, lbv(nm) ? lb5(nx.t, Math.ceil) : nx.t)} × ${nx.r}`) : ""}${A.noMax() ? "" : li("Meet date", m ? esc(fmtDate(m.date)) : "Not set")}<a class="st-b st-w" href="#progress/pl" data-st="sbd" data-v="${k}">Open SBD ›</a></section>${past()}`;
  }
  function past() { const L = A.strLive().filter(r => isoOf(r[0]) < iso()).sort((a, b) => parseDay(b[0]) - parseDay(a[0])).slice(0, 6); return L.length ? `<section class="card st-c"><h3>Last strength days</h3>${L.map(r => `<div class="st-li"><span>${esc(fmtDate(parseDay(r[0])))}</span><span>${esc(lbl(r[1]))} ${setTx(r[1], best(r))}</span></div>`).join("")}</section>` : ""; }
  function sbdLink(l) { const k = STR_KEY[l], o = k && A.sbdNow()[k]; return `<a class="st-b st-w st-sbd" href="#progress/pl" data-st="sbd" data-v="${k || ""}"><span>${o ? `SBD: ${wt(l, o.e1)} now${A.noMax() ? "" : `, goal ${wt(l, A.plGoal(o))}`}` : "Open SBD"}</span><span aria-hidden="true">›</span></a>`; }
  /* #697: setup makes Strength the training type when it is the main style, also when the first goal is not strength (then app.js
     strPlan() is false and Train came here, to an empty section). Someone who never added anything here and never tapped Strength
     opens on Muscle, their plan: the type changes on this phone only and is not saved. A tap on Strength puts an empty settings.str,
     so their own tap wins, also after a reload. Coach view saves nothing. app.js is at its size limit, so this lives here. */
  const unused = () => !settings.str && !((A.D() || {}).str || []).length && (settings.styles || [])[0] === "power" && (settings.goals || [])[0] !== "strength";
  document.addEventListener("click", ev => { if (ev.target.closest("[data-trsw=str]") && unused() && !A.CV()) edit(() => {}); }, true);   // before app.js switches the type
  function train() {
    if (unused()) { settings.trMode = "lift"; return queueMicrotask(A.render); }
    day = isoDay(today0());
    if (A.D().str === undefined && !A.PRACTICE()) A.loadStr();
    const L = lifts(); if (!L.includes(cur)) cur = L[0] || "";
    const N = L.map(l => [nSaved(l), nSets(l, planOf(l))]), done = N.reduce((a, x) => a + x[0], 0), tot = N.reduce((a, x) => a + x[1], 0);
    const pc = A.isDsk(), info = L.length ? `<b>${done} of ${tot} sets</b> · ${esc(cur)}` : "Nothing added today", bar = L.length ? `<div class="prog"><i style="width:${tot ? Math.min(100, 100 * done / tot) : 0}%"></i></div>` : "";
    if (pc) { A.trEmptyHeader(); $("top").querySelector(".ttl h1").textContent = "Strength"; $("top").querySelector(".ttl .sub").innerHTML = info; $("top").querySelector(".wrap").insertAdjacentHTML("beforeend", bar); }
    else { $("top").innerHTML = `<div class="wrap trtop"><div class="trrow"><div class="ttl"><h1>Strength</h1></div>${A.trChipHtml()}<div class="trr">${A.avatarBtn()}</div><div class="trpl"><div class="sub">${info}</div>${bar}</div></div></div>`; }   // the same bar as Muscle
    const strip = L.length > 1 ? `<div class="st-ch st-strip">${L.map((l, i) => `<button type="button" data-st="go" data-v="${esc(l)}" class="${l === cur && !pick ? "on" : ""}">${N[i][0] >= N[i][1] ? "✓ " : ""}${esc(l)}</button>`).join("")}</div>` : "";
    const main = pick ? picker() : cur ? card(cur) + (A.CV() ? "" : `<button type="button" class="st-b st-w st-more" data-st="open">＋ Add another lift</button>`) : empty();
    $("view").innerHTML = `<div class="stw${pc ? " st-pc" : ""}"><div>${strip}${main}${pc || pick ? "" : cur ? sbdLink(cur) : past()}</div>${pc ? `<div>${side(cur)}</div>` : ""}</div>`;
  }

  /* ---- taps ---- */
  const plain = (t, u = "kg") => { const m = /^(\d{1,4}(?:[.,]\d{1,3})?)\s*([a-z]*)$/i.exec(t); return m && (!m[2] || (u === "lb" ? /^lbs?$/i : /^kg$/i).test(m[2])) ? +m[1].replace(",", ".") : null; };   // num() finds a number inside any text; a set takes only a number
  // what a weight box holds, in kg. A box nobody changed gives back the exact kg it came from, so a second save moves nothing
  function toKg(l, t, was) { if (was && boxTxt(l, was) === t) return num(was); const v = plain(t, un(l)); return v != null && lbv(l) ? lbKg(v) : v; }
  const say = t => { msg = t; const e = $("stmsg"); if (e) e.textContent = t; };
  const key = b => dk(cur, b.closest("[data-k]").dataset.k);
  function add(l, w) {   // l can be an SBD key from Progress › SBD
    l = { squat: "Squat", bench: "Bench press", deadlift: "Deadlift" }[l] || l; if (!ALL.includes(l)) return; const have = lifts().find(x => STR_KEY[l] && STR_KEY[x] === STR_KEY[l] && !pick) || l;
    if (!lifts().includes(have) || w === "every") edit(c => { const d = iso(); c.off = { d, l: onDay(c.off).filter(x => x !== have) };
      if (w === "every") { const e = Object.assign({}, c.every); e[dow()] = [...new Set([...list(e[dow()]), have])]; c.every = e; } else c.today = { d, l: [...new Set([...onDay(c.today), have])] }; });
    cur = have; pick = null; msg = "";
  }
  function saveSet(b) {
    const row = b.closest("[data-k]"), k = +row.dataset.k, kgB = row.querySelector("[data-f=kg]"), kgT = kgB.value.trim(), rpT = row.querySelector("[data-f=rp]").value.trim(), kg = toKg(cur, kgT, kgB.dataset.kg), rp = plain(rpT), was = setsOf(cur)[k] || {}, P = planOf(cur);
    if (kgT === "" && rpT === "" || rpT === "" && was.reps !== undefined && was.reps !== "") { if (was.reps === undefined || was.reps === "") return say(`Type the ${un(cur)} and the reps first.`); delete draft[key(b)]; save(cur, Object.assign({ [7 + 2 * k]: "", [8 + 2 * k]: "" }, k === 0 ? { 4: "" } : {})); msg = "Set cleared."; return A.render(); }
    if (!(kg > 0 && kg <= A.LOAD_MAX)) return say(lbv(cur) ? "Type the pounds on the bar, for example 225." : "Type the kg on the bar, for example 135."); if (!(rp != null && rp >= 0 && rp <= 50 && Number.isInteger(rp))) return say("Type whole reps, 0 for a missed lift.");
    const n0 = nSaved(cur), c = { [7 + 2 * k]: Math.round(kg * 100) / 100, [8 + 2 * k]: rp, 6: (rowOf(cur) || [])[6] || iso() + "T" + A.hhmm(new Date()) };
    if (!(num((rowOf(cur) || [])[3]) > 0) && P.max) c[3] = Math.round(P.max * 10) / 10;
    if (cur === "Bench press" && !(rowOf(cur) || [])[2]) c[2] = cfg().tng ? "no" : "yes"; if (cur === "Paused bench") c[2] = "yes";
    if (k === 0 && P.sets.length && rp === 0) c[4] = "Missed";
    delete draft[key(b)]; msg = ""; save(cur, c); A.haptic("ok");
    const n = nSets(cur, planOf(cur)), s = nSaved(cur); if (s > n0 && s < n && !A.PRACTICE()) A.restFor(180, `Set ${s + 1} next · ${cur}`); A.render();
  }
  document.addEventListener("input", ev => { const i = ev.target.closest(".st-se [data-f]"); if (!i) return; const row = i.closest("[data-k]"), b = row.querySelector("[data-st=save]");
    (draft[key(i)] || (draft[key(i)] = {}))[i.dataset.f] = i.value; if (b) { b.className = "st-b r"; b.textContent = "Save"; b.setAttribute("aria-label", b.getAttribute("aria-label").replace("Saved", "Save")); } if (i.dataset.f === "kg") row.querySelector(".st-pt").textContent = pct(toKg(cur, i.value.trim(), i.dataset.kg), maxOf(cur)); });
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-st]"); if (!b || b.disabled) return; const a = b.dataset.st, v = b.dataset.v;
    if (a === "sbd") { if (v) A.setPlLift(v); return; }
    if (a === "save") return saveSet(b);
    if (a !== "off" && armed === "off") armed = "";
    if (a === "go") { cur = v; pick = null; msg = ""; armed = ""; } else if (a === "open") pick = { l: "", w: "once" }; else if (a === "close") pick = null; else if (a === "pl") pick.l = v; else if (a === "pw") pick.w = v;
    else if (a === "add") add(pick.l, pick.w);
    else if (a === "feel") save(cur, { 4: (rowOf(cur) || [])[4] === v ? "" : v });
    else if (a === "paused") { const on = b.getAttribute("aria-pressed") === "true"; edit(c => { if (on) c.tng = true; else delete c.tng; }); if (rowOf(cur)) save(cur, { 2: on ? "no" : "yes" }); }
    else if (a === "more") extra[cur] = nSets(cur, planOf(cur)) + 1;
    else if (a === "maxopen") armed = armed === "max" ? "" : "max";
    else if (a === "max") { const w = toKg(cur, $("stMax").value.trim()), l = cur, k = STR_KEY[l]; if (!(w >= 20 && w <= 600)) return say(lbv(cur) ? "Type a weight from 45 to 1,300 lb." : "Type a weight from 20 to 600 kg."); if (k) { const p = A.plCfg(); p.start = Object.assign({}, p.start, { [k]: w }); A.saveSettings(); } else { edit(c => { c.max = Object.assign({}, c.max, { [l]: w }); }); if (rowOf(l)) save(l, { 3: w }); } armed = ""; msg = ""; }
    else if (a === "off") { const n = nSaved(cur); if (n && armed !== "off") armed = "off"; else { armed = ""; const l = cur; if (rowOf(l)) save(l, {}, true); delete extra[l]; Object.keys(draft).forEach(k => { if (k.startsWith(dk(l, ""))) delete draft[k]; }); edit(c => { const d = iso(); c.today = { d, l: onDay(c.today).filter(x => x !== l) }; c.off = { d, l: [...new Set([...onDay(c.off), l])] }; }); msg = ""; } }
    else if (a === "never") edit(c => { const e = Object.assign({}, c.every), d = iso(); e[dow()] = list(e[dow()]).filter(x => x !== cur); if (!e[dow()].length) delete e[dow()]; c.every = e; c.today = { d, l: [...new Set([...onDay(c.today), cur])] }; });
    else return;
    A.haptic("tap"); A.render(); if (a === "open" || a === "add" || a === "go") scrollTo(0, 0);
  });
  if (A.strPend().length) setTimeout(flush, 0);
  return { train, add, flush, typed: () => !!shown() && Object.keys(draft).some(k => k.startsWith(iso())) };
};
