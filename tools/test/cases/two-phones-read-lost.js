// From the code review of the two-phone fix: B's settings read before its write gets no answer (lost packet), the write itself goes through
const { open, check } = require('../lib.js'), F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const phone = async (S, o) => { const n = S.reads.length, h = await open(Object.assign({ now: '2026-12-21T09:00:00', hash: '#me', token: true, google: S.handler }, o));
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await wait(600); return h; };
const val = (S, k) => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
(async () => { const S = F.make(seed()), st = { drop: false, dropped: 0 };
  const [a, b] = await Promise.all([phone(S), phone(S, { google: (rt, u) => { const rs = u.searchParams.getAll('ranges'); if (st.drop && rs.length === 1 && /^'App settings'!A2/.test(rs[0])) { st.dropped++; st.drop = false; return rt.abort(); /* one lost read */ } return S.handler(rt, u); } })]);
  await until(() => val(S, 'name') !== ''); await wait(1200);
  await a.ev('settings.name = "Zed"; saveSettings()'); await until(() => val(S, 'name') === '"Zed"'); const mid = val(S, 'name');
  st.drop = true; await b.ev('settings.height = "181"; saveSettings()'); await until(() => val(S, 'height') === '"181"'); await wait(500);
  check('the read before B\'s settings write is lost, the write goes through: A\'s newer name stays', val(S, 'name') === '"Zed"', { mid, dropped: st.dropped, name: val(S, 'name'), height: val(S, 'height') }); for (let t = 0; t < 120 && val(S, 'height') !== '"181"'; t++) await wait(250);
  check('and B\'s own change still reaches the sheet with the next sync', val(S, 'height') === '"181"' && val(S, 'name') === '"Zed"', [val(S, 'name'), val(S, 'height')]); await a.browser.close(); await b.browser.close(); })();
