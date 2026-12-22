/* T37, T38, T42 on Finish session, Check-in, Body and tape, and Feedback send: the person saves while the network lies.
   cut = Google did it, the answer is half a JSON body; html / empty = a login page or a 204; elevator = Google did it, the
   signal went before the answer; status = a proxy or Google refuses; did = the save landed, but a proxy turned the good answer into 500, 403, 429, 408 or 204. Each save must stay on the phone through a
   reload, reach the sheet once when the network is good again, and show on a second phone. */
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const NOW = '2026-12-21T18:00:00', seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const until = async (f, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const start = async S => { const h = await open({ now: NOW, hash: '#train', token: true, google: S.handler }); await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await h.page.waitForTimeout(1000); return h; };
const go = async (h, hash) => { await h.page.evaluate(x => { location.hash = x; }, hash); await h.page.waitForTimeout(700); };
const only = process.argv[2];
(async () => {
  const modes = ['cut', 'html', 'empty', 'elevator', 'status:403', 'status:429', 'status:500', 'did:500', 'did:403', 'did:429', 'did:408', 'did:204'].filter(m => !only || m === only);
  const run = async mode => {
    const S = F.make(seed()), h = await start(S), di = await h.ev('dailyIndexFor(today0())'), dr = di + 6;
    const x = await h.ev('(() => { const i = +document.querySelector(".card[data-i]").dataset.i; return { i, r: rows[i].r, k: sessKey() }; })()'); let tr = 5;
    const local = () => h.ev(`JSON.stringify({ set: String(D.log[${x.r} - 5][8]), fin: !!ls.get("gl.fin", {})["${x.k}"], end: String(D.daily[${di}][colIdx("BO")] || ""), kg: String(D.daily[${di}][colIdx("I")] || ""), tape: String((D.tape[${tr} - 5] || [])[3] || "") })`).then(JSON.parse);
    const sheet = () => ({ set: S.get('Log', x.r)[8], end: S.get('Daily', dr)[66] || '', kg: S.get('Daily', dr)[8] || '', tape: (S.get('Tape', tr) || [])[3] || '', fb: S.tabs.Feedback.rows.filter(r => r[4] === 'the timer is late').length });
    S.mode = mode;
    await logSet(h, x.i, 0, 8, 2, 50); await h.page.waitForTimeout(700);
    await h.page.evaluate(() => document.querySelector('[data-act=finish]')?.click()); await h.page.waitForTimeout(900);
    await go(h, '#today');
    await h.page.evaluate(() => { const e = document.querySelector('#view .f[data-col="I"] input'); e.value = '81.5'; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); }); await h.page.waitForTimeout(1600);
    await go(h, '#progress'); await h.ev('openTape()'); await h.page.waitForTimeout(500); tr = await h.page.evaluate(() => +document.querySelector('#tapesheet .tape').dataset.tr);
    await h.page.evaluate(() => { const e = document.querySelector('#tapesheet .tape input'); e.value = '83.5'; e.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-act=tapesave]').click(); }); await h.page.waitForTimeout(700);
    await h.ev('openFeedback()'); await h.page.waitForTimeout(400);
    await h.page.evaluate(() => { document.getElementById('fbtext').value = 'the timer is late'; document.querySelector('[data-act=fbsend]').click(); }); await h.page.waitForTimeout(900);
    const ban = (await h.page.textContent('#banner')).trim(), said = await h.page.evaluate(() => document.querySelector('[data-act=fbsend]').textContent);
    check(`${mode}: the banner says the changes are not in the sheet yet`, /waiting for a signal|not saved/.test(ban), ban.slice(0, 140));
    check(`${mode}: Feedback does not claim it was sent`, !/^Sent/.test(said), said);
    await h.page.reload(); await h.page.waitForTimeout(1500);
    const a = await local();
    check(`${mode}: after a reload with the bad network, all four saves are still on the phone`, a.set === '8' && a.fin && a.end && a.kg === '81.5' && a.tape === '83.5', a);
    S.mode = 'ok'; await h.page.reload(); await until(async () => !(await h.ev('queue.length')) && !(await h.ev('arrOf("gl.fbq").length'))); await h.page.waitForTimeout(500);
    const b = sheet(), q = await h.ev('queue.length');
    check(`${mode}: with a good network every save is in the sheet, the note once, and nothing waits`, b.set === '8' && b.end === a.end && b.kg === '81.5' && b.tape === '83.5' && b.fb === 1 && !q, { b, q });
    check(`${mode}: no page error`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
    const h2 = await start(S), c = JSON.parse(await h2.ev(`JSON.stringify([D.log[${x.r} - 5][8], D.daily[${di}][66], D.daily[${di}][8], D.tape[${tr} - 5][3]].map(String))`));
    check(`${mode}: a second phone shows the same values`, c.join() === ['8', a.end, '81.5', '83.5'].join(), c); await h2.browser.close();
  };
  await Promise.all([0, 1, 2, 3].map(async k => { for (let i = k; i < modes.length; i += 4) await run(modes[i]); }));   // 4 at a time: mostly waiting, one by one took 170 s
  // the answer to a note is lost, then the check of the Feedback tab is dropped once: still one row; and a check that hangs ends
  if (only) return;
  const S = F.make(seed()), h = await start(S), n = () => S.tabs.Feedback.rows.filter(r => r[4] === 'one').length;
  S.mode = 'elevator'; await h.ev(`sendFeedback(["2026-12-21 18:00", "1", "today", "Bug", "one"])`); S.mode = 'ok';
  let drops = 1; await h.page.route(/values:batchGet.*Feedback/, r => drops-- > 0 ? r.abort() : r.fallback());
  await h.ev('sendFeedback()'); check('a note whose answer was lost, then one dropped check: one row in the sheet', n() === 1 && drops < 1 && !(await h.ev('ls.get("gl.fbq", []).length')), { rows: n(), drops });
  await h.browser.close();
})();
