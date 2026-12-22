/* An Excel file from a friend: Me › Import reads .xlsx on the phone (dates, shared text, the header row below a title),
   and the setup picker lets an Excel file in Google Drive be picked and offers an Upload tab. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
const STUB = fs.readFileSync(path.join(__dirname, 'bs6-picker.js'), 'utf8').match(/const STUB = `([\s\S]*?)`;/)[1]
  .replace("docs: [{ id: window.__pick }]", "docs: [{ id: window.__pick, mimeType: window.__mime, name: 'Plan.numbers' }]");
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
(async () => {
  let h = await open({ now: '2026-12-18T09:00:00', token: true });
  check('Choose file takes an Excel file', await h.ev('/accept="[^"]*\\.xlsx/.test(histRow())'));
  const b64 = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'friend-log.xlsx')).toString('base64');
  const out = JSON.parse(await h.ev(`(async () => { window.__rows = null; await impApiLoad(); __imp('saveHistory = async (rows, src) => { window.__rows = rows; return src + ": " + rows.length + " sets"; }');
    const f = new File([Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))], "friend-log.xlsx", { type: "${XLSX}" });
    await importHistory(f); return JSON.stringify({ rows: window.__rows, msg: histMsg }); })()`));
  const r = out.rows || [];
  check('4 sets read from the Log tab', r.length === 4, out.msg);
  check('Excel dates become real dates (30 Nov, 1 Dec)', r[0] && r[0][0] === '2026-11-30' && r[3][0] === '2026-12-01', r.map(x => x[0]));
  check('exercise, kg, reps and RPE come through', r[0] && r[0][4] === 'Bench Press' && r[0][7] === 80 && r[0][8] === 8 && r[0][9] === 8.5, r[0]);
  check('the source names the tab', r[0] && r[0][2] === 'Excel: Log 2026', r[0] && r[0][2]);
  check('"Make it my plan" can use it', !!(await h.ev('histLast && histLast.rows.length === 4')));
  const b64s = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'friend-log-shared-strings.xlsx')).toString('base64');   // saved by LibreOffice: text in sharedStrings.xml, as Excel saves it
  const r2 = JSON.parse(await h.ev(`(async () => { await importHistory(new File([Uint8Array.from(atob("${b64s}"), c => c.charCodeAt(0))], "b.xlsx")); return JSON.stringify(window.__rows); })()`)) || [];
  check('shared-text Excel file reads the same sets', r2.length === 4 && r2.every((x, k) => x[0] === r[k][0] && x[4] === r[k][4] && x[7] === r[k][7]), r2.map(x => x.slice(0, 9)));
  for (const [f, what] of [['friend-log-x-prefix.xlsx', 'tags with an x: prefix'], ['friend-log-1904.xlsx', 'a workbook that counts dates from 1904 (old Mac Excel)']]) {
    const b = fs.readFileSync(path.join(__dirname, '..', 'fixtures', f)).toString('base64');
    const r3 = JSON.parse(await h.ev(`(async () => { window.__rows = null; await importHistory(new File([Uint8Array.from(atob("${b}"), c => c.charCodeAt(0))], "${f}")); return JSON.stringify(window.__rows); })()`)) || [];
    check(what + ' reads the same sets and dates', r3.length === 4 && r3.every((x, k) => x[0] === r[k][0] && x[4] === r[k][4]), r3.map(x => x.slice(0, 5)));
  }
  const old = await h.ev(`(async () => { await importHistory(new File(["x"], "old.xls")); return histMsg; })()`);
  check('an old .xls asks for .xlsx or CSV', /save it as \.xlsx or CSV/i.test(old), old);
  const bad = await h.ev(`(async () => { await importHistory(new File([new Uint8Array([0x50, 0x4b, 1, 2])], "broken.xlsx")); return histMsg; })()`);
  check('a broken file gives a clear message', /Could not read that file/.test(bad), bad);
  const csv = await h.ev(`(async () => { await importHistory(new File(["Date,Exercise,Weight,Reps\\n2026-12-01,Squat,100,5\\n"], "log.csv")); return window.__rows.length; })()`);
  check('CSV still works', csv === 1, csv);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // setup picker: Excel files are selectable and there is an Upload tab; other pickers stay Google Sheets only
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  await h.page.evaluate(STUB);
  await h.ev('window.__pick = ""; pickSheet([], "", { convert: true })'); await h.page.waitForTimeout(50);
  const pb = await h.page.evaluate(() => ({ sel: window.__pb.sel || '', views: window.__pb.views, mimes: window.__pv.mimes || '', up: !!window.__up }));
  check('setup picker: an .xlsx can be selected', pb.sel.split(',').includes(XLSX) && pb.sel.includes('application/vnd.google-apps.spreadsheet'), pb.sel);
  check('setup picker: the list shows .xlsx files', pb.mimes.split(',').includes(XLSX), pb.mimes);
  check('setup picker: an Upload tab for a file on the device', pb.up && pb.views === 2, pb);
  for (const m of ['application/vnd.ms-excel', 'application/vnd.oasis.opendocument.spreadsheet', 'text/csv', 'text/tab-separated-values', 'application/vnd.ms-excel.sheet.macroEnabled.12'])
    check('setup picker: can select ' + m, pb.sel.split(',').includes(m));
  const num = await h.ev(`(async () => { window.__pick = "n1"; window.__mime = "application/x-iwork-numbers-sffnumbers"; try { await pickSheet([], "", { convert: true }); return "no error"; } catch (e) { return e.message; } })()`);
  check('a type Google cannot convert names the file', /cannot open that file type \(Plan\.numbers\)/.test(num), num);
  await h.ev('window.__up = false; window.__mime = ""; window.__pick = ""; pickSheet([settings.sheetId])'); await h.page.waitForTimeout(50);
  const pb2 = await h.page.evaluate(() => ({ sel: window.__pb.sel, views: window.__pb.views, up: window.__up }));
  check('"Pick my sheet" banner: no Upload tab, no Excel', !pb2.sel && pb2.views === 1 && !pb2.up, pb2);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
