// US37 (Kyle 24 Dec): Plan > Cardio on the phone: one sentence logs a session, then this week, then one line per card; the PC keeps its cards.
const { open, check, lines } = require('../lib.js');
const NOW = '2026-12-24T10:00:00', rows = [['2026-12-21', 'Incline walk', '25', 'easy', '', '', '', '', '', '', ''], ['2026-12-22', 'Bike', '20', 'mod', '', '120', '18:10', '180 W', '', '', '']];
const mut = D => { D.cardio = rows.map(r => r.slice()); }, settings = { goals: ['muscle'], age: '34' };
(async () => { const h = await open({ now: NOW, hash: '#plan/cardio', token: true, touch: true, vp: [390, 844], settings, mut }), P = h.page; await P.waitForTimeout(800);
  const say = () => P.evaluate(() => document.querySelector('.cdsen').textContent.replace(/\s+/g, ' ').trim()), open1 = () => P.evaluate(() => [...document.querySelectorAll('.cdp')].filter(e => e.offsetHeight).map(e => e.id).join());
  check('it opens on the minutes, which are not chosen', /^Today I did how long\? of incline walk and it felt easy$/.test(await say()) && await open1() === 'cdp-m', await say());
  await P.click('[data-act=cdsave]'); check('Save with no minutes saves nothing and says why', await h.ev('D.cardio.length') === 2 && /minutes/.test(await P.innerText('#cdmsg')));
  await P.click('[data-cdmin="30"]'); check('a tap on 30 closes the panel', await open1() === '' && /30 min/.test(await say()), await say());
  await P.click('[data-cdw=t]'); check('one panel at a time, and the word says it is open', await open1() === 'cdp-t' && await P.getAttribute('[data-cdw=t]', 'aria-expanded') === 'true'); await P.click('[data-cd=t] [data-v=Bike]');
  await P.click('[data-cdw=e]'); await P.click('[data-cd=e] [data-v=hard]'); check('the sentence follows each choice', await say() === 'Today I did 30 min of cycling and it felt hard' && await open1() === '', await say());
  await P.click('[data-cdw=m]'); await P.fill('#cdMin', '37'); check('typed minutes go in the sentence', /37 min/.test(await say()));
  await P.click('.cdact summary'); check('Details holds time, heart rate, workload and the hot day tick', await P.evaluate(() => ['cdTime', 'cdHr', 'cdDet', 'cdWork', 'cdWorkU', 'cdHot'].every(i => document.getElementById(i).offsetHeight)));
  await P.click('[data-act=cdsave]'); await P.waitForTimeout(500); const last = await h.ev('D.cardio[D.cardio.length - 1]');
  check('Save writes what the sentence says', last[0] === '2026-12-24' && last[1] === 'Bike' && last[2] == 37 && last[3] === 'hard', last);
  check('the week counts it and the list shows it', /82 of 150 min/.test(await P.innerText('.cdwks')) && await P.evaluate(() => document.querySelectorAll('.cditem').length) === 3, await P.innerText('.cdwks'));
  await lines(h); const v = (await P.innerText('#view')).replace(/\s+/g, ' ');
  for (const w of ['Add a cardio plan', 'Steps today', '7-day average', 'Daily goal']) check(`"${w}" is in a line`, v.toLowerCase().includes(w.toLowerCase())); check('the 7 day bars are there', await P.evaluate(() => document.querySelectorAll('[data-cdpick]').length) === 7);
  await P.fill('#cdGoal', '9000'); await P.click('[data-act=cdsteps]'); await P.waitForTimeout(300); check('the step goal saves and its line stays open', await P.evaluate(() => document.querySelector('[data-cdl=steps]').open && /9,000/.test(document.querySelector('[data-cdl=steps] summary').textContent)));
  await P.click('[data-act=cdplan][data-v="1"]'); await P.waitForTimeout(400); check('a new plan shows in the same line', await P.evaluate(() => !!document.querySelector('[data-cdl=plan][open] .cpl')));
  await h.ev(`(settings.goals = ['sport', 'muscle'], render(), 1)`); await P.waitForTimeout(200); check('Sport has its own line', /Sport plan/i.test(await P.innerText('[data-cdl=goal] summary')));
  for (const [w, ts] of [[260, ''], [320, ''], [320, 'xl'], [390, 'xl'], [430, 'l'], [768, '']]) { await P.setViewportSize({ width: w, height: 700 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await P.waitForTimeout(300);
    const r = await P.evaluate(() => ({ side: document.scrollingElement.scrollWidth <= innerWidth, cut: [...document.querySelectorAll('.cdsay button,.cdsay summary,.cdln summary *,.cdb b')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) }));
    check(`${w} px ${ts || 'normal'}: nothing cut, no sideways scroll`, r.side && !r.cut.length, r); }
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const t = await open({ now: NOW, hash: '#train', token: true, touch: true, vp: [390, 844], settings: { ...settings, trMode: 'cardio' }, mut }); await t.page.waitForTimeout(900); check('Train in cardio mode has the same sentence', await t.page.evaluate(() => /30|how long/.test(document.querySelector('.cdsen')?.textContent || ''))); await t.browser.close();
  const p = await open({ now: NOW, hash: '#plan/cardio', token: true, vp: [1440, 900], settings, mut }); await p.page.waitForTimeout(800); check('PC keeps its cards', await p.page.evaluate(() => /Quick log/.test(document.querySelector('#view').textContent) && !document.querySelector('.cdsen')));
  await p.page.click('[data-cdmin="45"]'); check('PC: the minutes tap works with no errors', await p.page.inputValue('#cdMin') === '45' && !p.errs.length, p.errs.slice(0, 3)); await p.browser.close();
})();
