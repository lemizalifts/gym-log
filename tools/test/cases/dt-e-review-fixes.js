/* Review findings on the deep-test fixes (21 Dec): the empty or shifted sheet guard, lb sets after a swap,
   "Use another sheet" after another person signed out, and the import page after setup with an own plan. */
const { open, check, logSet, moreAll } = require('../lib.js'), F = require('../friends.js');
const HEAD = ["Week","Day","Exercise","Sets","Reps","RIR","Last week","Load kg","S1 reps","S1 RIR","S2 reps","S2 RIR","S3 reps","S3 RIR","S4 reps","S4 RIR","S5 reps","S5 RIR","Flag","Notes","vs last week","Set-1 index","Hard sets","Key","Prev row","Key2","Plain name","Prog idx"];
const stub = edit => `(() => { const snap = JSON.parse(JSON.stringify(D)); snap.head = [${JSON.stringify(HEAD)}]; (${edit})(snap);
  const M = { "Machines!A2:N200": snap.mach, "Log!A5:AV700": snap.log, "Program!A5:Q45": snap.prog, "Targets!A1:B24": snap.targets, "Daily!A6:BP177": snap.daily, "'Weekly Review'!A7:BU31": snap.review, "Library!A5:AL400": snap.lib, "Tape!A5:H200": snap.tape, "'Weekly Review'!A3:BU6": snap.rvHead, "Log!A4:AV4": snap.head };
  getRanges = async rs => /App settings/.test(rs[0]) ? [[], [[String(LV())]]] : rs.map(r => M[r] || []);
  ensureGrid = ensureMarksCol = ensureEnjoyCol = ensureLastSetCol = ensureEq5Cols = async () => {}; syncReview = async () => false; return 1; })()`;
const named = 'D.log.filter(r => r && r[1] && r[2]).length';
(async () => {
  for (const [name, edit] of [
    ['column T deleted', 's => { s.head = [s.head[0].filter((_, k) => k !== 19)]; s.log = s.log.map(r => r.filter((_, k) => k !== 19)); }'],
    ['inputs cleared, formulas W/X/Z left', 's => { s.log = s.log.map(() => { const r = Array(26).fill(""); r[22] = "0"; r[23] = "||"; r[25] = "|"; return r; }); }'],
    ['all cleared, then one waiting set written into H5', 's => { s.log = [["","","","","","","","60","8","2"]]; }'],
    ['a normal read', 's => {}'],
  ]) {
    const h = await open({ token: true, hash: '#today', now: '2026-12-14T09:00:00' });
    const n0 = await h.ev(named);
    await h.ev(stub(edit)); await h.ev('refresh(true, false)'); await h.page.waitForTimeout(600);
    const n1 = await h.ev(named), b = await h.page.evaluate(() => document.getElementById('banner').innerText);
    check('sheet guard, ' + name + ': phone copy kept' + (name === 'a normal read' ? ', no banner' : ', banner shown'), n1 === n0 && (name === 'a normal read' ? !b.trim() : !!b.trim()), { n0, n1, b: b.slice(0, 60) });
    await h.browser.close();
  }
  {
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', token: true }); await h.page.waitForTimeout(500);
    await h.ev('saveMach("Hack squat" + VSEP + "Prime plate", {9: "lb"}); setVariant(rows[39], "Prime plate"); render(); 1');
    await logSet(h, 39, 0, 10, 2, 220); await h.page.waitForTimeout(300);
    await moreAll(h); await h.page.selectOption('.card[data-i="39"] select[data-a=swap]', { index: 1 }); await h.page.waitForTimeout(500); await h.page.locator('.swapask button', { hasText: 'already' }).click(); await h.page.waitForTimeout(500);
    const r = await h.ev('[unitOf(mk(rows[39])), sLoad(rows[39], rows[39].s[0]), D.log[rows[39].r - 5][29]]');
    check('#296 sets logged in lb before a swap are the same weight in kg after it (220 lb = 100 kg)', r[0] === 'kg' && r[1] === 100 && String(r[2]) === '100', r);
    await h.browser.close();
  }
  {
    const h = await open({ token: true, hash: '#me', now: '2026-12-14T09:00:00', settings: { name: 'Kyle', sheetId: 'sheetKyle', dob: '1990-05-05', age: 36 }, ls: { 'gl.email': 'a@example.com', 'gl.formq': [["2026-12-14", "v", "w", "k", "private note", "Kyle"]] } });
    await h.page.context().route(/oauth2\.googleapis\.com|accounts\.google|openidconnect/, r => r.fulfill({ status: 200, body: '{}' }));
    await h.page.waitForTimeout(300); h.page.on('dialog', d => d.accept());
    await h.page.evaluate(() => document.querySelector('[data-act="signout"]').click()); await h.page.waitForTimeout(800);
    await h.page.context().route(/sheets\.googleapis/, r => r.request().method() === 'GET' ? r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":{"message":"Requested entity was not found."}}' }) : r.fulfill({ status: 200, body: '{}' }));
    await h.page.evaluate(() => localStorage.setItem('gl.authstate', JSON.stringify({ n: 'q', route: '#today', silent: false })));
    await h.page.goto('http://gn.test/#access_token=other&expires_in=3600&state=q&token_type=Bearer'); await h.page.reload(); await h.page.waitForTimeout(2500);
    const had = await h.page.evaluate(() => !!document.querySelector('#banner [data-act="othersheet"]'));
    await h.page.evaluate(() => document.querySelector('#banner [data-act="othersheet"]')?.click()); await h.page.waitForTimeout(1800);
    const st = await h.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('gl.settings') || '{}'); return { name: s.name || '', dob: s.dob || '', formq: localStorage.getItem('gl.formq') }; });
    check('Use another sheet after another account signed out leaves none of the old person on the phone', had && !st.name && !st.dob && !st.formq, { had, st });
    await h.browser.close();
  }
  {
    const P = F.PROFILES.find(p => p.name === 'friend-3wk');
    const h = await open(Object.assign({}, P.opt, { hash: '#plan/import' })); await h.page.waitForTimeout(500);
    const pbNull = await h.ev('pb == null');
    const r = await h.ev(`(async () => { writePlan = async () => []; const b = document.createElement("button"); b.dataset.act = "impuse"; const d = document.createElement("div"); d.id = "impmsg"; document.body.append(b, d); imp = { plan: ${JSON.stringify(F.OWN_PLAN || null)} }; b.click(); await new Promise(o => setTimeout(o, 500)); return (document.getElementById("impmsg") || {}).textContent || ""; })()`);
    check('import page: Use this plan with no block builder open does not say Could not save', pbNull && !/Could not save/.test(r), { pbNull, r });
    await h.browser.close();
  }
})();
