"""BS101: build SHEET.md, the data dictionary of the training sheet, from template.json plus the columns the app adds.
For every tab the app uses: column letter, header, and whether the column is typed (input), worked out by a formula,
or written by the app. Run from the repo root after template.json or an app column changes: python3 tools/make-dictionary.py"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
t = json.load(open(os.path.join(ROOT, "template.json")))
app = open(os.path.join(ROOT, "app.js"), encoding="utf8").read()
HEAD = {"Log": 4, "Daily": 5, "Library": 4, "Machines": 1, "Program": 4, "Weekly Review": 6, "Targets": 4, "Tape": 4, "Tape Summary": 4, "Stages": 4, "Insights": 4, "Feedback": 1}
ADD = {"Log": {"AT": "Machine variant", "AU": "Set variants (paused, closegrip ...)", "AV": "Done at (first set)"},
       "Daily": {"BL": "Hunger 1-5", "BM": "Day marks (app)", "BN": "Enjoyment (1-5, app)"},
       "Library": {"AH": "Lower back", "AI": "Neck", "AJ": "Hip flexors", "AK": "Shins", "AL": "Calves - soleus"},
       "Weekly Review": {"BQ": "Sets: Lower back", "BR": "Sets: Neck", "BS": "Sets: Hip flexors", "BT": "Sets: Shins", "BU": "Sets: Calves - soleus"}}
NOTE = {"Program": ['Cell A3: the app writes "Plan saved" and the time each time it saves a complete plan, or a plan with another exercise. Another phone then knows that its waiting changes were made for an older plan.', ""]}
EXTRA = [("App settings", 1, [("A", "Setting (app)", "app"), ("B", "Value (JSON)", "app"), ("C", "Changed at", "app"), ("E", "Lowest app layout that may write", "app")]),
         ("Gyms", 1, None), ("Cards", 1, None),
         ("Strength log", 1, [(c, h, "app") for c, h in zip("ABCDEFG", ["Date", "Lift", "Paused", "Max kg", "Felt", "Notes", "Done at"])] + [("H to W", "S1 kg, S1 reps ... S8 kg, S8 reps", "app")])]
def col(i):
    s = ""; i += 1
    while i: i, r = divmod(i - 1, 26); s = chr(65 + r) + s
    return s
def cells(sh):
    g = {}
    for d in sh.get("data", []):
        for ri, r in enumerate(d.get("rowData", [])):
            for ci, c in enumerate(r.get("values", [])):
                u = (c or {}).get("userEnteredValue")
                if u: g[(d.get("startRow", 0) + ri, d.get("startColumn", 0) + ci)] = u
    return g
out = ["# Sheet data dictionary", "", "Built by `tools/make-dictionary.py` from `template.json` and the columns the app adds. Do not edit by hand.", "",
       "Kind: **input** = you or the app type a value; **formula** = worked out in the sheet, do not type over it; **app** = written by the app.", ""]
for sh in t["sheets"]:
    name = sh["properties"]["title"]
    if name not in HEAD: continue
    g, hr = cells(sh), HEAD[name] - 1
    heads = {c: u.get("stringValue") for (r, c), u in g.items() if r == hr and "stringValue" in u}
    for L, v in ADD.get(name, {}).items():
        i = 0
        for ch in L: i = i * 26 + ord(ch) - 64
        heads[i - 1] = v
    out += [f"## {name}", "", f"Header row {HEAD[name]}. Data starts on row {HEAD[name] + 1}.", "", *NOTE.get(name, []), "| Column | Header | Kind |", "|---|---|---|"]
    for c in sorted(heads):
        below = [u for (r, cc), u in g.items() if cc == c and hr < r <= hr + 6]
        kind = "app" if col(c) in ADD.get(name, {}) else "formula" if any("formulaValue" in u for u in below) else "input"
        out.append(f"| {col(c)} | {str(heads[c]).replace('|', '/')} | {kind} |")
    out.append("")
for name, row, cols in EXTRA:
    out += [f"## {name}", "", f"Made by the app. Header row {row}.", ""]
    if cols: out += ["| Column | Header | Kind |", "|---|---|---|"] + [f"| {a} | {b} | {k} |" for a, b, k in cols]
    else:
        m = re.search(r"const HEAD = \[([^\]]*)\]", open(os.path.join(ROOT, "cardmaker.js"), encoding="utf8").read()) if name == "Cards" else re.search(r"const GYM_HEAD = \[([^\]]*)\]", app)
        hs = re.findall(r'"([^"]*)"', m.group(1)) if m else []
        out += ["| Column | Header | Kind |", "|---|---|---|"] + [f"| {col(i)} | {h} | app |" for i, h in enumerate(hs)]
        if name == "Cards": out.append("| U | Seed (row 1): fixes the order of the cards, do not change | app |")
    out.append("")
open(os.path.join(ROOT, "SHEET.md"), "w").write("\n".join(out))
print("SHEET.md:", sum(1 for l in out if l.startswith("| ") and not l.startswith("| Column")), "columns")
