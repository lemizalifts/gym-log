/* Delete my data must not say Done while the app's own tabs are still in the sheet: it names them and asks before it clears
   the phone. "Cancel" keeps the phone and the sign-in, so the person can try again. */
const { open, check } = require('../lib.js');
const run = async (why, ok, { cards = 'read', del = 200, token = true, pre = '' } = {}) => {
  const h = await open({ token, hash: '#me', settings: { name: 'Kyle' } }), said = []; let revoked = 0, deletes = 0, loads = 0; h.page.on('load', () => loads++); if (pre) await h.ev(pre);
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await h.page.context().route(/googleapis\.com/, r => { const q = r.request(), u = q.url();
    if (/revoke/.test(u)) { revoked++; return r.fulfill({ status: 200, body: '' }); }
    if (q.method() === 'GET' && /fields=sheets/.test(u)) return json(r, { sheets: [['Log', 1], ['App settings', 7], ['Gyms', 8], ['Cards', 9]].map(([title, sheetId]) => ({ properties: { title, sheetId, gridProperties: { columnCount: 10 } } })) });
    if (/values:batchGet/.test(u) && /Cards/.test(decodeURIComponent(u))) return cards !== 'no' ? json(r, { valueRanges: [{ values: [cards === 'own' ? ['My cards'] : ['Card', 'Locked at', 'Session date']] }] }) : r.abort();
    if (/:batchUpdate/.test(u) && /deleteSheet/.test(q.postData())) { deletes++; return del === 200 ? json(r, {}) : json(r, { error: { message: 'no' } }, del); }
    r.abort(); });
  h.page.on('dialog', d => { said.push(d.message()); return d.type() === 'prompt' ? d.accept('DELETE') : /could not delete/.test(d.message()) && !ok ? d.dismiss() : d.accept(); });
  await h.ev('deleteAll().then(() => 0)').catch(() => {}); await h.page.waitForTimeout(1200);
  const cleared = await h.page.evaluate(() => !(JSON.parse(localStorage.getItem('gl.settings') || '{}').name)).catch(() => true);
  const out = { said, deletes, loads, revoked, cleared, done: said.some(t => /^Done/.test(t)), asked: said.find(t => /could not delete/.test(t)) || '', errs: h.errs }; await h.browser.close(); return out;
};
(async () => {
  let r = await run('all works', true); check('all works: it says Done and asks nothing extra', r.done && !r.asked && r.cleared, r);
  check('the first question names the tabs that go', /App settings, Gyms and Cards/.test(r.said[0]), r.said[0]);
  for (const [why, o, tabs] of [['no sign-in', { token: false }, /App settings, Gyms, Cards/], ['Google refuses', { del: 500 }, /App settings, Gyms, Cards/], ['the Cards tab cannot be read', { cards: 'no' }, /sheet \(Cards\)|: Cards\./]]) {
    r = await run(why, false, o); check(`${why}, Cancel: names the tabs, not Done, the phone and the access stay`, !r.done && tabs.test(r.asked) && !r.cleared && !r.revoked, r);
    r = await run(why, true, o); check(`${why}, OK: not Done, the last message names the tabs, the phone is cleared`, !r.done && r.cleared && tabs.test(r.said.filter(t => /still be in/.test(t))[0] || ''), r);
  }
  r = await run('Cards not read, Cancel', false, { cards: 'no' }); check('Cancel after a part was deleted: the app opens again, so new sets do not wait behind a deleted tab', r.deletes === 1 && r.loads === 1 && !r.cleared, r);
  r = await run('no sign-in, Cancel', false, { token: false }); check('Cancel with nothing deleted: the page stays', !r.deletes && !r.loads, r);
  r = await run('own Cards tab, Google refuses', false, { cards: 'own', del: 500 }); check("a person's own Cards tab is not named", /\(App settings, Gyms\)/.test(r.asked), r.asked);
  for (const [w, pre] of [['coach view', 'ls.set("gl.cview", { id: "x", name: "x" })'], ['practice', 'PRACTICE = true']]) { r = await run(w, true, { pre }); check(`${w}: it stops at the start and says why`, !r.done && !r.deletes && !r.cleared && r.said.length === 1 && /Delete/.test(r.said[0]), r); }
})().catch(e => { console.error(e); process.exit(1); });
