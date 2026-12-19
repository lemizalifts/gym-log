"""Build exev.json (research per exercise, 1.226.0) from the Equipment and Exercises Encyclopedia.
Usage: python3 tools/exev-build.py <exercises.csv> > exev.json
{"r": rows [profile L/M/S, grade, number of PubMed papers, reasoning], "i": lower-case name or alias -> row index}."""
import csv, json, sys
rows, idx = [], {}
for x in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    pm = len([p for p in x["pmids"].replace(",", ";").split(";") if p.strip()])
    rows.append([x["profile"].strip(), x["grade"].strip(), pm, x["reasoning"].strip()])
    for n in [x["name"]] + [a for a in x["aliases"].split(";") if a.strip()]:
        idx.setdefault(n.strip().lower(), len(rows) - 1)
json.dump({"r": rows, "i": idx}, sys.stdout, ensure_ascii=False, separators=(",", ":"))
