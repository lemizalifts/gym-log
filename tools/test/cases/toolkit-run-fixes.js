// Toolkit run 21 Dec, findings still open on main 1.276.0: one check each. Research: Periodisation 4.2 and PZ4 (U3), 2.8 (U5),
// Fuel 2.1 (U6), Hypertrophy 2.10 (U3, U8). Kyle's rule: under 18, no comparison with other lifters (U4).
const { open, check } = require("../lib.js");
const fs = require("fs"), path = require("path");
const SRC = ["app.js", "setup.js", "plan.js", "cardio.js", "me.js", "progress.js"].map(f => fs.readFileSync(path.join(__dirname, "..", "..", "..", f), "utf8")).join("\n");
const meet = "2027-03-01", bests = { squat: "200", bench: "140", deadlift: "240" };
(async () => {
  // U3, U8: a Strength-style block from the builder
  let h = await open({ vp: [390, 844], hash: "#plan/build" });
  const pb = await h.ev(`(() => { settings.goals = ["strength"]; settings.styles = ["power"]; const p = pbBuild(Object.assign(pbDefaults(), { exp: "adv", days: 4, mins: 90, kit: "full", style: "power", pri: ["Chest", "Back", "Quads"] }));
    return p.ses.map(s => ({ name: s.name, first: s.ex[0] && s.ex[0].name, ex: s.ex.map(x => [x.name, x.group, s.base.has(x.group)]) })); })()`);
  const firsts = pb.map(s => s.first).join(" | ");
  check("U3: a Strength-style block opens one day with a squat, one with a paused bench press and one with a deadlift", /squat/i.test(firsts) && /paused bench/i.test(firsts) && /deadlift/i.test(firsts) && !/romanian/i.test(pb.find(s => /deadlift/i.test(s.first || "")).first), firsts);
  const short = await h.ev(`[1, 2, 3, 4, 5, 6].map(days => pbBuild(Object.assign(pbDefaults(), { exp: "adv", days, mins: 45, kit: "full", style: "power", lay: "", pri: ["Chest", "Back", "Quads"] })).ses.flatMap(s => s.ex.filter(x => /squat|bench|deadlift/i.test(x.name) && s.ex.indexOf(x) < 3 && /^(Barbell Squat|Low-bar|Paused bench|Conventional deadlift)/.test(x.name)).map(x => x.name)).length)`);
  check("U3: at 45 min a session, 1 to 6 days, the time cap keeps all three lifts", short.every(n => n >= 3), short);
  const off = pb.filter(s => s.ex.some(([, g, b]) => !b && !s.name.toLowerCase().includes(g.toLowerCase()))).map(s => s.name);
  check("U8: a built day that holds a muscle from outside its split names it (Upper 1 + quads)", !off.length, pb.map(s => s.name));
  // W1: a plan with no Pendulum squat never lists Kyle's anchor lifts
  await h.browser.close();
  h = await open({ hash: "#progress/strength", mut: D => D.log.forEach(r => { if (/Pendulum/.test(r[2])) { r[2] = "Goblet squat"; r[26] = "Goblet squat"; } }) });
  await h.page.waitForTimeout(600);
  const lifts = await h.ev(`document.querySelector("#view").innerText`);
  check("W1: Progress › Strength › Lifts names the person's own anchor lifts, not Pendulum squat (D1)", !/Pendulum squat \(D1\)|First-set index/.test(lifts) && /Anchor lifts are the first lift of each plan day: .*Goblet squat/.test(lifts), (lifts.match(/Anchor lifts[^\n]*\n[^\n]*/) || [""])[0].slice(0, 200));
  // A10: a focused control is never fully under the sticky header or the tab bar (390 px Train and Me, PC Me)
  const hidden = async () => h.page.evaluate(async () => { const out = [], top = document.getElementById("top"), tabs = document.querySelector(".tabs");
    for (const el of [...document.querySelectorAll("#view button, #view a[href], #view input, #view summary")].filter(e => e.offsetParent && !e.disabled).slice(0, 80)) {
      el.focus(); await new Promise(r => requestAnimationFrame(r)); if (document.activeElement !== el) continue;
      const r = el.getBoundingClientRect(), t = getComputedStyle(top).position === "sticky" ? top.getBoundingClientRect().bottom : 0, b = tabs && tabs.offsetHeight ? tabs.getBoundingClientRect().top : innerHeight;
      if (r.bottom <= t + 1 || r.top >= b - 1) out.push((el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30)); }
    return out; });
  await h.browser.close();
  let a10 = [];
  for (const [vp, hash] of [[[390, 844], "#train"], [[390, 844], "#me"], [[1280, 800], "#me"]]) { h = await open({ vp, hash }); await h.page.waitForTimeout(700); a10 = a10.concat((await hidden()).map(t => hash + " " + vp[0] + ": " + t)); await h.browser.close(); }
  check("A10: no focused control sits fully under the sticky header or the tab bar", !a10.length, a10.slice(0, 6));
  // W2, W8: Train words a new user can read (week 2 has "0, last set F" rows; no history = coach "Find a load")
  h = await open({ hash: "#train", now: "2026-12-21T09:00:00" }); await h.page.waitForTimeout(700);
  const tr = await h.ev(`(() => { document.querySelectorAll("#view details").forEach(d => d.open = true); return slides(dayRows(week, day)).map((g, k) => { goEx(k, false); return document.querySelector("#view").innerText; }).join("\\n"); })()`);
  check("W2: the coach never asks for a half RIR such as RIR 1.5", !/RIR \d\.\d/.test(tr), (tr.match(/[^\n]*RIR \d\.\d[^\n]*/) || [""])[0]);
  check("W8: Train says Max, last set to failure and Research · grade, never STR, last set F, Book or Feeder", !/^STR$|last set F\b|Book \d|Feeder/m.test(tr) && /last set to failure/.test(tr), (tr.match(/[^\n]*(^STR$|last set F\b|Book \d|Feeder)[^\n]*/m) || [""])[0]);
  // P3 sheetFix: Fix clears every column mark, the session-end columns (gl.grid68) too
  const g68 = await h.ev(`(async () => { const sid = settings.sheetId; for (const k of ["gl.grid48", "gl.grid65", "gl.grid66", "gl.grid68", "gl.eq5cols"]) ls.set(k, { [sid]: 1 });
    hcRes = { bad: [{ fix: 1, t: "Daily", c: "BO", row: 5, want: "Session ended (app)" }] }; try { await sheetFix(); } catch (e) {} return !!(ls.get("gl.grid68", {}) || {})[sid]; })()`);
  check("sheetFix: Fix also clears gl.grid68, so missing session-end columns come back", g68 === false, g68);
  await h.browser.close();
  // W5, W6, W9: the names of places and things match the screen
  check("W5: no text points to Plan › Library (the tab is Exercises)", !/in Plan › Library|from your Library and|matched to the Library|not in the library yet|not in your Library yet/.test(SRC));
  check("W6: Edit plan is in Plan › Program, not Plan › Week", !/Edit plan in Plan › Week/.test(SRC));
  check("W9: setup does not talk about card types before they are shown", !/every card type/.test(SRC));
  // U4: under 18, no meet places, clubs or points
  const teen = { ageOk: { band: "teen", guardian: true, at: "2026-12-21" }, dob: "2010-06-02", age: 16, gender: "male", pl: { date: "", name: "", goal: {}, start: bests } };
  h = await open({ now: "2026-12-27T19:00:00", vp: [375, 812], hash: "#progress/pl", settings: teen }); await h.page.waitForTimeout(900);
  const pl = await h.ev(`document.querySelector("#view").innerText`);
  await h.page.evaluate(() => location.hash = "#progress/strength"); await h.page.waitForTimeout(700);
  const st = await h.ev(`({ chip: !!document.querySelector('[data-sttabs] [data-v="compete"]'), place: !!strengthMore().place, comp: compCard(), u18: u18() })`);
  check("U4: under 18, Progress › SBD shows no clubs and no DOTS, IPF GL or Wilks points", st.u18 && !/\d+ club|DOTS|Wilks|IPF GL/i.test(pl), (pl.match(/[^\n]*(club|DOTS|Wilks)[^\n]*/i) || [""])[0]);
  check("U4: under 18, Strength has no Compete tab, no competition place and no meet levels", !st.chip && !st.place && !st.comp, st);
  await h.browser.close();
  // U5: with a meet date, Train's line and Progress › SBD's Top set this week give the same set
  h = await open({ now: "2026-12-21T09:00:00", hash: "#progress/pl", settings: { trMode: "str", goals: ["strength"], styles: ["power"], pl: { date: meet, name: "", goal: {}, start: bests } } }); await h.page.waitForTimeout(900);
  const sbd = await h.ev(`(document.querySelector("#view .pltri tr:nth-child(3) td.on") || {}).innerText || ""`), trl = await h.ev(`(() => { const d = document.createElement("div"); d.innerHTML = trSbdHtml(); return (d.querySelector(".tst") || {}).textContent || ""; })()`);
  const set = t => (t.replace(/\s+/g, " ").match(/(\d+(?:\.\d+)?)(?: kg)? × (\d+)/) || []).slice(1).join("×");
  check("U5: with a meet date, Train and Progress › SBD show the same set for this week", set(sbd) && set(sbd) === set(trl), { sbd: sbd.replace(/\s+/g, " "), train: trl });
  await h.browser.close();
  // U6: a Lose fat user is told a loss, and the sheet's rate rows hold a loss (Fuel 2.1: 0.5-0.7% of body weight a week)
  h = await open({ now: "2026-12-27T19:00:00", hash: "#progress/body", settings: { nutri: "auto", goals: ["fatloss"], height: 165, gender: "female", age: 45, dob: "1981-03-01", calm: false },
    mut: D => D.daily.slice(0, 14).forEach(r => { r[8] = "80"; r[9] = "80"; }) });
  await h.page.waitForTimeout(700);
  const u6 = await h.ev(`(() => { nutriApply(); render(); return { lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")), txt: document.querySelector("#view").innerText }; })()`);
  check("U6: Lose fat: the target is a loss of 0.4-0.6 kg a week at 80 kg, never a gain", u6.lo < 0 && u6.hi < 0 && /Target loss from week 3: 0\.4–0\.6 kg a week/.test(u6.txt) && !/Target gain/.test(u6.txt), { lo: u6.lo, hi: u6.hi, line: (u6.txt.match(/Target (gain|loss)[^\n]*/) || [""])[0] });
    // U6 (verifier 22 Dec): rate values the person typed in Targets stay; only template or app-written values change
  const typed = await h.ev(`(() => { const set = (k, v) => { const r = D.targets[tgtRow(k) - 1]; r[1] = v; };
    set("Target gain, low", "-0.3"); set("Target gain, high", "-0.2"); nutriApply(); const a = [num(tgt("Target gain, low")), num(tgt("Target gain, high"))];
    settings.goals = ["muscle"]; set("Target gain, low", "-0.5"); set("Target gain, high", "-0.4"); ls.set("gl.rateW", []); nutriApply(); const b = [num(tgt("Target gain, low")), num(tgt("Target gain, high"))];
    return { a, b }; })()`);
  check("U6: typed rates stay: Lose fat keeps -0.3/-0.2, Build muscle keeps -0.5/-0.4", String(typed.a) === "-0.3,-0.2" && String(typed.b) === "-0.5,-0.4", typed);
  await h.browser.close();
  // A5: accent text on the light cream cards reaches 4.5:1 (3:1 for the large Targets numbers), with the Nut and the Lime accents
  for (const accent of ["nut", "lime"]) {
    h = await open({ hash: "#progress", settings: { theme: "light", accent } }); await h.page.waitForTimeout(600);
    const cs = await h.page.evaluate(() => {
      const box = document.createElement("section"); box.className = "card"; box.style.background = "#F7F4ED";
      box.innerHTML = `<div class="nutlabel">x</div><span class="up">x</span><table class="t"><tr><td class="n up">x</td><td class="n down">x</td></tr></table><table class="ritab"><tr><td class="chg">x</td></tr></table><div class="rikpi"><i class="dn">x</i></div><ol class="prk"><li class="top"><em>1</em></li></ol><div class="pghead"><span class="pgst now">x</span></div><div class="techcard"><div class="tech used"><span class="techst">x</span></div></div><div class="g3"><b>x</b></div>`;
      document.getElementById("view").prepend(box);
      const cv = document.createElement("canvas").getContext("2d"), rgb = c => { cv.fillStyle = "#000"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const L = c => { const f = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; const [r, g, b] = rgb(c); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const out = [...box.querySelectorAll(".nutlabel,span.up,td,i.dn,em,.pgst,.techst")].map(e => [e.className || e.tagName, +cr(getComputedStyle(e).color, "#F7F4ED").toFixed(2), 4.5]);
      out.push(["g3 b on page", +cr(getComputedStyle(box.querySelector(".g3 b")).color, "#E9E5DC").toFixed(2), 3]);
      return out; });
    const low = cs.filter(([, c, need]) => c < need);
    check(`A5: ${accent} accent, light theme: accent text on the cream card reaches 4.5:1`, !low.length, low);
    await h.browser.close();
  }
  // A3: at 200% zoom on a 320 px phone (160 px wide) the check-in time boxes and equal chips keep at least 24 px
  h = await open({ vp: [160, 320], hash: "#today" }); await h.page.waitForTimeout(700);
  const a3 = await h.page.evaluate(() => { document.querySelectorAll("#view details").forEach(d => d.open = true);
    return [...document.querySelectorAll("#view .hm input, #view .chips.eq button")].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().width)); });
  check("A3: 160 px wide: check-in time boxes and equal chips are at least 24 px wide", a3.length > 0 && Math.min(...a3) >= 24, { n: a3.length, min: Math.min(...a3) });
  await h.browser.close();
  // Merge with PR 420 (22 Dec): the guides name the chip as Train shows it, and under 18 the Strength guide does not name the Compete tab
  for (const [who, dob] of [["16", "2010-06-01"], ["adult", "1990-06-01"]]) {
    h = await open({ hash: "#progress/strength", settings: { dob } }); await h.page.waitForTimeout(700);
    const g = await h.ev(`(async () => { await guideLoad(); if (!guideOn) guideStart("progress/strength", true); return { t: guideOn ? guideOn.steps[0][1] : "", chip: JSON.stringify(GUIDES).includes("Book chip"), u: u18() }; })()`);
    check(`guide: ${who}: the Strength guide ${who === "16" ? "leaves out" : "names"} the Compete tab`, /Records keeps every best/.test(g.t) && /Compete/.test(g.t) === (who === "adult") && g.u === (who === "16") && !g.chip, g);
    await h.browser.close();
  }
  // No signal and a double tap on the two changed writers: one value per cell, nothing lost
  h = await open({ hash: "#me", token: true, mode: "offline", now: "2026-12-27T19:00:00", settings: { nutri: "auto", goals: ["fatloss"], height: 165, gender: "female", age: 45, dob: "1981-03-01" }, mut: D => D.daily.slice(0, 14).forEach(r => { r[8] = "80"; r[9] = "80"; }) });
  await h.page.waitForTimeout(700);
  const net = await h.ev(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), q = () => queue.flatMap(x => x.data || []);
    const lo = "Targets!B" + tgtRow("Target gain, low"); nutriApply(); nutriApply(); await wait(1200); nutriApply(); await wait(1200);
    const rate = q().filter(x => x.range === lo).map(x => x.values[0][0]);
    const sid = settings.sheetId, mk = () => ({ bad: [{ fix: 1, t: "Daily", c: "BO", row: 5, want: "Session ended (app)" }] }); ls.set("gl.grid68", { [sid]: 1 });
    hcRes = mk(); await Promise.allSettled([sheetFix(), sheetFix()]); const head = [...new Set(q().filter(x => /Daily'!BO5/.test(x.range)).map(x => x.values[0][0]))];
    return { rate, now: num(tgt("Target gain, low")), head, g68: !!(ls.get("gl.grid68", {}) || {})[sid] }; })()`);
  check("no signal: the loss rate waits in the queue once, and a second call adds no second value", net.rate.length === 1 && net.rate[0] < 0 && net.now === net.rate[0], net);
  check("no signal and a double tap on Fix: the header waits with one value and the column mark is cleared", net.head.length === 1 && net.head[0] === "Session ended (app)" && !net.g68, net);
  await h.browser.close();
})();
