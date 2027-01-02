/* TT14 (Kyle's TT14 marks 19 Dec 22:13, built 21 Dec from the Training Types Encyclopedia, Part 4 build contract):
   the Calisthenics ("Body"), Hybrid ("Iron") and Conditioning ("Grind") screens on Train and their parts in Progress.
   Loaded only when one of these types opens, so app.js stays inside its 345 KB gzip budget (app.js: ttLoad).
   Rules, by section of the book: G1-G7 shared (4.1), skill ladders (1.3, 1.W, 4.2), hybrid week, countdown and prediction
   (2.2, 2.3, 2.6, 2.7, 2.W, 4.3), conditioning timer, coach and Work part (3.2-3.5, 3.W, 4.4). Almost every threshold is
   Grade D: the inputs are tested, the combined rules are not.
   Storage: settings.ttBody, settings.ttIron, settings.ttGrind (small, synced to the "App settings" tab). Runs and
   conditioning sessions are rows of the Cardio tab, with the extra fields as JSON in column K ("More"). */
"use strict";
window.GN_TT_V = "1.404.0";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_TT = A => {
  const { $, esc, num, settings, dayMs, today0, isoDay, fmtDate } = A;
  const S = () => settings, save = () => A.saveSettings(), D = () => A.D(), go = () => A.render();
  const dAdd = (d, n) => { const t = new Date(d); t.setDate(t.getDate() + n); return t; }, iso = d => isoDay(d), day0 = s => new Date(s + "T00:00:00");
  const monOf = d => { const t = new Date(d); t.setHours(0, 0, 0, 0); return dAdd(t, -((t.getDay() + 6) % 7)); };
  const daysBetween = (a, b) => Math.round((day0(b) - day0(a)) / dayMs);
  const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  // Typed numbers (hunt 22 Dec, codes U1 C4 T1 T60): a field takes only a number in its own form. "8,8,8", "I ran about 5k, maybe 6",
  // "-20", "3O" (letter O) or "l5" give no number, so the form asks again instead of saving 8.88, 5.6, -20, 3 or 5.
  // Time: "25:30", "1:02:03", "30", "30.5" or "30 min" (one number = minutes); every part after the first is under 60.
  const parseTime = v => { const s = String(v ?? "").trim().replace(/ *(min|mins|minutes)$/i, ""); if (s.length > 20 || /^\d+[.,]\d\d$/.test(s)) return 0;   // "7.30" is a time typed with a dot: asked again, never 7.3 minutes
    if (/^\d+([.,]\d+)?$/.test(s)) return Math.round(parseFloat(s.replace(",", ".")) * 60);
    if (!/^\d+(:\d{1,2}){1,2}$/.test(s)) return 0; const p = s.split(":").map(Number); if (p.slice(1).some(x => x >= 60)) return 0;
    return p.reduce((a, x) => a * 60 + x, 0); };
  const intIn = (v, max) => { const s = String(v ?? "").trim().slice(0, 20); return /^\d+$/.test(s) && +s <= max ? +s : null; };   // a whole number from 0 to max
  const decIn = (v, unit) => { const s = String(v ?? "").trim().toLowerCase().slice(0, 20).replace(new RegExp(" *(" + unit + ")$"), ""); return /^\d+([.,]\d+)?$/.test(s) ? parseFloat(s.replace(",", ".")) : null; };
  const secIn = v => { const s = String(v ?? "").trim().slice(0, 20).replace(/ *(s|sec|secs|seconds)$/i, ""); if (/^\d+:\d{2}$/.test(s)) { const [m, x] = s.split(":").map(Number); return x < 60 ? m * 60 + x : null; } return intIn(s, 9999); };
  const kmIn = v => { const s = String(v ?? "").trim().toLowerCase().slice(0, 20), m = s.match(/^(\d+(?:[.,]\d+)?) *(km|k|m|mi|miles?)?$/); if (!m) return null; const x = parseFloat(m[1].replace(",", "."));
    return m[2] === "m" ? x / 1000 : /^mi/.test(m[2] || "") ? Math.round(x * 1609.344) / 1000 : x; };
  const minsIn = A.minsIn;   // "1:30" and "1h 30" are 90 minutes, never 130 (app.js)
  const chips = (key, opts, cur, multi) => `<div class="chips tt-ch" data-tt-ch="${key}"${multi ? ' data-multi="1"' : ""}>${opts.map(([v, l, dis]) => `<button type="button" data-v="${esc(v)}" class="${(multi ? (cur || []).includes(v) : String(cur) === String(v)) ? "on" : ""}"${dis ? " disabled" : ""} aria-pressed="${multi ? (cur || []).includes(v) : String(cur) === String(v)}">${l}</button>`).join("")}</div>`;
  const card = (cls, h) => `<section class="card tt ${cls}">${h}</section>`;
  // G7: effort words with the talk test, no heart rate zones
  const EFF = [["easy", "Easy", "You can talk in full sentences."], ["mod", "Moderate", "You can talk, but only in short sentences."], ["hard", "Hard", "You can say only a few words at a time."]];
  const effName = k => (EFF.find(e => e[0] === k) || EFF[0])[1];
  const ill = () => { const il = S().ill; return !!(il && il.from && !il.better); };   // G5: the existing "I feel ill" flow (1.83)

  /* ================= Cardio rows: runs and conditioning sessions ================= */
  const more = r => { try { return r && r[10] ? JSON.parse(r[10]) : {}; } catch (e) { return {}; } };
  const cRows = () => (D().cardio || []).filter(r => r && r[0]);
  async function addRow(row) { if (addRow.busy) return false; addRow.busy = 1; try { return await addRow1(row); } finally { addRow.busy = 0; } }   // a second tap while saving does nothing
  async function addRow1(row) {
    if (D().cardio === undefined) await Promise.resolve(A.loadCardio());
    for (let k = 0; k < 40 && D().cardio === undefined; k++) await new Promise(r => setTimeout(r, 250));   // a read already under way: wait for it, never write over row 2
    if (D().cardio === undefined) { A.quickMsg("Your Cardio tab is still loading. Try again in a moment."); return false; }
    if (navigator.onLine) { let ok = false; try { await Promise.race([Promise.resolve(A.loadCardio()).then(() => { ok = true; }), new Promise(r => setTimeout(r, 4000))]); } catch (e) { ok = true; }
      if (!ok) { A.quickMsg("Your Cardio tab is slow to load, so nothing was saved yet. Try again in a moment."); return false; } }   // a guessed row number could write over a session another device saved   // #358: the row number comes from the sheet, so a session another device saved is not written over
    try { await A.cardioTab(); } catch (e) { A.quickMsg(e?.own ? e.msg : "Could not make the Cardio tab. Try again when you are online."); return false; }
    const C = D().cardio = D().cardio || []; C.push(row); const n = C.length + 1; A.ls.set("gl.cache", D());   // kept on the phone at once, so the next row number is right after a reload
    A.enqueue([{ range: "Cardio!G1:K1", values: [A.CARDIO_HEAD.slice(6)] }, { range: `Cardio!A${n}:K${n}`, values: [row] }]);
    return true;
  }
  const runs = () => cRows().filter(r => r[1] === "Run").map(r => { const m = more(r); return { d: r[0], min: num(r[2]) || 0, eff: r[3], old: m.old, hot: r[8] === "Hot", kind: m.k || "Easy", km: num(m.km) || 0, sec: num(m.s) || (num(r[2]) || 0) * 60 }; });
  const grinds = () => cRows().filter(r => r[1] === "Conditioning").map(r => ({ d: r[0], min: num(r[2]) || 0, eff: r[3], legs: r[9] === "hard", ...more(r) }));

  /* ================= Shared week planner (G1-G3) =================
     Places this week's runs and conditioning sessions around the lifting plan. Heavy legs = 4+ planned sets on leg lifts
     (the app's LEG_HEAVY). Hard sessions of all types: at most 2 a week, 48 h apart, never on a heavy-leg day, never the day
     after heavy legs (H3), and Hard conditioning never in the 48 h before heavy legs (3.W). One day keeps no lifting and no
     Hard session (G3). Easy runs may share a lifting day, after the lift (H4). */
  function liftDay(dt) {
    let p = null; try { p = A.planFor(dt); } catch (e) {} if (!p || !p.code) return null;
    const rs = A.dayRows(p.week, p.code), legs = rs.filter(A.legLift).reduce((a, x) => a + (num(x.upSkip ? x.setsBase : x.sets) || 0), 0);
    return { week: p.week, code: p.code, name: (A.sessName(p.code) || p.code).split(" - ")[0], legs: legs >= A.LEG_HEAVY, mins: Math.max(30, Math.min(90, rs.reduce((a, x) => a + (num(x.sets) || 0), 0) * 3)), done: rs.some(A.loggedSets), rows: rs };
  }
  function weekPlan(ref) {
    const mon = monOf(ref || today0()), st = S().styles || [], days = WD.map((n, k) => { const dt = dAdd(mon, k); return { k, n, dt, iso: iso(dt), lift: liftDay(dt), runs: [], grind: null }; });
    const before = {}, hardLog = {}; cRows().forEach(r => { if (r[3] === "hard") hardLog[r[0]] = 1; });   // G2: a Hard session logged on any cardio type counts; the 2 days before Monday count too
    const legsAt = k => { const l = k >= 0 && k < 7 ? days[k].lift : k >= -2 && k < 0 ? (before[k] = before[k] === undefined ? liftDay(dAdd(mon, k)) : before[k]) : null; return !!(l && l.legs); };
    const hardAt = k => k >= -1 && k < 7 && (!!hardLog[iso(dAdd(mon, k))] || (k >= 0 && (days[k].runs.some(r => r.hard) || (days[k].grind && days[k].grind.hard) || (days[k].goal || []).some(g => g.hard))));
    const hardN = () => days.filter((d, k) => hardAt(k)).length;
    const okHard = (k, grind) => (days[k].lift || days.some((d, j) => j !== k && !d.lift && !hardAt(j))) && !legsAt(k) && !legsAt(k - 1) && !hardAt(k) && !hardAt(k - 1) && !hardAt(k + 1) && hardN() < 2 && (!grind || (!legsAt(k + 1) && !legsAt(k + 2)));
    if (st.includes("iron") && ironSet() && !A.u18()) ironPlace(days, { legsAt, hardAt, okHard });
    if (st.includes("grind") && grindSet() && !A.u18()) grindPlace(days, { legsAt, hardAt, okHard });
    hkIn++; try { goalPlace(days, { legsAt, hardAt, okHard }); } finally { hkIn--; }
    return days;
  }
  // C6, X26: the days (0 = Monday) this week where Hybrid, Conditioning or Sport plans a Hard session not done yet. The general cardio
  // plan (app.js cardioDays) keeps its Hard sessions off these days and the days next to them, and to 2 a week with them.
  // weekPlan asks cardioDays for its days, which asks here again: that inner call gets [] (it only needs which days have cardio).
  let hkIn = 0;
  function hardKs() {
    if (hkIn || !((S().styles || []).some(s => s === "iron" || s === "grind") || A.hasGoal("sport"))) return [];
    hkIn++; try { return weekPlan().filter(d => d.runs.some(r => r.hard && !r.done) || (d.grind && d.grind.hard && !d.grind.done) || (d.goal || []).some(g => g.hard)).map(d => d.k); } catch (e) { return []; } finally { hkIn--; }
  }
  /* Sport and Mobility goals (Conditioning 23.2): no minutes ladder, so the week gets the sessions the goal card counts.
     Sport: 1 sport or game session (Hard) and 1 sprints-and-jumps session, both kept by the hard-session rules; cardio to make
     2 sessions of 20 min. Mobility: 1 holds session (10 min for each tight area), and 2 cardio sessions of 20 min. A cardio minutes plan, when
     there is one, places the cardio itself. Done sessions this week count first. */
  function goalPlace(days, P) {
    const teen = A.u18(), sport = !teen && A.hasGoal("sport"), mob = (teen || !A.hasGoal("sport")) && A.hasGoal("mobility"); if (!sport && !mob) return;
    const t = iso(today0()), wk = cRows().filter(r => r[0] >= days[0].iso && r[0] <= days[6].iso && num(r[2]) > 0);
    const n20 = wk.filter(r => num(r[2]) >= 20).length + days.reduce((a, d) => a + d.runs.filter(r => !r.done).length + (d.grind && !d.grind.done ? 1 : 0), 0);
    const hold = r => mob && r[3] !== "hard" && (r[1] === "Other" || /mobil|stretch/i.test(r[1] + " " + r[4])), did = {}; wk.forEach(r => { if (num(r[2]) >= 20 || r[3] === "hard" || hold(r)) did[r[0]] = 1; });   // a day with a logged goal session gets no second one
    const want = [], hardN = wk.filter(r => r[3] === "hard").length;   // hard sessions done this week: the first counts as the sport session, the second as sprints
    if (sport && !A.sportWait()) { if (hardN < 1) want.push({ lab: "Sport or game session", hard: true, sw: "cardio" }); if (hardN < 2) want.unshift({ lab: "Sprints and jumps, 20 min", hard: true, fast: true, sw: "cardio" }); }   // sprints first: they have the fewest days that fit
    if (mob && !wk.some(hold)) want.push({ hold: 1, lab: "Mobility holds, 10 min", sw: "cardio" });
    const cplan = A.cardioOn && A.cardioOn(); if (!cplan && !teen) for (let k = n20; k < 2; k++) want.push({ lab: "Cardio, 20 min", sw: "cardio" });
    const taken = want.length && cplan ? A.cardioDays() : {};   // once: it does not change inside the loop, and it is slow
    for (const g of want) {
      const free = days.filter(d => d.iso >= t && !did[d.iso] && !d.runs.length && !d.grind && !(d.goal || []).length && !taken[d.iso]);
      const score = d => { if (g.hard && !P.okHard(d.k)) return 99; if (g.fast && (P.legsAt(d.k) || P.legsAt(d.k - 1))) return 99; return (d.lift ? 1 : 0) + (days.some(z => (z.goal || []).length && Math.abs(z.k - d.k) === 1) ? 1 : 0); };
      const best = free.map(d => [score(d), d]).sort((x, y) => x[0] - y[0])[0];
      if (!best || best[0] >= 99) { if (!g.hard) continue; g.hard = false; const b2 = free.filter(d => !P.legsAt(d.k) && !(g.fast && (P.legsAt(d.k - 1) || P.hardAt(d.k) || P.hardAt(d.k - 1)))).sort((x, y) => (x.lift ? 1 : 0) - (y.lift ? 1 : 0))[0]; if (b2) (b2.goal = b2.goal || []).push(g); continue; }   // no day passes the hard rules: an easier session, still never on or the day after heavy legs or a Hard session for sprints
      (best[1].goal = best[1].goal || []).push(g);
    }
  }
  const weekStrip = days => `<div class="tt-wk" role="list" aria-label="This week">${days.map(d => { const now = d.iso === iso(today0()), parts = [];
      const rd = !A.u18() && (S().styles || []).includes("iron") && ironSet() && (I().race || {}).d, toRace = rd ? daysBetween(d.iso, rd) : -1;
      if (d.lift) parts.push(`<span class="l">Lift${d.lift.legs ? (rd && !raceLegs(I().race.dist, toRace) ? " (upper body)" : " (legs)") : ""}</span>`);   // race week: no heavy legs in the last 72 h
      if (toRace === 0) parts.push(`<span class="r h">Race</span>`);
      d.runs.forEach(r => parts.push(`<span class="r${r.hard ? " h" : ""}">${esc(r.kind)} ${r.min}′</span>`));
      if (d.grind) parts.push(`<span class="g${d.grind.hard ? " h" : ""}">Grind ${d.grind.min}′</span>`);
      (d.goal || []).forEach(g => parts.push(`<span class="s${g.hard ? " h" : ""}">${esc(g.lab.split(",")[0])}</span>`));
      return `<div role="listitem" class="tt-d${now ? " now" : ""}${d.dt < today0() ? " past" : ""}"><b>${d.n}</b>${parts.join("") || `<span class="o">Rest</span>`}</div>`; }).join("")}</div>`;

  /* ================= TT14A Calisthenics: skill ladders (Part 1.3, 1.W) =================
     Step: [id, name, sets, standard, unit ("r" reps, "s" seconds), flags, names in the exercise list, split by "|"]. Flags: x = straight-arm or
     wrist-loaded (3 weeks on the step), u = each side, k = added kg, b = band. Standard = the top of the book's range.
     Only the push-up, pull-up, row and Nordic ladders rest on outcome data (evidence C); the rest is convention (D). */
  const SK = [
    ["push", "Push-up", "wrist", "C", "Hands under the shoulders, body in one straight line, chest to a fist's height from the floor.", [
      ["PU1", "Wall push-up", 3, 15, "r", "", "Wall push-up"], ["PU2", "Incline push-up, hands about 60 cm up", 3, 12, "r", "", "Incline push-up|Incline push-up (hands elevated)"], ["PU3", "Incline push-up, hands about 30 cm up", 3, 12, "r", "", "Incline push-up|Incline push-up (hands elevated)"],
      ["PU4", "Knee push-up", 3, 12, "r", "", "Knee push-up"], ["PU5", "Push-up", 3, 12, "r", "", "Push-up"], ["PU6", "Feet-elevated push-up", 3, 12, "r", "", "Feet-elevated push-up"],
      ["PU7", "Archer or ring push-up", 3, 8, "r", "u", "Archer push-up"], ["PU8", "Weighted push-up", 3, 8, "r", "k", "Weighted push-up"], ["PU9", "One-arm push-up", 3, 5, "r", "u", "One-arm push-up"]]],
    ["pull", "Pull-up", "elbow", "C", "Start from straight arms, chin over the bar, no kick. Any grip that is pain free counts the same.", [
      ["PL1", "Dead hang", 3, 30, "s", "", "Dead hang"], ["PL2", "Scapular pull", 3, 8, "r", "", "Scapular pull-up"], ["PL3", "Inverted row, body flat", 3, 12, "r", "", "Inverted row"],
      ["PL4", "Lowering pull-up, 3-5 s down", 3, 5, "r", "", "Negative pull-up"], ["PL5", "Band-assisted pull-up", 3, 8, "r", "b", "Band-assisted pull-up"], ["PL6", "Pull-up or chin-up", 3, 8, "r", "", "Pull-up"],
      ["PL7", "Pull-up, 10 reps", 3, 10, "r", "", "Pull-up"], ["PL8", "Weighted pull-up", 3, 6, "r", "k", "Weighted pull-up"], ["PL9", "Archer pull-up", 3, 5, "r", "u", "Archer pull-up"]]],
    ["dip", "Dip", "shoulder", "D", "Lower until the upper arm is level with the bar, then press to straight arms.", [
      ["DP1", "Straight-arm support hold", 3, 30, "s", "", "Straight-arm support hold"], ["DP2", "Lowering dip", 3, 5, "r", "", "Negative dip"], ["DP3", "Band-assisted dip", 3, 8, "r", "b", "Band-assisted dip"],
      ["DP4", "Parallel-bar dip", 3, 8, "r", "", "Dip|Chest dip (parallel bars, forward lean)|Triceps dip (parallel bars, upright)"], ["DP5", "Dip, 12 reps", 3, 12, "r", "", "Dip|Chest dip (parallel bars, forward lean)|Triceps dip (parallel bars, upright)"], ["DP6", "Weighted dip", 3, 8, "r", "k", "Weighted dip|Weighted chest dip"], ["DP7", "Ring dip", 3, 8, "r", "", "Ring dip"]]],
    ["row", "Inverted row", "elbow", "C", "Body in one straight line, pull the chest to the bar, pause for a moment.", [
      ["RW1", "High-bar row, body about 45°", 3, 12, "r", "", "Inverted row"], ["RW2", "Waist-height bar row", 3, 10, "r", "", "Inverted row"], ["RW3", "Inverted row, body flat, feet on the floor", 3, 12, "r", "", "Inverted row"],
      ["RW4", "Feet-elevated inverted row", 3, 12, "r", "", "Feet-elevated inverted row|Inverted row (feet elevated)"], ["RW5", "Weighted or archer row", 3, 8, "r", "k", "Archer row"], ["RW6", "One-arm row", 3, 5, "r", "u", "One-arm inverted row"]]],
    ["squat", "Pistol squat", "knee", "D", "Heel down, knee over the toes, hips to knee height or lower, stand up without a bounce.", [
      ["SQ1", "Box squat to knee height", 3, 15, "r", "", "Box squat"], ["SQ2", "Bodyweight squat", 3, 20, "r", "", "Bodyweight squat"], ["SQ3", "Split squat", 3, 10, "r", "u", "Split squat"],
      ["SQ4", "Rear-foot-elevated split squat", 3, 12, "r", "u", "Bulgarian split squat"], ["SQ5", "Assisted pistol, hand support", 3, 5, "r", "u", "Assisted pistol squat|Pistol squat (assisted)"], ["SQ6", "Box pistol to knee height", 3, 5, "r", "u", "Box pistol squat|Pistol squat (assisted)"],
      ["SQ7", "Pistol squat", 3, 5, "r", "u", "Pistol squat"], ["SQ8", "Weighted pistol", 3, 5, "r", "uk", "Weighted pistol squat|Pistol squat"]]],
    ["nordic", "Nordic curl", "hamstring", "C", "Knees held, hips straight, lower as slowly as you can.", [
      ["NC1", "Assisted Nordic, top third of the range", 2, 5, "r", "b", "Assisted Nordic curl"], ["NC2", "Nordic lowering to the hands, 3 s or more", 2, 5, "r", "", "Nordic curl"], ["NC3", "Full Nordic lowering, control past 45°", 3, 5, "r", "", "Nordic curl"],
      ["NC4", "Nordic lowering with a push-back", 3, 5, "r", "", "Nordic curl"], ["NC5", "Weighted Nordic lowering", 3, 5, "r", "k", "Weighted Nordic curl"]]],
    ["lsit", "L-sit and leg raise", "hip", "D", "Arms straight, shoulders pushed down, legs as straight as you can hold.", [
      ["LS1", "Tuck support", 3, 15, "s", "", "Tuck support|Tuck L-sit"], ["LS2", "One-leg L-sit", 3, 10, "s", "u", "One-leg L-sit|Tuck L-sit"], ["LS3", "L-sit, 15 s", 3, 15, "s", "", "L-sit"], ["LS4", "L-sit, 30 s", 3, 30, "s", "", "L-sit"],
      ["HL1", "Hanging knee raise", 3, 10, "r", "", "Hanging knee raise"], ["HL2", "Hanging straight-leg raise to 90°", 3, 10, "r", "", "Hanging leg raise"], ["HL3", "Toes-to-bar", 3, 8, "r", "", "Toes-to-bar"]]],
    ["hs", "Handstand", "wrist", "D", "Fingers spread, arms locked, ribs in, look between the hands.", [
      ["HS1", "Wall plank, feet on the wall", 3, 30, "s", "x", "Wall plank"], ["HS2", "Chest-to-wall handstand", 3, 60, "s", "x", "Handstand hold (wall-supported)"], ["HS3", "Back-to-wall handstand", 3, 60, "s", "x", "Handstand hold (wall-supported)"],
      ["HS4", "Kick-up with a wall touch, attempts", 1, 10, "r", "x", "Handstand kick-up"], ["HS5", "Freestanding handstand, 5 s", 5, 5, "s", "x", "Freestanding handstand"], ["HS6", "Freestanding handstand, 15 s", 3, 15, "s", "x", "Freestanding handstand"],
      ["HS7", "Freestanding handstand, 60 s", 3, 60, "s", "x", "Freestanding handstand"]]],
    ["hspu", "Handstand push-up", "wrist", "D", "Head and hands make a triangle, elbows over the wrists, press back to locked arms.", [
      ["HP1", "Pike push-up, feet on the floor", 3, 10, "r", "", "Pike push-up"], ["HP2", "Pike push-up, feet on a box", 3, 8, "r", "", "Feet-elevated pike push-up"], ["HP3", "Wall handstand push-up to a pad", 3, 5, "r", "", "Wall handstand push-up|Handstand push-up (wall, strict)"],
      ["HP4", "Wall handstand push-up, full range", 3, 5, "r", "", "Wall handstand push-up|Handstand push-up (wall, strict)"], ["HP5", "Wall handstand push-up, 8 reps", 3, 8, "r", "", "Wall handstand push-up|Handstand push-up (wall, strict)"], ["HP6", "Freestanding handstand push-up", 3, 3, "r", "", "Freestanding handstand push-up"]]],
    ["mu", "Muscle-up", "elbow", "D", "Pull high and fast, lean over the bar, press out to straight arms.", [
      ["MU1", "High pull-up, bar to the lower chest", 3, 5, "r", "", "High pull-up|Explosive pull-up (high pull to chest or waist)"], ["MU2", "Straight-bar dip", 3, 8, "r", "", "Straight-bar dip|Straight bar dip"], ["MU3", "Band-assisted muscle-up", 3, 3, "r", "b", "Band-assisted muscle-up|Muscle-up transition drill (low bar or band-assisted)"],
      ["MU4", "Muscle-up", 3, 3, "r", "", "Muscle-up|Bar muscle-up (strict)"], ["MU5", "Muscle-up, 5 reps", 3, 5, "r", "", "Muscle-up|Bar muscle-up (strict)"]]],
    ["fl", "Front lever", "straight", "D", "Arms straight, shoulder blades pulled down, hips level with the shoulders.", [
      ["FL1", "Active hang", 3, 20, "s", "x", "Active hang"], ["FL2", "Tuck front lever", 3, 15, "s", "x", "Tuck front lever"], ["FL3", "Advanced tuck front lever", 3, 15, "s", "x", "Advanced tuck front lever"],
      ["FL4", "One-leg front lever", 3, 10, "s", "xu", "One-leg front lever"], ["FL5", "Straddle front lever", 3, 10, "s", "x", "Straddle front lever"], ["FL6", "Front lever", 3, 10, "s", "x", "Front lever|Front lever (full)"]]],
    ["bl", "Back lever", "straight", "D", "Arms straight, body in one line, build the German hang slowly.", [
      ["BL1", "German hang", 3, 20, "s", "x", "German hang"], ["BL2", "Tuck back lever", 3, 15, "s", "x", "Tuck back lever"], ["BL3", "Advanced tuck back lever", 3, 15, "s", "x", "Advanced tuck back lever"],
      ["BL4", "Straddle back lever", 3, 10, "s", "x", "Straddle back lever"], ["BL5", "Back lever", 3, 10, "s", "x", "Back lever|Back lever (full)"]]],
    ["pl", "Planche", "straight wrist", "D", "Arms locked, shoulders in front of the hands, back rounded a little.", [
      ["PN1", "Planche lean, hands at the hips", 3, 20, "s", "x", "Planche lean"], ["PN2", "Planche lean, shoulders past the hands", 3, 20, "s", "x", "Planche lean"], ["PN3", "Frog or crow stand", 3, 20, "s", "x", "Crow stand"],
      ["PN4", "Tuck planche", 3, 15, "s", "x", "Tuck planche"], ["PN5", "Advanced tuck planche", 3, 15, "s", "x", "Advanced tuck planche"], ["PN6", "Straddle planche", 3, 10, "s", "x", "Straddle planche"], ["PN7", "Planche", 3, 5, "s", "x", "Planche|Planche (full)"]]],
    ["hf", "Human flag", "straight", "D", "Top arm pulls, bottom arm pushes, body sideways and straight.", [
      ["HF1", "Vertical flag, body upright", 3, 10, "s", "x", "Vertical flag"], ["HF2", "Tuck flag", 3, 10, "s", "x", "Tuck flag"], ["HF3", "Straddle flag", 3, 5, "s", "x", "Straddle flag"], ["HF4", "Human flag", 3, 5, "s", "x", "Human flag"]]]
  ];
  // entry gates (1.3): the skill stays greyed until these steps are owned; BL0 also needs no elbow or shoulder pain tap in 4 weeks
  const GATES = { mu: ["MU0", ["PL7", "DP5"]], bl: ["BL0", ["DP4", "PL6"]], hf: ["HF0", ["HS2", "PL6"]] };
  const skOf = id => SK.find(s => s[0] === id), stepsOf = id => skOf(id)[5];
  const stepById = code => { for (const s of SK) { const i = s[5].findIndex(t => t[0] === code); if (i >= 0) return [s[0], i]; } return null; };
  const B = () => S().ttBody || {};
  const bodySet = () => !!B().set;
  const stOf = id => (B().st || {})[id];
  const owned = code => { const f = stepById(code); if (!f) return false; const s = stOf(f[0]); return !!s && (s.own ?? s.i - 1) >= f[1]; };
  const painRecent = (ids, days) => ids.some(id => ((B().lg || {})[id] || []).some(e => e.p && daysBetween(e.d, iso(today0())) <= days));
  const gateOk = id => { const g = GATES[id]; if (!g) return true; return g[1].every(owned) && (id !== "bl" || !painRecent(["pull", "dip", "mu", "fl", "bl"], 28)); };
  const minWeeks = st => (/x/.test(st[5]) ? 3 : 2) + (A.ageNow() >= 60 ? 1 : 0);   // 1.8, 1.9: one more week on each step from age 60
  const unitTxt = (st, v) => st[4] === "s" ? `${v} s` : plural(v, st[0] === "HS4" ? "attempt" : "rep");
  const stdTxt = st => `${st[2]} × ${st[4] === "s" ? st[3] + " s" : st[3]}${/u/.test(st[5]) ? " each side" : ""}`;
  const MIN_ENTRY = st => st[4] === "s" ? (st[3] <= 5 ? 3 : 5) : st[3] <= 3 ? 1 : 3;   // 3 x 3 reps or 3 x 5 s; a step whose own standard is that low (1.3: muscle-up 3 x 1-3, full planche 3 x 3-5 s) starts at the bottom of its range
  const needKg = st => /k/.test(st[5]) && !/ or /.test(st[1]);   // "Weighted push-up" needs added kg; "Weighted or archer row" does not
  // does one session meet the step's standard? sets at the standard with RIR 1 or more; one-side steps need it on each side
  const meets = (st, e, tgt) => { const ok = z => num(z[0]) >= tgt && (z[2] === "" || z[2] == null || +z[2] >= 1) && (/b/.test(st[5]) || !z[4]) && (!needKg(st) || num(z[1]) > 0);   // a set with a band passes only a band step; a weighted step needs added kg
    if (!/u/.test(st[5])) return e.s.filter(ok).length >= st[2];
    return ["L", "R"].every(sd => e.s.filter(z => (z[3] === sd || z[3] === "B" || !z[3]) && ok(z)).length >= st[2]); };
  const below = (st, e) => e.s.filter(z => num(z[0]) >= MIN_ENTRY(st)).length < Math.min(3, st[2], e.s.length);   // sets under the minimum count against the step; sets that were not done do not
  // the coach's move after the latest sessions: "up", "down" or "" (pass: 2 sessions in a row on the step, min weeks, no pain)
  function ladderMove(id, s, lg, todayIso) {
    const st = stepsOf(id)[s.i], on = lg.filter(e => e.i === s.i), last2 = on.slice(-2);
    if (!st) return "";
    const up = !A.holdOn || !A.holdOn();   // Rulebook G8: with Hold progress on, a ladder may move down but not up
    if (up && st[4] === "r" && !/k/.test(st[5]) && on.length && !on[on.length - 1].p && (!s.hold || todayIso >= s.hold) && on[on.length - 1].s.some(z => num(z[0]) > 30 && (/b/.test(st[5]) || !z[4]))) return s.i < stepsOf(id).length - 1 ? "up" : "";   // over 30 reps = step up (1.6)
    if (up && last2.length === 2 && last2.every(e => !e.p) && last2.every(e => meets(st, e, st[3])) && daysBetween(s.since, todayIso) >= 7 * minWeeks(st) && (!s.hold || todayIso >= s.hold) && s.i < stepsOf(id).length - 1) return "up";
    if (last2.length === 2 && last2.every(e => below(st, e)) && s.i > 0 && (!s.hold || todayIso >= s.hold)) return "down";   // never a second step down inside the 1-week hold
    return "";
  }
  const testsOf = id => ((B().ts || {})[id] || []);
  const practised = id => [...((B().lg || {})[id] || []), ...testsOf(id)].map(e => e.d).filter(d => d <= iso(today0())).sort();
  // the first day back after the last break of 14 days or more, today while the break lasts, "" with no break
  const backOn = id => { const ds = [...practised(id), iso(today0())]; return ds.filter((d, k) => k && daysBetween(ds[k - 1], d) >= 14).pop() || ""; };
  const onStep = (id, from = "") => { const s = stOf(id); return ((B().lg || {})[id] || []).filter(e => e.d < iso(today0()) && e.i === s.i && e.d >= s.since && e.d >= from && !e.n); };   // the finished sessions on the current step
  // the last day with sets of this ladder in the Log tab, earlier blocks too: they are practice of the skill
  const logDay = id => { const names = new Set(stepsOf(id).flatMap(z => z[6].toLowerCase().split("|"))), at = A.vrows().filter(y => names.has(String(y.plain).trim().toLowerCase()) && A.loggedSets(y)).map(A.gapT).filter(Boolean); return at.length ? iso(new Date(at.reduce((a, b) => Math.max(a, b)))) : ""; };
  // steps to take off after 28 and 84 days without the skill, less those taken when the current step began in the same break
  const offSteps = id => { const steps = last => { const by = d => { const n = last ? daysBetween(last, d) : 0; return n >= 84 ? 2 : n >= 28 ? 1 : 0; }; return by(iso(today0())) - by(stOf(id).since); }, card = practised(id).pop(); if (!(steps(card) > 0)) return 0; const log = logDay(id); return log > card ? Math.min(steps(log), steps(card)) : steps(card); };
  // a step down is saved, so the sheet's settings are read first: another device can hold newer sessions, also when this page stayed open for weeks
  let freshOn = "", freshT = 0;
  const fresh = () => { const t = iso(today0()); if (freshOn === t) return true;
    if (Math.abs(Date.now() - freshT) > 1e4) { freshT = Date.now(); A.loadSettingsTab().then(failed => { if (failed) return; freshOn = t; if (!document.activeElement?.matches("input,select,textarea")) A.render(); }); } return false; };
  function bodyEval() {   // runs on each draw: applies at most one move per skill, from finished sessions (before today)
    const b = B(); if (!b.st || A.CV()) return []; const t = iso(today0()), out = [], was = JSON.stringify(b); let quiet = true;   // coach view: these are the coach's own settings, and their sheet is not read
    for (const id of Object.keys(b.st)) { if (!skOf(id) || !b.st[id]) continue; const s = b.st[id], lg = onStep(id), off = Math.min(s.i, offSteps(id));
      if (off > 0) { if (!fresh()) continue; s.i -= off; s.since = t; s.hold = iso(dAdd(today0(), 7)); out.push([id, "down"]); continue; }
      if (lg.length && lg[lg.length - 1].d <= (s.ev || "")) continue;
      let mv = ladderMove(id, s, lg, t); if (mv === "up") mv = ladderMove(id, s, onStep(id, backOn(id)), t);   // a pass from before a break does not count (Rulebook P12)
      if (!mv && ladderMove(id, s, lg, iso(dAdd(today0(), 28))) === "up") continue;   // passed, only the weeks on the step are missing: look again on the next draw
      s.ev = lg.length ? lg[lg.length - 1].d : s.ev;
      if (mv) quiet = false;
      if (mv === "up") { s.own = Math.max(s.own ?? s.i - 1, s.i); s.i++; s.since = t; s.hold = ""; out.push([id, "up"]); }
      else if (mv === "down") { s.i--; s.since = t; s.hold = iso(dAdd(today0(), 7)); out.push([id, "down"]); } }
    if (out.length) { b.moved = { d: t, m: out };
      const sn = A.ls.get("gl.setSnap", {}), at = A.ls.get("gl.setT", {});   // a step down for time off is newer than this copy only: a session that another phone has not sent yet still wins
      if (quiet && sn.ttBody === was) { sn.ttBody = JSON.stringify(b); at.ttBody = (at.ttBody || 0) + 1; A.ls.set("gl.setSnap", sn); A.ls.set("gl.setT", at); }
      save(); }
    return out;
  }
  function painTap(id) {   // G5 + 1.3: one step down on this skill and the skills that load the same joint, held 1 week
    const b = B(), j = skOf(id)[2].split(" "), t = iso(today0());
    for (const k of Object.keys(b.st || {})) { if (!skOf(k) || !b.st[k] || !skOf(k)[2].split(" ").some(z => j.includes(z))) continue; const s = b.st[k]; if (s.i > 0) s.i--; s.since = t; s.hold = iso(dAdd(today0(), 7)); }
    const lg = ((b.lg = b.lg || {})[id] = b.lg[id] || []); let e = lg.find(x => x.d === t && x.i === b.st[id].i); if (!e) lg.push(e = { d: t, i: b.st[id].i, s: [] }); e.p = 1;
    save();
  }
  const testDue = id => { const ts = testsOf(id), s = stOf(id); if (!s || (A.holdOn && A.holdOn()) || (s.tnext && iso(today0()) < s.tnext) || backOn(id) && daysBetween(backOn(id), iso(today0())) < 14) return false; const last = ts.length ? ts[ts.length - 1].d : s.start || s.since;
    return daysBetween(last, iso(today0())) >= (ts.length ? 28 : 14); };   // every 4-6 weeks, never inside 2 weeks
  // progress on a test only above the smallest real change: max(5 reps, 20%) or max(5 s, 15%) (1.7); baseline = best of the first 2 tests on the step
  function testLine(id) {
    const ts = testsOf(id); if (!ts.length) return "No test yet. The first test comes 2 weeks after you start the skill.";
    const last = ts[ts.length - 1], st = stepsOf(id)[last.i] || stepsOf(id)[0], same = ts.filter(t => t.i === last.i), best = same.reduce((a, t) => t.v > a.v ? t : a, same[0]);
    let txt = `Best test: ${unitTxt(st, best.v)} on ${esc(st[0])}, ${esc(fmtDate(day0(best.d)))}.`;
    if (same.length >= 3) { const base = Math.max(same[0].v, same[1].v), gain = best.v - base, swc = st[4] === "s" ? Math.max(5, base * 0.15) : Math.max(5, base * 0.2);
      txt += gain > swc ? ` That is ${unitTxt(st, gain)} more than your baseline.` : " Same as your baseline."; }
    else if (same.length < 2) txt += " Your baseline is the best of your first 2 tests.";
    const b0 = same[0].bw, b1 = last.bw; if (b0 && b1 && Math.abs(b1 - b0) / b0 >= 0.03) txt += ` Your body weight is ${Math.round(Math.abs(b1 - b0) / b0 * 100)}% ${b1 > b0 ? "higher" : "lower"} than at your first test, so each rep moves a different load.`;
    return txt;
  }
  // the ladder step for an exercise row on Train (shown inside every row for all Calisthenics users, 4.2)
  function stepFor(name) {
    const n = String(name || "").toLowerCase(); let hit = null;
    for (const s of SK) { const own = stOf(s[0]); const ix = s[5].map((t, i) => t[6].toLowerCase().split("|").includes(n) ? i : -1).filter(i => i >= 0); if (!ix.length) continue;
      const i = own && ix.includes(own.i) ? own.i : ix[0]; if (!hit || own) hit = [s, i]; if (own) break; }
    return hit;
  }
  function rowStep(x) {
    const h = stepFor(x.plain); if (!h) return ""; const [s, i] = h, st = s[5][i], nx = s[5][i + 1];
    const reps = x.s.map(z => num(z.reps)).filter(v => v != null), over = st[4] === "r" && reps.some(v => v > 30);
    return `<div class="wu tt-step"><b>${esc(s[1])} · ${st[0]}</b> ${esc(st[1])}. Standard to move up: ${stdTxt(st)}, RIR 1 or more, in 2 sessions in a row.${st[4] === "s" ? ` <button type="button" class="linkbtn" data-tt="hold" data-i="${A.rowIndex(x)}">Hold timer</button>` : ""}${over && nx && !(A.holdOn && A.holdOn()) ? ` Over 30 reps: next time use ${nx[0]}, ${esc(nx[1].toLowerCase())}.` : ""}</div>`;
  }

  function bodySetup() {
    const b = B(), pick = b.pick || (b.skills || []).slice(), eq = b.peq || b.eq || [], at = id => (b.pplace || {})[id] ?? (stOf(id) ? stOf(id).i : (b.place || {})[id] || 0);   // the current step, never the first saved start
    const sk = SK.map(s => [s[0], s[1] + (GATES[s[0]] && !gateOk(s[0]) ? ` <small>needs ${GATES[s[0]][1].join(" and ")}</small>` : ""), GATES[s[0]] && !gateOk(s[0])]);
    const place = pick.map(id => `<label class="tt-f"><span>${esc(skOf(id)[1])}: where do you start?</span><select data-tt-place="${id}"><option value="0">I don't know: start at the first step</option>${stepsOf(id).map((t, i) => `<option value="${i}"${at(id) === i ? " selected" : ""}>${t[0]} ${esc(t[1])}: you can do ${stdTxt(stepsOf(id)[Math.max(0, i - 1)])}${i ? " of the step before" : ""}</option>`).join("")}</select></label>`).join("");
    return card("tt-setup", `<h2>Set up Calisthenics</h2><p class="sub">Pick up to 3 skills to work on. Each skill has a ladder of steps with a standard to move up. If you only want to build muscle with your body weight, pick none: your session then shows the ladder step inside each exercise.</p>
      <div class="tt-lab">Skills (up to 3)</div>${chips("bpick", sk, pick, true)}
      <div class="tt-lab">Equipment</div>${chips("beq", [["bar", "Pull-up bar"], ["dip", "Dip bars or rings"], ["par", "Parallettes"], ["band", "Bands"], ["vest", "Vest or belt"]], eq, true)}
      ${place}${pick.length ? `<p class="hint">Not sure? A quick test: 3 sets of 3 reps (or 3 holds of 5 s) on a step means you can start there.</p>` : ""}
      <div class="tt-btns"><button type="button" class="btn full" data-tt="bsave">${pick.length ? "Save my skills" : "No skill goal: build muscle only"}</button></div>`);
  }
  function bodyCard() {
    const b = B(), ids = (b.skills || []).filter(id => stOf(id)), t = iso(today0()); if (!ids.length) return "";
    const mv = b.moved && b.moved.d === t ? b.moved.m : [];
    const parts = ids.map(id => { const s = stOf(id), st = stepsOf(id)[s.i], lg = ((b.lg || {})[id] || []), on = onStep(id, backOn(id)), okAt = k => on.length >= k && meets(st, on[on.length - k], st[3]) && !on[on.length - k].p, passed = okAt(1) ? okAt(2) ? 2 : 1 : 0;
      const td = lg.find(e => e.d === t && e.i === s.i) || { s: [] }, wk = Math.floor(daysBetween(s.since, t) / 7) + 1, m = mv.find(z => z[0] === id);
      if (testDue(id) && !td.s.length && !ill()) return `<div class="tt-sk test"><div class="tt-skh"><b>${esc(skOf(id)[1])} · test day</b><span>${st[0]}</span></div><p class="sub">${A.noFail() ? "One" : "One all-out"} set of ${esc(st[1].toLowerCase())} after a warm-up and 3 minutes of rest: ${st[4] === "s" ? "hold as long as you can with good form" : "as many clean reps as you can"}. ${A.noFail() ? st[4] === "s" ? "Stop just before the form breaks" : "Stop with 1 good rep left" : "Stop when the form breaks"}.</p>
        <div class="tt-set"><label class="tt-f"><span>${st[4] === "s" ? "Seconds" : "Reps"}</span><input inputmode="numeric" id="tt-test-${id}" data-tt-test="${id}" aria-label="Test result"></label>${st[4] === "s" ? `<button type="button" class="btn alt" data-tt="hold" data-tgt="tt-test-${id}">Hold timer</button>` : ""}<button type="button" class="btn" data-tt="tsave" data-id="${id}">Save test</button><button type="button" class="linkbtn" data-tt="tskip" data-id="${id}">Not today</button></div></div>`;
      const down = ill() && s.i > 0 ? stepsOf(id)[s.i - 1] : null;
      return `<div class="tt-sk"><div class="tt-skh"><b>${esc(skOf(id)[1])} · ${st[0]} ${esc(st[1].toLowerCase())}</b><span>${passed}/2 sessions passed</span></div>
        ${m ? `<p class="tt-mv">${m[1] === "up" ? `New step unlocked: ${st[0]}, ${esc(st[1].toLowerCase())}.` : `You are on ${st[0]} for at least a week.`}</p>` : ""}
        ${down ? `<p class="sub">You said you feel ill, so practise one step down today: ${down[0]} ${esc(down[1].toLowerCase())}. It does not count toward moving up.</p>` : ""}
        <p class="sub">Standard: ${stdTxt(st)}${needKg(st) ? " with added kg" : ""}, RIR 1 or more, in 2 sessions in a row. Week ${wk} on this step (at least ${minWeeks(st)}).${/b/.test(st[5]) ? "" : " A set with a band does not count on this step."} ${esc(skOf(id)[4])}</p>
        ${td.s.length ? `<ol class="tt-sets">${td.s.map(z => `<li>${unitTxt(st, z[0])}${z[1] ? ` +${esc(z[1])} kg` : ""}${z[4] ? `, band ${esc(z[4])}` : ""}${z[2] !== "" && z[2] != null ? `, RIR ${esc(z[2])}` : ""}${z[3] && z[3] !== "B" ? `, ${z[3] === "L" ? "left" : "right"}` : ""}</li>`).join("")}</ol>` : ""}
        <div class="tt-set" data-sk="${id}"><label class="tt-f"><span>${st[4] === "s" ? "Seconds" : st[0] === "HS4" ? "Attempts" : "Reps"}</span><input inputmode="numeric" id="tt-v-${id}" aria-label="${st[4] === "s" ? "Hold seconds" : "Reps"}"></label>
          ${st[4] === "s" ? `<button type="button" class="btn alt" data-tt="hold" data-tgt="tt-v-${id}">Hold timer</button>` : ""}
          <label class="tt-f sm"><span>Added kg</span><input inputmode="decimal" id="tt-k-${id}" aria-label="Added kg"></label>${/b/.test(st[5]) || (b.eq || []).includes("band") ? `<label class="tt-f sm"><span>Band</span><input id="tt-b-${id}" aria-label="Band" placeholder="kg or colour"></label>` : ""}
          <div class="tt-f"><span>RIR</span>${chips("rir-" + id, [["0", "0"], ["1", "1"], ["2", "2"], ["3", "3+"]], (b.ui || {})["rir-" + id] ?? "2")}</div>
          ${/u/.test(st[5]) ? `<div class="tt-f"><span>Side</span>${chips("side-" + id, [["L", "Left"], ["R", "Right"]], (b.ui || {})["side-" + id] || "L")}</div>` : ""}
          <button type="button" class="btn" data-tt="bset" data-id="${id}">Save set</button></div>
        <button type="button" class="linkbtn tt-pain" data-tt="pain" data-id="${id}">Pain in this skill</button></div>`; });
    return card("tt-body", `<h2>Skill block first</h2><p class="sub">5 to 15 minutes while you are fresh: 3 to 6 holds or 3 to 5 short sets per skill, 30 to 90 s of hold time in total. Then the strength block below: 2 to 4 hard sets per movement at RIR 1 to 3 (pull-ups and dips RIR 1 to 2).</p>${parts.join("")}`);
  }
  function progSkills() {
    const b = B();
    if (!bodySet()) return bodySetup();
    const ids = Object.keys(b.st || {}).filter(id => skOf(id) && b.st[id]);
    const lad = id => { const s = stOf(id), g = GATES[id];
      return `<section class="card tt"><div class="tt-skh"><h2>${esc(skOf(id)[1])}</h2><span>${(b.skills || []).includes(id) ? "Active" : "Later"}</span></div>
        <ol class="tt-lad">${g ? `<li class="gate ${gateOk(id) ? "own" : "lock"}" title="Entry gate"><b>${g[0]}</b><span>Needs ${g[1].join(" and ")}${id === "bl" ? ", no elbow or shoulder pain" : ""}</span></li>` : ""}${stepsOf(id).map((t, i) => `<li class="${i < s.i || i <= (s.own ?? -1) ? "own" : i === s.i ? "cur" : "lock"}"${i === s.i ? ' aria-current="step"' : ""}><b>${t[0]}</b><span>${esc(t[1])} · ${stdTxt(t)}</span></li>`).join("")}</ol>
        <p class="sub">${testLine(id)}</p></section>`; };
    return `${ids.length ? ids.map(lad).join("") : card("", `<h2>Skills</h2><p class="sub">You have no skill goal. Your bodyweight exercises show their ladder step on Train, and their sets count toward your weekly sets per muscle like any lift.</p>`)}
      ${card("", `<p class="sub">Each skill moves on its own: there is no single calisthenics level. Bodyweight exercises in your session count toward your weekly sets per muscle; sets on the skill card and holds do not.</p><button type="button" class="btn alt full" data-tt="bedit">Change skills or equipment</button>`)}`;
  }

  /* ================= TT14C Conditioning: round timer (3.2) =================
     One engine, 6 formats. A session: { fmt, work, rest, rounds, sets, setRest, cap, every, ladder, st: [stations] }.
     Intervals: rounds = stations in one set, sets = passes; total = sets x (rounds x (work + rest) - rest) + (sets - 1) x setRest. */
  const FMT = { int: "Intervals", emom: "EMOM", amrap: "AMRAP", ft: "For time", lad: "Ladder", chip: "Chipper" };
  function totalSec(s) {
    if (s.fmt === "int") return s.sets * (s.rounds * (s.work + s.rest) - s.rest) + (s.sets - 1) * s.setRest;
    if (s.fmt === "emom") return s.rounds * s.every;
    return s.cap;   // AMRAP, For time, Ladder and Chipper end at the cap
  }
  const WARM = [["Easy march or jog on the spot", 60], ["Arm circles and shoulder rolls", 60], ["Slow air squats", 60], ["Hip hinges", 60], ["Easy jumping jacks or step jacks", 60]], COOL = [["Easy walk", 60], ["Calf and hip stretch", 60], ["Chest and shoulder stretch", 60]];
  function segs(s, o = {}) {   // the timer's plan: [{ k: kind, t: seconds, st, lab, r, of }]
    const out = [{ k: "ready", t: 10, lab: "Get ready" }], name = st => `${st.n}${st.a ? ` · ${st.a}` : ""}`;
    if (o.warm !== false) WARM.forEach(([n, t]) => out.push({ k: "warm", t, lab: "Warm-up", st: n }));
    if (s.fmt === "int") for (let p = 0; p < s.sets; p++) for (let r = 0; r < s.rounds; r++) {
      const st = s.st[r % s.st.length]; out.push({ k: "work", t: s.work, lab: "Work", st: name(st), r: p + 1, of: s.sets, legs: st.legs });
      const last = r === s.rounds - 1; if (!last) out.push({ k: "rest", t: s.rest, lab: "Rest" }); else if (p < s.sets - 1) out.push({ k: "rest", t: s.setRest, lab: "Rest" }); }
    else if (s.fmt === "emom") for (let r = 0; r < s.rounds; r++) { const st = s.st[r % s.st.length]; out.push({ k: "work", t: s.every, lab: s.every === 60 ? "Every minute" : "Every 2 minutes", st: name(st), r: r + 1, of: s.rounds }); }
    else out.push({ k: s.fmt, t: s.cap, lab: FMT[s.fmt], st: s.st.map(name).join(" · ") });
    if (o.cool !== false) COOL.forEach(([n, t]) => out.push({ k: "cool", t, lab: "Cool-down", st: n }));
    return out;
  }

  // movement library (3.2-3.6): [name, unit, amount, legs, jump, kit, easier, harder, olympic]
  const MV = {
    sq: ["Air squat", "r", 12, 1, 0, "", "", "jsq"], jsq: ["Jump squat", "r", 10, 1, 1, "", "sq", ""], pu: ["Push-up", "r", 10, 0, 0, "", "kpu", ""], kpu: ["Knee push-up", "r", 10, 0, 0, "", "", "pu"],
    su: ["Sit-up", "r", 12, 0, 0, "", "", ""], pl: ["Plank", "s", 30, 0, 0, "", "", ""], mc: ["Mountain climber", "r", 20, 0, 0, "", "", ""], lu: ["Reverse lunge", "r", 12, 1, 0, "", "", "jlu"],
    jlu: ["Jump lunge", "r", 10, 1, 1, "", "lu", ""], bp: ["Burpee", "r", 8, 1, 1, "", "sbp", ""], sbp: ["Step-back burpee", "r", 8, 1, 0, "", "", "bp"], jj: ["Jumping jack", "r", 30, 0, 1, "", "sj", ""],
    sj: ["Step jack", "r", 30, 0, 0, "", "", "jj"], stp: ["Box step-up", "r", 12, 1, 0, "", "", "bj"], bj: ["Box jump", "r", 8, 1, 1, "", "stp", ""],
    dbt: ["Dumbbell thruster", "r", 10, 1, 0, "db", "", ""], dbr: ["Dumbbell row", "r", 10, 0, 0, "db", "", ""], gob: ["Goblet squat", "r", 12, 1, 0, "db", "", ""], kbs: ["Kettlebell swing", "r", 15, 1, 0, "db", "", ""],
    dbp: ["Dumbbell push press", "r", 10, 0, 0, "db", "", ""], row: ["Row", "cal", 12, 1, 0, "mach", "", ""], bike: ["Bike", "cal", 12, 1, 0, "mach", "", ""],
    pull: ["Strict pull-up", "r", 5, 0, 0, "bar", "", ""], kip: ["Kipping pull-up", "r", 8, 0, 0, "bar", "pull", ""], dl: ["Barbell deadlift", "r", 8, 1, 0, "bb", "", ""], pc: ["Power clean", "r", 3, 1, 0, "bb", "", "", 1]
  };
  // the names that count as the station's own lift: a load is never converted from another lift (Rulebook P18)
  const LOAD_RE = { dbt: /^(db|dumbbell) thruster$/i, gob: /^(kettlebell )?goblet squat$/i, kbs: /^((russian|two-hand|hardstyle) )?(kettlebell|kb) swing$|^russian swing$/i, dbr: /^((one|single)-arm )?(db|dumbbell) row( \(bench-supported\))?$/i, dbp: /^(db|dumbbell) push press$/i, dl: /^(barbell |conventional )?deadlift( \(barbell\))?$/i, pc: /^power clean$/i };
  const G = () => S().ttGrind || {};
  const grindSet = () => !!G().set;
  const gDays = () => cRows().filter(r => r[1] === "Conditioning").map(r => r[0]).sort();
  const gKnown = () => D().cardio === null || cRows().length > 0 || D().cdAt > 0;   // an unread Cardio tab is not a break
  // Rulebook C8: 84 days or more without a session is a restart, so week 1 is the week of the first session after it. The saved start stays.
  let gMemo = {};
  const gStart = () => { const s = G().start, t = iso(today0()); if (!s || !gKnown()) return s; const ds = gDays().filter(d => d > s && d <= t), k = s + t + ds; if (gMemo.k === k) return gMemo.v;
    let from = s, last = s; for (const d of [...ds, t]) { if (daysBetween(last, d) >= 84) from = iso(monOf(day0(d))); last = d; } gMemo = { k, v: from }; return from; };
  // the days off before the first session of week w since `from`; in this week, before today when there is none yet
  function gGap(from, w) {
    const a = iso(dAdd(day0(from), (w - 1) * 7)), b = iso(dAdd(day0(from), w * 7)), t = iso(today0()), ds = gDays().filter(d => d >= from && d <= t), last = ds.filter(d => d < a).pop(), d = ds.find(d => d >= a && d < b) || (t >= a && t < b ? t : "");
    return last && d ? daysBetween(last, d) : 0;
  }
  const gBack = () => !!G().start && gGap(gStart(), gWeek()) >= 14;   // the week of a return: no Hard session, no benchmark
  const gWeek = () => G().start ? Math.max(1, Math.floor(daysBetween(gStart(), iso(monOf(today0()))) / 7) + 1) : 1;   // a start date ahead of this phone's clock (set on another device) is week 1, not week -2
  const slowStart = () => { const a = A.ageNow(), h = num(S().height), w = num(S().weight); return a >= 60 || (h > 100 && w && w / ((h / 100) ** 2) >= 30) || S().exp === "start" || !!G().unfit; };
  const foundWeeks = () => slowStart() ? 8 : 4;
  const kitOk = id => { const k = MV[id][5], g = G(); if (!k) return true; if (k === "bar") return g.pull === "1-4" || g.pull === "5+"; return (g.eq || []).includes(k); };
  function allowed(id) {
    const m = MV[id], g = G(); if (!kitOk(id)) return false;
    if (g.nojump && m[4]) return false;
    if (id === "kip" && g.pull !== "5+") return false;                           // kipping after 5 strict pull-ups
    if (id === "bj" && gWeek() <= foundWeeks()) return false;                     // box jumps step down
    return true;
  }
  const swapOf = id => { let k = id; for (let n = 0; n < 3 && !allowed(k); n++) k = MV[k][6] || k; return allowed(k) ? k : ""; };
  const HEAVY = ["pull", "kip", "dl", "pc", "dbp"];
  // stations: one for legs, one push, one pull or hinge, one core and one engine move, from the kit the person has
  const ROLES = [["legs", ["gob", "dbt", "sq", "lu", "stp"]], ["push", ["kpu", "pu", "dbp"]], ["pull", ["dbr", "kbs", "pull", "dl"]], ["core", ["su", "pl", "mc"]], ["engine", ["row", "bike", "sbp", "sj", "bp", "jj"]], ["legs2", ["lu", "sq", "stp", "kbs"]]];
  function stations(n, seed) {
    const out = [];
    for (const [, ids] of ROLES) { if (out.length >= n) break; const ok = ids.map(swapOf).filter((k, i, a) => k && a.indexOf(k) === i && !out.includes(k)); if (ok.length) out.push(ok[(seed % ok.length + ok.length) % ok.length]); }
    return out;
  }
  function grindLvl() {   // one step a week (3.3): +1 round, then rest -5 s, then load +2.5-5%, then harder scaling; every 4th week holds
    const g = G(), start = gStart(), again = start !== g.start, was = g.bk && g.bk.s === start ? g.bk : again ? {} : g, lv = Object.assign({ r: 0, rest: 0, load: 0, sc: 0 }, was.lv), wk = gWeek(), F = foundWeeks();
    const down = (o, n) => { for (; n > 0; n--) { const k = ["sc", "load", "rest", "r"].find(k => o[k] > 0); if (k) o[k]--; } return o; }, steps = w => { const d = start ? gGap(start, w) : 0; return d >= 28 ? 2 : d >= 14 ? 1 : 0; };   // Rulebook C8
    let ev = was.ev || 0, side = again || was === g.bk;   // from the first break on, the level lives in bk: lv and ev stay as they were before it
    for (let w = ev + 1; w < wk; w++) { ev = w;
      const off = steps(w); if (off) { side = true; down(lv, off); continue; }
      if (w % 4 === 0) continue;                                                   // hold week
      const ss = grinds().filter(x => x.src !== "class" && x.d >= iso(dAdd(day0(start), (w - 1) * 7)) && x.d < iso(dAdd(day0(start), w * 7)) && x.plan);
      if (!ss.length) continue;                                                     // a week with no sessions holds
      const nw = iso(dAdd(day0(start), w * 7)), done = x => (x.plan ? (num(x.done) || 0) / Math.max(1, num(x.plan)) : 1), last = ss[ss.length - 1];
      if (ss.length >= 2 && done(ss[ss.length - 1]) < 0.8 && done(ss[ss.length - 2]) < 0.8) { down(lv, 1); continue; }   // under 80% twice: one step down
      if (A.holds && A.holds().some(h => h[0] <= nw && nw < h[1])) continue;        // Rulebook G8: no step up into a week that starts on Hold progress, also after the switch is off
      if (done(last) < 1 || last.eff === "hard" || w <= F && lv.r >= 1) continue;   // under 100% or Hard: hold (Foundations adds 1 round at most)
      const s0 = baseSession(w + 1, 0, lv);
      if (s0.hardMin + s0.work * s0.st.length / 60 <= 20 && s0.sets < 6) lv.r++;
      else if (s0.rest > 15 && w > F) lv.rest++;
      else if (lv.load < 4 && w > F && s0.st.some(k => MV[k][5] && MV[k][5] !== "mach" && MV[k][5] !== "bar")) lv.load++;
      else if (w > F && s0.st.some(k => MV[k][7] && allowed(MV[k][7]))) lv.sc++;
    }
    if (again && was !== g.bk) lv.load = Math.min(lv.load, (g.lv || {}).load || 0);   // the first pass over old weeks uses today's equipment: never a higher load than the saved one
    if (ev > (was.ev || 0) && (D().cdAt >= +monOf(today0()) || cRows().length && !gBack())) { const o = { lv: { ...lv }, ev }; if (side) g.bk = { s: start, ...o }; else Object.assign(g, o); save(); }   // Cardio read this week, or a copy that shows no break now: an old copy misses the return on another phone
    return down(lv, steps(wk));
  }
  // a session for week wk, session n of the week. Foundations: 30/30 or EMOM, Moderate, 20-25 min (8 weeks for a slow start)
  function baseSession(wk, n, lv) {
    const g = G(), F = foundWeeks(), found = wk <= F, mins = found ? Math.min(25, g.mins || 20) : g.mins || 30, seed = wk * 3 + n;
    let ids = stations(found ? 6 : 5, seed);
    for (let k = 0; k < (lv.sc || 0); k++) { const i = ids.findIndex(id => MV[id][7] && allowed(MV[id][7])); if (i < 0) break; ids[i] = MV[ids[i]][7]; }
    const kind = found ? (n % 2 ? "emom" : "int") : ["int", "emom", "amrap"][n % 3];
    const hard = !found && kind === "amrap" && wk % 3 === 0;   // every third week the AMRAP day is a For time ladder (Hard)
    const chip = !found && !hard && kind === "amrap" && wk % 5 === 0, pre = String(g.preset || "40/20").split("/").map(Number);   // a chipper now and then (never in Foundations); presets 40/20, 45/15, 20/10
    const s = { fmt: hard ? "lad" : chip ? "chip" : kind, st: ids, wk, n, work: found ? 30 : pre[0], rest: found ? 30 : pre[1], sets: 0, setRest: 0, rounds: 0, every: 60, cap: 0, ladder: hard ? [21, 15, 9] : null };
    if (s.fmt === "int") { s.rest = Math.max(15, s.rest - 5 * (lv.rest || 0)); s.setRest = Math.max(s.rest, 30); s.rounds = ids.length;
      const one = s.rounds * (s.work + s.rest) - s.rest; s.sets = Math.max(2, Math.min(6, Math.floor((mins * 60 - 10 * 60 + s.setRest) / (one + s.setRest)) + (lv.r || 0) - 1)); }
    if (s.fmt === "emom") { const oly = ids.includes("pc"); s.every = oly ? 120 : 60; s.rounds = Math.max(8, Math.min(24, Math.floor((mins - 8) * 60 / s.every)) + 2 * (lv.r || 0)); }
    if (s.fmt === "amrap") s.cap = Math.max(8, Math.min(20, mins - 10 + 2 * (lv.r || 0))) * 60;
    if (s.fmt === "lad") { s.cap = Math.min(20, mins - 10) * 60; s.st = ids.filter(id => !HEAVY.includes(id)).slice(0, 3); }
    if (s.fmt === "chip") s.cap = Math.min(20, mins - 10) * 60;
    if (s.fmt === "chip" || s.fmt === "amrap") s.st = s.st.filter(id => !HEAVY.includes(id));   // TT 3.6 rule 7: pull-ups, deadlifts, cleans and overhead presses go in EMOM or intervals, never in rounds against the clock (the ladder filters above)
    s.hard = !!hard || s.fmt === "chip";
    s.hardMin = s.fmt === "int" ? s.sets * s.rounds * s.work / 60 : s.fmt === "emom" ? s.rounds * 0.5 : s.cap / 60;
    return s;
  }
  // entry caps (3.6): a new movement gets 50 reps or fewer in each of its first 2 sessions, then +25% a week
  function capReps(id, amount, passes) {
    if (MV[id][1] !== "r") return amount; let m = (G().mv || {})[id]; const start = gStart();
    if (m && start !== G().start) { const ds = grinds().filter(x => x.d >= start && (x.st || []).some(z => z[0] === id)).map(x => x.d).sort(); m = ds.length ? { d: ds[0], n: ds.length } : null; }   // after a restart each move is new again
    const cap = !m || m.n < 2 ? Math.floor(50 / Math.max(1, passes)) : Math.floor(50 / Math.max(1, passes) * Math.pow(1.25, Math.max(0, Math.floor(daysBetween(m.d, iso(today0())) / 7))));
    return Math.max(1, Math.min(amount, cap));
  }
  // intervals: as many reps as good form allows, inside the entry cap (TT 3.6 rule 2); a cap of 100 or more reps a round does not bind
  const intCap = (id, sets) => { const c = capReps(id, 999, sets); return c < 100 ? `as many as you can with good form, up to ${c} reps` : "as many as you can with good form"; };
  function loadFor(id, lv) {
    if (!MV[id][5] || MV[id][5] === "mach" || MV[id][5] === "bar") return "";
    // 40-60% of the estimated max from the last 2 sessions on the newest machine, in the number the person types there. A slip
    // (300 for 30) is left out; a rack pull, paused or marked set, a band and a machine with a measured start weight give no number.
    const ys = A.vrows().filter(y => LOAD_RE[id].test(y.plain) && !y._code && !y.ex && A.loggedSets(y)).sort((a, b) => A.dIndexOf(b) - A.dIndexOf(a)), own = ys[0] && A.mk(ys[0]), m = own && A.machOf(own);
    const es = !own || m.cal === "scale" || /band/.test(m.tags) ? [] : ys.filter(y => A.mk(y) === own).slice(0, 2).flatMap(y => y.s.map(z => { const w = A.sLoad(y, z), n = +z.reps;
      return z.reps !== "" && n >= A.e1Min() && n <= 12 && A.trueLoad(y, w) ? A.setE1(w, n, z.rir === "" ? null : A.effQ(+z.rir), A.e1Kind(y.plain)).e : 0; })).filter(e => e > 0), low = Math.min(...es);
    if (!es.length) return "a load you could lift 15 to 20 times";
    const f = (MV[id][8] ? 0.5 : 0.45) * (1 + 0.035 * (lv.load || 0));
    return A.fmtL(own, Math.round(Math.max(...es.filter(e => !A.loadTypo(e, low))) * Math.min(0.6, f) * 2) / 2);
  }
  function session(wk, n, soft) {   // the session as the timer runs it, with amounts, loads, entry caps and the deload; soft = the planner had no room for a Hard day (G2)
    const lv = grindLvl(), s = baseSession(wk, n, lv), g = G(), deload = g.deload === iso(monOf(today0()));
    if ((soft || gBack()) && s.hard) { s.fmt = "amrap"; s.ladder = null; s.hard = false; s.cap = Math.min(s.cap || 900, 900); s.st = s.st.filter(id => !HEAVY.includes(id)); }
    const first = n === 0 && wk <= foundWeeks() && !grinds().some(x => x.src === "app" && !x.bench && x.d >= gStart());   // TT 3.6 rule 1: the first Foundations session has half the planned rounds
    if (first) { if (s.fmt === "int") s.sets = Math.max(1, Math.round(s.sets / 2)); if (s.fmt === "emom") s.rounds = Math.max(4, Math.round(s.rounds / 2)); }
    if (deload) { if (s.fmt === "int") s.sets = Math.max(1, Math.round(s.sets / 2)); if (s.fmt === "emom") s.rounds = Math.max(4, Math.round(s.rounds / 2)); if (s.cap) s.cap = Math.round(s.cap / 2 / 60) * 60; }
    if (ill() || (g.hurt && daysBetween(g.hurt, iso(today0())) <= 7 && (g.hurtN || 0) < 2)) { s.easy = true; s.hard = false; if (s.fmt === "lad") { s.fmt = "emom"; s.every = 60; s.rounds = 10; s.cap = 0; s.ladder = null; } if (s.fmt === "int") s.sets = Math.max(1, Math.round(s.sets / 2)); if (s.fmt === "amrap") s.cap = Math.round(s.cap / 2 / 60) * 60 || 300; }   // G5: Easy and shorter
    const passes = s.fmt === "int" ? s.sets : s.fmt === "emom" ? Math.ceil(s.rounds / s.st.length) : s.fmt === "lad" ? 1 : 4;
    s.st = s.st.map(id => { const m = MV[id], amt = s.fmt === "lad" ? null : m[1] === "s" ? null : capReps(id, s.fmt === "emom" && MV[id][8] ? 3 : m[2], passes);
      return { id, n: m[0], a: s.fmt === "int" ? (m[1] === "s" ? `${s.work} s` : intCap(id, s.sets)) : s.fmt === "lad" ? `${s.ladder.join("-")} reps` : m[1] === "s" ? `${m[2]} s` : `${amt}${m[1] === "cal" ? " cal" : ""}`, kg: loadFor(id, lv), legs: !!m[3], amt }; });
    s.id = [s.fmt, s.work, s.rest, s.every, s.cap / 60, s.st.map(x => x.id).join("+")].join("|");   // the workout's id: repeats compare only within it (3.4)
    s.min = Math.round((totalSec(s) + 8 * 60) / 60);
    return s;
  }
  const sessTitle = s => s.fmt === "int" ? `${plural(s.sets, "round")}, ${s.work}/${s.rest}, ${Math.round(totalSec(s) / 60)} min` : s.fmt === "emom" ? `${s.every === 60 ? "EMOM" : "E2MOM"} ${Math.round(totalSec(s) / 60)} min` : s.fmt === "amrap" ? `AMRAP ${s.cap / 60} min` : `For time, ${s.ladder ? s.ladder.join("-") : ""} ladder, ${s.cap / 60} min cap`;
  // 3 fixed in-app benchmarks (3.5), low skill; a scaling change starts a new line
  const BENCH = { amrap12: ["12-min AMRAP", "10 air squats, 10 push-ups (or knee push-ups), 10 sit-ups, then 200 m row or 15 cal bike (or 10 reverse lunges)", 0.13], row2k: ["2 km row or 5 km bike", "As fast as you can hold, one go", 0.04], burp3: ["3-min burpees", "Count every rep in 3 minutes (step-back burpees with no-jump on)", 0.13] };   // real change: 13% (TT 3.5, audit 22 Dec; Engel 2019), 4% for the row
  const benches = () => grinds().filter(x => x.bench);
  function benchDue() {
    if (gWeek() <= foundWeeks() || gBack() || A.holdOn && A.holdOn()) return null; const b = benches(), t = iso(today0());
    const recentHard = grinds().some(x => x.eff === "hard" && daysBetween(x.d, t) < 2) || runs().some(r => r.eff === "hard" && daysBetween(r.d, t) < 2);
    if (recentHard || G().deload === iso(monOf(today0()))) return null;           // never in a deload or within 48 h of a Hard session
    const k = (G().eq || []).includes("mach") ? "row2k" : "amrap12", mine = b.filter(x => x.bench === k), last = mine[mine.length - 1];
    if (!last) return k; const gap = daysBetween(last.d, t);
    return mine.length === 1 ? (gap >= 7 ? k : null) : gap >= (mine.length === 2 ? 56 : 42) ? k : null;   // 2nd attempt 1-2 weeks later = baseline; retest every 6-8 weeks
  }
  function grindPlace(days, P) {
    const g = G(), wk = gWeek(), found = wk <= foundWeeks(), want = Math.min(found ? 2 : g.days || 3, 4), t = iso(today0());
    const done = grinds().filter(x => x.d >= days[0].iso && x.d <= days[6].iso);
    done.forEach(x => { const d = days.find(z => z.iso === x.d); if (d) d.grind = { min: x.min, hard: x.eff === "hard", done: true }; });
    let n = done.length, cap = 180 - done.reduce((a, x) => a + x.min, 0);       // cap 4 sessions and 3 h a week
    const order = [...days].filter(d => d.iso >= t && !d.grind).sort((a, b) => (!!a.lift - !!b.lift) || (a.runs.length - b.runs.length) || a.k - b.k);
    const gap = d => !days.some(z => z.grind && Math.abs(z.k - d.k) < 2);
    for (const d of order) { if (n >= want) break; if (!gap(d) && order.filter(gap).length) continue;
      const s = session(wk, n), hard = s.hard && P.okHard(d.k, true);
      if (s.min > cap) break; if (s.hard && !hard) { s.hard = false; }
      d.grind = { min: s.min, hard: s.hard, n }; n++; cap -= s.min; }
  }

  /* ================= Timer UI ================= */
  let T = null;   // the running timer
  function wake(on) { try { if (on && navigator.wakeLock) navigator.wakeLock.request("screen").then(l => { if (T) T.lock = l; }, () => {}); else if (T && T.lock) T.lock.release(); } catch (e) {} }
  // The running timer is kept on the phone, so a reload, a closed app or a phone that drops the app in the background goes on
  // where it was, with the time it was away counted (hunt 22 Dec, U7 T44). Hold timers fill an input on the page, and Cardio tools timers (o.done) hand their result to a form, so they are not kept.
  const KEEP = "gl.ttT";
  const keep = () => { if (T && !T.o.hold && !T.o.done) { T.sv = Date.now(); const { iv, lock, ...k } = T; A.ls.set(KEEP, k); } };   // A.ls: practice mode keeps it in memory only
  const unkeep = () => A.ls.del(KEEP);
  function timerEl() { let el = $("tttimer"); if (!el) { el = document.createElement("div"); el.id = "tttimer"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Round timer"); document.body.append(el); }
    el.style.setProperty("--tc", T.tc); el.hidden = false; return el; }
  function timerOpen(s, o = {}) {
    A.audioInit(); const sg = segs(s, o);
    T = { s, sg, i: 0, left: sg[0].t, el: 0, plus: 0, rung: 0, chip: 0, paused: false, t0: Date.now(), work: 0, o, last: Date.now(), tc: A.trType()[3] };
    timerEl(); wake(true); tDraw(); T.iv = setInterval(tTick, 250); keep();
  }
  function timerBack() {   // once, when tt.js loads: a kept timer from the last 7 days opens again
    const k = A.ls.get(KEEP, null); if (A.ls.get("gl.cview")) return;   // coach view: the coach's own timer waits until they are back on their own sheet
    if (!k || !k.o || !k.s || !Array.isArray(k.s.st) || !Array.isArray(k.sg) || !k.sg.length || !(Date.now() - k.t0 < 7 * dayMs && Date.now() >= k.t0)) return unkeep();
    try { T = k; timerEl(); if (T.res) return tResult(); wake(true); tTick(); if (T && !T.res) { tDraw(); T.iv = setInterval(tTick, 250); } }
    catch (e) { if (T) clearInterval(T.iv); T = null; unkeep(); const el = $("tttimer"); if (el) { el.hidden = true; el.innerHTML = ""; } }   // a kept timer this version cannot draw is dropped, never a blank screen on every open
  }
  const cue = (n) => { A.beep(); if (A.settings.haptics !== false && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate && navigator.vibrate(n ? 120 : 300); } catch (e) {} };
  function tTick() {
    if (!T || T.res) return; const now = Date.now(); let dt = (now - T.last) / 1000; T.last = now;
    if (T.paused || !(dt > 0)) return;   // a clock set back (by hand, or a network time fix) gives a step below 0: the timer waits, it never adds time back
    const away = dt > 2, i0 = T.i;   // the app was asleep (locked phone, closed app): catch up quietly, then one cue, not one for every part passed
    while (T && !T.res && dt > 0) {
      const g = T.sg[T.i]; if (!g) return; const use = Math.min(dt, Math.max(0, T.left)), before = Math.ceil(T.left);
      T.left -= use; T.el += use; dt -= use;
      if (!["ready", "warm", "cool"].includes(g.k)) T.mainEl = (T.mainEl || 0) + use;
      if (g.k === "work" || ["amrap", "ft", "lad", "chip"].includes(g.k)) T.work += use;   // only the seconds inside a work part count as work, also across a lock
      const after = Math.ceil(T.left); if (!away && after !== before && after <= 3 && after > 0) cue(1);
      if (T.left > 0) break; if (["ft", "lad", "chip"].includes(g.k)) T.capHit = true; nextSeg(away);
    }
    if (!T || T.res) return; if (away && T.i !== i0) cue(0);
    tDraw(T.i === i0); if (T.i !== i0 || now - (T.sv || 0) > 5000) keep();   // kept after the catch-up too, so a close right after it loses nothing
  }
  function nextSeg(quiet) { if (!T) return; T.i++; if (!quiet) cue(0); if (T.i >= T.sg.length || (T.o.endMain && T.sg[T.i].k === "cool")) return tDone(); T.left = T.sg[T.i].t; if (!quiet) tDraw(); keep(); }
  function tDraw(soft) {
    const el = $("tttimer"); if (!el || !T) return; const g = T.sg[T.i], nx = T.sg.slice(T.i + 1).find(z => z.k === "work" || z.k === "warm" || z.k === "cool" || ["amrap", "ft", "lad", "chip"].includes(z.k));
    const totLeft = T.sg.slice(T.i + 1).reduce((a, z) => a + z.t, 0) + Math.max(0, T.left), up = ["ft", "lad", "chip"].includes(g.k);
    if (soft && el.querySelector("[data-big]")) { el.querySelector("[data-big]").textContent = up ? mmss(g.t - T.left) : mmss(Math.ceil(T.left)); el.querySelector("[data-tot]").textContent = mmss(totLeft); return; }
    const s = T.s, rung = s.ladder && g.k === "lad" ? s.ladder[Math.min(T.rung, s.ladder.length - 1)] : null;
    el.dataset.k = g.k;
    el.innerHTML = `<div class="tt-tm"><div class="tt-tl">${esc(g.lab)}${g.r ? ` · Round ${g.r} of ${g.of}` : ""}</div>
      <div class="tt-big num" data-big aria-live="off">${up ? mmss(g.t - T.left) : mmss(Math.ceil(T.left))}</div>
      <div class="tt-st">${g.k === "chip" ? esc(s.st[T.chip] ? `${s.st[T.chip].n} · ${s.st[T.chip].a}` : "Last station done") : rung ? `${rung} reps each: ${esc(s.st.map(x => x.n).join(", "))}` : esc(g.st || (g.k === "rest" ? "Rest" : ""))}${(() => { const st = g.k === "work" ? s.st.find(x => g.st && g.st.startsWith(x.n)) : null; return st && st.kg ? `<small>${esc(st.kg)}</small>` : ""; })()}</div>
      ${up ? `<div class="tt-sub">Cap ${mmss(g.t)}</div>` : ""}
      ${g.k === "amrap" ? `<button type="button" class="btn tt-plus" data-tt="plus">+1 round <b class="num">${T.plus}</b></button>` : ""}
      ${g.k === "lad" ? `<button type="button" class="btn tt-plus" data-tt="rung">${T.rung + 1 < s.ladder.length ? `Next: ${s.ladder[T.rung + 1]} reps` : "Done"}</button>` : ""}
      ${g.k === "ft" ? `<button type="button" class="btn tt-plus" data-tt="ftdone">Done</button>` : ""}
      ${g.k === "chip" ? `<button type="button" class="btn tt-plus" data-tt="chipn">${T.chip + 1 < s.st.length ? "Next station" : "Done"}</button>` : ""}
      <div class="tt-nx">${nx ? `Next: ${esc(nx.st || nx.lab)}` : "Last part"}</div>
      <div class="tt-sub">Total left <b class="num" data-tot>${mmss(totLeft)}</b></div>
      <div class="tt-tb"><button type="button" class="btn alt" data-tt="pause">${T.paused ? "Resume" : "Pause"}</button><button type="button" class="btn alt" data-tt="skip">Skip part</button><button type="button" class="btn alt" data-tt="tend">End</button></div></div>`;
  }
  function tDone() {
    if (!T) return; clearInterval(T.iv); wake(false);
    const s = T.s, main = T.sg.filter(g => !["ready", "warm", "cool"].includes(g.k)), doneMain = T.sg.slice(0, T.i).filter(g => !["ready", "warm", "cool"].includes(g.k));
    let res = {};
    if (T.o.hold) { const el = $("tttimer"); el.hidden = true; const v = Math.round(T.work), tg = T.o.hold; T = null; const inp = typeof tg === "string" && document.querySelector(tg);
      if (v > 0 && inp) { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.focus(); } else if (v > 0) A.quickMsg(`Hold: ${v} s.`, true); return; }
    if (T.o.run) { const k = T.o.run, sec = Math.round(T.mainEl || 0); tClose(); const el = $("ttrun"); if (!el && sec > 0) A.quickMsg(`${/^Bike/.test(k) ? "Bike" : "Run"}: ${mmss(sec)}. Tap ${/^Bike/.test(k) ? "Log" : "Log a run"} to save it.`, true); if (el) { el.innerHTML = runForm(/^Bike/.test(k) ? "Bike" : /Easy|Long|Tempo|Interval|Time trial/.test(k) ? k.split(" ")[0] === "Time" ? "Time trial" : k.split(" ")[0] : "Easy"); const f = $("tt-rt"); if (f && sec > 0) f.value = mmss(sec); el.scrollIntoView({ block: "nearest" }); } return; }   // a run started on the timer is logged as a run
    if (s.fmt === "int") res = { plan: s.sets, done: Math.floor(doneMain.filter(g => g.k === "work").length / s.rounds) };
    if (s.fmt === "emom") res = { plan: s.rounds, done: doneMain.length };
    if (s.fmt === "amrap") res = { plan: 0, rounds: T.plus };
    if (["ft", "lad", "chip"].includes(s.fmt)) { if (T.o.endMain && !T.fin) T.capHit = true; res = T.capHit ? { cap: true } : { time: Math.round(T.fin || T.work) }; }   // ended early: rounds and reps, never a finish time
    if (T.o.done) { const t = T; t.res = res; tClose(); t.o.done(t); return; }   // AF123: the Cardio tools builder (cardio-tools.js) shows its own result form
    T.res = res; tResult();
  }
  function tResult() {
    const s = T.s, res = T.res, el = $("tttimer"); el.dataset.k = "done";
    const legs = s.st.some(x => x.legs) && !s.easy;
    el.innerHTML = `<div class="tt-tm tt-res"><h2>${T.o.bench ? esc(BENCH[T.o.bench][0]) : "Session done"}</h2>
      ${s.fmt === "amrap" ? `<label class="tt-f"><span>Full rounds</span><input inputmode="numeric" id="tt-rr" value="${T.plus}"></label><label class="tt-f"><span>Extra reps</span><input inputmode="numeric" id="tt-rx" value="0"></label>` : ""}
      ${["ft", "lad", "chip"].includes(s.fmt) ? (T.capHit ? `<p class="sub">The cap came first. Log how far you got.</p><label class="tt-f"><span>Rounds</span><input inputmode="numeric" id="tt-rr" value="0"></label><label class="tt-f"><span>Extra reps</span><input inputmode="numeric" id="tt-rx" value="0"></label>` : `<p class="tt-big num">${mmss(res.time)}</p>`) : ""}
      ${s.fmt === "int" || s.fmt === "emom" ? `<label class="tt-f"><span>${s.fmt === "int" ? "Rounds done" : "Minutes done"}</span><input inputmode="numeric" id="tt-rd" value="${res.done}"></label><p class="sub">Planned: ${res.plan}.</p>` : ""}
      ${T.o.bench === "row2k" ? `<label class="tt-f"><span>Your time (m:ss)</span><input id="tt-bt" placeholder="8:30"></label>` : ""}${T.o.bench === "burp3" ? `<label class="tt-f"><span>Burpees</span><input inputmode="numeric" id="tt-bt"></label>` : ""}
      <div class="tt-lab">Effort</div>${chips("geff", EFF.map(e => [e[0], e[1]]), s.easy ? "easy" : "mod")}<p class="hint" id="tt-talk">${EFF[s.easy ? 0 : 1][2]}</p>
      <label class="calchk"><input type="checkbox" id="tt-legs"${legs ? " checked" : ""}> Legs worked hard</label>
      <label class="tt-f"><span>Notes</span><input id="tt-note" maxlength="200"></label>
      <div class="tt-tb"><button type="button" class="btn" data-tt="gsave">Save session</button><button type="button" class="btn alt" data-tt="gdrop">Do not save</button></div></div>`;
    keep();
  }
  async function grindSave() {
    const s = T.s, o = T.o, r = T.res, raw = id => String(($(id) || {}).value ?? "").trim(), eff = (document.querySelector('[data-tt-ch="geff"] .on') || {}).dataset?.v || "mod";
    const whole = (id, max, def, what) => { const x = raw(id), n = x === "" ? def : intIn(x, max); if (n == null) A.quickMsg(`${what}: type a whole number from 0 to ${max}.`); return n; };   // "-5", "lots" or 150 extra reps are refused, never saved
    const rec = { fmt: s.fmt, w: s.work, r: s.rest, rp: s.sets || s.rounds, set: s.setRest, cap: s.cap, ev: s.every, st: s.st.map(x => [x.id, x.amt ?? "", x.kg || ""]), id: s.id, src: "app", wm: Math.round(T.work / 60) };
    if (s.fmt === "int" || s.fmt === "emom") { const d = whole("tt-rd", 9999, r.done, s.fmt === "int" ? "Rounds done" : "Minutes done"); if (d == null) return; rec.plan = r.plan; rec.done = Math.min(r.plan, d); }
    if (s.fmt === "amrap" || r.cap) { const rr = whole("tt-rr", 999, 0, r.cap ? "Rounds" : "Full rounds"), rx = rr == null ? null : whole("tt-rx", 99, 0, "Extra reps"); if (rx == null) return; rec.rounds = rr; rec.reps = rx; }   // extra reps stay under 100: a benchmark score is rounds x 100 + reps
    if (r.time) rec.time = r.time;
    if (o.bench) { rec.bench = o.bench; rec.sc = G().nojump ? "nojump" : "std"; const b = raw("tt-bt"); rec.score = o.bench === "row2k" ? parseTime(b) : o.bench === "burp3" ? intIn(b, 150) || 0 : rec.rounds * 100 + rec.reps;
      if (o.bench === "row2k" && b && !(rec.score >= 240 && rec.score <= 3600)) { A.quickMsg("Type your time as m:ss, from 4:00 to 60:00."); return; }
      if (o.bench === "burp3" && b && !rec.score) { A.quickMsg("Type the burpees as a whole number, up to 150."); return; } }
    const min = Math.max(1, Math.round(T.el / 60)), note = raw("tt-note");   // minutes the timer ran: a pause, or a result left open for hours, does not count
    const row = [iso(new Date(T.t0)), "Conditioning", min, eff, A.textSafe(`${FMT[s.fmt]} ${s.st.map(x => x.n).join(", ")}${A.plainText(note) ? ". " + A.plainText(note) : ""}`.slice(0, 240)), "", A.hhmm(new Date()), "", "", $("tt-legs").checked ? "hard" : "", JSON.stringify(rec)];
    if (o.bench && !(rec.score > 0)) { A.quickMsg("Add your result first."); return; }
    const btn = document.querySelector("[data-tt=gsave]"); if (btn) btn.disabled = true;
    if (!(await addRow(row))) { if (btn) btn.disabled = false; return; }   // the result stays on screen until the row is saved
    const g = G(); g.mv = g.mv || {}; s.st.forEach(x => { const m = g.mv[x.id]; if (!m) g.mv[x.id] = { d: iso(today0()), n: 1 }; else m.n++; });
    if (g.hurt) g.hurtN = (g.hurtN || 0) + 1; save(); tClose(); A.haptic("ok"); go();
  }
  function tClose() { if (T) { clearInterval(T.iv); wake(false); } T = null; unkeep(); const el = $("tttimer"); if (el) { el.hidden = true; el.innerHTML = ""; } }

  /* ================= TT14C screens ================= */
  function grindSetup() {
    const g = G();
    return card("tt-setup", `<h2>Set up Conditioning</h2><p class="sub">Short rounds on a timer. The first ${foundWeeks()} weeks are Foundations: 2 sessions a week of 20 to 25 minutes at a moderate effort, so your joints and muscles get used to the moves.</p>
      <div class="tt-lab">Days a week</div>${chips("gdays", [[2, "2"], [3, "3"], [4, "4"]], g.days || 3)}
      <div class="tt-lab">Minutes a session</div>${chips("gmins", [[20, "20"], [30, "30"], [40, "40"]], g.mins || 30)}
      <div class="tt-lab">Equipment</div>${chips("geq", [["db", "Dumbbells or kettlebell"], ["bb", "Barbell"], ["mach", "Rower or bike"]], g.eq || [], true)}<p class="hint">None picked = body weight only.</p>
      <div class="tt-lab">Strict pull-ups you can do</div>${chips("gpull", [["0", "0"], ["1-4", "1 to 4"], ["5+", "5 or more"]], g.pull || "0")}
      <label class="calchk"><input type="checkbox" data-tt-tick="nojump"${g.nojump ?? (A.ageNow() >= 60) ? " checked" : ""}> No jumping moves</label>
      <label class="calchk"><input type="checkbox" data-tt-tick="unfit"${g.unfit ? " checked" : ""}> I am new to hard exercise (8 weeks of Foundations)</label>
      <div class="tt-btns"><button type="button" class="btn full" data-tt="gsetsave">Save</button></div>`);
  }
  const hurtBtn = k => `<button type="button" class="linkbtn" data-tt="hurt" data-k="${k}">I feel hurt or run down</button>`;
  function grindTrain() {
    const g = G(); if (!grindSet()) return grindSetup();
    const wk = gWeek(), F = foundWeeks(), days = weekPlan(), td = days.find(d => d.iso === iso(today0())), doneToday = grinds().filter(x => x.d === iso(today0()));
    const nTd = td && td.grind && !td.grind.done ? td.grind.n : days.filter(d => d.grind && d.grind.done).length, s = session(wk, nTd, !!(td && td.grind && !td.grind.done && !td.grind.hard)), next = days.find(d => d.iso > iso(today0()) && d.grind && !d.grind.done);
    const phase = wk <= F ? `Foundations, week ${wk} of ${F}` : wk % 4 === 0 ? `Week ${wk}, a hold week` : `Week ${wk}`, bd = benchDue();
    const planned = td && td.grind && !td.grind.done;
    const head = doneToday.length ? `<p class="tt-ok">Done today: ${doneToday.map(x => `${FMT[x.fmt] || "Class"}, ${x.min} min, ${effName(x.eff).toLowerCase()}`).join("; ")}.</p>` : "";
    const lift = td && td.lift ? `<p class="sub">Today also has ${esc(td.lift.name)}. Lift first, or leave 6 hours or more between them.</p>` : "";
    return `${card("tt-grind", `<div class="tt-skh"><h2>Grind: ${esc(sessTitle(s))}</h2><span>${esc(phase)}</span></div>${head}
      <p class="sub">${planned ? "Today's session." : next ? `Your next planned session is on ${next.n}. You can do it today instead.` : "No session is left in the plan this week. You can still do one."} Warm-up first (5 min), cool-down after (3 min), all on the same timer: about ${s.min} min in all.${s.easy ? " Easy and shorter today, because you said you feel ill, hurt or run down." : ""}${g.deload === iso(monOf(today0())) ? " Easy week: half the rounds." : ""}</p>${lift}
      <ol class="tt-stl">${s.st.map(x => `<li><b>${esc(x.n)}</b><span>${esc(x.a)}${x.kg ? ` · ${esc(x.kg)}` : ""}</span>${MV[x.id][6] && allowed(MV[x.id][6]) ? `<small>Scaled: ${esc(MV[MV[x.id][6]][0])}</small>` : ""}</li>`).join("")}</ol>
      <p class="hint">${s.fmt === "emom" ? "Start each minute with the reps, then rest until the next minute." : s.fmt === "amrap" ? "As many rounds as you can in the time, with good form. Tap +1 round after each round." : s.fmt === "lad" ? "Do 21 reps of each move, then 15, then 9. Tap after each step." : "Work for the time on each station, then rest. Move well, not fast."} Effort: ${s.hard ? "Hard" : "Moderate"}. ${EFF[s.hard ? 2 : 1][2]}</p>
      ${s.fmt === "int" && wk > F ? `<div class="tt-lab">Work and rest, seconds</div>${chips("gpre", [["40/20", "40/20"], ["45/15", "45/15"], ["20/10", "20/10"]], g.preset || "40/20")}` : ""}
      <div class="tt-btns"><button type="button" class="btn full" data-tt="gstart">Start the timer</button><button type="button" class="btn alt full" data-tt="gclass">Log a class</button></div>
      <div class="tt-links">${hurtBtn("grind")}<button type="button" class="linkbtn" data-tt="deload">${g.deload === iso(monOf(today0())) ? "Back to the normal week" : "Easy week: half the rounds"}</button><button type="button" class="linkbtn" data-tt="gedit">Change setup</button></div>`)}
      ${bd ? card("tt-bench", `<h2>Benchmark: ${esc(BENCH[bd][0])}</h2><p class="sub">${esc(BENCH[bd][1])}. ${benches().filter(x => x.bench === bd).length ? "Same scaling as last time, so the result compares." : "The first go is practice; the second, 1 to 2 weeks later, sets your baseline."}</p><button type="button" class="btn alt full" data-tt="bench" data-k="${bd}">Start the benchmark</button>`) : ""}
      ${card("", `<h2>This week</h2>${weekStrip(days)}<p class="hint">Hard sessions of every type: at most 2 a week, 48 hours apart, never in the 2 days before heavy legs. One day a week has no lifting and no hard session.</p>`)}
      <div id="ttclass"></div>`;
  }
  function classForm() {
    return card("tt-classf", `<h2>Log a class</h2><label class="tt-f"><span>Minutes</span><input inputmode="numeric" id="tt-cm" value="45"></label>
      <div class="tt-lab">Effort</div>${chips("ceff", EFF.map(e => [e[0], e[1]]), "mod")}<p class="hint" id="tt-ctalk">${EFF[1][2]}</p>
      <label class="tt-f"><span>Rounds (optional)</span><input inputmode="numeric" id="tt-cr"></label>
      <label class="calchk"><input type="checkbox" id="tt-cl"> Legs worked hard</label>
      <div class="tt-btns"><button type="button" class="btn full" data-tt="csave">Save class</button></div>`);
  }
  function progWork() {
    if (!grindSet()) return grindSetup();
    const all = grinds(), mon = monOf(today0()), W = [...Array(8)].map((_, i) => { const a = dAdd(mon, (i - 7) * 7), b = dAdd(a, 7), xs = all.filter(x => x.d >= iso(a) && x.d < iso(b));
      return { a, n: xs.length, wm: xs.reduce((t, x) => t + (num(x.wm) || x.min), 0), load: xs.reduce((t, x) => t + x.min * ({ easy: 3, mod: 5, hard: 8 }[x.eff] || 5), 0) }; });
    // Attendance and Nudges 4.1: the run of weeks shows from 2 and goes quiet when it ends (lifetime sessions instead); none under 18 or in calm mode
    let streak = 0; for (let i = 7; i >= 0; i--) { if (W[i].n) streak++; else if (i < 7) break; }
    const bars = (k, lab, f) => { const top = Math.max(1, ...W.map(w => w[k])); return `<div class="cdwk tt-bars" role="img" aria-label="${lab}, last 8 weeks: ${W.map(w => w[k]).join(", ")}">${W.map((w, i) => `<span class="${i === 7 ? "now" : ""}"><i style="height:${Math.max(3, w[k] / top * 100)}%"></i><em>${i === 7 ? "Now" : w.a.getDate() + "/" + (w.a.getMonth() + 1)}</em></span>`).join("")}</div>`; };
    const wksData = W.filter(w => w.n).length;
    // benchmarks: one line per benchmark and scaling, gains only; under the real change = "same as last time"
    const bl = Object.keys(BENCH).map(k => { const xs = all.filter(x => x.bench === k); if (!xs.length) return ""; const lines = {}; xs.forEach(x => (lines[x.sc || "std"] = lines[x.sc || "std"] || []).push(x));
      return Object.entries(lines).map(([sc, ls]) => { const better = (a, b) => k === "row2k" ? a < b : a > b, fmt = v => k === "row2k" ? mmss(v) : k === "amrap12" ? `${Math.floor(v / 100)} rounds + ${v % 100} reps` : `${v} reps`;
        if (ls.length < 2) return `<li><b>${esc(BENCH[k][0])}${sc === "nojump" ? " (no jumps)" : ""}</b><span>First go ${fmt(ls[0].score)} on ${esc(fmtDate(day0(ls[0].d)))}. Your second go sets the baseline.</span></li>`;
        const base = ls[1].score, best = ls.slice(1).reduce((a, x) => better(x.score, a) ? x.score : a, base), last = ls[ls.length - 1], reps = v => k === "amrap12" ? Math.floor(v / 100) * 40 + v % 100 : v, rel = k === "row2k" ? (base - best) / base : (reps(best) - reps(base)) / Math.max(1, reps(base));   // a 12-min AMRAP round is 40 reps, so the % is on reps
        return `<li><b>${esc(BENCH[k][0])}${sc === "nojump" ? " (no jumps)" : ""}</b><span>Baseline ${fmt(base)}. Best ${fmt(best)}${rel >= BENCH[k][2] - 1e-9 ? `, ${Math.round(rel * 100)}% better than your baseline` : ", the same as your baseline"}. Last go ${esc(fmtDate(day0(last.d)))}.</span></li>`; }).join(""); }).join("");
    // your repeats: rounds and reps only inside the same workout (3.4)
    const ids = {}; all.filter(x => x.id && !x.bench).forEach(x => (ids[x.id] = ids[x.id] || []).push(x));
    const rp = Object.values(ids).filter(xs => xs.length >= 2).map(xs => { const f = xs[0], score = x => x.fmt === "amrap" ? (x.rounds || 0) * 100 + (x.reps || 0) : x.time ? -x.time : x.done || 0, b = xs.reduce((a, x) => score(x) > score(a) ? x : a, xs[0]);
      const txt = x => x.fmt === "amrap" ? `${x.rounds || 0} rounds + ${x.reps || 0} reps` : x.time ? mmss(x.time) : `${x.done || 0} of ${x.plan} rounds`;
      return `<li><b>${esc(FMT[f.fmt])}: ${esc((f.st || []).map(z => (MV[z[0]] || [z[0]])[0]).join(", "))}</b><span>${xs.length} times. Best ${txt(b)} on ${esc(fmtDate(day0(b.d)))}.</span></li>`; }).join("");
    return `${card("", `<h2>Work</h2><div class="kpis"><div class="kpi"><div class="v">${W[7].n}</div><div class="l">Sessions this week</div></div>${streak >= 2 && !A.runOff() ? `<div class="kpi"><div class="v">${streak}</div><div class="l">Weeks in a row</div></div>` : `<div class="kpi"><div class="v">${all.length}</div><div class="l">Sessions</div></div>`}<div class="kpi"><div class="v">${W[7].wm}</div><div class="l">Work min this week</div></div></div>
        <h3 class="tt-h3">Work minutes a week</h3>${bars("wm", "Work minutes")}<p class="hint">Work minutes from the timer, or the class minutes. They count half toward a cardio plan (in full in your first 12 weeks if you are new to cardio).</p>
        ${wksData >= 3 ? `<h3 class="tt-h3">Weekly load</h3>${bars("load", "Weekly load")}<p class="hint">Minutes × effort (Easy 3, Moderate 5, Hard 8), summed per week. One session tells little; the weekly sums show your training.</p>` : `<p class="hint">Your weekly load (minutes × effort) shows after 3 weeks with sessions.</p>`}`)}
      ${card("", `<h2>Benchmarks</h2>${bl ? `<ul class="tt-list">${bl}</ul>` : `<p class="sub">No benchmark yet. One comes after Foundations: the first go is practice, the second sets your baseline, then a retest every 6 to 8 weeks.</p>`}`)}
      ${rp ? card("", `<h2>Your repeats</h2><p class="sub">Rounds and reps compare only within the same workout.</p><ul class="tt-list">${rp}</ul>`) : ""}`;
  }

  /* ================= TT14B Hybrid ================= */
  // race distances (2.5, 2.6): km, name, block weeks, phase table [weeks-to-race from, to, phase, run volume % of peak, lifting rule]
  const RACE = {
    "5k": [5, "5 km", 12, [[12, 9, "Base", "60-80", "2 lower-body sessions, 3-10 reps, RIR 1-3."], [8, 5, "Build", "80-95", "2 lower-body sessions; heavy legs 48 h or more from the long run."], [4, 2, "Peak", "100", "1-2 lower-body sessions; no new exercises."], [1, 1, "Taper", "60", "1 lower-body session, usual load, half the sets, 4+ days out; upper body until 2 days out."]], 3],
    "10k": [10, "10 km", 12, [[12, 9, "Base", "60-75", "2 lower-body sessions."], [8, 4, "Build", "80-100", "2 lower-body sessions; about a third fewer lower-body sets in a week with a new long-run distance."], [3, 2, "Peak", "100", "1 heavy lower-body session; upper body as normal."], [1, 1, "Taper", "50-60", "1 lower-body session, half the sets, 5+ days out; upper body until 2 days out."]], 3],
    half: [21.0975, "Half marathon", 16, [[16, 11, "Base", "55-75", "2 lower-body sessions."], [10, 5, "Build", "75-100", "Build to week 9, then 1 heavy lower-body session a week."], [4, 3, "Peak", "100", "1 lower-body session, 2-3 sets, RIR 2-3."], [2, 2, "Taper", "70", "Same loads, half the sets."], [1, 1, "Taper", "50", "1 light lower-body session 6+ days out, or none; upper body until 3 days out."]], 4],
    mar: [42.195, "Marathon", 18, [[18, 12, "Base", "55-75", "2 lower-body sessions."], [11, 7, "Build", "75-95", "From week 10, 1 heavy lower-body session a week; never none for 2+ weeks."], [6, 4, "Peak", "100", "1 lower-body session, 2 sets, RIR 2-3, 48 h or more before each long run."], [3, 3, "Taper", "75", "Same loads, half the sets."], [2, 2, "Taper", "55", "Same loads, half the sets, 4+ days before the last long run."], [1, 1, "Taper", "40", "Last lower-body session 7 days out, light; upper body until 3 days out."]], 7],
    hyrox: [8, "Hyrox-style", 12, [[12, 9, "Base", "60-80", "2 sessions with sled, lunge and wall-ball patterns."], [8, 5, "Build", "80-95", "2 sessions; station sets count as lower-body sets."], [4, 3, "Peak", "100", "1 heavy lower-body session and 1 station session."], [2, 2, "Taper", "75", "Same loads, half the sets."], [1, 1, "Taper", "50-60", "1 light lower-body session 5+ days out; no sled or lunge sets in the last 72 h."]], 4],
    ocr: [10, "Obstacle race", 12, null, 3], tac: [2.4, "Tactical run test", 8, null, 3]
  };
  const raceTab = k => RACE[k][3] || (k === "ocr" ? RACE["10k"][3] : RACE["5k"][3]);   // obstacle as 10 km plus grip work, tactical test as 5 km (2.5)
  const LEGS_OUT = { "5k": 4, "10k": 5, half: 6, mar: 7, hyrox: 5, ocr: 5, tac: 4 };   // 2.W: last lower-body session N+ days out; never in the last 72 h (W3)
  const raceLegs = (dist, toRace) => toRace < 0 || toRace >= Math.max(4, LEGS_OUT[dist] || 4);
  const PEAK_LONG = { "5k": 45, "10k": 60, half: 105, mar: 150, hyrox: 60, ocr: 60, tac: 40 };   // peak long-run minutes [EXTRAPOLATION]
  const I = () => S().ttIron || {};
  const ironSet = () => !!I().set;
  // where the race is: { phase, wks, days, row, ret, heavyBack }
  function countdown(at) {
    const r = I().race; if (!r || !r.d || !RACE[r.dist]) return null; const t = iso(at || today0()), days = daysBetween(t, r.d), R = RACE[r.dist];
    if (days < 0) { const after = -days; if (after > R[4] + 7) return null; const hb = iso(dAdd(day0(r.d), R[4] + (A.ageNow() >= 60 ? 1 : 0)));
      return { phase: "Return", days, after, heavyBack: hb, ret: true }; }
    const wks = Math.max(1, Math.ceil(days / 7)), tab = raceTab(r.dist), row = tab.find(x => wks <= x[0] && wks >= x[1]);
    if (days === 0) return { phase: "Race day", days, wks: 0, row: tab[tab.length - 1] };
    if (days <= 7) return { phase: "Race week", days, wks, row: tab[tab.length - 1] };
    if (!row) return { phase: "Base", days, wks, row: tab[0], early: wks > R[2] };   // further out than the block: base until the block starts
    return { phase: row[2], days, wks, row };
  }
  // Rulebook C8 and C5: the breaks between runs, from the log. After 14 to 27 days the earlier runs count for 75%, after 28 or
  // more for half. Hard runs wait for the first run, for a week, or (84 days or more, and a new runner) for the 4 or 8 weeks of a new user.
  function runBreaks(t) {
    const ir = I(), log = runs().filter(r => r.d <= t && !r.old && r.kind !== "Walk"), known = num(ir.longest) || ir.prev, st = ir.start || t;
    const said = known && !log.some(r => r.d < st && daysBetween(r.d, st) <= 30) ? st : "", ds = [...(said ? [said] : []), ...log.map(r => r.d), t].sort();   // the setup answer is a run on the setup day, unless the log has that month
    const br = known ? [] : [{ to: ds[0], g: 84 }]; ds.forEach((d, k) => { const g = k ? daysBetween(ds[k - 1], d) : 0; if (g >= 14 && d !== said) br.push({ to: d, g }); });
    return { log: log.map(r => ({ ...r, min: br.reduce((m, b) => r.d < b.to ? m * (b.g >= 28 ? 0.5 : 0.75) : m, r.min) })),
      noHard: br.some(b => daysBetween(b.to, t) < (b.g >= 84 ? foundWeeks() * 7 : b.g >= 28 ? 7 : 1)), walk: br.some(b => b.g > 30 && !log.some(r => r.d >= b.to && r.min >= 20)) };
  }
  function ironPlace(days, P) {
    const ir = I(), cd = countdown(days[0].dt > today0() ? days[0].dt : today0()), t = iso(today0()), lifts = days.filter(d => d.lift).length, n = Math.max(2, Math.min(4, (ir.days || 4) - lifts));
    const on = !!A.holdOn && A.holdOn(), c0 = on ? countdown(day0(S().hold)) : cd, pctOf = c => c && c.row ? num(String(c.row[3]).split("-").pop()) / 100 : 0.75;   // Rulebook G8: with Hold progress on, no run gets longer, no hard run is added and no time trial is booked; a taper still cuts
    const pct = on ? Math.min(pctOf(cd), pctOf(c0)) : pctOf(cd), base = !cd || cd.phase === "Base" || on && (!c0 || c0.phase === "Base");
    const bikes = cRows().filter(r => r[1] === "Bike" && more(r).k === "Bike").map(r => ({ d: r[0], min: num(r[2]) || 0, eff: r[3], kind: "Bike" }));   // logged in place of a planned run
    const done = [...runs(), ...bikes].filter(r => r.d >= days[0].iso && r.d <= days[6].iso);
    done.forEach(r => { const d = days.find(z => z.iso === r.d); if (d) d.runs.push({ kind: r.kind, min: r.min, hard: r.eff === "hard" || /Tempo|Interval|Race|Time trial/.test(r.kind), done: true }); });
    const back = runBreaks(t), lg30 = back.log.reduce((a, r) => daysBetween(r.d, t) <= 30 ? Math.max(a, r.min) : a, 0), su = num(ir.longest) || 0, l30 = !ir.start || daysBetween(ir.start, t) < 14 ? Math.max(lg30, su) : lg30, cap = l30 ? Math.round(l30 * (on ? 1 : 1.1)) : Math.min(25, Math.round(su * (on ? 1 : 1.1)) || 25);   // R3: 110% of the longest run in 30 days, silent; the setup answer stands for the first 2 weeks (2.W)
    const novice = back.walk || ir.run30 === "no" && !runs().some(r => !r.old && r.min >= 20 && r.kind !== "Walk");
    const wk4 = [1, 2, 3, 4].map(k => back.log.filter(r => r.d >= iso(dAdd(day0(days[0].iso), -7 * k)) && r.d < iso(dAdd(day0(days[0].iso), -7 * (k - 1)))).reduce((a, r) => a + r.min, 0));
    const best4 = Math.max(...wk4, l30 > lg30 ? su : 0), ceil = !best4 ? 0 : on ? best4 : Math.floor(A.ageNow() >= 60 ? best4 * 1.15 : Math.max(best4 * 1.2, best4 < 70 ? best4 + 14 : 0));   // whole minutes   // R4: +20% of the best of the last 4 weeks, or +2 km (about 14 min) under 10 km a week; 15% at 60+ (2.W); silent. While the setup answer stands, its longest run counts as one week's minutes
    const plan = [];
    const longMin = Math.max(20, Math.min(cap, Math.round((PEAK_LONG[(ir.race || {}).dist] || 60) * pct)));
    plan.push({ kind: "Long", min: longMin, hard: false });
    const qn = n >= 3 ? (base ? 1 : 2) : base ? 0 : 1;                            // H5: 1 quality run in base, 2 in build
    for (let k = 0; k < qn && plan.length < n; k++) plan.push({ kind: k ? "Tempo" : "Interval", min: 30, hard: true });
    while (plan.length < n) plan.push({ kind: "Easy", min: novice ? 20 : 30, hard: false });
    if (cd && cd.phase === "Taper") plan.forEach(p => { if (p.kind !== "Long") p.min = Math.max(15, Math.round(p.min * pct)); });   // 2.6: the whole week shrinks, not only the long run
    if (!on && ir.start && !ir.prev && !runs().some(r => /Race|Time trial/.test(r.kind)) && Math.floor(daysBetween(ir.start, t) / 7) === 1) { const q = plan.find(p => p.hard) || plan[plan.length - 1]; Object.assign(q, { kind: "Time trial", min: 20, hard: true }); }   // the coach books a time trial in week 2
    if (cd && (cd.phase === "Race week" || cd.phase === "Race day")) { plan.forEach(p => { p.min = Math.max(15, Math.round(p.min / 2)); p.hard = false; if (p.kind !== "Easy") p.kind = "Easy"; }); plan[1] && Object.assign(plan[1], { kind: "Race pace", min: 20, hard: false }); }   // W1: keep the runs, shorten each, one short faster run
    if (back.noHard) plan.forEach(p => { if (p.hard || p.kind === "Race pace") { p.kind = "Easy"; p.hard = false; } });
    if (cd && cd.ret) plan.forEach(p => { p.kind = "Easy"; p.hard = false; p.min = Math.min(p.min, 35); });
    if (ceil) { let tot = plan.reduce((a, p) => a + p.min, 0) + done.reduce((a, r) => a + r.min, 0); for (const p of [...plan.filter(p => p.kind === "Easy"), ...plan.filter(p => p.kind !== "Easy" && p.kind !== "Long"), ...plan.filter(p => p.kind === "Long")]) { if (tot <= ceil) break; const cut = Math.min(p.min - 15, tot - ceil); if (cut > 0) { p.min -= cut; tot -= cut; } } }   // easy runs first, then quality runs, then the long run
    plan.forEach(p => { p.min = Math.max(10, Math.min(p.min, cap)); });   // R3: every planned run, not only the long one
    if (novice) plan.forEach(p => { if (p.kind !== "Time trial") { p.kind = p.kind === "Long" ? "Long" : "Easy"; p.hard = false; p.walk = true; } });   // R5: walk breaks allowed
    const todo = plan.slice(); done.forEach(r => { const i = todo.findIndex(p => p.kind === r.kind); todo.splice(i >= 0 ? i : todo.length - 1, 1); });
    const hurt = ill() || (ir.hurt && daysBetween(ir.hurt, t) <= 7 && (ir.hurtN || 0) < 2);
    const race = (ir.race || {}).d;
    for (const p of todo) {
      const free = days.filter(d => d.iso >= t && !d.runs.length && d.iso !== race);
      const score = d => { let s = 0; const k = d.k;
        if (p.kind === "Long") { if (P.legsAt(k) || P.legsAt(k - 1) || P.legsAt(k - 2)) return 99; s += d.lift ? 5 : 0; s += P.legsAt(k + 1) ? 4 : 0; s += Math.abs(k - (ir.longDay ?? 5)) * 0.5; }   // H2
        else if (p.hard) { if (!P.okHard(k)) return 99; s += d.lift ? 4 : 0; }
        else { s += d.lift && d.lift.legs ? 1 : d.lift ? 0.5 : 0; }                   // H4: Easy anywhere, after the lift on a leg day
        s += days.some(z => z.runs.length && Math.abs(z.k - k) === 1) ? 1 : 0; return s; };
      const best = free.map(d => [score(d), d]).sort((a, b) => a[0] - b[0])[0];
      if ((!best || best[0] >= 99) && p.kind === "Long") { days.noLong = 1; Object.assign(p, { kind: "Easy", min: Math.min(p.min, 30) }); const b2 = free.map(d => [score(d), d]).sort((a, b) => a[0] - b[0])[0]; if (b2) b2[1].runs.push(p); continue; }   // H2 leaves no day: an easy run, and the card says why
      if (!best || best[0] >= 99) { if (p.hard) { p.hard = false; p.kind = "Easy"; const b2 = free.map(d => [score(d), d]).sort((a, b) => a[0] - b[0])[0]; if (b2) b2[1].runs.push(p); } continue; }
      best[1].runs.push(p);
    }
    if (hurt) for (const d of days) d.runs.forEach(r => { if (!r.done && d.iso >= t) { r.kind = "Bike (no impact)"; r.hard = false; } });   // R6
  }
  // race-time prediction (2.7): Riegel k = 1.07 from the best qualifying effort in 6 weeks (not Hot); own k from 2+ distances
  function predict() {
    const ir = I(), r = ir.race, t = iso(today0()); if (!r || !RACE[r.dist] || ["hyrox", "ocr"].includes(r.dist) || !(daysBetween(t, r.d) >= 0)) return null;   // a race that is over gets no prediction
    const ef = runs().filter(x => /Race|Time trial/.test(x.kind) && x.km >= 1 && x.sec > 0 && !x.hot && daysBetween(x.d, t) <= 42).map(x => ({ km: x.km, s: x.sec, d: x.d }));
    if (ir.prev && ir.prev.km && ir.prev.s && daysBetween(ir.prev.d || t, t) <= 42) ef.push({ km: ir.prev.km, s: ir.prev.s, d: ir.prev.d || t });
    if (!ef.length) return null;
    if (ir.run30 === "no" && !runs().some(x => x.min >= 20)) return null;
    const D2 = RACE[r.dist][0], pace = e => e.s / e.km, bestBy = {}; ef.forEach(e => { const k = e.km.toFixed(1); if (!bestBy[k] || pace(e) < pace(bestBy[k])) bestBy[k] = e; });
    const list = Object.values(bestBy).sort((a, b) => Math.abs(Math.log(a.km / D2)) - Math.abs(Math.log(b.km / D2))), e = list[0];
    let k = 1.07; if (list.length >= 2) { const [a, b] = list; const kk = Math.log(b.s / a.s) / Math.log(b.km / a.km); if (isFinite(kk)) k = Math.max(1.03, Math.min(1.15, kk)); }
    let s = e.s * Math.pow(D2 / e.km, k), lo = 0.97, hi = 1.05, note = "";
    if (r.dist === "mar") { s *= 1.05; hi = 1.10; const wk6 = runs().filter(x => daysBetween(x.d, t) <= 42), km6 = wk6.reduce((a, x) => a + x.km, 0) / 6, lg = wk6.reduce((a, x) => Math.max(a, x.km), 0);
      if (km6 < 40 || lg < 25) { s *= 1.05; note = "First marathon: start slower than feels right."; } }
    if (A.ageNow() >= 60) { lo -= 0.02; hi += 0.02; }
    return { s, lo: s * lo, hi: s * hi, from: e, k, note, pace: s / D2 };
  }
  function ironSetup() {
    const ir = I(), r = ir.race || {};
    return card("tt-setup", `<h2>Set up Hybrid</h2><p class="sub">Lifting and running in one week. Your lifting stays as it is in your plan; the app places the runs around it.</p>
      <div class="tt-lab">What comes first for you?</div>${chips("iprio", [["lift", "Strength first"], ["run", "Running first"], ["both", "Both equal"]], ir.prio || "both")}
      <div class="tt-lab">Training sessions a week, lifting and runs together</div>${chips("idays", [[4, "4"], [5, "5"], [6, "6"], [7, "7"]], ir.days || 5)}
      <div class="tt-lab">Long run day</div>${chips("ilong", WD.map((n, k) => [k, n]), ir.longDay ?? 5)}
      <div class="tt-lab">Can you run 30 minutes without stopping?</div>${chips("irun30", [["yes", "Yes"], ["no", "No"], ["ns", "Not sure"]], ir.run30 || "ns")}
      <label class="tt-f"><span>Longest run in the last month, minutes (blank if none)</span><input inputmode="numeric" id="tt-il" value="${esc(ir.longest || "")}"></label>
      <div class="tt-lab">Have a race?</div>${chips("irace", [["", "No race"], ...Object.entries(RACE).map(([k, v]) => [k, v[1]])], r.dist || "")}
      <div id="tt-rf"${r.dist ? "" : " hidden"}><label class="tt-f"><span>Race date</span><input type="date" id="tt-rd" value="${esc(r.d || "")}" min="${iso(today0())}"></label><label class="tt-f"><span>Goal time (optional, h:mm:ss)</span><input id="tt-rg" value="${r.goal ? mmss(r.goal) : ""}" placeholder="0:55:00"></label></div>
      <div class="tt-lab">A recent race or time trial? (optional)</div><div class="tt-row"><label class="tt-f sm"><span>Distance, km</span><input inputmode="decimal" id="tt-pk" value="${esc((ir.prev || {}).km || "")}"></label><label class="tt-f sm"><span>Time (m:ss)</span><input id="tt-ps" value="${(ir.prev || {}).s ? mmss(ir.prev.s) : ""}" placeholder="25:30"></label></div>
      <p class="hint">No recent effort? If you ran in the last month, the coach books a time trial in your second week, so it can set your race pace.</p>
      <div class="tt-btns"><button type="button" class="btn full" data-tt="isave">Save</button></div>`);
  }
  const strip = () => { const cd = countdown(), r = I().race; if (!cd) return "";
    const when = cd.ret ? `Race done ${plural(cd.after, "day")} ago` : cd.days === 0 ? "Race day" : cd.days <= 14 ? `${plural(cd.days, "day")} to go` : `${plural(cd.wks, "week")} to go`;
    return `<div class="tt-cd" role="status"><b>${esc(RACE[r.dist][1])}</b><span>${when}</span><i>${esc(cd.phase)}</i></div>`; };
  const ivN = min => Math.max(3, Math.min(6, Math.floor((min - 6) / 4)));   // 2-min hard reps in an interval run: 6 in 30 min, fewer in a shorter taper run
  function runLine(p, td) {
    const pr = predict(), paced = /Tempo|Interval|Race pace/.test(p.kind) && pr;
    const what = p.walk ? `${p.min} min, run 1 min and walk 1 min` : p.kind === "Interval" ? `${p.min} min: ${ivN(p.min)} × 2 min hard, 2 min easy` : p.kind === "Tempo" ? `${p.min} min: ${Math.min(15, Math.round(p.min / 2))} min steady in the middle` : p.kind === "Time trial" ? "3 km as fast as you can hold, after a 10-min warm-up" : p.kind === "Race pace" ? "5 × 2 min at race pace, 2 min easy between" : `${p.min} min`;
    const eff = p.hard ? "Hard" : p.kind === "Long" ? "Easy to moderate" : "Easy";
    return `<b>Run: ${esc(p.kind)} ${esc(what)}</b><span>${eff}.${paced ? ` Target pace ${mmss(p.kind === "Tempo" ? pr.pace * 1.04 : pr.pace)} per km.` : ""}</span>`;
  }
  function ironTrain() {
    const ir = I(); if (!ironSet()) return ironSetup();
    const days = weekPlan(), td = days.find(d => d.iso === iso(today0())), cd = countdown(), r = ir.race, t = iso(today0()), easy = runBreaks(t).noHard;
    const doneRuns = runs().filter(x => x.d === t).concat(td ? td.runs.filter(x => x.done && x.kind === "Bike") : []), lift = td && td.lift, hrs = at => at ? (Date.now() - new Date(at)) / 36e5 : 99;
    // H1: the second session of a two-session day starts under 6 h after the first: a hard run turns easy (silently); heavy legs give way to upper body
    const liftAt = lift && lift.done ? lift.rows.map(x => x.at).filter(x => x && x.startsWith(t)).sort().pop() : "", runShort = hrs(liftAt) < 6;
    const hardRunAt = cRows().filter(r => r[0] === t && (r[1] === "Run" || r[1] === "Bike" && more(r).k === "Bike") && r[6] && (r[3] === "hard" || /Tempo|Interval|Race|Time trial/.test(more(r).k || ""))).map(r => { const mn = A.tMin(r[6]) || 0, h = Math.floor(mn / 60), m = mn % 60; return new Date(day0(t).getTime() + ((h || 0) * 60 + (m || 0) + (r[10] ? 0 : num(r[2]) || 0)) * 6e4); }).sort((x, y) => y - x)[0];   // column G: the time the run was logged (its end) for runs logged here, the start for the cardio form
    const liftShort = lift && lift.legs && !lift.done && hardRunAt && (Date.now() - hardRunAt) / 36e5 < 6, hardSay = `hard ${doneRuns.some(x => x.kind === "Bike") ? "session" : "run"}`;
    const runP = (td ? td.runs.filter(x => !x.done) : []).map(p => runShort && p.hard ? Object.assign({}, p, { kind: "Easy", hard: false, short: 1 }) : p);
    const liftFirst = ir.prio !== "run", items = [];
    const upOnly = !lift || !lift.legs || lift.done ? "" : liftShort ? `${hardSay} today` : cd && !cd.ret && !raceLegs(r.dist, cd.days) ? "race soon" : cd && cd.ret && t < cd.heavyBack ? "race just done" : "";
    const liftItem = lift ? `<li class="tt-it"><div><b>Lift: ${esc(lift.name)}</b><span>About ${lift.mins} min.${liftShort ? ` Your ${hardSay} ended under 6 hours ago: do the upper-body and accessory lifts today, and leave out the heavy leg lifts.` : ""}${cd && !cd.ret && lift.legs && !raceLegs(r.dist, cd.days) ? ` Upper body only: your last lower-body session is ${plural(Math.max(4, LEGS_OUT[r.dist] || 4), "day")} or more before the race.` : cd && cd.ret && t < cd.heavyBack && lift.legs ? ` Upper body today; heavy legs are back on ${esc(fmtDate(day0(cd.heavyBack)))}.` : ""}</span></div><div class="tt-ib"><button type="button" class="btn" data-tt="lift" data-w="${lift.week}" data-c="${lift.code}" data-up="${upOnly}" data-upt="${liftShort ? +hardRunAt + 216e5 : ""}">${lift.done ? "Open" : "Start"}</button></div></li>` : "";
    const runItems = runP.map((p, k) => `<li class="tt-it"><div>${runLine(p, td)}</div><div class="tt-ib"><button type="button" class="btn${k ? " alt" : ""}" data-tt="rstart" data-k="${k}"${p.short ? ' data-easy="1"' : ""}>Start</button><button type="button" class="btn alt" data-tt="rlog" data-kind="${esc(/^Bike|Easy|Long|Tempo|Interval|Time trial/.test(p.kind) ? p.kind.split(" ")[0] : "Easy")}">Log</button></div></li>`);
    if (liftFirst) { if (liftItem) items.push(liftItem); items.push(...runItems); } else { items.push(...runItems); if (liftItem) items.push(liftItem); }
    let gap = "";
    if (lift && runP.length) { const at = (lift.rows.map(x => x.at).filter(Boolean).sort()[0] || "").split("T")[1], hard = runP.some(p => p.hard);
      gap = hard ? (at && liftFirst ? `<p class="tt-gap">Run after ${String((+at.slice(0, 2) + 6) % 24).padStart(2, "0")}:${at.slice(3, 5)}: a hard run needs 6 hours after the lift.</p>` : `<p class="tt-gap">Leave 6 hours or more between the two. If they are closer, make the second one easy.</p>`) : `<p class="tt-gap">An easy run straight after the lift is fine.</p>`; }
    const nudge = items.length ? `Today: ${[liftFirst && lift ? "lift" : "", ...runP.map(p => `${p.kind === "Easy" ? `a ${p.min}-min easy run` : `${/^[aeiou]/i.test(p.kind) ? "an" : "a"} ${p.kind.toLowerCase()} run`}`), !liftFirst && lift ? "lift" : ""].filter(Boolean).join(", then ")}.` : (() => { const nx = days.find(d => d.iso > t && (d.lift || d.runs.length)); return nx ? `Rest today. Next: ${nx.n}.` : "Rest today."; })();
    const pr = predict(), raceDay = cd && cd.phase === "Race day";
    const rows = runs().slice(-5).reverse();
    return `${strip()}
      ${raceDay ? card("tt-pace", `<h2>Race day: ${esc(RACE[r.dist][1])}</h2>${pr ? `<p class="tt-big num">${mmss(pr.pace)} <small>per km</small></p><p class="sub">${["half", "mar"].includes(r.dist) ? "First 5 km 5 to 10 s per km slower than this." : "First km at this pace or up to 5 s per km slower."} Walk breaks are fine.</p>` : `<p class="sub">Start easy for the first km and build from there. Walk breaks are fine.</p>`}<button type="button" class="btn full" data-tt="rlog" data-kind="Race">Log race</button>`) : ""}
      ${card("tt-day", `<h2>${esc(nudge)}</h2>${doneRuns.length ? `<p class="tt-ok">Logged today: ${doneRuns.map(x => `${esc(x.kind)} ${x.km ? x.km + " km" : x.min + " min"}`).join(", ")}.</p>` : ""}
        ${items.length ? `<ol class="tt-its">${items.join(gap ? `</ol>${gap}<ol class="tt-its" start="2">` : "")}</ol>` : ""}
        ${cd && cd.row && !cd.ret ? `<p class="hint">${esc(cd.phase)}${cd.early ? " (your race block starts later)" : ""}: runs at about ${esc(cd.row[3])}% of your peak week. Lifting: ${esc(cd.row[4])}</p>` : ""}
        ${A.raceKcal && A.raceKcal() ? `<p class="hint">No calorie deficit until your race: your calorie target is at maintenance through the taper and race week.</p>` : ""}
        ${cd && cd.phase === "Race week" ? `<p class="hint">Race week: keep the number of runs and make each shorter${easy ? "" : ", with one short faster run 3 to 5 days out"}. Nothing new: no new exercise, shoes or food. No heavy legs in the last 72 hours.${["half", "mar"].includes(r.dist) ? " Eat plenty of carbohydrate in the last 1 to 2 days." : ""}</p>` : ""}
        <div class="tt-links"><button type="button" class="linkbtn" data-tt="rlog" data-kind="Easy">Log a run</button>${hurtBtn("iron")}<button type="button" class="linkbtn" data-tt="iedit">Change setup or race</button></div><div id="ttrun"></div>`)}
      ${card("", `<h2>This week</h2>${weekStrip(days)}<p class="hint">Hard runs and heavy legs go on different days. The long run is 2 days or more after heavy legs.${days.noLong ? " Your lifting plan has no day 2 days clear of heavy legs this week, so the long run is an easy run. Fewer heavy leg days make room for it." : ""}</p>`)}
      ${r && RACE[r.dist] && daysBetween(t, r.d) < 0 ? card("tt-next", `<h2>Your next race</h2><p class="sub">Your ${esc(RACE[r.dist][1].replace(/^(?!Hyrox)./, c => c.toLowerCase()))} on ${esc(fmtDate(day0(r.d)))} is done. Add your next race, and the countdown and race prediction start again.</p><button type="button" class="btn alt full" data-tt="iedit">Add your next race</button>`)
        : pr ? card("", `<h2>Race prediction</h2><p class="tt-big num">${mmss(pr.lo)} to ${mmss(pr.hi)}</p><p class="sub">${esc(RACE[r.dist][1])}, from your ${pr.from.km} km in ${mmss(pr.from.s)} on ${esc(fmtDate(day0(pr.from.d)))}. ${pr.note ? esc(pr.note) : ""}</p>`) : r && !easy && !(A.holdOn && A.holdOn()) && !["hyrox", "ocr"].includes(r.dist) ? card("", `<h2>Race prediction</h2><p class="sub">Run a time trial to set your race pace: 3 km or 12 minutes as fast as you can hold.</p>`) : ""}
      ${rows.length ? card("", `<h2>Recent runs</h2><ul class="tt-list">${rows.map(x => `<li><b>${esc(fmtDate(day0(x.d)))}${x.d.slice(0, 4) === iso(today0()).slice(0, 4) ? "" : " " + x.d.slice(0, 4)} · ${esc(x.kind)}</b><span>${x.km ? `${x.km} km in ${mmss(x.sec)}, ${mmss(x.sec / x.km)} per km` : `${x.min} min`}</span></li>`).join("")}</ul>`) : ""}`;
  }
  function runForm(kind) {
    if (kind === "Bike") return card("tt-runf", `<h2>Log your bike session</h2><label class="tt-f"><span>Time (h:mm:ss or m:ss)</span><input id="tt-rt" placeholder="30:00"></label>
      <div class="tt-lab">Effort</div>${chips("reff", EFF.map(e => [e[0], e[1]]), "easy")}<p class="hint" id="tt-rtalk">${EFF[0][2]}</p>
      <div class="tt-btns"><button type="button" class="btn full" data-tt="rsave" data-kind="Bike">Save session</button></div><p class="sub" id="tt-rmsg" role="status"></p>`);
    return card("tt-runf", `<h2>Log a run</h2><div class="tt-lab">Kind</div>${chips("rkind", ["Easy", "Long", "Tempo", "Interval", "Race", "Time trial", "Hyrox-style"].map(k => [k, k]), kind || "Easy")}
      <div class="tt-row"><label class="tt-f sm"><span>Distance, km</span><input inputmode="decimal" id="tt-rk"></label><label class="tt-f sm"><span>Time (h:mm:ss or m:ss)</span><input id="tt-rt" placeholder="30:00"></label></div>
      <div class="tt-lab">Effort</div>${chips("reff", EFF.map(e => [e[0], e[1]]), kind === "Race" || kind === "Time trial" ? "hard" : "easy")}<p class="hint" id="tt-rtalk">${EFF[kind === "Race" || kind === "Time trial" ? 2 : 0][2]}</p>
      <label class="calchk"><input type="checkbox" id="tt-rh"> Hot or at altitude</label><p class="hint">A hot run is kept out of the race prediction.</p>
      <div class="tt-btns"><button type="button" class="btn full" data-tt="rsave">Save run</button></div><p class="sub" id="tt-rmsg" role="status"></p>`);
  }
  function progHybrid() {
    if (!ironSet()) return ironSetup();
    const mon = monOf(today0()), R = runs(), W = [...Array(12)].map((_, i) => { const a = dAdd(mon, (i - 11) * 7), b = dAdd(a, 7), xs = R.filter(x => x.d >= iso(a) && x.d < iso(b)); return { a, km: Math.round(xs.reduce((t, x) => t + x.km, 0) * 10) / 10, n: xs.length, lg: xs.reduce((t, x) => Math.max(t, x.km), 0) }; });
    const top = Math.max(1, ...W.map(w => w.km)), lg = Math.max(0, ...W.map(w => w.lg)), lgWk = W.findIndex(w => w.lg === lg && lg > 0), kmTop = Math.max(...W.map(w => w.km));
    const B = A.sbdNow ? A.sbdNow() : {}, lifts = ["squat", "bench", "deadlift"].filter(k => B[k]);
    const ef = R.filter(x => /Race|Time trial/.test(x.kind) && x.km && x.sec), pb = {}; ef.forEach(x => { const k = x.km.toFixed(2); if (!pb[k] || x.sec < pb[k].sec) pb[k] = x; });
    const pr = predict(), r = I().race;
    return `${strip()}${card("", `<h2>Lifting and running</h2>${lifts.length ? `<div class="kpis">${lifts.map(k => `<div class="kpi"><div class="v">${Math.round(B[k].e1)}</div><div class="l">${k === "bench" ? "Bench" : k[0].toUpperCase() + k.slice(1)} est. max, kg</div></div>`).join("")}</div>` : `<p class="sub">Your squat, bench and deadlift estimates show here once they are logged.</p>`}
        <h3 class="tt-h3">Run km a week</h3><div class="cdwk tt-bars w12" role="img" aria-label="Run km a week, last 12 weeks: ${W.map(w => w.km).join(", ")}">${W.map((w, i) => `<span class="${i === 11 ? "now" : ""}${w.km && w.km === kmTop ? " best" : ""}"><i style="height:${Math.max(3, w.km / top * 100)}%"></i><em>${i === 11 ? "Now" : i % 2 ? "" : w.a.getDate() + "/" + (w.a.getMonth() + 1)}</em></span>`).join("")}</div>
        <div class="kpis"><div class="kpi"><div class="v">${W[11].n}</div><div class="l">Runs this week</div></div><div class="kpi"><div class="v">${lg || "–"}</div><div class="l">Longest run, km${lgWk === 11 ? " (new)" : ""}</div></div><div class="kpi"><div class="v">${kmTop || "–"}</div><div class="l">Best week, km</div></div></div>`)}
      ${pr ? card("", `<h2>Race prediction</h2><p class="tt-big num">${mmss(pr.lo)} to ${mmss(pr.hi)}</p><p class="sub">${esc(RACE[r.dist][1])}, from your effort on ${esc(fmtDate(day0(pr.from.d)))}. It changes only after a new race or time trial.</p>`) : ""}
      ${card("", `<h2>Races and time trials</h2>${ef.length ? `<ul class="tt-list">${ef.slice().reverse().map(x => `<li><b>${esc(fmtDate(day0(x.d)))} · ${esc(x.kind)}${pb[x.km.toFixed(2)] === x ? " · best" : ""}</b><span>${x.km} km in ${mmss(x.sec)}, ${mmss(x.sec / x.km)} per km</span></li>`).join("")}</ul>` : `<p class="sub">None yet. Log a race or a time trial with its distance and time.</p>`}`)}`;
  }

  /* ================= Train entry points ================= */
  const NOT = { str: ["Strength training is heavy squat, bench press and deadlift work at low reps. Your logged squats, bench presses and deadlifts still count in Progress › SBD. The block builder uses 5 to 8 reps on the big lifts when your goal in Me › Profile is Get stronger without Build muscle.",
      `<button type="button" class="btn full" data-act="trbuild" data-kit="full">Open the block builder</button><a class="btn alt full" href="#progress/pl">See your SBD numbers</a>`],
    body: ["Calisthenics is training with your body weight: pull-ups, dips, push-ups and holds, with a ladder of steps for each skill.", `<button type="button" class="btn alt full" data-act="trbuild" data-kit="bw" data-sty="body">Build a bodyweight block</button>`],
    iron: ["Hybrid is lifting and running in one plan, for example for a fitness race. The app places your runs around your lifting and can count down to a race.", ""],
    grind: ["Conditioning is short rounds on a timer: intervals, EMOM, AMRAP and circuits. The app starts you with 4 weeks of Foundations.", ""] };
  function notInPlan(k) { const t = A.trType();
    if (A.u18() && (k === "iron" || k === "grind")) return card("trempty", `<i class="stic" style="color:${t[3]}">${A.STYLE_ICON[t[1]]}</i><h2>${esc(t[2])} plans start at 18</h2><p class="sub">Before you are 18 the app sets no running or conditioning plan, test or score. You can log any run, game or class in Cardio, and what you logged stays there.</p><div class="tebtns"><button type="button" class="btn full" data-trsw="cardio">Open your cardio log</button><button type="button" class="btn alt full" data-trsw="lift">Back to Muscle, your plan</button></div>`);
    return card("trempty", `<i class="stic" style="color:${t[3]}">${A.STYLE_ICON[t[1]]}</i><h2>You have no ${esc(t[2])} training in your plan</h2><p class="sub">${NOT[k][0]}</p><div class="tebtns"><button type="button" class="btn full" data-act="tradd">Add ${esc(t[2])} to my plan</button>${NOT[k][1]}<button type="button" class="btn alt full" data-trsw="lift">Back to Muscle, your plan</button></div>`); }
  // Plan › Week (coordinator 21 Dec): a day with a planned run or conditioning session is a training day, not Rest
  function planWeek() {
    const rs = [...document.querySelectorAll(".plist .dayrow[data-dt]")]; if (!rs.length) return; const wk = {};
    if (ironSet() && !A.u18() && (S().styles || []).includes("iron")) rs.forEach(el => { el.querySelectorAll("small.hl").forEach(x => /^Cardio planned/.test(x.textContent) && x.remove());   // Hybrid: the run plan is the cardio plan
      if (el.dataset.trsw === "cardio" && !el.querySelector("small")) { el.removeAttribute("href"); delete el.dataset.trsw; el.classList.add("rest"); el.querySelector("b").textContent = "Rest"; } });
    for (const el of rs) { const dt = day0(el.dataset.dt), m = iso(monOf(dt)), d = (wk[m] = wk[m] || weekPlan(dt)).find(z => z.iso === el.dataset.dt); if (!d) continue;
      const parts = [...d.runs.map(r => ["iron", `Run: ${r.kind} ${r.min} min${r.done ? ", done" : ""}`]), ...(d.grind ? [["grind", `Conditioning ${d.grind.min} min${d.grind.done ? ", done" : ""}`]] : []), ...(d.goal || []).map(g => [g.sw, g.lab])]; if (!parts.length) continue;
      const b = el.querySelector("b"); if (!b) continue;
      if (el.classList.contains("rest") || el.dataset.trsw) { const a = document.createElement("a"); a.className = el.className.replace("rest", "").trim(); a.href = "#train"; a.dataset.trsw = parts[0][0]; a.dataset.dt = el.dataset.dt; a.innerHTML = el.innerHTML; el.replaceWith(a);
        const bb = a.querySelector("b"), hl = [...bb.querySelectorAll("small")]; bb.innerHTML = esc(parts[0][1]); parts.slice(1).forEach(p => bb.insertAdjacentHTML("beforeend", `<small class="hl">${esc(p[1])}</small>`)); hl.forEach(h => bb.append(h)); }
      else parts.forEach(p => b.insertAdjacentHTML("beforeend", `<small class="hl">${esc(p[1])}</small>`)); }
  }
  function todayGoal() {   // #459: Today names the same goal session as Plan › Week
    const b = document.querySelector("#view .plancard:not(.prestart) .plan b"), i = b && A.shownDay(), d = i === iso(today0()) && weekPlan().find(z => z.iso === i); if (!d || !(d.goal || []).length || document.querySelector("#view .tt-goal")) return;
    b.insertAdjacentHTML("afterend", `<div class="ready rcardio tt-goal">${d.lift ? "Also today" : "Today"}: ${esc(d.goal.map(g => g.lab).join(" · "))}. <a class="linkbtn" href="#train" data-trsw="cardio">Log it</a></div>`);
    if (d.goal[0].hold) document.querySelector("#view .tt-goal a").onclick = () => { A.cdForm.t = "Other"; A.cdForm.e = "easy"; };   // the quick log has no Mobility tile
  }
  const need = () => { if (D().cardio === undefined) Promise.resolve(A.loadCardio()).then(go); };   // runs and sessions live in the Cardio tab
  const wrap = h => h ? `<div class="ttw" style="--tc:${A.trType()[3]}">${h}</div>` : "";
  function train() {
    const k = A.trType()[0]; if (!A.trInPlan()) return notInPlan(k);
    need(); return wrap(k === "iron" ? ironTrain() : k === "grind" ? grindTrain() : "");
  }
  function bodyTop() {   // Calisthenics in the plan: drawn above the lifting session (setup first, then the skill card for skill users)
    if (!bodySet()) return wrap(bodySetup());
    bodyEval(); return wrap(bodyCard());
  }
  function prog() { const k = A.trType()[0]; need(); return wrap(k === "body" ? progSkills() : k === "iron" ? progHybrid() : progWork()); }

  /* ================= events ================= */
  const pick = (b, key, cb) => { const box = b.closest("[data-tt-ch]"); if (!box) return false; const multi = box.dataset.multi; const v = b.dataset.v;
    if (multi) { b.classList.toggle("on"); b.setAttribute("aria-pressed", b.classList.contains("on")); } else box.querySelectorAll("button").forEach(z => { z.classList.toggle("on", z === b); z.setAttribute("aria-pressed", z === b); });
    cb && cb(v, [...box.querySelectorAll(".on")].map(z => z.dataset.v)); return true; };
  const chosen = key => { const box = document.querySelector(`[data-tt-ch="${key}"]`); return box ? [...box.querySelectorAll(".on")].map(z => z.dataset.v) : []; };
  document.addEventListener("click", async ev => {
    const c = ev.target.closest("[data-tt-ch] button");
    if (c) { const key = c.parentElement.dataset.ttCh;
      if (key === "bpick") { if (!c.classList.contains("on") && chosen("bpick").length >= 3) { A.quickMsg("Pick up to 3 skills. You can change them later."); return; } pick(c, key, (v, all) => { const b = S().ttBody = S().ttBody || {}; b.pick = all; b.peq = chosen("beq"); b.pplace = Object.fromEntries([...document.querySelectorAll("[data-tt-place]")].map(e => [e.dataset.ttPlace, +e.value])); go(); }); return; }   // keep unsaved choices over the redraw
      pick(c, key, v => {
        if (/^(rir|side)-/.test(key)) { const b = S().ttBody = S().ttBody || {}; (b.ui = b.ui || {})[key] = v; }
        if (key === "irace") { const f = $("tt-rf"); if (f) f.hidden = !v; }
        if (key === "gpre") { G().preset = v; save(); go(); }
        const tk = { geff: "tt-talk", ceff: "tt-ctalk", reff: "tt-rtalk" }[key]; if (tk && $(tk)) $(tk).textContent = (EFF.find(e => e[0] === v) || EFF[0])[2]; });
      return; }
    const b = ev.target.closest("[data-tt]"); if (!b) return; const a = b.dataset.tt;
    if (a === "bsave") { const bd = S().ttBody = S().ttBody || {}, ids = chosen("bpick"), t = iso(today0()); bd.skills = ids; bd.eq = chosen("beq"); bd.st = bd.st || {}; bd.place = {};
      ids.forEach(id => { const sel = document.querySelector(`[data-tt-place="${id}"]`), i = sel ? +sel.value : 0; bd.place[id] = i; if (!bd.st[id] || bd.st[id].i !== i) bd.st[id] = { i, since: t, start: t, own: i - 1 }; });
      delete bd.pick; delete bd.peq; delete bd.pplace; bd.set = 1; save(); go(); return; }
    if (a === "bedit") { const bd = S().ttBody = S().ttBody || {}; bd.set = 0; delete bd.peq; delete bd.pplace; bd.pick = (bd.skills || []).slice(); save(); go(); return; }
    if (a === "bset") { const id = b.dataset.id, bd = B(), s = bd.st[id], hold = stepsOf(id)[s.i][4] === "s", v = hold ? secIn($("tt-v-" + id).value) : intIn($("tt-v-" + id).value, 999);
      if (!(v > 0 && v < 1000)) { A.quickMsg(hold ? "Type one hold in seconds, for example 45." : "Type one set: the reps as a whole number, for example 8."); return; }   // "8,8,8" was saved as 8.88 reps
      const kr = String(($("tt-k-" + id) || {}).value ?? "").trim(), kg = kr === "" || kr === "0" ? "" : decIn(kr, "kg"); if (kg !== "" && !(kg > 0 && kg <= 200)) { A.quickMsg("Added kg is the weight you add, up to 200 kg. Leave it blank for none."); return; }
      const t = iso(today0()), lg = ((bd.lg = bd.lg || {})[id] = bd.lg[id] || []); let e = lg.find(x => x.d === t && x.i === s.i); if (!e) lg.push(e = { d: t, i: s.i, s: [] });
      if (ill() && s.i > 0) e.n = 1;   // practice one step down while ill: the card says it does not count toward moving up
      e.s.push([v, kg, chosen("rir-" + id)[0] ?? "2", /u/.test(stepsOf(id)[s.i][5]) ? chosen("side-" + id)[0] || "L" : "", (($("tt-b-" + id) || {}).value || "").slice(0, 20)]);
      bd.lg[id] = lg.slice(-16); save(); A.haptic("ok"); go(); return; }
    if (a === "pain") { painTap(b.dataset.id); A.quickMsg("One step down on this skill and the skills that load the same joint, for at least a week."); go(); return; }
    if (a === "tsave" || a === "tskip") { const id = b.dataset.id, bd = B(), s = bd.st[id], ts = ((bd.ts = bd.ts || {})[id] = bd.ts[id] || []);
      if (a === "tskip") { s.tnext = iso(dAdd(today0(), 7)); save(); go(); return; }   // the test comes back in a week
      const tv = (document.querySelector(`[data-tt-test="${id}"]`) || {}).value, v = stepsOf(id)[s.i][4] === "s" ? secIn(tv) : intIn(tv, 999); if (!(v > 0 && v < 1000)) { A.quickMsg(stepsOf(id)[s.i][4] === "s" ? "Type your hold in seconds, from 1 to 999." : "Type your reps as a whole number, from 1 to 999."); return; }
      ts.push({ d: iso(today0()), i: s.i, v, bw: A.bwNow() || 0 }); bd.ts[id] = ts.slice(-12); save(); A.haptic("ok"); go(); return; }
    if (a === "hold") { const tg = b.dataset.tgt ? "#" + b.dataset.tgt : null; let sel = tg;
      if (!sel && b.dataset.i != null) { const cardEl = document.querySelector(`.card[data-i="${b.dataset.i}"]`), inp = cardEl && [...cardEl.querySelectorAll("[data-a=reps]")].find(r => r.value === ""); if (inp) { inp.id = inp.id || "tt-hold-" + b.dataset.i; sel = "#" + inp.id; } }
      timerOpen({ fmt: "hold", st: [] }, { warm: false, cool: false, hold: sel || true }); T.sg = [{ k: "ready", t: 10, lab: "Get ready" }, { k: "ft", t: 600, lab: "Hold", st: "Stop the timer when the hold ends" }]; T.left = 10; tDraw(); return; }
    if (a === "pause") { T.paused = !T.paused; T.last = Date.now(); tDraw(); keep(); return; }
    if (a === "skip") { nextSeg(); return; }
    if (a === "plus") { T.plus++; A.haptic("tap"); tDraw(); keep(); return; }
    if (a === "rung") { if (T.rung + 1 < T.s.ladder.length) { T.rung++; tDraw(); keep(); } else { T.fin = T.work; T.left = 0; nextSeg(); } return; }
    if (a === "ftdone") { T.fin = T.work; T.left = 0; nextSeg(); return; }
    if (a === "chipn") { if (T.chip + 1 < T.s.st.length) { T.chip++; tDraw(); keep(); } else { T.fin = T.work; nextSeg(); } return; }
    if (a === "tend") { if (T.o.hold) { tDone(); return; } T.o.endMain = true; if (["ready", "warm"].includes(T.sg[T.i].k)) { tClose(); return; } tDone(); return; }
    if (a === "gsave") { grindSave(); return; }
    if (a === "gdrop") { tClose(); return; }
    if (a === "gstart") { const days = weekPlan(), td = days.find(d => d.iso === iso(today0())), n = td && td.grind && !td.grind.done ? td.grind.n : days.filter(d => d.grind && d.grind.done).length; timerOpen(session(gWeek(), n, !!(td && td.grind && !td.grind.done && !td.grind.hard))); return; }
    if (a === "bench") { const k = b.dataset.k, nj = G().nojump;
      const s = k === "amrap12" ? { fmt: "amrap", cap: 720, st: [["sq", 10], [nj ? "kpu" : "pu", 10], ["su", 10]].map(([id, n]) => ({ id, n: MV[id][0], a: `${n}`, amt: n })).concat([(G().eq || []).includes("mach") ? { id: "row", n: "Row", a: "200 m", amt: 200 } : { id: "lu", n: "Reverse lunge", a: "10", amt: 10 }]) }
        : k === "row2k" ? { fmt: "ft", cap: 1800, st: [{ id: "row", n: "Row 2 km or bike 5 km", a: "one go", amt: "" }] } : { fmt: "amrap", cap: 180, st: [{ id: nj ? "sbp" : "bp", n: MV[nj ? "sbp" : "bp"][0], a: "count every rep", amt: "" }] };
      s.id = "bench:" + k; timerOpen(s, { bench: k }); return; }
    if (a === "gclass") { const el = $("ttclass"); if (el) { el.innerHTML = classForm(); el.scrollIntoView({ block: "nearest" }); } return; }
    if (a === "csave") { const m = minsIn($("tt-cm").value); if (!(m > 0 && m < 300)) { A.quickMsg("Type the minutes as a whole number, for example 45 or 90."); return; }
      const cr = String($("tt-cr").value).trim(), rd = cr === "" ? 0 : intIn(cr, 999); if (rd == null) { A.quickMsg("Rounds: type a whole number from 0 to 999, or leave it blank."); return; }
      const rec = { src: "class", rounds: rd, wm: m }, eff = chosen("ceff")[0] || "mod";
      if (await addRow([iso(today0()), "Conditioning", m, eff, "Class", "", A.hhmm(new Date()), "", "", $("tt-cl").checked ? "hard" : "", JSON.stringify(rec)])) { A.haptic("ok"); go(); } return; }
    if (a === "deload") { const g = G(); g.deload = g.deload === iso(monOf(today0())) ? "" : iso(monOf(today0())); save(); go(); return; }
    if (a === "hurt") { const k = b.dataset.k === "iron" ? "ttIron" : "ttGrind", o = S()[k] = S()[k] || {}; o.hurt = iso(today0()); o.hurtN = 0; save(); A.quickMsg(b.dataset.k === "iron" ? "Your next runs are on a bike or another no-impact machine, same minutes, easy." : "Your next 2 sessions are easy and shorter."); go(); return; }
    if (a === "gedit" || a === "iedit") { const o = S()[a === "gedit" ? "ttGrind" : "ttIron"]; o.set = 0; save(); go(); return; }
    if (a === "gsetsave") { const g = S().ttGrind = S().ttGrind || {}; g.days = +chosen("gdays")[0] || 3; g.mins = +chosen("gmins")[0] || 30; g.eq = chosen("geq"); g.pull = chosen("gpull")[0] || "0";
      g.nojump = !!document.querySelector('[data-tt-tick="nojump"]').checked; g.unfit = !!document.querySelector('[data-tt-tick="unfit"]').checked; if (!g.start) g.start = iso(monOf(today0())); g.set = 1; save(); go(); return; }
    if (a === "isave") { const ir = S().ttIron = S().ttIron || {}, no = m => { A.quickMsg(m); };   // every answer is checked before any is kept
      const dist = chosen("irace")[0] || "", rd = $("tt-rd").value, dd = daysBetween(iso(today0()), rd); if (dist && !rd) return no("Add the race date, or pick No race.");
      if (dist && rd !== (ir.race || {}).d && !(dd >= 0)) return no("That race date is in the past. Pick the date of your next race, or No race.");   // an unchanged past race can stay: the card then offers the next one
      if (dist && dd > 730) return no("Pick a race date in the next 2 years.");
      const lr = String($("tt-il").value).trim(), lo = lr === "" ? "" : minsIn(lr); if (lo == null || !(lo === "" || (lo > 0 && lo <= 600))) return no("Longest run: type the minutes from 1 to 600, or leave it blank.");   // "-30" made every planned run 10 minutes
      const pr = $("tt-pk").value.trim(), psr = $("tt-ps").value.trim(), pk = kmIn(pr), ps = parseTime(psr);
      if ((pr || psr) && !(pk > 0 && pk < 400 && ps > 0)) return no("Recent race: add the distance in km and the time as m:ss, or leave both blank.");
      if (pk && ps && (ps / pk < 120 || ps / pk > 1800)) return no(`Recent race: that is ${mmss(ps / pk)} per km. Check the distance and the time.`);
      ir.prio = chosen("iprio")[0] || "both"; ir.days = +chosen("idays")[0] || 5; ir.longDay = +(chosen("ilong")[0] ?? 5); ir.run30 = chosen("irun30")[0] || "ns"; ir.longest = lo;
      ir.race = dist ? { dist, d: rd, goal: parseTime($("tt-rg").value) || 0 } : null;
      ir.prev = pk > 0 && ps > 0 ? { km: pk, s: ps, d: ir.prev && ir.prev.km === pk && ir.prev.s === ps ? ir.prev.d : iso(today0()) } : null;
      if (!ir.start) ir.start = iso(monOf(today0())); ir.set = 1; save(); A.nutriApply(); go(); return; }   // W6: a race date can change the calorie target
    if (a === "lift") { A.openLift(+b.dataset.w, b.dataset.c, b.dataset.up, +b.dataset.upt); return; }
    if (a === "rlog") { const el = $("ttrun"); if (el) { el.innerHTML = runForm(b.dataset.kind); el.scrollIntoView({ block: "nearest" }); } return; }
    if (a === "rstart") { const td = weekPlan().find(d => d.iso === iso(today0())), p0 = (td ? td.runs.filter(x => !x.done) : [])[+b.dataset.k]; if (!p0) return; const p = b.dataset.easy ? Object.assign({}, p0, { kind: "Easy", hard: false }) : p0;
      const s = p.kind === "Interval" ? { fmt: "int", work: 120, rest: 120, rounds: ivN(p.min), sets: 1, setRest: 0, st: [{ id: "run", n: "Run hard", a: "" }] } : { fmt: "ft", cap: p.min * 60, st: [{ id: "run", n: `${p.kind} run`, a: `${p.min} min` }] };
      timerOpen(s, { warm: p.kind === "Interval", cool: false, run: p.kind }); return; }
    if (a === "rsave") { const bike = b.dataset.kind === "Bike", km = bike ? 0 : kmIn($("tt-rk").value), sec = parseTime($("tt-rt").value), kind = bike ? "Bike" : chosen("rkind")[0] || "Easy", eff = chosen("reff")[0] || "easy";
      if (bike && !(sec > 0 && sec < 36e3)) { $("tt-rmsg").textContent = "Add a time under 10 hours, for example 30:00 or 1:05:00."; return; }
      if (!bike && (!(sec > 0) || !(km > 0 && km < 400))) { $("tt-rmsg").textContent = "Add the distance in km (for example 5 or 5.2) and the time (for example 30:00 or 1:05:00)."; return; }
      if (!bike && (sec / km < 120 || sec / km > 1800)) { $("tt-rmsg").textContent = `That is ${mmss(sec / km)} per km. Check the distance and the time.`; return; }   // 5 km in 0:01 set a race prediction of 0:02
      const row = [iso(today0()), bike ? "Bike" : "Run", Math.max(1, Math.round(sec / 60)), eff, "", "", A.hhmm(new Date()), "", !bike && $("tt-rh").checked ? "Hot" : "", "", JSON.stringify(bike ? { k: kind, s: sec } : { k: kind, km, s: sec })];
      const ir = S().ttIron || {}; if (ir.hurt) { ir.hurtN = (ir.hurtN || 0) + 1; save(); }
      if (await addRow(row)) { A.haptic("ok"); go(); } return; }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && T && !T.o.hold && $("tttimer") && !$("tttimer").hidden && T.res) tClose(); });

  const css = document.createElement("style"); css.textContent = `
.tt .tt-skh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}.tt .tt-skh span{font-size:13px;color:var(--mut)}
.tt-lab{font-size:13px;font-weight:600;margin:14px 0 6px}.tt-ch{display:flex;flex-wrap:wrap;gap:6px}.tt-ch button{min-height:44px;padding:0 12px;flex:0 1 auto}.tt-ch button small{display:block;font-size:11px;opacity:.75}
.tt-f{display:flex;flex-direction:column;gap:4px;margin:8px 0;font-size:13px;min-width:0}.tt-f input,.tt-f select{min-height:44px;font-size:16px;width:100%;box-sizing:border-box}.tt-f.sm{flex:1 1 110px}
.tt-row{display:flex;gap:10px;flex-wrap:wrap}.tt-btns{display:grid;gap:10px;margin-top:14px}.tt-links{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px}
.tt-sk{border-top:1px solid var(--line);padding-top:12px;margin-top:12px}.tt-sk:first-of-type{border-top:0}
.tt-set{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}.tt-set>.tt-f{flex:1 1 120px}.tt-set>.btn{min-height:44px}.tt-sets{margin:6px 0;padding-left:20px;font-size:14px}
.tt-mv,.tt-ok{font-weight:600;color:var(--grn)}.tt-pain{margin-top:6px}
.tt-lad{list-style:none;padding:0;margin:10px 0;display:grid;gap:6px}.tt-lad li{display:flex;gap:10px;align-items:baseline;padding:8px 10px;border-radius:10px;border:1px solid var(--line);font-size:14px;min-width:0}
.tt-lad li b{flex:0 0 auto;font-variant-numeric:tabular-nums}.tt-lad li span{min-width:0;overflow-wrap:anywhere}.tt-lad .own{background:color-mix(in srgb,var(--tc,var(--grn)) 22%,var(--card));border-color:transparent}
.tt-lad .cur{border:2px solid var(--tc,var(--grn));font-weight:600}.tt-lad .lock{opacity:.5}.tt-lad .gate{border-style:dashed}
.tt-wk{display:grid;grid-template-columns:repeat(auto-fit,minmax(54px,1fr));gap:4px;margin-top:8px}.tt-d{border:1px solid var(--line);border-radius:10px;padding:6px 3px;display:flex;flex-direction:column;gap:3px;align-items:center;font-size:11px;min-width:0;text-align:center}
.tt-d b{font-size:12px}.tt-d span{overflow-wrap:break-word;line-height:1.2}.tt-d .h{font-weight:700}.tt-d .o{opacity:.6}.tt-d.now{border:2px solid var(--tc,var(--acc))}.tt-d.past{opacity:.6}
.tt-cd{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding:10px 14px;margin:0 0 12px;border-radius:14px;background:color-mix(in srgb,var(--tc,var(--acc)) 18%,var(--card))}.tt-cd i{font-style:normal;font-weight:700;margin-left:auto}
.tt-its{list-style:none;padding:0;margin:10px 0;display:grid;gap:10px}.tt-it{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:10px}
.tt-it>div:first-child{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 180px}.tt-it span{font-size:13px;color:var(--mut)}.tt-ib{display:flex;gap:8px}.tt-ib .btn{min-height:44px}
.tt-gap{font-size:13px;margin:0 0 0 4px;color:var(--mut)}
.tt-stl{padding-left:22px;margin:10px 0;display:grid;gap:6px}.tt-stl li span{display:block;font-size:13px;color:var(--mut)}.tt-stl small{display:block;font-size:12px;opacity:.75}
.tt-list{list-style:none;padding:0;margin:8px 0;display:grid;gap:8px}.tt-list li{display:flex;flex-direction:column;gap:2px}.tt-list span{font-size:13px;color:var(--mut)}
.tt-bars{--cc:var(--tc)}.tt-bars.w12{grid-template-columns:repeat(12,minmax(0,1fr));gap:3px}.tt-h3{font-size:14px;margin:14px 0 4px}.tt-big{font-size:32px;font-weight:700;margin:6px 0}.tt-big small{font-size:14px;font-weight:500}.tt-bars span.best i{outline:2px solid var(--tc,var(--acc))}
#tttimer{position:fixed;inset:0;z-index:300;background:var(--bg);color:var(--ink);display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));overflow:auto}
#tttimer[hidden]{display:none}
#tttimer[data-k=work],#tttimer[data-k=amrap],#tttimer[data-k=ft],#tttimer[data-k=lad],#tttimer[data-k=chip]{background:color-mix(in srgb,var(--tc,var(--acc)) 26%,var(--bg))}
.tt-tm{width:100%;max-width:520px;display:flex;flex-direction:column;gap:10px;text-align:center}.tt-tm .tt-big{font-size:clamp(64px,26vw,140px);line-height:1;margin:0}
.tt-tl{font-size:18px;font-weight:600}.tt-st{font-size:22px;font-weight:600;overflow-wrap:anywhere}.tt-st small{display:block;font-size:15px;font-weight:500}.tt-nx,.tt-sub{font-size:15px;color:var(--mut)}
.tt-plus{min-height:64px;font-size:20px}.tt-tb{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px}.tt-tb .btn{height:auto;min-height:48px;padding:6px 8px;line-height:1.1}.tt-res{text-align:left}.tt-res h2{text-align:center}
html.dsk .tt-wk{gap:8px}html.dsk .tt-d{font-size:12px;padding:10px 4px}`;
  document.head.append(css);
  timerBack();
  return { train, planWeek, todayGoal, bodyTop, rowStep, prog, totalSec, segs, session, baseSession, ladderMove, meets, countdown, predict, raceLegs, weekPlan, hardKs, painTap, testLine, bodyEval, RACE, SK, MV, grindLvl, capReps, timerOpen, tClose, addRow };
};
