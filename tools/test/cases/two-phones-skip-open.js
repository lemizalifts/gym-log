// From the code review of the two-phone fix: phone B re-opens on an unchanged sheet (no read of the settings tab this session); phone A (clock ahead) changes a setting; B changes the same one
const { open, check } = require('../lib.js'), F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const big = (S, n) => S.reads.slice(n).some(r => r.includes('Log!A5:AV700'));
const phone = async (S, now) => { const n = S.reads.length, h = await open({ token: true, tz: 'Europe/London', google: S.handler, now, hash: '#today' });
  for (let t = 0; t < 60 && !big(S, n); t++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(1500); return h; };
(async () => { const S = F.make(seed()), b = await phone(S, '2026-12-21T12:00:00Z'), cell = () => ((S.tabs['App settings'].rows.find(x => x && x[0] === 'stepGoal') || [])[1] || '').replace(/^'/, '');
  let skipped = false, setRead = true;
  for (let i = 0; i < 4 && !skipped; i++) { await b.page.waitForTimeout(1500); const n = S.reads.length; await b.page.reload(); await b.page.waitForTimeout(4500); skipped = !big(S, n); setRead = S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r)); }
  const a = await phone(S, '2036-12-21T12:00:00Z');
  await a.ev('settings.stepGoal = 9000; saveSettings()'); for (let t = 0; t < 60 && cell() !== '9000'; t++) await a.page.waitForTimeout(150); const a0 = cell();
  await b.ev('settings.stepGoal = 12000; saveSettings()'); for (let t = 0; t < 40 && cell() !== '12000'; t++) await b.page.waitForTimeout(150); await b.page.waitForTimeout(1000);
  const r = { skipped, setRead, a0, sheet: cell(), b: await b.ev('settings.stepGoal') };
  check('B opened on an unchanged sheet; its change after A\'s (clock ahead) stays', skipped && r.sheet === '12000' && r.b === 12000, r); await a.browser.close(); await b.browser.close(); })();
