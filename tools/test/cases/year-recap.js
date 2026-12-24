// AF46 Year in Iron, AF47 training type, AF170 next-year goals, AF171 best five of the month, AF173 recap quiz (recap.js).
// A fixture year: two earlier blocks (D.hist) and weeks 1-3 of this block, with "Done at" stamps, gyms, badges and wearable days.
// SHOTS=1 also saves a screenshot of every story page at 320, 390 and 1440 wide into the AF build folder.
const { open } = require("../lib.js"); const fs = require("fs");
let fail = 0; const ok = (c, m, x) => { console.log((c ? "PASS " : "FAIL ") + m + (x !== undefined ? "  " + JSON.stringify(x) : "")); if (!c) fail++; };
const SHOT = process.env.SHOTS ? "/mnt/project-files/App fixes/AF build/recap/" : null;
const DAYS = { D1: 0, D2: 1, D3: 2, D4: 3, D5: 4, D6: 5 };
const PLAN = { D1: [["Incline DB press (30 deg)", 30], ["Converging chest press machine", 60], ["Pec deck", 50], ["Cable lateral raise", 10], ["Overhead cable triceps extension", 20]],
  D2: [["Hack squat", 100], ["Leg press (feet low)", 150], ["Romanian deadlift", 80], ["Lying leg curl", 40], ["Standing calf raise", 60]],
  D3: [["Weighted pull-up", 10], ["Seated cable row", 60], ["Lat pulldown - neutral close grip", 55], ["Preacher curl (machine or EZ)", 25], ["Reverse pec deck", 40]] };
const BASE = Object.fromEntries(Object.values(PLAN).flat());
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
let expTon = 0, expSess = new Set(), expWk27 = new Set();
function row(w, day, name, load, date, hh, k) {
  const v = Array(48).fill(""); v[0] = String(w); v[1] = day; v[2] = name; v[3] = "3"; v[4] = "8-10"; v[5] = "2"; v[7] = String(load); v[26] = name;
  [[9, 2], [8, 1], [7, 1]].forEach(([r, rir], j) => { v[8 + 2 * j] = String(r); v[9 + 2 * j] = String(rir); });
  if (k !== 4 || w % 2) v[47] = iso(date) + "T" + String(hh).padStart(2, "0") + ":" + String(10 + k * 9).padStart(2, "0");   // a few rows with no stamp: the planned day is used
  if (date.getFullYear() === 2026) { expTon += load * 24; expSess.add(iso(date) + day + w + (date < new Date(2026, 11, 1) ? "h" : "")); } else expWk27.add(iso(add(date, -((date.getDay() + 6) % 7))));
  return v;
}
function block(start, weeks, skip, grow0) {
  const log = []; for (let w = 1; w <= weeks; w++) { if (skip.includes(w)) continue; for (const day of ["D1", "D2", "D3"]) PLAN[day].forEach(([n, b], k) => {
    const date = add(start, (w - 1) * 7 + DAYS[day]), g = 1 + (grow0 + w) * 0.012, hh = w % 4 === 0 ? 19 : 6;
    log.push(row(w, day, n, Math.round(b * g / 2.5) * 2.5, date, hh, k)); }); }
  return log;
}
const B1 = block(new Date(2026, 0, 5), 12, [], 0), B2 = block(new Date(2026, 5, 1), 22, [9], 14);   // blocks start on a Monday, as "Start the next block" does
const mut = D => {
  D.hist = [{ n: 1, start: "2026-01-05", log: B1 }, { n: 2, start: "2026-06-01", log: B2 }];
  for (const v of D.log) { const w = +v[0]; if (w < 1 || w > 3 || !DAYS.hasOwnProperty(v[1])) continue;
    while (v.length < 48) v.push(""); const name = v[26] || v[2], b = BASE[name] || 20, date = add(new Date(2026, 11, 14), (w - 1) * 7 + DAYS[v[1]]);
    const r = row(w, v[1], name, Math.round(b * 1.5 / 2.5) * 2.5, date, 7, 0); for (let k = 7; k < 48; k++) if (k !== 26 && r[k] !== "") v[k] = r[k]; }
  for (let i = 0; i < 24; i++) { const r = D.daily[i] || (D.daily[i] = []); while (r.length < 50) r.push(""); r[49] = "9000"; r[28] = "7.5"; }
};
const gymsS = { gyms: [{ id: "g1", name: "Iron Works" }, { id: "g2", name: "PureGym Leeds" }, { id: "g3", name: "Hotel gym Lisbon" }], gymMain: "g1" };
const marks = { "2026-06-01": { gym: "g2" }, "2026-06-02": { gym: "g2" }, "2026-08-10": { gym: "g3" }, "2026-12-14": { gym: "g2" } };
const text = h => h.ev(`[...document.querySelectorAll("#rcap .rc-pg")].map(e => e.innerText).join(" | ")`);
const pageIds = h => h.ev(`recApi.cur ? recApi.cur.P.map(p => p.id) : []`);
const goTo = (h, id) => h.ev(`(() => { const i = recApi.cur.P.findIndex(p => p.id === ${JSON.stringify(id)}); if (i < 0) return false; recApi.show(i); return true; })()`);
async function shots(h, kind, tag) {
  if (!SHOT) return; fs.mkdirSync(SHOT, { recursive: true });
  await h.ev(`recApi.open(${JSON.stringify(kind)}); ${kind === "five" ? 'document.querySelector("[data-rcmo=\'-1\']").click();' : ""} 1`); const ids = await pageIds(h);
  for (let i = 0; i < ids.length; i++) { await h.ev(`recApi.show(${i}); 1`); await h.page.waitForTimeout(1100);
    await h.page.screenshot({ path: SHOT + `${tag}-${kind}-${String(i + 1).padStart(2, "0")}-${ids[i]}.png` }); }
  await h.ev(`recApi.close(); 1`);
}
(async () => {
  const ls = { "gl.marks": marks };
  // ===== phone, 10 Jan 2027 (recap season: the year shown is 2026) =====
  let h = await open({ hash: "#progress", now: "2027-01-10T10:00:00", mut, settings: gymsS, ls, dsf: SHOT ? 2 : 1 });
  await h.page.waitForFunction(() => document.querySelector(".rc-entry"), null, { timeout: 15000 }).catch(() => {});
  ok(await h.ev(`(() => { const v = [...document.querySelector("#view").children], i = v.findIndex(e => e.matches(".rc-entry")), n = e => e.getClientRects().length; if (!recApi || i !== v.length - 1 || !n(v[i].querySelector("summary"))) return false; v[i].querySelector("summary").click(); return [...v[i].querySelectorAll("[data-recap]")].every(n); })()`), "US46 (Kyle 24 Dec, replaces the AF46 place): the recap is the last line of the phone's Overview and opens to its three buttons");
  ok(await h.ev(`document.querySelectorAll(".rc-entry").length === 1 && /Your 2026 in iron/.test(document.querySelector(".rc-entry").innerText)`), "the card names the year that is ending (2026)");
  ok(await h.ev(`hrows.length > 0`), "the fixture has earlier blocks (hrows)", await h.ev(`hrows.length`));
  const st = await h.ev(`(() => { const s = recApi.stats(new Date(2026, 0, 1), new Date(2027, 0, 1)); return { n: s.n, ton: Math.round(s.ton), run: s.run.n, wks: s.wks.length, hrs: s.hrs.length, gyms: Object.keys(s.gymN).length, gymN: s.gymN, recs: s.recs.length }; })()`);
  ok(Math.abs(st.ton - expTon) < 1, "AF46: total lifted adds every block of the year, and only that year", { got: st.ton, want: expTon });
  ok(st.n === expSess.size, "AF46: sessions counted from all blocks", { got: st.n, want: expSess.size });
  ok(st.run === 13, "AF46: longest run of weeks with training = 13 (block 2 weeks 10 to 22; week 9 had no session)", st.run);
  ok(st.gyms === 3, "AF46: places trained from the day's gym marks (3 gyms)", st);
  ok(st.recs > 5, "AF46: new bests of the year come from records()", st.recs);
  // ill week bridges the run (Attendance Part 4.1)
  const run2 = await h.ev(`(() => { settings.illLog = [["2026-07-27", "2026-07-29"]]; const r = recApi.stats(new Date(2026, 0, 1), new Date(2027, 0, 1)).run.n; settings.illLog = []; return r; })()`);
  ok(run2 === 21, "a week marked ill does not end the run (8 + 13 weeks)", run2);
  const run3 = await h.ev(`(() => { settings.holdLog = [["2026-07-27", "2026-07-29"]]; const r = recApi.stats(new Date(2026, 0, 1), new Date(2027, 0, 1)).run.n; settings.holdLog = []; return r; })()`);
  ok(run3 === 21, "a week on Hold progress does not end the run, as on Today", run3);
  // the story
  await h.ev(`document.querySelector("[data-recap=year]").click(); 1`); await h.page.waitForTimeout(300);
  const ids = await pageIds(h);
  ok(await h.ev(`!!document.querySelector("#rcap[role=dialog][aria-modal=true]") && document.activeElement && document.activeElement.matches("[data-rcx]")`), "the story opens as a dialog with focus on Close");
  for (const id of ["cover", "total", "sessions", "run", "q-jump", "best", "jump", "q-months", "months", "gyms", "wear", "q-type", "type", "traits", "sum", "goals"]) ok(ids.includes(id), "AF46 page: " + id);
  ok(ids.indexOf("q-jump") === ids.indexOf("jump") - 2 || ids.indexOf("q-jump") < ids.indexOf("jump"), "AF173: the lift question comes before the jumps page");
  ok(ids.indexOf("q-months") === ids.indexOf("months") - 1 && ids.indexOf("q-type") === ids.indexOf("type") - 1, "AF173: each question sits right before its answer page");
  // walk every page with Next and collect the text
  await h.ev(`reduceMotion = true; recApi.show(0); 1`);   // numbers count up otherwise; the text is read at once
  let all = ""; for (let i = 0; i < ids.length; i++) { all += " | " + await text(h); if (i < ids.length - 1) await h.ev(`document.querySelector("[data-rcgo='1']").click(); 1`); }
  ok(/Total lifted[\s\S]*kg/i.test(all) && all.includes(Math.round(expTon / 1000).toLocaleString("en-GB") + " tonnes"), "AF46: total lifted page in kg and tonnes", all.slice(0, 400));
  ok(/Weeks you marked as ill did not end the run/.test(all) && /13\s*weeks in a row/i.test(all.replace(/\n/g, " ")), "AF46: run page in weeks, never days", all.match(/Longest run[^|]*/));
  ok(/Iron Works|PureGym Leeds/.test(all) && /Hotel gym Lisbon/.test(all), "AF46: gym names on the places page");
  ok(/[\d,]+ steps|Over \d+ days with steps/.test(all.replace(/\n/g, " ")), "wearable steps page while a wearable is linked");
  ok(!/\b(missed|lose|losing|lost|slip|fall behind|fail|failed|should|must|streak)\b/i.test(all), "no loss words, no 'missed', no streak words on any page (Attendance Part 4.2/4.3)", (all.match(/\b(missed|lose|losing|lost|slip|fall behind|fail|failed|should|must|streak)\b/ig) || []));
  ok(!/\bday(s)? in a row\b/i.test(all), "no daily-run framing");
  await h.ev(`reduceMotion = false; 1`);
  const P = await h.ev(`(() => { const s = recApi.stats(new Date(2026, 0, 1), new Date(2027, 0, 1)); return recApi.persona(s); })()`);
  ok(P && /^[HV][FM][LX][SW]$/.test(P.code) && P.name && P.ax.length === 4, "AF47: a training type from 4 scales (16 types)", P && { code: P.code, name: P.name });
  ok(P && P.ax.every(a => /\d/.test(a.why)), "AF47: every scale shows the numbers that earned it", P && P.ax.map(a => a.why));
  ok(P && P.tr.some(t => t.n === "Early Bird" && /\d+% .*before 9:00/.test(t.line)), "AF47: Early Bird trait from the Done at times, with its share", P && P.tr.map(t => t.n));
  ok(P && P.tr.length >= 2 && P.tr.every(t => /\d/.test(t.line)), "AF47: traits each carry a number", P && P.tr);
  // quiz: the answer is hidden until a pick
  await goTo(h, "q-jump"); await h.page.waitForTimeout(100);
  const q0 = await h.ev(`({ t: document.querySelector(".rc-ans").innerText, n: document.querySelectorAll(".rc-opt").length, cur: recApi.cur.P[recApi.cur.i].id })`);
  ok(q0.cur === "q-jump" && q0.n === 3 && /Show the answer/i.test(q0.t), "AF173: 3 options and no answer before a pick", q0);
  const okName = await h.ev(`recApi.cur.P[recApi.cur.i].q.ok`);
  await h.ev(`[...document.querySelectorAll(".rc-opt")].find(b => b.dataset.rcq !== ${JSON.stringify(okName)}).click(); 1`);
  const q1 = await h.ev(`({ t: document.querySelector(".rc-ans").innerText, ok: (document.querySelector(".rc-opt.ok") || {}).dataset?.rcq, no: !!document.querySelector(".rc-opt.no") })`);
  ok(/Not this time/.test(q1.t) && /up \d+%/.test(q1.t) && q1.ok === okName && q1.no, "AF173: a wrong pick shows the right lift and its % jump", q1);
  const J = await h.ev(`(() => { const s = recApi.stats(new Date(2026, 0, 1), new Date(2027, 0, 1)); return recApi.jumps(s).map(j => [j.li.k, Math.round(j.p)]); })()`);
  ok(J.length >= 3 && J[0][0] === okName.replace("°)", " deg)") || J[0][0] === okName, "AF173: the right answer is the lift with the biggest jump", J.slice(0, 3));
  await goTo(h, "cover"); await h.page.waitForTimeout(1000); ok(await h.ev(`document.querySelector(".rc-big").textContent`) === "2026", "the cover shows the year as 2026, not counted up to 2,026", await h.ev(`document.querySelector(".rc-big").textContent`));
  await goTo(h, "total"); ok(await h.ev(`document.querySelector(".rc-big").dataset.n`) === String(expTon), "the count-up runs to the full total (897,600, not 897.6)", await h.ev(`document.querySelector(".rc-big").dataset.n`));
  // keyboard
  await h.page.keyboard.press("ArrowRight"); ok(await h.ev(`recApi.cur.P[recApi.cur.i].id !== "q-jump"`), "Arrow right goes to the next page");
  await h.page.keyboard.press("Escape"); ok(await h.ev(`!document.querySelector("#rcap") && !document.documentElement.classList.contains("rc-open")`), "Escape closes the story");
  // share picture
  await h.ev(`recApi.open("year"); 1`); await h.ev(`document.querySelector("[data-rcgo='1']").click(); 1`);
  await h.ev(`document.querySelector("[data-rcshare]").click(); 1`); await h.page.waitForSelector(".rc-img img", { timeout: 5000 }).catch(() => {});
  const img = await h.ev(`(() => { const i = document.querySelector(".rc-img img"); return i ? new Promise(r => { const x = new Image(); x.onload = () => r([x.width, x.height, i.src.slice(0, 22)]); x.src = i.src; }) : null; })()`);
  ok(img && img[0] === 1080 && img[1] === 1920 && img[2] === "data:image/png;base64,", "AF46: share picture drawn on a canvas, 1080 x 1920 PNG", img);
  await h.ev(`recApi.close(); 1`);
  // cards pulled
  const bn = await h.ev(`badges().slice(0, 3).map(b => b[1])`);
  await h.ev(`ls.set("gl.badgesSeen", ${JSON.stringify(bn)}); ls.set("gl.badgeWhen", ${JSON.stringify(Object.fromEntries(bn.map((n, i) => [n, "2026-0" + (i + 3) + "-10"])))}); 1`);
  ok(await h.ev(`recApi.yearPages().P.some(p => p.id === "cards" && p.big === "3")`), "AF46: cards pulled page counts badges earned in 2026", bn);
  // wearable gate
  ok(await h.ev(`(() => { const was = settings.source; settings.source = "None"; const r = recApi.yearPages().P.some(p => p.id === "wear"); settings.source = was; return !r; })()`), "no wearable numbers without a wearable (hasWearable)");
  // under 18: no run counter, no run in the traits or the type text (ADOL: lifetime totals only)
  const teen = await h.ev(`(() => { settings.age = 16; const r = recApi.yearPages(); const out = { ids: r.P.map(p => p.id), txt: JSON.stringify(r.P) }; delete settings.age; return out; })()`);
  ok(!teen.ids.includes("run") && !/in a row|Long Run|of up to/.test(teen.txt), "under 18: no run of weeks anywhere", teen.ids);
  ok(!/body ?weight|bodyweight|BMI|top \d+%|than other|percentile/i.test(teen.txt), "under 18: no body weight and no comparison with others");
  // reduced motion
  await h.ev(`recApi.open("year"); 1`); await goTo(h, "months"); await h.page.waitForTimeout(50);
  const an1 = await h.ev(`getComputedStyle(document.querySelector(".rc-bars i")).animationName`);
  await h.ev(`recApi.close(); reduceMotion = true; recApi.open("year"); 1`); await goTo(h, "months");
  const an2 = await h.ev(`({ a: getComputedStyle(document.querySelector(".rc-bars i")).animationName, c: document.querySelector("#rcap").className })`);
  ok(an1 === "rc-grow" && an2.a === "none" && /rc-rm/.test(an2.c), "motion follows the reduced-motion setting", [an1, an2]);
  await h.ev(`recApi.close(); reduceMotion = false; 1`);
  // AF171 best five: 10 Jan opens on January (the month so far); Month before goes to December 2026
  await h.ev(`document.querySelector("[data-recap=five]").click(); 1`);
  ok(await h.ev(`recApi.cur.title === "Best five of January 2027"`), "AF171: after the 7th the story opens on the month so far", await h.ev(`recApi.cur.title`));
  await h.ev(`document.querySelector("[data-rcmo='-1']").click(); 1`);
  const bf = await h.ev(`({ t: recApi.cur.title, ids: recApi.cur.P.map(p => p.id), ks: recApi.cur.P.map(p => p.k), al: document.querySelector("#rcap").getAttribute("aria-label") })`);
  ok(bf.t === "Best five of December 2026" && bf.al === bf.t && bf.ids.filter(i => /^bf-\d$/.test(i)).length === 5 && bf.ids.includes("bf-sum"), "AF171: Month before: cover, 5 moments and a summary for December", bf);
  ok(bf.ks.some(k => /New best/.test(k)) && bf.ks.some(k => /Biggest session/.test(k)), "AF171: moments include new bests and the biggest session", bf.ks);
  ok(await h.ev(`document.querySelector("[data-rcmo='1']").disabled === false`), "AF171: Month after can go back to January");
  await h.ev(`recApi.close(); 1`);
  const jun = await h.ev(`(() => { recApi.close(); return recApi.bestFive(new Date(2026, 5, 1)).P.map(p => p.k + ": " + p.l); })()`);
  ok(jun.some(k => /New gym.*PureGym Leeds/.test(k)), "AF171: a first session at a new gym is a moment (June)", jun);
  // AF170 goals for 2027 (10 Jan 2027: the goal year is 2027; week 3 of this block is in 2027)
  await h.ev(`document.querySelector("[data-recap=goals]").click(); 1`);
  const setSel = (i, v) => h.ev(`(() => { const s = document.querySelector('select[data-g="${i}"]'); s.value = "${v}"; s.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`);
  const setIn = (i, f, v) => h.ev(`(() => { const s = document.querySelector('input[data-g="${i}"][data-f="${f}"]'); s.value = ${JSON.stringify(String(v))}; s.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`);
  await setSel(0, "lift"); await setIn(0, "ex", "Belt squat"); await setIn(0, "kg", 30); await setIn(0, "r", 5);
  await setSel(1, "weeks"); await setIn(1, "n", 40); await setSel(2, "text"); await setIn(2, "t", "Learn to do a pistol squat");
  await h.ev(`document.querySelector("[data-rcgoals] [type=submit]").click(); 1`); await h.page.waitForTimeout(100);
  const gs = await h.ev(`JSON.stringify(settings.yrGoals)`);
  ok(/"2027":\[\{"k":"lift","ex":"Belt squat","kg":30,"r":5\},\{"k":"weeks","n":40\},\{"k":"text","t":"Learn to do a pistol squat","done":false\}\]/.test(gs), "AF170: 3 goals saved in settings for 2027", gs);
  const gp = await h.ev(`[...document.querySelectorAll(".rc-gp")].map(e => e.innerText)`);
  ok(gp.length === 3 && /Mark as done/i.test(gp[2]) && /Done\. Best so far in 2027: 30 kg × 9/.test(gp[0]) && gp[1].includes(expWk27.size + " of 40 so far in 2027"), "AF170: progress from the 2027 Log under each goal", [gp, [...expWk27]]);
  await h.ev(`document.querySelector("[data-rcdone]").click(); 1`);
  ok(await h.ev(`settings.yrGoals[2027][2].done === true`), "AF170: an own-words goal can be marked done");
  await h.ev(`document.querySelector(".rc-goals [data-rcshare]").click(); 1`); await h.page.waitForSelector(".rc-img img", { timeout: 5000 }).catch(() => {});
  ok(await h.ev(`!!document.querySelector(".rc-img img")`), "AF170: goals share card");
  await h.ev(`recApi.close(); 1`);
  const bad = await h.ev(`(() => { recApi.open("goals"); const s = document.querySelector('select[data-g="0"]'); s.value = "weeks"; s.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector('input[data-g="0"][data-f="n"]').value = ""; document.querySelector("[data-rcgoals] [type=submit]").click(); const t = document.querySelector(".rc-err").innerText; recApi.close(); return t; })()`);
  ok(/Goal 1: add a number/.test(bad), "AF170: a goal with no number is not saved and says why", bad);
  // review fixes: a goal value that rounds to 0 is refused (it would show "Done. 0 of 0")
  const tiny = await h.ev(`(() => { recApi.open("goals"); const s = document.querySelector('select[data-g="0"]'); s.value = "sess"; s.dispatchEvent(new Event("input", { bubbles: true })); const i = document.querySelector('input[data-g="0"][data-f="n"]'); i.value = "0.3"; i.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("[data-rcgoals] [type=submit]").click(); const t = document.querySelector(".rc-err").innerText; recApi.close(); return { t, g: JSON.stringify(settings.yrGoals[2027]) }; })()`);
  ok(/Goal 1: add a number above 0/.test(tiny.t) && !/"n":0/.test(tiny.g), "AF170: a goal of 0.3 sessions is refused, not saved as 0 and done", tiny);
  // review fixes: a lift goal counts any set of a session, not only the session's top set (35 x 5 under a 37.5 x 3 top set)
  const anyset = await h.ev(`(() => { const y = rows.find(x => keyOf(x) === "Belt squat" && x.week === 3 && loggedSets(x)); if (!y) return "no row"; const was = JSON.stringify(y.s);
    y.s[0].load = "37.5"; y.s[0].reps = "3"; y.s[1].load = "35"; y.s[1].reps = "5";
    const r = recApi.gProg({ k: "lift", ex: "Belt squat", kg: 35, r: 5 }, 2027); JSON.parse(was).forEach((z, i) => Object.assign(y.s[i], z)); return r; })()`);
  ok(anyset && anyset.done === true, "AF170: 35 kg x 5 counts as done when 37.5 x 3 was the top set of the same session", anyset);
  // review fixes: Mark as done keeps unsaved edits to the other goals
  const keep = await h.ev(`(() => { recApi.open("goals"); const i = document.querySelector('input[data-g="1"][data-f="n"]'); i.value = "45"; i.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("[data-rcdone]").click(); const v = (document.querySelector('input[data-g="1"][data-f="n"]') || {}).value; const d = settings.yrGoals[2027][2].done;
    document.querySelector("[data-rcgoals] [type=submit]").click(); const out = { v, d, saved: settings.yrGoals[2027][1].n, done2: settings.yrGoals[2027][2].done }; recApi.close(); return out; })()`);
  ok(keep.v === "45" && keep.saved === 45 && keep.done2 === keep.d, "AF170: Mark as done keeps an unsaved edit to another goal, and a later save keeps the done mark", keep);
  // review fixes: the story title wraps, never cut with an ellipsis
  const topFit = async () => { const out = []; for (const k of ["year", "five"]) { await h.ev(`recApi.open("${k}"); ${k === "five" ? 'document.querySelector("[data-rcmo=\'-1\']").click();' : ""} 1`);
    out.push(await h.ev(`(() => { const b = document.querySelector(".rc-top b"), bs = [...document.querySelectorAll(".rc-top .rc-ib")].map(x => Math.round(x.getBoundingClientRect().height)), cs = getComputedStyle(b); return { t: b.textContent, cut: b.scrollWidth > b.clientWidth + 1 || cs.whiteSpace === "nowrap" || (cs.overflow !== "visible" && b.scrollHeight > b.clientHeight + 1), bs }; })()`)); await h.ev(`recApi.close(); 1`); } return out; };
  const top390 = await topFit();
  ok(top390.every(x => !x.cut && x.bs.every(n => n === 44)), "390 px: the story titles show in full and the top buttons stay 44 px", top390);
  ok(!h.errs.length, "no page errors", h.errs);
  // screenshots 390
  await shots(h, "year", "390"); await shots(h, "five", "390"); await shots(h, "goals", "390");
  if (SHOT) { await h.ev(`location.hash = "#progress"; 1`); await h.page.waitForTimeout(600); await h.page.screenshot({ path: SHOT + "390-progress-entry.png" }); }
  await h.browser.close();

  // ===== 320 px: nothing wider than the screen =====
  h = await open({ hash: "#progress", now: "2027-01-10T10:00:00", mut, settings: gymsS, ls, vp: [320, 640], dsf: SHOT ? 2 : 1 });
  await h.page.waitForFunction(() => document.querySelector(".rc-entry"), null, { timeout: 15000 }).catch(() => {});
  ok(await h.ev(`(() => { const e = document.querySelector(".rc-entry"), r = e.getBoundingClientRect(); return r.right <= innerWidth && [...e.querySelectorAll("*")].every(x => x.getBoundingClientRect().right <= r.right + 0.5); })()`), "320 px: the Progress card and its buttons fit");
  const wide = [];
  for (const k of ["year", "five", "goals"]) { await h.ev(`recApi.open("${k}"); 1`); const n = (await pageIds(h)).length;
    for (let i = 0; i < n; i++) { const w = await h.ev(`(() => { const f = document.querySelector(".rc-frame"), out = [...document.querySelectorAll("#rcap *")].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName); return out.length ? recApi.cur.P[recApi.cur.i].id + ":" + out.slice(0, 3).join(",") : ""; })()`); if (w) wide.push(w);
      if (i < n - 1) await h.ev(`document.querySelector("[data-rcgo='1']").click(); 1`); }
    await h.ev(`recApi.close(); 1`); }
  ok(!wide.length, "320 px: no story page is wider than the screen", wide);
  const top320 = await topFit();
  ok(top320.every(x => !x.cut && x.bs.every(n => n === 44)), "320 px: the story titles show in full and the top buttons stay 44 px", top320);
  ok(!h.errs.length, "no page errors at 320", h.errs);
  await shots(h, "year", "320"); await shots(h, "five", "320"); await shots(h, "goals", "320");
  await h.browser.close();

  // ===== after the season (1 Mar 2027): a strip at the bottom with the goals line =====
  h = await open({ hash: "#progress", now: "2027-03-01T10:00:00", mut, settings: Object.assign({ yrGoals: { 2027: [{ k: "lift", ex: "Belt squat", kg: 30, r: 5 }, { k: "sess", n: 100 }] } }, gymsS), ls });
  await h.page.waitForFunction(() => document.querySelector(".rc-entry"), null, { timeout: 15000 }).catch(() => {});
  await h.ev(`document.querySelector(".rc-entry details").open = true, 1`); const off = await h.ev(`({ last: document.querySelector("#view").lastElementChild.classList.contains("rc-entry"), slim: document.querySelector(".rc-entry").classList.contains("slim"), n: document.querySelectorAll(".rc-entry").length, t: document.querySelector(".rc-entry").innerText })`);
  ok(off.last && off.slim && off.n === 1, "AF46: outside 1 Dec to 15 Jan the recap stays as a strip at the bottom of Progress", off);
  ok(/2027 goals: 1 of 2 done/.test(off.t) && /Year in Iron 2027/.test(off.t), "AF170: the strip shows goal progress during the year", off.t);
  ok(!h.errs.length, "no page errors (March)", h.errs);
  await h.browser.close();

  // ===== PC 1440 =====
  h = await open({ hash: "#progress", now: "2027-01-10T10:00:00", mut, settings: gymsS, ls, vp: [1440, 900], dsf: SHOT ? 2 : 1 });
  await h.page.waitForFunction(() => document.querySelector(".rc-entry"), null, { timeout: 15000 }).catch(() => {});
  await h.ev(`recApi.open("year"); 1`);
  const fr = await h.ev(`(() => { const r = document.querySelector(".rc-frame").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()`);
  ok(fr[0] <= 520 && fr[0] >= 400 && fr[1] <= 900, "PC: the story is a phone-shaped frame in the middle of the screen", fr);
  await h.ev(`recApi.close(); 1`);
  await shots(h, "year", "1440"); await shots(h, "five", "1440"); await shots(h, "goals", "1440");
  if (SHOT) { await h.page.emulateMedia({ colorScheme: "light" }); await h.ev(`document.documentElement.dataset.theme = "light"; recApi.open("year"); 1`); await goTo(h, "best"); await h.page.waitForTimeout(900); await h.page.screenshot({ path: SHOT + "1440-light-year-best.png" });
    await goTo(h, "type"); await h.page.waitForTimeout(900); await h.page.screenshot({ path: SHOT + "1440-light-year-type.png" }); await h.ev(`recApi.close(); location.hash = "#progress"; 1`); await h.page.waitForTimeout(600); await h.page.screenshot({ path: SHOT + "1440-light-progress-entry.png" }); }
  ok(!h.errs.length, "no page errors on PC", h.errs);
  await h.browser.close();
  process.exit(fail ? 1 : 0);
})();
