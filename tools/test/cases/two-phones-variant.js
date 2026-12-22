// From the code review of the two-phone fix: phone A picks a variant and logs set 1; phone B (old copy) logs set 2: A's variant cell (AT) must stay
const { open, check } = require('../lib.js'), F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const start = async S => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler }); await until(() => S.reads.some(r => r.some(x => /^Log!A5/.test(x)))); await h.page.waitForTimeout(1200); return h; };
const card = (h, r) => h.ev(`(() => { const x = ${r ? `rows.find(y => y.r === ${r})` : `dayRows(week, day).find(y => !loggedSets(y))`}; curEx = slideIx(dayRows(week, day), x); render(); return { i: rows.indexOf(x), r: x.r }; })()`);
const act = (h, i, k, o) => h.page.evaluate(([i, k, o]) => { const c = document.querySelector('.card[data-i="' + i + '"]'), s = c.querySelector('.set[data-k="' + k + '"]'), fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
  if (o.load != null) { const l = c.querySelector('[data-a=load]'); l.value = String(o.load); fire(l, 'input'); fire(l, 'change'); }
  if (o.reps != null) { const r = s.querySelector('[data-a=reps]'); r.value = String(o.reps); fire(r, 'input'); }
  if (o.rir != null) s.querySelector('.rir button[data-v="' + o.rir + '"]').click(); if (o.save) s.querySelector('[data-a=save]').click(); }, [i, k, o]);
const settle = async h => { await until(async () => !(await h.ev('queue.length'))); await h.page.waitForTimeout(1300); };
(async () => { const S = F.make(seed()), a = await start(S), b = await start(S), c = await card(a), cb = await card(b, c.r), at = () => (S.get('Log', c.r) || [])[45] || '';
  await a.ev(`setVariant(rows.find(y => y.r === ${c.r}), "Wide grip"); 1`); await settle(a); const at0 = at(); const ca = await card(a, c.r);
  await act(a, ca.i, 0, { load: 100, reps: 8, rir: '2', save: 1 }); await settle(a); const at1 = at();
  await act(b, cb.i, 1, { load: 100, reps: 7, rir: '1', save: 1 }); await settle(b);
  const v = S.get('Log', c.r) || [];
  check('after phone B (old copy) saved set 2, phone A\'s variant is still in Log AT', at() === at0 && at0 !== '', { before: at0, afterA: at1, afterB: at(), reps: [v[8], v[10]] });
  await a.browser.close(); await b.browser.close();
  // from the PR's CI review: phone B (old copy, no variant) logs the FIRST set of the exercise, so no set of A's tells it to read again
  { const S = F.make(seed()), a = await start(S), b = await start(S), c = await card(a), cb = await card(b, c.r), at = () => (S.get('Log', c.r) || [])[45] || '';
    await a.ev(`setVariant(rows.find(y => y.r === ${c.r}), "Wide grip"); 1`); await settle(a); const at0 = at();
    await act(b, cb.i, 0, { load: 100, reps: 8, rir: '2', save: 1 }); await settle(b);
    check('after phone B (old copy) saved the first set, phone A\'s variant is still in Log AT', at() === at0 && at0 !== '', { before: at0, afterB: at(), reps: (S.get('Log', c.r) || [])[8] });
    await a.browser.close(); await b.browser.close(); } })();
