/* T42 and T37 on "Setup creates sheet": a proxy or a login page breaks one answer while the sheet is made. Each of the first
   four Google calls is broken in turn, before Google does it and after it did it (a good answer turned into an error). The
   person reads a plain reason, taps again, and gets one ready sheet with the plan in it, never a second file. */
const { open, check } = require('../lib.js');
const FAKE = `(() => { const G = window.__G = { tabs: [], made: [], cells: 0, n: 0, at: 0, did: false, bad: null }; const real = window.fetch;
  const ok = j => new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (u, o = {}) => { u = String(u); if (!/googleapis/.test(u)) return real(u, o);
    const bad = ++G.n === G.at; if (bad && !G.did) return new Response(G.bad.body, G.bad.init);
    const m = o.method || 'GET', body = o.body ? JSON.parse(o.body) : {}; let j = {};
    if (/drive\\/v3\\/files\\?/.test(u)) j = { files: G.made.slice(0, 1).map(id => ({ id })) };
    else if (m === 'GET' && /\\/values\\//.test(u)) j = { values: [] };
    else if (m === 'GET' && /fields=sheets/.test(u)) j = { sheets: G.tabs.map((t, i) => ({ properties: { title: t, sheetId: i + 1 } })) };
    else if (m === 'POST' && /spreadsheets$/.test(u)) { G.made.push('new' + (G.made.length + 1)); j = { spreadsheetId: G.made[G.made.length - 1] }; }
    else if (m === 'POST' && /:batchUpdate/.test(u)) { const add = (body.requests || []).filter(r => r.addSheet); if (add.length && G.tabs.length) return new Response('{"error":{"message":"A sheet with that name already exists"}}', { status: 400 });
      add.forEach(r => G.tabs.push(r.addSheet.properties.title)); G.cells += (body.requests || []).filter(r => r.updateCells).length;
      j = { replies: add.map((r, i) => ({ addSheet: { properties: { sheetId: i + 1 } } })) }; }
    return bad ? new Response(G.bad.body, G.bad.init) : ok(j); }; })()`;
const err = s => ({ body: '{"error":{"message":"Backend Error"}}', init: { status: s, headers: { 'Content-Type': 'application/json' } } });
const BAD = { 500: err(500), 403: err(403), 429: err(429), 204: { body: null, init: { status: 204 } },
  html: { body: '<html><body>Sign in to the Wi-Fi</body></html>', init: { status: 200, headers: { 'Content-Type': 'text/html' } } },
  cut: { body: '{"spreadsheetId":"ne', init: { status: 200, headers: { 'Content-Type': 'application/json' } } } };
(async () => {
  let full = {};
  for (const from of ['', 'OWNSHEET1234567890123456789']) { const h = await open({ hash: '#today', token: true, settings: { sheetId: '', sheetMode: 'own', sheetReady: undefined } });
    await h.page.evaluate(FAKE); await h.ev(`setupSheet("${from}")`); const g = await h.page.evaluate(() => window.__G); full[from] = { cells: g.cells, n: g.n }; await h.browser.close(); }
  for (const [k, bad] of Object.entries(BAD)) for (const from of ['', 'OWNSHEET1234567890123456789']) { const fails = [], raw = [];
    for (const did of [false, true]) for (let at = 1; at <= Math.min(4, full[from].n); at++) {
      const h = await open({ hash: '#today', token: true, settings: { sheetId: '', sheetMode: 'own', sheetReady: undefined } });
      await h.page.evaluate(FAKE); await h.page.evaluate(x => Object.assign(window.__G, x), { at, did, bad });
      const go = () => h.ev(`setupSheet("${from}").then(String, e => "threw " + (e && (e.code || e.message)))`);
      const r1 = await go(), said = await h.page.evaluate(() => document.body.innerText); let r2 = '';
      if (r1 !== 'true') r2 = await go();
      const g = await h.page.evaluate(() => window.__G), ready = await h.ev('settings.sheetReady');
      if (!(ready === true && g.cells >= full[from].cells && g.made.length === (from ? 0 : 1))) fails.push({ at, did, r1, r2, ready, cells: g.cells, files: g.made.length });
      const m = said.match(/.*(Unexpected|JSON|SyntaxError|undefined|\[object).*/); if (m) raw.push(m[0].slice(0, 120));
      await h.browser.close(); }
    check(`${k}, ${from ? 'own sheet' : 'new sheet'}: tapping again gives one ready sheet with the whole plan`, !fails.length, fails.slice(0, 4));
    check(`${k}, ${from ? 'own sheet' : 'new sheet'}: no program error text on the screen`, !raw.length, raw.slice(0, 2)); }
  for (const [k, bad] of [['login page', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html>Sign in</html>' })], ['no signal', r => r.abort()]]) {
    const h = await open({ hash: '#today', token: true, settings: { sheetId: '', sheetMode: 'own', sheetReady: undefined } });
    await h.page.evaluate(FAKE); await h.page.route(/template\.json/, bad); await h.ev('setupSheet("")');
    const said = await h.page.evaluate(() => document.body.innerText);
    check(`${k} on the app's own plan file: the screen says there is no signal`, /No signal\. Try again/.test(said) && !/Unexpected|Failed to fetch/.test(said));
    await h.page.unroute(/template\.json/); check(`${k} on the plan file: tapping again makes the sheet`, await h.ev('setupSheet("").then(String)') === 'true'); await h.browser.close(); }
})();
