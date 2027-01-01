/* Dirty upgrade: a phone keeps gl.* keys from any older version, or a half-written or hand-edited value. Every key the app
   reads is set to a value of the wrong kind (null, a number, a string, an object, a list, text that is not JSON); the app must
   still open every main page with no page error. One open per kind of value; a failing kind is split per key to name the key. */
const { open, check } = require('../lib.js');
const fs = require('fs'), path = require('path');
const SRC = ['app.js', 'setup.js', 'plan.js', 'cardio.js', 'me.js', 'progress.js', 'prog.js', 'tt.js', 'facts.js', 'obpc.js'].map(f => fs.readFileSync(path.join(__dirname, '..', '..', '..', f), 'utf8')).join('\n');
const KEEP = new Set(['gl.queue', 'gl.fbq', 'gl.cache', 'gl.settings', 'gl.onboarded', 'gl.auth', 'gl.signedIn', 'gl.cacheIdb', 'gl.cview', 'gl.preview', 'gl.guest']);   // these pick the screen, not a page error; gl.queue and gl.fbq are tested with PR 393 (sync hunt owns the queue)
const KEYS = [...new Set([...SRC.matchAll(/ls\.(?:get|set)\("(gl\.[A-Za-z0-9_]+)"/g)].map(m => m[1]))].filter(k => !KEEP.has(k));
const KINDS = { null: 'null', number: '7', string: '"x"', object: '{"a":1}', list: '[1,"a",null]', notjson: '{oops' };
const PAGES = ['#today', '#train', '#progress', '#plan', '#me'];
async function run(vals) {
  const h = await open({ hash: '#today', now: '2026-12-16T09:00:00', mode: 'offline' });
  await h.page.evaluate(v => { for (const k in v) localStorage.setItem(k, v[k]); }, vals);
  for (const p of PAGES) { await h.page.evaluate(x => { location.hash = x; }, p); if (p === '#today') await h.page.reload(); await h.page.waitForTimeout(350); }
  const blank = await h.page.evaluate(() => (document.getElementById('view') || document.body).innerText.trim().length < 20);
  const errs = h.errs.slice(); await h.browser.close(); return { errs, blank };
}
(async () => {
  for (const [kind, raw] of Object.entries(KINDS)) {
    const all = Object.fromEntries(KEYS.map(k => [k, raw]));
    const r = await run(all);
    if (!r.errs.length && !r.blank) { check(`every key as ${kind}: all pages open`, true); continue; }
    const bad = [];
    for (const k of KEYS) { const x = await run({ [k]: raw }); if (x.errs.length || x.blank) bad.push(k + ': ' + (x.errs[0] || 'blank page').slice(0, 120)); }
    check(`every key as ${kind}: all pages open`, !bad.length, bad.length ? bad : r.errs.slice(0, 3));
  }
  for (const [kind, raw] of Object.entries({ ...KINDS, oldShape: '{"sheetId":"x","sheetMode":"linked","priority":"chest","styles":"lift","trMode":5,"name":null}' })) {
    const r = await run({ 'gl.settings': raw });
    check(`gl.settings as ${kind}: all pages open`, !r.errs.length && !r.blank, r.errs.slice(0, 3));
  }
})();
