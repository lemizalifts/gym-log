/* SC2: a 429 or 5xx answer is retried with growing waits. SC3: one layout read per load for the four column steps. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ token: true, hash: '#today' });
  let layoutGets = 0, posts = 0, fail = 2; const appends = [];
  const layout = { sheets: [['Log', 1, 48], ['Machines', 2, 14], ['Daily', 3, 64], ['Library', 4, 33], ['Weekly Review', 5, 68]].map(([t, id, c]) => ({ properties: { sheetId: id, title: t, gridProperties: { columnCount: c, rowCount: 700 } } })) };
  await h.page.context().route(/sheets\.googleapis\.com/, route => {
    const q = route.request(), u = q.url();
    if (q.method() === 'GET' && /fields=sheets\.properties/.test(u)) { layoutGets++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(layout) }); }
    if (q.method() === 'POST' && /:batchUpdate$/.test(u.split('?')[0]) && !/values:/.test(u)) { appends.push(...JSON.parse(q.postData()).requests.map(r => r.appendDimension.sheetId + ':' + r.appendDimension.length)); return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    if (q.method() === 'POST' && /values:batchUpdate/.test(u)) { posts++; if (h.__q && fail > 0) { fail--; return route.fulfill({ status: 429, contentType: 'application/json', body: '{"error":{"message":"Quota exceeded"}}' }); } return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    return route.abort();
  });
  await h.ev('["gl.grid48","gl.grid65","gl.grid66","gl.eq5cols"].forEach(k => ls.del(k))');
  await h.ev('(async () => { layoutP = null; await ensureGrid(); await ensureMarksCol(); await ensureEnjoyCol(); await ensureEq5Cols(); })()');
  check('the four column steps read the layout once', layoutGets === 1, layoutGets);
  const daily = appends.filter(a => a.startsWith('3:')).map(a => +a.split(':')[1]).reduce((a, b) => a + b, 0);
  check('Daily gets exactly 2 new columns in total (64 to 66)', daily === 2, appends);
  h.__q = true; posts = 0;
  const ok = await h.ev('flush.length >= 0 && (queue.push({ data: [{ range: "Log!H5", values: [["40"]] }], t: Date.now() }), flush())');
  check('the first write gets 429 and stays in the queue', ok === false && JSON.parse(await h.ev('queue.length')) === 1, ok);
  // two retries back off 1-2 s then 2-3 s (random jitter), so the worst case is just under 5 s: wait for the queue, up to 10 s
  for (let t = 0; t < 40 && JSON.parse(await h.ev('queue.length')) !== 0; t++) await h.page.waitForTimeout(250);
  check('the app retries by itself and the queue empties', JSON.parse(await h.ev('queue.length')) === 0 && posts === 3, posts);
  check('the retry counter resets after success', JSON.parse(await h.ev('retryN')) === 0);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
