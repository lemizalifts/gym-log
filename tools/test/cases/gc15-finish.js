/* GC15 (Kyle 18 Dec, decisions page A + D): the Train tab shows "Finish about HH:MM to HH:MM." from his own pace, and one
   warning line only when a leave-by time or the gym's closing time is set and the late end passes it. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T18:00:00' });
  const k = await h.ev('(() => { const p = planFor(today0()); week = p && p.week > 0 ? p.week : 1; day = p && p.code ? p.code : weekCodes()[0]; return week + "|" + day; })()');
  const T = (hh, mm) => new Date(2026, 11, 18, hh, mm).getTime();
  const tot = await h.ev('dayRows(week, day).reduce((a, x) => a + x.sets, 0)');
  check('no session started: no line', await h.ev('finishLine()') === '');
  // started at 17:00, nothing logged yet: the plan's rest times
  await h.ev(`ls.set("gl.sess", { "${k}": { start: ${T(17, 0)} } })`);
  let l = await h.ev('finishLine()');
  check('before 4 sets it uses the plan and says so', /Finish about \d\d:\d\d to \d\d:\d\d\./.test(l) && /plan's rest times\. It gets closer after 3 sessions/.test(l), l);
  // 6 sets in 60 minutes = 10 min a set today
  const log = (w, d, n) => `(() => { let n = ${n}; for (const x of dayRows(${w}, ${JSON.stringify(d)})) for (const s of x.s.slice(0, x.sets)) if (n > 0 && s.reps === "") { s.reps = "8"; n--; } })()`;
  await h.ev(log('week', 'day', 6).replace('dayRows(week, "day")', 'dayRows(week, day)'));
  await h.ev(`ls.set("gl.sess", { "${k}": { start: ${T(17, 0)}, end: ${T(18, 0)} } })`);
  l = await h.ev('finishLine()');
  const left = tot - 6, a = new Date(T(18, 0) + Math.round(left * 9 / 5) * 5 * 60000), fmt = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  check('with no history it uses today\'s pace (10 min a set, plus and minus 10%)', l.includes(`Finish about ${fmt(a)}`) && /today's pace so far/.test(l) && l.includes(`${left} sets left`), [l, fmt(a), left]);
  // 3 earlier sessions at 3 min a set (20 sets in 60 min each)
  await h.ev(`(() => { const s = ls.get("gl.sess"), ks = ["1|D1", "1|D2", "1|D3"].filter(q => q !== "${k}"); ks.forEach((q, i) => { const [w, d] = q.split("|"); ${'/* log 20 sets */'} let n = 20; for (const x of dayRows(+w, d)) { x.sets = Math.max(x.sets, 5); for (let j = 0; j < 5; j++) { x.s[j] = x.s[j] || { reps: "", rir: "", load: "" }; if (n > 0 && x.s[j].reps === "") { x.s[j].reps = "8"; n--; } } } s[q] = { start: ${T(9, 0)} - (i + 1) * 864e5, end: ${T(10, 0)} - (i + 1) * 864e5 }; }); ls.set("gl.sess", s); return ks.length; })()`);
  check('three earlier sessions are counted', await h.ev(`paceHistory("${k}").length`) >= 3, await h.ev(`JSON.stringify(paceHistory("${k}"))`));
  l = await h.ev('finishLine()');
  check('with history it blends history and today', /your last \d sessions and today's pace/.test(l), l);
  check('the range is at least 10 minutes and on 5-minute steps', await h.ev(`(e => e.to - e.from >= 600000 && e.from % 300000 === 0 && e.to % 300000 === 0)(finishEst(week, day))`));
  check('no warning without a leave-by or closing time', !/finwarn/.test(l));
  // D: leave by 18:30 today
  await h.ev('settings.leaveBy = { day: isoDay(today0()), t: "18:30" }');
  l = await h.ev('finishLine()');
  check('a leave-by time that the range passes gives one warning line', /You need to leave by 18:30\. At your pace, about \d+ of the \d+ sets left will not fit\. Session tools &gt; Time can trim the session\.|You need to leave by 18:30\. At your pace, about \d+ of the \d+ sets left will not fit\. Session tools > Time can trim the session\./.test(l), l);
  await h.ev('settings.leaveBy = { day: isoDay(today0()), t: "23:55" }');
  check('a late leave-by time gives no warning', !/finwarn/.test(await h.ev('finishLine()')));
  await h.ev('settings.leaveBy = { day: "2026-12-17", t: "18:30" }');
  check('yesterday\'s leave-by time is ignored', !/finwarn/.test(await h.ev('finishLine()')));
  // the gym closes earlier
  await h.ev('settings.gyms = [{ id: "g1", name: "Test Gym", has: {}, swaps: {} }]; settings.gymMain = "g1"; settings.gymClose = { g1: "18:20" }');
  l = await h.ev('finishLine()');
  check('the gym closing time warns too', /Test Gym closes at 18:20\./.test(l), l);
  // Session tools has the inputs and saves them
  await h.ev('openTools()');
  check('Session tools has the leave-by and closing-time inputs', await h.ev('!!document.getElementById("leaveBy") && !!document.getElementById("gymClose")'));
  await h.ev('(i => { i.value = "19:05"; i.dispatchEvent(new Event("change", { bubbles: true })); })(document.getElementById("leaveBy"))');
  check('the leave-by time is saved for today only', await h.ev('JSON.stringify(settings.leaveBy)') === JSON.stringify({ day: '2026-12-18', t: '19:05' }));
  // paused: no line
  await h.ev(`(s => { s["${k}"].pausedAt = ${T(18, 0)}; ls.set("gl.sess", s); })(ls.get("gl.sess"))`);
  check('a paused session shows no finish time', await h.ev('finishLine()') === '');
  // it is in the Train header
  await h.ev(`(s => { delete s["${k}"].pausedAt; ls.set("gl.sess", s); })(ls.get("gl.sess"))`);
  await h.ev('location.hash = "#train"; render()'); await h.page.waitForTimeout(300);
  // Kyle 21 Dec 17:27 (Train top A): on a phone the finish time moved into Tools; only the leave-by warning stays on the top
  check('the line shows in Tools on the Train tab', (await h.ev('(openTools(), document.getElementById("tools").innerText)')).match(/Finish about/i));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
