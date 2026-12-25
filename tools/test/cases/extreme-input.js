// QA 19 Dec, extreme training input ("in ways users would be stupid enough to try"):
// 1. Program edit keeps sets per exercise to 5, the number of set columns in the Log (Train can log every planned set).
// 2. A plan with more weekly sets for one muscle than the research has tested gets a plain warning (not a block).
// 3. 1-day and 2-day blocks fit the session length picked in setup, and keep the priority muscles.
// 4. Finish with nothing logged gives a sentence, no recap, and does not mark the session as finished.
// 5. Sets can be logged in this week and next week (people train a day early); 2+ weeks ahead is refused, the week can still be looked at.
const { open, check, logSet } = require("../lib.js");
const W = (h, ms) => h.page.waitForTimeout(ms || 400);
const PHONE = [390, 844], PC = [1440, 900];

(async () => {
  for (const [tag, vp] of [["phone", PHONE], ["PC", PC]]) {
    // 1. Program edit (PC only: the phone has no per-exercise Edit there): sets above 5 are refused with the reason; + stops at 5
    let h = await open({ now: "2026-12-14T09:00:00", token: true, hash: "#plan/program", vp }), p = h.page;
    await p.evaluate(() => { location.hash = "#plan"; location.hash = "#plan/program"; }); await W(h, 500);
    if (tag === "PC") {
    const target = await p.evaluate(() => (document.querySelector("[data-pedit]") || {}).dataset?.pedit);
    await p.evaluate(t => document.querySelector(`[data-pedit="${t}"]`).click(), target); await W(h, 300);
    await p.locator('#planedit [data-pk="6"]').fill("8");
    let w0 = h.writes.length; await p.evaluate(() => document.querySelector("#planedit [data-act=pesave]").click()); await W(h, 600);
    const msg = await p.evaluate(() => (document.querySelector("#planedit .msg.bad") || {}).textContent || "");
    check(`${tag} program edit: 8 sets is not saved`, h.writes.length === w0, h.writes.slice(w0).map(w => w.slice(0, 120)));
    check(`${tag} program edit: the sentence says 0 to 5 and why`, /from 0 to 5/.test(msg) && /5 sets/.test(msg), msg);
    await p.locator('#planedit [data-pk="7"]').fill("5");
    await p.evaluate(() => document.querySelector('#planedit [data-pe="7"][data-d="1"]').click());
    check(`${tag} program edit: + stops at 5`, (await p.locator('#planedit [data-pk="7"]').inputValue()) === "5", await p.locator('#planedit [data-pk="7"]').inputValue());
    }
    const cap = await h.ev(`planClean({ weeks: [{ w: 1, sessions: [{ name: "A", ex: [{ name: "Bench press", sets: 8, reps: "8", rir: "1" }] }] }] }).weeks[0].sessions[0].ex[0].sets`);
    check(`${tag} a written plan keeps sets per exercise to 5`, cap === 5, cap);
    check(`${tag} program: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // 4. Finish with nothing logged
    h = await open({ now: "2026-12-14T09:00:00", hash: "#train", vp }); p = h.page; await W(h, 500);
    await h.ev("curEx = 0; render()"); await W(h, 300);
    const none = await h.ev("dayRows(week, day).some(loggedSets)");
    await p.evaluate(() => document.querySelector(".lastfin").click()); await W(h, 800);
    const r4 = await p.evaluate(() => ({ nut: !!document.querySelector("#nutshell.on"), done: !!document.querySelector(".sdone"), msg: [...document.querySelectorAll(".lastfin ~ .msg, .lastfin + .msg")].map(e => e.textContent).join(" ") }));
    const fin = await h.ev("!!ls.get('gl.fin', {})[sessKey()]");
    check(`${tag} finish with nothing logged: no recap card`, none === false && !r4.nut && !r4.done, r4);
    check(`${tag} finish with nothing logged: the session is not marked finished`, !fin, fin);
    check(`${tag} finish with nothing logged: a sentence says why`, /No sets are logged/.test(r4.msg), r4.msg);
    const i0 = await h.ev("rows.indexOf(dayRows(week, day)[0])"); await logSet(h, i0, 0, 8, 2, 100); await W(h, 800);
    check(`${tag} one set logged: the session is still open (not finished by the earlier tap)`, !(await h.ev("sessFinished(week, day)")));
    check(`${tag} finish: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // 5. future weeks: week 2 today, week 8 is read-only
    h = await open({ now: "2026-12-22T09:00:00", hash: "#train", vp }); p = h.page; await W(h, 500);
    const maxW = await h.ev("maxWeek()");
    await h.ev("(week = 8, day = 'D1', curEx = 0, render())"); await W(h, 400);
    const f8 = await h.ev("rows.indexOf(dayRows(8, 'D1')[0])");
    await logSet(h, f8, 0, 8, 2, 100); await W(h, 600); for (let i = 0; i < 40 && !await h.ev(`document.querySelector('.card[data-i="${f8}"] .err')?.textContent || ""`); i++) await W(h, 250);
    const r5 = JSON.parse(await h.ev(`JSON.stringify({ reps: rows[${f8}].s[0].reps, err: document.querySelector('.card[data-i="${f8}"] .err')?.textContent || "" })`));
    check(`${tag} week 8 in week 2: the set is not logged`, maxW >= 8 && r5.reps === "", [maxW, r5.reps]);
    check(`${tag} week 8 in week 2: a sentence names the start date`, /Week 8 starts on/.test(r5.err), r5.err);
    await h.ev("(week = 2, day = 'D1', curEx = 0, render())"); await W(h, 400);
    const c2 = await h.ev("rows.indexOf(dayRows(2, 'D1')[0])"); await logSet(h, c2, 0, 8, 2, 100); await W(h, 600);
    check(`${tag} week 2 in week 2: the set is logged`, (await h.ev(`rows[${c2}].s[0].reps`)) === "8");
    await h.ev("(week = 3, day = 'D1', curEx = 0, render())"); await W(h, 400);
    const c3 = await h.ev("rows.indexOf(dayRows(3, 'D1')[0])"); await logSet(h, c3, 0, 8, 2, 100); await W(h, 600);
    check(`${tag} week 3 in week 2 (next week, a day early): the set is logged`, (await h.ev(`rows[${c3}].s[0].reps`)) === "8");
    await h.ev("(week = 4, day = 'D1', curEx = 0, render())"); await W(h, 400);
    const f4 = await h.ev("rows.indexOf(dayRows(4, 'D1')[0])"); await logSet(h, f4, 0, 8, 2, 100); await W(h, 600);
    const rw4 = JSON.parse(await h.ev(`JSON.stringify({ reps: rows[${f4}].s[0].reps, err: document.querySelector('.card[data-i="${f4}"] .err')?.textContent || "" })`));
    check(`${tag} week 4 in week 2 (2 weeks ahead): the set is not logged`, rw4.reps === "", rw4.reps);
    check(`${tag} week 4 in week 2: the sentence says when it can be logged`, rw4.err === "Week 4 starts on Mon 4 Jan. You can log its sets from Mon 28 Dec.", rw4.err);
    check(`${tag} future week: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }

  // 2. huge weekly volume: a warning on the import preview, the plan is still allowed
  let h = await open({ now: "2026-12-14T09:00:00", hash: "#plan" });
  const big = { weeks: [1, 2].map(w => ({ w, deload: false, sessions: ["Push A", "Push B", "Push C"].map(n => ({ name: n, ex: Array.from({ length: 8 }, (_, k) => ({ name: "Bench press " + k, sets: 5, reps: "8", rir: "1", group: "Chest" })) })) })) };
  const chk = await h.ev(`JSON.stringify(planCheck(${JSON.stringify(big)}))`);
  check("120 chest sets a week: the plan is not refused", !JSON.parse(chk).err, chk);
  check("120 chest sets a week: a plain warning names the muscle and both numbers", /Chest gets 120 sets a week/.test(chk) && /35/.test(chk), chk);
  const prev = await h.ev(`impPreview(${JSON.stringify(big)}, planCheck(${JSON.stringify(big)}))`);
  check("import preview shows the warning above Use this plan", /Chest gets 120 sets a week/.test(prev) && /impuse/.test(prev), prev.slice(-400));
  const ok = await h.ev(`JSON.stringify(planCheck({ weeks: [{ w: 1, sessions: [{ name: "A", ex: [{ name: "Bench press", sets: 5, reps: "8", rir: "1", group: "Chest" }] }] }] }).warn)`);
  check("5 chest sets a week: no warning", ok === "[]", ok);
  await h.browser.close();

  // 3. block builder: 1 and 2 days fit the minutes picked, priorities kept
  for (const [tag, vp] of [["phone", PHONE], ["PC", PC]]) {
    h = await open({ now: "2026-12-14T09:00:00", hash: "#plan/build", vp });
    for (const days of [1, 2]) for (const mins of [45, 60]) {
      const r = JSON.parse(await h.ev(`(() => { const p = pbBuild(Object.assign(pbDefaults(), { days: ${days}, mins: ${mins}, exp: "adv", pri: ["Chest", "Back", "Quads"] }));
        return JSON.stringify({ mins: p.ses.map(s => s.mins), groups: [...new Set(p.ses.flatMap(s => s.ex.map(x => x.group)))], warn: p.warn, tot: p.tot }); })()`));
      check(`${tag} ${days} day(s), ${mins} min: every session fits`, r.mins.every(m => m <= mins + 5), r);
      check(`${tag} ${days} day(s), ${mins} min: chest, back and quads are kept`, ["Chest", "Back", "Quads"].every(g => r.groups.includes(g)), r.groups);
      // Kyle 19 Dec 18:16: short plans keep one exercise per muscle before any muscle goes (Hypertrophy 8.2), so often nothing is left out; when a muscle is, a sentence names it
      const gone = Object.keys({ Chest: 1, Back: 1, Quads: 1, Hamstrings: 1, Glutes: 1, Shoulders: 1, Biceps: 1, Triceps: 1, Calves: 1, Abs: 1 }).filter(g => !r.groups.includes(g) && r.tot[g] < 2);   // a muscle other lifts train (squats for glutes) is not left out
      check(`${tag} ${days} day(s), ${mins} min: every muscle left out is named in a sentence`, gone.every(g => r.warn.some(t => /To fit .* min/.test(t) && t.includes(g.toLowerCase()))), { gone, warn: r.warn });
    }
    await h.ev(`(pb = { o: Object.assign(pbDefaults(), { days: 1, mins: 45 }), plan: null }, pb.plan = pbBuild(pb.o), render())`); await W(h, 400);
    const shown = await h.page.evaluate(() => [...document.querySelectorAll(".pbs summary span")].map(e => e.textContent));
    check(`${tag} builder page: the 1-day session shows 50 min or less`, shown.length === 1 && +shown[0].match(/~(\d+) min/)[1] <= 50, shown);
    check(`${tag} builder: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
