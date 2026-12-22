/* T37 and T42: what a save does with each answer from Google, or from a proxy that changes the answer.
   A write that Google took (any 2xx, even with a broken or empty body) is done: it leaves the queue and is not sent again,
   or an appended row (Feedback) would be written twice. A 429 or 5xx keeps the write and tries again later; a 403 keeps
   it and says so. A refused write is never dropped on its own. */
const { open, check } = require('../lib.js');
const W = v => `[{ "range": "Daily!C9", "values": [["${v}"]] }]`;
const ANS = {
  'ok, broken body': { status: 200, contentType: 'application/json', body: '{"spreadsheetId": "x", "tot' },
  'ok, HTML body': { status: 200, contentType: 'text/html', body: '<html><body>Sign in to Wi-Fi</body></html>' },
  'empty 204': { status: 204, body: '' },
};
const BAD = { '500': 500, '429': 429, '403': 403 };
(async () => {
  for (const [name, reply] of Object.entries(ANS)) {
    const h = await open({ hash: '#today', token: true, mode: 'reply' }); h.state.reply = reply;
    const ok = await h.ev(`enqueue(${W(name)})`); await h.page.waitForTimeout(300);
    const left = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.queue') || '[]').length);
    check(`${name}: the save counts as done and leaves the queue`, ok === true && left === 0, { ok, left });
    const n0 = h.writes.length; await h.ev('flush()'); await h.page.waitForTimeout(300);
    check(`${name}: the save is not sent a second time`, h.writes.length === n0, h.writes.length - n0);
    h.writes.length = 0; await h.ev('sendFeedback(["2026-12-22 09:00", "1", "today", "Bug", "note ' + name + '"])'); await h.page.waitForTimeout(300);
    await h.ev('sendFeedback()'); await h.page.waitForTimeout(300);
    check(`${name}: a feedback note is appended once`, h.writes.filter(w => /note /.test(w || '')).length === 1, h.writes.length);
    check(`${name}: no page error`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  for (const [name, status] of Object.entries(BAD)) {
    const h = await open({ hash: '#today', token: true, mode: 'reply' }); h.state.reply = { status, contentType: 'application/json', body: '{"error":{"message":"x"}}' };
    await h.ev(`enqueue(${W(name)})`); await h.page.waitForTimeout(300);
    const left = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.queue') || '[]').length);
    check(`${name}: the write stays waiting on the phone`, left === 1, left);
    await h.page.reload(); await h.page.waitForTimeout(600);
    check(`${name}: still waiting after a reload`, await h.ev('queue.length') === 1);
    h.state.mode = 'ok'; await h.ev('flush()'); await h.page.waitForTimeout(300);
    check(`${name}: sent once the answer is OK again`, await h.ev('queue.length') === 0 && h.writes.some(w => (w || '').includes(name)));
    check(`${name}: no page error`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  { // a read (GET) answered 200 with an empty or cut-off body is no signal, never an empty sheet
    for (const body of ['', '{"valueRanges": [{"range": "Log!A5"']) {
      const h = await open({ hash: '#today', token: true });
      await h.page.route(/sheets\.googleapis/, r => r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'application/json', body }) : r.abort());
      const r = await h.ev('getRanges(["Log!A5:B6"]).then(v => "read " + JSON.stringify(v), e => "error " + (e && e.code))');
      check(`read with body ${JSON.stringify(body.slice(0, 12))}: counts as no signal`, r === 'error offline', r);
      await h.browser.close();
    }
  }
  { // two feedback notes, the second written while the first is still sending
    const h = await open({ hash: '#today', token: true }); const sent = [];
    await h.page.route(/sheets\.googleapis/, async r => { if (r.request().method() === 'GET') return r.abort(); const b = r.request().postData(); await new Promise(z => setTimeout(z, 600)); sent.push(b); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
    h.ev('sendFeedback(["t", "1", "today", "Bug", "noteA"])').catch(() => {}); await h.page.waitForTimeout(100);
    await h.ev('sendFeedback(["t", "1", "today", "Bug", "noteB"])'); await h.page.waitForTimeout(300);
    const all = sent.join(' '); check('overlapping feedback: each note is appended once', (all.match(/noteA/g) || []).length === 1 && (all.match(/noteB/g) || []).length === 1, sent.length);
    check('overlapping feedback: nothing left waiting', (await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.fbq') || '[]').length)) === 0);
    await h.page.unroute(/sheets\.googleapis/); h.state.mode = 'offline';
    await h.page.route(/sheets\.googleapis/, async r => { await new Promise(z => setTimeout(z, 600)); r.abort(); });
    h.ev('sendFeedback(["t", "1", "today", "Bug", "noteC"])').catch(() => {}); await h.page.waitForTimeout(100);
    await h.ev('sendFeedback(["t", "1", "today", "Bug", "noteD"])'); await h.page.waitForTimeout(300);
    const q = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.fbq') || '[]').map(r => r[4]));
    check('overlapping feedback offline: both notes wait on the phone', q.includes('noteC') && q.includes('noteD'), q);
    await h.browser.close();
  }
})();
