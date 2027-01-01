/* SH16: sets saved quickly on a slow signal. Each save writes the whole Log row, so the last write must hold every set.
   Fake sheet (fakesheet.js) with every read answered after `delay` ms; three sets saved `gap` ms apart. */
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(100); } return false; };
const errs = [];
const run = async (name, gap, delay, change) => {
  const S = F.make(seed()), h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: async (rt, u) => { if (rt.request().method() === 'GET') await wait(delay); try { await S.handler(rt, u); } catch (_) {} } });
  await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await wait(1500 + 2 * delay);
  const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), r = await h.ev(`rows[${i}].r`), lift = await h.ev(`rows[${i}].name`), t = S.tabs.Log;
  const at = () => h.ev(`rows.findIndex(x => x.week === 2 && x.day === "D1" && x.name.startsWith(${JSON.stringify(lift)}))`);
  for (let k = 0; k < 3; k++) { if (k === 1 && change === 'move') { const a = r - t.r0; [t.rows[a], t.rows[a + 1]] = [t.rows[a + 1], t.rows[a]]; } if (k === 1 && change === 'rename') S.set('Log', r, 2, lift + ' (fixed)');
    await logSet(h, await at(), k, 12 - k, 2, 40); await wait(gap); }
  await wait(1500 + 3 * delay); await until(() => h.ev('!queue.length && !flushing'), 8000); await wait(1200 + 2 * delay);
  const row = t.rows.find(x => x && x[0] === '2' && x[1] === 'D1' && String(x[2]).startsWith(lift)) || [], sheet = [row[8], row[10], row[12]].join(), phone = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.name.startsWith(${JSON.stringify(lift)})).s.map(s => s.reps).slice(0, 3).join()`);   // one read: the phone can read the moved sheet again between two
  check('SH16: ' + name, sheet === '12,11,10' && phone === '12,11,10', { sheet, phone }); errs.push(...h.errs); await h.browser.close(); };
(async () => {
  await Promise.all([run('3 sets 0.5 s apart on a slow signal all reach the sheet', 500, 700), run('the same at 0.3 s apart on a slower signal', 300, 1500), run('the same with a fast signal', 500, 0)]);
  await Promise.all([run('and when the row is moved on a PC between two of the saves', 500, 700, 'move'), run('and when the lift name is corrected on a PC between two of the saves', 500, 700, 'rename'), run('a moved row with sets 0.9 s apart', 900, 400, 'move')]);
  check('no page errors', !errs.length, errs.slice(0, 3)); })();
