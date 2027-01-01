/* The app reads the names of the rows, then the row of the set, then writes. A PC can move that row between two of these steps.
   Fake sheet: the row changes place at an exact moment, not after a time. */
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async f => { const t = Date.now(); while (Date.now() - t < 15000) { if (await f()) return true; await wait(50); } return false; };
const errs = [];
// what the other phone writes on the lift that was written over, before this phone gives that lift its sets back: a third set, or another first set, or the same numbers later, or a second set in the same minute
const OTHER = { late: { 12: '5', 13: '1', 31: '55' }, first: { 8: '9', 9: '1', 29: '50' }, same: { 7: '40', 8: '12', 9: '2', 29: '40', 47: '2026-12-21T09:10' }, second: { 7: '50', 10: '9', 11: '1', 30: '50', 47: '2026-12-21T09:00' } }, put = (v, o) => { for (const c in o) v[c] = o[c]; };
/* two: two sets wait with no signal and go together. on: the moment (a read or a write of the first set just got its answer). move: what the PC does */
async function run(name, two, on, move, next) {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json')))), t = S.tabs.Log, say = (l, ok, x) => check(`${name}: ${l}`, ok, x); let r = 0, moved = 0;
  let rq = ''; S.onWrite = () => { if (r && moved < on.length && on[moved] === 'write' && sent(rq, r)) move(t, r - t.r0, moved++, S); };   // just before the cells are written
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: async (rt, u) => {
    rq = rt.request().method() === 'POST' ? rt.request().postData() || '' : rq; await S.handler(rt, u); const what = rt.request().method() === 'GET' ? u.searchParams.getAll('ranges').join() : rt.request().postData() || '';
    if (r && moved < on.length && S.mode === 'ok' && on[moved] !== 'write' && on[moved](what, r)) move(t, r - t.r0, moved++, S); } });
  const idle = async () => { await until(() => h.ev('!queue.length && !flushing && !saving.size')); await wait(500); await until(() => h.ev('!queue.length && !flushing && !saving.size')); };
  await until(() => S.reads.some(x => x.includes('Log!A5:AV700'))); await wait(1500); await idle();
  const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), lift = await h.ev(`rows[${i}].name`), r0 = () => r || row, row = await h.ev(`rows[${i}].r`), others = () => t.rows.filter(x => x && x[0] && x[2] !== lift).map(v => v.map(c => String(c ?? '').replace(/^'/, '')).join('|').replace(/\|+$/, ''));   // as the sheet shows them
  if (next && next !== 'same' && next !== 'second') { const j = await h.ev(`rows.findIndex(x => x.r === rows[${i}].r + 1)`); await logSet(h, j, 0, 8, 1, 50); await idle(); await logSet(h, j, 1, 7, 1, 52.5); await idle(); } const before = others(), k = before.findIndex(v => v.startsWith('2|D1|') && v.split('|')[2] === String(S.get('Log', r0() + 1)[2])), late = OTHER[next] && { k, v: (v => (put(v, OTHER[next]), Array.from(v, c => c ?? '').join('|').replace(/\|+$/, '')))(before[k].split('|')) };
  const at = () => h.ev(`rows.findIndex(x => x.week === 2 && x.day === "D1" && x.name === ${JSON.stringify(lift)})`), own = () => { const v = t.rows.find(x => x && x[0] === '2' && x[1] === 'D1' && x[2] === lift) || []; return [v[8], v[10], v[12]].join(); };
  const phone = async () => h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.name === ${JSON.stringify(lift)}).s.slice(0, 3).map(s => s.reps).join()`);
  r = await h.ev(`rows[${i}].r`); if (two) S.mode = 'offline';
  await logSet(h, i, 0, 12, 2, 40); if (two) { await logSet(h, i, 1, 11, 2, 40); await wait(500); S.mode = 'ok'; await h.ev('(flush(), 1)'); }
  await until(() => moved === on.length); await idle();
  if (/^the name/.test(name)) { say('the set is saved in that row and nothing waits', S.get('Log', r)[8] === '12' && await h.ev('!queue.length && !flushing'), S.get('Log', r).slice(0, 10)); errs.push(...h.errs); return h.browser.close(); }
  say('the row moved at that moment', moved === on.length, moved); say('the sets are in the row of their own lift', own() === (two ? '12,11,' : '12,,'), own());
  // the app reads the sheet again after such a move, and the cards change places then: a tap before that answer can land on the other lift
  if (!two) { await until(async () => await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.name === ${JSON.stringify(lift)}).r`) === t.r0 + t.rows.findIndex(x => x && x[0] === '2' && x[1] === 'D1' && x[2] === lift)); await logSet(h, await at(), 1, 11, 2, 40); await idle(); }
  say('all sets are in the sheet and on the phone', own() === '12,11,' && await phone() === '12,11,', [own(), await phone()]);
  say('no other lift changed', !others().some((v, k) => v !== (late && k === late.k ? late.v : before[k])), others().flatMap((v, k) => v === before[k] ? [] : [before[k], v]).slice(0, 2)); errs.push(...h.errs); await h.browser.close();
}
/* sets wait with no signal on two lifts in rows next to each other, another phone logs a set, and the two rows change places after the names were read.
   mine: [lift, set, reps]; other: [lift, reps]; want: the reps that each lift must have, in any order */
async function both(name, mine, other, want) {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json')))), t = S.tabs.Log; let r = 0, moved = 0;
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: async (rt, u) => { await S.handler(rt, u);
    if (r && !moved && S.mode === 'ok' && rt.request().method() === 'GET' && u.searchParams.getAll('ranges').join().startsWith(`Log!A${r}:C${r}`)) { moved = 1; swap(t, r - t.r0); } } });
  const idle = async () => { await until(() => h.ev('!queue.length && !flushing && !saving.size')); await wait(500); };
  await until(() => S.reads.some(x => x.includes('Log!A5:AV700'))); await wait(1500); await idle();
  const L = await h.ev('(a => a.map(x => ({ i: rows.indexOf(x), r: x.r, name: x.name })))([dayRows(week, day)[0], rows.find(y => y.r === dayRows(week, day)[0].r + 1)])'); r = L[0].r; S.mode = 'offline';
  for (const [l, k, reps] of mine) await logSet(h, L[l].i, k, reps, 2, 40); await wait(500);
  const o = L[other[0]].r; S.set('Log', o, 7, '50'); S.set('Log', o, 8, String(other[1])); S.set('Log', o, 9, '1'); S.set('Log', o, 29, '50');
  S.mode = 'ok'; await h.ev('(flush(), 1)'); await until(() => moved); await idle(); await idle();
  const sheet = L.map(x => { const v = t.rows.find(y => y && y[0] === '2' && y[1] === 'D1' && y[2] === x.name); return [8, 10, 12, 14, 16].map(c => v[c]).filter(Boolean).sort().join(); }), phone = await h.ev(`${JSON.stringify(L.map(x => x.name))}.map(n => rows.find(x => x.week === 2 && x.day === "D1" && x.name === n).s.map(s => s.reps).filter(Boolean).sort().join())`);
  check(`${name}: each set is on its own lift, none is lost`, sheet.join('|') === want.map(w => w.split(',').sort().join()).join('|') && phone.join('|') === sheet.join('|'), [sheet, phone]); errs.push(...h.errs); await h.browser.close();
}
/* the row moves just after the write: nothing was written over. The set leaves the queue with one write, and the other lift keeps what this phone never read */
async function after(name, other, none) {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json')))), t = S.tabs.Log; let r = 0, moved = 0, n = 0; S.noValues = none === true; S.noNames = none === 'names';
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: async (rt, u) => { await S.handler(rt, u);
    if (r && sent(rt.request().postData() || '', r)) { n++; if (!moved++ && !none) { put(t.rows[r + 1 - t.r0], other); swap(t, r - t.r0); } } } });
  await until(() => S.reads.some(x => x.includes('Log!A5:AV700'))); await wait(1500); const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), o = i => h.ev(`rows[${i}].r`); r = await o(i);
  const mine = S.get('Log', r)[2], lift = S.get('Log', r + 1)[2]; S.set('Log', r + 1, 47, ''); await logSet(h, i, 0, 12, 2, 40); await until(() => moved); await until(() => h.ev('!queue.length && !flushing && !saving.size')); await wait(1500);
  const row = l => t.rows.find(v => v && v[0] === '2' && v[1] === 'D1' && v[2] === l), v = row(lift);
  check(`${name}: no needless write, and both lifts are right`, n === (none === 'names' ? 2 : 1) && row(mine)[8] === '12' && Object.keys(other).every(c => v[c] === other[c]) && await h.ev('!queue.length'), [n, row(mine).slice(7, 11), v.slice(7, 20)]); errs.push(...h.errs); await h.browser.close();
}
// the whole row is emptied on the PC, then the exercise is reset on the phone: the write is empty too, so the row never gets a name again
async function emptied() {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json')))), h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler }), idle = () => until(() => h.ev('!queue.length && !flushing && !saving.size'));
  await until(() => S.reads.some(x => x.includes('Log!A5:AV700'))); await wait(1500); const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), r = await h.ev(`rows[${i}].r`); await logSet(h, i, 0, 12, 2, 40); await idle(); await wait(500);
  S.tabs.Log.rows[r - S.tabs.Log.r0] = []; const n = S.writes.length; await h.ev(`(x => { Object.assign(x.s[0], { reps: '', rir: '', load: '' }); writeLog(x, 'all'); return 1; })(rows[${i}])`); await wait(3000);
  check('a reset of an emptied row: one write, and nothing waits', S.writes.length - n === 1 && await h.ev('!queue.length && !flushing'), S.writes.length - n); errs.push(...h.errs); await h.browser.close();
}
// another device saves a new plan in the last moment before the write: the set goes to Parked changes, and the row of the new lift is empty again
async function newPlan() {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json')))), t = S.tabs.Log; let r = 0, done = 0, rq = ''; S.onWrite = () => { if (r && sent(rq, r) && !done++) t.rows.forEach((v, i) => { if (i && v && v[2]) { v[2] = 'New ' + v[2]; v[26] = 'New ' + v[26]; } }), S.set('Program', 3, 0, 'Plan saved now'); };
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: (rt, u) => { rq = rt.request().postData() || ''; return S.handler(rt, u); } }); await until(() => S.reads.some(x => x.includes('Log!A5:AV700'))); await wait(1500); await until(() => h.ev('!queue.length && !flushing'));
  const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'); r = await h.ev(`rows[${i}].r`); const was = S.get('Log', r).slice(3, 20).join(); await logSet(h, i, 0, 12, 2, 40); await until(() => done); await until(() => h.ev('!queue.length && !flushing && !saving.size')); await wait(1500);
  const v = S.get('Log', r), p = await h.ev('parked().length'); check('a new plan saved in the last moment before the write: no lift of it has the set, and the set is parked', v[2].startsWith('New') && v.slice(3, 20).join() === was && !v[47] && p === 1, [v, p]); errs.push(...h.errs); await h.browser.close();
}
const names = (w, r) => w === `Log!A${r}:C${r}`, sent = (w, r) => w.includes(`"Log!H${r}:`), swap = (t, a) => { [t.rows[a], t.rows[a + 1]] = [t.rows[a + 1], t.rows[a]]; };
(async () => {
  await Promise.all([run('moved after the names were read', false, [names], swap),
    run('two waiting sets, moved after the first was sent', true, [sent], swap)]);
  await Promise.all([run('a blank row inserted above it', false, [names], (t, a) => t.rows.splice(a, 0, [])),
    run('moved, and moved back when the app looks again', false, [names, (w, r) => /^Log!A5:C700,Program!A3$/.test(w)], swap)]);
  await Promise.all([run('moved in the last moment before the write', false, ['write'], swap), run('the same, and the other lift has sets', false, ['write'], swap, true)]);
  await Promise.all([run('two waiting sets, moved just before the first write, the other lift has sets', true, ['write'], swap, true), run('a blank row inserted just before the write', false, ['write'], (t, a) => t.rows.splice(a, 0, []))]);
  // the other phone logs set 3 on the lift that was written over, after the write and before the app gives that lift its sets back
  await run('the other lift gets a set from another phone before it is corrected', false, ['write', (w, r) => w.startsWith(`Log!A${r}:C${r}`)], (t, a, n) => { n ? put(t.rows[a], OTHER.late) : swap(t, a); }, 'late');
  await Promise.all([run('the other phone changed set 1 of that lift before it is corrected', false, ['write', (w, r) => w.startsWith(`Log!A${r}:C${r}`)], (t, a, n) => { n ? put(t.rows[a], OTHER.first) : swap(t, a); }, 'first'),
    ...['same', 'second'].map(o => run(`the other lift is empty, the other phone logs a set there before it is corrected (${o})`, false, ['write', (w, r) => w.startsWith(`Log!A${r}:C${r}`)], (t, a, n) => { n ? put(t.rows[a], OTHER[o]) : swap(t, a); }, o)),
    run('moved just before the write and back just after it', false, ['write', sent], swap, true), run('moved before the write, back, and moved again before the next one', false, ['write', sent, 'write'], swap, true)]);
  await Promise.all([after('moved just after the write, the other lift has the same set from another phone', { 7: '30', 8: '12', 9: '2', 29: '30', 47: '2026-12-21T09:00' }), after('moved just after the write, a load and a note typed on the other lift', { 7: '77', 19: 'PC note' }), after('Google does not send the values back: the set is saved as before', {}, true), after('Google sends no names back: one more write, then as before', {}, 'names'), emptied(), newPlan()]);
  await Promise.all([run('the names of the row emptied, the lift is nowhere', false, [names], (t, a) => t.rows[a].splice(0, 3, '', '', '')),
    run('the name of the lift emptied', false, [names], (t, a) => { t.rows[a][2] = ''; })]);
  await Promise.all([both('sets of two lifts wait, the other phone logged on the first', [[0, 0, 12], [1, 0, 9]], [0, 7], ['12,7', '9']), both('sets of two lifts wait, the other phone logged on the second', [[0, 0, 12], [1, 0, 9]], [1, 6], ['12', '6,9']),
    both('three sets of one lift wait, the other phone logged one', [[0, 0, 12], [0, 1, 11], [0, 2, 10]], [0, 7], ['10,11,12,7', ''])]);
  check('no page errors', !errs.length, errs.slice(0, 3)); })().catch(e => { console.log('CRASH', e); process.exit(1); });
