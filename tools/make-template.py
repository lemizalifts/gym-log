"""Build template.json (a blank copy of the owner's sheet for trial users) from two spreadsheets.get dumps:
   values.json  fields: sheets.properties.title, sheets.properties.gridProperties, sheets.data.startRow, sheets.data.startColumn, sheets.data.rowData.values.userEnteredValue
   formats.json fields: sheets.properties.title, sheets.data.startRow, sheets.data.startColumn, sheets.data.rowData.values.userEnteredFormat.numberFormat
Keeps every formula, labels and the starter plan; clears the owner's own entries (CLEAR below).
Usage: python3 tools/make-template.py values.json formats.json > template.json"""
import json, sys
def load(p):
    j = json.load(open(p)); return j.get("content", j)
V, Fm = load(sys.argv[1]), load(sys.argv[2])
def grid(sh):
    g = {}
    for d in sh.get("data", []):
        sr, sc = d.get("startRow", 0), d.get("startColumn", 0)
        for ri, r in enumerate(d.get("rowData", [])):
            for ci, c in enumerate(r.get("values", [])):
                if c: g[(sr + ri, sc + ci)] = c
    return g
def ci(a):
    n = 0
    for ch in a: n = n * 26 + ord(ch) - 64
    return n - 1
def cols(*spans):
    out = set()
    for s in spans:
        a, b = (s.split(":") + [s])[:2]; out |= set(range(ci(a), ci(b) + 1))
    return out
# tab -> (first data row, 1-based; columns whose typed values are the owner's own data). None = clear every typed value from that row.
CLEAR = {
    "Log": (5, cols("H:T", "AD:AS")),
    "Daily": (6, cols("G:BK")),
    "Program": (5, cols("P")),
    "Tape": (5, cols("B", "D:F")),
    "Machines": (2, None),
    "Feedback": (2, None),
}
# single cells holding the owner's own numbers (row, column, 1-based): start bodyweight and its source note, his calorie
# targets and their note (maintenance range, Whoop average). Privacy audit 22 Dec; test cases/template-privacy.js.
CLEAR_CELLS = {"Targets": {(6, 2), (6, 4), (7, 2), (7, 4), (8, 2)}}
# formulas changed for a blank sheet: carbohydrate grams stay blank until there is a calorie target (not negative)
SET_FORMULA = {"Targets": {(20, 2): '=IF(B8="","",ROUND((B8-B18*4-B19*9)/4,0))'}}
fmts = {s["properties"]["title"]: grid(s) for s in Fm["sheets"]}
out = []
for sh in V["sheets"]:
    t, gp = sh["properties"]["title"], dict(sh["properties"].get("gridProperties", {}))
    g, fg = grid(sh), fmts.get(t, {})
    first, cc = CLEAR.get(t, (10**9, set()))
    rows = {}
    for (r, c), cell in g.items():
        v = cell.get("userEnteredValue")
        if not v: continue
        if "formulaValue" not in v and r + 1 >= first and (cc is None or c in cc): continue
        if (r + 1, c + 1) in CLEAR_CELLS.get(t, set()): continue
        if (r + 1, c + 1) in SET_FORMULA.get(t, {}): v = {"formulaValue": SET_FORMULA[t][(r + 1, c + 1)]}
        nf = fg.get((r, c), {}).get("userEnteredFormat", {}).get("numberFormat")
        x = {"userEnteredValue": v}
        if nf: x["userEnteredFormat"] = {"numberFormat": nf}
        rows.setdefault(r, {})[c] = x
    # number formats on empty input cells matter too (times, dates typed later)
    for (r, c), cell in fg.items():
        nf = cell.get("userEnteredFormat", {}).get("numberFormat")
        if nf and c not in rows.get(r, {}): rows.setdefault(r, {})[c] = {"userEnteredFormat": {"numberFormat": nf}}
    data = []
    for r in sorted(rows):
        rc = rows[r]; c0 = min(rc); vals = [rc.get(c, {}) for c in range(c0, max(rc) + 1)]
        data.append({"startRow": r, "startColumn": c0, "rowData": [{"values": vals}]})
    gp = {k: gp[k] for k in ("rowCount", "columnCount", "frozenRowCount", "frozenColumnCount") if k in gp}
    out.append({"properties": {"title": t, "gridProperties": gp}, "data": data})
json.dump({"sheets": out}, sys.stdout, separators=(",", ":"))
