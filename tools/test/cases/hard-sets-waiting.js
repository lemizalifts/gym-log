// Sets that wait on the phone (slow signal) count as hard sets in the recap, also after the sheet was read again without them
const { open, check } = require('../lib.js');
const kpi = h => h.page.evaluate(() => { const e = document.querySelector('#nutshell'); return { sets: e.querySelector('.nutbig').textContent, hard: e.querySelector('.kpi .v').textContent }; });
(async () => {
  const h = await open({ now: '2026-12-14T17:00:00', token: true, hash: '#train', mode: 'offline', settings: { motion: 'off' } });
  await h.page.waitForTimeout(300);
  // every set of the session logged; the sheet has the first two exercises, the rest waits on the phone
  const want = await h.ev(`(async () => {
    const rs = dayRows(week, day), fill = x => { x.load = "50"; x.s.forEach((z, k) => { if (k < x.sets) Object.assign(z, { reps: "8", rir: "1", load: "50" }); }); };
    ensureGrid = ensureMarksCol = ensureEnjoyCol = ensureLastSetCol = ensureEq5Cols = async () => {}; syncReview = async () => false;
    rs.slice(0, 2).forEach(x => { fill(x); x.hard = String(x.sets); cacheLog(x); });
    window.__snap = JSON.parse(JSON.stringify(D)); __snap.log.forEach(v => { if (v && v[1] && !v[8]) v[22] = "0"; });   // the sheet works out 0 for a row with no sets
    getRanges = async q => /App settings/.test(q[0]) ? [[], [[String(LV())]]] : q.length > 2 ? [__snap.mach, __snap.log, __snap.prog, __snap.targets, __snap.daily, __snap.review, __snap.lib, __snap.tape, __snap.rvHead].map(v => JSON.parse(JSON.stringify(v || []))) : q.length === 2 ? [__snap.review, __snap.rvHead] : (() => { throw { code: "offline" }; })();
    for (const x of rs.slice(2)) { fill(x); await writeLog(x, "sets"); }
    return { sets: rs.reduce((a, x) => a + x.sets, 0), sent: rs[0].sets + rs[1].sets, wait: queue.length }; })()`);
  await h.ev('nutshell()'); let o = await kpi(h);
  check('with no read in between, all sets are hard sets', want.wait > 0 && o.hard === String(want.sets), { want, o });
  await h.ev('refresh(true, false)'); await h.page.waitForTimeout(800);
  await h.ev('nutshell()'); o = await kpi(h);
  check('the sheet is read again: the recap still counts the hard sets that wait', o.sets === `${want.sets}/${want.sets} sets` && o.hard === String(want.sets), { want, o });
  check('the phone copy keeps the count', await h.ev(`dayRows(week, day).every(x => D.log[x.r - 5][22] === String(x.sets))`));
  // a set flag that waits is in the count too, and a row with nothing waiting keeps the number of the sheet
  const f = await h.ev(`(async () => { const rs = dayRows(week, day), x = rs[2]; x.flag = "G"; await writeLog(x, "flags"); __snap.log[rs[0].r - 5][22] = "2.5"; await refresh(true, false); const n = dayRows(week, day); return [n[0].hard, n[2].hard, String(n[2].sets - 0.5)]; })()`);
  check('a waiting grip flag halves one set; the sheet decides for a row that does not wait', f[0] === '2.5' && f[1] === f[2], f);
  await h.browser.close();

  // the answer to set 1 comes back after set 2 is logged
  const g = await open({ now: '2026-12-14T17:00:00', token: true, hash: '#train', settings: { motion: 'off' } });
  await g.page.waitForTimeout(300);
  const r = await g.ev(`(async () => { const x = dayRows(week, day)[0], put = k => { x.load = "50"; Object.assign(x.s[k], { reps: "8", rir: "1", load: "50" }); }; const real = getRanges; let free, n = 0;
    getRanges = async q => { if (!/^Log!U/.test(q[0])) return real(q); if (!n++) { await new Promise(s => free = s); return [[["5%", "60", "1"]]]; } throw { code: "offline" }; };
    put(0); const a = writeLog(x, "sets"); for (let i = 0; i < 60 && !free; i++) await new Promise(s => setTimeout(s, 100));
    const held = !!free; put(1); const b = writeLog(x, "sets"), atOnce = x.hard; await b; x.load = "45"; free(); await a; const two = x.hard, late = x.vs;
    getRanges = async q => /^Log!U/.test(q[0]) ? [[["5%", "60", "1.5"]]] : real(q); await writeLog(x, "sets");
    return { held, atOnce, two, late, own: x.hard, vs: x.vs }; })()`);
  check('a late answer for set 1 does not take set 2 out of the count', r.held && r.two === '2', r);
  check('its "vs last week" is still used, also with another load in the box', r.late === '5%', r);
  check('a new set counts at once, before the sheet is read', r.atOnce === '2', r);
  check('an answer for the sets on the screen is used', r.own === '1.5' && r.vs === '5%', r);
  // the sheet is read again while the save still reads its row; then a set of another phone joins the row while the save is sent
  const q = await g.ev(`(async () => { const x = dayRows(week, day)[1], put = k => { x.load = "50"; Object.assign(x.s[k], { reps: "8", rir: "1", load: "50" }); }; let free;
    D.log[x.r - 5][22] = "0"; getRanges = async () => { await new Promise(s => free = s); throw { code: "offline" }; };
    put(0); const p = writeLog(x, "sets"); for (let i = 0; i < 60 && !free; i++) await new Promise(s => setTimeout(s, 50)); D = JSON.parse(JSON.stringify(D)); digest(); const held = !!free, mid = dayRows(week, day)[1].hard;
    getRanges = async q => { if (/^Log!U/.test(q[0])) return [[["5%", "60", "1"]]]; throw { code: "offline" }; }; free(); await p;
    const y = dayRows(week, day)[2], real = enqueue; y.load = "50"; Object.assign(y.s[0], { reps: "8", rir: "1", load: "50" }); enqueue = async () => { await 0; y.s[1] = { ...y.s[0], reps: "7" }; return true; };
    await writeLog(y, "sets"); enqueue = real; return { held, mid, joined: y.hard }; })()`);
  check('a new read of the sheet during the save keeps the count', q.held && q.mid === '1', q);
  check('a set that joins from another phone during the save counts', q.joined === '2', q);
  check('no errors', !g.errs.length, g.errs);
  await g.browser.close();
})();
