/* Coach hunt follow-up (22 Dec): a wrong number in ONE set's own load cell (60 typed as 600) was followed by the coach:
   the next load came from the 600. A set load over 5 times the middle load of the session's sets (and 20 more) counts at
   that middle load. Back-off sets (100, 60, 60; 100, 30, 30) and ramps (60, 80, 100; 20, 60, 100; 40, 80, 130) are real and stay. */
const { open, check } = require('../lib.js');
const EX = /Incline press machine/;
// loads: one per set; the row's own load (col H) is the first
const fill = (v, loads, r = '10', q = '2') => { while (v.length < 48) v.push(''); v[7] = loads[0]; loads.forEach((w, k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = w; }); };
const coachAt = async wk => {
  const h = await open({ now: '2026-12-30T09:00:00', hash: '#today', mut: D => D.log.forEach(r => { if (wk[r[0]] && EX.test(r[2] || '')) fill(r, ...wk[r[0]]); }) });
  const q = Math.max(...Object.keys(wk).map(Number)) + 1;
  const c = JSON.parse(await h.ev(`JSON.stringify(coach(rows.find(x => /Incline press machine/.test(x.name) && x.week === ${q})))`));
  c.errs = h.errs.slice(0, 2); await h.browser.close(); return c;
};
(async () => {
  let c = await coachAt({ 1: [['60', '60', '60']] });
  const base = c.load;
  check('three sets at 60: the coach stays near 60', base >= 60 && base <= 66, c);
  c = await coachAt({ 1: [['60', '600', '60']] });
  check('60, 600, 60 (one set typed 10 times too big): the next load is the same as for 60, 60, 60', c.load === base && !c.errs.length, c);
  c = await coachAt({ 1: [['60', '60', '600']] });
  check('the typo in the last set: same answer', c.load === base, c);
  c = await coachAt({ 1: [['60', '60', '60']], 2: [['60', '600', '60']] });
  check('the typo in the newest of two sessions: the next load is not above 66', c.load <= 66 && c.load >= 60, c);
  c = await coachAt({ 1: [['100', '60', '60']] });
  check('a top set with lighter back-off sets (100, 60, 60) is real: the coach works from 100', c.load >= 95, c);
  c = await coachAt({ 1: [['60', '80', '100']] });
  check('a ramp (60, 80, 100) is real: the coach works from 100', c.load >= 95, c);
  c = await coachAt({ 1: [['40', '80', '130']] });
  check('a wide ramp (40, 80, 130) is real: the coach works from 130', c.load >= 125, c);
  c = await coachAt({ 1: [['20', '60', '100']] });
  check('a warm-up ramp (20, 60, 100) is real: the coach works from 100', c.load >= 95, c);
  c = await coachAt({ 1: [['100', '30', '30']] });
  check('a top set with back-off sets under a third (100, 30, 30) is real: the coach works from 100', c.load >= 95, c);
  c = await coachAt({ 1: [['30', '100']] });
  check('two sets, 30 then 100, are real: the coach works from 100', c.load >= 95, c);
  c = await coachAt({ 1: [['6', '60', '60']] });
  check('a typo DOWN in set 1 (6, 60, 60) does not pull the other sets down', c.load >= 60 && c.load <= 66, c);
  c = await coachAt({ 1: [['600', '60', '60']] });
  check('the typo in set 1 (600, 60, 60): same answer as 60, 60, 60', c.load === base, c);
  c = await coachAt({ 1: [['600', '60']] });
  check('two sets, 600 then 60: the coach works from 60', c.load >= 60 && c.load <= 66, c);
  c = await coachAt({ 1: [['60', '600']] });
  check('two sets, 60 then 600: the coach works from 60', c.load >= 60 && c.load <= 66, c);
  c = await coachAt({ 1: [['20', '20', '20', '110', '110']] });
  check('three light sets then two heavy sets (20, 20, 20, 110, 110) are real: the coach works from 110', c.load >= 105, c);
  // verifier cases (22 Dec): a real heavy set beside light sets, with the weeks before at that load
  const W = ['140', '140', '140'];
  c = await coachAt({ 1: [W], 2: [W], 3: [['20', '140']] });
  check('two weeks at 140, then 20 and 140: the coach works from 140', c.load >= 135, c);
  c = await coachAt({ 1: [W], 2: [W], 3: [['20', '20', '140']] });
  check('two weeks at 140, then 20, 20, 140: the coach works from 140', c.load >= 135, c);
  c = await coachAt({ 1: [W], 2: [W], 3: [['140', '20']] });
  check('two weeks at 140, then 140 and one light back-off set of 20: the coach works from 140', c.load >= 135, c);
  c = await coachAt({ 1: [['20', '20', '140']] });
  check('a first session of 20, 20, 140 (7 times, not a slipped decimal) is real: the coach works from 140', c.load >= 135, c);
  c = await coachAt({ 1: [['60', '60', '60']], 2: [['60', '60', '60']], 3: [['60', '600', '60']] });
  check('two weeks at 60, then 60, 600, 60: the 600 is a typo, the next load is not above 66', c.load >= 60 && c.load <= 66, c);
})();
