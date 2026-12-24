/* SC14: weekly backup copy of the sheet into "Gym Nut backups", newest 4 kept, plus the first copy of each of the last 12 months. A fake Drive stands in for Google. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
(async () => {
  const js = fs.readFileSync(path.join(__dirname, '../../../app.js'), 'utf8');
  check('a good load starts the weekly copy', /await loadAll\([^)]*\); stopSend\(\);\s*\n\s*backupSheet\(false\)\.catch/.test(js));

  const h = await open({ now: '2026-12-18T09:00:00', token: true });
  const D = { files: [], folders: [], copies: 0, trashed: [], fail: 0, n: 0 };
  await h.page.context().route(/www\.googleapis\.com\/drive\/v3\/files/, async r => {
    const q = r.request(), u = new URL(q.url()), m = q.method(), body = q.postData() ? JSON.parse(q.postData()) : {};
    const ok = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (m === 'GET') {
      const s = u.searchParams.get('q') || '';
      if (/bakfolder/.test(s)) return ok({ files: D.folders.map(id => ({ id })) });
      const l = D.files.filter(f => !f.trashed && s.includes(`'${f.src}'`)).sort((a, b) => b.createdTime.localeCompare(a.createdTime));
      return ok({ files: l });
    }
    if (m === 'POST' && /\/copy/.test(u.pathname)) {
      if (D.fail) return r.fulfill({ status: 500, body: '{}' });
      D.copies++; const f = { id: 'bk' + ++D.n, name: body.name, parents: body.parents, src: body.appProperties.src, createdTime: new Date(Date.now()).toISOString() };
      D.files.push(f); return ok(f);
    }
    if (m === 'POST') { const id = 'fold' + ++D.n; D.folders.push(id); D.lastFolder = body; return ok({ id }); }
    if (m === 'PATCH') { const id = u.pathname.split('/').pop(), f = D.files.find(x => x.id === id); if (f && body.trashed) { f.trashed = true; D.trashed.push(id); } return ok({}); }
    return r.fulfill({ status: 404, body: '{}' });
  });

  let r = await h.ev('backupSheet(false)');
  const f1 = D.files[0] || {};
  check('first run makes a copy', r === 'made' && D.copies === 1, r);
  check('the copy has a dated name in the backups folder', f1.name === 'Gym Nut backup 2026-12-18' && f1.parents && f1.parents[0] === D.folders[0] && D.lastFolder.name === 'Gym Nut backups', f1);
  check('the copy is marked with the source sheet', f1.src === await h.ev('settings.sheetId'));
  r = await h.ev('backupSheet(false)');
  check('a second run the same week makes no copy', r === 'recent' && D.copies === 1, r);

  // another phone made a copy 2 days ago: this phone has no stamp, Drive says it is recent
  await h.ev('ls.del("gl.bak")'); D.files[0].createdTime = '2026-12-16T09:00:00.000Z';
  r = await h.ev('backupSheet(false)');
  check('a copy from another phone this week counts', r === 'recent' && D.copies === 1, r);
  // 8 days later it copies again
  await h.ev('ls.set("gl.bak", { [settings.sheetId]: Date.parse("2026-12-10T09:00:00") })'); D.files[0].createdTime = '2026-12-10T09:00:00.000Z';
  r = await h.ev('backupSheet(false)');
  check('after 7 days it makes a new copy', r === 'made' && D.copies === 2, r);

  // only the newest 4 are kept: 3 more old ones, then "Back up now"
  const sid = await h.ev('settings.sheetId');
  for (const d of ['2026-11-12', '2026-11-19', '2026-11-26']) D.files.push({ id: 'old' + d, name: 'Gym Nut backup ' + d, src: sid, createdTime: d + 'T09:00:00.000Z' });
  await h.ev('location.hash = "#me/app"'); await h.page.waitForTimeout(300);
  check('Me shows the date of the last copy', /The last copy is from 18 December 2026/.test(await h.page.evaluate(() => document.getElementById('bakLine').innerText)));
  await h.page.click('[data-act=backupnow]'); await h.page.waitForTimeout(500);
  check('Back up now makes a copy at once', D.copies === 3);
  // spec change 22 Dec (Kyle, decision 2): the first copy of each of the last 12 months also stays, so 12 Nov is kept
  check('older copies go to the bin: the newest 4 and the first copy of each month stay', D.trashed.slice().sort().join() === 'old2026-11-19' && D.files.filter(f => !f.trashed).length === 5, D.trashed);
  check('a copy from another sheet is never touched', D.files.every(f => f.src === sid));

  // a failed copy is shown in Me and does not throw into the page
  D.fail = 1; await h.ev('ls.del("gl.bak")'); D.files.forEach(f => f.trashed = true);
  await h.ev('backupSheet(false).catch(() => {})');
  await h.ev('render()'); await h.page.waitForTimeout(200);
  { const t = await h.page.evaluate(() => document.getElementById('bakLine').innerText);   // text audit 22 Dec: a reason and a next step, not "HTTP 500"
    check('a failed copy says so in Me, with what to do', /did not work\. Google did not answer\. Try again in a few minutes\./.test(t) && !/HTTP/.test(t), t); }
  // practice mode never copies
  D.fail = 0; await h.ev('PRACTICE = true'); r = await h.ev('backupSheet(true)'); await h.ev('PRACTICE = false');
  check('practice mode makes no copy', r === 'skip' && D.copies === 3, r);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
