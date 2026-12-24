const { open, check } = require('../lib.js');
// QA round 2 (Train): a load must be a number from 0 up ("12,5" is 12.5); junk is refused with a sentence and not written.
// The recap's "more sessions" fact never shows for a total of 0 or less. Clearing the day's last set clears Daily G.
const tryLoad = (h, i, k, load) => h.page.evaluate(async ([i, k, load]) => {
  const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelectorAll('.set')[k], fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
  const ld = c.querySelector('[data-a=load]'); ld.value = load; fire(ld, 'input'); fire(ld, 'change');
  const r = set.querySelector('[data-a=reps]'); r.value = '8'; fire(r, 'input'); set.querySelector('.rir button[data-v="2"]').click();
  set.querySelector('[data-a=save]').click(); await new Promise(z => setTimeout(z, 200));
  const s2 = document.querySelector('.card[data-i="' + i + '"]').querySelectorAll('.set')[k];
  const msg = ((s2.querySelector('.err') || {}).textContent || '') + ((s2.querySelector('.oddask span') || {}).textContent || '');
  const yes = s2.querySelector('[data-a=oddyes]'); if (yes) { yes.click(); await new Promise(z => setTimeout(z, 200)); }
  return msg;
}, [i, k, load]);
(async () => {
  let h = await open({ now: '2026-12-14T18:00:00', hash: '#train', token: true }); await h.page.waitForTimeout(700);
  const I = await h.page.evaluate(() => [...document.querySelectorAll('.card[data-i]')].map(c => +c.dataset.i).filter(i => document.querySelector('.card[data-i="' + i + '"] input[data-a=load]:not([type=hidden])')));
  for (const [bad, k] of [['-20', 0], ['1e9', 1], ['abc', 2]]) {
    const msg = await tryLoad(h, I[0], k, bad); await h.page.waitForTimeout(150);
    const s = await h.ev(`rows[${I[0]}].s[${k}]`);
    check(`load "${bad}" is refused with a sentence`, s.reps === '' && /Load must be a number from 0 up/.test(msg), { msg, s });
  }
  check('no junk load reaches the sheet', !h.writes.some(w => /"-20"|"1e9"|"abc"/.test(w)), h.writes.filter(w => /Log!H/.test(w)).map(w => w.slice(0, 200)));
  await tryLoad(h, I[1], 0, '12,5'); await h.page.waitForTimeout(150);
  const s1 = await h.ev(`rows[${I[1]}].s[0]`);
  check('"12,5" saves as 12.5', s1.reps === '8' && s1.load === '12.5', s1);
  await tryLoad(h, I[2], 0, '0'); await h.page.waitForTimeout(150);
  check('0 (bodyweight only) still saves', (await h.ev(`rows[${I[2]}].s[0]`)).load === '0');
  // recap fact: a session total of 0 or less never gives "With -N more session"
  await h.ev('loadFacts()');   // facts.js loads on demand
  const facts = await h.ev(`(() => { const out = [];
    for (const ton of [-20000, 0]) for (let s = 1; s < 40; s++) { let x = s; const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
      factLines({ bw: 80, ton, reps: 16, top: { x: { n: "Squat" }, w: -20, r: 8 }, prs: [], parts: 0 }, { life: 500000 + ton, steps: 0, stepsLife: 0, only: ["next", "pyramid"] }, x => x.n, rnd, { blk: new Set(), wk: new Set() }, "q" + s).forEach(c => out.push(c.t)); }
    return out.filter(t => /more session/.test(t)); })()`);
  check('no "more session" fact for a total of 0 or less', facts.length === 0, facts.slice(0, 2));
  await h.browser.close();

  // clear every set after saving: Daily G (day done) is cleared too
  h = await open({ now: '2026-12-14T18:00:00', hash: '#train', token: true }); await h.page.waitForTimeout(700);
  const i0 = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i);
  await tryLoad(h, i0, 0, '60'); await h.page.waitForTimeout(400);
  const gOn = await h.ev(`dval(dailyIndexFor(today0()), "G")`);
  check('first set marks the day in Daily G', !!gOn, gOn);
  await h.page.waitForTimeout(700);   // taps within a second of Save do not arm Clear (rage taps, train-chaos.js)
  await h.page.evaluate(async i => { for (let t = 0; t < 2; t++) { document.querySelector('.card[data-i="' + i + '"] .set [data-a=save]').click(); await new Promise(z => setTimeout(z, 600)); } }, i0);
  await h.page.waitForTimeout(500);
  const left = await h.ev(`dayRows(week, day).reduce((a, x) => a + loggedSets(x), 0)`), gOff = await h.ev(`dval(dailyIndexFor(today0()), "G")`);
  check('clearing the last set clears Daily G', left === 0 && gOff === '' && h.writes.some(w => /Daily!G\d+","values":\[\[""\]\]/.test(w)), { left, gOff, g: h.writes.filter(w => /Daily!G/.test(w)).map(w => w.slice(0, 120)) });
  check('no page errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
