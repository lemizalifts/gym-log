// Hybrid, "I feel hurt": the planned bike session is saved as a bike session, not as a run of 2:30 per km.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ fast: true, now: '2026-12-29T09:00:00', hash: '#train', token: true, settings: { styles: ['iron'], trMode: 'iron', age: '30', ttIron: { set: 1, start: '2026-10-05', longest: 40, days: 7, longDay: 5, run30: 'yes', prev: { km: 5, s: 1500, d: '2026-12-01' } } }, mut: D => { D.cardio = ['2026-12-24', '2026-12-26', '2026-12-27'].map(d => [d, 'Run', 40, 'easy', '', '', '07:00', '', '', '', '{"k":"Easy","km":7,"s":2400}']); } });
  await h.ev('ttLoad().then(() => 1)'); await h.ev('rows.splice(0); render()'); const click = s => h.page.evaluate(s => document.querySelector(s).click(), s), wait = n => h.page.waitForTimeout(n);
  const week = () => h.ev('ttApi.weekPlan().flatMap(d => d.runs)'), n0 = (await week()).length;
  await click('[data-tt=hurt]'); await wait(200);
  let w = await week(); check('CONTROL after the tap every planned run is a bike session', w.length && w.every(r => r.done || /^Bike/.test(r.kind)), w);
  await h.ev(`(() => { const d = document.querySelector('.tt-it [data-tt=rlog]'); if (d) d.click(); else document.querySelector('[data-tt=rlog]').click(); })()`); await wait(200);
  check('the form is for the bike', /bike/i.test(await h.ev('document.querySelector(".tt-runf").innerText')), await h.ev('document.querySelector(".tt-runf").innerText'));
  const n1 = await h.ev('D.cardio.length'); await h.page.fill('#tt-rt', '45:00:00'); await click('[data-tt=rsave]'); await wait(800); check('45 hours is not saved', await h.ev('D.cardio.length') === n1 && await h.page.$('#tt-rt'), await h.ev('D.cardio.length'));
  if (!await h.page.$('#tt-rt')) return h.browser.close(); await h.page.fill('#tt-rt', '30:00'); await click('[data-tt=rsave]'); await wait(1500);
  const last = await h.ev('D.cardio[D.cardio.length - 1]'); check('30 minutes without a distance are saved as Bike', last[1] === 'Bike' && last[2] === 30 && last[0] === '2026-12-29', last);
  w = await week(); check('the bike session counts as this planned one', w.length === n0 && w.filter(r => r.done && r.kind === 'Bike').length === 1, w);
  const card = await h.ev('document.querySelector(".tt-day").innerText'); check('the card says that the bike session is logged', /Logged today: Bike 30 min/.test(card), card);
  check('it counts as one of the 2 easier sessions', await h.ev('settings.ttIron.hurtN') === 1);
  await h.ev(`document.querySelector('.tt-links [data-tt=rlog]').click()`); await wait(200); await h.page.fill('#tt-rk', '5'); await h.page.fill('#tt-rt', '30:00'); await h.ev(`[...document.querySelectorAll('[data-tt-ch=rkind] button')].find(b => b.dataset.v === "Easy").click()`); await click('[data-tt=rsave]'); await wait(1500);
  check('CONTROL "Log a run" still saves a run', await h.ev('D.cardio[D.cardio.length - 1][1]') === 'Run', await h.ev('D.cardio[D.cardio.length - 1]'));
  // a hard bike session protects the heavy leg session of the same day, as a hard run does
  const leg = await open({ fast: true, now: '2026-12-29T09:00:00', hash: '#train', token: true, settings: { styles: ['iron'], trMode: 'iron', age: '30', ttIron: { set: 1, start: '2026-10-05', longest: 40, race: { dist: 'half', d: '2027-05-14' }, days: 7, longDay: 5, run30: 'yes' } } });
  await leg.ev('ttLoad().then(() => 1)'); const d = await leg.ev('(ttApi.weekPlan().filter(d => d.lift && d.lift.legs).pop() || {}).iso'); await leg.page.clock.setFixedTime(new Date(d + 'T09:00:00'));
  const up = async (type, k) => leg.ev(`(D.cardio = [['${d}', '${type}', 30, 'hard', '', '', '08:55', '', '', '', '{"k":"${k}","km":5,"s":1800}']], render(), document.querySelector('[data-tt=lift]').dataset.up)`);
  check('CONTROL a hard run: upper body only', await up('Run', 'Easy') === 'hard run today'); check('a hard bike session: upper body only', await up('Bike', 'Bike') === 'hard session today'); await leg.browser.close();
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
