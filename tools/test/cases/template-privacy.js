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
