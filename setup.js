/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (obApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_SETUP_V = "1.403.1";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_SIZE = (ob, g) => {   // height and weight start near the chosen gender, until the person sets them (phone and PC setup)
  const b = g === "female" ? [164, 65] : g === "male" ? [178, 80] : [171, 72]; if (ob.hAuto) ob.hcm = b[0]; if (ob.wAuto) ob.wkg = b[1]; };
window.GN_SETUP = G_ => {
"use strict";
const { $, AGE_ADULT, AGE_MIN, BW_KG, CFG, CPLAN, GENDERS, GOALS, GYM_R, H_CM, OB, OB_ACT, OB_AUTO, OB_EXP, OB_FOCUS, OB_MUSCLES, OB_WEAR, PB_GROUPS, PRIVACY_AT, SKINS, SPLITS, SPLIT_DAYS, START_OFF, STYLE_CARDIO, STYLE_ICON, WDN3, addD, addGym, ageAt, ageGate, ageNow, applyTheme, audioInit, beep, blankWord, bodySVG, bwNow, cardioKeyFor, cardioNeeded, celebrate, cleanName, cleanTxt, cmToFtIn, dayMs, digest, distM, dobFromAge, enqueue, esc, fmtDate, genderSet, geoOn, getPos, gyms, hCm, hLabel, haptic, hasText, initialsOf, isoDay, isoOf, kgToStLb, loggedSets, ls, maxWeek, num, nutriApply, obFocusList, obGuardHtml, obKeep, obWearTip, obpLoad, obpOn, ownDays7, quickMsg, render, saveSettings, setTodayWeight, settings, sourceSet, splitRecs, styleFromGoals, styleList, styleMain, styleOf, tgt, tgtRow, themeFx, today0, trainOrder, wLabel, ISSUES, KITS, issueKinds } = G_;
/* the setup opens: the app behind it is no Tab stop and no screen reader text, also the parts that it draws later. It stops at the first "off", because the age check can lock the same parts after it */
function obOn(el) {
  el.classList.add("on");
  const mo = new MutationObserver(lock), to = { childList: true, attributeFilter: ["class"] };
  function lock() { const on = el.isConnected && el.classList.contains("on"); ["app", "tabs", "timer", "side", "dtop"].forEach(id => { const e = $(id); if (e) e.inert = on; }); if (!on) mo.disconnect(); }
  mo.observe(document.body, to); mo.observe(el, to); lock();
}
function showOnboarding() {
  const us = /^en-US|^en-LR|^my/i.test(navigator.language || "");
  const g = settings.gender || "";
  const tw = num(G_.D ? tgt("Current bodyweight") : "");
  G_.ob = { step: 0, dir: 1, name: settings.name || "", gender: g, std: settings.std || "",
    hcm: hCm(), hAuto: !hCm(), hu: settings.units?.h || (us ? "ftin" : "cm"),
    wkg: tw, wAuto: !tw, wu: settings.units?.w || (us ? "lb" : "kg"), wTouched: false,
    goals: [...(settings.goals || [])], styles: (settings.styles || []).filter(styleOf), cardio: null, skin: settings.skin || "nut",
    prio: (settings.priority || []).filter(m => OB_MUSCLES.includes(m)).concat(OB_MUSCLES.filter(m => !(settings.priority || []).includes(m))),
    exp: settings.exp || "", days: settings.days || 0, mins: settings.mins || 0, split: settings.split || "",
    act: settings.activity || "", age: Math.max(AGE_MIN, ageNow() || 30), dob: settings.dob || dobFromAge(Math.max(AGE_MIN, ageNow() || 30)), guard: !!settings.ageOk?.guardian, focus: settings.focus || "", wdays: (settings.wdays || []).slice(), start: "",
    kit: "", hurt: "", sore: [],
    wear: settings.source || "", wearOther: settings.sourceName || "" };
  GN_SIZE(G_.ob, g);
  if (!G_.ob.wdays.length && G_.ob.days) G_.ob.wdays = (SPLIT_DAYS[G_.ob.days] || []).slice();
  const draft = ls.get("gl.obDraft");
  if (!ls.get("gl.onboarded")) Object.assign(G_.ob, draft && { hAuto: false, wAuto: false }, draft, { t: 0, building: false });   // a reload mid-setup keeps the answers and the step; a draft from before hAuto may hold a size the person set
  if (G_.ob.start && G_.ob.start < isoDay(today0())) { const n = Array.isArray(G_.ob.wdays) && G_.ob.wdays.length ? obStarts()[0] : null; G_.ob.start = n ? isoDay(n) : ""; }   // U11: setup left half done for weeks: a start day picked then is in the past now
  let el = $("onboard"); if (!el) { el = document.createElement("div"); el.id = "onboard"; el.className = "onboard"; document.body.append(el); }
  el.classList.remove("obpc");
  if (!obpOn() || G_.obpFail) delete G_.ob.pc;   // a draft from the PC setup, reopened on a phone or a narrow window: the phone setup owns the buttons
  if (obpOn() && !G_.obpFail) { obpLoad().then(okPc => { if (!G_.ob) return; if (okPc) { G_.obpApi.obpStart(el, obPicked); requestAnimationFrame(() => obOn(el)); } else { G_.obpFail = true; showOnboarding(); } }); return; }   // PC: the wide setup (D43); if obpc.js cannot load, the phone setup
  el.innerHTML = `<div class="obwrap"><div class="obbar"><button type="button" class="obback" data-ob="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="obprog plates" aria-hidden="true">${OB.slice(1).map(() => "<i><b></b></i>").join("")}</div><div class="obans" id="obChips" aria-hidden="true"></div></div>
    <div class="obdepth" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="obstage" id="obStage"></div>
    <div class="obfoot"><button type="button" class="btn obgo" data-ob="next" id="obGo">Continue</button><button type="button" class="linkbtn obskip" data-ob="skip" id="obSkip">I have used it before</button></div></div>`;
  obShow();
  requestAnimationFrame(() => obOn(el));
}
function obValid() {
  const k = OB[G_.ob.step];
  if (k === "name") return hasText(G_.ob.name);
  if (k === "age") return G_.ob.age >= AGE_MIN && (G_.ob.age >= AGE_ADULT || !!G_.ob.guard);
  if (k === "gender") return !!G_.ob.gender && (["male", "female"].includes(G_.ob.gender) || !!G_.ob.std);
  if (k === "goals") return G_.ob.goals.some(g => !(G_.ob.age < AGE_ADULT && g === "fatloss"));
  if (k === "style") return G_.ob.styles.length > 0;

  if (k === "exp") return !!G_.ob.exp;
  if (k === "sched") return G_.ob.wdays.length > 0 && !!G_.ob.mins;
  if (k === "act") return !!G_.ob.act;
  if (k === "start") return !!G_.ob.start;
  if (k === "split") return !!G_.ob.split;
  if (k === "wear") return !!G_.ob.wear;
  if (k === "kit") return !!G_.ob.kit;
  if (k === "pain") return G_.ob.hurt === "yes" ? G_.ob.sore.length > 0 : !!G_.ob.hurt;
  return true;
}
function obFoot() {
  const k = OB[G_.ob.step], go = $("obGo"), el = $("onboard");
  go.textContent = k === "hello" ? "Let's go" : k === "done" ? (G_.ob.split && G_.ob.split !== "own" ? "Build my plan" : "Start training") : "Continue";
  go.disabled = !obValid();
  go.hidden = OB_AUTO.includes(k);
  $("obSkip").hidden = k !== "hello";
  el.querySelector(".obback").style.visibility = G_.ob.step ? "visible" : "hidden";
  el.querySelectorAll(".obprog i").forEach((p, n) => p.classList.toggle("on", n < G_.ob.step));
  el.querySelector(".obbar").classList.toggle("hide", k === "hello");
  el.style.setProperty("--obs", G_.ob.step); obChips();
}
/* OB19: your answers pile up as small chips under the progress bar. OB26: on the last page they drop into the page.
   OB23: three dim shapes behind the pages move slower than the page (CSS, from --obs). */
/* OB9: the goals you pick stand in a row in pick order; a new one flies up from its tile. */
function obGstack() {
  return G_.ob.goals.length ? G_.ob.goals.map(g => `<span data-g="${g}"><em>✓</em><b>${esc((GOALS.find(x => x[0] === g) || [])[1] || g)}</b></span>`).join("") : "Pick all that fit. They count the same.";
}
/* when many goals are picked, the later ones show only their number (it matches the number on the tile), so every pick stays in view (Kyle 16 Dec) */
/* last setup page: the themes open in a sheet at full size, 3 to a row, with their names */
function obThemeSheet(on) {
  const root = $("onboard"); let sh = root && root.querySelector(".obthsheet"); if (!root) return;
  if (!on) { if (sh) { sh.classList.remove("on"); setTimeout(() => sh.remove(), 300); } return; }
  if (sh) sh.remove();
  root.insertAdjacentHTML("beforeend", `<div class="obthsheet" role="dialog" aria-label="Pick a theme"><div class="obthpanel"><div class="obthhead"><b>Pick a theme</b><button type="button" class="obsmall" data-obthx="1">Done</button></div><div class="themes">${Object.entries(SKINS).map(([s, [n]]) => `<button type="button" class="thtile th-${s} ${G_.ob.skin === s ? "on" : ""}" data-obskin="${s}" aria-label="${n} theme"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span><span class="thname">${n}</span></button>`).join("")}</div><p class="obnote left">You can change it any time in Me › Look and feel.</p></div></div>`);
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
  if (!added || !pill || G_.reduceMotion || !pill.animate) return;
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
  const els = [...pg.querySelectorAll("[data-obtype]")]; if (!els.length || G_.reduceMotion) return;
  let wait = 520;
  els.forEach(el => { const txt = el.textContent, n = txt.length; el.setAttribute("aria-label", txt);
    el.innerHTML = `<i class="tyon"></i><i class="tyoff">${esc(txt)}</i>`; const on = el.firstChild, off = el.lastChild; let k = 0;
    setTimeout(() => { el.classList.add("typing"); const id = setInterval(() => { if (!el.isConnected) return clearInterval(id); k = Math.min(n, k + 2); on.textContent = txt.slice(0, k); off.textContent = txt.slice(k); if (k >= n) { clearInterval(id); el.classList.remove("typing"); } }, 26); }, wait);
    wait += n * 13 + 260; });
}
function obChipList() {
  const at = k => OB.indexOf(k), out = [], add = (k, t) => { if (G_.ob.step > at(k) && t) out.push([k, String(t)]); };
  add("name", G_.ob.name.trim().split(/\s+/)[0]); add("age", G_.ob.age ? G_.ob.age + " y" : "");
  add("height", G_.ob.hu === "ftin" ? (f => f[0] + " ft " + f[1])(cmToFtIn(G_.ob.hcm)) : Math.round(G_.ob.hcm) + " cm");
  add("weight", G_.ob.wu === "lb" ? Math.round(G_.ob.wkg / 0.45359237) + " lb" : G_.ob.wu === "st" ? (v => v[0] + " st " + v[1])(kgToStLb(G_.ob.wkg)) : Math.round(G_.ob.wkg * 10) / 10 + " kg");
  add("goals", G_.ob.goals.length > 1 ? G_.ob.goals.length + " goals" : (GOALS.find(g => g[0] === G_.ob.goals[0]) || [])[1]); add("sched", G_.ob.wdays.length ? G_.ob.wdays.length + " days" : "");
  return out;
}
function obChips() {
  const box = $("obChips"); if (!box) return;
  const k = OB[G_.ob.step], list = k === "hello" ? [] : obChipList(), had = new Set([...box.children].map(c => c.dataset.k));
  // the name chip always stays first and in view: when the row is full, the oldest answers after it fold into one "+N" chip (Kyle 16 Dec)
  const draw = cut => { box.innerHTML = list.map(([c, t], n) => n && n <= cut ? (n === 1 ? `<span data-k="more" class="obmore">+${cut}</span>` : "") : `<span data-k="${c}">${esc(t)}</span>`).join(""); };
  let cut = 0; draw(0); while (box.scrollWidth > box.clientWidth + 1 && cut < list.length - 2) draw(++cut);
  if (G_.reduceMotion) return;
  [...box.children].forEach(c => { if (!had.has(c.dataset.k) && c.animate) c.animate([{ transform: "translateY(46px) scale(.4)", opacity: 0 }, { transform: "translateY(-3px) scale(1.08)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 160, easing: "cubic-bezier(.3,1.2,.5,1)", fill: "backwards" }); });
  if (k === "done" && !box.dataset.fin) { box.dataset.fin = "1";
    [...box.children].forEach((c, n) => c.animate && c.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${(box.clientWidth / 2 - c.offsetLeft - c.offsetWidth / 2).toFixed(0)}px,120px) scale(.5)`, opacity: 0 }], { duration: 520, delay: 250 + n * 80, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }));
    const pg = document.querySelector("#obStage .obpage:not(.out-f):not(.out-b)"); const d = 250 + box.children.length * 80 + 300;
    if (pg && pg.animate) setTimeout(() => { haptic("ok"); pg.animate([{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.3,.5,1)" }); }, d);
  } else if (k !== "done") delete box.dataset.fin;
}
const obInitials = n => initialsOf(n, "?");
// body map preview for a gender answer (male and female maps; everyone else the neutral one)
function obFig(g) { const f = settings.figure; settings.figure = g === "female" ? "f" : g === "male" ? "m" : "n"; const svg = bodySVG(null, { front: true, nohit: true }); settings.figure = f; return svg; }
// a name in a headline is shown at full size on one line, or the headline is used without it (never cut, never tiny)
function obFit(root) {
  root.querySelectorAll("h1[data-alt]").forEach(h => { const el = h.querySelector(".obnm"); if (el && el.scrollWidth > el.clientWidth + 1) h.innerHTML = h.dataset.alt; });
  const i = root.querySelector("#obName"); if (i) obNameSize(i);
}
// the next dates on their training days, for "When do you want to start?"
function obStarts() {
  const out = [], t = today0(); for (let d = 0; d < 21 && out.length < 5; d++) { const x = addD(t, d); if (G_.ob.wdays.includes((x.getDay() + 6) % 7)) out.push(x); }
  return out;
}
// a tap on a number switches days on: say which, or people "pick" them again and switch them off. "" once a day is their own choice
const obPicked = () => { const d = G_.ob.wdays.map(n => WDN3[n]); return G_.ob.picked ? `We picked ${d.length > 1 ? d.slice(0, -1).join(", ") + " and " : ""}${d[d.length - 1]}. ` : ""; };
const obDaysTxt = () => obPicked() ? obPicked() + "Tap a day to change it." : "Then tap the days you can train.";
const obSchedTxt = () => { const n = G_.ob.wdays.length; if (!n) return "Tap your days"; const h = n * (G_.ob.mins || 0) / 60; return `<b>${n}</b> day${n > 1 ? "s" : ""}${G_.ob.mins ? ` · <b>${h % 1 ? h.toFixed(1) : h}</b> h a week` : ""}`; };
const obNameSize = i => { i.style.fontSize = Math.max(18, Math.min(32, Math.round(32 * 13 / Math.max(13, i.value.length)))) + "px"; };
const obRankRows = () => G_.ob.prio.map((m, n) => `${n === 3 ? '<li class="obcut" aria-hidden="true"><span>The rest</span></li>' : ""}<li class="obrk ${n < 3 ? "top" : ""}" data-m="${m}"><em>${n + 1}</em><b>${m}</b><button type="button" class="rh" aria-label="Move ${m}. Use the arrow keys" data-rh="${m}"><svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button></li>`).join("");
/* drag to rank: the handle follows the finger, the other rows slide out of the way, a tick on each new position */
function rankInit(root) {
  const list = root.querySelector("#obRank"); if (!list) return;
  const redraw = () => { list.innerHTML = obRankRows(); };
  list.addEventListener("keydown", e => { const h = e.target.closest(".rh"); if (!h || !["ArrowUp", "ArrowDown"].includes(e.key)) return; e.preventDefault();
    const m = h.dataset.rh, a = G_.ob.prio.indexOf(m), b = Math.max(0, Math.min(G_.ob.prio.length - 1, a + (e.key === "ArrowUp" ? -1 : 1))); if (a === b) return;
    G_.ob.prio.splice(a, 1); G_.ob.prio.splice(b, 0, m); haptic("tick"); redraw(); list.querySelector(`[data-rh="${m}"]`).focus(); });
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
      const m = G_.ob.prio.splice(from, 1)[0]; G_.ob.prio.splice(to, 0, m); redraw(); const nr = list.querySelector(`[data-m="${m}"]`); if (nr) { nr.classList.add("tapped"); } };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
  });
}
const st = (n, html, cls = "") => `<div class="st ${cls}" style="--i:${n}">${html}</div>`;
/* The cardio page of setup (Kyle 19 Dec 19:16): a cardio style gets its plan; cardio goals get the plan as an offer that is not
   required; other goals are told they do not need cardio, with the step rule for their goal (Conditioning 23.2, 12.15). */
const obCardioKey = () => cardioKeyFor(G_.ob.styles, G_.ob.goals, true);
function obCardioPage() {
  if (G_.ob.age < AGE_ADULT) return `${st(0, `<h1>Cardio</h1>`)}${st(1, `<p class="oblead">Do the sports and activities you enjoy. You can log them in the app.</p>`)}${st(2, `<p class="obnote left">The app sets no cardio plan, fitness test or score before you are 18.</p>`)}`;
  const P = CPLAN[obCardioKey()], style = G_.ob.styles.some(s => STYLE_CARDIO[s]), goal = cardioNeeded(G_.ob.goals, []), on = style || (G_.ob.cardio ?? goal);
  const row = (l, v, d) => `<div class="obcrow"><span>${l}</span><b>${v}</b><small>${d}</small></div>`;
  const plan = `<div class="obcplan">${row("Cardio a week", `${P.a} min, building to ${P.b}`, "Easy or Moderate. Moderate: you can talk, but only in short sentences.")}
    ${P.hard ? row("Hard sessions", `${P.hard} a week`, "For example 4 × 4 min hard with 3 min easy between. They start once the minutes are in place.") : ""}
    ${row("Daily steps", "Build to 7,000-8,000", "Start from the steps your phone counts now. Add 1,000 a day every 2 weeks.")}
    ${P.test ? row("Fitness test", "Every 6 weeks", "The same session each time, as hard as you can hold.") : ""}</div>`;
  const pick = (a, b) => `<div class="oblist" data-obcd="1"><button type="button" class="obopt ${on ? "on" : ""}" data-v="1">${a}<i></i></button><button type="button" class="obopt ${on ? "" : "on"}" data-v="0">${b}<i></i></button></div>`;
  if (style) return `${st(0, `<h1>Your cardio plan</h1>`)}${st(1, `<p class="oblead">${esc((styleOf(G_.ob.styles.find(s => STYLE_CARDIO[s])) || [])[1] || "Cardio")} comes with a cardio plan. Hold the Train tab to switch to Cardio.</p>`)}${st(2, plan)}
    ${st(3, `<p class="obnote left">Planning numbers from the Conditioning research. The app never stops you doing more.</p>`)}`;
  if (goal) return `${st(0, `<h1>Add the cardio for your goals?</h1>`)}${st(1, `<p class="oblead">It is not required. Your goals work best with it.</p>`)}${st(2, plan)}${st(3, pick("Add the cardio plan", "Not now"))}
    ${st(4, `<p class="obnote left">You can add or remove it later in Plan › Cardio.</p>`)}`;
  return `${st(0, `<h1>Cardio</h1>`)}${st(1, `<p class="oblead">Your goals do not need cardio.</p>`)}
    ${st(2, `<div class="obcplan">${row("Cardio", "Not needed", "Cardio up to 150 min a week shows no cost to muscle size, so add it if you enjoy it.")}${row("Daily steps", "Keep your usual", "If you walk less than 5,000 steps a day, add 1,000 every 2 weeks until you reach 7,000. 1,000 steps take about 10 minutes.")}</div>`)}
    ${st(3, pick("Add cardio anyway", "No cardio for now"))}${st(4, `<p class="obnote left">You can add a cardio plan later in Plan › Cardio.</p>`)}`;
}
function obPage() {
  const k = OB[G_.ob.step], nm = esc(G_.ob.name.trim().split(/\s+/)[0] || "");
  if (k === "hello") return `<div class="blocks" aria-hidden="true"><i style="right:-40px;top:4%;width:110px;height:150px;background:#FF5A1F"></i><i style="right:52px;top:calc(4% + 104px);width:36px;height:36px;background:#19D3DA"></i><i style="left:-24px;bottom:10%;width:70px;height:120px;background:#FF5A1F;opacity:.9"></i><i style="left:38px;bottom:5%;width:28px;height:28px;background:#FF2E7E"></i></div><div class="obhello">${st(0, `<img src="icons/mark.svg" class="obmark" alt="Gym Nut"><i class="obring" aria-hidden="true"></i>`)}
    ${st(1, `<div class="wordmark obwm" role="img" aria-label="Gym Nut Training"><span class="obwl" aria-hidden="true">Gym Nut</span> <span class="obwr" aria-hidden="true">Training</span><i class="obul" aria-hidden="true"></i></div>`)}
    ${st(2, `<p class="oblead">The app tells you what to lift next.</p>`)}</div>`;
  if (k === "name") return `${st(0, `<h1>What should we call you?</h1>`)}${st(1, `<div class="obava" id="obAva" aria-hidden="true"><span>${esc(obInitials(G_.ob.name))}</span></div>`)}
    ${st(2, `<input id="obName" class="obbig" type="text" maxlength="60" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" value="${esc(G_.ob.name)}" aria-label="Your name">`)}
    ${st(3, `<p class="obnote">Your coach uses it. Nobody else sees it.</p>`)}`;
  if (k === "gender") return `${st(0, `<h1 data-alt="Nice to meet you.">${nm ? `Nice to meet you,<span class="obnm">${nm}.</span>` : "About you"}</h1>`)}${st(1, `<p class="oblead">How do you describe yourself?</p>`)}
    ${st(2, `<div class="obgrow"><div class="oblist" data-obg="1">${GENDERS.map(([v, l]) => `<button type="button" class="obopt ${G_.ob.gender === v ? "on" : ""}" data-v="${v}">${l}<i></i></button>`).join("")}</div><div class="obgfig" id="obGfig">${obFig(G_.ob.gender)}</div></div>`)}
    ${G_.ob.gender && !["male", "female"].includes(G_.ob.gender) ? st(3, `<div class="obfollow"><p>Strength scores compare you with men's or women's standards. Which fits your body better?</p><div class="obseg" data-obstd="1">${[["m", "Men's"], ["f", "Women's"]].map(([v, l]) => `<button type="button" class="${G_.ob.std === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div></div>`, "pop") : ""}`;
  if (k === "age") { const [y, m, d] = G_.ob.dob.split("-").map(Number), Y = today0().getFullYear();
    return `${st(0, `<h1>When were you born?</h1>`)}${st(1, `<div class="obread num" id="obRead">${G_.ob.age}</div>${wheels([["bd", obRange(1, 31, 1), d, "day"], ["bm", obRange(1, 12, 1), m, "month"], ["by", obRange(Y - 90, Y - AGE_MIN, 1), y, "year"]])}`)}${st(2, `<p class="obnote" id="obYoung" ${G_.ob.age >= AGE_MIN ? "hidden" : ""}>Gym Nut is for people aged 13 and over.</p>` + obGuardHtml())}
    ${st(2, `<p class="obnote">The law sets extra rules for under-18s, and your age is part of your calorie target, so we ask your birth date. Nobody else sees it.</p>`)}`; }
  if (k === "height") return `${st(0, `<h1>How tall are you?</h1>`)}${st(1, `<div class="obseg obunit" data-obu="hu">${[["cm", "cm"], ["ftin", "ft / in"]].map(([v, l]) => `<button type="button" class="${G_.ob.hu === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`)}
    ${st(2, `<div class="obread num" id="obRead">${hLabel(G_.ob.hcm, G_.ob.hu)}</div>${G_.ob.hu === "cm" ? wheels([["hcm", obRange(H_CM[0], H_CM[1], 1), Math.round(G_.ob.hcm), "cm"]]) : (([f, i]) => wheels([["hft", obRange(3, 8, 1), f, "ft"], ["hin", obRange(0, 11, 1), i, "in"]]))(cmToFtIn(G_.ob.hcm))}`)}`;
  if (k === "weight") return `${st(0, `<h1>What do you weigh?</h1>`)}${st(1, `<div class="obseg obunit" data-obu="wu">${[["kg", "kg"], ["lb", "lb"], ["st", "st / lb"]].map(([v, l]) => `<button type="button" class="${G_.ob.wu === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`)}
    ${st(2, `<div class="obread num" id="obRead">${wLabel(G_.ob.wkg, G_.ob.wu)}</div>${G_.ob.wu === "kg" ? wheels([["wkg", obRange(BW_KG[0], BW_KG[1], 0.5), Math.round(G_.ob.wkg * 2) / 2, "kg"]]) : G_.ob.wu === "lb" ? wheels([["wlb", obRange(56, 771, 1), Math.round(G_.ob.wkg / 0.45359237), "lb"]]) : (([s, l]) => wheels([["wst", obRange(4, 55, 1), s, "st"], ["wsl", obRange(0, 13, 1), l, "lb"]]))(kgToStLb(G_.ob.wkg))}`)}
    ${st(3, `<p class="obnote">It sets your strength score and food targets. Log it each morning to see the trend.</p>`)}`;
  if (k === "act") return `${st(0, `<h1>How active are you outside the gym?</h1>`)}${st(1, `<p class="oblead">Your work and walking are part of your calorie target.</p>`)}
    ${st(2, `<div class="oblist" data-obact="1">${OB_ACT.map(([v, l, d]) => `<button type="button" class="obopt two ${G_.ob.act === v ? "on" : ""}" data-v="${v}"><span>${l}<small>${d}</small></span><i></i></button>`).join("")}</div>`)}`;
  if (k === "style") { if (!G_.ob.styles.length || G_.ob.styAuto) { G_.ob.styles = [styleFromGoals(G_.ob.goals, G_.ob.age < AGE_ADULT)]; G_.ob.styAuto = true; }
    return `${st(0, `<h1>How do you like to train?</h1>`)}${st(1, `<p class="oblead">Pick 1 or 2. Your main pick sets your plan. To add another later, hold Train in the bottom bar.</p>`)}
    ${st(2, `<div class="obstyles">${styleList(G_.ob.age < AGE_ADULT).map(([v, l, , d]) => { const n = G_.ob.styles.indexOf(v); return `<button type="button" class="obsty sty-${v} ${n >= 0 ? "on" : ""}" data-sty="${v}" aria-pressed="${n >= 0}"><i class="stband"></i><i class="stic">${STYLE_ICON[v]}</i><span><b>${l}</b><small>${d}</small></span><em>${n === 0 ? "Main" : n === 1 ? "Second" : ""}</em></button>`; }).join("")}</div>`)}
    ${st(3, `<p class="obnote left">Mobility is not a style of its own: on average, full-range lifting improves range of motion as much as stretching does. Pick the Mobility goal to add short holds.</p>`)}`; }
  if (k === "cardio") return obCardioPage();
  if (k === "focus") return `${st(0, `<h1>What do you want most?</h1>`)}${st(1, `<p class="oblead">It sets your muscle order. Fine-tune it next.</p>`)}
    ${st(2, `<div class="oblist" data-obfocus="1">${obFocusList().map(([v, l, d], n) => `<button type="button" class="obopt two tall ${G_.ob.focus === v ? "on" : ""}" data-v="${v}">${n === 0 ? `<em>Suggested</em>` : ""}<span>${l}<small>${d}</small></span><i></i></button>`).join("")}
      <button type="button" class="obopt ${G_.ob.focus === "own" ? "on" : ""}" data-v="own">I will rank them myself<i></i></button></div>`)}`;
  if (k === "goals") return `${st(0, `<h1>What are you training for?</h1>`)}${st(1, `<p class="oblead obgstack" id="obGstack">${obGstack()}</p>`)}
    ${st(2, `<div class="obgoals">${GOALS.filter(g => !(G_.ob.age < AGE_ADULT && g[0] === "fatloss")).map(([v, l, d, ic]) => { const n = G_.ob.goals.indexOf(v); return `<button type="button" class="obgoal ${n >= 0 ? "on" : ""}" data-goal="${v}" aria-pressed="${n >= 0}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><b>${l}</b><span>${d}</span><em>${n >= 0 ? "✓" : ""}</em></button>`; }).join("")}</div>`)}`;
  if (k === "prio") return `${st(0, `<h1>Your muscle order</h1>`)}${st(1, `<p class="oblead">Drag to reorder. Top 3 get the most work.</p>`)}
    ${st(2, `<ol class="obrank" id="obRank">${obRankRows()}</ol>`)}`;
  if (k === "exp") return `${st(0, `<h1>How long have you been lifting?</h1>`)}${st(1, `<p class="oblead">Count the time you trained regularly.</p>`)}
    ${st(2, `<div class="oblist obstairs" data-obexp="1"><b class="obhop" aria-hidden="true" style="--at:${Math.max(0, OB_EXP.findIndex(e => e[0] === G_.ob.exp))}" ${G_.ob.exp ? "" : "hidden"}></b>${OB_EXP.map(([v, l, , d], n) => `<button type="button" style="--n:${n}" class="obopt two ${G_.ob.exp === v ? "on" : ""}" data-v="${v}"><span>${l}<small>${d}</small></span><i></i></button>`).join("")}</div>`)}`;
  if (k === "sched") return `${st(0, `<h1>How often can you train?</h1>`)}${st(1, `<p class="oblead">Count only the days you can train every week.</p>`)}
    ${st(2, `<div class="obnums n7" data-obn="days">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" class="${G_.ob.wdays.length === d ? "on" : ""}" data-v="${d}"><b>${d}</b></button>`).join("")}</div>
      <p class="obnote left" id="obDays">${obDaysTxt()}</p><div class="obweek tap" data-obwd="1">${WDN3.map((l, n) => `<button type="button" class="${G_.ob.wdays.includes(n) ? "on" : ""}" style="--n:${n}" data-v="${n}" aria-pressed="${G_.ob.wdays.includes(n)}" aria-label="${l}">${l.slice(0, 2)}</button>`).join("")}</div>`)}
    ${st(3, `<h3 class="obh3">Time per session</h3><div class="obseg" data-obn="mins">${[[45, "45 min"], [60, "1 h"], [75, "1 h 15"], [90, "1 h 30+"]].map(([v, l]) => `<button type="button" class="${G_.ob.mins === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>`)}${st(4, `<div class="obsched" id="obSched">${obSchedTxt()}</div>`)}`;
  if (k === "split") {
    const recs = splitRecs(G_.ob.age < AGE_ADULT ? "start" : G_.ob.exp, G_.ob.wdays.length, G_.ob.mins, G_.ob.prio);
    if (!G_.ob.split || (G_.ob.split !== "own" && !recs.some(r => r[0] === G_.ob.split))) G_.ob.split = recs[0][0];
    const strip = id => { const use = G_.ob.wdays.slice(0, SPLITS[id].days); return `<div class="obstrip">${"MTWTFSS".split("").map((l, n) => { const at = use.indexOf(n); return `<i class="${at >= 0 ? "on" : ""}"><small>${l}</small>${at >= 0 ? SPLITS[id].code[at] : ""}</i>`; }).join("")}</div>`; };
    return `${st(0, `<h1>Plans that fit you</h1>`)}${st(1, `<p class="oblead">These fit your goals and week. Pick one.</p>`)}
    ${recs.map(([id, note], n) => st(2 + n, `<button type="button" class="obsplit ${G_.ob.split === id ? "on" : ""}" data-split="${id}">${n === 0 ? `<em>Best fit</em>` : ""}<b>${SPLITS[id].name}</b>${strip(id)}<span>${esc(note || SPLITS[id].why)}</span></button>`)).join("")}
    ${st(5, `<button type="button" class="obsplit own ${G_.ob.split === "own" ? "on" : ""}" data-split="own"><b>I have my own plan</b><span>Build it yourself in Plan, or bring it in from your spreadsheet.${ownDays7(G_.ob.wdays.length)}</span></button>`)}`;
  }
  // the plan that setup builds needs both answers; nothing is picked beforehand
  if (k === "kit") return `${st(0, `<h1>What can you train with?</h1>`)}${st(1, `<p class="oblead">Your plan uses only lifts that you can do with it.</p>`)}
    ${st(2, `<div class="oblist" data-obkit="1">${Object.entries(KITS).map(([v, l]) => `<button type="button" class="obopt ${G_.ob.kit === v ? "on" : ""}" data-v="${v}"><span>${l}</span><i></i></button>`).join("")}</div>`)}`;
  if (k === "pain") return `${st(0, `<h1>Does anything hurt when you train?</h1>`)}${st(1, `<p class="oblead">Your plan leaves out lifts that load a sore place. The answer stays in your own Google Sheet.</p>`)}
    ${st(2, `<div class="oblist" data-obhurt="1">${OB_HURT.map(([v, l]) => `<button type="button" class="obopt ${G_.ob.hurt === v ? "on" : ""}" data-v="${v}" aria-pressed="${G_.ob.hurt === v}"><span>${l}</span><i></i></button>`).join("")}</div>`)}
    ${G_.ob.hurt === "yes" ? st(3, `<p class="obnote left">Where? Tap each place.</p><div class="chips" data-obsore="1">${ISSUES.map(([v, l]) => `<button type="button" class="${G_.ob.sore.includes(v) ? "on" : ""}" data-v="${v}" aria-pressed="${G_.ob.sore.includes(v)}">${l}</button>`).join("")}</div>`) : ""}`;
  if (k === "start") {
    const ds = obStarts(), t = today0(), lbl = d => { const n = Math.round((d - t) / dayMs); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "long" }); };
    return `${st(0, `<h1>When do you want to start?</h1>`)}${st(1, `<p class="oblead">Pick the day of your first session.</p>`)}
    ${st(2, `<div class="oblist" data-obstart="1">${ds.map(d => `<button type="button" class="obopt two ${G_.ob.start === isoDay(d) ? "on" : ""}" data-v="${isoDay(d)}"><span>${lbl(d)}<small>${d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</small></span><i></i></button>`).join("")}</div>`)}`;
  }
  if (k === "gym") return `${st(0, `<h1>Where do you train?</h1>`)}${st(1, `<p class="oblead">We'll notice when you're somewhere new, like on holiday, so your plan stays right.</p>`)}
    ${st(2, `<input id="obGym" class="obbig" type="text" maxlength="40" autocapitalize="words" enterkeyhint="next" placeholder="Gym name" value="${esc(G_.ob.gym || "")}" aria-label="Gym name">`)}
    ${st(3, `<div class="obrow"><div><b>Find it for me</b><span>${moGylBusy ? "Looking for your saved gyms near you." : G_.ob.gymList ? moGylSay(G_.ob.gymList) : G_.ob.gymPos ? "Got it. Only this gym's spot is saved, on your phone." : G_.ob.gymPos === null ? "Couldn't find you. The name is enough." : "Uses your location once now, then only while the app is open."}</span></div><button type="button" class="obsmall" data-ob="gymfind">${G_.ob.gymPos ? "✓" : "Find"}</button></div>${moGyl()}`)}
    ${st(4, `<p class="obnote">Optional. Leave it empty to skip.</p>`)}`;
  if (k === "wear") return `${st(0, `<h1>Do you use a wearable?</h1>`)}${st(1, `<p class="oblead">A watch, ring or band that tracks sleep or heart rate. The app then shows only the boxes that fit you.</p>`)}
    ${st(2, `<div class="oblist" data-obwear="1">${OB_WEAR.map(([v, l, d]) => `<button type="button" class="obopt${d ? " two" : ""} ${G_.ob.wear === v ? "on" : ""}" data-v="${v}" aria-pressed="${G_.ob.wear === v}"><span>${l}${d ? `<small>${d}</small>` : ""}</span><i></i></button>`).join("")}</div>`)}
    ${st(3, `<input id="obWearO" class="obbig${G_.ob.wear === "Other" ? "" : " hide"}" type="text" maxlength="30" autocapitalize="words" placeholder="Name of your wearable (optional)" value="${esc(G_.ob.wearOther || "")}" aria-label="Name of your wearable">`)}
    ${st(4, `<p class="obtip${G_.ob.wear ? "" : " hide"}" id="obWearTip" role="status"><b>Tip</b>${esc(obWearTip(G_.ob.wear, G_.ob.wearOther))}</p>`)}`;
  if (k === "why") {
    const how = (ic, t, d) => `<div class="obhow"><svg viewBox="0 0 24 24">${ic}</svg><div><b>${t}</b><span data-obtype>${d}</span></div></div>`;
    return `${st(0, `<h1>How the app<br><span class="hl">coaches you</span></h1>`)}
    ${st(1, how('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', "Today", (G_.ob.age < AGE_ADULT ? "Each morning, log your sleep and how you feel." : "Each morning, log your weight, sleep and how you feel.")))}
    ${st(2, how('<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', "Train", "Every set has a target load from your last session."))}
    ${st(3, how('<path d="M3 20h18M5 16l4-5 4 3 6-8"/>', "Progress", "Each week it says which muscles get more sets, the same, or fewer."))}
    ${st(4, `<p class="obnote">Your data stays in your own Google Sheet.</p>`)}`;
  }
  if (k === "phone") {
    const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const inst = standalone ? ""   // already installed: nothing to do, so no row
      : G_.obInstall ? `<div class="obrow mo-ins"><img class="mo-insic" src="icons/mark.svg" alt=""><div><b>Add to home screen</b><span>It then opens full screen.</span></div><button type="button" class="obsmall" data-ob="install">Add</button></div>`
      : ios ? `<div class="obrow col"><div><b>Add to home screen</b><span>Tap <svg class="ishare" viewBox="0 0 24 24" aria-label="Share"><path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/></svg> then “Add to Home Screen”. It then opens full screen, like an app.</span></div></div>`
      // no install prompt from the browser (yet): say where the menu item is, so the step is never missing (Kyle 16 Dec)
      : `<div class="obrow col"><div><b>Add to home screen</b><span>Open your browser menu (⋮ or ⋯) and tap “Install app” or “Add to Home screen”. It then opens full screen, like an app.</span></div></div>`;
    const tog = (key, l, d) => `<div class="obrow"><div><b>${l}</b><span>${d}</span></div><button type="button" class="obsw ${settings[key] !== false ? "on" : ""}" data-obsw="${key}" role="switch" aria-checked="${settings[key] !== false}" aria-label="${l}"><i></i></button></div>`;
    return `${st(0, `<h1>Set up your phone</h1>`)}${st(1, `<p class="oblead">Change any of it later in Me.</p>`)}
      ${inst ? st(2, inst) : ""}${st(3, tog("sound", "Rest timer sound", "A beep when rest is over."))}${st(4, tog("haptics", "Vibration", "A small buzz when you save a set or pick an answer."))}
      ${st(5, `<div class="obrow"><div><b>Light or dark</b></div><div class="obseg sm" data-obtheme="1">${["auto", "light", "dark"].map(v => `<button type="button" class="${(settings.theme || "auto") === v ? "on" : ""}" data-v="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div></div>`)}`;
  }
  // done: a summary that can be tapped to change, plus what lives in Me
  const gl = G_.ob.goals.map(g => (GOALS.find(x => x[0] === g) || [])[1]).filter(Boolean);
  const row = (to, l, v) => `<button type="button" class="obsum" data-jump="${to}"><span>${l}</span><b>${esc(v)}</b></button>`;
  return `${st(0, `<h1 data-alt="You're set.">${nm ? `You're set,<span class="obnm">${nm}.</span>` : "You're set."}</h1>`)}<div class="obdone">${st(1, `<div class="obfig">${bodySVG(null, { front: true, nohit: true })}</div>`)}<div>
    ${st(2, `<div class="obsums">${row("gender", "You", (GENDERS.find(g => g[0] === G_.ob.gender) || ["", "–"])[1])}${row("age", "Age", G_.ob.age + "")}${row("height", "Height", hLabel(G_.ob.hcm, G_.ob.hu))}${row("weight", "Weight", wLabel(G_.ob.wkg, G_.ob.wu))}${row("goals", "Goals", gl.join(", ") || "–")}${row("prio", "Focus", G_.ob.prio.slice(0, 3).join(", "))}${row("split", "Plan", G_.ob.split === "own" ? "My own" : (SPLITS[G_.ob.split] || {}).name || "–")}${G_.ob.start ? row("start", "Start", new Date(G_.ob.start + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })) : ""}</div>`)}</div></div>
    ${st(3, `<div class="obrow obthrow"><span class="obthsw th-${esc(G_.ob.skin || "nut")}" aria-hidden="true"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span></span><div><b>Theme · <span id="obSkinN">${esc((SKINS[G_.ob.skin] || SKINS.nut || [""])[0])}</span></b><span>Change it any time in Me › Look and feel.</span></div><button type="button" class="obsmall" data-obthemes="1">Change</button></div>`)}
    ${st(4, `<p class="obnote left">Change any answer later in Me (tap the profile icon).</p>`)}`;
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
      items[cur].classList.toggle("on", cur === k);   // a jump of more than 5 items leaves the old one outside the loop below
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
  if (id === "bd" || id === "bm" || id === "by") { const y = g("by"), m = g("bm"), d = Math.min(g("bd"), new Date(y, m, 0).getDate());   // 31 Feb counts as the last day of February
    G_.ob.dob = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; v = ageAt(G_.ob.dob); const yg = $("obYoung"); if (yg) yg.hidden = v >= AGE_MIN; }
  if (id === "age" || id === "bd" || id === "bm" || id === "by") { G_.ob.age = v; const r = $("obRead"); if (r) r.textContent = v; const g = $("obGuard"); if (g) g.hidden = v >= AGE_ADULT; obFoot(); return; }
  if (/^h/.test(id)) G_.ob.hAuto = false; else G_.ob.wAuto = false;
  if (id === "hcm") G_.ob.hcm = v;
  else if (id === "hft" || id === "hin") { const t = Math.max(40, Math.min(98, g("hft") * 12 + g("hin"))); G_.ob.hcm = t * 2.54; obSnap("hft", "hin", t, 12); }   // 3′ 4″ to 8′ 2″ = the 100-250 cm of the cm wheel (H_CM)
  else { G_.ob.wTouched = true;
    if (id === "wkg") G_.ob.wkg = v; else if (id === "wlb") G_.ob.wkg = v * 0.45359237;
    else { const t = Math.max(56, Math.min(771, g("wst") * 14 + g("wsl"))); G_.ob.wkg = t * 0.45359237; obSnap("wst", "wsl", t, 14); } }   // 56 to 771 lb = the 25 to 350 kg of the kg wheel (BW_KG)
  const r = $("obRead"); if (r) r.textContent = OB[G_.ob.step] === "height" ? hLabel(G_.ob.hcm, G_.ob.hu) : wLabel(G_.ob.wkg, G_.ob.wu);
}
function obSnap(a, b, t, n, go = 0) {   // a clamped two-wheel answer (ft/in, st/lb): turn the wheels back to it, so they agree with the readout
  let off = 0; [[a, Math.floor(t / n)], [b, t % n]].forEach(([id, v]) => { const w = $("wh_" + id); if (!w) return; const k = [...w.querySelectorAll(".wi")].findIndex(x => +x.textContent === v); if (k >= 0 && !w.querySelectorAll(".wi")[k].classList.contains("on")) { off = 1; w.scrollTo({ top: k * WH, behavior: go < 2 ? "smooth" : "auto" }); } });
  // a flick that is still settling can stop the smooth turn: look again, and on the last try jump without animation
  clearTimeout(obSnap.t); if (off && go < 2) obSnap.t = setTimeout(() => obSnap(a, b, t, n, go + 1), 450);
}
/* RW97 (RW21, Kyle YES 18 Dec): setup, Where do you train? Find lists the gyms you already saved (a replayed setup), nearest
   first, after short grey rows. The app has no search for gyms it does not know, so a first setup lists nothing. */
let moGylBusy = 0, moGylGo = false;   // saved gyms being looked up: that many grey rows (at most 3); a Find still running
const moGylSay = l => { const k = Math.max(0.1, Math.ceil(Math.max(...l.map(g => g.d)) / 100) / 10); return `${l.length} saved gym${l.length > 1 ? "s" : ""} within ${k} km. Tap ${l.length > 1 ? "one" : "it"} to pick it.`; };
const moGyl = () => { const l = G_.ob && G_.ob.gymList;
  if (moGylBusy) return `<div class="oblist mo-gyl" aria-busy="true">${"<div class=\"obopt two mo-gyls\"></div>".repeat(Math.min(3, moGylBusy))}</div>`;
  if (!l || !l.length) return "";
  return `<div class="oblist mo-gyl" role="list">${l.map((g, k) => `<button type="button" class="obopt two ${g.n === G_.ob.gym ? "on" : ""}" data-ob="gympick" data-v="${k}" role="listitem"><span>${esc(g.n)}<small>${g.d < 1000 ? Math.round(g.d / 10) * 10 + " m" : (g.d / 1000).toFixed(1) + " km"} away</small></span><i></i></button>`).join("")}</div>`; };
function obShow(swap) {
  const stage = $("obStage"); if (!stage) return;
  const old = stage.querySelector(".obpage:not(.out-f):not(.out-b)"), pg = document.createElement("div");
  pg.className = "obpage " + (old ? (G_.ob.dir > 0 ? "in-f" : "in-b") : "in-0") + " ob-" + OB[G_.ob.step];
  pg.innerHTML = obPage(); if (!swap) obWords(pg);
  if (old && swap) { old.replaceWith(pg); pg.classList.remove("in-f", "in-b"); pg.classList.add("same"); }
  else { if (old) { old.classList.add(G_.ob.dir > 0 ? "out-f" : "out-b"); setTimeout(() => old.remove(), G_.ob.dir > 0 ? 380 : 220); } stage.append(pg); stage.scrollTop = 0; }
  obKeep();   // hunt 22 Dec: keep the answers on every page turn, not only when the app goes to the background (a crash or a flat battery lost them)
  wheelInit(pg); rankInit(pg); obFit(pg); if ($("obGstack")) obGfit($("obGstack")); obFoot(); obHop(pg.querySelector(".obstairs")); if (!swap) obType(pg);
  if (OB[G_.ob.step] === "name" && !swap) { const i = $("obName"); i.addEventListener("input", () => { G_.ob.name = i.value; obNameSize(i); const a = $("obAva"), t = esc(obInitials(i.value)); if (a && a.firstChild.textContent !== obInitials(i.value)) { a.innerHTML = `<span>${t}</span>`; a.classList.remove("tapped"); void a.offsetWidth; a.classList.add("tapped"); } obFoot(); }); setTimeout(() => i.focus({ preventScroll: true }), 60); }
}
/* OB25 (lab 2): the install box said yes: the app icon in the install row drops into place with a small bounce.
   NV12 (the row folding out of the icon) is CSS: .mo-ins. Both sit on the real install row (beforeinstallprompt). */
function moInsDrop(ic = document.querySelector(".mo-insic")) {
  if (!ic || G_.reduceMotion || !ic.animate) return;
  return ic.animate([{ transform: "translateY(-48px) rotate(-20deg)", opacity: 0 }, { transform: "translateY(0) scale(1.15,.85)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { duration: 640, easing: "ease-in" }).finished.catch(() => {});
}
/* ME3 (lab 2): switching the weight unit in setup, the number rolls from the old unit to the new one (80 kg -> 176 lb)
   and the label flips. Units are per machine elsewhere in the app, and a machine's unit switch changes no number; this
   is the one switch where the numbers change. st / lb has two numbers, so it only flips. */
function moUnits(el, was) {
  if (!el || G_.reduceMotion || !el.animate) return;
  const to = el.textContent, a = String(was).match(/^([\d.]+) (kg|lb)$/), z = to.match(/^([\d.]+) (kg|lb)$/);
  el.animate([{ transform: "rotateX(80deg)", opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" });
  if (!a || !z) return;
  const v0 = +a[1], v1 = +z[1], t0 = performance.now(), f = v => (z[2] === "lb" ? Math.round(v) : Math.round(v * 2) / 2) + " " + z[2];
  let last = f(v0); el.textContent = last;
  const step = now => { if (el.textContent !== last) return; const k = Math.min(1, (now - t0) / 500), e = 1 - Math.pow(1 - k, 3);
    last = k < 1 ? f(v0 + (v1 - v0) * e) : to; el.textContent = last; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
/* the headline of a setup page rises word by word (motion lab A3) */
function obWords(pg) {
  const h = pg.querySelector("h1"); if (G_.reduceMotion || !h) return;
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
const OB_HURT = [["no", "Nothing hurts"], ["yes", "Yes"], ["skip", "Rather not say"]];
// not asked of a person with their own plan; bodyweight training needs no equipment question
const obSkips = k => (G_.ob.split === "own" && (k === "kit" || k === "pain")) || (k === "kit" && G_.ob.styles[0] === "body");
function obGo(d) {
  if (d > 0 && !obValid()) return;
  if (Date.now() - (G_.ob.t || 0) < 420) return; G_.ob.t = Date.now();   // one page per tap, even when a tap lands mid-transition
  document.activeElement?.blur?.();
  G_.ob.dir = d; G_.ob.step = Math.max(0, Math.min(OB.length - 1, G_.ob.step + d)); while (obSkips(OB[G_.ob.step])) G_.ob.step += d;
  if (G_.ob.age < AGE_ADULT) { G_.ob.goals = G_.ob.goals.filter(g => g !== "fatloss"); G_.ob.styles = (G_.ob.styles || []).filter(s => !STYLE_CARDIO[s]); G_.ob.cardio = null; }   // under 18: no fat-loss goal (Fuel 24A.19), also when the age changes after the goals page
  haptic("tap"); obShow();
  if (d > 0 && !G_.reduceMotion) { const g = $("obGo"); if (g && !g.hidden) { g.classList.remove("ticked"); void g.offsetWidth; g.classList.add("ticked"); setTimeout(() => g.classList.remove("ticked"), 460); } }   // OB22: the button flashes a tick as the page turns
}
/* A2 (1.75.0): the wait at the end of setup. Plates slide onto a bar, one pair per step, each step ticks, then the bar
   lifts and the plan is stamped ready. About 2.4 s; a tap anywhere skips it. */
function planBuildFx(host) {
  if (G_.reduceMotion || !host || !host.animate) return Promise.resolve();
  const steps = ["Reading your goals", "Picking your split", "Choosing your exercises"], P = [[64, "var(--red)"], [50, "var(--blu)"], [36, "var(--grn)"]];
  const o = document.createElement("div"); o.className = "pbuild";
  o.innerHTML = `<div class="pbin"><div class="pbb"><div class="pbbar"></div></div><ul>${steps.map(t => `<li><b></b>${t}</li>`).join("")}</ul><span class="pbstamp">Take a look</span></div>`;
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
  if (G_.ob && G_.ob.building) return;
  if (!quick && G_.ob) { G_.ob.building = true; await planBuildFx($("onboard")); if (!G_.ob) return; }
  if (!quick && !blankWord(G_.ob.gym)) { const gn = cleanTxt(G_.ob.gym), far = (G_.ob.gymList || []).find(x => x.n.toLowerCase() === gn.toLowerCase() && x.d > GYM_R), g = addGym(gn, far ? null : G_.ob.gymPos || null); settings.gymMain = settings.gymMain || g.id; if (G_.ob.gymPos) geoOn(true); saveSettings(); }   // a saved gym picked from afar keeps its own spot
  else if (!quick && OB.includes("gym")) { settings.gymSkip = "2999-12-31"; saveSettings(); }   // SP1: setup already asked; no gym = no second ask on Train (Me › Gyms adds one)
  if (!quick) {
    settings.name = cleanName(G_.ob.name) || settings.name; settings.height = String(Math.round(G_.ob.hcm));
    settings.units = { h: G_.ob.hu, w: G_.ob.wu }; settings.goals = G_.ob.age < AGE_ADULT ? (G_.ob.goals.filter(g => g !== "fatloss").length ? G_.ob.goals.filter(g => g !== "fatloss") : ["fitness"]) : G_.ob.goals;  settings.priority = G_.ob.prio.slice();   // under 18: no fat-loss goal (Fuel 24A.19)
    if (!(G_.ob.styles || []).length) G_.ob.styles = [styleFromGoals(G_.ob.goals, G_.ob.age < AGE_ADULT)];   // an old draft or a skipped page
    settings.styles = G_.ob.styles.filter(styleOf).slice(0, 2); if (G_.ob.styles.some(s => STYLE_CARDIO[s]) || G_.ob.cardio != null) settings.cardioPlan = G_.ob.styles.some(s => STYLE_CARDIO[s]) || G_.ob.cardio; else delete settings.cardioPlan;
    settings.trMode = settings.styles[0] === "power" ? "str" : "lift";   // #288: Strength as the main pick is a lifting plan too, with the SBD card. SP10 (Kyle 20 Dec): setup always makes a lifting plan, so Train opens on it first; Cardio is second (the chip or a hold on Train)
    const dob = G_.ob.dob && ageAt(G_.ob.dob) === G_.ob.age ? G_.ob.dob : dobFromAge(G_.ob.age);
    // #305: a block with logged sets keeps its own days (and food from them); new days wait for the next block
    const keepWk = !!(G_.D && G_.rows.some(loggedSets) && ((settings.wdays || []).length ? G_.ob.wdays.join() !== settings.wdays.join() : G_.ob.wdays.length !== (+settings.days || (trainOrder() || []).length || 3)));
    if (keepWk) settings.wdaysNext = G_.ob.wdays.slice(); else delete settings.wdaysNext;
    Object.assign(settings, { exp: G_.ob.exp, days: keepWk ? settings.days : G_.ob.wdays.length, mins: G_.ob.mins, split: G_.ob.split, activity: G_.ob.act, focus: G_.ob.focus, age: ageAt(dob), dob });
    if (G_.ob.age < AGE_ADULT && settings.ageOk?.band !== "teen") delete settings.calm;   // setup run again with an under-18 age: Hide weight and calories starts On
    settings.ageOk = { band: G_.ob.age >= AGE_ADULT ? "adult" : "teen", guardian: G_.ob.age < AGE_ADULT, at: isoOf(new Date()) };
    // their own week: training days and the first session date. Only for someone with nothing logged yet, so an
    // existing log (the owner's) keeps its Monday-to-Saturday week
    if (G_.ob.start && G_.D && !G_.rows.some(loggedSets)) {
      settings.wdays = G_.ob.wdays.slice(); settings.startDate = G_.ob.start; settings.wdFix = 1;
      const tr = tgtRow("Week 1 start");
      if (tr) { G_.D.targets[tr - 1][1] = G_.ob.start; ls.set("gl.cache", G_.D); digest(); enqueue([{ range: `Targets!B${tr}`, values: [[G_.ob.start]] }]); }
      // the sheet template names Mon..Sat in Program col B, and codeDays() reads col B before their days: put their days there
      const to = trainOrder(), put = [];
      if (to) (G_.D.prog || []).forEach((v, i) => { const c = String(v?.[0] || "").trim(); if (/^D[1-6]$/.test(c)) { v[1] = WDN3[to[c[1] - 1]] || ""; put.push({ range: `Program!B${i + 5}`, values: [[v[1]]] }); } });
      if (put.length) { G_.cdCache = null; ls.set("gl.cache", G_.D); enqueue(put); }
    }
    if (G_.ob.gender) genderSet(G_.ob.gender); if (G_.ob.std && !["male", "female"].includes(G_.ob.gender)) settings.std = G_.ob.std;
    if (settings.nutri == null) settings.nutri = "auto";   // new people: calories and macros follow their answers
  }
  if (!quick && G_.ob.wear) { sourceSet(G_.ob.wear); settings.sourceName = G_.ob.wear === "Other" ? String(G_.ob.wearOther || "").trim().slice(0, 30) : ""; saveSettings(); }   // the setup answer (phone page "wear", PC page "Start and gym")
  if (!settings.source && !ls.get("gl.onboarded")) sourceSet("None");   // new people only: an existing log keeps its fields
  if (!ls.get("gl.onboarded")) settings.sessColFix = 1;   // new people save session times on the right day from the start: nothing to move
  if (!ls.get("gl.onboarded")) { const hs = new Set(settings.hideF || []); START_OFF.forEach(c => hs.add(c)); settings.hideF = [...hs]; }   // NX4 C
  // new people read the privacy page at sign-in and have no earlier coach rules to compare with, so neither shows as "changed" or "new"
  if (!quick && !ls.get("gl.onboarded")) { ls.set("gl.privacySeen", PRIVACY_AT); ls.set("gl.notesSeen", CFG.version || "0");
    if (ls.get("gl.guideNew", 1) && !(G_.D?.log || []).some(r => (r[8] || "") !== "")) ls.set("gl.guideNew", 1); }   // no logged set and no earlier sheet found (0): this person is new, so the page guides open by themselves
  ls.set("gl.onboarded", true); saveSettings(); setTimeout(ageGate, 0);
  const w = quick || !(G_.ob.wTouched || !bwNow()) ? null : Math.round(G_.ob.wkg * 10) / 10,   // the weight on screen is the answer when none is logged yet
    el = $("onboard"), sp = quick ? null : SPLITS[G_.ob.split];
  if (!quick && sp && /yes|no/.test(G_.ob.hurt)) {   // only active pain comes from this answer; a past surgery or a stiff side stays as it was
    const ty = Object.assign({}, settings.issueType), sore = G_.ob.sore || [], keep = (settings.issues || []).filter(k => { const l = issueKinds(k).filter(t => t !== "pain"); if (sore.includes(k)) l.push("pain"); ty[k] = l; return l.length; });
    sore.forEach(k => { if (!keep.includes(k)) { keep.push(k); ty[k] = ["pain"]; } }); settings.issues = keep; settings.issueType = ty; saveSettings(); }
  // a picked split opens Plan › Build, which shows the plan; one tap there puts it in the sheet
  if (sp) { ls.set("gl.pb", Object.assign(ls.get("gl.pb", {}), { style: styleMain(), kit: styleMain() === "body" ? "bw" : KITS[G_.ob.kit] ? G_.ob.kit : ((k => k && k !== "bw" ? k : "full")(ls.get("gl.pb", {}).kit)), exp: (OB_EXP.find(e => e[0] === G_.ob.exp) || [])[2] || "int", days: Math.min(sp.days, 6), lay: G_.ob.split, mins: G_.ob.mins || 60, pri: G_.ob.prio.filter(m => PB_GROUPS[m]).slice(0, 3) })); G_.pb = null; }
  G_.ob = null; ls.del("gl.obDraft"); haptic("ok");
  el.classList.add("bye"); el.classList.remove("on"); setTimeout(() => el.remove(), 450);
  if (w != null) setTodayWeight(w);
  nutriApply();
  if (sp) location.hash = "#plan/build"; else if (!quick && settings.split === "own") location.hash = "#plan/import"; else render();
  if (!quick && settings.wdaysNext) { const n = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0], wn = d => d.map(i => WDN3[i]), mw = maxWeek();
    quickMsg(`Your current block has logged sets, so it keeps ${(trainOrder() || settings.wdays || []).length ? "your days, " + n(wn(trainOrder() || settings.wdays)) : "its days"}${mw ? `, until it ends on ${fmtDate(new Date(G_.start.getFullYear(), G_.start.getMonth(), G_.start.getDate() + mw * 7 - 1))}` : ""}. Your new days, ${n(wn(settings.wdaysNext))}, start with your next block.`, true); }
  if (!quick && !sp) setTimeout(() => celebrate(document.querySelector(".plancard") || $("top"), 36, true), 380);
}
function obClick(b) {
  if (G_.ob.pc != null) return G_.obpApi.obpClick(b);
  const a = b.dataset.ob, pop = () => { b.classList.remove("tapped"); void b.offsetWidth; b.classList.add("tapped"); };
  if (a === "next") { if (OB[G_.ob.step] === "done") return obFinish(); return obGo(1); }
  if (a === "back") return obGo(-1);
  if (a === "skip") return obFinish(true);
  if (a === "guard") { G_.ob.guard = !G_.ob.guard; b.setAttribute("aria-pressed", G_.ob.guard); b.classList.toggle("on", G_.ob.guard); haptic("tap"); return obFoot(); }
  if (a === "gymfind") { if (moGylGo) return; moGylGo = true; b.textContent = "…"; const sv = gyms().filter(g => (g.pts || []).length); moGylBusy = sv.length; G_.ob.gymList = null; b.closest(".obrow").parentElement.querySelector(".mo-gyl")?.remove();
    if (sv.length) { b.closest(".obrow").insertAdjacentHTML("afterend", moGyl()); const t = b.closest(".obrow").querySelector("span"); if (t) t.textContent = "Looking for your saved gyms near you."; }   // RW97: grey rows while the phone looks
    getPos().then(pos => { moGylBusy = 0; moGylGo = false; if (!G_.ob) return; G_.ob.gym = $("obGym") ? $("obGym").value : G_.ob.gym || ""; G_.ob.gymPos = pos;
      G_.ob.gymList = pos && sv.length ? sv.map(g => ({ n: g.name, d: Math.min(...g.pts.map(p => distM(p, pos))) })).sort((x, y) => x.d - y.d) : null;
      if (G_.ob.gymList && !G_.ob.gym.trim() && G_.ob.gymList[0].d <= GYM_R) G_.ob.gym = G_.ob.gymList[0].n;   // the nearest one is picked when the box is empty and you are at it
      obShow(true); if (G_.ob.gymList && !G_.reduceMotion) document.querySelectorAll("#onboard .mo-gyl .obopt").forEach((r, k) => r.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: k * 160, easing: "ease-out", fill: "backwards" })); }); return; }
  if (a === "gympick") { G_.ob.gym = (G_.ob.gymList || [])[+b.dataset.v]?.n || G_.ob.gym; const i = $("obGym"); if (i) i.value = G_.ob.gym; b.parentElement.querySelectorAll(".obopt").forEach(o => o.classList.toggle("on", o === b)); haptic("tap"); return; }
  if (a === "install" && G_.obInstall) { G_.obInstall.prompt(); G_.obInstall.userChoice.then(c => c && c.outcome === "accepted" ? moInsDrop() : 0).finally(() => { G_.obInstall = null; obShow(true); }); return; }
  if (b.closest("[data-obg]")) {
    G_.ob.gender = b.dataset.v; GN_SIZE(G_.ob, b.dataset.v); haptic("tap");
    if (["male", "female"].includes(G_.ob.gender)) { G_.ob.std = G_.ob.gender === "male" ? "m" : "f"; const gf = $("obGfig"); if (gf) { gf.innerHTML = obFig(G_.ob.gender); gf.classList.remove("swap"); void gf.offsetWidth; gf.classList.add("swap"); } b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); setTimeout(() => G_.ob && OB[G_.ob.step] === "gender" && obGo(1), 280); return; }
    G_.ob.std = ""; return obShow(true);
  }
  // one-tap pages: pick, show it, move on (the same pick moves on too, so Back never leaves anyone stuck)
  const one = [["obexp", "exp"], ["obact", "act"], ["obfocus", "focus"], ["obkit", "kit"], ["obstart", "start"]].find(([a]) => b.closest(`[data-${a}]`));
  if (one) { const [, key] = one, at = G_.ob.step; G_.ob[key] = b.dataset.v; haptic("tap");
    if (key === "focus" && b.dataset.v !== "own") G_.ob.prio = (OB_FOCUS.find(f => f[0] === b.dataset.v) || [])[3].slice();
    b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); obHop(b.parentElement); setTimeout(() => G_.ob && G_.ob.step === at && obGo(1), key === "exp" && !G_.reduceMotion ? 520 : 280); return; }
  const syncDays = () => { const n = G_.ob.wdays.length; G_.ob.days = n; $("onboard").querySelectorAll("[data-obn=days] button").forEach(q => q.classList.toggle("on", +q.dataset.v === n));
    $("onboard").querySelectorAll("[data-obwd] button").forEach(q => { const on = G_.ob.wdays.includes(+q.dataset.v); q.classList.toggle("on", on); q.setAttribute("aria-pressed", String(on)); });
    $("obDays").textContent = obDaysTxt(); const ss = $("obSched"); if (ss) ss.innerHTML = obSchedTxt(); G_.ob.start = ""; obFoot(); };
  if (b.closest("[data-obwd]")) { const d = +b.dataset.v, k = G_.ob.wdays.indexOf(d); k >= 0 ? G_.ob.wdays.splice(k, 1) : G_.ob.wdays.push(d); G_.ob.wdays.sort((x, y) => x - y); G_.ob.picked = false; haptic("tap"); return syncDays(); }
  const nb = b.closest("[data-obn]"); if (nb) { haptic("tap");
    if (nb.dataset.obn === "days") { G_.ob.wdays = (SPLIT_DAYS[+b.dataset.v] || []).slice(); G_.ob.picked = true; pop(); return syncDays(); }
    G_.ob[nb.dataset.obn] = +b.dataset.v; nb.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); const ss = $("obSched"); if (ss) ss.innerHTML = obSchedTxt(); obFoot(); return; }
  if (b.closest("[data-obhurt]")) { G_.ob.hurt = b.dataset.v; if (b.dataset.v !== "yes") G_.ob.sore = []; haptic("tap"); return obShow(true); }
  if (b.closest("[data-obsore]")) { const v = b.dataset.v, on = !G_.ob.sore.includes(v); G_.ob.sore = on ? [...G_.ob.sore, v] : G_.ob.sore.filter(x => x !== v); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); haptic("tap"); return obFoot(); }
  if (b.closest("[data-obwear]")) { G_.ob.wear = b.dataset.v; haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => { q.classList.toggle("on", q === b); q.setAttribute("aria-pressed", String(q === b)); }); pop();
    const o = $("obWearO"), t = $("obWearTip"); if (o) o.classList.toggle("hide", G_.ob.wear !== "Other"); if (t) { t.innerHTML = "<b>Tip</b>" + esc(obWearTip(G_.ob.wear, G_.ob.wearOther)); t.classList.remove("hide"); }
    if (G_.ob.wear === "Other" && o && !G_.DSK) o.focus(); obFoot(); return; }
  if (b.dataset.split) { G_.ob.split = b.dataset.split; haptic("tap"); $("onboard").querySelectorAll(".obsplit").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); return; }
  if (b.closest("[data-obstd]")) { G_.ob.std = b.dataset.v; haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); obFoot(); setTimeout(() => G_.ob && OB[G_.ob.step] === "gender" && obGo(1), 280); return; }
  const u = b.closest("[data-obu]"); if (u) { if (G_.ob[u.dataset.obu] === b.dataset.v) return; const was = u.dataset.obu === "wu" && $("obRead")?.textContent; G_.ob[u.dataset.obu] = b.dataset.v; haptic("tap"); obShow(true); if (was) moUnits($("obRead"), was); return; }
  if (b.dataset.sty) {   // pick 1 or 2: a third pick replaces the older one
    delete G_.ob.styAuto;
    const k = b.dataset.sty, n = G_.ob.styles.indexOf(k); if (n >= 0) { if (G_.ob.styles.length > 1) G_.ob.styles.splice(n, 1); } else { if (G_.ob.styles.length >= 2) G_.ob.styles.shift(); G_.ob.styles.push(k); } haptic("tap");
    $("onboard").querySelectorAll(".obsty").forEach(q => { const j = G_.ob.styles.indexOf(q.dataset.sty); q.classList.toggle("on", j >= 0); q.setAttribute("aria-pressed", String(j >= 0)); q.querySelector("em").textContent = j === 0 ? "Main" : j === 1 ? "Second" : ""; });
    if (n < 0) pop(); obFoot(); return;
  }
  if (b.closest("[data-obcd]")) { G_.ob.cardio = b.dataset.v === "1"; haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); pop(); obFoot(); return; }
  if (b.dataset.goal) {
    const g = b.dataset.goal, n = G_.ob.goals.indexOf(g); n >= 0 ? G_.ob.goals.splice(n, 1) : G_.ob.goals.push(g); haptic("tap");
    $("onboard").querySelectorAll(".obgoal").forEach(q => { const k = G_.ob.goals.indexOf(q.dataset.goal); q.classList.toggle("on", k >= 0); q.setAttribute("aria-pressed", String(k >= 0)); q.querySelector("em").textContent = k >= 0 ? k + 1 : ""; });
    obGstackFx(b, g, n < 0);
    if (n < 0) pop(); obFoot(); return;
  }
  if (b.dataset.obsw) { const k = b.dataset.obsw, on = settings[k] === false; settings[k] = on; saveSettings(); b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); if (on) haptic("tap"); if (k === "sound" && on) { audioInit(); beep(); } return; }
  if (b.closest("[data-obtheme]")) { settings.theme = b.dataset.v; saveSettings(); themeFx(b, applyTheme); haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b)); return; }
  if (b.dataset.obthemes) { obThemeSheet(true); return; }
  if (b.dataset.obthx) { obThemeSheet(false); return; }
  if (b.dataset.obskin) { G_.ob.skin = settings.skin = b.dataset.obskin; saveSettings(); applyTheme(); haptic("tap"); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b));
    const sw = document.querySelector(".obthsw"); if (sw) sw.className = "obthsw th-" + G_.ob.skin; if (b.closest(".obthsheet")) setTimeout(() => obThemeSheet(false), 380); if ($("obSkinN")) $("obSkinN").textContent = (SKINS[G_.ob.skin] || [""])[0]; pop(); return; }
  if (b.dataset.jump) { G_.ob.dir = -1; G_.ob.step = OB.indexOf(b.dataset.jump); haptic("tap"); obShow(); return; }
}
return { obClick, obFinish, obGo, obStarts, obThemeSheet, showOnboarding };
};
