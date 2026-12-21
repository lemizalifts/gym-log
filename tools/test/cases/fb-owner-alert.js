/* Kyle 19 Dec 18:42: the owner's Feedback-button notes start the same Claude check as a friend's. The owner's phone
   writes the note to the sheet first (a real, retried write), then sends it to the form named "Owner". The form's
   script trusts "Owner" only when the same row is already in the owner's Feedback tab, then fires at once and adds no
   row. Friends still send to their own sheet and to the form. The harness blocks the form, so a sent note waits in gl.formq. */
const { open, check } = require('../lib.js');
const send = async (h, text) => { await h.ev('openFeedback()'); await h.page.waitForTimeout(300); await h.page.fill('#fbtext', text); await h.page.click('#fbsheet [data-act=fbsend]'); await h.page.waitForTimeout(1200); };
const formq = async h => JSON.parse(await h.ev('JSON.stringify(ls.get("gl.formq", []))')), fbq = h => h.ev('JSON.stringify(ls.get("gl.fbq", []))');
(async () => {
  const h = await open({ hash: '#today', token: true });
  await send(h, 'owner note one');
  check("the owner's note is written to the owner's sheet", h.writes.some(w => /owner note one/.test(w || '')), h.writes.slice(-1));
  let q = await formq(h);
  check("the owner's note also goes to the form, named Owner", q.length === 1 && q[0][4] === 'owner note one' && q[0][5] === 'Owner', q);
  await send(h, 'owner note two');
  q = await formq(h);
  check('a second note while the first waits: each note is queued once', q.length === 2 && q[1][4] === 'owner note two', q.map(r => r[4]));
  await h.ev('errReport("boom", "")');
  check("the owner's error reports still do not go to the form", (await formq(h)).length === 2);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const o = await open({ hash: '#today', token: true, mode: 'offline' });
  await send(o, 'offline owner note');
  q = await formq(o);
  check("offline: the owner's note waits for the sheet, and its form copy waits too", /offline owner note/.test(await fbq(o)) && q.length === 1 && q[0][5] === 'Owner', q);
  check('no errors (offline)', !o.errs.length, o.errs.slice(0, 3)); await o.browser.close();
  const p = await open({ hash: '#today', token: true, ls: { 'gl.preview': 1 } });
  await send(p, 'preview note');
  check('the owner previewing as a new user is not sent as Owner', !(await formq(p)).some(r => r[5] === 'Owner'));
  await p.browser.close();
  const f = await open({ hash: '#today', token: true, settings: { sheetMode: 'own', name: 'Omar' } });
  await send(f, 'friend note one');
  const fq = await formq(f);
  // Kyle 21 Dec 17:39 (security audit M4): "Stop sending the name". A friend's note now goes with no name.
  check("a friend's note goes to the form with no name", fq.length === 1 && fq[0][4] === 'friend note one' && fq[0][5] === '', fq);
  check("a friend's note is also written to the friend's own sheet", f.writes.some(w => /friend note one/.test(w || '')) || /friend note one/.test(await fbq(f)));
  // hq:review M4: a note queued before the update still held the name; it is blanked when sent
  const sent = await f.ev(`(async () => { const got = []; const of = window.fetch; window.fetch = (u, o) => { if (/formResponse/.test(u)) { got.push(String(o.body)); return Promise.resolve(new Response("")); } return of(u, o); };
    ls.set("gl.formq", [["2026-12-20 10:00", "1.250.0", "today", "Bug", "old note", "Sam Friend"]]); await formFeedback(); window.fetch = of; return got.join("|"); })()`);
  check("an old queued note goes with no name", /old\+note/.test(sent) && !/Sam/.test(sent), sent);
  check('no errors (friend)', !f.errs.length, f.errs.slice(0, 3)); await f.browser.close();
})();
