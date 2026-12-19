/* Kyle 19 Dec 18:42: the owner's Feedback-button notes start the same Claude check as a friend's. The form's script
   writes each form answer to the owner's Feedback tab and starts the check, so the owner's phone sends the note to the
   form (named "Owner") and does not also append it to the sheet (that would make each note twice). Friends still send
   to their own sheet and to the form. The harness blocks the form, so a sent note waits in gl.formq. */
const { open, check } = require('../lib.js');
const send = async (h, text) => { await h.ev('openFeedback()'); await h.page.waitForTimeout(300); await h.page.fill('#fbtext', text); await h.page.click('#fbsheet [data-act=fbsend]'); await h.page.waitForTimeout(1200); };
const formq = h => h.ev('JSON.stringify(ls.get("gl.formq", []))'), fbq = h => h.ev('JSON.stringify(ls.get("gl.fbq", []))');
(async () => {
  const h = await open({ hash: '#today', token: true });
  await send(h, 'owner note one');
  const q = JSON.parse(await formq(h));
  check("the owner's note goes to the form, named Owner", q.length === 1 && q[0][4] === 'owner note one' && q[0][5] === 'Owner', q);
  check("the owner's note is not also written to the sheet", !h.writes.some(w => /owner note one/.test(w || '')) && !/owner note one/.test(await fbq(h)), h.writes.slice(-2));
  await h.ev('errReport("boom", "")');
  check("the owner's error reports still do not go to the form", JSON.parse(await formq(h)).length === 1);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const f = await open({ hash: '#today', token: true, settings: { sheetMode: 'own', name: 'Omar' } });
  await send(f, 'friend note one');
  const fq = JSON.parse(await formq(f));
  check("a friend's note goes to the form with the friend's name", fq.length === 1 && fq[0][4] === 'friend note one' && fq[0][5] === 'Omar', fq);
  check("a friend's note is also written to the friend's own sheet", f.writes.some(w => /friend note one/.test(w || '')) || /friend note one/.test(await fbq(f)));
  check('no errors (friend)', !f.errs.length, f.errs.slice(0, 3)); await f.browser.close();
})();
