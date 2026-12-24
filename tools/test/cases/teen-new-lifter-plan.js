/* Rulebook G2 and L2: ages 13 to 17 get the new-lifter block whatever training age they give. Adults and an unknown age keep their own. */
const { open, check } = require('../lib.js');
const TEEN = { dob: '2011-06-01', ageOk: { band: 'teen', guardian: true } }, ADULT = { dob: '1996-06-01', ageOk: { band: 'adult' } };
const BASE = { sheetMode: 'own', sheetId: 'friend-sheet', sheetReady: true, exp: '3plus', goals: ['strength'], styles: ['power'], gender: 'male' };
const build = `(() => { const out = {}; for (const exp of ['new', 'int', 'adv']) for (const days of [3, 4, 6]) {
  const p = pbBuild(Object.assign(pbDefaults(), { exp, days, mins: 90, kit: 'full', style: 'power', pri: ['Chest', 'Back', 'Quads'], weeks: 9 }));
  out[exp + days] = { pri: Math.max(...Object.values(p.peak)), sbd: [...new Set(p.ses.flatMap(s => s.ex.filter(x => x.sbd).map(x => x.reps)))].join(), low: Math.min(...p.ses.flatMap(s => s.ex.map(x => parseInt(x.reps)))), exp: p.o.exp }; } return out; })()`;
const tech = `(() => { const z = rows[0].s[0], r = z.reps; z.reps = '8'; const t = techCard(); z.reps = r; return t; })()`;
const go = async who => { const h = await open({ now: '2026-12-14T09:00:00', token: true, hash: '#plan/build', settings: { ...BASE, ...who } }); await h.page.waitForTimeout(700); return h; };
(async () => {
  let h = await go(TEEN), p = await h.ev(build);
  for (const k in p) { check(`age 15, ${k}: 12 weekly sets at most for a priority muscle`, p[k].pri <= 12, p[k]); check(`age 15, ${k}: squat, bench and deadlift at 6 to 8 reps, nothing under 5`, p[k].sbd === '6-8' && p[k].low >= 5, p[k]); }
  const v = () => h.page.evaluate(() => ({ exp: document.querySelectorAll('#view [data-pb=exp] button').length, spec: document.querySelectorAll('#view [data-pb=spec] button').length, days: document.querySelectorAll('#view [data-pb=days] button').length, t: document.querySelector('#view').innerText }));
  let s = await v();
  check('age 15: no training age buttons and no specialise row, one line says why', !s.exp && !s.spec && s.days === 6 && /Under 18, each block uses the new-lifter plan/.test(s.t), [s.exp, s.spec, s.days]);
  await h.page.evaluate(() => { pb.o.spec = 'Chest'; document.querySelector('#view .pbgo').click(); }).catch(() => h.ev(`pb.o.spec = 'Chest'`)); await h.page.evaluate(() => document.querySelector('#view .pbgo').click()); await h.page.waitForTimeout(500);
  const b = await h.ev(`({ sbd: [...new Set(pb.plan.ses.flatMap(s => s.ex.filter(x => x.sbd).map(x => x.reps)))].join(), notes: pb.plan.notes.join(' '), kept: settings.exp })`);
  check('age 15: the built block has no specialised muscle, and the setup answer is kept', !/Specialise/.test(b.notes) && b.kept === '3plus', b);
  check('age 15: Techniques to try does not name specialization blocks', /Hard straight sets/.test(await h.ev(tech)) && !/Specialization/.test(await h.ev(tech)));
  check('age 15: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // setup: 5 training days and "3 years or more"
  for (const [n, who, want] of [['age 15', TEEN, 'Full body ×3'], ['age 30', ADULT, 'Upper / Lower + Push']]) for (const [scr, vp] of [['phone', null], ['PC', [1280, 900]]]) {
    h = await open({ now: '2026-12-14T09:00:00', token: true, ...(vp ? { vp } : {}), settings: { ...BASE, ...who, wdays: [0, 1, 2, 4, 5], days: 5, mins: 75, priority: ['Chest'] } });
    await h.ev('showOnboarding()'); await h.page.waitForTimeout(700);
    await h.ev(vp ? '(() => { ob.pc = 6; obpApi.obpShow(); })()' : `(() => { ob.step = OB.indexOf('split') - 1; obApi.obGo(1); })()`); await h.page.waitForTimeout(700);
    const first = await h.page.evaluate(() => (document.querySelector('.obsplit b, .op-split b') || {}).textContent);
    check(`${n}, setup on a ${scr}: first split offered`, String(first).startsWith(want), first); await h.browser.close(); }

  for (const [n, who] of [['age 30', ADULT], ['age not known', {}]]) { h = await go(who); p = await h.ev(build); s = await v();
    check(`${n}: the answer still sets the volume (12, 18, 24) and the main lift reps`, p.new4.pri === 12 && p.int4.pri === 18 && p.adv4.pri === 24 && p.new4.sbd === '6-8' && p.adv4.sbd === '2-5', p);
    check(`${n}: Techniques to try keeps specialization blocks`, /Specialization/.test(await h.ev(tech)));
    check(`${n}: training age and specialise rows stay`, s.exp === 3 && s.spec > 3, [s.exp, s.spec]); await h.browser.close(); }
})();
