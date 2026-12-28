/* Issue 463: Skip on a change Google refused. One saved set waits as two writes (the day mark and the Log row); Skip has to
   name the set, take all of it, and the phone must stop showing it as logged. Fake sheet: fakesheet.js. */
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(100); } return false; };
const errs = [];
const only = (S, re) => (rt, u) => rt.request().method() === 'POST' && /:batchUpdate/.test(u.pathname) && re.test(rt.request().postData() || '') ? rt.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"message":"refused"}}' }) : S.handler(rt, u);
const sent = async h => { let n = 0; await until(async () => (n = await h.ev('queue.length || !!flushing') ? 0 : n + 1) >= 10, 20000); };   // nothing waits for 1 s
const start = async (answer = true, bad) => {   // bad: only writes that match are refused
  const S = F.make(seed()), google = bad ? only(S, bad) : S.handler, h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google }), asked = [];
  h.page.on('dialog', d => { asked.push(d.message()); return (answer === true || h.yes) ? d.accept() : d.dismiss(); });
  await until(() => S.reads.flat().some(r => /App settings'!A2/.test(r))); await wait(900);
  // the start-up settings writes must be in the sheet first: on a busy machine they still wait, and Skip then takes one of them, not the set
  await sent(h);
  const ids = await h.ev('[...document.querySelectorAll(".card[data-i]")].map(c => +c.dataset.i)'), r = await h.ev(`[rows[${ids[0]}].r, rows[${ids[1]}].r]`), g = 6 + await h.ev('dailyIndexFor(today0())');
  return { S, h, asked, ids, r, g };
};
// Skip sends the queue before it asks: wait for the sends to end, a fixed 300 ms is too short on a busy machine
const skip = async h => { await h.page.evaluate(() => { const b = document.querySelector('#banner [data-act=drop]'); if (b) b.click(); }); let n = 0; await until(async () => (n = await h.ev('!!flushing') ? 0 : n + 1) >= 3); };
const refused = h => until(async () => !!(await h.page.$('#banner [data-act=drop]')) && !(await h.ev('!!flushing')));
const phone = (h, r) => h.ev(`(() => { const x = rows.find(x => x.r === ${r}); return { sets: loggedSets(x), cell: (D.log[${r - 5}] || [])[8] || "", g: dval(dailyIndexFor(today0()), "G"), sess: !!(ls.get("gl.sess", {}) || {})[sessKey()], saved: document.querySelectorAll('.card[data-r="${r}"] .set.saved').length }; })()`);
const clean = p => p.sets === 0 && !p.cell && !p.g && !p.sess && p.saved === 0;
const end = async h => { errs.push(...h.errs); await h.browser.close(); };
const one = async () => {
  const { S, h, asked, ids, r, g } = await start();
  S.mode = 'status:400'; await logSet(h, ids[0], 0, 8, 2, 60); await refused(h); await skip(h); await until(async () => !(await h.ev('queue.length')), 3000); await wait(300);
  check('one Skip takes the whole set: nothing of it waits', await h.ev('queue.length') === 0, await h.ev('queue.map(q => q.data.map(d => d.range))'));
  check('Skip names the set before it is removed', asked.length === 1 && /60 kg × 8/.test(asked[0]) && /removed from this phone/.test(asked[0]), asked);
  const p = await phone(h, r[0]); check('the card, the day mark and the session clock stop counting the skipped set', clean(p), p);
  await h.page.reload(); await wait(1500); const p2 = await phone(h, r[0]); check('after a reload with the sheet still refusing, the set stays gone', clean(p2) && await h.ev('queue.length') === 0, p2);
  S.mode = 'ok'; await logSet(h, ids[0], 0, 9, 1, 62.5); await until(async () => (S.get('Log', r[0])[8] === '9')); await wait(300);
  check('the same set logged again reaches the sheet with its day mark', S.get('Log', r[0])[8] === '9' && !!S.get('Daily', g)[6], [S.get('Log', r[0]).slice(7, 10), S.get('Daily', g)[6]]); await end(h); };
const no = async () => {
  const { S, h, asked, ids, r, g } = await start(false);
  S.mode = 'status:400'; await logSet(h, ids[0], 0, 8, 2, 60); await refused(h); await skip(h); await wait(500);
  const p = await phone(h, r[0]); check('"Cancel" keeps the set and both writes', asked.length === 1 && p.sets === 1 && await h.ev('queue.length') === 2, [p, asked.length]);
  await h.page.reload(); await wait(1500); await h.ev('flush().then(() => 1)'); await refused(h); h.yes = true; await skip(h); await wait(800);
  const p2 = await phone(h, r[0]); check('Skip after a reload takes the whole set too', clean(p2) && await h.ev('queue.length') === 0, [p2, await h.ev('queue.length')]); await end(h); };
const two = async () => {   // two lifts wait; a double tap on Skip takes one set, not two
  const { S, h, asked, ids, r, g } = await start();
  S.mode = 'status:400'; await logSet(h, ids[0], 0, 8, 2, 60); await wait(300); await logSet(h, ids[1], 0, 7, 1, 40); await wait(300); await refused(h);
  h.page.removeAllListeners('dialog'); let n = 0; h.page.on('dialog', d => ++n === 1 ? d.accept() : d.dismiss());
  await h.page.evaluate(() => { const b = document.querySelector('#banner [data-act=drop]'); b.click(); b.click(); }); await wait(1500);
  const p = await phone(h, r[0]), p2 = await phone(h, r[1]);
  check('a double tap on Skip removes one set and asks again before the next', p.sets === 0 && p2.sets === 1 && n === 2, [p, p2, n]);
  check('the day mark still waits while another set of the day is logged', !!p2.g && await h.ev('queue.some(q => /^Daily!G/.test(q.data[0].range))'), await h.ev('queue.map(q => q.data.map(d => d.range))'));
  S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length')));
  check('the other lift\'s set and the day mark reach the sheet, the skipped set does not', S.get('Log', r[1])[8] === '7' && !S.get('Log', r[0])[8] && !!S.get('Daily', g)[6], [S.get('Log', r[0])[8], S.get('Log', r[1])[8], S.get('Daily', g)[6]]); await end(h); };
const second = async () => {   // set 1 is in the sheet; set 2 is refused
  const { S, h, asked, ids, r, g } = await start();
  await logSet(h, ids[0], 0, 8, 2, 60); await until(() => S.get('Log', r[0])[8] === '8'); await sent(h);
  S.mode = 'status:400'; await logSet(h, ids[0], 1, 6, 1, 65); await refused(h); await skip(h); await wait(800);
  const p = await phone(h, r[0]); check('Skip on set 2 keeps set 1 and the day mark, on the phone and in the sheet', p.sets === 1 && p.cell === '8' && !!p.g && S.get('Log', r[0])[8] === '8' && !!S.get('Daily', g)[6] && /65 kg × 6/.test(asked[0]) && !/× 8/.test(asked[0]), [p, asked]); await end(h); };
const signal = async () => {   // no signal: no Skip; the set waits and saves later
  const { S, h, asked, ids, r, g } = await start();
  S.mode = 'offline'; await logSet(h, ids[0], 0, 8, 2, 60); await wait(900); const b = await h.page.$('#banner [data-act=drop]'), p = await phone(h, r[0]);
  await h.page.reload(); await wait(1500); S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length')));
  check('with no signal there is no Skip, and the set saves after a reload', !b && p.sets === 1 && S.get('Log', r[0])[8] === '8' && !!S.get('Daily', g)[6], [!!b, p]); await end(h); };
const landed = async () => {   // the day mark got in, then the set was refused
  const { S, h, asked, ids, r, g } = await start();
  S.mode = 'status:400'; await logSet(h, ids[0], 0, 8, 2, 60); await refused(h);
  await h.ev('qSent([queue.shift().id]); qKeep(); 1'); S.set('Daily', g, 6, await h.ev('day')); await skip(h); await wait(300); S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length'))); await wait(500);
  check('a day mark already in the sheet is cleared when its only set is skipped', !S.get('Daily', g)[6] && !S.get('Log', r[0])[8] && clean(await phone(h, r[0])), [S.get('Daily', g)[6], S.get('Log', r[0])[8]]); await end(h); };
/* From the code review of the first fix: each of these lost or changed something the person was not told about. */
const log2 = async (h, i, k, reps, rir, kg) => { await logSet(h, i, k, reps, rir, kg); await wait(500); };
const markOnly = async () => {   // Google refuses only the Daily tab
  const { S, h, asked, ids, r } = await start(true, /Daily!G/);
  await log2(h, ids[0], 0, 8, 2, 60); await log2(h, ids[1], 0, 7, 2, 40); await refused(h); await skip(h); await until(async () => !(await h.ev('queue.length')));
  check('only the day mark is refused: one Skip, no set is lost', S.get('Log', r[0])[8] === '8' && S.get('Log', r[1])[8] === '7' && !asked.length && await h.ev('queue.length') === 0, [asked, S.get('Log', r[0])[8], S.get('Log', r[1])[8]]);
  await log2(h, ids[0], 1, 6, 1, 60); await until(() => S.get('Log', r[0])[10] === '6'); check('and the next set saves', S.get('Log', r[0])[10] === '6', S.get('Log', r[0]).slice(7, 12)); await end(h); };
const note = async () => {
  const { S, h, asked, ids, r } = await start(); S.mode = 'status:400';
  await h.ev(`(() => { const x = rows[${ids[0]}]; x.notes = "left knee clicks"; writeLog(x, "flags"); })()`); await wait(300); await log2(h, ids[0], 0, 8, 2, 60); await refused(h); await skip(h); await wait(500);
  check('a waiting note on the same lift is named too', /60 kg × 8; your note/.test(asked[0] || ''), asked); await end(h); };
const noLoad = async () => {
  const { S, h, asked, ids } = await start(); S.mode = 'status:400'; await log2(h, ids[0], 0, 8, 2, ''); await h.page.click('[data-a=oddyes]'); await wait(300); await refused(h); await skip(h); await wait(300);
  check('a set saved with no load is named by its reps, not as 0 kg', /set 1, 8 reps/.test(asked[0] || '') && !/ 0 kg/.test(asked[0]), asked); await end(h); };
const week = async () => {   // today's session is in the sheet; the refused set is in week 1
  const { S, h, asked, ids, r, g } = await start();
  await log2(h, ids[0], 0, 8, 2, 60); await until(() => S.get('Daily', g)[6]); await sent(h); await h.ev('week = 1; curEx = 0; render(); 1'); await wait(300);
  const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'); S.mode = 'status:400'; await log2(h, i, 0, 6, 2, 50); await refused(h); await skip(h); await wait(300); S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length'))); await wait(500);
  check('Skip on a set of another week leaves today done', !!S.get('Daily', g)[6] && S.get('Log', r[0])[8] === '8' && asked.length === 1, [S.get('Daily', g)[6], asked]); await end(h); };
const weekMoved = async () => {   // the same, but today's session is one that the plan has on another day: the mark is still of that session
  const { S, h, asked, g } = await start(), go = async w => { await h.ev(`week = ${w}; day = "D3"; curEx = 0; render(); 1`); await wait(400); return h.ev('+document.querySelector(".card[data-i]").dataset.i'); };
  await log2(h, await go(2), 0, 8, 2, 60); await until(() => S.get('Daily', g)[6]); await wait(500); const had = S.get('Daily', g)[6];
  const i = await go(1); S.mode = 'status:400'; await log2(h, i, 0, 6, 2, 50); await refused(h); await skip(h); await wait(300); S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length'))); await wait(500);
  check('and also when today\'s session is one of another day', had === 'D3' && S.get('Daily', g)[6] === 'D3' && asked.length === 1, [had, S.get('Daily', g)[6], asked]); await end(h); };
const clear = (h, i) => h.ev(`(async () => { const x = rows[${i}]; x.s[0] = { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }; unmarkSessionDone(); render(); await writeLog(x, "sets"); render(); })()`);
const relog = async () => {
  const { S, h, asked, ids, r, g } = await start(); S.mode = 'status:400';
  await log2(h, ids[0], 0, 8, 2, 60); await clear(h, ids[0]); await wait(400); await log2(h, ids[0], 0, 9, 1, 62); await refused(h); await skip(h); await wait(300); S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length'))); await wait(400);
  check('log, clear, log again, Skip: no set and no day mark in the sheet', !S.get('Daily', g)[6] && !S.get('Log', r[0])[8] && clean(await phone(h, r[0])), [S.get('Daily', g)[6], S.get('Log', r[0])[8]]); await end(h); };
const cleared = async () => {
  const { S, h, asked, ids, r, g } = await start(); await log2(h, ids[0], 0, 8, 2, 60); await until(() => S.get('Log', r[0])[8] === '8'); await sent(h);
  S.mode = 'status:400'; await clear(h, ids[0]); await refused(h); await skip(h); await wait(400); const p = await phone(h, r[0]), n = await h.ev('queue.length'); S.mode = 'ok'; await h.ev('flush()'); await wait(500);
  check('Skip on a refused Clear: one tap, the question says the set comes back, and set and day mark stay', n === 0 && p.sets === 1 && !!p.g && /comes back on this phone: set 1/.test(asked[0] || '') && asked.length === 1 && S.get('Log', r[0])[8] === '8' && !!S.get('Daily', g)[6], [n, p, asked, S.get('Daily', g)[6]]); await end(h); };
const sorted = async () => {   // the sheet is sorted while a set waits, then a set of the lift now on that row
  const { S, h, asked, ids, r } = await start(true, /Log!H/);
  await log2(h, ids[0], 0, 8, 2, 60); await refused(h); const t = S.tabs.Log, a = r[0] - t.r0, b = r[1] - t.r0; [t.rows[a], t.rows[b]] = [t.rows[b], t.rows[a]];
  await h.ev('flush()'); await wait(300); await h.ev("refresh(false).then(() => 1)"); await wait(300); await log2(h, await h.ev(`rows.findIndex(x => x.r === ${r[0]})`), 0, 5, 1, 33); await refused(h); await skip(h); await wait(500);
  const p = await phone(h, r[0]), q = await h.ev('queue.map(q => q.data.map(d => d.range).join()).join("|")');
  check('after a sort Skip takes only the lift it names; the other set still waits', asked.length === 1 && /60 kg × 8/.test(asked[0]) && !/33/.test(asked[0]) && p.sets === 1 && p.cell === '5' && new RegExp('Log!H' + r[0] + ':').test(q) && !new RegExp('Log!H' + r[1] + ':').test(q), [asked, p, q]); await end(h); };
const coachV = async () => {
  const { S, h, asked, ids } = await start(); S.mode = 'status:400'; await log2(h, ids[0], 0, 8, 2, 60); await refused(h); const n = await h.ev('queue.length'); S.mode = 'ok';
  await h.ev('ls.set("gl.cview", { id: "lifter", name: "A", who: "Alex", at: 1 }); cvReload().then(() => 1)'); await wait(800); await h.page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'drop'; document.getElementById('banner').append(b); b.click(); }); await wait(400);
  check('in coach view Skip leaves the coach\'s own waiting set alone', !asked.length && await h.ev('queue.length') === n, [asked, n]); await end(h); };
(async () => { await Promise.all([one(), no(), two()]); await Promise.all([second(), signal(), landed()]); await Promise.all([markOnly(), note(), week(), relog()]); await Promise.all([cleared(), sorted(), coachV()]); await Promise.all([noLoad(), weekMoved()]); check('no page errors', !errs.length, errs.slice(0, 3)); })();
