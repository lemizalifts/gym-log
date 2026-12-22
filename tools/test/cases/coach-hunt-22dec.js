/* Coach hunt 22 Dec (Kyle's break-the-app playbooks, coach part). Values the Train page never allows still reach the coach
   from the sheet and from imports, and some real patterns gave loads no one could lift. Each check is one case that failed on 1.274.0:
   RIR 99 or -3 and reps 9999 or -5 typed in the sheet; a 3x load saved past the "Are you sure?" question; 30 reps to failure in a
   6-10 range (+55% in one session); a month off with no "Done at" stamps (load still went up); the top of a machine reached
   30 reps but the slow-tempo stage asked for 10 reps at RIR 1; a pasted 2147483648 kg; NaN in the Plan session headline. */
const { open, check } = require('../lib.js');
const EX = /Incline press machine/;
const fill = (v, load, sets, at) => { while (v.length < 48) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); if (at) v[47] = at; };
const S = (r, q, n = 3) => Array.from({ length: n }, () => [r, q]);
const coachAt = async (wk, now = '2026-12-30T09:00:00') => {
  const h = await open({ now, hash: '#today', mut: D => D.log.forEach(r => { if (wk[r[0]] && EX.test(r[2] || '')) fill(r, ...wk[r[0]]); }) });
  const q = Math.max(...Object.keys(wk).map(Number)) + 1;
  const c = JSON.parse(await h.ev(`JSON.stringify(coach(rows.find(x => /Incline press machine/.test(x.name) && x.week === ${q})))`));
  c.errs = h.errs.slice(0, 2); await h.browser.close(); return c;
};
(async () => {
  let c = await coachAt({ 1: ['50', S('10', '99')] });
  check('RIR 99 typed in the sheet counts as RIR 5 (the e1RM model top), not +127.5 kg', c.load <= 60 && !c.errs.length, c);
  c = await coachAt({ 1: ['50', S('10', '-3')] });
  check('RIR -3 counts as 0', c.load === 52.5, c);
  c = await coachAt({ 1: ['50', S('9999', '2')] });
  check('reps 9999 are not a set: no load of 12,665 kg', c.none || c.load <= 60, c);
  c = await coachAt({ 1: ['50', S('-5', '2')] });
  check('reps -5 are not a set', c.none || c.load >= 50, c);
  c = await coachAt({ 1: ['2147483648', S('10', '2')] });
  check('a pasted 2147483648 kg is no base for a load', c.none, c);
  c = await coachAt({ 1: ['50', S('10', '2')], 2: ['150', S('10', '2')] });
  check('a 3x load after a normal session holds the load of the session before and says why', c.load === 50 && c.typo && /looks like a typo/.test(c.why), c);
  c = await coachAt({ 1: ['50', S('10', '2')], 2: ['5', S('10', '2')] });
  check('a tenth of the load (5 for 50) does not become the new base', c.load === 50 && c.typo, c);
  c = await coachAt({ 1: ['50', S('10', '2')], 2: ['150', S('10', '2')], 3: ['150', S('10', '2')] });
  check('a second session at the new load shows it was real: the coach follows it', c.load >= 150 && !c.typo, c);
  c = await coachAt({ 1: ['50', S('30', '0')] });
  check('30 reps to failure in a 6-10 range: at most about 10% more in one session (was +27.5 kg)', c.load > 50 && c.load <= 55 && /high-rep sets/.test(c.why), c);
  c = await coachAt({ 1: ['50', S('12', '1')] });
  check('a normal top-of-range session still adds load as before', c.load === 52.5 || c.load === 55, c);

  // a month off with no "Done at" stamps (rows typed in the sheet, imported or older than 1.99.0)
  for (const stamp of [true, false]) {
    const h = await open({ now: '2027-01-25T09:00:00', hash: '#train', mut: D => D.log.forEach(r => { if (r[0] === '1') fill(r, '50', S('10', '2'), stamp ? `2026-12-${String(14 + ({ D1: 0, D2: 1, D3: 2, D4: 3, D5: 4, D6: 5 })[r[1]]).padStart(2, '0')}T10:00` : ''); }) });
    const r = JSON.parse(await h.ev(`JSON.stringify((() => { const p = planFor(today0()), x = rows.find(y => y.week === p.week && y.day === p.code && y.plain === "Pendulum squat"); return { gap: x.gap, sets: x.sets, base: x.setsBase }; })())`));
    r.card = await h.page.evaluate(() => [...document.querySelectorAll('.card[data-i]')].find(c => /Pendulum squat/.test(c.innerText))?.querySelector('.coach')?.innerText || '');
    check(`38 days off ${stamp ? 'with' : 'without'} stamps: half the sets and about 25% less load`, r.gap === 38 && r.sets === Math.round(r.base * 0.5) && /about 25% today/.test(r.card) && !h.errs.length, r);
    await h.browser.close();
  }

  // machine at its heaviest setting: the slow-tempo stage moves on at 30 slow reps, so it must not ask for 10 at RIR 1
  { const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', mut: D => D.log.forEach(r => { if (r[0] === '1' && EX.test(r[2] || '')) fill(r, '100', S('30', '0')); }) });
    const r = JSON.parse(await h.ev(`JSON.stringify((() => { const x = rows.find(y => /Incline press machine/.test(y.name) && y.week === 2); settings.mtop = { [mk(x)]: 100 }; return coach(x); })())`));
    check('machine maxed after 30 reps: slow lowering, target up to 30 reps (was 10 at RIR 1)', r.top && r.load === 100 && r.reps === 30 && /lower over 3 s/.test(r.why), r);
    await h.browser.close(); }

  // junk reps in the sheet: the Plan session headline said "× NaN"
  { const h = await open({ now: '2026-12-27T10:00:00', hash: '#plan', mut: D => D.log.forEach(r => { if (r[0] === '1' || r[0] === '2') fill(r, '50', [['about 10', '2'], ['9999', '1']]); }) });
    await h.page.waitForTimeout(600); const t = await h.page.evaluate(() => document.body.innerText);
    check('no NaN in the Plan session headlines with junk reps', !/NaN/.test(t) && !h.errs.length, (t.match(/[^\n]*NaN[^\n]*/) || [''])[0]);
    await h.browser.close(); }
})();
