/* BS85 (1.144.0): records per gym. The day's gym comes from the Day marks token gym:<id>; the main gym is the default. */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { [['1', '50'], ['2', '55'], ['3', '52.5']].forEach(([w, l]) => D.log.filter(r => r[0] === w && r[1] === 'D1').forEach(r => fill(r, l, [['10', '1'], ['10', '1'], ['10', '1']]))); };
(async () => {
  const gyms = [{ id: 'g1', name: 'Home gym' }, { id: 'g2', name: 'Town gym' }];
  const h = await open({ now: '2027-01-10T09:00:00', hash: '#progress/strength', mut, settings: { gyms, gymMain: 'g1' } });
  // week 3 D1 was at the town gym
  await h.ev('(() => { const i = sessIdx(3, "D1"), all = ls.get("gl.marks", {}); all[dayKey(i)] = { gym: "g2" }; ls.set("gl.marks", all); markMemo = null; })()');
  check('a session takes the day\'s gym mark', await h.ev('rowGym(dayRows(3, "D1")[0])') === 'g2');
  check('other sessions are at the main gym', await h.ev('rowGym(dayRows(2, "D1")[0])') === 'g1');
  const town = JSON.parse(await h.ev('JSON.stringify(records("g2").map(r => r.y.week))'));
  check('Town gym records use only town sessions', town.every(w => w === 3), town);
  const home = JSON.parse(await h.ev('JSON.stringify(records("g1").filter(r => r.kind === "best").map(r => r.y.week))'));
  check('Home gym: week 2 (55 kg) beat week 1 (50 kg)', home.includes(2), home);
  await h.ev('render()'); await h.page.waitForTimeout(300);
  check('records card has gym chips', await h.page.evaluate(() => document.querySelectorAll('.recgyms [data-act=recgym]').length === 3));
  await h.page.evaluate(() => document.querySelector('.recgyms [data-v=g2]').click()); await h.page.waitForTimeout(300);
  check('tapping a gym filters the card', await h.ev('recGym') === 'g2' && await h.page.evaluate(() => document.querySelector('.recgyms .on')?.dataset.v === 'g2'));
  check('the marks cell carries the gym', await h.ev('marksCell(sessIdx(3, "D1"))') === 'gym:g2');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
