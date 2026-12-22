// A second phone with an old copy saved the next sets of a lift and removed the STR mark of the first phone's set (22 Dec).
const { open, check } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const start = async S => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler }); await until(() => S.reads.some(r => r.some(x => /^Log!A5/.test(x)))); await h.page.waitForTimeout(1200); return h; };
const card = (h, r) => h.ev(`(() => { const x = ${r ? `rows.find(y => y.r === ${r})` : `dayRows(week, day).find(y => strOK(y) && !loggedSets(y))`}; curEx = slideIx(dayRows(week, day), x); render(); return { i: rows.indexOf(x), r: x.r }; })()`);
const act = (h, i, k, o) => h.page.evaluate(([i, k, o]) => { const c = document.querySelector('.card[data-i="' + i + '"]'), s = c.querySelector('.set[data-k="' + k + '"]'), fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
  if (o.load != null) { const l = c.querySelector('[data-a=load]'); l.value = String(o.load); fire(l, 'input'); fire(l, 'change'); }
  if (o.reps != null) { const r = s.querySelector('[data-a=reps]'); r.value = String(o.reps); fire(r, 'input'); }
  if (o.rir != null) s.querySelector('.rir button[data-v="' + o.rir + '"]').click(); if (o.save) s.querySelector('[data-a=save]').click(); }, [i, k, o]);
const look = (h, i, k) => h.page.evaluate(([i, k]) => { const s = document.querySelector('.card[data-i="' + i + '"] .set[data-k="' + k + '"]'); return { on: (s.querySelector('.rir .on') || { dataset: {} }).dataset.v || '', tick: s.querySelector('[data-a=save]').textContent.trim() }; }, [i, k]);
const cell = (S, r) => { const v = S.get('Log', r) || []; return { rir: [9, 11, 13].map(c => v[c] || '').join('|'), au: v[46] || '' }; };
const settle = async h => { await until(async () => !(await h.ev('queue.length'))); await h.page.waitForTimeout(1300); };
(async () => {
  // 2. a second phone with an old copy saves the next sets: the first phone's STR stays
  { const S = F.make(seed()), a = await start(S), b = await start(S), c = await card(a), cb = await card(b, c.r);
    await act(a, c.i, 0, { load: 140, reps: 1, rir: 'S', save: 1 }); await settle(a);
    await act(b, cb.i, 1, { load: 150, reps: 1, rir: '0', save: 1 }); await settle(b); const cb2 = await card(b, c.r);
    check('phone B takes in phone A\'s set as a strength set', await b.ev(`rows.find(y => y.r === ${c.r}).s[0].v`) === 'str');
    await act(b, cb2.i, 2, { load: 160, reps: 1, rir: '1', save: 1 }); await settle(b);
    check('after phone B saved sets 2 and 3 the sheet still has STR on set 1', cell(S, c.r).au === 'str,,,,' && cell(S, c.r).rir === '|0|1', cell(S, c.r));
    check('2: no errors', !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 2)); await a.browser.close(); await b.browser.close(); }
  // 3. phone B saves a strength set in a slot phone A already used: it moves to the next slot and keeps STR in the sheet
  { const S = F.make(seed()), a = await start(S), b = await start(S), c = await card(a), cb = await card(b, c.r);
    await act(a, c.i, 0, { load: 120, reps: 1, rir: '4', save: 1 }); await settle(a);
    await act(b, cb.i, 0, { load: 160, reps: 1, rir: 'S', save: 1 }); await settle(b);
    check('phone B\'s strength set moved to set 2 and its STR is in the sheet', cell(S, c.r).au === ',str,,,' && cell(S, c.r).rir === '4||', cell(S, c.r));
    check('3: no errors', !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 2)); await a.browser.close(); await b.browser.close(); }
})();
