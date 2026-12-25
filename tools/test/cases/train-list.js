/* US11 (Kyle 24 Dec): Train on the phone is one list. Every lift is a line, one lift is open, and the PC keeps its cards. */
const { open, check, logSet } = require('../lib.js');
const NOW = '2026-12-23T09:00:00', W = (h, ms) => h.page.waitForTimeout(ms);
const st = h => h.page.evaluate(() => ({ open: [...document.querySelectorAll('.tli')].map((t, k) => t.classList.contains('on') ? k : -1).filter(k => k >= 0), cards: [...document.querySelectorAll('#deck .card[data-i]')].filter(c => c.offsetHeight).length, lines: [...document.querySelectorAll('.tll')].filter(b => b.offsetHeight).map(b => b.innerText.replace(/\s+/g, ' ').trim()), top: document.getElementById('top').offsetHeight, y: Math.round((document.querySelector('.tli.on')?.getBoundingClientRect().top ?? 0) - document.getElementById('top').getBoundingClientRect().bottom), wide: document.documentElement.scrollWidth > innerWidth }));
(async () => {
  const h = await open({ hash: '#train', now: NOW, token: true, vp: [390, 844] }), P = h.page; await W(h, 900);
  const n = await h.ev('slides(dayRows(week, day)).length'), a = await st(h);
  check('one lift is open, every other lift is a line', a.open.join() === '0' && a.cards === 1 && a.lines.length === n - 1, a);
  check('the top bar is under 100 px', a.top < 100, a.top);
  await P.click('.tll[data-ex="2"]'); await W(h, 900); let b = await st(h);
  check('a tap opens that lift and closes the other', b.open.join() === '2' && b.cards === 1, b);
  check('the open lift is directly under the top bar', Math.abs(b.y) <= 2, b.y);
  await P.fill('.tli.on [data-k="0"] [data-a=reps]', '7'); await P.click('.tll[data-ex="0"]'); await W(h, 700); await P.click('.tll[data-ex="2"]'); await W(h, 700);
  check('typed reps stay when another lift is opened', await P.inputValue('.tli.on [data-k="0"] [data-a=reps]') === '7');
  await P.click('.tll[data-ex="3"]');
  check('a new set saves at once in a lift that was just opened', await P.evaluate(() => { const c = document.querySelector('.tli.on .card[data-i]'), s = c.querySelector('.set[data-k="0"]'), f = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
    f(c.querySelector('[data-a=load]'), '20'); f(s.querySelector('[data-a=reps]'), '8'); s.querySelector('[data-a=rir][data-v="2"]').click(); s.querySelector('[data-a=save]').click(); return c.dataset.i; }).then(i => h.ev(`performance.now() - goEx.at < 1500 && rows[${i}].s[0].reps === '8'`))); await W(h, 1200);
  await P.click('.tll[data-ex="0"]'); await W(h, 600);
  const sets = await h.ev('slides(dayRows(week, day))[0][0].sets');
  for (let k = 0; k < sets; k++) { await P.fill('.tli.on [data-a=load]', '50'); await P.fill(`.tli.on [data-k="${k}"] [data-a=reps]`, String(9 - k)); await P.click(`.tli.on [data-k="${k}"] [data-a=rir][data-v="2"]`); await P.click(`.tli.on [data-k="${k}"] [data-a=save]`); await W(h, 500); }
  await W(h, 1500); b = await st(h);
  check('after the last set the next lift opens and the finished lift shows its result', b.open.join() === '1' && /^✓.*50 kg × 9, 8/.test(b.lines[0]), b);
  check('the next lift is under the top bar', Math.abs(b.y) <= 2, b.y);
  await h.ev(`(x => { x.s[1].load = '45'; trLines(); return 1; })(slides(dayRows(week, day))[0][0])`); b = await st(h);
  check('sets with different loads show each load', /45/.test(b.lines[0]) && /50/.test(b.lines[0]), b.lines[0]);
  await P.evaluate(() => { location.hash = '#today'; }); await W(h, 700); await P.evaluate(() => { location.hash = '#train'; }); await W(h, 900); b = await st(h);
  check('back on Train: the lift in work is open under the top bar', b.open.join() === '1' && Math.abs(b.y) <= 2, b);
  await h.ev(`(ls.set("gl.mode", { [week + "|" + day]: { lpd: 1 } }), render(), 1)`); await W(h, 700); b = await st(h);
  check('a short session: a lift left out says Skip today, not 0 sets', b.lines.some(t => /Skip today/.test(t)) && !b.lines.some(t => /(^|\D)0 × /.test(t)), b.lines);
  await h.ev(`(ls.set("gl.mode", {}), render(), 1)`); await W(h, 700);
  for (const [w, ts] of [[320, ''], [320, 'l'], [320, 'xl'], [360, 'l'], [375, 'xl'], [390, 'xl'], [480, '']]) { await P.setViewportSize({ width: w, height: 740 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await W(h, 500);
    const o = await P.evaluate(() => { const r = [...document.querySelectorAll('#top .trrow :is(.trwk,.trchip,.trtools,.fbbtn,.gdbtn,.avatar,h1),#top .mo-clk')].filter(e => e.offsetWidth).map(e => [e.className || e.tagName, e.getBoundingClientRect()]), hit = []; r.forEach(([p, x], i) => r.slice(i + 1).forEach(([q, y]) => { if (!/trwk|H1/.test(p + q) || !/trwk/.test(p + q) || !/H1/.test(p + q)) if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1 && !(/trwk/.test(q) && /H1/.test(p))) hit.push(p + '/' + q); })); const t = document.querySelector('#top h1'); return { hit, cut: t.scrollWidth > t.clientWidth, wide: document.documentElement.scrollWidth > innerWidth }; });
    const ck = await P.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), c = document.querySelector('#top .mo-clk') && r('#top .mo-clk'), s = r('#top .trpl .sub'), l = r('#top .trpl'); return c ? [c.top + c.height / 2 - s.top - s.height / 2, l.right - c.right] : null; });
    check(`${w} px${ts ? ' text ' + ts : ''}: the session clock is at the right end of the sets line`, !!ck && Math.abs(ck[0]) <= 2 && Math.abs(ck[1]) <= 1, ck);
    check(`${w} px${ts ? ' text ' + ts : ''}: nothing in the top bar overlaps or is cut`, !o.hit.length && !o.cut && !o.wide, o); }
  await h.browser.close();
  const c = await open({ hash: '#train', now: NOW, token: true, vp: [1440, 900] }); await W(c, 900);
  check('PC: cards as before, no lines', await c.page.evaluate(() => !document.querySelector('.tll,.tli') && getComputedStyle(document.querySelector('#deck>.card.cur')).boxShadow === 'none'));
  await c.page.setViewportSize({ width: 390, height: 844 }); await W(c, 900); const z = await st(c);
  check('a PC window made as narrow as a phone gets the list, and back gets the cards', z.cards === 1 && z.lines.length > 3 && (await c.page.setViewportSize({ width: 1440, height: 900 }), await W(c, 900), await c.page.evaluate(() => !document.querySelector('.tll') && !!document.querySelector('#deck>.card.cur'))), z);
  await c.browser.close();
  const q = await open({ hash: '#train', now: NOW, token: true, touch: true, vp: [390, 844] }), Q = q.page; await W(q, 900);   // fast taps on a finished lift's line land on its ✓ once it opens
  const ids = await q.ev('dayRows(week, day).map(x => rows.indexOf(x))'); for (const r of ids) for (let k = 0; k < 3; k++) { await logSet(q, r, k, 8, 2, 40); await W(q, 60); } await W(q, 1500);
  const cnt = () => q.ev('dayRows(week, day).reduce((s, x) => s + loggedSets(x), 0)'), all = await cnt(), lost = [];
  for (let l = 1; l < ids.length; l++) { await q.ev('(sdOpen.add(sessKey()), goEx(0, false), 1)'); await W(q, 400);
    const y = await Q.evaluate(l => { document.querySelectorAll('.timer').forEach(t => t.classList.remove('on')); const b = document.querySelector(`.tll[data-ex="${l}"]`); if (!b) return 0; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return r.top + r.height / 2; }, l); if (!y) continue;
    const was = await cnt(); for (let n = 0; n < 3; n++) { await Q.touchscreen.tap(348, y); await W(q, 500); } if (await cnt() < was) lost.push(l);
    await Q.evaluate(() => document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on'))); }
  check('three fast taps on a finished lift keep its sets', all >= 6 && !lost.length, { all, lost }); await q.browser.close();
})();
