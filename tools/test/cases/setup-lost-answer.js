/* T38 and T37 on "Setup creates sheet": Google does the change but its answer is lost (signal gone at 99%) or broken.
   The person taps again. Their own sheet must still get the app's plan and headers, and "Start a new sheet" must not make a
   second file. A fake Google in the page keeps the tabs and files that were really made. */
const { open, check } = require('../lib.js');
const FAKE = `(() => { const G = window.__G = { tabs: [], files: 0, cells: 0, lose: 0 }; const real = window.fetch;
  window.fetch = async (u, o = {}) => { u = String(u);
    if (/drive\\/v3\\/files\\?/.test(u)) return new Response(JSON.stringify({ files: G.files ? [{ id: 'new' + G.files }] : [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (!/sheets\\.googleapis/.test(u)) return real(u, o);
    const body = o.body ? JSON.parse(o.body) : {}, m = o.method || 'GET', ok = j => new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const lose = () => { if (G.lose > 0) { G.lose--; throw new TypeError('Failed to fetch'); } };
    if (m === 'GET' && /fields=sheets/.test(u)) return ok({ sheets: G.tabs.map((t, i) => ({ properties: { title: t, sheetId: i + 1 } })) });
    if (m === 'POST' && /spreadsheets$/.test(u)) { G.files++; lose(); return ok({ spreadsheetId: 'new' + G.files }); }
    if (m === 'POST' && /:batchUpdate/.test(u)) { const add = (body.requests || []).filter(r => r.addSheet); add.forEach(r => G.tabs.push(r.addSheet.properties.title));
      G.cells += (body.requests || []).filter(r => r.updateCells).length; lose(); return ok({ replies: add.map((r, i) => ({ addSheet: { properties: { sheetId: G.tabs.length - add.length + i + 1 } } })) }); }
    return ok({}); }; })()`;
(async () => {
  for (const [name, from] of [['own sheet', 'OWNSHEET1234567890123456789'], ['new sheet', '']]) {
    const h = await open({ hash: '#today', token: true, settings: { sheetId: '', sheetMode: 'own', sheetReady: undefined } });
    await h.page.evaluate(FAKE);
    await h.page.evaluate(() => { window.__G.lose = 1; });   // the first change is done at Google, its answer is lost
    const r1 = await h.ev(`setupSheet(${JSON.stringify(from)}).then(x => String(x), e => "err " + (e && (e.code || e.message)))`);
    const r2 = await h.ev(`setupSheet(${JSON.stringify(from)}).then(x => String(x), e => "err " + (e && (e.code || e.message)))`);   // the person taps again
    const G = await h.page.evaluate(() => window.__G), st = JSON.parse(await h.ev('JSON.stringify({ id: settings.sheetId, ready: settings.sheetReady })'));
    check(`${name}, answer lost then tapped again: the plan and headers are written`, G.cells > 0 && st.ready === true, { r1, r2, cells: G.cells, st });
    if (!from) check(`${name}, answer lost then tapped again: only one new file`, G.files === 1, G.files);
    await h.browser.close();
  }
})();
// a sheet that is already a Gym Nut sheet (set up on another phone) with an old marker is never filled again
(async () => {
  const from = 'OLDSHEET12345678901234567890';
  const h = await open({ hash: '#today', token: true, settings: { sheetId: '', sheetMode: 'own' } });
  await h.page.evaluate(FAKE);
  await h.ev(`setupSheet("${from}")`);   // the other phone's setup: tabs and plan in place
  await h.ev(`settings.sheetId = ""; ls.set("gl.mkSheet", { from: "${from}", t: Date.now() - 2 * 3600000 })`);
  await h.page.evaluate(() => { window.__G.cells = 0; });
  const r = await h.ev(`setupSheet("${from}").then(String)`), G = await h.page.evaluate(() => window.__G);
  check('a ready Gym Nut sheet with an old marker: opened as it is, nothing written over it', r === 'same' && G.cells === 0, { r, cells: G.cells });
  await h.browser.close();
})();
