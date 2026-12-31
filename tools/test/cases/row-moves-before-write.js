/* The app reads the names of the rows, then the row of the set, then writes. A PC can move that row between two of these steps.
   Fake sheet: the row changes place at an exact moment, not after a time. */
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async f => { const t = Date.now(); while (Date.now() - t < 15000) { if (await f()) return true; await wait(50); } return false; };
const errs = [];
/* two: two sets wait with no signal and go together. on: the moment (a read or a write of the first set just got its answer). move: what the PC does */
async function run(name, two, on, move) {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json')))), t = S.tabs.Log, say = (l, ok, x) => check(`${name}: ${l}`, ok, x); let r = 0, moved = 0;
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: async (rt, u) => {
    await S.handler(rt, u); const what = rt.request().method() === 'GET' ? u.searchParams.getAll('ranges').join() : rt.request().postData() || '';
    if (r && moved < on.length && S.mode === 'ok' && on[moved](what, r)) move(t, r - t.r0, moved++, S); } });
  const idle = async () => { await until(() => h.ev('!queue.length && !flushing && !saving.size')); await wait(500); await until(() => h.ev('!queue.length && !flushing && !saving.size')); };
  await until(() => S.reads.some(x => x.includes('Log!A5:AV700'))); await wait(1500); await idle();
  const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), lift = await h.ev(`rows[${i}].name`), others = () => JSON.stringify(t.rows.filter(x => x && x[0] && x[2] !== lift)), before = others();
  const at = () => h.ev(`rows.findIndex(x => x.week === 2 && x.day === "D1" && x.name === ${JSON.stringify(lift)})`), own = () => { const v = t.rows.find(x => x && x[0] === '2' && x[1] === 'D1' && x[2] === lift) || []; return [v[8], v[10], v[12]].join(); };
  const phone = async () => h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.name === ${JSON.stringify(lift)}).s.slice(0, 3).map(s => s.reps).join()`);
  r = await h.ev(`rows[${i}].r`); if (two) S.mode = 'offline';
  await logSet(h, i, 0, 12, 2, 40); if (two) { await logSet(h, i, 1, 11, 2, 40); await wait(500); S.mode = 'ok'; await h.ev('(flush(), 1)'); }
  await until(() => moved === on.length); await idle();
  if (/^the name/.test(name)) { say('the set is saved in that row and nothing waits', S.get('Log', r)[8] === '12' && await h.ev('!queue.length && !flushing'), S.get('Log', r).slice(0, 10)); errs.push(...h.errs); return h.browser.close(); }
  say('the row moved at that moment', moved === on.length, moved); say('the sets are in the row of their own lift', own() === (two ? '12,11,' : '12,,'), own());
  if (!two) { await logSet(h, await at(), 1, 11, 2, 40); await idle(); }
  say('all sets are in the sheet and on the phone', own() === '12,11,' && await phone() === '12,11,', [own(), await phone()]);
  say('no other lift changed', others() === before); errs.push(...h.errs); await h.browser.close();
}
const names = (w, r) => w === `Log!A${r}:C${r}`, sent = (w, r) => w.includes(`"Log!H${r}:`), swap = (t, a) => { [t.rows[a], t.rows[a + 1]] = [t.rows[a + 1], t.rows[a]]; };
(async () => {
  await Promise.all([run('moved after the names were read', false, [names], swap),
    run('two waiting sets, moved after the first was sent', true, [sent], swap)]);
  await Promise.all([run('a blank row inserted above it', false, [names], (t, a) => t.rows.splice(a, 0, [])),
    run('moved, and moved back when the app looks again', false, [names, (w, r) => /^Log!A5:C700$/.test(w)], swap)]);
  await Promise.all([run('the names of the row emptied, the lift is nowhere', false, [names], (t, a) => t.rows[a].splice(0, 3, '', '', '')),
    run('the name of the lift emptied', false, [names], (t, a) => { t.rows[a][2] = ''; })]);
  check('no page errors', !errs.length, errs.slice(0, 3)); })().catch(e => { console.log('CRASH', e); process.exit(1); });
