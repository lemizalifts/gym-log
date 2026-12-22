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
})();
