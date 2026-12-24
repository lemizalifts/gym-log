// Rulebook L7 and OL5 (check of 24 Dec): from age 60, and for a new lifter ("Just starting" and "Under a year"), no set to failure by default.
// No failure line, no target under 1 rep in reserve, no 0 on the retest day, no drop set in the short session or the finisher.
// A trained adult under 60, and a person whose age is not known, keep the plan as written. The sheet copy is not changed.
const { open, check } = require("../lib.js");
const dob = age => `${2026 - age}-06-01`;
const who = { "age 65": { dob: dob(65), exp: "3plus" }, "age 82": { dob: dob(82), exp: "3plus" }, "new lifter of 35": { dob: dob(35), exp: "start" }, "under a year, 35": { dob: dob(35), exp: "lt1" },
  "trained adult of 30": { dob: dob(30), exp: "3plus" }, "trained, age not known": { exp: "3plus" } };
(async () => {
  for (const [name, s] of Object.entries(who)) {
    const safe = !name.startsWith("trained"), h = await open({ now: "2027-01-12T09:00:00", hash: "#train", settings: { goals: ["muscle"], strict: "std", ...s }, ls: { "gl.gapOff": 1 } });
    await h.page.waitForTimeout(400);
    const due = await h.ev(`(() => { const w = rows.filter(x => x.week === 3); w.forEach(x => { const p = rows.find(y => y.week === 2 && y.day === x.day && y.plain === x.plain); if (p) Object.assign(p.s[0], { reps: "10", rir: "1", load: "40" }), p.load = "40"; }); return [w.length, w.filter(failDue).length]; })()`);
    check(`${name}: ${safe ? "no lift" : "lifts"} of week 3 ask for a set to failure`, safe ? due[1] === 0 : due[1] > 5, due);
    const low = await h.ev(`rows.filter(x => !isDlRow(x) && (rirT(x.rir) < 1 || /F$/.test(x.rir))).length`);
    check(`${name}: ${safe ? "no plan row is under 1 rep in reserve" : "the plan rows are as written"}`, safe ? low === 0 : low > 20, low);
    // P12: week 3 is a return week here (17 to 20 days after week 2), so the gap rule is off in this part, as in teen-no-failure.js
    const T = await h.ev(`(() => { const out = {}, d = rows.find(x => x.week === 3).day, g0 = gapOf; gapOf = x => (x.gapRw = false, 0); week = 3; day = d; const lo = () => dayRows(3, d).filter(x => x.lpd !== "skip").map(x => [x.rir, x.modeNote]);
      settings.strict = "push"; applyMode(); out.push = lo(); settings.strict = "std"; ls.set("gl.mode", { ["3|" + d]: { lpd: 1 } }); applyMode(); out.short = lo(); ls.set("gl.mode", {}); gapOf = g0; applyMode(); return out; })()`);
    const under = l => l.filter(([r]) => /F$/.test(r) || /^0/.test(r)).length;
    check(`${name}: Push ${safe ? "never goes under 1" : "goes to 0"}`, safe ? !under(T.push) : under(T.push) > 0, T.push);
    check(`${name}: a short session ${safe ? "has no 0 and no drop set" : "keeps its hard last set"}`, safe ? !under(T.short) && !/drop set/.test(JSON.stringify(T.short)) : /drop set/.test(JSON.stringify(T.short)), T.short);
    const tools = await h.ev(`(openTools(), document.querySelector("#tools").innerText)`);
    check(`${name}: Session tools ${safe ? "offers no drop set" : "keeps the short session text"}`, safe ? !/drop set|0–1 RIR/.test(tools) : /drop set/.test(tools), tools.match(/For a rough day[^\n]*/));
    // a modifier picked by hand is still allowed
    await h.ev(`(modFor = dayRows(3, day)[0].r, modsDrawer(), 1)`);
    check(`${name}: the Modifiers drawer still has the drop set to pick by hand`, /Drop set/.test(await h.page.evaluate(() => document.querySelector("#modsheet").textContent)));
    // the words for partials, drop set and rest-pause: the app's starter plan has partials on many lifts
    const words = await h.ev(`(() => { const x = rows.find(y => y.week === 3 && /\\[LP\\]/.test(y.name)); week = 3; day = x.day; render(); const f = document.querySelector('.tc[data-r="' + x.r + '"] .fin');
      return [(f || {}).textContent || "", finText(["RP", "DS", "LP", "SH"]), ...Object.values(MODKEY).map(softTxt)]; })()`);
    check(`${name}: the technique texts ${safe ? "stop with 1 good rep left" : "say failure"}`, /half reps/.test(words[0]) && words.slice(0, 2).every(t => safe ? /1 good/.test(t) && !/failure|cannot do/.test(t) : /failure/.test(t)) && /failure/.test(words.slice(2).join()) === !safe, words);
    const tech = await h.ev(`techCard()`);
    check(`${name}: Techniques to try ${safe ? "does not suggest a drop set or rest-pause" : "suggests them"}`, /Hard straight sets/.test(tech) && /<b>(Drop sets|Rest-pause)<\/b><span class="techst">Suggested now/.test(tech) === !safe && /0 to 3 reps short/.test(tech) === !safe, tech.length);
    const built = await h.ev(`(() => { const p = pbBuild({ days: 4, exp: "int", pri: ["Chest"], kit: "full", weeks: 8, inj: [], goal: "muscle" }); return p.weeks[2].sessions.flatMap(s => s.ex.map(x => x.rir)); })()`);
    check(`${name}: a block from the builder ${safe ? "has no 0" : "keeps 0-1 for isolation"}`, built.length > 5 && built.some(r => /^0/.test(r)) === !safe, built);
    // the finisher after the session
    const fin = await h.ev(`(async () => { await ptLoad(); settings.ptFin = true; const pf = planFor(today0()); week = pf.week; day = pf.code; render(); await new Promise(r => setTimeout(r, 300)); const t = (document.querySelector("#ptfin") || {}).innerText || ""; settings.ptFin = false; return t; })()`);
    check(`${name}: the finisher ${safe ? "is not a drop set" : "is a drop set"}`, safe ? !/drop set/i.test(fin) : /drop set/i.test(fin), fin.slice(0, 120));
    check(`${name}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // the retest day (coach-gym.js): Romanian deadlift 3 x 9 at RIR 2 in weeks 1-4, so week 5 offers a retest
  const NAME = "Romanian deadlift";
  const mut = D => { const L = { 1: 60, 2: 62.5, 3: 65, 4: 67.5 }; D.log.filter(r => r[26] === NAME && L[r[0]]).forEach(v => { while (v.length < 34) v.push(""); v[7] = String(L[v[0]]); [8, 10, 12].forEach(k => { v[k] = "9"; v[k + 1] = "2"; }); for (let k = 29; k < 32; k++) v[k] = String(L[v[0]]); }); };
  for (const [name, s] of [["age 65", { dob: dob(65) }], ["age 68", { dob: dob(68) }], ["new lifter of 35", { dob: dob(35), exp: "start" }], ["adult of 30", { dob: dob(30) }]]) {
    const h = await open({ now: "2027-01-13T09:00:00", hash: "#train", settings: { gymSkip: "2099-01-01", ...s }, mut, dsf: 2, token: true, ls: { "gl.gymAsk": "2027-01-13", "gl.gymH": { x: 1 } } });
    await h.ev(`(week = 5, day = "D3", curEx = 0, render())`); await h.page.waitForTimeout(700);
    const rt = await h.ev(`document.querySelector(".cg-rt")?.textContent || ""`), adult = name.startsWith("adult");
    check(`${name}: the retest day ${adult ? "says log RIR 0" : "stops with 1 good rep left"}`, adult ? /log RIR 0/.test(rt) : /1 good rep left \(log RIR 1\)/.test(rt) && !/RIR 0/.test(rt), rt.slice(0, 200));
    check(`${name}: retest, no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // the Calisthenics skill test
  for (const [name, s, safe] of [["age 65", { dob: dob(65), exp: "3plus" }, true], ["under a year, 35", { dob: dob(35), exp: "lt1" }, true], ["trained adult of 30", { dob: dob(30), exp: "3plus" }, false]]) {
    const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { styles: ["pump", "body"], trMode: "body", ttBody: { set: 1, skills: ["pull"], eq: ["bar"], st: { pull: { i: 4, since: "2026-11-01", start: "2026-11-01", own: 3 } }, lg: {} }, ...s } });
    const t = await h.page.waitForSelector(".tt-sk.test", { timeout: 8000 }).then(e => e.innerText()).catch(() => "");
    check(`${name}: the skill test ${safe ? "stops with 1 good rep left" : "is all-out"}`, safe ? /1 good rep left/.test(t) && !/all-out/.test(t) : /all-out/.test(t), t.slice(0, 200)); await h.browser.close();
  }

  // the change is on the screen only: the sheet copy keeps the plan as written
  const h = await open({ now: "2027-01-12T09:00:00", hash: "#plan/program", settings: { dob: dob(65) } }); await h.page.waitForTimeout(400);
  const raw = `(D.log.filter(v => v && /last set F/.test(v[5])).length)`, plan = `rows.filter(x => /last set F/.test(x.rir)).length`;
  check("age 65: the sheet copy still holds the plan as written", await h.ev(raw) > 0 && await h.ev(plan) === 0, [await h.ev(raw), await h.ev(plan)]);
  await h.ev(`(settings.dob = "1990-01-01", render(), 1)`);
  check("a birth date changed to under 60 brings the plan rows back at once", await h.ev(plan) === await h.ev(raw), await h.ev(plan));
  await h.ev(`(settings.exp = "start", render(), 1)`);
  check("a change to a new lifter takes effect at once", await h.ev(plan) === 0, await h.ev(plan));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
