// Coverage cell C18, 22 Dec: setup with an account that already has a sheet. The real pickSheet()
// runs against a stand-in for Google's file window, and fakesheet.js answers for each file id.
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const TPL = require('../../../template.json').sheets.map(s => s.properties.title);
const until = async (f, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(()=>false)) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const gym = () => { const S = F.make(seed()); for (const n of TPL) if (!S.tabs[n]) S.tabs[n] = { r0: 1, rows: [] }; return S; };
// routes by file id, so an old and a new sheet can exist at once
const drive = (files) => { const X = { files, creates: 0, reqs: [] }; X.handler = (route, u) => { const m = route.request().method();
  if (/sheets\.googleapis/.test(u.hostname)) { const id = (/spreadsheets\/([^/:?]+)/.exec(u.pathname) || [])[1];
    if (!id && m === 'POST') { X.creates++; const S = F.make({ mach: [], log: [], prog: [], targets: [], daily: [], lib: [], tape: [] }); X.files.fresh = S; return route.fulfill({ status: 200, contentType: 'application/json', body: '{"spreadsheetId":"fresh"}' }); }
    if (m !== 'GET') X.reqs.push(id + ' ' + u.pathname.split('/').pop());
    if (!files[id]) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":{"message":"Requested entity was not found."}}' });
    return files[id].handler(route, u); }
  const f = (/files\/([^/]+)$/.exec(u.pathname) || [])[1]; if (f && files[f]) return files[f].handler(route, u); return route.abort(); }; return X; };
const pick = (h, id) => h.page.context().addInitScript(PICK, id).then(() => h.page.evaluate(PICK, id));
const PICK = id => { window.__picks = 0; const chain = () => new Proxy(function () {}, { get: (t, k) => () => chain() });
  class PB { constructor() { return new Proxy(this, { get: (t, k, r) => k === 'setCallback' ? cb => { t.cb = cb; return r; } : k === 'build' ? () => ({ setVisible: () => { window.__picks++; setTimeout(() => t.cb({ action: 'picked', docs: [{ id, mimeType: 'application/vnd.google-apps.spreadsheet' }] }), 400); } }) : () => r }); } }
  class V { constructor() { return new Proxy(this, { get: (t, k, r) => () => r }); } }
  window.google = { picker: { DocsView: V, DocsUploadView: V, PickerBuilder: PB, ViewId: {}, DocsViewMode: {}, Action: { PICKED: 'picked', CANCEL: 'cancel' } } }; };
const snap = S => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(S.tabs).map(([k, t]) => [k, t.rows]))));
const NEW = { now: '2026-12-21T09:00:00', token: true, hash: '#today', settings: { sheetId: '', sheetMode: 'own', ageOk: null }, ls: { 'gl.onboarded': false, 'gl.cache': null } };

const real = () => { const S = gym(); let n = 0; for (const r of S.tabs.Log.rows.slice(1)) { if (n >= 5) break; if (r && r[2] && !r[8]) { while (r.length < 48) r.push(''); r[7]='50'; r[8]='10'; r[9]='2'; n++; } } S.set('Daily', 20, colI('I'), '71.4'); return S; };
const colI = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const USER = { Log: [['A','H'],['H','S'],['AD','AV']], Program: [['A','P']], Daily: [['F','BP']], Targets: [['A','B']], Tape: [['A','Z']], Machines: [['A','N']] };
const lost = (a, b) => { const o = {}; for (const t in USER) { let n = 0; const A = a[t] || [], B = b[t] || []; A.forEach((r, i) => USER[t].forEach(([x, y]) => { for (let c = colI(x); c < colI(y) + 1; c++) if (String((r || [])[c] ?? '') !== '' && String((r || [])[c]) !== String(((B[i] || [])[c]) ?? '') && !String(r[c]).startsWith('=')) n++; })); if (n) o[t] = n; } return o; };
const n = h => h.ev('rows.filter(r => loggedSets(r)).length');
const oldSheet = async () => {
  const S = real(), X = drive({ old: S }), a = snap(S), h = await open(Object.assign({}, NEW, { google: X.handler })); await pick(h, 'old'); await h.page.click('[data-act=usesheet]');
  await until(async () => await n(h) === 5); await h.page.waitForTimeout(2000);
  check('C18: the existing sheet opens with its 5 logged lifts and no second file', X.creates === 0 && await n(h) === 5 && await h.ev('settings.sheetId') === 'old', await n(h));
  check('C18: no typed cell in the existing sheet is changed', !Object.keys(lost(a, snap(S))).length, lost(a, snap(S)));
  const z = snap(S); z.Log.find(r => r && r[8] === '10')[8] = '9'; check('C18: (control) the comparison sees one changed cell', lost(a, z).Log === 1);
  await h.page.reload(); await until(async () => await n(h) === 5); check('C18: the same after a reload', await n(h) === 5); await h.browser.close();
  const h2 = await open(Object.assign({}, NEW, { google: X.handler })); await pick(h2, 'old'); await h2.page.click('[data-act=usesheet]'); await until(async () => await n(h2) === 5);
  check('C18: a second new phone finds the same 5 and changes nothing', await n(h2) === 5 && !Object.keys(lost(a, snap(S))).length); await h2.browser.close(); };
const EXTRA = ['Start Here', 'Insights', 'Tape Summary', 'Feedback'];   // tabs the app does not need to open a sheet
const partSheet = async (drop, o = {}) => {
  const S = real(), all = Object.keys(S.tabs); drop(all).forEach(t => delete S.tabs[t]); if (o.head) S.tabs.Log.rows[0] = o.head; if (o.mode) S.mode = o.mode; const X = drive({ old: S }), a = snap(S), h = await open(Object.assign({}, NEW, { google: X.handler })); await pick(h, 'old');
  await h.page.evaluate(k => { for (let i = 0; i < k; i++) document.querySelector('[data-act=usesheet]')?.click(); }, o.taps || 1); await h.page.waitForTimeout(o.wait || 5000); return { S, X, a, h, text: await h.page.textContent('body') }; };
const extraGone = async drop => {
  const { S, X, a, h } = await partSheet(() => drop, { wait: 500 }), tag = 'C18 (' + drop.length + ' spare tab' + (drop.length > 1 ? 's' : '') + ' deleted): ';
  await until(async () => await n(h) === 5); await h.page.waitForTimeout(2000);
  check(tag + 'the sheet opens with its 5 logged lifts and no new file', await n(h) === 5 && X.creates === 0 && await h.ev('settings.sheetId') === 'old', { lifts: await n(h), newFiles: X.creates });
  check(tag + 'no typed cell is changed and no tab is added', !Object.keys(lost(a, snap(S))).length && drop.every(t => !S.tabs[t]), lost(a, snap(S)));
  await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForSelector('.card[data-i]');
  const ci = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), rr = await h.ev(`rows[${ci}].r`); await logSet(h, ci, 0, 8, 2, 50);
  check(tag + 'a set logged afterwards reaches the old sheet', await until(async () => S.get('Log', rr).slice(7, 10).join() === '50,8,2' && !(await h.ev('queue.length'))), S.get('Log', rr).slice(7, 10));
  await h.page.reload(); await until(async () => await n(h) >= 5); check(tag + 'the same after a reload, with no error banner', await n(h) >= 5 && !/msg bad/.test(await h.page.innerHTML('#banner')));
  check(tag + 'no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); };
const readGone = async () => {
  const { S, X, a, h, text } = await partSheet(() => ['Daily'], { taps: 5 });
  check('C18 (Daily deleted): 5 fast taps make no new file and open no sheet', X.creates === 0 && !await h.ev('settings.sheetId'), { newFiles: X.creates, opened: await h.ev('settings.sheetId') });
  check('C18 (Daily deleted): the screen names the missing tab once', (text.match(/the Daily tab is missing or was renamed/g) || []).length === 1);
  check('C18 (Daily deleted): the next pick may be another file', await h.ev('settings.sheetFrom') === '', await h.ev('settings.sheetFrom'));
  check('C18 (Daily deleted): the sheet is not changed', JSON.stringify(a) === JSON.stringify(snap(S)));
  check('C18 (Daily deleted): the message fits a 320 px phone', await h.page.setViewportSize({ width: 320, height: 640 }).then(() => h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
  await h.page.reload(); await h.page.waitForSelector('[data-act=usesheet]'); await pick(h, 'old');
  check('C18 (Daily deleted): after a reload the pick screen is still there, with no sheet opened', !await h.ev('settings.sheetId') && X.creates === 0);
  S.tabs.Daily = gym().tabs.Daily; await h.page.click('[data-act=usesheet]'); await until(async () => await n(h) === 5);
  check('C18 (Daily deleted): after the tab is back the same sheet opens with its 5 lifts', await n(h) === 5 && X.creates === 0 && await h.ev('settings.sheetId') === 'old'); await h.browser.close(); };
const twoGone = async () => {
  const { X, h, text } = await partSheet(() => ['Tape', 'Machines', 'Stages']);
  check('C18 (3 needed tabs deleted): all are named and no new file is made', /these tabs are missing or were renamed: Machines, Tape, Stages\./.test(text) && X.creates === 0); await h.browser.close(); };
const noSignal = async () => {
  const { S, X, h, text } = await partSheet(() => ['Insights'], { mode: 'offline' });
  check('C18 (no signal): the pick says so, opens no sheet and makes no file', /No signal/.test(text) && !await h.ev('settings.sheetId') && X.creates === 0);
  S.mode = 'ok'; await h.page.click('[data-act=usesheet]'); check('C18 (no signal): the next pick with a signal opens the sheet with its 5 lifts', await until(async () => await n(h) === 5) && X.creates === 0); await h.browser.close(); };
const stagesGone = async () => {
  const { X, h, text } = await partSheet(() => ['Stages']);
  check('C18 (Stages deleted): the tab is named and no new file is made (the set counts in Log are formulas that read it)', /the Stages tab is missing or was renamed/.test(text) && X.creates === 0 && !await h.ev('settings.sheetId')); await h.browser.close(); };
const mostGone = async () => {
  const { X, h, text } = await partSheet(all => all.filter(t => t !== 'Log' && t !== 'Daily' && t !== 'Program'));
  check('C18 (only Log, Daily and Program left): still seen as a Gym Nut sheet, no new file', /This is your Gym Nut sheet/.test(text) && X.creates === 0); await h.browser.close(); };
const foreign = async () => {
  const { X, h, text } = await partSheet(all => all.filter(t => !['Log', 'Program', 'Daily', 'Targets'].includes(t)), { head: ['Date', 'Lift', 'Kg', 'Reps'] });
  check('C18: a person\'s own sheet with tabs called Log, Program, Daily and Targets is not called a Gym Nut sheet and gets a new Gym Nut file', X.creates === 1 && !/This is your Gym Nut sheet/.test(text), X.creates); await h.browser.close(); };
(async () => { const q = [oldSheet, () => extraGone(['Insights']), () => extraGone(EXTRA), readGone, twoGone, stagesGone, mostGone, noSignal, foreign]; const w = async () => { while (q.length) await q.shift()(); }; await Promise.all([w(), w(), w()]); })();
