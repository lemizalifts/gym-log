// #554 (Rulebook C8, C5, C16): the cardio plan after a break, at a BMI of 30 or more, and from 60.
// Every other person gets the plan of before, week by week: `same` holds the numbers main gave on 24 Dec 2026 (1.309.0).
const { open, check } = require("../lib.js");
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const add = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const START = "2026-01-05", full = [[0, 60], [1, 60], [3, 60], [5, 60]];   // 240 minutes a week, always on target
const weeks = (from, n) => [...Array(n)].flatMap((_, k) => full.map(([o, m]) => [add(START, (from + k) * 7 + o), "Bike", String(m), "mod", "", "", "07:30"]));
(async () => {
  const h = await open({ now: "2027-01-27T09:00:00", hash: "#plan/cardio", settings: { goals: ["cardio"], age: "34" }, mut: D => { D.cardio = []; } }); await h.page.waitForTimeout(300);
  // the plan on day `day` of the plan (0 = the first Monday), with the clock of the page set to that day
  const at = async (day, rows, set = {}, cp = {}) => { await h.page.evaluate(now => { const RD = window.__RD || (window.__RD = Date), t = new RD(now + "T09:00:00").getTime();
      window.Date = class extends RD { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } }; }, add(START, day));
    return h.ev(`(() => { D.cardio = ${JSON.stringify(rows)}; ["dob", "height", "weight", "hold"].forEach(k => delete settings[k]); Object.assign(settings, { age: "34" }, ${JSON.stringify(set)}, { cplan: Object.assign({ start: "${START}", goal: "cardio", novice: false }, ${JSON.stringify(cp)}) });
      const before = JSON.stringify(settings.cplan), c = cardioPlan(), t = cdApi.viewCardio(); return { wk: c.wk, lvl: c.lvl, next: c.next, hard: c.hardN, from: c.hardFrom, novice: c.novice, min: c.cur.min, kept: before === JSON.stringify(settings.cplan), t: t.replace(/<[^>]+>/g, " ") }; })()`); };

  // 1. nobody without a break changes
  const same = [90, 90, 90, 90, 105, 120, 135, 135, 150, 165, 180, 180, 195, 210, 225, 225, 240, 240, 240, 240], got = [], hard = [];
  for (let w = 0; w < 20; w++) { const c = await at(w * 7, weeks(0, w)); got.push(c.lvl); hard.push(c.hard); }
  check("no break, 34 years old: the same target in each of 20 weeks", JSON.stringify(got) === JSON.stringify(same), got);
  check("no break: 2 Hard sessions from the week that reaches 240, as before", hard.findIndex(x => x > 0) === 16 && hard[19] === 2, hard);
  let c = await at(17 * 7 + 6, weeks(0, 17)); check("13 days or less with no session: no change", c.lvl === 240 && c.hard === 2 && c.wk === 18, c);

  // 2. the break: the last session is day 5 of week 17 (day 117)
  const last = 16 * 7 + 5, B = weeks(0, 17), gap = (n, s) => at(last + n, B, s);
  for (const [n, lvl, hd, wk] of [[13, 240, 2, 19], [14, 225, 0, 0], [27, 225, 0, 0], [28, 210, 0, 0], [83, 210, 0, 0], [84, 90, 0, 1], [112, 90, 0, 1]]) { c = await gap(n);
    check(`${n} days with no session: ${lvl} minutes, ${hd} Hard`, c.lvl === lvl && c.hard === hd && (!wk || c.wk === wk) && c.kept, [c.lvl, c.hard, c.wk, c.kept]); }
  check("after 84 days or more the person is new to cardio and waits 8 weeks for Hard", c.novice && c.from === 8 && /starts again after a long break/.test(c.t), [c.novice, c.from]);
  check("no all-out fitness test in the first week after 16 weeks off", !/Fitness test/.test(c.t));
  c = await at(24 * 7 + 1, [...weeks(0, 21), [add(START, 24 * 7), "Bike", "60", "mod"]]); check("nor in the first week back after 23 days, when week 25 is a test week", c.wk === 25 && c.lvl === 225 && !/Fitness test/.test(c.t), [c.wk, c.lvl]);
  c = await at(24 * 7 + 1, weeks(0, 24)); check("week 25 with no break has its fitness test", c.wk === 25 && /Fitness test +This week/.test(c.t), c.wk);
  c = await gap(14); check("the card says why the target is lower", /Lower target after your break/.test(c.t), c.t.slice(0, 200));
  check("a break at the first level does not go under it, and says nothing", await at(3 * 7, weeks(0, 1).slice(0, 1)).then(x => x.lvl === 90 && !/break/.test(x.t)));

  // 3. back from the break: it climbs again
  const back = w => at((19 + w) * 7, [...B, ...weeks(19, w)]), up = []; for (let w = 0; w < 6; w++) up.push((await back(w)).lvl);
  check("back after 16 days: one step down, then up again after 3 weeks on target", up[1] === 225 && up[2] === 225 && up.includes(240) && up.indexOf(240) >= 3, up);
  const re = w => at((33 + w) * 7, [...B, ...weeks(33, w)]), ru = []; for (let w = 0; w < 16; w++) { const x = await re(w); ru.push([x.wk, x.lvl]); }
  check("back after 16 weeks: the same climb as a new plan, from week 1", JSON.stringify(ru.map(x => x[1])) === JSON.stringify(same.slice(0, 16)) && ru.every((x, i) => x[0] === i + 1), ru);
  c = await at((33 + 1) * 7 - 1, [...B, [add(START, 33 * 7 + 1), "Run", "30", "easy"]]); check("the first Easy session after a restart counts in full", c.min === 30 && c.lvl === 90, c);
  for (const t of ["Conditioning", "Run", "Other"]) { c = await at(last + 20, [...B, [add(START, last + 10), t, "20", "mod"]]); check(`a ${t} session in between ends the break`, c.lvl === 240, c.lvl); }
  c = await at(last + 20, [...B, [add(START, last + 10), "Bike", "0", "mod"]]); check("a session with 0 minutes does not", c.lvl === 225, c.lvl);
  c = await at(7, [[add(START, -100), "Run", "30", "mod"]]); check("days before the plan started are no break", c.lvl === 90 && c.wk === 2 && !c.novice, c);

  // 3b. with Hold progress on (#543) a break still lowers the target, and weeks on target do not raise it
  const HB = [...B, ...weeks(19, 6)], hd = { hold: add(START, last + 3) }; c = await at(last + 14, B, hd); check("Hold on, 14 days off: one step down, and no line that says it goes up", c.lvl === 225 && /Lower target after your break/.test(c.t) && !/goes up again/.test(c.t), c.t.slice(0, 250));
  c = await at(25 * 7, HB, hd); check("Hold on, 6 weeks on target after the break: stays at 225, no Hard session, no fitness test", c.lvl === 225 && c.next === 225 && c.hard === 0 && !/Fitness test/.test(c.t), [c.lvl, c.next, c.hard]);

  // 4. BMI of 30 or more: Hard after 8 weeks. The target reaches 150 (Get fitter) in week 9 at the earliest, so the gate is read, not the week
  c = await at(0, [], { height: "175", weight: "98" }); check("BMI 32: Hard sessions wait 8 weeks", c.from === 8 && /week 9/.test(c.t), c.from);
  c = await at(0, [], { height: "180", weight: "80" }); check("BMI 25: 4 weeks", c.from === 4, c.from);
  c = await at(0, [], { weight: "98" }); check("height not known: 4 weeks", c.from === 4, c.from);

  // 5. from 60: one step in 4 weeks
  const slow = [], s65 = { dob: "1961-01-01" }; for (let w = 0; w < 13; w++) slow.push((await at(w * 7, weeks(0, w), s65)).lvl);
  check("65: 90 to 135 in 13 weeks, one step every 4 weeks", JSON.stringify(slow) === JSON.stringify([90, 90, 90, 90, 105, 105, 105, 105, 120, 120, 120, 120, 135]), slow);
  c = await at(3 * 7 + 6, weeks(0, 4), s65); check("65, week 4: next week goes up", c.next === 105, c);
  c = await at(6, weeks(0, 1), s65); check("65: the card says how often it can go up", /once every 4 weeks/.test(c.t), c.t.slice(-600));
  c = await at(17 * 7, B, { dob: "1966-04-20" }); check("a 60th birthday in week 16 does not take the earlier steps back", c.lvl >= 225, c.lvl);
  c = await at(12 * 7, weeks(0, 12), { age: "" }); check("age not known: as before", c.lvl === 195, c.lvl);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
