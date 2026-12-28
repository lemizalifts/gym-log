// Kyle 21 Dec: sets typed but not saved (reps and RIR) were wiped when another set of the same exercise was saved.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])');
  const card = `document.querySelector('.card[data-i="${i}"]')`;
  const type = (k, reps, rir) => h.ev(`(() => { const s = ${card}.querySelector('.set[data-k="${k}"]');
    s.querySelector('[data-a=reps]').value = '${reps}'; s.querySelector('.rir button[data-v="${rir}"]').click(); })()`);
  const read = () => h.ev(`[...${card}.querySelectorAll('.set')].map(s => ({ k: s.dataset.k, saved: s.classList.contains('saved'),
    reps: (s.querySelector('[data-a=reps]') || {}).value, rir: (s.querySelector('.rir .on') || {}).dataset?.v, part: s.dataset.part || '' }))`);
  const n = await h.ev(`${card}.querySelectorAll('.set').length`);
  check('the first exercise has 3 or more sets', n >= 3, n);
  await h.ev(`${card}.querySelector('[data-a=load]').value = '50'`);
  await type(0, 10, 2); await type(1, 9, 1); await type(2, 8, 0);
  await h.ev(`${card}.querySelector('.set[data-k="1"] [data-a=part]').click()`);   // 1 partial on set 2
  await h.ev(`${card}.querySelector('.set[data-k="1"] [data-a=save]').click()`); await h.page.waitForTimeout(600);
  let s = await read();
  check('set 2 is saved with its reps, RIR and partial', s[1].saved && (await h.ev(`rows[${i}].s[1].reps`)) === '9' && (await h.ev(`rows[${i}].s[1].part`)) === '1', s[1]);
  check('sets 1 and 3 keep their typed reps and RIR after set 2 is saved', !s[0].saved && s[0].reps === '10' && s[0].rir === '2' && !s[2].saved && s[2].reps === '8' && s[2].rir === '0', s);
  await h.ev(`${card}.querySelector('.set[data-k="0"] [data-a=save]').click()`); await h.page.waitForTimeout(600);
  s = await read();
  check('set 1 then saves from its kept values, and set 3 still keeps its own', s[0].saved && (await h.ev(`rows[${i}].s[0].reps`)) === '10' && s[2].reps === '8' && s[2].rir === '0', s);
  await h.ev(`(() => { const s = ${card}.querySelector('.set[data-k="2"]'); s.querySelector('[data-a=part]').click(); s.querySelector('[data-a=part]').click(); })()`);
  // follow-up: an edit typed into a saved set (no ✓ yet) stays when another set is saved, and its ✓ then saves the edit
  await h.ev(`(() => { const s = ${card}.querySelector('.set[data-k="0"]'); s.querySelector('[data-a=reps]').value = '12'; s.querySelector('.rir button[data-v="3"]').click(); })()`);
  await h.ev(`${card}.querySelector('.set[data-k="2"] [data-a=save]').click()`); await h.page.waitForTimeout(600);
  s = await read();
  check('an edit to saved set 1 stays on screen when set 3 is saved, and is not saved by itself', s[0].saved && s[0].reps === '12' && s[0].rir === '3' && (await h.ev(`rows[${i}].s[0].reps`)) === '10' && s[2].saved, s);
  await h.ev(`${card}.querySelector('.set[data-k="0"] [data-a=save]').click()`); await h.page.waitForTimeout(600);
  check('tapping ✓ on set 1 then saves the edit', (await h.ev(`rows[${i}].s[0].reps + '/' + rows[${i}].s[0].rir`)) === '12/3', await h.ev(`rows[${i}].s[0]`));
  for (const n of [0, 1]) { await h.ev(`${card}.querySelector('.set[data-k="1"] [data-a=save]').click()`); await h.page.waitForTimeout(600); }
  s = await read();
  check('Clear on a saved set still empties it', !s[1].saved && !s[1].reps && (await h.ev(`rows[${i}].s[1].reps`)) === '' && s[0].reps === '12', s);
  const hasReset = await h.ev(`(async () => { const b = ${card}.querySelector('[data-a=reset]'); if (!b) return false; b.click(); await new Promise(r => setTimeout(r, 500)); ${card}.querySelector('[data-a=reset]').click(); return true; })()`); await h.page.waitForTimeout(600);
  s = await read();
  check('Reset still clears typed sets too', hasReset && s.every(z => !z.saved && !z.reps && !z.part), s);
  // one-side lift: an L/R edit to a saved set stays too
  await h.ev(`(() => { const x = rows[${i}]; x.s = x.s.map(() => ({ reps: '', rir: '', load: '', split: '', part: '', side: '', v: '' })); setTag(mk(x), 'uni'); render(); })()`); await h.page.waitForTimeout(300);
  const lr = (k, l, r, rir) => h.ev(`(() => { const s = ${card}.querySelector('.set[data-k="${k}"]'); s.querySelector('[data-a=repsL]').value = '${l}'; s.querySelector('[data-a=repsR]').value = '${r}'; s.querySelector('.rir button[data-v="${rir}"]').click(); })()`);
  await h.ev(`${card}.querySelector('[data-a=load]').value = '50'`); await lr(0, 8, 8, 2); await h.ev(`${card}.querySelector('.set[data-k="0"] [data-a=save]').click()`); await h.page.waitForTimeout(600);
  await lr(0, 6, 9, 2); await lr(1, 7, 7, 1); await h.ev(`${card}.querySelector('.set[data-k="1"] [data-a=save]').click()`); await h.page.waitForTimeout(600);
  const o = await h.ev(`(() => { const s = ${card}.querySelector('.set[data-k="0"]'); return { l: s.querySelector('[data-a=repsL]').value, r: s.querySelector('[data-a=repsR]').value, side: rows[${i}].s[0].side }; })()`);
  check('one-side lift: an L/R edit to saved set 1 stays when set 2 is saved', o.l === '6' && o.r === '9' && o.side === '8/8', o);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
