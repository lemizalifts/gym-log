/* Sign out, sign in as someone else, and a sheet that is gone, empty or has a column removed (issues 318-325).
   The phone copy is never replaced by a broken read, and every dead end has a way forward that already exists. */
const { open, check, logSet } = require('../lib.js');
const G404 = r => r.request().method() === 'GET' ? r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":{"message":"Requested entity was not found."}}' }) : r.fulfill({ status: 200, body: '{}' });
const banner = h => h.page.evaluate(() => document.getElementById('banner').innerText);
// reads answer from a copy of the phone's data (edit(snap) changes it first); nothing else is read or written
const stub = edit => `(() => { const snap = JSON.parse(JSON.stringify(D)); snap.head = [["Week","Day","Exercise","Sets","Reps","RIR","Last week","Load kg","S1 reps","S1 RIR"]]; (${edit})(snap);
  const M = { "Machines!A2:N200": snap.mach, "Log!A5:AV700": snap.log, "Program!A5:Q45": snap.prog, "Targets!A1:B24": snap.targets, "Daily!A6:BP177": snap.daily, "'Weekly Review'!A7:BU31": snap.review, "Library!A5:AL400": snap.lib, "Tape!A5:H200": snap.tape, "'Weekly Review'!A3:BU6": snap.rvHead, "Log!A4:AV4": snap.head };
  getRanges = async rs => /App settings/.test(rs[0]) ? [[], [[String(LAYOUT_V)]]] : rs.map(r => M[r] || []);
  ensureGrid = ensureMarksCol = ensureEnjoyCol = ensureLastSetCol = ensureEq5Cols = async () => {}; syncReview = async () => false; return 1; })()`;
const logRows = h => h.ev('(D.log || []).filter(r => r && r.some(c => String(c).trim() !== "")).length');
const cacheRows = h => h.page.evaluate(() => ((JSON.parse(localStorage.getItem('gl.cache') || '{}').log) || []).filter(r => r && r.some(c => String(c).trim() !== '')).length);

(async () => {
  // #323 plain Sign out with sets waiting, then another person signs in on this phone
  {
    const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00', settings: { name: 'Kyle', sheetId: 'sheetKyle' }, ls: { 'gl.email': 'kyle@example.com' } });
    await h.page.context().route(/oauth2\.googleapis\.com|accounts\.google|openidconnect/, r => r.fulfill({ status: 200, body: '{}' }));
    const ci = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i);
    h.state.mode = 'offline'; await logSet(h, ci, 0, 8, 2, 60); await h.page.waitForTimeout(500);
    await h.ev('location.hash = "#me"'); await h.page.waitForTimeout(400);
    let asked = ''; h.page.once('dialog', d => { asked = d.message(); d.accept(); });
    await h.page.evaluate(() => document.querySelector('[data-act="signout"]').click()); await h.page.waitForTimeout(800);
    check('#323 Sign out asks first when changes wait, and names the count', /2 changes/.test(asked), asked);
    const splash = await h.page.evaluate(() => (document.querySelector('.splash') || {}).innerText || '');
    check('#323 the sign-in screen says the phone keeps the settings and offers to clear it', /keeps/i.test(splash) && await h.page.evaluate(() => !!document.querySelector('.splash [data-act="signoutall"]')), splash.slice(0, 300));
    // another Google account: the old sheet answers 404
    await h.page.context().route(/sheets\.googleapis/, G404);
    await h.page.evaluate(() => localStorage.setItem('gl.authstate', JSON.stringify({ n: 'q', route: '#today', silent: false })));
    await h.page.goto('http://gn.test/#access_token=other&expires_in=3600&state=q&token_type=Bearer'); await h.page.reload(); await h.page.waitForTimeout(2500);
    const b = await banner(h);
    check('#323 the next person does not get the old "less access" text', !/less access/i.test(b), b.slice(0, 200));
    check('#323 the next person can leave the old sheet (Use another sheet)', await h.page.evaluate(() => !!document.querySelector('#banner [data-act="othersheet"]')), b.slice(0, 200));
    await h.browser.close();
  }
  // #324 Sign out while the sign-in ran out: the old "sign-in ran out" banner goes
  {
    const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00', settings: { name: 'Kyle' } });
    await h.page.context().route(/oauth2\.googleapis\.com/, r => r.fulfill({ status: 200, body: '' }));
    await h.ev('ls.del("gl.auth")'); await h.page.waitForTimeout(300);
    const ci = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i);
    await logSet(h, ci, 0, 8, 2, 60); await h.page.waitForTimeout(600);
    const before = await banner(h);
    await h.ev('location.hash = "#me"'); await h.page.waitForTimeout(400);
    h.page.on('dialog', d => d.accept());
    await h.page.evaluate(() => document.querySelector('[data-act="signout"]').click()); await h.page.waitForTimeout(800);
    await h.ev('dispatchEvent(new Event("online"))'); await h.page.waitForTimeout(400);   // a later try to save does not bring it back
    const b = await banner(h), splash = await h.page.evaluate(() => (document.querySelector('.splash') || {}).innerText || '');
    check('#324 after Sign out the banner does not say the sign-in ran out', /ran out/.test(before) && !/ran out|Sign in again/i.test(b), { before: before.slice(0, 80), b });
    check('#324 the sign-in screen says what happens to the 2 waiting changes', /2 changes/.test(splash), splash.slice(0, 300));
    await h.browser.close();
  }
  // #325 Sign out and clear leaves nothing of the old person
  {
    const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00', settings: { name: 'Kyle', sheetId: 'sheetKyle' }, ls: { 'gl.email': 'kyle@example.com' } });
    await h.page.context().route(/oauth2\.googleapis\.com/, r => r.fulfill({ status: 200, body: '' }));
    const ci = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i);
    h.state.mode = 'offline'; await logSet(h, ci, 0, 8, 2, 60); await h.page.waitForTimeout(600);
    await h.ev('location.hash = "#me"'); await h.page.waitForTimeout(400);
    h.page.on('dialog', d => d.accept());
    await h.page.evaluate(() => document.querySelector('[data-act="signoutall"]').click()); await h.page.waitForTimeout(2500);
    const left = await h.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('gl.')).map(k => k + '=' + localStorage.getItem(k)));
    check('#325 no gl.moIni, gl.greet, gl.moDay, gl.wkGoal, name or queue left after Sign out and clear', !left.some(k => /^gl\.(moIni|greet|moDay|wkGoal|queue|cache|email)=|Kyle/.test(k)), left);
    await h.browser.close();
  }
  // #318 the sheet is gone (404): the banner says so and offers another sheet; the waiting sets are named first
  {
    const h = await open({ token: true, hash: '#today', now: '2026-12-14T09:00:00', settings: { name: 'Sam', sheetId: 'friend-sheet', sheetMode: 'own' } });
    await h.ev('queue.push({ data: [{ range: "Log!H5", values: [["1"]] }], t: 1 }, { data: [{ range: "Log!I5", values: [["8"]] }], t: 2 }); ls.set("gl.queue", queue)');
    await h.page.context().route(/sheets\.googleapis/, G404);
    await h.ev('refresh(true)'); await h.page.waitForTimeout(400);
    const b = await banner(h);
    check('#318 a 404 says the sheet cannot be opened and how to get it back (Drive bin)', /cannot open your training sheet/i.test(b) && /bin/i.test(b) && !/less access/i.test(b), b.slice(0, 300));
    let asked = ''; h.page.once('dialog', d => { asked = d.message(); d.accept(); });
    await h.page.evaluate(() => document.querySelector('#banner [data-act="othersheet"]')?.click()); await h.page.waitForTimeout(1500);
    const st = await h.page.evaluate(() => ({ setup: !!document.querySelector('[data-act="usesheet"]') && !!document.querySelector('[data-act="newsheet"]'), sid: JSON.parse(localStorage.getItem('gl.settings')).sheetId, q: JSON.parse(localStorage.getItem('gl.queue') || '[]').length }));
    check('#318 Use another sheet names the 2 waiting changes before it goes on', /2 changes/.test(asked), asked);
    check('#318 Use another sheet opens the sheet setup (pick or start a new sheet)', st.setup && st.sid === '' && st.q === 0, st);
    check('#318 no page errors', !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
  // #319 the sheet reads back empty: the phone copy stays and a line says so
  {
    const h = await open({ token: true, hash: '#today', now: '2026-12-14T09:00:00' });
    const n0 = await logRows(h);
    await h.ev(stub('s => { for (const k in s) if (Array.isArray(s[k])) s[k] = []; }'));
    await h.ev('refresh(true, false)'); await h.page.waitForTimeout(600);
    const n1 = await logRows(h), c1 = await cacheRows(h), b = await banner(h);
    check('#319 an empty read keeps the phone copy (memory and gl.cache)', n0 > 0 && n1 === n0 && c1 === n0, { n0, n1, c1 });
    check('#319 a line says the sheet reads back empty and the sets are still on this phone', /empty/i.test(b) && /still on this phone/i.test(b), b.slice(0, 300));
    // only the Log tab empty
    await h.ev(stub('s => { s.log = []; }'));
    await h.ev('refresh(true, false)'); await h.page.waitForTimeout(600);
    check('#319 an empty Log tab alone also keeps the phone copy', await logRows(h) === n0 && await cacheRows(h) === n0);
    check('#319 no page errors', !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
  // #320 the Load column (H) was deleted: the shifted tab is not read over the phone copy
  {
    const h = await open({ token: true, hash: '#today', now: '2026-12-14T09:00:00' });
    const row0 = await h.ev('JSON.stringify(D.log[0])');
    await h.ev(stub('s => { s.log = s.log.map(r => r.filter((_, k) => k !== 7)); s.head = s.head.map(r => r.filter((_, k) => k !== 7)); }'));
    await h.ev('refresh(true, false)'); await h.page.waitForTimeout(600);
    const b = await banner(h);
    check('#320 a Log tab with a removed column does not replace the phone copy', await h.ev('JSON.stringify(D.log[0])') === row0);
    check('#320 a line says the Log tab does not look right and the phone copy was kept', /Log tab/.test(b) && /column/i.test(b), b.slice(0, 300));
    // intact sheet: read as before, no line
    await h.ev(stub('s => {}'));
    await h.ev('refresh(true, false)'); await h.page.waitForTimeout(600);
    check('#320 an intact Log tab is read as before and the line goes', !/Log tab/.test(await banner(h)));
    // a renamed tab: Google answers 400 "Unable to parse range"
    await h.ev('getRanges = async () => { throw { code: "http", status: 400, msg: "Unable to parse range: Log!A5:AV700" }; }');
    await h.ev('refresh(true, false)'); await h.page.waitForTimeout(400);
    const b2 = await banner(h);
    check('#320 a renamed tab is named in plain words, not Google\'s raw text', !/Unable to parse/.test(b2) && /renamed|missing/i.test(b2), b2.slice(0, 300));
    check('#320 no page errors', !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
