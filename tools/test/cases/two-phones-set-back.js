// From the code review of the two-phone fix: a phone that does not touch a setting must not put it back over a newer change from a phone whose clock is ahead
const { open, check } = require('../lib.js'), F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const phone = async (S, now) => { const n = S.reads.length, h = await open({ token: true, tz: 'Europe/London', google: S.handler, now, hash: '#today' });
  for (let t = 0; t < 60 && !S.reads.slice(n).some(r => r.includes('Log!A5:AV700')); t++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(1500); return h; };
const cellOf = (S, k) => () => ((S.tabs['App settings'].rows.find(x => x && x[0] === k) || [])[1] || '').replace(/^'/, '');
const run = async (name, first) => { const S = F.make(seed()), b = await phone(S, '2026-12-21T12:00:00Z'), cell = cellOf(S, 'stepGoal'), hc = cellOf(S, 'height');
  if (first) { await b.ev('settings.stepGoal = 12000; saveSettings()'); for (let t = 0; t < 60 && cell() !== '12000'; t++) await b.page.waitForTimeout(150); await b.page.waitForTimeout(500); }
  const b0 = await b.ev('settings.stepGoal');
  const a = await phone(S, '2036-12-21T12:00:00Z');
  await a.ev('settings.stepGoal = 9000; saveSettings()'); for (let t = 0; t < 60 && cell() !== '9000'; t++) await a.page.waitForTimeout(150); const a0 = cell();
  await b.ev('settings.height = "181"; saveSettings()'); for (let t = 0; t < 60 && hc() !== '"181"'; t++) await b.page.waitForTimeout(150); await b.page.waitForTimeout(1000);
  const r = [b0, a0, cell(), await b.ev('settings.stepGoal'), hc()];
  check(name, r[1] === '9000' && r[2] === '9000' && r[3] === 9000, r); await a.browser.close(); await b.browser.close(); };
(async () => { await Promise.all([run('B changed stepGoal earlier, A (clock ahead) changes it later, B saves height: A\'s 9000 stays', true), run('B never touched stepGoal, A (clock ahead) changes it, B saves height: A\'s 9000 stays', false)]); })();
