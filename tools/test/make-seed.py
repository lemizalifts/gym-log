"""Build seed.json for the test harness: the phone cache (gl.cache) of a new block, made from template.json.
The template holds formulas, not values, so this fills the few cells the app needs as values: planned sets per week
(Log D), the Library muscle credits (they point at Program U onward) and the week 1 start date.
Usage: python3 tools/test/make-seed.py   (from the repo root; writes tools/test/seed.json)"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
t = json.load(open(os.path.join(ROOT, "template.json")))
def grid(sh):
    g = {}
    for d in sh["data"]:
        for ri, r in enumerate(d.get("rowData", [])):
            for ci, c in enumerate(r.get("values", [])):
                u = (c or {}).get("userEnteredValue")
                if u: g[(d.get("startRow", 0) + ri, d.get("startColumn", 0) + ci)] = u.get("stringValue", u.get("numberValue", u.get("formulaValue", u.get("boolValue", ""))))
    return g
G = {s["properties"]["title"]: grid(s) for s in t["sheets"]}
def txt(x):
    if isinstance(x, str): return "" if x.startswith("=") else x
    return str(int(x)) if isinstance(x, float) and x == int(x) else str(x)
def rng(tab, r0, r1, ncols):   # rows r0..r1 (1-based), columns A.., as the Sheets API returns them (no trailing blanks)
    out = []
    for r in range(r0 - 1, r1):
        row = [txt(G[tab].get((r, c), "")) for c in range(ncols)]
        while row and row[-1] == "": row.pop()
        out.append(row)
    while out and not out[-1]: out.pop()
    return out
D = {"mach": rng("Machines", 2, 200, 13), "log": rng("Log", 5, 700, 47), "prog": rng("Program", 5, 45, 17), "targets": rng("Targets", 1, 24, 2),
     "daily": rng("Daily", 6, 177, 63), "review": rng("Weekly Review", 7, 31, 68), "lib": rng("Library", 5, 400, 21), "tape": rng("Tape", 5, 200, 8),
     "rvHead": rng("Weekly Review", 3, 6, 68), "at": 0}
P = G["Program"]; plain = {P.get((r, 16)): r for r in range(4, 45) if P.get((r, 16))}
for row in D["lib"]:   # muscle credits: Library B:T = Program U:AM of the same exercise
    if row and row[0] in plain:
        while len(row) < 20: row.append("")
        for k in range(19):
            v = P.get((plain[row[0]], 20 + k), ""); row[1 + k] = "" if v in ("", 0) or isinstance(v, str) else txt(float(v))
for row in D["log"]:   # planned sets: Log D = Program G:K by week pair
    if len(row) > 26 and row[3] == "" and row[26] in plain:
        w = int(row[0] or 0); row[3] = txt(float(P.get((plain[row[26]], 6 + min(4, (max(1, w) - 1) // 2)), 3)))
for r in D["targets"]:
    if r and r[0].startswith("Week 1 start"): r[1] = "2026-12-14"
json.dump(D, open(os.path.join(ROOT, "tools", "test", "seed.json"), "w"))
print(len(D["log"]), "log rows,", len(D["lib"]), "library rows -> tools/test/seed.json")
