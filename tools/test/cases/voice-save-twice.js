/* A fast double tap on "Save notes" (Train voice note) wrote the note twice: the closed sheet kept its text and its button
   still took the second tap (found by the fix verifier, 22 Dec). */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train', token: true }), p = h.page; await p.waitForTimeout(500);
  await h.ev('openVoice()'); await p.waitForTimeout(300); await p.fill('#vtext', 'slept badly zzqq');
  await p.evaluate(() => { const b = document.querySelector('#voice [data-act=voicesave]'); b.click(); b.click(); }); await p.waitForTimeout(400);
  const n = await h.ev('JSON.stringify(D.daily).split("zzqq").length - 1 + JSON.stringify(D.log).split("zzqq").length - 1');
  check('two fast taps on Save notes save the note once', n === 1, n);
  check('the page is closed and its box is empty', await p.evaluate(() => !document.getElementById('voice').classList.contains('on') && document.getElementById('vtext').value === ''));
  await h.ev('openVoice()'); await p.waitForTimeout(300); await p.fill('#vtext', 'second note yyww'); await p.click('#voice [data-act=voicesave]'); await p.waitForTimeout(300);
  check('a second note on the same day is still added', await h.ev('JSON.stringify(D.daily).includes("yyww") || JSON.stringify(D.log).includes("yyww")'));
  check('no page errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
