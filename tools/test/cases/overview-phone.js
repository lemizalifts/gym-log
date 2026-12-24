// US46 (Kyle 24 Dec): Progress > Overview on the phone: score and muscle map first, This week beside All time, then lines; the PC keeps its cards.
const { open, check } = require('../lib.js');
const mut = D => { let n = 0; for (const r of D.log) if (+r[0] >= 1 && +r[0] <= 5 && +r[3]) { while (r.length < 47) r.push(''); r[7] = 40 + (n++ % 5) * 10; for (let k = 0; k < +r[3]; k++) { r[8 + 2 * k] = '10'; r[9 + 2 * k] = '1'; r[29 + k] = r[7]; } r[22] = r[3]; } };
// every number and name on the page, from the cards of the PC and from the phone
const items = P => P.evaluate(() => { const t = (s, f = e => e.textContent) => [...document.querySelectorAll('#view ' + s)].map(f);
  return { groups: t('.stg h4'), pct: t('.stbar em'), muscles: t('.sglist [data-sg]').sort(), badges: t('.bdtile').length, all: t('.bdall .badge').length, recaps: t('[data-recap]'), chips: t('[data-swin] button'), legend: t('.tlegend span'), acts: t('[data-act]', e => e.dataset.act).sort(), records: t('.recstrip b') }; });
(async () => { let h = await open({ now: '2027-01-06T19:00:00', hash: '#progress', token: true, mut }), P = h.page;
  await P.setViewportSize({ width: 390, height: 844 }); await P.waitForTimeout(1200);
  const phone = await items(P);
  check('order: score and map, two columns, records, badges, recap', await P.evaluate(() => [...document.querySelector('#view').children].map(e => ['sscore', 'ovcols', 'recstrip', 'strk', 'rc-entry'].find(c => e.classList.contains(c))).join() === 'sscore,ovcols,recstrip,strk,rc-entry'), await P.evaluate(() => [...document.querySelector('#view').children].map(e => e.className)));
  check('the map is large: 300 px wide or more', await P.evaluate(() => document.querySelector('.bodywrap svg').getBoundingClientRect().width >= 300));
  const want = await h.ev('(() => { const w = pWeek, r = rows.filter(x => x.week === w); return [String(Math.round(r.reduce((a, x) => a + (num(x.hard) || 0), 0))), String(r.filter(isPR).length)]; })()');
  const sum = await P.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ovsum div')].map(d => [d.firstChild.textContent, d.lastChild.textContent])));
  check('This week holds sessions, hard sets and new bests of the week', sum['Hard sets'] === want[0] && sum['New bests'] === want[1] && /^\d\/\d$/.test(sum.Sessions) && /\/\d/.test(sum['All muscles']), [sum, want]);
  const head = () => P.evaluate(() => document.querySelector('.ovc h2').textContent), now = +(await h.ev('pWeek')), was = await head(); await h.ev('(pWeek--, render(), 1)'); await P.waitForTimeout(200);
  check('the column says This week only for the week of today, else its number', was === 'This week' && await head() === 'Week ' + (now - 1), [was, await head(), now]); await h.ev('(pWeek++, render(), 1)'); await P.waitForTimeout(200);
  await P.click('.ovall summary'); await P.waitForTimeout(100); await P.click('[data-stg]'); await P.waitForTimeout(250);
  check('a group opens to its muscles, and an opened list stays open after it', await P.evaluate(() => document.querySelectorAll('.stmus div').length > 0 && document.querySelector('.ovall').open));
  await P.click('[data-stg]'); await P.click('.ssn'); await P.waitForTimeout(200); check('a tap on the score shows the part of each lift', await P.evaluate(() => !!document.querySelector('.sscore .mo-split')));
  await P.click('.sglist [data-sg]'); await P.waitForTimeout(400); check('a tap on a muscle opens its sheet', await P.evaluate(() => document.getElementById('muscle').classList.contains('on'))); await P.click('[data-act=muscleclose]'); await P.waitForTimeout(400);
  await P.click('.ovcmp'); await P.waitForTimeout(500); check('Baseline vs now opens', await P.evaluate(() => document.getElementById('compare').classList.contains('on'))); await P.click('[data-act=compareclose]'); await P.waitForTimeout(400);
  await P.click('.strk summary'); await P.waitForTimeout(100); await P.click('[data-bdfam]'); await P.waitForTimeout(400); check('Badges opens to the tiles, and a tile opens the full list', await P.evaluate(() => document.querySelector('.bdall').open));
  for (const w of [320, 390, 768]) { await P.setViewportSize({ width: w, height: 700 }); await P.waitForTimeout(300); check(w + ' px: nothing too wide or cut', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth && ![...document.querySelectorAll('.ovcols *,.ssh *')].some(e => e.getClientRects().length && !e.closest('svg,.vh') && e.getBoundingClientRect().right > innerWidth))); }
  await h.ev('(ls.set("gl.badgesNew", [badges().find(b => b[2])[1]]), render(), 1)'); await P.waitForTimeout(200); const bd = () => P.evaluate(() => document.querySelector('[data-plo="bd"]').open), nw = await P.evaluate(() => document.querySelectorAll('.bdtile.new').length), o1 = await bd();
  if (o1) await P.click('[data-plo="bd"] > summary'); await P.waitForTimeout(150); await h.ev('(render(), 1)'); await P.waitForTimeout(200);
  check('a new badge waits: a Badges line the person closed stays closed after a redraw', nw === 1 && o1 && !(await bd()), [nw, o1]); await h.ev('(ls.set("gl.badgesNew", []), render(), 1)'); await P.waitForTimeout(200);
  await P.setViewportSize({ width: 1440, height: 900 }); await P.waitForTimeout(800);
  const pc = await items(P); check('PC keeps its cards, and the phone holds every item of them', JSON.stringify(pc) === JSON.stringify(phone) && !(await P.evaluate(() => document.querySelector('.ovcols,.stl'))), Object.keys(pc).filter(k => JSON.stringify(pc[k]) !== JSON.stringify(phone[k])).map(k => [k, pc[k], phone[k]]));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-14T09:00:00', hash: '#progress', token: true, ls: { 'gl.badgesNew': ['First session'] } }); await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(1200);
  check('empty log: the empty map and all ranks show', await h.page.evaluate(() => !!document.querySelector('.ssempty svg.body') && document.querySelectorAll('.ssempty .sglist button').length > 9)); check('no errors (empty log)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
