/* Gym Nut: PC setup (D43, Kyle 19 Dec). Loaded by app.js only on a PC (obpOn), so phones never download it.
   It uses app.js globals (ob, settings, nutriPlan, splitRecs, obFinish ...). */
window.GN_OBPC_V = "1.404.2";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_OBPC = G => {
"use strict";
const { $, esc, ls, settings, dayMs, STYLES, styleList, STYLE_ICON, STYLE_CARDIO, styleFromGoals, cardioNeeded, OB_ACT, AGE_ADULT, AGE_MIN, hasText, obKeep, GENDERS, GOALS, GUARD_TEXT, NGOAL, LOWFAT, ngoalTxt, TEEN_FOOD, OB_EXP, OB_FOCUS, OB_MUSCLES, OB_WEAR, obWearTip, ownDays7, SKINS, SPLITS, SPLIT_DAYS, WDN3, applyTheme, audioInit, beep, cmToFtIn, kgToStLb, getPos, hLabel, wLabel, isoDay, today0, nutriPlan, obFinish, obFocusList, obStarts, obThemeSheet, saveSettings, splitRecs, themeFx, ageAt, isoOf, DOB_WHY, ISSUES, KITS } = G;
/* ================= PC SETUP (D43, Kyle 19 Dec) =================
   On a PC (html.dsk) setup uses the wide layout: a rail of answers on the left, the question in the middle, notes beside it,
   and the Today screen filling in on the right as you answer. It asks every question the phone setup asks (all 18 phone
   pages, grouped into 10) and writes the same `ob` answers, so obFinish() saves them the same way. The phone never uses it. */
const OBP = [["hello", "Welcome"], ["you", "About you"], ["body", "Body and day"], ["goals", "Goals"], ["mus", "Muscle order"], ["week", "Your week"], ["plan", "Plan"], ["start", "Start, gym, wearable"], ["why", "How it coaches"], ["device", "This computer"], ["done", "Done"]];
const OBP_MINS = [[45, "45 min"], [60, "1 hour"], [75, "1 h 15"], [90, "1 h 30 or more"]];
const OBP_SN = { fb1: ["Full body"], fb2: ["Full body", "Full body"], fb3: ["Full body", "Full body", "Full body"], ul4: ["Upper", "Lower", "Upper", "Lower"], ulppl5: ["Upper", "Lower", "Push", "Pull", "Legs"], lul5: ["Lower", "Upper", "Lower", "Upper", "Lower"], ppl6: ["Push", "Pull", "Legs", "Push", "Pull", "Legs"] };
const OBP_FACT = { muscle: ["weightlifting", "wrestling", "judo", "gymnastics", "rugby sevens", "athletics", "rowing", "boxing", "taekwondo", "handball"], strength: ["weightlifting", "wrestling", "judo", "athletics", "rowing", "gymnastics", "boxing"], fatloss: ["rowing", "cycling", "athletics", "swimming", "cross-country skiing", "triathlon", "canoeing", "speed skating", "boxing"], fitness: ["rowing", "cycling", "athletics", "swimming", "triathlon", "canoeing", "modern pentathlon", "handball", "field hockey"], cardio: ["athletics", "cycling", "rowing", "swimming", "cross-country skiing", "triathlon", "canoeing", "speed skating"] };
let obpAth = null;   // Olympic champions with listed height and mass (Wikidata, no names), loaded on the last page only
const obpK = () => OBP[G.ob.pc][0];
const obpFig = () => G.ob.gender === "male" ? "m" : G.ob.gender === "female" ? "f" : G.ob.std;
/* the app's own food sums (nutriPlan) on the answers so far: settings are swapped in for the call, then put back */
function obpNutri() {
  const keep = {}, put = { height: String(Math.round(G.ob.hcm)), age: G.ob.age, dob: G.ob.dob && ageAt(G.ob.dob) === G.ob.age ? G.ob.dob : "", gender: G.ob.gender, std: G.ob.std || settings.std, days: G.ob.wdays.length || 3, split: G.ob.split, mins: G.ob.mins || 60, activity: G.ob.act, goals: G.ob.goals, exp: G.ob.exp };
  for (const k in put) { keep[k] = settings[k]; settings[k] = put[k]; }
  try { return nutriPlan(G.ob.wkg); } finally { for (const k in keep) { if (keep[k] === undefined) delete settings[k]; else settings[k] = keep[k]; } }
}
/* day, month, year typed on the PC: the age on that date, or null for a date that does not exist (31 February) */
function obpDob([d, m, y]) { const t = new Date(y, m - 1, d); if (t.getMonth() !== m - 1 || t > today0()) return null; obpDob.iso = isoOf(t); return ageAt(obpDob.iso); }
/* equipment and pain, the same answers as the phone pages "kit" and "pain"; a person with their own plan gets neither */
const obpKit = () => G.ob.split === "own" ? "" : `${G.ob.styles[0] === "body" ? "" : `<div class="op-fld"><label>What can you train with?</label>${obpOpts("kit", Object.entries(KITS), G.ob.kit)}</div>`}
  <div class="op-fld"><label>Does anything hurt when you train? <span class="op-nudge">Your plan leaves out lifts that load a sore place</span></label>${obpOpts("hurt", [["no", "Nothing hurts"], ["yes", "Yes"], ["skip", "Rather not say"]], G.ob.hurt)}
  ${G.ob.hurt === "yes" ? `<div class="chips" style="margin-top:12px">${ISSUES.map(([v, l]) => `<button type="button" class="${(G.ob.sore || []).includes(v) ? "on" : ""}" data-psore="${v}" aria-pressed="${(G.ob.sore || []).includes(v)}">${l}</button>`).join("")}</div>` : ""}</div>`;
const obpValid = () => ({ you: hasText(G.ob.name) && obpFig() && (G.ob.age >= AGE_ADULT || G.ob.guard) && !document.querySelector("#onboard .op-page:not(.leaving) .op-tns.bad [data-tn=bd]"), body: G.ob.act && !document.querySelector("#onboard .op-page:not(.leaving) .op-tns.bad"), goals: G.ob.goals.length, week: G.ob.exp && G.ob.wdays.length && G.ob.mins, plan: G.ob.split && (G.ob.split === "own" || ((G.ob.styles[0] === "body" || G.ob.kit) && G.ob.hurt && (G.ob.hurt !== "yes" || (G.ob.sore || []).length))), start: G.ob.start && G.ob.wear })[obpK()] ?? true;
/* training styles and the cardio choice (19 Dec), the same answers as the phone pages "style" and "cardio" */
const obpSty = () => { if (!G.ob.styles.length || G.ob.styAuto) { G.ob.styles = [styleFromGoals(G.ob.goals, G.ob.age < AGE_ADULT)]; G.ob.styAuto = true; }
  return styleList(G.ob.age < AGE_ADULT).map(([v, l, , d]) => { const n = G.ob.styles.indexOf(v); return `<button type="button" class="op-sty sty-${v} ${n >= 0 ? "on" : ""}" data-psty="${v}" aria-pressed="${n >= 0}"><i class="stic">${STYLE_ICON[v]}</i><b>${l}</b><span>${d}</span><em>${n === 0 ? "Main" : n === 1 ? "Second" : ""}</em></button>`; }).join(""); };
const obpCd = () => { if (G.ob.age < AGE_ADULT) return `<p class="op-fq">Do the sports and activities you enjoy, and log them in the app. It sets no cardio plan, fitness test or score before you are 18.</p>`;
  if (G.ob.styles.some(s => STYLE_CARDIO[s])) return `<p class="op-fq">Your style comes with a cardio plan. Hold the Train tab, or use the bar on Train, to switch to Cardio.</p>`;
  const need = cardioNeeded(G.ob.goals, []), on = G.ob.cardio ?? need;
  return `<div class="op-fld"><label>${need ? "Add the cardio plan for your goals? <span class=\"op-nudge\">Not required. Your goals work best with it.</span>" : "Your goals do not need cardio. <span class=\"op-nudge\">Keep your usual daily steps. If you walk less than 5,000 a day, add 1,000 every 2 weeks until you reach 7,000.</span>"}</label>
    <div class="op-opts">${[[1, need ? "Add the cardio plan" : "Add cardio anyway"], [0, need ? "Not now" : "No cardio for now"]].map(([v, l]) => `<button type="button" class="op-opt ${+on === v ? "on" : ""}" data-pcd="${v}" aria-pressed="${+on === v}"><b>${l}</b></button>`).join("")}</div></div>`; };
const obpFtIn = cm => cmToFtIn(cm), obpStLb = kg => kgToStLb(kg);
const obpGoals = () => G.ob.goals.map(g => (GOALS.find(x => x[0] === g) || [])[1]).filter(Boolean).join(", ");
const obpDate = d => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const obpSched = () => { const n = G.ob.wdays.length; if (!n) return "Click your days"; const h = n * (G.ob.mins || 0) / 60; return `${n} day${n > 1 ? "s" : ""}${G.ob.mins ? ` · ${h % 1 ? h.toFixed(1) : h} h a week` : ""}`; };
const obpGymTxt = () => G.ob.gymPos ? "Got it. Only this gym's spot is saved, on this device." : G.ob.gymPos === null ? "Couldn't find you. The name is enough." : "Uses your location once now, then only while the app is open.";
/* install steps for the browser in use (checked 19 Dec against Google, Microsoft, Apple and Mozilla help pages).
   Chrome and Edge give the page an install prompt, so the row gets an Install button instead of menu steps. */
function obpInstall() {
  if (navigator.standalone || matchMedia("(display-mode: standalone)").matches) return "";
  const ua = navigator.userAgent, ff = +(ua.match(/Firefox\/(\d+)/) || [])[1];
  const t = G.obInstall ? "Opens your browser's install box." : /Edg\//.test(ua) ? "Open the ⋯ menu, then More tools › Apps › Install this site as an app."
    : /Chrome\//.test(ua) && !/OPR\//.test(ua) ? "Open the ⋮ menu, then Cast, save, and share › Install page as app."
    : /Macintosh/.test(ua) && /Version\/[\d.]+.*Safari/.test(ua) ? "In the menu bar, choose File › Add to Dock. This needs macOS 14 Sonoma or later."
    : ff >= 143 && /Windows/.test(ua) ? "Click the web apps button in the address bar." : "";
  if (!t) return "";
  return `<div class="op-row${G.obInstall ? " mo-ins" : ""}">${G.obInstall ? '<img class="mo-insic" src="icons/mark.svg" alt="">' : ""}<div><b>Add Gym Nut to this computer</b><span>${t} Gym Nut then opens in its own window.</span></div>${G.obInstall ? `<button type="button" class="op-sm" data-pa="install">Install</button>` : ""}</div>`;
}
const obpOpts = (key, list, cur) => `<div class="op-opts">${list.map(([v, l, d]) => `<button type="button" class="op-opt ${String(cur) === String(v) ? "on" : ""}" data-pk="${key}" data-v="${v}" aria-pressed="${String(cur) === String(v)}"><b>${l}</b>${d ? `<span>${d}</span>` : ""}</button>`).join("")}</div>`;
const obpSeg = (key, list, cur) => `<span class="op-seg" data-pseg="${key}">${list.map(([v, l]) => `<button type="button" data-v="${v}" class="${cur === v ? "on" : ""}" aria-pressed="${cur === v}">${l}</button>`).join("")}<i class="op-pill"></i></span>`;
const obpNum = (id, val, lo, hi, step, u, lab) => `<label class="op-tn"><input type="number" inputmode="${step < 1 ? "decimal" : "numeric"}" data-tn="${id}" min="${lo}" max="${hi}" step="${step}" value="${val}" aria-label="${lab}"><i>${u}</i></label>`;
const obpH = () => G.ob.hu === "cm" ? obpNum("cm", Math.round(G.ob.hcm), 100, 250, 1, "cm", "Height in cm") : (([a, b]) => obpNum("ft", a, 3, 8, 1, "ft", "Height, feet") + obpNum("in", b, 0, 11, 1, "in", "Height, inches"))(obpFtIn(G.ob.hcm));
const obpW = () => G.ob.wu === "kg" ? obpNum("kg", Math.round(G.ob.wkg * 10) / 10, 25, 350, 0.1, "kg", "Weight in kg") : G.ob.wu === "lb" ? obpNum("lb", Math.round(G.ob.wkg / 0.45359237), 56, 771, 1, "lb", "Weight in pounds") : (([a, b]) => obpNum("st", a, 4, 55, 1, "st", "Weight, stone") + obpNum("sl", b, 0, 13, 1, "lb", "Weight, pounds"))(obpStLb(G.ob.wkg));
const obpWhy = (t, p, x) => `<div class="op-why ${x || ""}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><b>${t}</b><p>${p}</p></div>`;
const obpStrip = id => { const sp = SPLITS[id], use = G.ob.wdays.slice(0, sp.days); return `<div class="op-strip">${"MTWTFSS".split("").map((l, n) => { const at = use.indexOf(n); return `<i class="${at >= 0 ? "on" : ""}">${at >= 0 ? sp.code[at] : l}</i>`; }).join("")}</div>`; };
const obpRecs = () => splitRecs(G.ob.age < AGE_ADULT ? "start" : G.ob.exp, G.ob.wdays.length, G.ob.mins, G.ob.prio);
const obpRank = () => G.ob.prio.map((m, n) => `${n === 3 ? '<li class="op-cut" aria-hidden="true">The rest</li>' : ""}<li class="op-rk ${n < 3 ? "top" : ""}" draggable="true" data-m="${m}"><em>${n + 1}</em><b>${m}</b><span class="op-arr"><button type="button" data-mv="-1" data-m="${m}" aria-label="Move ${m} up" ${n ? "" : "disabled"}>↑</button><button type="button" data-mv="1" data-m="${m}" aria-label="Move ${m} down" ${n < G.ob.prio.length - 1 ? "" : "disabled"}>↓</button></span></li>`).join("");
/* under 18, and Lose fat under BMI 18.5 (Fuel 26A.18 E2): protein only, no calories or body weight */
const obpHide = p => G.ob.age < AGE_ADULT || p.hold === "bmi";
const HOLD_FOOD = "Your food target is at maintenance, set from your height and weight. The app shows your protein target only, not calories or body weight. You can change that in Me. If food or body weight worries you, Beat can help: beateatingdisorders.org.uk";
function obpBody() { const p = obpNutri(); if (!p) return ""; if (p.hold === "bmi") return HOLD_FOOD; if (G.ob.age < AGE_ADULT) return TEEN_FOOD + " It shows your protein target only, not calories or body weight. You can change that in Me. Protein comes from food, with no supplements.";
  if (!G.ob.act) return `Your rest burn is <strong>${p.rmr.toLocaleString("en-GB")} kcal</strong>, from your age, height, weight and the men's or women's formula. Pick how active you are outside the gym to go on.`;
  return `Your rest burn is <strong>${p.rmr.toLocaleString("en-GB")} kcal</strong>. Your day outside the gym multiplies it by <strong>${p.act[3]}</strong>. Your training is added at step 5, from your days and session time: ${p.u18 ? "about 4 times your rest rate for each minute you train, of which 75% counts, as the research advises for exercise. People who train 3 or more days a week get a rest burn formula made for active people (Ten Haaf 2014)." : "about 2.5 times your rest rate, on top of it, for each minute you train, of which 75% counts, as the research advises for exercise. The more hours you train, the nearer your rest burn goes to a formula made for people who train 9 hours a week (Ten Haaf 2014)."} Your goals then add or take away a small share.`; }
function obpFood() { const p = obpNutri(); if (!p) return ""; if (p.hold === "bmi") return HOLD_FOOD; if (G.ob.age < AGE_ADULT) return TEEN_FOOD + " It shows your protein target only, not calories or body weight. You can change that in Me. Protein comes from food, with no supplements.";
  if (p.kit) return `Your calories come from Gym Nut Kitchen: <strong>${p.kcal.toLocaleString("en-GB")} kcal</strong>. Protein is ${p.prot} g, from your weight and training age.`;
  return `Rest burn ${p.rmr.toLocaleString("en-GB")} kcal × ${p.act[3]} for your day, plus <strong>${p.train.toLocaleString("en-GB")} kcal</strong> a day for ${p.days} session${p.days === 1 ? "" : "s"} of ${G.ob.mins} min${p.seed14 ? ", raised to 1.4 × rest burn, the lowest start the research gives for people who train" : ""}, gives maintenance of <strong>${p.maint.toLocaleString("en-GB")} kcal</strong>. ${p.teen ? TEEN_FOOD + " Your target is" : `${ngoalTxt(p, true)}${p.low ? ` would give ${p.want.toLocaleString("en-GB")} kcal. The lowest target the app sets is ${p.kcal.toLocaleString("en-GB")} kcal` : ""}, so your target is`} <strong>${p.kcal.toLocaleString("en-GB")} kcal</strong>.${LOWFAT(p)} Protein is ${p.prot} g, from your weight${p.u18 ? " (1.6 g per kg under 18)" : " and training age"}.`; }
function obpPlanWhy() {
  if (G.ob.split === "own") return "You build your own sessions in Plan, or bring them in from your spreadsheet. You can switch to one of the plans above at any time.";
  const sp = SPLITS[G.ob.split]; if (!sp) return ""; const e = OB_EXP.find(x => x[0] === G.ob.exp);
  return `Based on your goals (${esc(obpGoals() || "none picked")}) and your experience (${esc(e ? e[1].toLowerCase() : "not given")}), <strong>${esc(sp.name)}</strong> fits your ${G.ob.wdays.length} training day${G.ob.wdays.length === 1 ? "" : "s"}. ${G.ob.split === "lul5" ? "It trains your legs and glutes <strong>3 times a week</strong> and your upper body twice." : G.ob.split === "fb1" ? "It trains each muscle <strong>once a week</strong>." : `It trains each muscle <strong>${G.ob.split === "fb3" ? 3 : 2} times a week</strong>.`} Research reviews find that training a muscle at least twice a week builds at least as much as once a week, and it splits your weekly sets into shorter, fresher sessions (Schoenfeld 2016 and 2019). You can swap plans at any time in Plan.`; }
function obpWk1() {
  const st = G.ob.start ? new Date(G.ob.start + "T12:00:00") : null;
  if (G.ob.split === "own") return `<b>Your week 1</b><p>${st ? "Starts " + obpDate(st) + ". " : ""}You build your own sessions in Plan.</p>`;
  const id = SPLITS[G.ob.split] ? G.ob.split : (obpRecs()[0] || [])[0], sp = SPLITS[id]; if (!st || !sp) return "<b>Your week 1</b><p>Pick your training days first.</p>";
  const use = G.ob.wdays.slice(0, sp.days), out = [];
  for (let i = 0; i < 7; i++) { const d = new Date(st.getFullYear(), st.getMonth(), st.getDate() + i), at = use.indexOf((d.getDay() + 6) % 7); if (at < 0) continue;
    out.push(`<li><span>${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span><b>${(OBP_SN[id] || [])[at] || sp.code[at]}</b></li>`); }
  return `<b>Your week 1</b><p>${out.length} session${out.length === 1 ? "" : "s"} from ${obpDate(st)}${G.ob.gym ? ", at " + esc(G.ob.gym) : ""}.</p><ul class="op-w1">${out.join("")}</ul>`; }
/* D39 = A: a fact with no athlete name */
function obpFact() {
  const sx = obpFig() === "f" ? "f" : "m", h = Math.round(G.ob.hcm), m = Math.round(G.ob.wkg), sp = OBP_FACT[G.ob.goals[0]];
  const ev = (s, e) => /^(men's|women's|mixed)$/.test(e) || /tournament$/.test(e) ? `${e.replace(/ tournament$/, "")} ${s}` : `${e} (${s})`;
  for (const tol of [1, 2, 3]) { const c = (obpAth || []).filter(a => a.s === sx && Math.abs(a.h - h) <= tol && Math.abs(a.m - m) <= tol && (!sp || sp.includes(a.g[0][2])));
    if (c.length) { const a = c[(h * 7 + m * 13) % c.length], g = a.g[a.g.length - 1]; return `An Olympic champion in the ${esc(ev(g[2], g[3]))} (${g[0]}) is listed at ${a.h} cm and ${a.m} kg, close to your ${h} cm and ${m} kg.`; } }
  const cls = sx === "m" ? [61, 73, 89, 102] : [49, 59, 71, 81], c = cls.find(x => m <= x);
  return `At ${m} kg you would lift in the ${c ? c + " kg" : (sx === "m" ? "over 102 kg" : "over 81 kg")} class in Olympic weightlifting at the Paris 2024 Games.`; }
function obpPage() {
  const k = obpK(), parts = [], N = OBP.length - 1, kick = (n, x) => `<div class="op-kick">Step ${n} of ${N}${x || ""}</div>`;
  if (k === "hello") parts.push(`<div class="op-logo"><img src="icons/lockup.svg" alt="Gym Nut"></div>`, `<h1>The app tells you<br><span class="hl">what to lift next.</span></h1>`, `<p class="op-lead">Each target comes from your last session. Setup has ${N} short pages, and you can change every answer later in Me.</p>`);
  if (k === "you") { const other = G.ob.gender && !["male", "female"].includes(G.ob.gender);
    parts.push(kick(1), `<h1>First, about you</h1>`,
      `<div class="op-fld"><label for="obpName">What should we call you?</label><input class="op-big" id="obpName" maxlength="60" placeholder="Your name" value="${esc(G.ob.name)}" autocomplete="given-name"></div>`,
      `<div class="op-fld"><label>How do you describe yourself?</label>${obpOpts("gender", GENDERS, G.ob.gender)}</div>`,
      `<div class="op-row2"><div class="op-fld" id="obpStd" ${other ? "" : "hidden"}><label>Men's or women's standards?</label><p class="op-fq">Strength scores compare you with men's or women's standards. Which fits your body better?</p>${obpOpts("std", [["m", "Men's"], ["f", "Women's"]], G.ob.std)}</div>
        <div class="op-fld"><label>Birth date</label><div class="op-tns">${(([y, m, d]) => obpNum("bd", d, 1, 31, 1, "day", "Birth day") + obpNum("bm", m, 1, 12, 1, "month", "Birth month") + obpNum("by", y, today0().getFullYear() - 110, today0().getFullYear(), 1, "year", "Birth year"))(G.ob.dob.split("-").map(Number))}</div><p class="op-fq">${DOB_WHY}</p><p class="op-fq" id="obpAgeMsg" role="alert" hidden></p><div id="obpGuard" ${G.ob.age >= AGE_ADULT ? "hidden" : ""}><p class="op-fq">You are under 18, so you need permission from a parent, guardian or supervisor.</p><button type="button" class="op-tick ${G.ob.guard ? "on" : ""}" data-pa="guard" aria-pressed="${!!G.ob.guard}"><i aria-hidden="true"></i>${GUARD_TEXT}</button></div></div></div>`,
      "@" + `<div class="op-why get"><b>At the end of these ${N} pages you will have</b><ul><li>Daily calories and protein worked out from your body and your day</li><li>A plan that fits the days you can really train</li><li>Your muscle order in every session</li><li>A start date for week 1</li></ul></div>`,
      "@" + obpWhy("Why we ask", "Your age, sex and size set your calorie target. Nobody else sees them. Gym Nut is for people aged 13 and over.")); }
  if (k === "body") parts.push(kick(2), `<h1>Your body and your day</h1>`,
    `<div class="op-row2"><div class="op-fld"><label>Height ${obpSeg("hu", [["cm", "cm"], ["ftin", "ft / in"]], G.ob.hu)}</label><div class="op-tns" id="obpH">${obpH()}</div></div><div class="op-fld"><label>Weight ${obpSeg("wu", [["kg", "kg"], ["lb", "lb"], ["st", "st / lb"]], G.ob.wu)}</label><div class="op-tns" id="obpW">${obpW()}</div></div></div><p class="op-fq" id="obpBodyMsg" role="alert" hidden></p>`,
    `<div class="op-fld"><label>How active are you outside the gym?</label>${obpOpts("act", OB_ACT, G.ob.act)}</div>`,
    "@" + obpWhy("How this sets your food targets", `<span id="obpWhyB">${obpBody()}</span>`));
  if (k === "goals") parts.push(kick(3, " · pick any"), `<h1>What are you training for?</h1>`,
    `<div class="op-tiles">${GOALS.filter(g => !(G.ob.age < AGE_ADULT && g[0] === "fatloss")).map(([v, l, d, ic], n) => { const on = G.ob.goals.includes(v); return `<button type="button" class="op-tile ${on ? "on" : ""}" data-goal="${v}" aria-pressed="${on}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><b>${l}</b><span>${d}</span><em>${on ? "✓" : ""}</em><kbd>${n + 1}</kbd></button>`; }).join("")}</div>`,
    `<h2 class="op-h2">How do you like to train? <span class="op-nudge">Pick 1 or 2. The first sets your plan.</span></h2><div class="op-stys" id="obpSty">${obpSty()}</div><div id="obpCd">${obpCd()}</div>`,
    "@" + obpWhy("Pick as many as you like", "There is no order. Each goal you pick adds its part: Build muscle sets the sets and rep ranges and a small food surplus, Lose fat sets a deficit, cardio and mobility add a block or a warm-up. Lose fat and Build muscle together depend on your training age and body size."));
  if (k === "mus") { const first = obFocusList()[0][0];
    // nothing picked yet: start on the Suggested option, as a phone tap on the top option does (Continue needs no pick here)
    if (!G.ob.focus) { const f = OB_FOCUS.find(x => x[0] === first); G.ob.focus = first; G.ob.prio = f[3].filter(m => OB_MUSCLES.includes(m)).concat(OB_MUSCLES.filter(m => !f[3].includes(m))); }
    parts.push(kick(4), `<h1>What do you want most?</h1>`, `<p class="op-lead">It sets your muscle order. Then fine-tune the order in the list.</p>`,
      `<div class="op-opts focus">${obFocusList().map(([v, l, d, ms]) => `<button type="button" class="op-opt ${G.ob.focus === v ? "on" : ""}" data-focus="${v}" aria-pressed="${G.ob.focus === v}">${v === first ? `<em class="op-sug">Suggested</em>` : ""}<b>${l}</b><span>${ms ? ms.slice(0, 3).join(", ") : d}</span></button>`).join("")}<button type="button" class="op-opt ${G.ob.focus === "own" ? "on" : ""}" data-focus="own" aria-pressed="${G.ob.focus === "own"}"><b>I will rank them myself</b><span>Drag the muscles into your own order.</span></button></div>`,
      "@" + `<div class="op-rankbox"><b>Your muscle order</b><p class="op-fq">Drag to reorder, or use the arrows. The top 3 get the most work.</p><ol class="op-rank" id="obpRank">${obpRank()}</ol></div>`,
      "@" + obpWhy("Why the order matters", "The muscles you train first in a session get your freshest effort. When studies changed only the exercise order, the lifts done first gained more strength. For size, the extra hard sets a muscle gets matter more than where it sits, so the Sunday review lets you add sets to your top 3 first.")); }
  if (k === "week") parts.push(kick(5), `<h1>Your training week</h1>`,
    `<div class="op-fld"><label>How long have you been lifting? <span class="op-nudge">Count the time you trained regularly</span></label>${obpOpts("exp", OB_EXP.map(e => [e[0], e[1], e[3]]), G.ob.exp)}</div>`,
    `<div class="op-fld"><label>How often can you train? <span class="op-nudge">Count only the days you can train every week</span></label><div class="op-nums">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" class="op-nb ${G.ob.wdays.length === d ? "on" : ""}" data-nd="${d}" aria-pressed="${G.ob.wdays.length === d}">${d}</button>`).join("")}</div></div>`,
    `<div class="op-fld"><label id="obpDays">${obpDays()}</label><div class="op-days">${WDN3.map((l, n) => `<button type="button" class="op-day ${G.ob.wdays.includes(n) ? "on" : ""}" data-day="${n}" aria-pressed="${G.ob.wdays.includes(n)}">${l}</button>`).join("")}</div></div>`,
    `<div class="op-fld"><label>Time per session <span class="op-nudge" id="obpSched">${obpSched()}</span></label>${obpOpts("mins", OBP_MINS, G.ob.mins)}</div>`,
    "@" + obpWhy("Why we ask", "Plan only the days you can keep each week. Experience sets how many hard sets you start with and how fast the loads go up."));
  if (k === "plan") { const r = obpRecs(); if (!G.ob.split || (G.ob.split !== "own" && !r.some(x => x[0] === G.ob.split))) G.ob.split = r[0][0];
    parts.push(kick(6), `<h1>Plans that fit you</h1>`, `<div class="op-splits">${r.map(([id, note], n) => `<button type="button" class="op-split ${G.ob.split === id ? "on" : ""}" data-split="${id}" aria-pressed="${G.ob.split === id}">${n === 0 ? `<em>Best fit for ${G.ob.wdays.length} days</em>` : ""}<b>${SPLITS[id].name}</b><span>${esc(note || SPLITS[id].why)}</span>${obpStrip(id)}</button>`).join("")}<button type="button" class="op-split own ${G.ob.split === "own" ? "on" : ""}" data-split="own" aria-pressed="${G.ob.split === "own"}"><b>I have my own plan</b><span>Build it yourself in Plan, or bring it in from your spreadsheet.${ownDays7(G.ob.wdays.length)}</span></button></div>`,
      `<div id="obpKit">${obpKit()}</div>`,
      "@" + obpWhy("How we picked", `<span id="obpWhyP">${obpPlanWhy()}</span>`)); }
  if (k === "start") { const ds = obStarts(), t = today0(); if (!G.ob.start && ds[0]) G.ob.start = isoDay(ds[0]);
    parts.push(kick(7), `<h1>Start, gym and wearable</h1>`,
      `<div class="op-fld"><label>When do you want to start? <span class="op-nudge">The earliest day works best</span></label>${obpOpts("start", ds.map((d, i) => { const n = Math.round((d - t) / dayMs); return [isoDay(d), (i === 0 ? "Earliest: " : "") + obpDate(d), n === 0 ? "Today" : n === 1 ? "Tomorrow" : "A training day"]; }), G.ob.start)}</div>`,
      `<div class="op-fld"><label for="obpGym">Where do you train? <span class="op-nudge">Optional. Leave it empty to skip.</span></label><input class="op-big" id="obpGym" maxlength="40" placeholder="Gym name" value="${esc(G.ob.gym || "")}" autocapitalize="words"></div>`,
      `<div class="op-row"><div><b>Find it for me</b><span id="obpGymT">${obpGymTxt()}</span></div><button type="button" class="op-sm" data-pa="gymfind">${G.ob.gymPos ? "✓" : "Find"}</button></div>`,
      `<div class="op-fld"><label>Do you use a wearable? <span class="op-nudge">A watch, ring or band that tracks sleep or heart rate</span></label>${obpOpts("wear", OB_WEAR, G.ob.wear)}
        <input class="op-big${G.ob.wear === "Other" ? "" : " hide"}" id="obpWearO" maxlength="30" placeholder="Name of your wearable (optional)" value="${esc(G.ob.wearOther || "")}" autocapitalize="words" aria-label="Name of your wearable">
        <p class="op-tip${G.ob.wear ? "" : " hide"}" id="obpWearTip" role="status"><b>Tip</b>${esc(obWearTip(G.ob.wear, G.ob.wearOther))}</p></div>`,
      "@" + `<div class="op-why wk1" id="obpWk1">${obpWk1()}</div>`,
      "@" + obpWhy("Why we ask for your gym", "We notice when you are somewhere new, like on holiday, so your plan stays right.")); }
  if (k === "why") { const how = (ic, t, d) => `<div class="op-how"><svg viewBox="0 0 24 24">${ic}</svg><div><b>${t}</b><span>${d}</span></div></div>`;
    parts.push(kick(8), `<h1>How the app<br><span class="hl">coaches you</span></h1>`,
      `<div class="op-hows">${how('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', "Today", G.ob.age < AGE_ADULT ? "Each morning, log your sleep and how you feel." : "Each morning, log your weight, sleep and how you feel.")}${how('<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', "Train", "Every set has a target load from your last session.")}${how('<path d="M3 20h18M5 16l4-5 4 3 6-8"/>', "Progress", "Each week it says which muscles get more sets, the same, or fewer.")}</div>`,
      `<p class="op-fq">Your data stays in your own Google Sheet.</p>`); }
  if (k === "device") { const tog = (key, l, d) => `<div class="op-row"><div><b>${l}</b><span>${d}</span></div><button type="button" class="op-sw ${settings[key] !== false ? "on" : ""}" data-psw="${key}" role="switch" aria-checked="${settings[key] !== false}" aria-label="${l}"><i></i></button></div>`;
    parts.push(kick(9), `<h1>Set up this computer</h1>`, `<p class="op-lead">Change any of it later in Me.</p>`,
      `<div class="op-rows">${obpInstall()}${tog("sound", "Rest timer sound", "A beep when rest is over.")}${tog("haptics", "Vibration", "A small buzz when you save a set or pick an answer. Only phones can buzz.")}<div class="op-row"><div><b>Light or dark</b></div>${obpSeg("theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], settings.theme || "auto")}</div></div>`); }
  if (k === "done") { const p = obpNutri(), st = G.ob.start ? new Date(G.ob.start + "T12:00:00") : null, row = (l, v) => `<div><span>${l}</span><b>${esc(v)}</b></div>`;
    parts.push(kick(10, " · all set"), `<h1>You're set${G.ob.name.trim() ? `,<br><span class="hl">${esc(G.ob.name.trim().split(/\s+/)[0])}.</span>` : "."}</h1>`,
      `<div class="op-sum">${row("Daily food", p ? (obpHide(p) ? `${p.prot} g protein` : `${p.kcal.toLocaleString("en-GB")} kcal · ${p.prot} g protein`) : "–")}${row("Goals", obpGoals() || "–")}${row("You", `${(GENDERS.find(g => g[0] === G.ob.gender) || [0, "–"])[1]}, ${G.ob.age}`)}${row("Focus", G.ob.prio.slice(0, 3).join(", "))}${row("Plan", `${G.ob.split === "own" ? "My own" : (SPLITS[G.ob.split] || {}).name || "–"}, ${G.ob.wdays.length} day${G.ob.wdays.length === 1 ? "" : "s"}`)}${row("Starts", st ? obpDate(st) : "–")}${row("Gym", G.ob.gym || "Not given")}</div>`,
      `<div class="op-row"><span class="obthsw th-${esc(G.ob.skin || "nut")}" aria-hidden="true"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span></span><div><b>Theme · <span id="obSkinN">${esc((SKINS[G.ob.skin] || SKINS.nut || [""])[0])}</span></b><span>Change it any time in Me › Look and feel.</span></div><button type="button" class="op-sm" data-pa="themes">Change</button></div>`,
      "@" + obpWhy("How we got your food target", obpFood()),
      p && obpHide(p) ? "" : "@" + `<div class="op-why fact" id="obpFact"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg><b>Did you know?</b><p>${obpAth ? obpFact() : "…"}</p></div>`); }
  const foot = `<div class="op-foot">${G.ob.pc ? `<button type="button" class="op-back" data-pa="back">Back</button>` : ""}<button type="button" class="op-go" id="obpGo" data-pa="next" ${obpValid() ? "" : "disabled"}>${k === "hello" ? "Let's go" : k === "done" ? (G.ob.split && G.ob.split !== "own" ? "Build my plan" : "Start training") : "Continue"}</button>${k === "hello" ? `<button type="button" class="op-skip" data-pa="skip">I have used it before</button>` : ""}</div>`;
  const all = parts.filter(Boolean), main = all.filter(p => !p.startsWith("@")), side = all.filter(p => p.startsWith("@")).map(p => p.slice(1));
  const tag = (p, i) => p.replace(/^<(\w+)/, `<$1 style="--i:${i}"`);
  return `<div class="op-q2"><div class="op-q">${main.concat(foot).map(tag).join("")}</div>${side.length ? `<aside class="op-qa">${side.map((p, i) => tag(p, i + 2)).join("")}</aside>` : ""}</div>`;
}
/* the Today screen on the right fills in as you answer; parts stay dashed until their step */
function obpToday() {
  const s = G.ob.pc, k = obpK(), now = (...ks) => ks.includes(k) ? " now" : "", p = s >= 2 && G.ob.act ? obpNutri() : null;
  const sp = SPLITS[G.ob.split], use = sp && s >= 6 ? G.ob.wdays.slice(0, sp.days) : G.ob.wdays, emp = (n, t) => `<div class="op-ph">${t}: fills in at step ${n}.</div>`;
  const fm = G.ob.focus ? G.ob.prio.slice(0, 3) : [];
  return `<div class="op-tb">Today<em>Gym Nut</em></div><div class="op-hi">${G.ob.name.trim() ? "Hi, " + esc(G.ob.name.trim().split(/\s+/)[0]) + "." : "Hi."}</div><div class="op-hisub">${G.ob.wdays.length && s >= 5 ? `${G.ob.wdays.length} training day${G.ob.wdays.length === 1 ? "" : "s"} a week` : ""}</div>
    <div class="op-sec${p ? "" : " op-empty"}${now("body")}"><h5>Food targets</h5>${p && obpHide(p) ? `<div class="op-kp"><div><b>${p.prot} g</b><span>protein a day</span></div></div>` : p ? `<div class="op-kp"><div><b>${p.kcal.toLocaleString("en-GB")}</b><span>${s >= 5 && G.ob.mins ? "kcal a day" : "kcal a day, before training"}</span></div><div><b>${p.prot} g</b><span>protein</span></div><div><b>${esc(wLabel(G.ob.wkg, G.ob.wu))}</b><span>weight</span></div></div>` : emp(2, "Your daily calories and protein")}</div>
    <div class="op-sec${G.ob.goals.length ? "" : " op-empty"}${now("goals", "mus")}"><h5>Your goals${fm.length ? " and first muscles" : ""}</h5>${G.ob.goals.length ? `<div class="op-gl">${G.ob.goals.map(g => `<span>${(GOALS.find(x => x[0] === g) || [])[1]}</span>`).join("")}${fm.map(m => `<span class="m">${m}</span>`).join("")}</div>` : emp(3, "What you train for")}</div>
    <div class="op-sec${G.ob.wdays.length && s >= 5 ? "" : " op-empty"}${now("week", "plan")}"><h5>This week${sp && s >= 6 ? " · " + sp.name : ""}</h5>${G.ob.wdays.length && s >= 5 ? `<div class="op-wk">${"MTWTFSS".split("").map((l, n) => { const at = use.indexOf(n); return `<i class="${at >= 0 ? "on" : ""}">${at >= 0 && sp && s >= 6 ? sp.code[at] : l}</i>`; }).join("")}</div>` : emp(5, "Your training days")}</div>
    <div class="op-sec${G.ob.start && s >= 7 ? "" : " op-empty"}${now("start")}"><h5>Week 1</h5>${G.ob.start && s >= 7 ? `<div class="op-ln">Starts ${esc(obpDate(new Date(G.ob.start + "T12:00:00")))}.${G.ob.gym ? " Gym: " + esc(G.ob.gym) + "." : ""}</div>` : emp(7, "Your start day and gym")}</div>`;
}
function obpChrome() {
  const s = G.ob.pc, root = $("onboard"); if (!root) return;
  root.querySelector(".op-mx").classList.toggle("sp", s > 0); root.querySelector(".op-mx").classList.toggle("open", s === 0); root.querySelector(".op-rail").inert = s === 0;
  const e = OB_EXP.find(x => x[0] === G.ob.exp), a = OB_ACT.find(x => x[0] === G.ob.act);
  const ans = [G.ob.name.trim() ? `${G.ob.name.trim()}${obpFig() ? ", " + G.ob.age : ""}` : "", a ? `${hLabel(G.ob.hcm, G.ob.hu)}, ${wLabel(G.ob.wkg, G.ob.wu)}, ${a[1].toLowerCase()}` : "", obpGoals(), G.ob.focus ? G.ob.prio.slice(0, 3).join(", ") : "",
    G.ob.wdays.length && e ? `${G.ob.wdays.length} day${G.ob.wdays.length === 1 ? "" : "s"}, ${e[1].toLowerCase()}` : "", s > 6 && G.ob.split ? (G.ob.split === "own" ? "My own plan" : (SPLITS[G.ob.split] || {}).name || "") : "",
    G.ob.start && s > 7 ? `${new Date(G.ob.start + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}${G.ob.gym ? ", " + G.ob.gym : ""}` : "", s > 8 ? "Seen" : "", s > 9 ? `Sound ${settings.sound !== false ? "on" : "off"}, ${settings.theme || "auto"}` : "", ""];
  root.querySelectorAll(".op-rail .op-rs").forEach((r, n) => { r.className = "op-rs" + (n + 1 < s ? " d" : n + 1 === s ? " c" : ""); const sm = r.querySelector("small"), t = n + 1 <= s ? ans[n] : ""; if (sm.textContent !== t) sm.textContent = t; });
  const app = root.querySelector(".op-app"); if (app) app.innerHTML = obpToday();
  const kk = root.querySelector(".op-keys"); if (kk) kk.innerHTML = `<kbd>Enter</kbd> next${s ? ` <kbd>Esc</kbd> back` : ""}${obpK() === "goals" ? ` <kbd>1</kbd>–<kbd>8</kbd> pick` : ""}`;
}
function obpWearTip(pg) {   // the wearable pick on "Start, gym and wearable": the Other box and the tip follow it
  const o = pg.querySelector("#obpWearO"), t = pg.querySelector("#obpWearTip"); if (o) o.classList.toggle("hide", G.ob.wear !== "Other");
  if (t) { t.innerHTML = "<b>Tip</b>" + esc(obWearTip(G.ob.wear, G.ob.wearOther)); t.classList.toggle("hide", !G.ob.wear); }
}
function obpRefresh(pg) {
  const g = $("obpGo"); if (g) g.disabled = !obpValid();
  const q = id => pg.querySelector("#" + id);
  if (q("obpGuard")) q("obpGuard").hidden = G.ob.age >= AGE_ADULT;
  const am = q("obpAgeMsg"), ai = pg.querySelector("[data-tn=bd]"); if (am && ai) { const b = ai.closest(".op-tns"); am.hidden = !b.classList.contains("bad"); am.textContent = b.dataset.why === "young" ? `You must be ${AGE_MIN} or older to use the app.` : "Enter a real date: day, month number and year."; }
  const bm = q("obpBodyMsg"); if (bm) { const t = [q("obpH").classList.contains("bad") && (G.ob.hu === "cm" ? "Enter a height from 100 to 250 cm." : "Enter a height from 3′ 4″ to 8′ 2″."),
    q("obpW").classList.contains("bad") && { kg: "Enter a weight from 25 to 350 kg.", lb: "Enter a weight from 56 to 771 lb.", st: "Enter a weight from 4 st 0 lb to 55 st 1 lb." }[G.ob.wu]].filter(Boolean).join(" "); bm.hidden = !t; bm.textContent = t; }
  if (q("obpStd")) q("obpStd").hidden = !G.ob.gender || ["male", "female"].includes(G.ob.gender);
  if (q("obpSched")) q("obpSched").textContent = obpSched();
  if (q("obpWhyB")) q("obpWhyB").innerHTML = obpBody();
  if (q("obpWhyP")) q("obpWhyP").innerHTML = obpPlanWhy();
  if (q("obpWk1")) q("obpWk1").innerHTML = obpWk1();
  obpChrome();
}
function obpPill(sg) { const on = sg.querySelector("button.on"), p = sg.querySelector(".op-pill"); if (!on || !p) return; p.style.width = on.offsetWidth + "px"; p.style.transform = `translateX(${on.offsetLeft - 4}px)`; }
/* rank list: arrows redraw; a drag moves the same rows (a redraw would end the browser's drag) and renumbers them */
function obpRankDraw(pg, m, dir) {
  const l = pg.querySelector("#obpRank"); if (!l) return; const before = new Map([...l.querySelectorAll(".op-rk")].map(r => [r.dataset.m, r.getBoundingClientRect().top]));
  l.innerHTML = obpRank(); obpSlide(l, before);
  if (m) { const b = l.querySelector(`.op-rk[data-m="${m}"] [data-mv="${dir}"]:not([disabled])`) || l.querySelector(`.op-rk[data-m="${m}"] [data-mv]:not([disabled])`); if (b) b.focus(); }
  obpChrome();
}
function obpSlide(l, before) { if (G.reduceMotion) return; l.querySelectorAll(".op-rk").forEach(r => { const t0 = before.get(r.dataset.m); if (t0 == null) return; const dy = t0 - r.getBoundingClientRect().top; if (dy) r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.23,1,.32,1)" }); }); }
function obpRankSoft(l) {
  const rows = new Map([...l.querySelectorAll(".op-rk")].map(r => [r.dataset.m, r])), before = new Map([...rows].map(([m, r]) => [m, r.getBoundingClientRect().top])), cut = l.querySelector(".op-cut");
  G.ob.prio.forEach((m, n) => { if (n === 3 && cut) l.append(cut); const r = rows.get(m); l.append(r); r.classList.toggle("top", n < 3); r.querySelector("em").textContent = n + 1; });
  obpSlide(l, before); obpChrome();
}
function obpWire(pg) {
  pg.querySelectorAll(".op-seg").forEach(obpPill);
  const nm = pg.querySelector("#obpName"); if (nm) nm.addEventListener("input", () => { G.ob.name = nm.value; obpRefresh(pg); });
  const gy = pg.querySelector("#obpGym"); if (gy) gy.addEventListener("input", () => { G.ob.gym = gy.value.trim(); obpRefresh(pg); });
  const wo = pg.querySelector("#obpWearO"); if (wo) wo.addEventListener("input", () => { G.ob.wearOther = wo.value; obpWearTip(pg); });
  pg.addEventListener("input", e => { const i = e.target.closest("[data-tn]"); if (!i) return; const box = i.closest(".op-tns");
    const ids = [...box.querySelectorAll("[data-tn]")].map(x => x.dataset.tn), v = ids.map(id => { const el = box.querySelector(`[data-tn="${id}"]`), x = parseFloat(el.value); return isFinite(x) && x >= +el.min && x <= +el.max && (!["bd", "bm", "by"].includes(id) || x % 1 === 0) ? x : null; });
    // the answer in cm or kg; the phone wheels' limits (100-250 cm, 25-350 kg) hold in every unit, so 8′ 6″ or 3 st 0 lb is refused
    let f = ids[0], val = v.includes(null) ? null : f === "bd" ? obpDob(v) : f === "ft" ? (v[0] * 12 + v[1]) * 2.54 : f === "lb" ? v[0] * 0.45359237 : f === "st" ? (v[0] * 14 + v[1]) * 0.45359237 : v[0],
      lim = { bd: [AGE_MIN, 110], cm: [100, 250], ft: [100, 250], kg: [25, 350], lb: [25, 350], st: [25, 350] }[f], bad = val == null || (lim && (val < lim[0] || val > lim[1]));
    box.classList.toggle("bad", !!bad); box.dataset.why = f === "bd" && val != null && val < AGE_MIN ? "young" : ""; if (bad) return obpRefresh(pg);
    if (f === "bd") { G.ob.age = val; G.ob.dob = obpDob.iso; } else if (f === "cm" || f === "ft") { G.ob.hAuto = false; G.ob.hcm = val; } else { G.ob.wTouched = true; G.ob.wAuto = false; G.ob.wkg = val; }
    obpRefresh(pg); });
  const rk = pg.querySelector("#obpRank"); if (rk) { let drag = null;
    rk.addEventListener("dragstart", e => { const r = e.target.closest(".op-rk"); if (!r) return; drag = r.dataset.m; r.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", drag); });
    rk.addEventListener("dragover", e => { if (!drag) return; e.preventDefault(); const r = e.target.closest(".op-rk"); if (!r || r.dataset.m === drag) return;
      const box = r.getBoundingClientRect(), from = G.ob.prio.indexOf(drag), to = G.ob.prio.indexOf(r.dataset.m) + (e.clientY > box.top + box.height / 2 ? 1 : 0), at = to > from ? to - 1 : to;
      if (at === from) return; G.ob.prio.splice(from, 1); G.ob.prio.splice(at, 0, drag); obpRankSoft(rk); });
    const end = () => { if (!drag) return; drag = null; obpRankDraw(pg); };
    rk.addEventListener("drop", e => { e.preventDefault(); end(); }); rk.addEventListener("dragend", end); }
  if (obpK() === "done" && !obpAth) fetch("athletes.json").then(r => r.ok ? r.json() : []).catch(() => []).then(a => { obpAth = a; const f = $("obpFact"); if (f && G.ob) f.querySelector("p").innerHTML = obpFact(); });
}
let obpBusy = 0;
function obpShow(first) {
  const st = $("obpStage"); if (!st) return;
  const old = st.querySelector(".op-page:not(.leaving)"), pg = document.createElement("div");
  pg.className = "op-page" + (G.ob.dir < 0 ? " back" : "") + (old && !first ? " after" : ""); pg.innerHTML = obpPage();
  if (old) { old.classList.add("leaving"); if (G.ob.dir < 0) old.classList.add("back"); setTimeout(() => old.remove(), 170); }
  st.append(pg); obpWire(pg); obpChrome();
  if (!first) $("onboard").scrollTo({ top: 0, behavior: G.reduceMotion ? "auto" : "smooth" });
  const n = pg.querySelector("#obpName"); if (n) setTimeout(() => n.focus({ preventScroll: true }), 120);
}
function obpGo(d) {
  if (d > 0 && !obpValid()) { const g = $("obpGo"); if (g && !G.reduceMotion) g.animate([{ transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], { duration: 240, easing: "ease-out" }); return; }
  if (d > 0 && obpK() === "done") return obFinish();
  const n = G.ob.pc + d; if (n < 0 || n >= OBP.length) return;
  const t = performance.now(); if (t - obpBusy < 160) return; obpBusy = t;
  if (G.ob.age < AGE_ADULT) { G.ob.goals = G.ob.goals.filter(g => g !== "fatloss"); G.ob.styles = (G.ob.styles || []).filter(s => !STYLE_CARDIO[s]); G.ob.cardio = null; }   // under 18: no fat-loss goal, also when the age changes after the goals page
  G.ob.pc = n; G.ob.dir = d; obKeep(); obpShow();   // keep the answers on every page turn: a browser crash fires no pagehide
}
let picked;   // setup.js: the days that a click on a number switched on
const obpDays = () => picked() ? picked() + "Click a day to change it." : "Then pick the days you can train";
function obpStart(el, obPicked) {
  picked = obPicked;
  G.ob.pc = G.ob.pc || 0; G.ob.gym = G.ob.gym || "";
  el.classList.add("obpc");
  el.innerHTML = `<div class="op-mx open"><div class="op-bg" aria-hidden="true">${[["#FF5A1F", -4, 44, 150, 240], ["#19D3DA", 15, 46, 60, 60], ["#FF2E7E", 88, 72, 80, 80], ["#FF5A1F", 92, 6, 100, 320], ["#262626", 66, 80, 300, 160], ["#19D3DA", 48, 90, 44, 44]].map(([c, x, y, w, h], n) => `<i style="left:${x}%;top:${y}%;width:${w}px;height:${h}px;background:${c};transform:rotate(${(n % 2 ? -1 : 1) * 8}deg)"></i>`).join("")}</div>
    <nav class="op-rail" tabindex="0" aria-label="Setup steps"><img src="icons/lockup.svg" alt="">${OBP.slice(1).map(([, l]) => `<div class="op-rs"><b>${l}</b><small></small></div>`).join("")}<div class="op-rnote">You can change every answer later in Me.</div></nav>
    <div class="op-wrap"><div class="op-stage" id="obpStage"></div><div class="op-keys"></div></div>
    <div class="op-side" aria-hidden="true"><div class="op-app"></div><div class="op-capn">Your Today screen, built from your answers as you go.</div></div></div>`;
  obpShow(true);
}
/* clicks inside the PC setup (called from the setup click handler, which catches every button in #onboard) */
function obpClick(b) {
  const pg = b.closest(".op-page"), a = b.dataset.pa;
  if (a === "next") return obpGo(1); if (a === "back") return obpGo(-1); if (a === "skip") return obFinish(true);
  if (a === "guard") { G.ob.guard = !G.ob.guard; b.classList.toggle("on", G.ob.guard); b.setAttribute("aria-pressed", G.ob.guard); return obpRefresh(pg); }
  if (a === "gymfind") { b.textContent = "…"; getPos().then(pos => { if (!G.ob) return; G.ob.gymPos = pos; b.textContent = pos ? "✓" : "Find"; const t = $("obpGymT"); if (t) t.textContent = obpGymTxt(); }); return; }
  if (a === "install" && G.obInstall) { G.obInstall.prompt(); G.obInstall.userChoice.then(c => { const ic = (pg || document).querySelector(".mo-insic");   // OB25: the icon drops into place
      if (c && c.outcome === "accepted" && ic && !G.reduceMotion && ic.animate) return ic.animate([{ transform: "translateY(-48px) rotate(-20deg)", opacity: 0 }, { transform: "translateY(0) scale(1.15,.85)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], { duration: 640, easing: "ease-in" }).finished.catch(() => {}); }).finally(() => { G.obInstall = null; if (G.ob) obpShow(true); }); return; }
  if (a === "themes") return obThemeSheet(true);
  if (b.dataset.obthx) return obThemeSheet(false);
  if (b.dataset.obskin) { G.ob.skin = settings.skin = b.dataset.obskin; saveSettings(); applyTheme(); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b));
    const sw = document.querySelector("#onboard .obthsw"); if (sw) sw.className = "obthsw th-" + G.ob.skin; if ($("obSkinN")) $("obSkinN").textContent = (SKINS[G.ob.skin] || [""])[0]; setTimeout(() => obThemeSheet(false), 380); return; }
  if (!pg) return;
  const mark = sel => pg.querySelectorAll(sel).forEach(q => { const on = q === b; q.classList.toggle("on", on); q.setAttribute("aria-pressed", on); });
  if (b.dataset.pk) { const k = b.dataset.pk; G.ob[k] = k === "mins" ? +b.dataset.v : b.dataset.v; mark(`[data-pk="${k}"]`); if (k === "gender") GN_SIZE(G.ob, b.dataset.v); if (k === "start") G.ob.start = b.dataset.v; if (k === "wear") obpWearTip(pg); }
  if (b.dataset.psty) { delete G.ob.styAuto; const v = b.dataset.psty, n = G.ob.styles.indexOf(v); if (n >= 0) { if (G.ob.styles.length > 1) G.ob.styles.splice(n, 1); } else { if (G.ob.styles.length >= 2) G.ob.styles.shift(); G.ob.styles.push(v); }
    $("obpSty").innerHTML = obpSty(); $("obpCd").innerHTML = obpCd(); return; }
  if (b.dataset.pcd) { G.ob.cardio = b.dataset.pcd === "1"; $("obpCd").innerHTML = obpCd(); return; }
  if (b.dataset.goal) { const g = b.dataset.goal, i = G.ob.goals.indexOf(g); i >= 0 ? G.ob.goals.splice(i, 1) : G.ob.goals.push(g);
    pg.querySelectorAll(".op-tile").forEach(q => { const on = G.ob.goals.includes(q.dataset.goal); q.classList.toggle("on", on); q.setAttribute("aria-pressed", on); q.querySelector("em").textContent = on ? "✓" : ""; });
    if ($("obpSty")) { $("obpSty").innerHTML = obpSty(); $("obpCd").innerHTML = obpCd(); } }
  if (b.dataset.focus) { G.ob.focus = b.dataset.focus; const f = OB_FOCUS.find(x => x[0] === G.ob.focus); if (f && f[3]) G.ob.prio = f[3].filter(m => OB_MUSCLES.includes(m)).concat(OB_MUSCLES.filter(m => !f[3].includes(m))); mark("[data-focus]"); return obpRankDraw(pg); }
  if (b.dataset.mv) { const m = b.dataset.m, d = +b.dataset.mv, i = G.ob.prio.indexOf(m), j = i + d; if (j < 0 || j >= G.ob.prio.length) return; G.ob.prio.splice(i, 1); G.ob.prio.splice(j, 0, m); return obpRankDraw(pg, m, d); }
  if (b.dataset.nd) { G.ob.wdays = (SPLIT_DAYS[+b.dataset.nd] || []).slice(); G.ob.split = ""; G.ob.start = ""; mark("[data-nd]"); pg.querySelectorAll("[data-day]").forEach(q => { const on = G.ob.wdays.includes(+q.dataset.day); q.classList.toggle("on", on); q.setAttribute("aria-pressed", on); }); }
  if (b.dataset.day) { const n = +b.dataset.day; G.ob.wdays = G.ob.wdays.includes(n) ? G.ob.wdays.filter(x => x !== n) : [...G.ob.wdays, n].sort((x, y) => x - y); b.classList.toggle("on", G.ob.wdays.includes(n)); b.setAttribute("aria-pressed", G.ob.wdays.includes(n)); G.ob.split = ""; G.ob.start = "";
    pg.querySelectorAll("[data-nd]").forEach(q => { const on = +q.dataset.nd === G.ob.wdays.length; q.classList.toggle("on", on); q.setAttribute("aria-pressed", on); }); }
  if (b.dataset.nd || b.dataset.day) { G.ob.picked = !!b.dataset.nd; $("obpDays").textContent = obpDays(); }
  if (b.dataset.split) { G.ob.split = b.dataset.split; mark("[data-split]"); $("obpKit").innerHTML = obpKit(); }
  if (b.dataset.pk === "hurt") { if (G.ob.hurt !== "yes") G.ob.sore = []; $("obpKit").innerHTML = obpKit(); }
  if (b.dataset.psore) { const v = b.dataset.psore; G.ob.sore = (G.ob.sore || []).includes(v) ? G.ob.sore.filter(x => x !== v) : [...(G.ob.sore || []), v]; $("obpKit").innerHTML = obpKit(); }
  if (b.dataset.psw) { const k = b.dataset.psw, on = settings[k] === false; settings[k] = on; saveSettings(); b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); if (k === "sound" && on) { audioInit(); beep(); } }
  const sg = b.closest("[data-pseg]"); if (sg) { const k = sg.dataset.pseg; sg.querySelectorAll("button").forEach(q => { const on = q === b; q.classList.toggle("on", on); q.setAttribute("aria-pressed", on); }); obpPill(sg);
    if (k === "theme") { settings.theme = b.dataset.v; saveSettings(); themeFx(b, applyTheme); }
    else { G.ob[k] = b.dataset.v; const box = pg.querySelector(k === "hu" ? "#obpH" : "#obpW"); if (box) { box.innerHTML = k === "hu" ? obpH() : obpW(); box.classList.remove("bad");
      if (k === "wu" && !G.reduceMotion && box.animate) box.animate([{ transform: "rotateX(80deg)", opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" }); } } }   // ME3: the numbers flip to the new unit
  obpRefresh(pg);
}
document.addEventListener("keydown", e => {
  if (!G.ob || G.ob.pc == null || !$("onboard")?.classList.contains("obpc") || document.querySelector("#onboard .obthsheet")) return;
  if (e.target.tagName === "INPUT" && e.key !== "Enter" && e.key !== "Escape") return;
  if (e.key === "Enter" && (e.target.tagName !== "BUTTON" || e.target.matches(".op-tile.on"))) { e.preventDefault(); obpGo(1); }
  else if (e.key === "Escape") obpGo(-1);
  else if (obpK() === "goals" && /^[1-8]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { const t = document.querySelectorAll("#onboard .op-page:not(.leaving) .op-tile")[+e.key - 1]; if (t) t.click(); }
});
return { obpStart, obpClick, obpNutri, obpShow };
};
