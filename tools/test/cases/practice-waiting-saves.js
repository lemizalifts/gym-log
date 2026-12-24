/* Real changes that wait for a signal when a practice session starts. Practice fakes every write, so the queue emptied on
   screen: "Not you? Clear this phone" then deleted the unsent sets with no warning, and the owner's form got a note twice. */
const { open, check, logSet, until } = require('../lib.js');
(async () => {
  let phase = 'before'; const forms = [], asked = [], h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#train', settings: { sheetMode: 'own' },
    route: (p, ctx) => ctx.route('https://docs.google.com/**', r => { if (r.request().method() === 'POST') forms.push(phase); r.fulfill({ status: 200, body: '' }); }) });
  h.page.on('dialog', d => { asked.push(d.message()); d.dismiss(); });
  await until(h, 'D && D.at && !queue.length'); await h.page.waitForTimeout(1500);
  await h.ev('curEx = 0; render()'); const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'), r = await h.ev(`rows[${i}].r`);
  h.state.mode = 'offline'; await h.ev(`ls.set("gl.formq", [["t", "v", "w", "k", "note one", ""]]); ls.set("gl.fbq", [["t", "v", "w", "k", "note one"]])`);
  await logSet(h, i, 0, 8, 2, 61); await until(h, 'queue.length === 1'); await logSet(h, i, 1, 7, 1, 61); await until(h, 'queue.length === 2');
  const waiting = await h.ev('queue.length'), n0 = h.writes.length, real = () => h.writes.slice(n0).map(w => JSON.parse(w)).flatMap(b => b.data || []).filter(d => new RegExp(`^Log!\\D+${r}\\b`).test(d.range)).length;
  await h.ev('startPractice()'); phase = 'practice'; h.state.mode = 'ok';
  await h.page.evaluate(() => dispatchEvent(new Event('online'))); await until(h, '!flushing'); await h.page.waitForTimeout(2500);
  check('practice: the two real changes still count as waiting', waiting >= 2 && await h.ev('queue.length') === waiting && !real(), [waiting, await h.ev('queue.length'), real()]);
  check('practice: no bar offers to send them now', !(await h.page.textContent('#banner')).trim(), await h.page.textContent('#banner'));
  check('practice: the waiting note is not marked as sent', await h.ev('ls.get("gl.fbq", []).length') === 1);
  await h.ev('signOutAll()');
  check('practice: clearing the phone names the unsent changes first', asked.join().includes(`${waiting} changes are not in your sheet yet and 1 feedback note is not sent yet`), asked);
  phase = 'after'; await Promise.all([h.page.waitForEvent('load'), h.ev('endPractice()').catch(() => {})]);
  await until(h, 'D && D.at && !queue.length && !ls.get("gl.fbq", []).length && !ls.get("gl.formq", []).length'); await h.page.waitForTimeout(500);
  const v = h.sheet.read(`Log!A${r}:R${r}`)[0], writes = h.writes.slice(n0).map(w => JSON.parse(w)).flatMap(b => (b.data || []).map(d => d.range)).filter(x => new RegExp(`^Log!\\D+${r}\\b`).test(x));
  check('after practice: both sets are in the sheet', v[8] === '8' && v[10] === '7' && !await h.ev('queue.length'), v.slice(7, 12));
  check('after practice: each of the two saves was written once', writes.filter(x => /^Log!H/.test(x)).length === 2, writes);
  check('after practice: the note is in the sheet once and went to the form once', h.sheet.read('Feedback!A1:E50').filter(x => x[4] === 'note one').length === 1 && forms.length === 1, forms);
  // a set that Google refused: during practice its card has no Retry, which could not send anything
  await h.ev(`(location.hash = '#train', 0)`); await h.page.waitForTimeout(600); await h.ev('curEx = 0; render()'); h.state.mode = 'refuse'; await logSet(h, i, 0, 9, 2, 61); await until(h, 'hardErr');
  await h.ev('startPractice()'); await h.page.waitForTimeout(500); const retry = () => h.page.evaluate(() => document.querySelectorAll('.set.nosave').length);
  const at = await h.ev('rows.indexOf(dayRows(week, day)[0])'); check('practice: no Retry for a refused real set', await retry() === 0); await logSet(h, at, 1, 9, 2, 50); await h.page.waitForTimeout(500);
  check('practice: a practice set shows as saved, not as Retry', await retry() === 0 && await h.ev('queue.length') > 0);
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})().catch(e => { check('the run ends', false, String(e)); process.exit(1); });
