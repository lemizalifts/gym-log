// D16 (Kyle 16 Dec + 18 Dec 13:47): Strength page with plateau finder, records calendar, forecast, lifetime totals,
// variants and gyms, anchor lifts from the log, competition place. Phone: tabs Lifts / Records / Compete / Totals. Web: every card.
const { open, check } = require('../lib.js');
// 3 logged weeks; squat and deadlift as the first lift of D1 and D3
const fill = (v, load, sets, plain) => { while (v.length < 47) v.push(''); if (plain) v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3) fill(r, String(40 + w * 2.5), [['10', '2'], ['9', '1'], ['8', '1']]); });
  [['D1', 'Squat', 150], ['D3', 'Deadlift', 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 3; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, String(w0 + 2.5 * w), [['3', '2'], ['3', '1'], ['3', '1']], n); } }); };
(async () => { const h = await open({ now: '2027-01-06T09:00:00', hash: '#progress/strength', token: true, mut, settings: { pl: { date: '', name: '', goal: {}, start: { bench: 120 } } } });
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(700);
  const vis = () => h.page.evaluate(() => [...document.querySelectorAll('#view>[data-stt]')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.stt));
  const a = await h.page.evaluate(() => ({ tabs: [...document.querySelectorAll('[data-sttabs] button')].map(b => b.textContent), anch: [...document.querySelectorAll('.dsanch td.n')].filter(t => /\d/.test(t.textContent)).length, cards: ['dsplat', 'dscal', 'dstot', 'dsanch'].map(c => !!document.querySelector('.' + c)) }));
  check('phone has 4 tabs: Lifts, Records, Compete, Totals', a.tabs.join() === 'Lifts,Records,Compete,Totals', a.tabs);
  check('plateau finder, records calendar, lifetime totals, anchor lifts are built', a.cards.every(Boolean), a.cards);
  check('anchor lifts have numbers from the log', a.anch >= 4, a);
  let v = await vis(); check('Lifts tab shows only lift cards', v.length && v.every(t => t === 'lifts'), v);
  for (const [t, n] of [['records', 'Records'], ['compete', 'Compete'], ['totals', 'Totals']]) { await h.page.click(`[data-sttabs] button[data-v="${t}"]`); await h.page.waitForTimeout(250); v = await vis(); check(n + ' tab shows only its cards', v.length && v.every(x => x === t), v); }
  check('competition place shows with a typed bench', await h.page.evaluate(() => /Typical winning total/.test((document.querySelector('.dsplace') || {}).textContent || '')));
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(700);
  const w = await h.page.evaluate(() => ({ tabs: getComputedStyle(document.querySelector('[data-sttabs]')).display, hidden: [...document.querySelectorAll('#view>[data-stt]')].filter(e => getComputedStyle(e).display === 'none').length }));
  check('web: no tabs, every card shows', w.tabs === 'none' && w.hidden === 0, w);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
