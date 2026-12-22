// Kyle 22 Dec: he tapped STR on bench sets that were already saved with an RIR. The STR button lit up, the tick stayed and
// nothing was saved, so the sheet kept the RIR number.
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
  // 1. a pick changed on a saved set is shown as not saved, and saves with one tap on Save
  { const S = F.make(seed()), h = await start(S), c = await card(h);
    await act(h, c.i, 0, { load: 140, reps: 1, rir: '0', save: 1 }); await settle(h);
    check('a set saved with RIR 0 shows the tick', (await look(h, c.i, 0)).tick === '✓' && cell(S, c.r).rir === '0||');
    const n = S.writes.length; await act(h, c.i, 0, { rir: 'S' }); await h.page.waitForTimeout(500); let o = await look(h, c.i, 0);
    check('STR tapped on that saved set: the button says Save, not the tick', o.on === 'S' && o.tick === 'Save', o);
    check('nothing is written until Save is tapped', S.writes.length === n && cell(S, c.r).rir === '0||');
    await act(h, c.i, 0, { rir: '0' }); await h.page.waitForTimeout(300); check('the saved RIR picked again: the tick is back', (await look(h, c.i, 0)).tick === '✓');
    await act(h, c.i, 0, { reps: 2 }); await h.page.waitForTimeout(300); check('reps changed on a saved set: Save', (await look(h, c.i, 0)).tick === 'Save');
    await act(h, c.i, 0, { reps: 1 }); await h.page.waitForTimeout(300); check('reps typed back: the tick', (await look(h, c.i, 0)).tick === '✓');
    await act(h, c.i, 0, { reps: '01' }); await h.page.waitForTimeout(300); check('"01" typed over a saved 1 is the same number: the tick, so a tap cannot say Save and then arm Clear', (await look(h, c.i, 0)).tick === '✓');
    await act(h, c.i, 0, { reps: 1 }); await h.page.waitForTimeout(300);
    // a refused save shows Retry; a pick changed then, and a Retry that works, must not end on the tick
    await act(h, c.i, 0, { rir: '2' }); S.mode = 'status:400'; await act(h, c.i, 0, { save: 1 }); await until(async () => (await look(h, c.i, 0)).tick === 'Retry', 6000);
    const rt = (await look(h, c.i, 0)).tick; await act(h, c.i, 0, { rir: '3' }); S.mode = 'ok'; await act(h, c.i, 0, { save: 1 }); await until(async () => (await look(h, c.i, 0)).tick !== 'Retry' && (await look(h, c.i, 0)).tick !== '…', 6000); await h.page.waitForTimeout(400);
    o = await look(h, c.i, 0); check('a pick changed while Retry showed says Save after the retry works', rt !== 'Retry' || (o.on === '3' && o.tick === 'Save'), Object.assign({ rt }, o));
    await act(h, c.i, 0, { rir: '0' }); await act(h, c.i, 0, { save: 1 }); await settle(h);
    await act(h, c.i, 0, { rir: 'S' }); await h.page.waitForTimeout(500); await h.page.reload(); await h.page.waitForTimeout(2500); await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(400); const c2 = await card(h, c.r); await h.page.waitForTimeout(300);
    o = await look(h, c2.i, 0); check('after the app is opened again the kept STR pick still says Save', o.on !== 'S' || o.tick === 'Save', o);
    if (o.on !== 'S') await act(h, c2.i, 0, { rir: 'S' }); await h.page.waitForTimeout(1200); await act(h, c2.i, 0, { save: 1 }); await settle(h);
    check('Save writes the strength set: no RIR, STR in the set variants', cell(S, c.r).rir === '||' && cell(S, c.r).au === 'str,,,,', cell(S, c.r));
    const c3 = await card(h, c.r); check('the saved strength set shows the tick with STR lit', JSON.stringify(await look(h, c3.i, 0)) === '{"on":"S","tick":"✓"}', await look(h, c3.i, 0));
    check('1: no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); }
})();
