/* A feedback note is an added row, so a second send adds it twice. When the answer to a send is lost, the next send reads
   the Feedback tab first. That check was skipped when its read failed, or after a refusal in between: the note went twice. */
const { open, check, until } = require('../lib.js');
const run = async (name, between) => {
  const N = { lose: false, read: '' };
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, route: async (p, ctx) => {
    await ctx.route(/Feedback.*:append/, async r => { if (!N.lose) return r.fallback(); N.lose = false; h.sheet.handle('POST', r.request().url(), r.request().postData()); return r.abort(); });   // the row landed, its answer is lost
    await ctx.route(/batchGet.*Feedback/, r => N.read === 'lost' ? r.abort() : N.read ? r.fulfill({ status: +N.read, contentType: 'application/json', body: '{}' }) : r.fallback()); } });
  await until(h, 'D && D.at'); await h.page.waitForTimeout(1000);
  const rows = () => h.sheet.read('Feedback!A1:E50').filter(r => r[4] === 'the timer is late').length;
  N.lose = true; check(`${name}: the lost answer keeps the note on the phone`, await h.ev('sendFeedback(["2026-12-14 09:00", "1", "today", "Bug", "the timer is late"])') === false && rows() === 1, rows());
  await between(h, N); N.read = ''; h.state.mode = 'ok';
  check(`${name}: the note leaves the phone when the signal is good`, await h.ev('sendFeedback()') === true && await h.ev('ls.get("gl.fbq", []).length') === 0);
  check(`${name}: one row in the sheet`, rows() === 1, rows()); await h.browser.close();
};
const read = v => async (h, N) => { N.read = v; await h.ev('sendFeedback()'); await h.ev('sendFeedback()'); };
(async () => {
  await Promise.all([run('the check gets no answer', read('lost')), run('Google is busy at the check', read('503')),
    run('a refusal in between', async h => { await h.ev('(async () => { const a = api; api = (m, p, ...x) => /append/.test(p) ? Promise.reject({ code: "http", status: 400 }) : /Feedback/.test(p) ? Promise.resolve({ valueRanges: [{ values: [] }] }) : a(m, p, ...x); await sendFeedback(); api = a; })()'); })]);
  // no signal at the check: the note still sends by itself later, and a refused note does not retry in a loop
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, mode: 'offline' });
  await h.ev('fbFlush(sendFeedback(["2026-12-14 09:00", "1", "today", "Bug", "by itself"]))'); h.state.mode = 'ok'; await until(h, '!ls.get("gl.fbq", []).length');
  check('no signal: the note sends by itself when the signal is back', h.sheet.read('Feedback!A1:E50').filter(r => r[4] === 'by itself').length === 1);
  h.state.mode = 'refuse'; await h.ev('sendFeedback(["2026-12-14 09:01", "1", "today", "Bug", "refused"])'); check('a refused note does not start the retry timer', await h.ev('!fbLost()')); await h.browser.close();
})().catch(e => { check('the run ends', false, String(e)); process.exit(1); });
