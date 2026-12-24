// Kyle 20 Dec: Train tab without the frozen figure, Train for a type not in the plan, a plain Rest row today in Plan › Week,
// Program day cards cut to the shortest day with "and N more exercises", and "None today" for caffeine.
const { open, check } = require('../lib.js');
const sw = (h, m) => h.page.evaluate(m => { const b = document.createElement('button'); b.dataset.trsw = m; document.body.append(b); b.click(); b.remove(); }, m);
(async () => { const h = await open({ now: '2026-12-20T18:00:00', hash: '#train' }); await h.page.waitForTimeout(600);
  // rest day: the Train tab turns ice blue and has no pixel figure over it
  await h.ev(`rows.find(x => x.sets).s[0].reps = "8"; tabFrost()`).catch(() => {});
  const tab = await h.ev(`(() => { const a = document.querySelector('#tabs a[data-r=train]'); return { c: !!a.querySelector('canvas'), iced: a.classList.contains('iced') }; })()`);
  check('Train tab has no pixel figure', !tab.c, tab);
  check('Muscle opens the plan as before', await h.ev(`!document.querySelector('.trempty')`));
  for (const m of ['str', 'body', 'iron', 'grind']) {
    await sw(h, m); await h.page.waitForTimeout(400);
    const s = await h.ev(`({ e: !!document.querySelector('.trempty'), deck: !!document.querySelector('#deck, .sdone'), h1: document.querySelector('#top h1')?.textContent, btn: document.querySelectorAll('.trempty .btn').length })`);
    check(`${m} not in the plan: empty card, no session or recap`, s.e && !s.deck && s.h1 === 'Train' && s.btn >= 2, s);
  }
  await h.ev(`settings.styles = ["pump", "body"]`); await sw(h, 'body'); await h.ev(`settings.trMode = "lift"; settings.trMode = "body"; render()`); await h.page.waitForTimeout(400);
  // TT14 (21 Dec) replaced the #295 not-ready card: a picked Calisthenics opens its setup above the lifting session
  await h.page.waitForFunction(() => !!document.querySelector('.tt-setup'), null, { timeout: 8000 }).catch(() => {});
  check('a picked Calisthenics opens its setup card, not the not-ready card', await h.ev(`!!document.querySelector('.tt-setup') && !document.querySelector('.trempty')`));
  await h.ev(`settings.styles = ["pump", "power"]; settings.trMode = "str"; render()`); await h.page.waitForTimeout(400);
  check('a type the person picked (Strength) still opens the plan', await h.ev(`!document.querySelector('.trempty')`));
  await h.ev(`settings.trMode = "lift"; render()`);
  await h.ev(`settings.styles = []`); await sw(h, 'str'); await h.page.waitForTimeout(300);
  await h.page.evaluate(() => document.querySelector('.trempty [data-trsw=lift]').click()); await h.page.waitForTimeout(400);
  check('Back to Muscle goes back to the plan', await h.ev(`settings.trMode === "lift" && !document.querySelector('.trempty')`));
  await sw(h, 'body'); await h.page.waitForTimeout(300);
  await h.page.evaluate(() => document.querySelector('[data-act=trbuild]').click()); await h.page.waitForTimeout(500);
  check('Build a bodyweight block opens the builder on Bodyweight only, calisthenics style', await h.ev(`location.hash === "#plan/build" && pb.o.kit === "bw" && pb.o.style === "body" && !!document.querySelector('[data-pb=kit] .on[data-v=bw]')`));
  await h.page.evaluate(() => location.hash = '#train'); await sw(h, 'str'); await h.page.waitForTimeout(300);
  await h.page.evaluate(() => document.querySelector('[data-act=trbuild]').click()); await h.page.waitForTimeout(500);
  check('Strength opens a fresh builder (no Bodyweight left over)', await h.ev(`location.hash === "#plan/build" && pb.o.kit === "full" && !pb.o.style`));
  await h.ev(`settings.cardioPlan = true`); await h.page.evaluate(() => location.hash = '#train'); await sw(h, 'iron'); await h.page.waitForTimeout(300);
  check('Hybrid not picked: empty card even with a cardio plan', await h.ev(`!!document.querySelector('.trempty')`));
  // a planned session tapped in Plan › Week opens on Muscle, not on the empty card
  await h.page.evaluate(() => location.hash = '#plan/week'); await h.page.waitForTimeout(500);
  await h.page.evaluate(() => document.querySelector('.dayrow[data-act=totrain]').click()); await h.page.waitForTimeout(500);
  check('a session tapped in Plan opens on Muscle', await h.ev(`location.hash === "#train" && settings.trMode === "lift" && !document.querySelector('.trempty') && !!document.querySelector('#deck, .sdone')`));
  await sw(h, 'lift');
  // Plan › Week: today's Rest row has no glow
  await h.page.evaluate(() => location.hash = '#plan/week'); await h.page.waitForTimeout(500);
  const r = await h.page.evaluate(() => { const e = document.querySelector('.dayrow.rest.today'), cs = e && getComputedStyle(e); return e && { sh: cs.boxShadow, an: cs.animationName, t: e.querySelector('.st').textContent }; });
  check('today Rest row: no glow, no pulse, a Today tag', r && r.sh === 'none' && r.an === 'none' && r.t === 'Today', r);
  // Plan › Program: every card shows as many exercises as the shortest day; 2 or more extra go behind a button
  await h.ev(`(() => { const d = rows.filter(x => x.week === 1 && x.day === "D2"); d.slice(3).forEach(x => rows.splice(rows.indexOf(x), 1)); })()`);
  await h.page.evaluate(() => location.hash = '#plan/program'); await h.page.waitForTimeout(600);
  const p = await h.ev(`(() => { const cs = [...document.querySelectorAll('.dkc')]; return { vis: cs.map(c => [...c.querySelectorAll('ol:not([hidden]) li')].length), all: cs.map(c => c.querySelectorAll('li').length), btn: cs.map(c => c.querySelector('[data-act=dkmore]')?.textContent || '') }; })()`);
  const cut = Math.max(3, Math.min(...p.all));
  check('each day card shows the shortest day\'s count, or all when only 1 more', p.all.every((n, k) => p.vis[k] === (n > cut + 1 ? cut : n)), p);
  check('longer days say how many more', p.all.some(n => n > cut + 1) && p.all.every((n, k) => n > cut + 1 ? p.btn[k] === `and ${n - cut} more exercises` : !p.btn[k]), p.btn);
  await h.page.evaluate(() => document.querySelector('[data-act=dkmore]').click());
  const o = await h.ev(`(() => { const b = document.querySelector('[data-act=dkmore]'), c = b.closest('.dkc'); return { n: [...c.querySelectorAll('ol:not([hidden]) li')].length, all: c.querySelectorAll('li').length, a: b.getAttribute('aria-expanded'), t: b.textContent }; })()`);
  check('the button opens the rest of the day', o.n === o.all && o.a === 'true' && o.t === 'Show fewer', o);
  // caffeine: None today writes 0 and counts Last caffeine as done
  await h.page.evaluate(() => location.hash = '#today'); await h.page.waitForTimeout(600);
  const n0 = await h.ev(`secCount(tDay, "day")[0]`);
  await h.page.evaluate(() => document.querySelector('[data-act=nocaf]').click()); await h.page.waitForTimeout(300);
  const c = await h.ev(`({ q: dval(tDay, "Q"), n: secCount(tDay, "day")[0], sk: document.querySelector('.f[data-col=Q] .fghost')?.textContent === 'No caffeine today' && !document.querySelector('.f[data-col=R]'), b: !!document.querySelector('[data-act=nocaf]') })`);
  check('None: caffeine 0, Last caffeine done, one box for both (CF3), button gone', c.q === '0' && c.n === n0 + 2 && c.sk && !c.b, { n0, c });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
