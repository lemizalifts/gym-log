// Rulebook G2 and L7 (Periodisation 4.5; App Feature Evidence 4.1): ages 13 to 17 train with the new-lifter effort rules.
// No line that asks for a set to failure, no target under 1 rep in reserve, and no drop set, rest-pause or partials after failure.
// An adult, and a person whose age is not known, keep the plan as written.
const { open, check } = require("../lib.js");
const dob = age => `${2026 - age}-06-01`;
const who = { teen: { dob: dob(15), ageOk: { band: "teen", guardian: true } }, "teen, no birth date": { ageOk: { band: "teen", guardian: true } }, adult: { dob: dob(30) }, "age not known": {} };
const TEXT = `(() => { document.querySelectorAll("#view details").forEach(d => d.open = true); return document.querySelector("#view").innerText; })()`;
(async () => {
  for (const [name, s] of Object.entries(who)) {
    const teen = name.startsWith("teen"), h = await open({ now: "2027-01-12T09:00:00", hash: "#train", settings: { goals: ["muscle"], exp: "3plus", strict: "std", ...s }, ls: { "gl.gapOff": 1 } });
    await h.page.waitForTimeout(400);
    // the line itself: each lift of week 3 with one earlier session at RIR 1 and nothing that stops the line
    const due = await h.ev(`(() => { const w = rows.filter(x => x.week === 3); w.forEach(x => { const p = rows.find(y => y.week === 2 && y.day === x.day && y.plain === x.plain); if (p) Object.assign(p.s[0], { reps: "10", rir: "1", load: "40" }), p.load = "40"; }); return [w.length, w.filter(failDue).length]; })()`);
    check(`${name}: ${teen ? "no lift" : "lifts"} of week 3 ask for a set to failure`, teen ? due[1] === 0 : due[1] > 5, due);
    const low = await h.ev(`rows.filter(x => !isDlRow(x) && (rirT(x.rir) < 1 || /F$/.test(x.rir))).length`);
    check(`${name}: ${teen ? "no plan row is under 1 rep in reserve" : "the plan rows are as written"}`, teen ? low === 0 : low > 20, low);
    // Push and the short session lower the target; under 18 it stops at 1. The test data is 17 to 20 days after week 2, a return
    // week (P12: 3 reps in reserve), so the gap rule is off here, as "gl.gapOff" above meant: this part is about Push, not about a gap.
    const T = await h.ev(`(() => { const out = {}, d = rows.find(x => x.week === 3).day, g0 = gapOf; gapOf = x => (x.gapRw = false, 0); week = 3; day = d; const lo = () => dayRows(3, d).filter(x => x.lpd !== "skip").map(x => [x.rir, x.modeNote]);
      settings.strict = "push"; applyMode(); out.push = lo(); settings.strict = "std"; ls.set("gl.mode", { ["3|" + d]: { lpd: 1 } }); applyMode(); out.short = lo(); ls.set("gl.mode", {}); gapOf = g0; applyMode(); return out; })()`);
    const under = l => l.filter(([r]) => /F$/.test(r) || /^0/.test(r)).length;
    check(`${name}: Push ${teen ? "never goes under 1" : "goes to 0"}`, teen ? !under(T.push) : under(T.push) > 0, T.push);
    check(`${name}: a short session ${teen ? "has no 0 and no drop set" : "keeps its hard last set"}`, teen ? !under(T.short) && !/drop set/.test(JSON.stringify(T.short)) : /drop set/.test(JSON.stringify(T.short)), T.short);
    // a lift with partials, a drop set and a stretch hold in its plan
    const card1 = await h.ev(`(() => { const x = dayRows(3, day)[0], n = x.name; x.name = x.plain + " [LP] [SH] [DS] [RP]"; const d = document.createElement("div"); d.innerHTML = card(x, rows.indexOf(x)); x.name = n; return d.textContent.replace(/\\s+/g, " "); })()`);
    check(`${name}: the card ${teen ? "never says failure" : "gives the steps to failure"}`, teen ? !/failure|drop set|rest-pause/i.test(card1) && /stretch/i.test(card1) : /to failure/.test(card1) && /drop set/i.test(card1), card1.slice(0, 600));
    const tools = await h.ev(`(openTools(), document.querySelector("#tools").innerText)`);
    check(`${name}: Session tools ${teen ? "offers no drop set" : "keeps the short session text"}`, teen ? !/drop set|0–1 RIR/.test(tools) : /drop set/.test(tools), tools.match(/For a rough day[^\n]*/));
    await h.ev(`(modFor = dayRows(3, day)[0].r, modsDrawer(), 1)`);
    const drawer = await h.page.evaluate(() => document.querySelector("#modsheet").textContent);
    check(`${name}: the Modifiers drawer ${teen ? "has only what needs no failure" : "has every modifier"}`, teen ? !/failure|Drop set|Rest-pause/i.test(drawer) && /Stretch hold/.test(drawer) : /Drop set/.test(drawer), drawer.slice(0, 200));
    const built = await h.ev(`(() => { const p = pbBuild({ days: 4, exp: "int", pri: ["Chest"], kit: "full", weeks: 8, inj: [], goal: "muscle" }); return p.weeks[2].sessions.flatMap(s => s.ex.map(x => x.rir)); })()`);
    check(`${name}: a block from the builder ${teen ? "has no 0" : "keeps 0-1 for isolation"}`, built.length > 5 && built.some(r => /^0/.test(r)) === !teen, built);
    check(`${name}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // the change is on the screen only: the sheet copy keeps the plan, and an 18th birthday brings it back
  const h = await open({ now: "2027-01-12T09:00:00", hash: "#plan/program", settings: { ...who.teen } }); await h.page.waitForTimeout(400);
  const raw = `(D.log.filter(v => v && /last set F/.test(v[5])).length)`, plan = `rows.filter(x => /last set F/.test(x.rir)).length`;
  check("teen: the sheet copy still holds the plan as written", await h.ev(raw) > 0 && await h.ev(plan) === 0, [await h.ev(raw), await h.ev(plan)]);
  check("teen: Plan › Program shows no last set to failure", !/failure/i.test(await h.ev(TEXT)));
  await h.ev(`(settings.dob = "2009-01-12", render(), 1)`);
  check("on the 18th birthday the plan rows are the adult ones again", await h.ev(plan) === await h.ev(raw), await h.ev(plan));
  await h.ev(`(settings.dob = "2011-01-13", render(), 1)`);
  check("a birth date changed to under 18 takes effect at once", await h.ev(plan) === 0, await h.ev(plan));
  const conv = await h.ev(`["0", "0-1", "0–1, last set F", "0.5", "1-2", "1-2, last set F", "3–4", "2", "F", "", "failure"].map(teenRir)`);
  check("each way a plan can write its target", JSON.stringify(conv) === JSON.stringify(["1", "1", "1", "1", "1-2", "1-2", "3–4", "2", "1", "", "1"]), conv);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
