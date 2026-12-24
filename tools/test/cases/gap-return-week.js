/* Rulebook P12 (Recovery 22.6, rule R12): after 14 days or more away, every lifting target in the return week asks for at
   least 3 reps in reserve and no set goes to failure. The week after the return week is the normal plan again, a person
   with no gap keeps the plan's targets, and the load and set cuts (90% / 75%, 1 set fewer / half) stay as they were. */
const { open, check } = require("../lib.js");
const NOW = "2027-01-11T18:10:00";   // Monday of week 5, session D1 (quads)
const LIFTS = ["Leg press (feet low)", "Pendulum squat"];
// weeks 3 and 4 of D1 logged at 100 kg (RIR 1); st = {week: days before NOW} for the "Done at" stamp of that session
const seed = st => D => { for (const n of LIFTS) for (const w of [3, 4]) { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === n); while (v.length < 48) v.push("");
  v[7] = "100"; v[8] = "12"; v[9] = "1"; v[10] = "11"; v[11] = "1"; v[12] = "10"; v[13] = "1"; v[29] = v[30] = v[31] = "100";
  const d = new Date(NOW); d.setDate(d.getDate() - st[w]); v[47] = d.toISOString().slice(0, 10) + "T18:00"; } };
const look = async st => { const h = await open({ now: NOW, hash: "#train", token: true, mut: seed(st) });
  const r = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === "Leg press (feet low)"); curEx = slideIx(dayRows(week, day), x); render();
    return { week, day, gap: x.gap, sets: x.sets, base: x.setsBase, rir: x.rir, rirBase: x.rirBase, note: x.rirNote, fail: failDue(x), load: coach(x).load,
      all: dayRows(week, day).filter(y => y.lpd !== "skip" && y.gap).map(y => [y.plain, y.rir, y.rirBase]) }; })()`);
  await h.page.waitForTimeout(300);
  r.card = await h.page.evaluate(() => { const c = [...document.querySelectorAll(".card")].find(c => /Leg press/.test(c.innerText)); return c ? c.innerText.split("Load kg")[0] : ""; });
  r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
const rt = v => Math.min(...String(v).match(/\d+(\.\d+)?/g).map(Number));
(async () => {
  // no gap: quads trained 7 and 14 days ago
  let a = await look({ 3: 14, 4: 7 }); check("week 5 D1 is open", a.week === 5 && a.day === "D1", a);
  check("no gap: the plan's own reps in reserve and sets", !a.gap && a.rir === a.rirBase && a.sets === a.base && !a.note && !a.errs.length, a);
  const base = a; check("the test needs a plan target under 3 reps in reserve", rt(base.rirBase) < 3, base.rirBase);
  // the return session itself: 20 days away
  a = await look({ 3: 27, 4: 20 });
  check("20 days away: the return session asks for 3 or more reps in reserve", a.gap === 20 && rt(a.rir) >= 3 && !/F/.test(a.rir), a);
  check("20 days away: no failure set, 1 set fewer as before", !a.fail && a.sets === a.base - 1, a);
  check("20 days away: the card says why in plain words", /back after a break/i.test(a.card) && !/undefined|NaN|null/.test(a.card), a.card);
  check("20 days away: every lift for that muscle asks for 3 or more", a.all.length >= 2 && a.all.every(v => rt(v[1]) >= 3), a.all);
  // a later session in the return week: back 3 days ago after 20 days away, so no gap today, but still the return week
  a = await look({ 3: 23, 4: 3 });
  check("return week, 3 days after the return: 3 or more reps in reserve, no failure set", !a.gap && rt(a.rir) >= 3 && !/F/.test(a.rir) && !a.fail, a);
  check("return week: the sets and the load are not cut again", a.sets === a.base && a.load === base.load, { a, base: base.load });
  // after 40 days away: the same, with the 28-day cuts unchanged
  a = await look({ 3: 47, 4: 40 });
  check("40 days away: 3 or more reps in reserve, half the sets", a.gap === 40 && rt(a.rir) >= 3 && !a.fail && a.sets === Math.max(1, Math.round(a.base * 0.5)), a);
  // the week after the return week is the normal plan again: back 8 days ago after 20 days away
  a = await look({ 3: 28, 4: 8 });
  check("the week after the return week: the plan's own targets", !a.gap && a.rir === a.rirBase && a.rir === base.rir && !a.note && a.sets === a.base, a);
  check("no page errors", !a.errs.length, a.errs);
  // no signal, and a fast double tap on Save: the first set of a return-week session keeps the 3 reps in reserve
  {
    const h = await open({ now: NOW, hash: "#train", token: true, mode: "offline", mut: seed({ 3: 23, 4: 3 }) });
    const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === "Leg press (feet low)"); curEx = slideIx(dayRows(week, day), x); render(); return rows.indexOf(x); })()`);
    await h.page.waitForTimeout(200);
    await h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector("[data-a=reps]").closest("[data-k]"), r = set.querySelector("[data-a=reps]");
      r.value = "10"; r.dispatchEvent(new Event("input", { bubbles: true })); set.querySelector('.rir button[data-v="3"]').click(); const s = set.querySelector("[data-a=save]"); s.click(); s.click(); }, i);
    await h.page.waitForTimeout(900);
    const r = await h.ev(`(() => { const x = rows[${i}]; applyMode(); return { n: loggedSets(x), rir: x.rir, fail: failDue(x), sets: x.sets, base: x.setsBase }; })()`);
    check("no signal, Save tapped twice: one set logged, still 3 reps in reserve and no failure set", r.n === 1 && r.rir === "3" && !r.fail && r.sets === r.base, r);
    check("no page errors (no signal)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
})();
