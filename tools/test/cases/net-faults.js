// Network hunt 22 Dec (T35, T36, T39): bad networks must not lose, hide or double the data, and must not show the wrong message.
const { check, logSet } = require('../lib.js');
const { sheet, netOpen } = require('../net.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const banner = h => h.page.evaluate(() => document.getElementById('banner').innerText);
const first = async h => { const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); return [i, await h.ev(`rows[${i}].r`)]; };
(async () => {
  // T39: a Wi-Fi login page answers the write with HTML. It is no signal: the set waits, nothing offers to skip it,
  // and it saves by itself once the person is through the login page (no "online" event comes)
  { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#train' }); await wait(1500);
    const [i, r] = await first(h); S.net.portal = true; await logSet(h, i, 0, 8, 2, 100); await wait(1500);
    const b = await banner(h);
    check('T39: a Wi-Fi login page is shown as waiting for a signal, not as refused', /waiting for a signal/i.test(b) && !/refused|Skip/i.test(b), b);
    S.net.portal = false; let ok = false; for (let k = 0; k < 15 && !ok; k++) { await wait(1000); ok = (S.get('Log', `H${r}:J${r}`)[0] || []).join() === '100,8,2'; }
    check('T39: after the login page the set reaches the sheet with no tap', ok, S.get('Log', `H${r}:J${r}`));
    check('T39: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  // T39: some login pages answer 401, 403 or 404. Still no signal: no Skip, and no sign-out
  for (const st of [401, 403]) { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#train' }); await wait(1500);
    const [i] = await first(h); S.net.portal = true; S.net.portalStatus = st; await logSet(h, i, 0, 8, 2, 100); await wait(1500);
    const b = await banner(h), signed = await h.ev('!!token()');
    check(`T39: a login page with status ${st} waits for a signal, keeps the sign-in`, /waiting for a signal/i.test(b) && !/Skip/i.test(b) && signed, { b, signed });
    await h.browser.close(); }
  // verifier 22 Dec: an HTML 400 or 413 (Google's own front-end error page) is a refusal, not a login page: Skip stays
  for (const st of [400, 413]) { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#train' }); await wait(1500);
    const [i] = await first(h); S.net.portal = true; S.net.portalStatus = st; await logSet(h, i, 0, 8, 2, 100); await wait(1500);
    const b = await banner(h);
    check(`an HTML ${st} from Google is shown as not saved, with Skip`, /not saved/i.test(b) && /Skip/.test(b), b);
    await h.browser.close(); }
  // a feedback note Google refuses for good (400) is not retried again and again
  { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#today' }); await wait(1500);
    let n = 0; await h.page.route(/:append/, r => { n++; r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"message":"Unable to parse range"}}' }); });
    await h.ev('openFeedback()'); await wait(300); await h.page.fill('#fbtext', 'refused note'); await h.page.evaluate(() => document.querySelector('[data-act=fbsend]').click()); await wait(9000);
    check('a refused feedback note is sent once, not retried while the app is open', n === 1, n);
    await h.browser.close(); }
  // the owner's form copy of a note: exactly once, for a friend whose sheet gave no answer and for an owner whose sheet refused
  for (const [who, mode, st] of [['friend, no signal', 'own', 0], ['owner, refused', 'linked', 400]]) {
    const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#today', settings: { sheetMode: mode } }); await wait(1500);
    let form = 0, down = !st; await h.page.route(/formResponse/, r => { if (down) return r.abort(); form++; r.fulfill({ status: 200, body: '' }); });
    if (st) await h.page.route(/:append/, r => r.fulfill({ status: st, contentType: 'application/json', body: '{"error":{"message":"no"}}' })); else S.net.offline = true;
    await h.ev('openFeedback()'); await wait(300); await h.page.fill('#fbtext', 'form note'); await h.page.evaluate(() => document.querySelector('[data-act=fbsend]').click()); await wait(1500);
    const held = await h.ev('ls.get("gl.formq", []).length'); down = false; S.net.offline = false; await h.ev('fbFlush().then(() => formFeedback())'); await wait(4000);
    check(`the form copy of a note goes once (${who})`, form === 1 && held === 1, { form, held }); await h.browser.close(); }
  // T39: the app opens behind a Wi-Fi login page: no raw parser error on the screen
  { const S = sheet(); S.net.portal = true; const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#today' }); await wait(2500);
    const b = await banner(h);
    check('T39: opening behind a login page shows no "not valid JSON" error', !/JSON|Unexpected token|Could not read/i.test(b), b);
    check('T39: Today still opens from the phone copy', await h.page.evaluate(() => !!document.querySelector('#view .card, #view section')));
    await h.browser.close(); }
  // T33/T39: a feedback note saved with no signal says "It sends when you are online". It must send once the signal is
  // back (or the login page is passed) while the app stays open, not only at the next app open
  for (const how of ['offline', 'portal']) { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#today' }); await wait(1500);
    if (how === 'offline') { S.net.offline = true; await h.page.context().setOffline(true); } else S.net.portal = true;
    await h.ev('openFeedback()'); await wait(300); await h.page.fill('#fbtext', 'note ' + how); await h.page.evaluate(() => document.querySelector('[data-act=fbsend]').click()); await wait(1500);
    const said = await h.page.evaluate(() => document.querySelector('[data-act=fbsend]')?.textContent || '');
    if (how === 'offline') { S.net.offline = false; await h.page.context().setOffline(false); } else S.net.portal = false;
    let n = 0; for (let k = 0; k < 15 && !n; k++) { await wait(1000); n = S.get('Feedback', 'A1:E50').filter(v => v[4] === 'note ' + how).length; }
    check(`T33/T39: a feedback note saved with no signal (${how}) sends when the signal is back, with the app still open`, /sends when you are online/.test(said) && n === 1, { said, n });
    await h.browser.close(); }
  // T35: a slow read is on its way when a set is saved; the read comes back without the set. The set must stay.
  { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#train' }); await wait(1500);
    const [i, r] = await first(h); S.net.latency = 3000; h.ev('refresh(true)'); await wait(4700); S.net.latency = 0;
    await logSet(h, i, 0, 8, 2, 100); await wait(6000);
    const ph = await h.ev(`rows[${i}].s[0]`), ca = await h.ev(`ls.get('gl.cache').log[${r} - 5].slice(7, 10).join()`);
    check('T35: the sheet has the set', (S.get('Log', `H${r}:J${r}`)[0] || []).join() === '100,8,2');
    check('T35: a set saved during a slow read stays on the phone', ph.reps === '8' && ph.load === '100', ph);
    check('T35: and in the phone copy', ca === '100,8,2', ca);
    await h.browser.close(); }
  // T36: the feedback note reached the sheet but the answer was lost. Sending again must not add it twice.
  { const S = sheet(); const h = await netOpen(S, { now: '2026-12-14T09:00:00', hash: '#today' }); await wait(1500);
    S.net.lose = 1; S.net.lostAfterWrite = true;
    const p = h.ev(`sendFeedback(["2026-12-14 09:05", "v", "Today", "Bug", "note C"])`); await wait(21500); await p;
    await h.ev('sendFeedback()');
    const n = S.get('Feedback', 'A1:E50').filter(v => v[4] === 'note C').length;
    check('T36: a feedback note whose answer was lost is in the sheet once', n === 1, n);
    await h.browser.close(); }
})();
