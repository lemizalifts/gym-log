// A cardio session reaches the sheet, and nothing waits behind it. Up to 1.293.0 its header write was wider than its range, Google refused
// it, and every later change stayed on the phone. A queue kept by that version is sent too, once, over nobody's row.
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js'), J = JSON.stringify;
const HEAD = ['Time', 'Workload', 'Conditions', 'Legs', 'More'], ME = ['2026-12-21', 'Run', 25, 'easy', '', '', '07:05', '', '', ''], PC = ['2026-12-21', 'Bike', '40', 'moderate', 'PC', '', '08:00', '', '', '', 'km=12'];
const old = (row, id, v = ME) => ({ data: [{ range: 'Cardio!G1:J1', values: [HEAD] }, { range: `Cardio!A${row}:J${row}`, values: [v] }], t: 1, k: {}, id, grew: 1 });
const start = async (cardio, queue, cols) => { const D = JSON.parse(J(require('../seed.json'))); D.cardio = cardio; const S = F.make(D); if (cols) S.cols.Cardio = cols;
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/cardio', token: true, google: S.handler, settings: { goals: ['muscle'], days: 4, mins: 60 }, ls: queue ? { 'gl.queue': queue } : {} });
  h.S = S; h.left = async () => { let n; for (let i = 0; i < 40 && (n = await h.ev('queue.length + saving.size')); i++) await h.page.waitForTimeout(200); return n; };   // saving: a ticked set reads its row before it joins the queue. One read decides: a settings save can join between two reads
  h.rows = () => S.tabs.Cardio.rows.filter(r => r && r.some(c => c !== '')).map(r => r.slice(0, 3).join(' ')); return h; };
const done = async h => { check('no page errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
(async () => {
  let h = await start([]); await h.page.waitForTimeout(1500);
  await h.page.fill('#cdMin', '25'); await h.page.click('[data-act=cdsave]'); await h.page.waitForTimeout(500);
  check('a saved cardio session leaves the phone', await h.left() === 0, await h.left());
  check('the session is in the sheet once', h.rows().length === 1 && / 25$/.test(h.rows()[0]), h.rows());
  await h.ev('location.hash = "#train"'); await h.page.waitForTimeout(900);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'), r = await h.ev(`rows[${i}].r`); await logSet(h, i, 0, 8, 2, 40);
  check('a set logged after it reaches the sheet', await h.left() === 0 && h.S.get('Log', r)[8] === '8', h.S.get('Log', r).slice(6, 11)); await done(h);

  const set = { data: [{ range: 'Log!S371:T371', values: [['', 'note behind it']] }], t: 2, k: {}, id: 'b' };
  h = await start([], [old(2, 'a'), set]);
  check('a queue kept by 1.293.0 is sent', await h.left() === 0, await h.left());
  check('its session and the change behind it are in the sheet once', J(h.rows()) === J(['2026-12-21 Run 25']) && h.S.get('Log', 371)[19] === 'note behind it' && h.S.writes.filter(w => /^(Cardio!|Log!S371)/.test(w[0].range)).length === 2, [h.rows(), h.S.get('Log', 371)[19], h.S.writes.map(w => w[0].range)]); await done(h);

  h = await start([PC], [old(2, 'a'), old(3, 'c', ['2026-12-21', 'Row', 15, 'easy', '', '', '10:00', '', '', '']), { data: [{ range: 'Cardio!A2:K2', values: [Array(11).fill('')] }], t: 3, k: {}, id: 'd' }]);
  await h.left(); check('another device used the row: its session stays, both waiting ones are placed, and the later delete takes the own one', J(h.rows()) === J(['2026-12-21 Bike 40', '2026-12-21 Row 15']), h.rows());
  await h.page.waitForTimeout(2500); check('the phone shows the same list after it', J(await h.ev('D.cardio.filter(r => r[0]).map(r => r.slice(0, 3).join(" "))')) === J(h.rows()), await h.ev('D.cardio.map(r => r.slice(0, 3).join(" "))')); await done(h);

  h = await start([ME.map(String)], [old(2, 'a')]); await h.left();
  check('a session that is in the sheet already (lost answer) is not doubled', J(h.rows()) === J(['2026-12-21 Run 25']), h.rows()); await done(h);

  h = await start([], [old(2, 'a'), set], 10);
  check('a Cardio tab with 10 columns gets the missing one, and the kept queue is sent', await h.left() === 0 && J(h.rows()) === J(['2026-12-21 Run 25']) && h.S.cols.Cardio > 10 && h.S.get('Log', 371)[19] === 'note behind it', [h.S.cols, h.rows()]); await done(h);
})().catch(e => { console.log('CRASH', e); process.exit(1); });
