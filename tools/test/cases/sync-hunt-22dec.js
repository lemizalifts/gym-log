// Sync hunt 22 Dec: a person changes the sheet by hand or the network lies, and the app must not lose or misplace data.
// Uses fakesheet.js, so the sheet answers and can be sorted, edited or broken between steps.
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js'); const fr = require('../friends.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const NOW = '2026-12-21T09:00:00';
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };

const start = async (S, o = {}) => { const h = await open(Object.assign({ now: NOW, hash: '#train', token: true, google: S.handler }, o));
  await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await h.page.waitForTimeout(1200); return h; };   // the first read of the sheet is in
const first = async h => { const ci = await h.ev(`+document.querySelector(".card[data-i]").dataset.i`); return Object.assign({ ci }, await h.ev(`({ r: rows[${ci}].r, name: rows[${ci}].name, w: String(rows[${ci}].week), d: rows[${ci}].day })`)); };
const rowOf = (S, x) => S.tabs.Log.rows.findIndex(r => r && String(r[0]) === x.w && r[1] === x.d && r[2] === x.name) + S.tabs.Log.r0;
const banner = h => h.page.textContent('#banner');
(async () => {
  let S, h, x, errs = [];
  // SH1: a set waits offline, the PC sorts the Log tab, the signal comes back
  S = F.make(seed()); h = await start(S); x = await first(h);
  S.mode = 'offline'; await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(600);
  S.sort('Log', 5, 2); const other = S.get('Log', x.r).slice(); S.mode = 'ok';
  await h.ev('flush()'); await until(async () => !(await h.ev('queue.length')));
  await until(async () => await h.ev(`rows[${x.ci}] && rows.find(y => y.name === ${JSON.stringify(x.name)} && String(y.week) === "${x.w}" && y.day === "${x.d}").r`) === rowOf(S, x));   // the re-read after the save takes longer than a fixed 800 ms on a slow machine
  check('SH1: a set saved offline lands on its own lift after the Log tab was sorted', S.get('Log', rowOf(S, x))[8] === '8', { at: rowOf(S, x) });
  check('SH1: the lift that now sits on the old row number is not changed', JSON.stringify(S.get('Log', x.r).slice(7, 19)) === JSON.stringify(other.slice(7, 19)));
  const rNow = () => h.ev(`rows[${x.ci}] && rows.find(y => y.name === ${JSON.stringify(x.name)} && String(y.week) === "${x.w}" && y.day === "${x.d}").r`);
  await until(async () => (await rNow()) === rowOf(S, x), 6000);   // the re-read starts after the send; a fixed 800 ms was too short on a slow machine
  check('SH1: the phone reads the sheet again, so the card has the new row number', await rNow() === rowOf(S, x));
  errs.push(...h.errs); await h.browser.close();
  // SH1: the app stays open while the PC sorts the tab (no offline step)
  S = F.make(seed()); h = await start(S); x = await first(h);
  S.sort('Log', 5, 2); const sat = S.get('Log', x.r); sat[8] = '12'; sat[9] = '1';   // the lift now on that row has its own set 1
  await logSet(h, x.ci, 0, 9, 2, 50); await until(() => S.get('Log', rowOf(S, x))[8] === '9');
  check('SH1: with the app open, the set goes to its own lift after a sort', S.get('Log', rowOf(S, x))[8] === '9', { at: rowOf(S, x), got: S.get('Log', rowOf(S, x)).slice(7, 10), old: S.get('Log', x.r).slice(0, 10), b: (await banner(h)).slice(0, 100) });
  check('SH1: the other lift\'s set is not taken into this card as "another device"', !/Another device/.test(await banner(h)) && S.get('Log', x.r)[8] === '12');
  errs.push(...h.errs); await h.browser.close();
  // SH1: the lift's row was deleted on the PC, so the lift is nowhere in the Log tab and another lift sits on its row: the set waits and the banner says why
  S = F.make(seed()); h = await start(S); x = await first(h);
  S.mode = 'offline'; await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(600);
  S.deleteRows('Log', x.r, 1); const before = JSON.stringify(S.get('Log', x.r)); S.mode = 'ok';
  await h.ev('flush()'); await h.page.waitForTimeout(1200);
  check('SH1: a lift that is gone from the sheet is not written over another row', JSON.stringify(S.get('Log', x.r)) === before);
  check('SH1: the set stays on the phone and the banner says the rows moved', await h.ev('queue.length') > 0 && /no longer on row/.test(await banner(h)), (await banner(h)).slice(0, 160));
  errs.push(...h.errs); await h.browser.close();
  // SH3: a column inserted in the middle of the Log tab
  S = F.make(seed()); h = await start(S, { hash: '#today' });
  S.tabs.Log.rows.forEach(r => r && r.splice(29, 0, '')); S.modified = '2026-12-21T09:30:00.000Z'; const n0 = S.writes.length;
  await h.ev('refresh(true)'); await h.page.waitForTimeout(800);
  check('SH3: an inserted Log column stops the read with the layout message', /column of the Log tab was added/.test(await banner(h)));
  check('SH3: nothing is written to the Log tab after it', !S.writes.slice(n0).flat().some(w => /^Log!/.test(w.range)));
  errs.push(...h.errs); await h.browser.close();
  // SH2: a Wi-Fi login page answers 200 with HTML, a proxy answers 204 with nothing
  for (const mode of ['html', 'empty']) {
    S = F.make(seed()); h = await start(S); x = await first(h);
    S.mode = mode; await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(1200);
    const b = await banner(h);
    check(`SH2: ${mode} answer = waiting for a signal, not "Google refused", and no Skip button`, /waiting for a signal/.test(b) && !(await h.page.$('[data-act=drop]')), b.slice(0, 120));
    S.mode = 'ok'; await h.ev('flush()'); await h.page.waitForTimeout(1200);
    check(`SH2: after ${mode}, the set reaches the sheet once the network is real`, S.get('Log', x.r)[8] === '8' && await h.ev('queue.length') === 0);
    errs.push(...h.errs); await h.browser.close();
  }
  // SH4: the phone storage is full, so the waiting set is only in memory
  S = F.make(seed()); h = await start(S); x = await first(h);
  await h.page.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'gl.queue' && JSON.parse(v).length) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  S.mode = 'offline'; await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(800);
  check('SH4: with the storage full, the banner says the set is kept only while the app is open', /storage is full/.test(await banner(h)));
  errs.push(...h.errs); await h.browser.close();
  // SH5: the App settings tab edited by hand with the wrong kind of value
  S = F.make(seed()); S.tabs['App settings'].rows = [['Setting (app)', 'Value (JSON)', 'Changed at'], ['wdays', '"Monday"', String(Date.parse('2026-12-21T10:00:00Z'))], ['goals', '"bigger arms"', String(Date.parse('2026-12-21T10:00:00Z'))]];
  h = await start(S, { hash: '#today', now: '2026-12-21T12:00:00', settings: { wdays: [0, 2, 4], goals: ['muscle'] } });
  for (const r of ['today', 'train', 'plan', 'progress', 'me']) { await h.page.evaluate(r => location.hash = '#' + r, r); await h.page.waitForTimeout(300); }
  check('SH5: "Monday" typed in the App settings tab does not stop the pages', !h.errs.length, h.errs.slice(0, 2));
  check('SH5: the phone keeps its own training days and goals', await h.ev('JSON.stringify([settings.wdays, settings.goals])') === '[[0,2,4],["muscle"]]');
  await h.page.waitForTimeout(1800);
  check('SH5: the phone writes its good values back to the App settings tab', S.tabs['App settings'].rows.some(r => r && r[0] === 'wdays' && /\[0,2,4\]/.test(r[1])));
  await h.browser.close();
  // T13: a lift name that looks like a formula stays text when the app writes it again (modifier toggle, swap forward)
  S = F.make(seed()); h = await start(S); x = await first(h);
  await h.ev(`(() => { const x = rows[${x.ci}]; x.name = "=IMAGE(\\"https://x.test/a.png\\")"; x.plain = x.name; D.log[x.r - 5][2] = x.name; })()`);
  await h.ev(`setMods(rows[${x.ci}], ["LP"])`); await h.page.waitForTimeout(800);
  const nameW = S.writes.flat().filter(w => w.range === `Log!C${x.r}`).map(w => w.values[0][0]);
  check('SH8: a formula-like lift name is written as text (starts with a quote)', nameW.length && nameW.every(v => v[0] === "'"), nameW);
  errs.push(...h.errs); await h.browser.close();
  // SH6: feedback sent twice at once, and a send whose answer was lost
  S = F.make(seed()); h = await start(S, { hash: '#today' });
  await h.ev(`Promise.all([sendFeedback(["2026-12-21 09:01", "1", "today", "Bug", "one"]), sendFeedback(["2026-12-21 09:02", "1", "today", "Bug", "two"])])`); await h.page.waitForTimeout(500);
  const fb = () => S.tabs.Feedback.rows.slice(1).map(r => r[4]);
  check('SH6: two sends at once add each note once', JSON.stringify(fb().sort()) === '["one","two"]', fb());
  S.mode = 'elevator';
  await h.ev(`sendFeedback(["2026-12-21 09:03", "1", "today", "Bug", "three"])`); S.mode = 'ok';
  await h.ev(`sendFeedback()`); await h.page.waitForTimeout(400);
  check('SH6: a note whose answer was lost is not added a second time', fb().filter(t => t === 'three').length === 1 && (await h.ev('ls.get("gl.fbq", []).length')) === 0, fb());
  errs.push(...h.errs); await h.browser.close();
  // SH7: the Google sign-in runs out on the import screen
  S = F.make(seed()); h = await start(S, { hash: '#plan/import', now: '2026-12-14T09:00:00' });
  await h.ev(`imp = { plan: (() => { const p = ${JSON.stringify(fr.OWN_PLAN)}; return p; })(), msg: "" }; render()`); await h.page.waitForTimeout(300);
  S.mode = 'status:401';
  await h.page.evaluate(() => { const b = document.querySelector('[data-act=impuse]'); if (b) b.click(); }); await h.page.waitForTimeout(800);
  const msg = await h.page.textContent('#impmsg').catch(() => '');
  check('SH7: an expired sign-in on Save says so and keeps the plan', /sign-in ran out/.test(msg) && !!(await h.ev('ls.get("gl.impKeep")')), msg);
  await h.ev(`imp = null; render()`); await h.page.waitForTimeout(300);
  check('SH7: after the sign-in the import screen has the plan again', await h.ev('!!(imp && imp.plan)') && !(await h.ev('ls.get("gl.impKeep")')));
  errs.push(...h.errs); await h.browser.close();
  // SH1 (review): a modifier added offline renames the row; the set logged after it must not jam the queue, and Skip drops the right change
  S = F.make(seed()); h = await start(S); x = await first(h);
  S.mode = 'offline'; await h.ev(`setMods(rows[${x.ci}], ["LP"])`); await h.page.waitForTimeout(300); await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(600);
  S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length')));
  check('SH1: a rename waiting offline and a set after it both reach the sheet', await h.ev('queue.length') === 0 && S.get('Log', x.r)[2] === x.name + ' [LP]' && S.get('Log', x.r)[8] === '8', { q: await h.ev('queue.length'), b: (await banner(h)).slice(0, 120) });
  errs.push(...h.errs); await h.browser.close();
  S = F.make(seed()); h = await start(S); x = await first(h);
  const ci2 = await h.ev(`+[...document.querySelectorAll(".card[data-i]")][1].dataset.i`), r2 = await h.ev(`rows[${ci2}].r`);
  S.mode = 'offline'; await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(400); await logSet(h, ci2, 0, 7, 1, 40); await h.page.waitForTimeout(600);
  const nextRow = JSON.stringify(S.get('Log', r2 + 1)); S.deleteRows('Log', r2, 1); S.mode = 'ok'; await h.ev('flush()'); await h.page.waitForTimeout(1200);
  h.page.on('dialog', d => d.accept());   // #463: Skip asks first
  await h.page.evaluate(() => document.querySelector('[data-act=drop]').click()); await until(async () => !(await h.ev('queue.length')));
  check('SH1: Skip on a "moved" stop drops that change and the other lift\'s set still saves', S.get('Log', x.r)[8] === '8' && JSON.stringify(S.get('Log', r2)) === nextRow, { a: S.get('Log', x.r)[8], b: S.get('Log', r2).slice(0, 10) });
  errs.push(...h.errs); await h.browser.close();
  // SH1 (verifier 22 Dec): a lift name corrected in place on the PC while a set waits: the set saves on that row and nothing waits
  S = F.make(seed()); h = await start(S); x = await first(h);
  S.mode = 'offline'; await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(600);
  S.set('Log', x.r, 2, x.name + ' (typo fixed)'); S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length')));
  check('SH1: a name corrected in place on the PC does not stop the save; the set lands on that row', S.get('Log', x.r)[8] === '8' && await h.ev('queue.length') === 0 && !/no longer on row/.test(await banner(h)), { at: S.get('Log', x.r).slice(0, 10), q: await h.ev('queue.length') });
  await logSet(h, x.ci, 1, 7, 2, 50); await until(async () => S.get('Log', x.r)[10] === '7' && !(await h.ev('queue.length')));   // the sheet has the value a moment before the app hears back and empties its queue
  check('SH1: the next set after the rename saves too', S.get('Log', x.r)[10] === '7' && await h.ev('queue.length') === 0, S.get('Log', x.r).slice(7, 12));
  // a row deleted above the waiting set (the verifier's case): the set follows its lift
  S.mode = 'offline'; await logSet(h, x.ci, 2, 6, 2, 50); await h.page.waitForTimeout(600);
  S.deleteRows('Log', x.r - 1, 1); S.mode = 'ok'; await h.ev('flush()'); await until(async () => S.get('Log', x.r - 1)[12] === '6' && !(await h.ev('queue.length')));   // as two lines up: wait for the sheet and the queue, not the queue alone
  check('SH1: a row deleted above a waiting set: the set lands on its own lift, one row up', S.get('Log', x.r - 1)[12] === '6' && (S.get('Log', x.r)[12] || '') !== '6', [S.get('Log', x.r - 1).slice(0, 3), S.get('Log', x.r - 1)[12]]);
  errs.push(...h.errs); await h.browser.close();
  // SH9: two windows of the app on one PC share the phone storage
  S = F.make(seed()); h = await start(S);
  { const p2 = await h.page.context().newPage(); await p2.goto('http://gn.test/#train'); await p2.waitForTimeout(2500); const ev2 = q => p2.evaluate(c => window.__ev(c), q);
    S.mode = 'offline'; x = await first(h); await logSet(h, x.ci, 0, 8, 2, 50); await h.page.waitForTimeout(500);
    const c2 = await ev2(`+[...document.querySelectorAll(".card[data-i]")][1].dataset.i`), r2 = await ev2(`rows[${c2}].r`);
    await logSet({ page: p2 }, c2, 0, 7, 1, 40); await p2.waitForTimeout(500);
    await h.ev(`settings.name = "Window A"; saveSettings()`); await h.page.waitForTimeout(300); await ev2(`settings.sound = true; saveSettings()`); await p2.waitForTimeout(300);
    await h.page.close(); S.mode = 'ok'; await ev2('flush()'); await until(async () => !(await ev2('queue.length')));
    check('SH9: a set waiting in a window that was closed still reaches the sheet from the other window', S.get('Log', x.r)[8] === '8' && S.get('Log', r2)[8] === '7', [S.get('Log', x.r)[8], S.get('Log', r2)[8]]);
    check('SH9: a setting changed in one window is not undone by the other', await ev2('settings.name') === 'Window A' && await ev2('settings.sound') === true);
    // online: window 2 must not send an old copy of a write window 3 already sent
    const p3 = await p2.context().newPage(); await p3.goto('http://gn.test/#train'); await p3.waitForTimeout(2500);
    const c3 = await p3.evaluate(() => +document.querySelector(".card[data-i]").dataset.i), r3 = await p3.evaluate(i => window.__ev(`rows[${i}].r`), c3);
    await logSet({ page: p3 }, c3, 1, 6, 2, 50); await p3.waitForTimeout(1200); await logSet({ page: p3 }, c3, 1, 5, 2, 50); await p3.waitForTimeout(1200);
    await ev2('flush()'); await p2.waitForTimeout(1200);
    check('SH9: the other window does not send an old copy of a set again', S.get('Log', r3)[10] === '5', S.get('Log', r3).slice(8, 12)); }
  await h.browser.close();
  // SH10: broken values left in phone storage by an old version must not stop the app
  for (const [k, v] of [['gl.queue', [1, 'a', null]], ['gl.queue', null], ['gl.queue', 7], ['gl.fbq', null], ['gl.qSent', 7]]) {
    S = F.make(seed()); h = await start(S, { ls: { [k]: v } });
    for (const r of ['today', 'train', 'progress', 'plan', 'me']) { await h.page.evaluate(r => location.hash = '#' + r, r); await h.page.waitForTimeout(250); }
    check(`SH10: ${k} = ${JSON.stringify(v)} in storage does not stop any page`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); }
  S = F.make(seed()); { const r = S.tabs.Log.r0; h = await start(S, { ls: { 'gl.queue': [1, null, { id: 'old1', data: [{ range: `Log!AS${r}`, values: [['kept']] }] }] } });
    await until(async () => S.get('Log', r)[44] === 'kept');
    check('SH10: a good waiting write next to broken ones still reaches the sheet', S.get('Log', r)[44] === 'kept' && !h.errs.length, [S.get('Log', r)[44], h.errs.slice(0, 1)]); await h.browser.close(); }
  check('no page errors', !errs.length, errs.slice(0, 3));
})();
