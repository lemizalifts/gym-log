// Pasted text with hidden characters in the Train exercise picker: search still finds the lift, and "New exercise" never
// saves an invisible, reversed or endless name to the Library tab (hunt 22 Dec, codes T3 T5 T8).
const { open, check } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
(async () => {
  const S = F.make(seed()), h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler, vp: [320, 640] });
  await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await h.page.waitForTimeout(1000);
  const search = async q => { await h.ev('openPicker("add")'); await h.page.evaluate(q => { const s = document.getElementById('pSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, q); await h.page.waitForTimeout(400); };
  const hits = () => h.page.evaluate(() => document.querySelectorAll('#plist [data-pick]').length);
  await search('press'); const plain = await hits();
  for (const q of ['\u200bpress\ufeff', 'pre\u200bss', '\u202epress\u202c']) { await search(q); check('search finds the same lifts with hidden characters ' + JSON.stringify(q), plain > 0 && await hits() === plain, { plain, got: await hits() }); }
  const add = async q => { const n = S.writes.length; await search(q);
    await h.page.evaluate(() => { document.querySelector('[data-act=pnew]').click(); document.querySelector('[data-mc="0"]').click(); document.querySelector('[data-act=pcustomok]').click(); }); await h.page.waitForTimeout(1000);
    const w = S.writes.slice(n).flat().find(w => /^Library!A/.test(w.range)); await h.ev('closePicker()'); return w ? w.values[0][0] : null; };
  check('an invisible name is not saved', await add('\u200b') === null);
  check('a right-to-left override is taken out of the name', await add('\u202eCable twist') === 'Cable twist');
  const long = await add('Press '.repeat(2000)); check('a pasted essay is cut to 80 letters', !!long && long.length <= 80, long && long.length);
  check('a normal new name is saved as typed', await add('Zercher good morning 💪🏽') === 'Zercher good morning 💪🏽');
  check('no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
