// A setting changed with no signal, more than 3 s after the last read of the settings tab: the read before the write gets no answer.
// The change must stay in the waiting list (so the app does not say "All saved"), live through a reload, and go out when the signal is back.
const { open, check } = require('../lib.js'), F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const val = (S, k) => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
const phone = async (S, st) => { const n = S.reads.length, h = await open({ now: '2026-12-21T09:00:00', hash: '#me', token: true, google: (rt, u) => st.off ? rt.abort() : S.handler(rt, u) });
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await until(() => val(S, 'name') !== ''); await until(async () => !(await h.ev('queue.length'))); await wait(4500); return h; };
const held = `queue.some(q => q.data.some(w => w && /^'App settings'!A2/.test(w.range) && /181/.test(JSON.stringify(w.values))))`;
(async () => {
  { const S = F.make(seed()), st = { off: false }, h = await phone(S, st);
    st.off = true; await h.ev('settings.height = "181"; saveSettings()'); await wait(4000);
    check('with no signal the changed setting stays in the waiting list', await h.ev(held), await h.ev('queue.length'));
    st.off = false; await h.ev('flush().then(() => 1)'); await until(() => val(S, 'height') === '"181"', 5000);
    check('it is in the sheet as soon as the signal is back', val(S, 'height') === '"181"', val(S, 'height'));
    check('and nothing waits after that', await until(async () => !(await h.ev('queue.length')), 5000), await h.ev('queue.length')); await h.browser.close(); }
  { const S = F.make(seed()), st = { off: false }, h = await phone(S, st);
    st.off = true; await h.ev('settings.height = "181"; saveSettings()'); await wait(4000);
    await h.page.reload(); await wait(2500); st.off = false; await h.page.evaluate(() => dispatchEvent(new Event('online'))); await until(() => val(S, 'height') === '"181"', 8000);
    check('the app closed before the signal is back: the change still reaches the sheet', val(S, 'height') === '"181"', val(S, 'height')); await h.browser.close(); }
  { const S = F.make(seed()), st = { off: false }, h = await phone(S, st);   // a set waits behind the setting, and only the settings read fails
    st.off = true; await h.ev('settings.height = "181"; saveSettings()'); await wait(3000); await h.ev('enqueue([{ range: "Daily!BN40", values: [[4]] }]); 1'); await wait(1000);
    S.fail = true; st.off = false; const h0 = S.handler; let drop = true;
    await h.page.route(/App%20settings|App\+settings|App settings/, async rt => drop && rt.request().method() === 'GET' ? rt.abort() : rt.fallback());
    await h.ev('flush().then(() => 1)'); await until(() => String((S.get('Daily', 40) || [])[65] || '') === '4', 8000);
    check('a change behind it is not blocked while only the settings read fails', String((S.get('Daily', 40) || [])[65] || '') === '4' && await h.ev(held), { bn: (S.get('Daily', 40) || [])[65], held: await h.ev(held) });
    drop = false; await h.ev('flush().then(() => 1)'); await until(() => val(S, 'height') === '"181"', 8000);
    check('and the setting follows when the read works again', val(S, 'height') === '"181"', val(S, 'height')); await h.browser.close(); }
  { const S = F.make(seed()), st = { off: false }, h = await phone(S, st); let mode = '503';   // from the code review: only the settings read fails (server error, then no answer at all)
    await h.page.route(/App%20settings|App\+settings|App settings/, async rt => rt.request().method() !== 'GET' || mode === 'ok' ? rt.fallback() : mode === '503' ? rt.fulfill({ status: 503, contentType: 'application/json', body: '{"error":{"message":"busy"}}' }) : wait(20000).then(() => rt.abort().catch(() => {})));
    await h.ev('settings.height = "181"; saveSettings()'); await wait(3500); const ban = await h.page.textContent('#banner');
    check('a server error on the settings read keeps the change and offers no Skip', await h.ev(held) && !/Skip/.test(ban), ban);
    check('a check-in saved meanwhile counts as saved, because it is in the sheet', await h.ev('enqueue([{ range: "Daily!BN41", values: [[5]] }])') === true && String((S.get('Daily', 41) || [])[65] || '') === '5', (S.get('Daily', 41) || [])[65]);
    await h.ev('(() => { for (const v of ["182", "183"]) { settings.height = v; setStamp(); queue.push({ data: setRows(), t: Date.now(), k: {}, id: qid() }); } qKeep(); })()'); mode = 'hang'; const t0 = Date.now(); h.ev('enqueue([{ range: "Daily!BN42", values: [[3]] }]).then(() => 1)').catch(() => {});
    await until(() => String((S.get('Daily', 42) || [])[65] || '') === '3', 30000); const ms = Date.now() - t0;
    check('three waiting settings writes hold a check-in for one read limit (8 s), not three', ms < 14000, ms);
    mode = 'ok'; await until(() => val(S, 'height') === '"183"', 40000); check('the newest setting is in the sheet when the read works again', val(S, 'height') === '"183"', val(S, 'height')); await h.browser.close(); }
})();
