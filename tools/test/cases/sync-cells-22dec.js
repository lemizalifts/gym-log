/* Sync hunt 22 Dec, part 2: a second device with an older copy, and a sign-in that ends in the middle of a plan edit.
   Every check looks at the fake sheet cell by cell (fakesheet.js); two phones = two browsers on one fake sheet. */
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const phone = async (S, hash, o) => { const n = S.reads.length, h = await open(Object.assign({ now: '2026-12-21T09:00:00', hash, token: true, google: S.handler }, o));
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await wait(600); return h; };
const type = (h, k, v) => h.page.evaluate(([k, v]) => { const i = document.querySelectorAll('#tapesheet .tape input')[k]; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-act=tapesave]').click(); }, [k, v]);
const errs = [], end = async (...hs) => { for (const h of hs) { errs.push(...h.errs); await h.browser.close(); } };
const tape = async () => {
  const S = F.make(seed()), [a, b] = await Promise.all([phone(S, '#progress/body'), phone(S, '#progress/body')]);
  await a.ev('openTape()'); await b.ev('openTape()'); await type(a, 0, '101'); await until(() => S.tabs.Tape.rows.some(r => r && r[3] === '101')); await type(b, 1, '102'); await until(() => S.tabs.Tape.rows.some(r => r && r[4] === '102'));
  const row = S.tabs.Tape.rows.find(r => r && r[4] === '102');
  check('SH11: a tape reading from a second phone does not erase the first phone\'s reading', !!row && row[3] === '101', row);
  await a.ev('openTape()'); await type(a, 0, ''); await until(() => S.tabs.Tape.rows.find(r => r && r[4] === '102')[3] === '');
  check('SH11: a reading cleared on purpose is cleared in the sheet, the other one stays', row[3] === '' && row[4] === '102', row); await end(a, b); };
const sets = async () => {
  const S = F.make(seed()), [a, b] = await Promise.all([phone(S, '#me'), phone(S, '#me')]), val = k => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
  await until(() => val('name') !== ''); await wait(1200);
  await a.ev('settings.name = "Zed"; saveSettings()'); await until(() => val('name') === '"Zed"');
  await b.ev('settings.height = "181"; saveSettings()'); await until(() => val('height') === '"181"'); await wait(300);
  check('SH12: a setting saved on a second phone does not put the first phone\'s setting back', val('name') === '"Zed"' && val('height') === '"181"', [val('name'), val('height')]);
  check('SH12: the second phone takes the newer setting in', await b.ev('settings.name') === 'Zed'); await end(a, b); };
const move = h => h.ev('(() => { openPlanEditor(); const u = [0, 1, 2, 3, 4, 5, 6].find(d => !ped.sessions.some(s => s.day === d)); ped.sessions[0].day = u; return u; })()'), save = h => h.page.evaluate(() => document.querySelector('[data-act=pedsave]')?.click());
const plan = async () => {
  const S = F.make(seed()), prog = () => JSON.stringify(S.tabs.Program.rows.map(r => (r || []).slice(0, 4))), first = prog();
  const [a, b] = await Promise.all([phone(S, '#plan/week'), phone(S, '#plan/week')]);
  await move(b); await b.ev('ped.sessions[1].ex.pop(); 1');   // both phones have the editor open
  await move(a); await save(a); await until(() => prog() !== first); await wait(800); const mine = prog();
  await save(b); await until(() => b.ev('!ped || !!ped.err')); await wait(500);
  check('SH14: a plan edit from an older copy does not overwrite the plan saved on the other phone', prog() === mine && /changed after you opened/.test(await b.page.textContent('#pled')));
  await b.page.evaluate(() => document.querySelector('[data-act=pedclose]').click()); await until(async () => JSON.stringify(await b.ev('D.prog.map(r => (r || []).slice(0, 4))')).slice(0, 200) === mine.slice(0, 200));
  await b.ev('openPlanEditor(); ped.sessions[1].ex.pop(); 1'); await save(b); await until(() => prog() !== mine);
  check('SH14: after a look at the new plan the same change saves', prog() !== mine && !(await b.ev('ped && ped.err'))); await end(a, b); };
const auth = async () => {
  const S = F.make(seed()), prog = () => JSON.stringify(S.tabs.Program.rows.map(r => (r || []).slice(0, 4))), first = prog(), h = await phone(S, '#plan/week'), u = await move(h);
  S.mode = 'status:401'; await save(h); await until(() => h.ev('!!ped && !!ped.err'));
  const t = await h.page.textContent('#pled');
  check('SH14: a sign-in that ends during a plan edit says so and gives the sign-in button', /sign-in ran out/.test(t) && !!(await h.page.$('#pled [data-act=reauth]')), t.slice(-120));
  S.mode = 'ok'; await h.page.evaluate(() => { localStorage.setItem('gl.auth', JSON.stringify({ token: 't', exp: 4102444800000 })); location.reload(); }); await wait(2500);
  check('SH14: after the sign-in the editor is open again with the change', await h.ev('ped ? ped.sessions[0].day : "closed"') === u && !(await h.ev('ls.get("gl.pedKeep")')));
  if (await h.page.$('#pled [data-act=pedsave]')) await save(h); await until(() => prog() !== first);
  check('SH14: and one tap on Save plan writes it', prog() !== first); await end(h); };
/* From the code review of the first version. */
const val = (S, k) => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
const setWait = async (name, breakB, fixB) => {   // B changes a setting while it cannot save; A changes another one; B can save again
  const S = F.make(seed()), st = { off: false, slow: 0 }, [a, b] = await Promise.all([phone(S, '#me'), phone(S, '#me', { google: async (rt, u) => { if (st.off) return rt.abort(); if (st.slow && /batchGet/.test(u.pathname)) await wait(st.slow); return S.handler(rt, u); } })]);
  await until(() => val(S, 'name') !== ''); await wait(1200); await breakB(b, st); await b.ev('settings.height = "181"; saveSettings()'); await until(() => b.ev('queue.length > 0'));
  await a.ev('settings.name = "Zed"; saveSettings()'); await until(() => val(S, 'name') === '"Zed"'); await fixB(b, st); await until(() => val(S, 'height') === '"181"'); await wait(300);
  check('SH12: ' + name, val(S, 'name') === '"Zed"' && val(S, 'height') === '"181"', [val(S, 'name'), val(S, 'height')]); await end(a, b); };
const race = async () => {   // the newest choice is made while the settings read is still on its way
  const S = F.make(seed()), st = { slow: 0 }, [a, b] = await Promise.all([phone(S, '#me'), phone(S, '#me', { google: async (rt, u) => { if (st.slow && /batchGet/.test(u.pathname)) await wait(st.slow); return S.handler(rt, u); } })]);
  await wait(1200); await a.ev('settings.name = "Zed"; saveSettings()'); await until(() => val(S, 'name') === '"Zed"');
  st.slow = 1500; await b.ev('settings.height = "181"; saveSettings()'); await wait(2000); await b.ev('settings.name = "Newest"; saveSettings()'); await until(() => val(S, 'name') === '"Newest"'); await wait(500);
  check('SH12: a setting changed during the read keeps the newest value', val(S, 'name') === '"Newest"' && await b.ev('settings.name') === 'Newest', [val(S, 'name'), await b.ev('settings.name')]); await end(a, b); };
const swap = 'openPlanEditor(); [ped.sessions[0].ex[0], ped.sessions[0].ex[1]] = [ped.sessions[0].ex[1], ped.sessions[0].ex[0]]; 1', w1 = S => S.tabs.Log.rows.filter(r => r && +r[0] === 1).slice(0, 2).map(r => [r[2], ...r.slice(7, 10)].join('|')).join(' ; ');
const setLog = h => h.ev('(() => { const x = rows.find(x => x.week === 1); return enqueue([{ range: "Log!H" + x.r + ":J" + x.r, values: [["100", "8", "2"]] }]).then(() => 1); })()');
const logged = async () => {   // the other phone logs the first set of the block while the plan editor is open here
  const S = F.make(seed()), [a, b] = await Promise.all([phone(S, '#train'), phone(S, '#plan/week')]); await b.ev(swap); await setLog(a); const was = w1(S); await save(b); await until(() => b.ev('!ped || !!ped.err')); await wait(500);
  check('SH14: a set logged on the other phone does not move to another lift', w1(S) === was && /A set was logged/.test(await b.page.textContent('#pled')), [was, w1(S)]); await end(a, b); };
const kept = async () => {   // a plan edit kept through a sign-in, a set logged, then Save on the kept edit
  const S = F.make(seed()), h = await phone(S, '#plan/week'); await h.ev(swap); S.mode = 'status:401'; await save(h); await until(() => h.ev('!!ped && !!ped.err')); S.mode = 'ok';
  await h.page.evaluate(() => { localStorage.setItem('gl.auth', JSON.stringify({ token: 't', exp: 4102444800000 })); history.replaceState(null, '', '/#today'); location.reload(); }); await wait(2000);
  await setLog(h); await h.ev('refresh(true).then(() => 1)'); const was = w1(S); await h.page.evaluate(() => { location.hash = '#plan/week'; }); await wait(1000); const open1 = await h.ev('!!ped'); await save(h); await until(() => h.ev('!ped || !!ped.err')); await wait(500);
  check('SH14: a kept plan edit does not move a set logged since', open1 && w1(S) === was && /A set was logged/.test(await h.page.evaluate(() => (document.querySelector('#pled') || {}).textContent || '')), [open1, was, w1(S)]); await end(h); };
const reps = async () => {   // the other phone changed the reps; this one only moves another session's day
  const S = F.make(seed()), [a, b] = await Promise.all([phone(S, '#plan/week'), phone(S, '#plan/week')]), L = () => S.tabs.Log.rows.filter(r => r && /^Pendulum squat/.test(r[2] || '') && +r[0] > 0).map(r => r[4]).join();
  await a.ev('openPlanEdit("D1", D.prog[0][16])'); await a.page.evaluate(() => { document.querySelector('#planedit [data-pk="11"]').value = '4-6'; document.querySelector('[data-act=pesave]').click(); }); await until(() => /4-6/.test(L())); await wait(500); const was = L();
  await b.ev('openPlanEditor(); (() => { const u = [0, 1, 2, 3, 4, 5, 6].find(d => !ped.sessions.some(s => s.day === d)); ped.sessions[1].day = u; })()'); await save(b); await until(() => b.ev('!ped || !!ped.err')); await wait(800);
  check('SH14: a day move here keeps the reps changed on the other phone', L() === was && !(await b.ev('ped && ped.err')), [was, L(), await b.ev('ped && ped.err')]); await end(a, b); };
const text = async () => {   // the phone shows "90.0"; the sheet has a newer reading; only the second box is typed
  const S = F.make(seed()), h = await phone(S, '#progress/body'); await h.ev('openTape()'); await type(h, 0, '90'); await until(() => S.tabs.Tape.rows.some(r => r && r[3] === '90')); const row = S.tabs.Tape.rows.find(r => r && r[3] === '90');
  await h.ev('D.tape.forEach(v => { if (v && v[3] === "90") v[3] = "90.0"; }); openTape()'); row[3] = '91'; await type(h, 1, '95'); await until(() => row[4] === '95');
  check('SH11: "90.0" on the phone counts as 90, so the newer 91 in the sheet stays', row[3] === '91' && row[4] === '95', row); await end(h); };
(async () => { await Promise.all([tape(), sets()]); await Promise.all([plan(), auth()]);
  await Promise.all([setWait('a setting changed with no signal does not put the other phone\'s newer setting back', async (b, st) => { st.off = true; }, async (b, st) => { st.off = false; await b.ev('flush().then(() => 1)'); }), race()]);
  await Promise.all([setWait('nor after an expired sign-in', b => b.ev('ls.del("gl.auth")'), b => b.ev('ls.set("gl.auth", { token: "t", exp: 4102444800000 }); flush().then(() => 1)')), text()]);
  await Promise.all([logged(), kept()]); await reps(); check('no page errors', !errs.length, errs.slice(0, 3)); })();
