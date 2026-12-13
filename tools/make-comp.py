"""Build comp.js (competition levels) from the project file
   "Competition Levels/Competition levels - cut-offs for app build.csv".
Usage: python3 tools/make-comp.py <csv> > comp.js
Each ladder: [class label, top bodyweight in kg (null = open / plus class), [kg for levels 1-10], [1 = estimate, 0 = from results]]."""
import csv, json, re, sys
rows = list(csv.DictReader(open(sys.argv[1], newline="")))
L = {}
for r in rows:
    k = (r["sport"], r["lift"], r["sex"], r["wclass"])
    L.setdefault(k, {})[int(r["level"])] = (float(r["kg"]), r["estimate"] == "True")
def top(c):
    if c in ("open",) or "+" in c: return None
    return float(re.sub(r"[^0-9.]", "", c))
out = {}
for (sport, lift, sex, c), lv in L.items():
    assert sorted(lv) == list(range(1, 11)), (sport, lift, sex, c)
    kg = [lv[i][0] for i in range(1, 11)]
    assert all(b >= a for a, b in zip(kg, kg[1:])), (sport, lift, sex, c, kg)
    key = lift if sport != "weightlifting" or lift != "total" else "wl_total"
    if sport == "powerlifting" and lift == "total": key = "pl_total"
    d = out.setdefault(key, {"sport": sport, "M": [], "F": []})
    d[sex].append([c, top(c), [round(x, 1) for x in kg], [1 if lv[i][1] else 0 for i in range(1, 11)]])
for d in out.values():
    for s in ("M", "F"): d[s].sort(key=lambda x: 1e9 if x[1] is None else x[1])
print("/* Gym Nut competition levels (own data, 13 Dec 2026). Powerlifting from open meet results; weightlifting and strongman")
print("   partly our own estimates (flag 1). Built by tools/make-comp.py from the project file")
print('   "Competition levels - cut-offs for app build.csv". Levels: 1 Personal .. 10 All-Time. */')
print("window.GN_COMP = " + json.dumps(out, separators=(",", ":")) + ";")
