/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (cdApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_CARDIO_V = "1.401.13";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_CARDIO = G_ => {
"use strict";
const { $, CARDIO_HEAD, CARDIO_WU, CPLAN, CV, cvSid, D0, LEG_HEAVY, addD, cardioDays, cardioGoal, cardioKeyFor, cardioNote, cardioPlan, cardioTab, cdForm, colIdx, dailyIndexFor, dayMs, dayRows, dval, enqueue, errSay, esc, fmtDate, getRanges, haptic, hasStepGoal, hhmm, intN, isoDay, keepTypedPage, legHeavyRecent, legLift, loadCardio, loggedSets, ls, minsIn, num, numIn, parseDay, plainText, planFor, queueOnto, quickMsg, readPast, render, saveSettings, settings, sportWait, stepGoal, stepsIn, tMin, tapWord, textSafe, today0, token, u18 } = G_;
/* ================= Plan › Cardio: steps + a plain cardio log =================
   Steps live in Daily AX (the same cell Whoop / Garmin / Fitbit imports fill). Cardio goes to a "Cardio" tab, one row
   per session: Date, Type, Minutes, Effort, Details, Avg HR, Time, Workload, Conditions, Legs (1.109.0: workload = number + unit, for the fitness trend that
   comes later; Conditions "Hot" takes a session out of comparisons; Legs "hard" on type Other feeds the leg-day line.
   Research: Conditioning 23.5) (1.96.0: the time of day of the session, HH:MM, for the
   leg-day line). The coach reads it: see "Cardio rules" above. */
const CARDIO_T = [["Incline walk"], ["Stair climber"], ["Bike"], ["Rower"], ["Cross-trainer"], ["Run"], ["Other"]].map(a => a[0]);
// CA9 (lab 3): the talk test for the chosen effort, in plain sentences; the chosen button's ring breathes at its pace (CSS)
const MO_TALK = { easy: "Talk test: you can talk in full sentences.", mod: "Talk test: you can talk, but only in short sentences.", hard: "Talk test: you can say only a few words at a time." };
const CARDIO_E = [["easy", "Easy", "can talk in full sentences"], ["mod", "Moderate", "can talk, but only in short sentences"], ["hard", "Hard", "a few words"]];
const CT_STUB = `<section class="card ct" id="ctcard"><button type="button" class="btn alt full" data-ctl>Cardio tools</button><p class="hint">An interval timer, incline walk presets, a rower split tool and GPX file import.</p></section>`;
function cardioWeek(c) {
  const { ds, left, pick } = cardioDays(c);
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
  const t0 = today0(), mon = addD(t0, -(((t0.getDay() + 6) % 7))), monK = isoDay(mon), toK = isoDay(t0);
  const cs = (G_.D.cardio || []).filter(r => r && r[0] >= monK && r[0] <= toK && num(r[2]) > 0);
  let legs = 0; for (let d = new Date(mon); d <= t0; d = addD(d, 1)) { try { const p = planFor(d); if (!p || !p.code) continue;
    if (dayRows(p.week, p.code).filter(legLift).reduce((a, x) => a + loggedSets(x), 0) >= LEG_HEAVY) legs++; } catch (e) {} }
  return { n: cs.length, n20: cs.filter(r => num(r[2]) >= 20).length, hard: cs.filter(r => r[3] === "hard").length, legs };
}
function goalPlanCard() {
  const gs = settings.goals || [], g = gs.includes("sport") && !u18() ? "sport" : gs.includes("mobility") ? "mobility" : ""; if (!G_.D || !G_.D.cardio || !g) return "";
  const row = (l, v, s, needs) => `<div class="cpl-row"${needs || ""}><span class="cl-lab">${l}</span><span class="cpl-v">${v}${s ? `<small>${s}</small>` : ""}</span></div>`, w = weekSoFar();
  const sw = g === "sport" && sportWait();
  if (g === "sport") return `<section class="card cpl"><div class="cl-row"><span class="nutlabel">Your sport plan</span><span class="cpl-goal">Sport · this week</span></div>
    <div class="cplrows">${sw ? row("Fast work", `In ${sw} week${sw === 1 ? "" : "s"}`, "Easy and Moderate cardio first. Sprints, jumps and a planned Hard session start after that.") : row("Fast work", "Sprints and jumps", "Short, all-out efforts with full rest. Do them fresh, not after heavy legs.")}
    ${sw ? row("Hard session", "Not planned yet", "Sport practice you do now still counts: log it as Hard.") : row("Hard session", `${Math.min(w.hard, 1)} of 1`, "One repeated-sprint or game session a week. Sport practice counts as this session: log it as Hard.")}
    ${row("Heavy lower body", `${Math.min(w.legs, 2)} of 2`, "Two heavy lower-body lifting sessions a week.")}
    ${row("Cardio sessions", `${Math.min(w.n20, 2)} of 2`, "At least 2 sessions of 20 min a week.")}
    ${row("Sport test", "Optional", "Use the same test each time, for example a sprint time or a jump height.")}</div>
    <p class="hint">Planning numbers from the Conditioning research. The app never stops you doing more.</p></section>`;
  if (!settings.mstart) { settings.mstart = isoDay(today0()); saveSettings(); }   // the reach-test clock starts the first time this card shows
  const wk = Math.max(0, Math.floor(Math.round((today0() - new Date(settings.mstart + "T00:00:00")) / dayMs) / 7)), testIn = 4 - (wk % 4);
  const two = (CPLAN[cardioGoal()] || {}).n;   // goals have no order (Kyle 19 Dec): the plan that shows below, whichever goal was picked first
  return `<section class="card cpl"><div class="cl-row"><span class="nutlabel">Your mobility plan</span><span class="cpl-goal">Mobility · this week</span></div>
    <div class="cplrows">${row("Every lift", "Full range", "Go as deep as you can control, on every rep.")}
    ${row("Long-position lifts", "5 a week", "Lifts that load the muscle when it is stretched, for example deep squats, Romanian deadlifts, incline curls and fly movements.")}
    ${row("Holds", "10 min a week", "For each tight area, in holds of 30 to 60 s.")}
    ${row("Reach test", testIn === 4 ? "This week" : `In ${testIn} week${testIn === 1 ? "" : "s"}`, "Every 4 weeks. Measure the same reach the same way each time.")}
    ${u18() ? "" : row("Cardio", two ? `As ${esc(two)}` : "At least 2 × 20 min", two ? "Your other goal sets the cardio plan below." : settings.cardioPlan === false && cardioKeyFor(settings.styles, settings.goals) ? "Your cardio plan is off." : "Pick Get fitter, Better cardio or Health as well for a minutes plan.", ' data-needs="adult"') + row("Cardio sessions", `${Math.min(w.n20, 2)} of 2`, "At least 2 sessions of 20 min a week.", ' data-needs="adult"')}</div>
    <p class="hint">Planning numbers from the Conditioning research. The app never stops you doing more.</p></section>`;
}
function cardioPlanCard() {
  const c = cardioPlan(); if (!c) return "";
  const nf = v => v.toLocaleString("en-GB"), pct = Math.min(100, Math.round(100 * c.cur.min / c.lvl)), steps = (() => { const t0 = today0(), vs = [];
    for (let k = 0; k < 7; k++) { const i = dailyIndexFor(addD(t0, -k)); const v = i >= 0 ? intN(dval(i, "AX")) : null; if (v) vs.push(v); } return vs.length ? Math.round(vs.reduce((a, b) => a + b, 0) / vs.length) : null; })();
  const row = (l, v, s) => `<div class="cpl-row"><span class="cl-lab">${l}</span><span class="cpl-v">${v}${s ? `<small>${s}</small>` : ""}</span></div>`;
  const hardTxt = !c.P.hard ? row("Hard sessions", "Not needed", "Optional: 1 a week if you like it.")
    : c.hardOn ? row("Hard sessions", `${Math.min(c.cur.hard, c.hardN)} of ${c.hardN}`, "48 h apart. Start with 1 min bouts, build to 4 × 4 min.")
    : c.on ? row("Hard sessions", "Not now", "Hold progress is on: no hard session is added.")
    : row("Hard sessions", "Not yet", c.wk <= c.hardFrom ? `They start in week ${c.hardFrom + 1}, once your minutes reach ${c.P.b}.` : `They start once your minutes reach ${c.P.b}.`);
  const nextTxt = c.on && c.lvl < c.P.b ? row("Next week", `${c.lvl} min`, "Hold progress is on: the target stays the same.")
    : c.nextHold && c.lvl < c.P.b ? row("Next week", `${c.lvl} min`, "A hold week: same target, so the body catches up.")
    : c.next > c.lvl ? row("Next week", `${c.lvl} → ${c.next} min`, `You hit the target ${c.hit} of the last 4 weeks.`)
    : c.lvl >= c.P.b ? row("Next week", `${c.lvl} min`, "Target reached. Now it is about holding it.")
    : row("Next week", `${c.lvl} min`, c.slow ? "It can go up once every 4 weeks, after 3 weeks on target." : `It goes up after 3 of 4 weeks on target. You have ${c.hit}.`);
  return `<section class="card cpl" data-needs="cardio"><div class="cl-row"><span class="nutlabel">Your cardio plan</span><span class="cpl-goal">${esc(c.P.n)} · week ${c.wk}</span></div>
    <div class="cpl-big"><b>${c.cur.min}</b><span>of ${c.lvl} min this week</span></div>
    <div class="cpl-bar"><i style="width:${pct}%"></i></div><p class="hint">${c.back ? c.back === 3 ? "Your plan starts again after a long break. " : "Lower target after your break. " + (c.on ? "" : "It goes up again from here. ") : ""}${c.hold ? "Hold week: same target as last week. " : ""}${c.novice ? "Every minute counts, Easy too, while you are new to cardio." : "Moderate and Hard minutes count in full, Easy minutes count half."}</p>
    ${cardioWeek(c)}<div class="cplrows">${hardTxt}${row("Steps", steps ? `${nf(steps)} a day` : "No steps yet", /* SG3 (Kyle 20 Dec): a step goal the person set wins over the research range */ hasStepGoal() ? `Aim for ${nf(+settings.stepGoal)} a day, your own goal (7-day average).` : "Aim for 7,000-8,000 a day (7-day average).")}${nextTxt}
    ${(() => { const lh = legHeavyRecent(); return lh ? row("Legs", `Heavy ${lh}`, `You did a heavy leg session ${lh}. Leave 48 h after it before a long run, a fitness test or an event.`) : ""; })()}
    ${c.testIn != null ? row("Fitness test", c.testIn === 6 ? "This week" : `In ${c.testIn} week${c.testIn === 1 ? "" : "s"}`, "Same session as last time, as hard as you can hold. Write down the workload and compare it with last time.") : ""}</div>
    <p class="hint">Planning numbers from the Conditioning research. The app never stops you doing more.</p></section>`;
}
function progCardioView() {
  if (G_.D.cardio === undefined) { loadCardio(); return `<section class="card"><p class="sub">Loading…</p></section>`; }
  const t0 = today0(), mon = addD(t0, -(((t0.getDay() + 6) % 7))), plan = CPLAN[cardioGoal()], cp = plan ? cardioPlan() : null;
  const W = [...Array(8)].map((_, i) => { const a = addD(mon, -((7 - i) * 7)), ak = isoDay(a), bk = isoDay(addD(a, 7));
    return { a, m: (G_.D.cardio || []).filter(r => r[0] && r[0] >= ak && r[0] < bk).reduce((s, r) => s + (num(r[2]) || 0), 0) }; });
  const top = Math.max(1, cp ? cp.lvl : 0, ...W.map(x => x.m)), g = stepGoal();
  const st = [...Array(7)].map((_, k) => { const i = dailyIndexFor(addD(t0, -(6 - k))); return i >= 0 && i < (G_.D.daily || []).length ? intN(dval(i, "AX")) || 0 : 0; }).filter(v => v), avg = st.length ? Math.round(st.reduce((a, v) => a + v, 0) / st.length) : 0;
  return `${goalPlanCard()}<section class="card"><h2>Cardio minutes</h2><p class="sub">${cp ? `This week <b class="num">${cp.cur.min}</b> of ${cp.lvl} min in your ${esc(plan.n)} plan.` : `This week <b class="num">${W[7].m}</b> min.`}</p>
    <div class="cdwk" role="img" aria-label="Cardio minutes, last 8 weeks: ${W.map(x => x.m).join(", ")}">${W.map((x, i) => `<span class="${i === 7 ? "now" : ""}"><i style="height:${Math.max(3, x.m / top * 100)}%"></i><em>${i === 7 ? "Now" : x.a.getDate() + "/" + (x.a.getMonth() + 1)}</em></span>`).join("")}</div>
    <p class="hint">Each bar is every minute you logged in one week, Monday to Sunday.${cp ? " Your plan's count can halve Easy minutes, so it can be lower." : ""}</p></section>
    <section class="card"><h2>Steps</h2><p class="sub">${avg ? `Average <b class="num">${avg.toLocaleString("en-GB")}</b> a day over the ${st.length} logged day${st.length === 1 ? "" : "s"} of the last 7. Your goal is ${g.toLocaleString("en-GB")}.` : "No steps logged in the last 7 days."}</p><a class="btn alt sm" href="#train">Log cardio or steps on Train</a></section>`;
}
const CD_WORD = { "Stair climber": "stair climbing", Bike: "cycling", Rower: "rowing", Run: "running", Other: "other cardio" }, cdOpen = new Map();
const cdLine = (k, t, ans, body, open, needs) => `<details class="stl cdln" data-cdl="${k}"${needs || ""}${cdOpen.get(k) ?? open ? " open" : ""}><summary><h2>${t}</h2><span>${ans}</span></summary><div class="stlb">${body}</div></details>`;
document.addEventListener("toggle", ev => { const d = ev.target; if (d.matches?.("[data-cdl]") && d.isConnected) cdOpen.set(d.dataset.cdl, d.open); }, true);
function cdSay() {
  const p = document.querySelector(".cdsen"); if (!p) return; const m = minsIn($("cdMin").value), set = (k, t) => { p.querySelector(`[data-cdw=${k}]`).textContent = t; };
  set("m", m > 0 ? m + " min" : "how long?"); set("t", CD_WORD[cdForm.t] || cdForm.t.toLowerCase()); set("e", (CARDIO_E.find(e => e[0] === cdForm.e) || CARDIO_E[0])[1].toLowerCase()); p.querySelector("[data-cdw=m]").classList.toggle("no", !(m > 0));
}
const cdPan = k => document.querySelectorAll("[data-cdw]").forEach(b => { const on = b.dataset.cdw === k; b.setAttribute("aria-expanded", on); $("cdp-" + b.dataset.cdw).hidden = !on; });
document.addEventListener("input", ev => { if (ev.target.id === "cdMin") cdSay(); });
function viewCardio() {
  if (G_.D.cardio === undefined) { loadCardio(); return `<section class="card"><p class="sub">Loading…</p></section>`; }
  const t0 = today0(), ti = dailyIndexFor(t0), g = stepGoal(), nf = v => v.toLocaleString("en-GB");
  const days = [...Array(7)].map((_, k) => { const dt = addD(t0, -(6 - k)), i = dailyIndexFor(dt); return { dt, iso: isoDay(dt), v: i >= 0 && i < (G_.D.daily || []).length ? intN(dval(i, "AX")) || 0 : 0 }; });
  const logged = days.filter(d => d.v), avg = logged.length ? Math.round(logged.reduce((a, d) => a + d.v, 0) / logged.length) : 0, td = days[6].v;
  const mon = addD(t0, -(((t0.getDay() + 6) % 7))), monK = isoDay(mon);
  const wk = (G_.D.cardio || []).map((r, k) => ({ r, k })).filter(({ r }) => r[0] && r[0] >= monK).sort((a, b) => b.r[0].localeCompare(a.r[0]));
  const mins = e => wk.filter(({ r }) => r[3] === e).reduce((a, { r }) => a + (num(r[2]) || 0), 0), tot = mins("easy") + mins("mod") + mins("hard");
  const eff = v => (CARDIO_E.find(e => e[0] === v) || [, v])[1], dn = dt => ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][dt.getDay()];
  const stepsVal = ti >= 0 && ti < (G_.D.daily || []).length ? esc(String(dval(ti, "AX"))) : "";
  const list = wk.length ? `<div class="plist cl-list">${wk.map(({ r, k }) => `<div class="cditem"><span><b>${esc(r[1])} · ${esc(r[2])} min</b><span class="sub">${esc(fmtDate(new Date(r[0] + "T00:00")))} · ${r[6] ? esc(String(r[6]).slice(0, 5)) + " · " : ""}${esc(eff(r[3]))}${r[7] ? " · " + esc(r[7]) : ""}${r[5] ? " · " + esc(r[5]) + " bpm" : ""}${r[8] ? " · " + esc(r[8]) : ""}${r[4] ? " · " + esc(r[4]) : ""}</span></span><button type="button" class="iconbtn" data-cddel="${(cdShown[k] = cdKey(r), k)}" aria-label="Delete">✕</button></div>`).join("")}</div>` : `<p class="sub">No cardio logged since Monday.</p>`;
  const note = cardioNote() ? `<p class="sub" id="cdnote">${esc(cardioNote())}</p>` : "";
  const effSeg = `<div class="cl-seg" data-cd="e">${CARDIO_E.map(([v, l, d]) => `<button type="button" data-v="${v}" class="${cdForm.e === v ? "on" : ""}">${l}<small>${d}</small></button>`).join("")}</div>`;
  const stepForm = `<div class="cl-g3"><label class="cl-f"><span class="cl-lab">Today</span><input id="cdSteps" inputmode="numeric" class="cl-in" value="${stepsVal}" placeholder="0"></label><label class="cl-f"><span class="cl-lab">Daily goal</span><input id="cdGoal" inputmode="numeric" class="cl-in" value="${g}"></label><button type="button" class="btn" data-act="cdsteps" style="height:48px">Save</button></div>`;
  const save = `<button type="button" class="btn full" data-act="cdsave" style="margin-top:12px">Save session</button><p class="hint" id="cdmsg"></p>`;
  const byDay = iso => (G_.D.cardio || []).filter(r => r[0] === iso).reduce((a, r) => a + (num(r[2]) || 0), 0);
  const teen = `<section class="card" id="cdTeen" data-needs="!adult"><h2>Your cardio log</h2><p class="sub">Do the sports and activities you enjoy, and log them here. The app sets no cardio plan, fitness test or score before you are 18.</p></section>`,
    tiles = `<div class="cl-tiles" data-cd="t">${CARDIO_T.map(t => `<button type="button" data-v="${esc(t)}" class="${cdForm.t === t ? "on" : ""}">${esc(t)}</button>`).join("")}</div>`,
    minH = `<div class="cl-pre">${[15, 20, 30, 45, 60].map(v => `<button type="button" data-cdmin="${v}">${v}</button>`).join("")}<input id="cdMin" inputmode="numeric" class="cl-in" placeholder="other"></div>`,
    talk = `<p class="hint mo-talk" id="cdTalk" aria-live="polite">${MO_TALK[cdForm.e] || ""}</p>${legHeavyRecent() === "yesterday" ? `<p class="hint" id="cdLegHard"${cdForm.e === "hard" ? "" : " hidden"}>You did a heavy leg session yesterday. Sprints and hard bouts may be slower today.${u18() ? "" : " Do not use today for a fitness test."}</p>` : ""}`,
    det = `<details class="more"><summary>Time, workload and details</summary><label class="cl-f" style="margin-top:4px"><span class="cl-lab">Time of the session</span><input id="cdTime" type="time" class="cl-in" value="${hhmm(new Date())}"></label><div class="cl-g2" style="margin-top:8px"><label class="cl-f"><span class="cl-lab">Avg heart rate</span><input id="cdHr" inputmode="numeric" class="cl-in" placeholder="–"></label><label class="cl-f"><span class="cl-lab">Details</span><input id="cdDet" type="text" class="cl-in t" maxlength="80" placeholder="optional" style="height:48px"></label></div>
        <div class="cl-g2"><label class="cl-f"><span class="cl-lab">Workload</span><input id="cdWork" inputmode="decimal" class="cl-in" placeholder="–"></label><label class="cl-f"><span class="cl-lab">Unit</span><select id="cdWorkU" class="cl-in t" style="height:48px">${CARDIO_WU.map(u => `<option>${u}</option>`).join("")}</select></label></div>
        <p class="hint" style="margin-top:6px">Watts, speed or machine level. The same machine and unit each time shows your progress.</p>
        <label class="calchk"><input type="checkbox" id="cdHot"> Hot day or hot room: keep this session out of comparisons</label>
        <label class="calchk" id="cdLegsRow"${cdForm.t === "Other" ? "" : " hidden"}><input type="checkbox" id="cdLegs"> Legs worked hard</label></details>`,
    week = `<div class="cl-week">${days.map((d, k) => `<button type="button" data-cdpick="${d.iso}" aria-pressed="${G_.cdPick === d.iso}" class="${k === 6 ? "now" : ""} ${G_.cdPick === d.iso ? "sel" : ""}" ><b>${dn(d.dt)}</b><span class="vh"> ${esc(fmtDate(d.dt))}: ${nf(d.v)} steps. </span><span class="col" aria-hidden="true">${d.v > g ? `<u>${d.v >= 2 * g ? Math.floor(d.v / g) + "×" : "▲"}</u>` : ""}<i class="${d.v >= g ? "hit" : ""}" style="height:${d.v ? Math.max(4, Math.min(100, 100 * d.v / g)) : 0}%"></i></span><small>${d.v ? (d.v / 1000).toFixed(1) + "k" : "–"}</small><em class="${byDay(d.iso) ? "c" : ""}">${byDay(d.iso) || ""}</em></button>`).join("")}</div>
      ${(() => { const d = days.find(z => z.iso === G_.cdPick); if (!d) return `<p class="hint cl-tip">${tapWord(1)} a day for its numbers. Bars stop at your goal; ▲ = over it, 2× = double.</p>`;
        const cs = (G_.D.cardio || []).filter(r => r[0] === d.iso);
        return `<div class="cl-day"><b>${esc(fmtDate(d.dt))}</b><span>${d.v ? `${nf(d.v)} steps · ${Math.round(100 * d.v / g)}% of your ${nf(g)} goal` : "No steps logged"}</span><span>${cs.length ? cs.map(r => `${esc(r[1])} ${esc(r[2])} min, ${esc(eff(r[3]))}`).join(" · ") : "No cardio"}</span></div>`; })()}`,
    kpis = `<div class="kpis"><div class="kpi"><div class="v">${nf(td)}</div><div class="l">Steps today</div></div><div class="kpi"><div class="v">${nf(avg)}</div><div class="l">7-day average</div></div><div class="kpi"><div class="v">${tot}${(cardioPlan() || {}).lvl ? `<small>/${cardioPlan().lvl}</small>` : u18() || settings.cardioPlan === false || (settings.goals || []).some(g => g === "sport" || g === "mobility") ? "" : "<small>/150</small>"}</div><div class="l">Cardio min</div></div></div>`;
  if (!document.documentElement.classList.contains("dsk")) {   // US37 (Kyle 24 Dec): on the phone the log is one sentence, then this week, then one line per card. The PC keeps the cards.
    const cp = cardioPlan(), aim = /<small>\/(\d+)/.exec(kpis), gp = goalPlanCard(), bar = (t, v, of, cl) => `<div class="cdb"><b>${t}</b>${of ? `<i class="${cl}"><u style="width:${Math.min(100, Math.round(100 * v / of))}%"></u></i>` : ""}</div>`;
    const word = (k, cl) => `<button type="button" class="${cl}" data-cdw="${k}" aria-expanded="${k === "m"}" aria-controls="cdp-${k}"></button>`, pan = (k, h) => `<div class="cdp" id="cdp-${k}"${k === "m" ? "" : " hidden"}>${h}</div>`;
    Promise.resolve().then(cdSay);
    return `<section class="cdsay"><p class="cdsen">Today I did ${word("m", "wm")} of ${word("t", "wt")} and it felt ${word("e", "we")}</p>
      ${pan("m", minH)}${pan("t", tiles)}${pan("e", effSeg)}${talk}<div class="cdact">${det.replace("Time, workload and details", "Details")}<button type="button" class="btn" data-act="cdsave">Save session</button></div><p class="hint" id="cdmsg"></p></section>
      <section class="cdwks"><div class="cl-lab">This week</div>${bar(`${aim ? (cp ? cp.cur.min : tot) + " of " + aim[1] : tot} min`, cp ? cp.cur.min : tot, aim ? +aim[1] : 0, "")}${bar(`${nf(td)} steps today`, td, g, "st")}${note}</section>
      ${wk.length ? list : '<p class="sub cdnone">No cardio logged since Monday.</p>'}
      ${gp ? cdLine("goal", (settings.goals || []).includes("sport") ? "Sport plan" : "Mobility plan", "this week", gp) : ""}
      ${cp ? cdLine("plan", "Cardio plan", `${esc(cp.P.n)} · week ${cp.wk}`, cardioPlanCard() + `<p class="hint"><button type="button" class="btn alt" data-act="cdplan" data-v="0">Remove the cardio plan</button></p>`, false, ' data-needs="cardio"') : cardioGoal() ? "" : u18() ? cdLine("teen", "Your cardio log", "about", teen, false, ' data-needs="!adult"') : cdLine("plan", "Cardio plan", "none", `<p class="sub">You have no cardio plan. A plan sets your weekly minutes and steps.</p><button type="button" class="btn" data-act="cdplan" data-v="1">Add a cardio plan</button>`, false, ' data-needs="adult !cardio"')}
      ${cdLine("week", "Last 7 days", avg ? `${nf(avg)} steps a day` : "no steps yet", week + kpis, !!G_.cdPick)}
      ${cdLine("steps", "Steps and goal", `${nf(g)} a day`, stepForm)}
      ${G_.ctApi ? G_.ctApi.card() : CT_STUB}`;
  }
  return `${goalPlanCard()}${cardioPlanCard()}${cardioGoal() ? "" : u18() ? teen : `<section class="card" data-needs="adult !cardio"><h2>Cardio plan</h2><p class="sub">You have no cardio plan. A plan sets your weekly minutes and steps.</p><button type="button" class="btn" data-act="cdplan" data-v="1">Add a cardio plan</button></section>`}<section class="card"><h2>Quick log</h2>${tiles}
      <div class="cl-lab" style="margin-top:14px">Minutes</div>${minH}
      <div class="cl-lab" style="margin-top:14px">How hard</div>${effSeg}${talk}
      ${det}${save}</section>${G_.ctApi ? G_.ctApi.card() : CT_STUB}

    <section class="card"><div class="cl-row"><span class="nutlabel">Last 7 days</span><span class="cl-lab">Steps · cardio min</span></div>
      ${week}
      ${kpis}${note}</section>
    <section class="card"><div class="nutlabel">Sessions since Monday</div>${list}<details class="more"><summary>Type in steps or change the goal</summary>${stepForm}</details></section>${cardioGoal() ? `<p class="hint" data-needs="cardio"><button type="button" class="btn alt" data-act="cdplan" data-v="0">Remove the cardio plan</button></p>` : ""}`;
}
// the sessions as the list shows them: a read of the sheet can move the rows before the list is drawn again, and give a number or a time in another form
const cdShown = [], cdKey = r => JSON.stringify(CARDIO_HEAD.map((_, i) => { const t = String(r[i] ?? "").replace(/^'/, "").trim(), m = i === 6 && /^\d\d?:\d\d(?::(\d\d))?(?: ?[ap]m)?$/i.exec(t);
  return m ? [tMin(t) ?? t, +m[1] || 0] : i === 0 && !/\d[ T.]/.test(t) ? +parseDay(t) || t : (i === 2 || i === 5) && /^\d+(\.\d+)?$/.test(t) ? +t : t; }));
async function cdClick(ev) {
  const pm = ev.target.closest("[data-cdmin]"); if (pm) { $("cdMin").value = pm.dataset.cdmin; pm.parentElement.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === pm)); cdSay(); cdPan(""); return; }
  const w = ev.target.closest("[data-cdw]"); if (w) { cdPan(w.getAttribute("aria-expanded") === "true" ? "" : w.dataset.cdw); return; }
  const c = ev.target.closest("[data-cd] button"); if (c) { cdForm[c.parentElement.dataset.cd] = c.dataset.v; if ($("cdLegsRow")) $("cdLegsRow").hidden = cdForm.t !== "Other"; if ($("cdLegHard")) $("cdLegHard").hidden = cdForm.e !== "hard"; c.parentElement.querySelectorAll("button").forEach(z => z.classList.toggle("on", z === c));
    const tk = $("cdTalk"); if (c.parentElement.dataset.cd === "e" && tk && tk.textContent !== MO_TALK[cdForm.e]) { tk.textContent = MO_TALK[cdForm.e]; if (!G_.reduceMotion && tk.animate) tk.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "ease-out" }); }
    cdSay(); cdPan(""); return; }
  const del = ev.target.closest("[data-cddel]");
  if (del) { if (Date.now() - (render.cdDel || 0) < 600) return; render.cdDel = Date.now();   // T21: the next row moves under the finger, so a double tap deleted two sessions
    const L = G_.D.cardio || [], n = +del.dataset.cddel, same = r => r && cdKey(r) === cdShown[n], k = same(L[n]) ? n : L.findIndex(same), r = L[k]; if (!r) return render();
    G_.D.cardio[k] = Array(11).fill(""); ls.set("gl.cache", G_.D); enqueue([{ range: `Cardio!A${k + 2}:K${k + 2}`, values: [G_.D.cardio[k]] }], 0, { q: { cdWas: r } }); render(); return; }
  const b = ev.target.closest("[data-act=cdsteps],[data-act=cdsave]"); if (!b) return;
  if (b.dataset.act === "cdsteps") {
    const gT = $("cdGoal").value.trim(), g = stepsIn(gT), sT = $("cdSteps").value.trim(), sv = sT === "" ? "" : stepsIn(sT);
    if (gT && !(g >= 1000 && g <= 100000)) return quickMsg("Daily goal: type the steps from 1,000 to 100,000.");
    if (sv === null || sv > 150000) return quickMsg("Steps: type a whole number, for example 8500, 8,500 or 8.5k.");   // "8.5k" was saved as 85 steps
    if (g) { settings.stepGoal = g; saveSettings(); }
    const v = String(sv), i = dailyIndexFor(today0());
    if (v !== "" && i >= 0 && i < G_.D.daily.length) { const row = G_.D.daily[i] || (G_.D.daily[i] = []); while (row.length <= colIdx("AX")) row.push(""); row[colIdx("AX")] = v; enqueue([{ range: `Daily!AX${D0 + i}`, values: [[+v]] }]); }
    haptic && haptic("ok"); render(); return;
  }
  const m = minsIn($("cdMin").value), bad = t => { $("cdmsg").textContent = t; }; if (!(m > 0 && m < 600)) cdPan("m"); if (!(m > 0 && m < 600)) return bad("Type the minutes as a whole number, for example 45 or 90.");
  const hrT = $("cdHr").value.trim().slice(0, 20).replace(/ *bpm$/i, ""), hrP = numIn(hrT, true), hr = hrT === "" ? "" : hrP && !hrP.u && hrP.v % 1 === 0 && hrP.v >= 30 && hrP.v <= 230 ? hrP.v : null, det = textSafe(plainText($("cdDet").value));
  if (hr === null) return bad("Average heart rate: type the beats a minute, from 30 to 230, or leave it blank.");   // "-5" was saved and shown as "-5 bpm"
  const wT = $("cdWork").value.trim().slice(0, 20), wm = wT.match(/^(\d+(?:[.,]\d+)?) *([a-z/]*)$/i), wu = wm && wm[2] ? CARDIO_WU.find(u => u.toLowerCase() === wm[2].toLowerCase()) : null, wv = wm && (!wm[2] || wu) ? num(wm[1]) : null;
  if (wu) $("cdWorkU").value = wu; if (wT && !(wv > 0 && wv < 100000)) return bad("Workload: type a number, for example 180 or 7.5, and pick W, km/h or level, or leave it blank.");   // "180 kcal" was saved as 180 W
  const nw = new Date(), at = /^\d{2}:\d{2}$/.test($("cdTime").value) ? $("cdTime").value : hhmm(nw);
  const work = wv > 0 ? wv + " " + $("cdWorkU").value : "";
  const row = [isoDay(today0()), cdForm.t, m, cdForm.e, det, hr, at, work, $("cdHot").checked ? "Hot" : "", cdForm.t === "Other" && $("cdLegs").checked ? "hard" : ""];   // read before the wait: the person can open another page while it saves
  const sid = cvSid(), prac = G_.PRACTICE, fail = t => { b.isConnected ? bad(t) : quickMsg(t); b.disabled = false; b.textContent = "Save session"; }; let v; b.disabled = true; b.textContent = "Saving…";
  try { await cardioTab(); } catch (e) { return fail(errSay(e, "The session was not saved, because the Cardio tab could not be made.")); }
  if (navigator.onLine && token() && !G_.PRACTICE && !CV() && G_.D.cardio) try { v = await Promise.race([getRanges(["Cardio!A2:K1000"]).then(async ([v]) => await readPast(v, "Cardio", "K", 1000) || []), new Promise((_, no) => setTimeout(no, 4000))]); } catch (_) {}   // #358: the row comes from the sheet, so a session another device saved is not overwritten
  if (!G_.D || cvSid() !== sid || (G_.D.sid || sid) !== sid || G_.PRACTICE !== prac) return fail("The session was not saved, because you opened another sheet or practice while it saved. Type it in again.");   // never into the sheet of another person
  if (v) { G_.D.cardio = v; queueOnto(G_.D); }
  G_.D.cardio.push(row); ls.set("gl.cache", G_.D);   // the phone copy has the row at once: a reload with no sheet read would give the next session this row number and write over it
  enqueue([{ range: "Cardio!G1:K1", values: [CARDIO_HEAD.slice(6)] }, { range: `Cardio!A${G_.D.cardio.length + 1}:J${G_.D.cardio.length + 1}`, values: [row] }]);   // G1:K1: older sheets have no header there
  haptic && haptic("ok"); b.isConnected ? render() : $("cdMin") && keepTypedPage(render);   // another page is not drawn again: the person can type there
}
return { cdClick, progCardioView, viewCardio };
};
