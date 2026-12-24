const T = '../';
const { open, check } = require(T + 'lib.js'); const F = require(T + 'fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require(T + 'seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const phone = async (S, hash, o) => { const n = S.reads.length, h = await open(Object.assign({ now: '2026-12-21T09:00:00', hash, token: true, google: S.handler }, o));
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await wait(600); return h; };
const val = (S, k) => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
const quiet = async h => { await until(async () => !(await h.ev('queue.length'))); await wait(2500); };
const guideUpNow = h => h.page.evaluate(() => !!document.querySelector('#guide'));
(async () => {
  // P: B is a phone that synced before (saw only Today). A then puts its 13 seen guides in the sheet. B opens with no signal, then the signal returns.
  { const S = F.make(seed()), b = await phone(S, '#today', { ls: { 'gl.guides': { today: 1 }, 'gl.guideNew': 1 } }); await until(() => /today/.test(val(S, 'guides')), 12000); await quiet(b);
    console.log('P1 sheet after B', val(S, 'guides'));
    const a = await phone(S, '#today'); await until(() => /plan\/week/.test(val(S, 'guides')), 12000); await quiet(a); await a.browser.close();
    console.log('P2 sheet after A', val(S, 'guides'));
    S.mode = 'status:500'; await b.page.goto('http://gn.test/#train'); await b.page.reload(); const t0 = Date.now();
    const shown = await until(() => guideUpNow(b), 25000); console.log('P3 no signal: Train guide on B', shown, 'after ms', Date.now() - t0, 'setTab', await b.ev('String(setTab)'), 'setTabFail', await b.ev('setTabFail'), 'guideWait', await b.ev('guideWait'), 'settings.guides', await b.ev('JSON.stringify(settings.guides)'));
    await b.page.evaluate(() => document.querySelector('#guide [data-g=skip]')?.click());
    S.mode = 'ok'; const n = S.reads.length; await b.page.goto('http://gn.test/#me'); await b.page.reload(); await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r)), 15000); await wait(1500);
    const me = await until(() => guideUpNow(b), 6000); await quiet(b);
    console.log('P4 signal back: B guideSeen', await b.ev('JSON.stringify(guideSeen())'), 'sheet', val(S, 'guides'));
    check('P: after the signal returns B does not show the Me guide (A saw it)', !me, { meGuideShown: me });
    check('P: the sheet still holds A\'s 13 guides', /plan\/week/.test(val(S, 'guides')), val(S, 'guides'));
    await b.browser.close(); }
  // Q: the settings read is slow (9 s) on a second device; several renders happen meanwhile
  { const S = F.make(seed()), a = await phone(S, '#today'); await until(() => /plan\/week/.test(val(S, 'guides')), 12000); await quiet(a); await a.browser.close();
    let landed = 0; const slow = (route, u) => { if (route.request().method() === 'GET' && /App settings/.test(decodeURIComponent(u.search))) return setTimeout(() => { landed = Date.now(); S.handler(route, u); }, 9000); return S.handler(route, u); };
    const t0 = Date.now(), c = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true, google: slow, ls: { 'gl.guides': {}, 'gl.guideNew': 1 } });
    let at = 0; for (let k = 0; k < 6 && !at && !landed; k++) { await c.page.evaluate(h => { location.hash = h; }, ['#train', '#today', '#me', '#today', '#train', '#today'][k]); await wait(700); if (await guideUpNow(c)) at = Date.now(); }   // the person looks around
    if (!at) { await until(async () => (await guideUpNow(c)) && (at = Date.now()), 14000); }
    console.log('Q guide shown at ms', at ? at - t0 : null, 'settings read landed at ms', landed ? landed - t0 : null, 'guideWait', await c.ev('guideWait'), 'route', await c.ev('guideKey()'));
    check('Q: no guide before the slow settings read lands (within 15 s)', !at || (landed && at > landed), { at: at && at - t0, landed: landed && landed - t0 });
    await wait(10000); await quiet(c); console.log('Q end: C guideSeen', await c.ev('JSON.stringify(guideSeen())'), 'sheet', val(S, 'guides'));
    await c.browser.close(); }
})();
