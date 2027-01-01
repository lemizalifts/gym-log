"""Bring template.json (a blank copy of the owner's sheet for trial users) up to date from two spreadsheets.get dumps:
   values.json  fields: sheets.properties.title, sheets.data.startRow, sheets.data.startColumn, sheets.data.rowData.values.userEnteredValue
   formats.json fields: sheets.properties.title, sheets.data.startRow, sheets.data.startColumn, sheets.data.rowData.values.userEnteredFormat.numberFormat
template.json is public. So only formulas and number formats come from the sheet, and only for cells that template.json fills. All the
rest stays as it is, also typed values (labels, starter plan), because the app writes the owner's own text into such cells too.
Lists on stderr each new formula and number format, and each tab that the sheet does not have: read the list before you commit,
because a formula or a format can hold the owner's text. Change a typed value, or add or remove a cell, by hand.
Usage: python3 tools/make-template.py values.json formats.json > /tmp/template.json && mv /tmp/template.json template.json   (not straight into it: the script reads it)"""
import json, os, sys
def load(p):
    j = json.load(open(p)); return j.get("content", j)
def cells(sh):
    for d in sh.get("data", []):
        for r, row in enumerate(d.get("rowData", []), d.get("startRow", 0) + 1):
            for c, cell in enumerate(row.get("values", []), d.get("startColumn", 0) + 1): yield (r, c), cell
def say(*a): print(*a, file=sys.stderr)
V, F = ({s["properties"]["title"]: dict(cells(s)) for s in load(p)["sheets"]} for p in sys.argv[1:3])
# the template's own formula: carbohydrate grams stay blank until there is a calorie target (not negative)
KEEP = {("Targets", 20, 2)}
T = load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "template.json"))
for sh in T["sheets"]:
    t = sh["properties"]["title"]
    if t not in V: say(f"{t}: not in the sheet, so it stays as it is")
    for (r, c), cell in cells(sh):
        new = V.get(t, {}).get((r, c), {}).get("userEnteredValue", {}).get("formulaValue")
        if new and "userEnteredValue" in cell and (t, r, c) not in KEEP and new != cell["userEnteredValue"].get("formulaValue"):
            cell["userEnteredValue"] = {"formulaValue": new}; say(f"{t} row {r} column {c}: {new}")
        # empty input cells too (times and dates that are typed later)
        nf = F.get(t, {}).get((r, c), {}).get("userEnteredFormat", {}).get("numberFormat")
        if nf and cell and nf != cell.get("userEnteredFormat", {}).get("numberFormat"):
            cell["userEnteredFormat"] = {"numberFormat": nf}; say(f"{t} row {r} column {c}: number format {nf}")
json.dump(T, sys.stdout, separators=(",", ":"))
