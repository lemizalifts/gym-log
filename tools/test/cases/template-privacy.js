// A new person's sheet is built from template.json. It must hold none of the owner's own numbers or notes
// (privacy audit 22 Dec, Reports/Privacy audit 22 Dec/oauth-and-public-repo.md). Before: the Targets tab came with
// the owner's 2,200 kcal targets and a note with his maintenance range, stable weight and Whoop 30-day average.
const fs = require('fs'), path = require('path');
const { check } = require('../lib.js');
const T = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../template.json')));
const cell = (tab, row, col) => {   // 1-based row and column
  const s = T.sheets.find(x => x.properties.title === tab);
  for (const g of s.data) { const r = row - 1 - (g.startRow || 0), c = col - 1 - (g.startColumn || 0);
    if (r >= 0 && r < g.rowData.length && c >= 0) { const v = (g.rowData[r].values || [])[c]; if (v) return v.userEnteredValue || null; } }
  return null;
};
const val = v => v ? Object.values(v)[0] : "";
const targets = JSON.stringify(T.sheets.find(x => x.properties.title === "Targets"));
check("Targets has no owner note (maintenance range, stable weight, Whoop average)", !/1,950|1,800-1,900|30-day average 2,052/.test(targets));
check("the week 1 calorie target is empty", val(cell("Targets", 7, 2)) === "", val(cell("Targets", 7, 2)));
check("the current calorie target is empty", val(cell("Targets", 8, 2)) === "", val(cell("Targets", 8, 2)));
check("the week 1 calorie note is empty", val(cell("Targets", 7, 4)) === "", val(cell("Targets", 7, 4)));
const carb = String(val(cell("Targets", 20, 2)));
check("the carbohydrate target stays blank while no calorie target is set (no negative grams)", /^=IF\(B8="",""/.test(carb), carb);

// tools/make-template.py builds that file from the owner's sheet. The app adds tabs and columns to a sheet as it grows, and they
// must not go out. Before: only the columns to AS (Log) and BK (Daily) were cleared, and each tab that the list did not name was copied.
const os = require('os'), { spawnSync } = require('child_process'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tpl-')), file = (n, o) => { const p = path.join(dir, n); fs.writeFileSync(p, JSON.stringify(o)); return p; };
const row = (startRow, startColumn, ...v) => ({ startRow, startColumn, rowData: [{ values: v.map(x => ({ userEnteredValue: { stringValue: x } })) }] });
const tab = (title, ...data) => ({ properties: { title, gridProperties: { rowCount: 1000, columnCount: 80 } }, data });
const own = { sheets: [tab('Log', row(3, 0, 'Date'), row(9, 26, 'Bench press'), row(9, 7, 'PRIVATE load'), row(3, 45, 'PRIVATE header'), row(9, 45, 'PRIVATE note')), tab('Daily', row(9, 63, 'PRIVATE sleep')), tab('Tape', row(3, 8, 'PRIVATE measure')), tab('Targets', row(9, 5, 'PRIVATE aim')), tab('Gyms', row(0, 0, 'PRIVATE address')), tab('App settings', row(1, 1, 'PRIVATE setting'))] };
// the app writes into cells that the template fills too (a changed plan, a cue, a target): the owner's text must not replace the template's
const formula = (startRow, startColumn, formulaValue) => ({ startRow, startColumn, rowData: [{ values: [{ userEnteredValue: { formulaValue } }] }] });
const format = (startRow, startColumn, pattern) => ({ startRow, startColumn, rowData: [{ values: [{ userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern } } }] }] });
own.sheets.push(tab('Program', row(4, 3, 'PRIVATE lift', 'PRIVATE muscle'), row(4, 14, 'PRIVATE cue')));
own.sheets[0].data.push(row(4, 2, 'PRIVATE day')); own.sheets[3].data.push(row(8, 1, 'PRIVATE protein'), row(8, 3, 'PRIVATE note'), row(11, 1, 'PRIVATE gain'), formula(17, 1, '=NEW(1)'), formula(19, 1, '=OWN(1)'), formula(17, 7, '=PRIVATE_NEW_CELL(1)'), row(18, 1, 'PRIVATE fat'), formula(17, 3, '=NEW(2)'));
// Daily row 4 column 2 is empty in the template, and row 6 columns 18, 26 and 27 hold only a number format
own.sheets[1].data.push(formula(3, 1, '=PRIVATE_EMPTY(1)'), row(5, 17, 'PRIVATE time'), formula(5, 25, '=PRIVATE_TIME(1)'));
const r = spawnSync('python3', [path.join(__dirname, '../../make-template.py'), file('v.json', own), file('f.json', { sheets: [tab('Log', format(9, 2, '0 "knee"'), format(9, 60, '0 "PRIVATE pattern"')), tab('Daily', format(3, 1, '0 "PRIVATE empty"'), format(5, 26, '0 "toe"'))] })], { encoding: 'utf8', maxBuffer: 1 << 28 }); fs.rmSync(dir, { recursive: true, force: true });
const built = r.status === 0 ? JSON.parse(r.stdout) : { sheets: [] };
check("a rebuild keeps the labels and the plan", /"Date"/.test(r.stdout) && /Belt squat/.test(r.stdout), r.stderr);
const cells = f => new Map(f.sheets.flatMap(s => [[s.properties.title, JSON.stringify(s.properties)], ...s.data.flatMap(d => d.rowData[0].values.map((v, i) => [[s.properties.title, d.startRow, d.startColumn + i].join(), JSON.stringify(v)]))])), was = cells(T), now = cells(built);
const other = [...new Set([...was.keys(), ...now.keys()])].filter(k => was.get(k) !== now.get(k)).sort().join(" ");
check("a rebuild changes only the cells with a new formula or number format: no other tab, cell, format or size", other === "Daily,5,26 Log,9,2 Targets,17,1 Targets,17,3", other.slice(0, 300));
check("a rebuild copies nothing that the owner typed, also in new or empty columns", r.status === 0 && !/PRIVATE/.test(r.stdout), r.stdout.match(/PRIVATE \w+/g));
check("a new formula goes out, and the script names it", /=NEW\(1\)/.test(r.stdout) && /^Targets row 18 column 2: =NEW\(1\)$/m.test(r.stderr) && /^Targets row 18 column 4: =NEW\(2\)$/m.test(r.stderr), r.stderr);
check("a number format that is new or changed is named, because it can hold text", /^Log row 10 column 3: number format .*0 "knee"/m.test(r.stderr) && /^Daily row 6 column 27: number format .*0 "toe"/m.test(r.stderr), r.stderr);
check("a tab that the sheet does not have is named", /^Insights: not in the sheet/m.test(r.stderr), r.stderr);
