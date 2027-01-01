/* SC15: on opening, skip the sheet reads when Drive says the sheet has not changed since this phone's last full load. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
(async () => {
  const js = ['app.js', 'plan.js', 'cardio.js', 'me.js', 'progress.js'].map(f => fs.readFileSync(path.join(__dirname, '../../..', f), 'utf8')).join('\n');
  check('only the app-open load may skip', /await flush\(\); await refresh\(false, true\);/.test(js) && (js.match(/refresh\([^)]*, true\)/g) || []).length === 1);
  check('Reload never skips', /act === "reload"\) \{ await refresh\(true\); return; \}/.test(js));

  const h = await open({ now: '2026-12-18T09:00:00', token: true });
  const S = { mod: '2026-12-18T08:00:00.000Z', meta: 0, reads: 0, fail: 0 };
  await h.page.context().route(/www\.googleapis\.com\/drive\/v3\/files\/x\?fields=modifiedTime/, r => { S.meta++;
    return S.fail ? r.fulfill({ status: 500, body: '{}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ modifiedTime: S.mod }) }); });
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets\/x/, r => { if (r.request().method() === 'GET') { S.reads++; return r.abort(); } return r.fulfill({ status: 200, body: '{}' }); });
  const run = async (skip, prep) => { if (prep) await h.ev(prep); S.reads = 0; S.meta = 0; let res; try { res = await h.ev(`loadAll(${skip})`); } catch (_) { res = 'failed'; } await h.page.waitForTimeout(100); return { res, reads: S.reads, meta: S.meta }; };
  const fresh = 'D.at = Date.now(); lastWrite = 0; ls.set("gl.mod", { x: "2026-12-18T08:00:00.000Z" })';

  let r = await run(true, 'ls.del("gl.mod"); D.at = Date.now()');
  check('no stamp yet: full load', r.reads > 0, r);
  r = await run(true, fresh);
  check('same time on opening: no sheet reads, 1 Drive request', r.res === 'same' && r.reads === 0 && r.meta === 1, r);
  r = await run(false, fresh);
  check('a load after a save never skips', r.reads > 0, r);
  S.mod = '2026-12-18T08:30:00.000Z'; r = await run(true, fresh);
  check('sheet changed: full load', r.reads > 0, r); S.mod = '2026-12-18T08:00:00.000Z';
  r = await run(true, fresh + '; D.at = Date.now() - 25 * 3600e3');
  check('phone copy over a day old: full load', r.reads > 0, r);
  r = await run(true, fresh + '; lastWrite = Date.now() - 20000');
  check('a write in the last minute: full load', r.reads > 0, r);
  S.fail = 1; r = await run(true, fresh);
  check('no answer from Drive: full load', r.reads > 0, r); S.fail = 0;
  r = await run(true, fresh + '; queue.push({ range: "Log!A1", values: [[1]] })');
  check('sets waiting to save: full load', r.reads > 0, r); await h.ev('queue.length = 0');
  await run(true, fresh); await h.ev('location.hash = "#me/app"'); await h.page.waitForTimeout(300);
  check('Me says the copy was checked', /checked \d\d:\d\d, no change/.test(await h.page.evaluate(() => document.getElementById('view').innerText)));
  check('a full load saves the time it read first', /const sid = settings\.sheetId, mod = await sheetMod\(sid\);/.test(js) && /if \(mod\) \{ const m = ls\.get\("gl\.mod"/.test(js));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
