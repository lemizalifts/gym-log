/* A second phone or PC: "Start a new sheet" offers the Gym Nut sheet that is already in the person's Drive, so nobody ends up
   with two. Before: it always made a second file. The stand-in Google keeps every file that was really made. */
const { open, check, pass } = require('../lib.js');
const NEED = ["Machines", "Log", "Program", "Targets", "Daily", "Weekly Review", "Library", "Tape", "Stages"];
const HEAD = ["Exercise", "Sets", "Reps", "RIR", "Last week", "Load kg", "S1 reps", "S1 RIR"];
const gym = (id, o = {}) => Object.assign({ id, name: 'Gym Nut training log', modifiedTime: '2026-12-22T18:00:00Z', tabs: NEED, filled: true, rows: [["Bench press", "3", "8", "2", "", "80", "8", "2"], ["Row", "3", "10", "2", "", "", "", ""]] }, o);
const start = async (files, o = {}) => {
  const G = { made: 0, lists: [], fail: 0, files };
  const J = (r, body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const h = await open(Object.assign({ fast: true, now: '2026-12-24T09:00:00', hash: '#today', token: true, settings: { sheetId: '', sheetMode: '', sheetReady: undefined }, ls: { 'gl.onboarded': false, 'gl.cache': null },
    google: (r, u) => {
      const m = r.request().method();
      if (u.pathname === '/drive/v3/files' && m === 'GET') { G.lists.push(u.searchParams.get('q')); return G.drive ? J(r, {}, G.drive) : J(r, { files: files.map(({ id, name, modifiedTime, appProperties }) => ({ id, name, modifiedTime, appProperties })) }); }
      if (!/sheets\.googleapis/.test(u.hostname)) return r.abort();
      if (G.fail) return J(r, { error: { message: 'Backend Error' } }, G.fail);
      if (m === 'POST' && /spreadsheets$/.test(u.pathname)) { G.made++; return J(r, { spreadsheetId: 'made' + G.made }); }
      if (m !== 'GET') return J(r, { replies: [] });
      const f = files.find(x => u.pathname.includes('/' + x.id));
      if (!f) return J(r, { valueRanges: [] });
      if (f.status) return J(r, { error: { message: 'Backend Error' } }, f.status);
      if (/values:batchGet/.test(u.pathname)) { const rs = u.searchParams.getAll('ranges');
        if (rs.some(x => !f.tabs.includes(x.split('!')[0].replace(/'/g, '')))) return J(r, { error: { message: 'Unable to parse range' } }, 400);
        return J(r, { valueRanges: rs.map(x => ({ range: x, values: /^Log!C4/.test(x) ? [f.head || HEAD, ...f.rows] : x === 'Machines!A1' && f.filled ? [['Exercise']] : [] })) }); }
      return J(r, { sheets: f.tabs.map((title, i) => ({ properties: { title, sheetId: i + 1 } })) });
    } }, o));
  await h.page.waitForSelector('[data-act=newsheet]', { timeout: 8000 });
  h.G = G; h.tap = async (sel, ms = 1200) => { await h.page.evaluate(s => document.querySelector(s).click(), sel); await pass(h, ms); };
  h.text = () => h.page.evaluate(() => (document.querySelector('.splash') || {}).innerText || '');
  h.set = () => h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.settings') || '{}'));
  return h;
};
const NEW = '[data-act=newsheet]', HAS = '[data-act=hassheet]';
(async () => {
  // 1. one sheet in Drive: it is offered, and opening it makes no file
  let h = await start([gym('SHEETA')]); await h.tap(NEW);
  let t = await h.text();
  check('the sheet they have is offered, with its last change and its lifts', /already have a sheet/i.test(t) && /22 Dec, 1 lift logged/.test(t), t);
  check('no second file is made', h.G.made === 0, h.G.made);
  check('only their own files are asked for, not a sheet shared by a lifter', /'me' in owners/.test(h.G.lists[0]), h.G.lists[0]);
  if (await h.page.$(HAS)) { await h.page.evaluate(s => { for (let i = 0; i < 5; i++) document.querySelector(s).click(); }, HAS); await pass(h, 2500); }
  let st = await h.set();
  check('Open my sheet uses that sheet and makes no file', st.sheetId === 'SHEETA' && st.sheetReady === true && h.G.made === 0, { id: st.sheetId, made: h.G.made });
  check('a friend on a second phone is not taken for the owner', st.sheetMode === 'own', st.sheetMode);
  check('no errors (1)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 2. the owner's sheet keeps the owner's mode
  h = await start([]); const own = await h.ev('CFG.sheetId'); h.G.files.push(gym(own)); await h.tap(NEW, 0); await h.page.waitForSelector(HAS, { timeout: 15000 }); await pass(h, 1200); await h.tap(HAS, 2500);
  for (let i = 0; i < 60 && !(st = await h.set()).sheetMode; i++) await pass(h, 250);   // slow machine: the sheet opens after more than 2.5 s
  check("the owner's own sheet opens as the owner's", st.sheetId === own && st.sheetMode === 'linked', { mode: st.sheetMode }); await h.browser.close();
  h = await start([gym('SHEETA')]); await h.ev('setupSheet("SHEETA")'); await h.page.reload(); await pass(h, 800);
  st = await h.set(); check("Pick my sheet on a friend's second phone: a friend, not the owner", st.sheetId === 'SHEETA' && st.sheetMode === 'own', { mode: st.sheetMode }); await h.browser.close();
  // 3. they still want a new one: one new file
  h = await start([gym('SHEETA'), gym('SHEETB', { rows: [] })]); await h.tap(NEW); t = await h.text();
  check('two sheets: both are offered', /2 Gym Nut sheets/.test(t) && await h.page.$$eval(HAS, x => x.length) === 2, t);
  await h.tap(NEW, 2500); st = await h.set();
  check('Start a new sheet on that page makes one new file', h.G.made === 1 && st.sheetId === 'made1', { made: h.G.made, id: st.sheetId }); await h.browser.close();
  // 4. files that are not a usable Gym Nut sheet are not offered
  h = await start([gym('PLAIN', { tabs: ['Log', 'Sheet1'], head: ['Date', 'Lift'] }), gym('HALF', { filled: false }), gym('BAK', { appProperties: { gn: 'backup' } })]); await h.tap(NEW, 2500);
  check('a plain sheet, a half-made sheet and a weekly backup copy are not offered: a new file, as before', h.G.made === 1, h.G.made); await h.browser.close();
  // 4b. a restored backup (bakUse) is the sheet in use, so it is offered; the dated copy it came from and a next-block file are not
  h = await start([gym('RESTORED', { name: 'Gym Nut training log (from the backup of 2026-12-18)', appProperties: { gn: 'log', src: '' } }), gym('BAK', { name: 'Gym Nut backup 2026-12-18', appProperties: { gn: 'backup', src: 'OLD', day: '2026-12-18' } }), gym('NEXT', { name: 'Next block', tabs: ['Next block'], head: [] })]);
  await h.tap(NEW); const ids = await h.page.$$eval(HAS, x => x.map(e => e.dataset.id).join()); check('only the restored sheet is offered, by its own name', ids === 'RESTORED' && /from the backup of 2026-12-18/.test(await h.text()), ids); await h.browser.close();
  // 5. a new person
  h = await start([]); await h.tap(NEW, 2500); check('nothing in Drive: a new sheet with no extra tap', h.G.made === 1, h.G.made); await h.browser.close();
  h = await start([gym('SHEETA')]); h.G.drive = 403; await h.tap(NEW, 2500); t = await h.text();
  check('Drive refuses the list: no new file, it says so, and they can go on without the check', h.G.made === 0 && /could not check/i.test(t) && !!await h.page.$(NEW + '[data-sure]'), { made: h.G.made, t }); await h.tap(NEW + '[data-sure]', 2500); check('without the check: one new file', h.G.made === 1, h.G.made); await h.browser.close();
  h = await start([gym('SHEETA', { status: 403 })]); await h.tap(NEW, 2500); check('Google refuses to read the sheet: no new file', h.G.made === 0 && /could not check/i.test(await h.text()), h.G.made); await h.browser.close();
  // 6. Google does not answer for the sheet: no second file, and the person can try again
  h = await start([gym('SHEETA')]); h.G.fail = 503; await h.tap(NEW, 2000); t = await h.text();
  check('no answer for the sheet: no new file, it says so', h.G.made === 0 && /could not check/i.test(t) && !!await h.page.$(NEW), t.slice(0, 500));
  check('they can still start a new sheet without the check', !!await h.page.$(NEW + '[data-sure]'));
  h.G.fail = 0; await h.tap(NEW); check('the next tap offers the sheet', !!await h.page.$(HAS)); check('no errors (6)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 7. Drive does not answer, or the sign-in ran out: no second file, before or after the new sign-in
  h = await start([gym('SHEETA')]); h.G.drive = 500; await h.tap(NEW, 2000); check('Drive does not answer: no new file', h.G.made === 0, h.G.made); await h.browser.close();
  h = await start([gym('SHEETA')]); await h.ev('signIn = () => { window.__asked = true; }; ls.set(AUTH, { token: "t", exp: 1 })'); await h.tap(NEW);
  const asked = await h.page.evaluate(() => !!window.__asked); await h.ev('ls.set(AUTH, { token: "t", exp: 4102444800000 }); showSheetSetup()'); await h.tap(NEW);
  check('the sign-in ran out: sign in, tap again, and the sheet is offered', asked && !!await h.page.$(HAS) && h.G.made === 0, { asked, made: h.G.made }); await h.browser.close();
  // 8. a tab was deleted: the sheet is offered, and opening it names the tab (setupSheet), with no new file
  for (const gone of ['Tape', 'Machines']) { h = await start([gym('SHEETA', { tabs: NEED.filter(t => t !== gone) })]); await h.tap(NEW); if (await h.page.$(HAS)) await h.tap(HAS); t = await h.text();
    check(`the ${gone} tab was deleted: the app names it and makes no file`, t.includes(`the ${gone} tab is missing`) && h.G.made === 0, { made: h.G.made, t: t.slice(-300) }); await h.browser.close(); }
  // 9. one sheet answers, another does not: offer the one that does
  h = await start([gym('SHEETA'), gym('SHEETB', { status: 503 })]); await h.tap(NEW); check('one of two sheets does not answer: the other is offered', await h.page.$$eval(HAS, x => x.length) === 1); await h.browser.close();
  // 10. the owner's "see it as a new user" never offers real data
  h = await start([gym('SHEETA')], { ls: { 'gl.onboarded': false, 'gl.cache': null, 'gl.preview': { at: 1 } } }); await h.tap(NEW, 2000); check('new-user preview: no real sheet is offered', !await h.page.$(HAS)); await h.browser.close();
  // 11. fast taps at one place: the page that comes up has another button there, and it must not take them
  for (const [vp, n] of [[[430, 932], 2], [[1440, 900], 3], [[390, 844], 3], [[390, 844], 1]]) for (const gap of [200, 500]) {
    h = await start(['A', 'B', 'C'].slice(0, n).map(x => gym('SHEET' + x)), { vp }); await h.page.locator(NEW).scrollIntoViewIfNeeded(); const b = await h.page.locator(NEW).boundingBox();
    for (let i = 0; i < 6; i++) { await h.page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await h.page.waitForTimeout(gap); }
    await pass(h, 1000); st = await h.set();
    check(`6 fast taps, ${gap} ms apart, ${n} sheet(s), ${vp[0]} wide: the offer stays, nothing opens`, h.G.made === 0 && !st.sheetId && await h.page.$$eval(HAS, x => x.length) === n, { made: h.G.made, id: st.sheetId });
    if (gap === 200) { await h.page.locator(HAS).first().click(); await pass(h, 1500); st = await h.set(); check('one calm tap then opens the sheet', st.sheetId === 'SHEETA', st.sheetId); }
    await h.browser.close(); }
  h = await start([gym('SHEETA')], { vp: [430, 932] }); h.G.drive = 500; const p = await h.page.locator(NEW).boundingBox();
  for (let i = 0; i < 8; i++) { await h.page.mouse.click(p.x + p.width / 2, p.y + p.height / 2); await h.page.waitForTimeout(200); }
  await pass(h, 1000); check('fast taps while Drive does not answer: no new file', h.G.made === 0, h.G.made); await h.browser.close();
  // 12. their sheet is older than 24 other files
  h = await start([...Array.from({ length: 24 }, (_, i) => gym('OTHER' + i, { head: ['Date', 'Lift'] })), gym('SHEETA')]); await h.tap(NEW, 2500); check('24 newer files that are not Gym Nut sheets: theirs is still offered', await h.page.$$eval(HAS, x => x.map(e => e.dataset.id).join()) === 'SHEETA' && h.G.made === 0, h.G.made); await h.browser.close();
  // 13. Drive never answers: the wait ends, with a way on
  h = await start([gym('SHEETA')]); await h.page.context().route(/drive\/v3\/files/, () => {}); await h.page.click(NEW); await h.page.waitForTimeout(300); await h.page.clock.runFor(21200); await h.page.waitForTimeout(100); check('Drive never answers: after 20 s it says so and gives the buttons back', /could not check/i.test(await h.text()) && h.G.made === 0 && !!await h.page.$(NEW + '[data-sure]'), await h.text()); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
