/* The page redraws while a demo clip uploads (a save, a sheet read): "Uploading", "not a video" and "did not upload" were
   written on the old box, so nobody saw them, and a second pick on the new box uploaded the clip twice. */
const { open, check, until } = require('../lib.js');
const MP4 = Buffer.concat([Buffer.from('\0\0\0\x18ftypmp42\0\0\0\0mp42isom', 'binary'), Buffer.alloc(64)]);
(async () => {
  const held = []; let ups = 0;
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#train', settings: { drive: true }, route: (p, ctx) => ctx.route(/googleapis\.com\/(upload\/)?drive/, async r => { const q = r.request();
    if (/resumable/.test(q.url())) return r.fulfill({ status: 200, headers: { Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=x', 'Access-Control-Expose-Headers': 'Location', 'Access-Control-Allow-Origin': '*' }, body: '{}' });
    if (q.method() === 'PUT') { ups++; const ok = await new Promise(go => held.push(go)); return ok ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"F1"}' }) : r.abort(); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"FOLD","files":[]}' }); }) });
  await until(h, 'D && D.at'); await h.page.waitForTimeout(1000); await h.ev('curEx = 0; render()');
  const n = await h.page.evaluate(() => document.querySelector('[data-demofile]')?.dataset.demofile); check('Train has a box to film a demo', !!n, n);
  const says = () => h.page.evaluate(n => [...document.querySelectorAll('[data-demofile]')].find(e => e.dataset.demofile === n)?.closest('label').textContent.trim(), n);
  const pick = (name, buffer) => h.page.setInputFiles('[data-demofile]', { name, mimeType: 'video/mp4', buffer }), redraw = () => h.ev('(render(), 0)');
  await pick('a.mp4', Buffer.from('not a clip')); await h.page.waitForTimeout(400); await redraw();
  check('"not a video" is still there after a redraw', /not a video/.test(await says()), await says());
  await pick('a.mp4', MP4); for (let k = 0; k < 100 && !held.length; k++) await h.page.waitForTimeout(50); await redraw();
  check('"Uploading" is still there after a redraw', /Uploading/.test(await says()), await says());
  await pick('a.mp4', MP4); await h.page.waitForTimeout(800); check('a second pick does not upload twice', ups === 1, ups);
  held.forEach(go => go(false)); await h.page.waitForTimeout(800);
  check('a failed upload says so on the new box', !/Uploading|Film a demo/.test(await says()) && (await says()).length > 10, await says());
  await h.page.evaluate(() => { const a = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = function () { Blob.prototype.arrayBuffer = a; return Promise.reject(new DOMException('x', 'NotReadableError')); }; });
  await pick('cloud.mp4', MP4); await h.page.waitForTimeout(400); check('a file the phone cannot read gets a message, and the box stays free', /not a video/.test(await says()), await says());
  held.length = 0; await pick('a.mp4', MP4); for (let k = 0; k < 100 && !held.length; k++) await h.page.waitForTimeout(50); held.forEach(go => go(true)); await h.page.waitForTimeout(1200);
  check('the next pick uploads and the clip is saved', /^drive:F1$/.test(await h.ev(`machOf(${JSON.stringify(n)}).demo`) || '') && !(await says()), await says());
  await h.ev(`(saveMach(${JSON.stringify(n)}, { 5: '' }), CLIP_WAIT = 700, render(), 0)`); held.length = 0; const u0 = ups; await pick('a.mp4', MP4); for (let k = 0; k < 100 && !held.length; k++) await h.page.waitForTimeout(50); await h.page.waitForTimeout(1200); await redraw();
  check('an upload that hangs stops and says so', /upload stopped/.test(await says()), await says()); await pick('a.mp4', MP4); for (let k = 0; k < 100 && held.length < 2; k++) await h.page.waitForTimeout(50); held.slice(1).forEach(go => go(true)); await h.page.waitForTimeout(1000);
  check('then the clip can be sent again', ups === u0 + 2 && /^drive:F1$/.test(await h.ev(`machOf(${JSON.stringify(n)}).demo`) || ''), [ups - u0, await says()]); held.slice(0, 1).forEach(go => go(false));
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})().catch(e => { check('the run ends', false, String(e)); process.exit(1); });
