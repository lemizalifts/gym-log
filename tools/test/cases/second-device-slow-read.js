// From the code review of the second-device fix: an existing phone B (it has gl.setT) opens while the App settings read takes 6 s; the sheet already lists every guide as seen (from phone A)
const T = '../'; const { open, check } = require(T + 'lib.js'); const F = require(T + 'fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require(T + 'seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const val = (S, k) => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
const run = async (delay, label) => {
  const S = F.make(seed()), ALL = { today: 1, train: 1, 'plan/week': 1, me: 1, 'progress/overview': 1 };
  S.tabs['App settings'].rows = [['Setting (app)', 'Value (JSON)', 'Changed at'], ['guides', "'" + JSON.stringify(ALL), "'1797900000000"]];
  let answered = 0; const t0 = Date.now();
  const slow = (route, u) => { if (/values:batchGet/.test(u.pathname) && u.searchParams.getAll('ranges').some(r => /App settings'!A2/.test(r)) && !answered) { setTimeout(() => { answered = Date.now() - t0; S.handler(route, u); }, delay); return; } return S.handler(route, u); };
  const b = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true, google: slow, ls: { 'gl.guides': {}, 'gl.guideNew': 1, 'gl.setT': { theme: 1797000000000 }, 'gl.setSnap': {} } });
  let shown = 0, line = [];
  for (let i = 0; i < 44; i++) { const g = await b.page.evaluate(() => !!document.querySelector('#guide')); if (g && !shown) shown = Date.now() - t0; if (i % 4 === 0) line.push(await b.ev('guideWait')); await wait(500); }
  console.log(label, 'guideWait every 2 s:', line.join(' '), '| settings read answered at ms', answered, '| guide first on screen at ms', shown || 'never');
  check(label + ': the Today guide (seen on phone A, listed in the sheet) does not show on phone B', !shown, { shownAtMs: shown, readAnsweredAtMs: answered });
  check(label + ': the sheet still lists the guides phone A saw', /plan\/week/.test(val(S, 'guides')), val(S, 'guides'));
  console.log(label, 'phone B guideSeen:', await b.ev('JSON.stringify(guideSeen())'));
  await b.browser.close(); };
(async () => { await run(10000, 'read takes 10 s'); })();
