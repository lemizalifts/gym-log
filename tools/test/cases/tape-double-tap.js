// A reading that is not a number is refused with a message. The box then holds the saved reading, so the second tap of a fast double tap
// passed the check: the sheet closed over the message. The same for a double tap on a checkpoint.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2027-01-06T09:00:00', token: true, hash: '#progress/body' }); await h.page.waitForTimeout(500);
  const sheet = async v => { await h.ev('tapeWeek = 0; openTape()'); await h.page.waitForTimeout(400); await h.page.evaluate(v => { const i = document.querySelector('#tapesheet .tape input'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
  const tap = async (sel, n) => { await h.page.evaluate(([s, n]) => { for (let k = 0; k < n; k++) document.querySelector(s).click(); }, [sel, n]); await h.page.waitForTimeout(100); };
  const see = () => h.page.evaluate(() => { const s = document.querySelector('#tapesheet'); return { open: s.classList.contains('on'), msg: s.querySelector('.err')?.textContent || '', box: s.querySelector('.tape input').value, week: s.querySelector('[data-tapew] .on').dataset.v }; });
  const SAVE = '#tapesheet [data-act=tapesave]', WEEK = '#tapesheet [data-tapew] button:not(.on)';
  await sheet('100'); await tap(SAVE, 2); check('a good reading: a double tap saves it and closes', !(await see()).open);
  for (const [name, sel] of [['Save', SAVE], ['a checkpoint', WEEK]]) { await sheet('around 101'); await tap(sel, 2); const r = await see();
    check(`a bad reading and a double tap on ${name}: the message stays in view`, r.open && /"around 101" is not a reading.*100 is kept/.test(r.msg) && r.week === '0', r);
    await h.page.waitForTimeout(700); }
  await tap(SAVE, 1); check('a later tap on Save closes', !(await see()).open);
  check('no page errors', !h.errs.length, h.errs); await h.browser.close();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
