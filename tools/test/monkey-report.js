/* Groups the findings of every monkey run in /tmp/monkey (MONKEY_OUT) by kind and message, with the runs that hit each one.
   Run: node tools/test/monkey-report.js [folder]   Replay one: node tools/test/monkey.js --replay <file> [step + 1] */
const fs = require("fs"), path = require("path");
const dir = process.argv[2] || process.env.MONKEY_OUT || "/tmp/monkey";
const runs = fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => Object.assign(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), { file: f }));
const groups = new Map();
for (const r of runs) for (const f of r.findings) {
  const key = f.kind + " | " + f.detail.replace(/\d+(\.\d+)?/g, "#").replace(/https?:\S+/g, "").slice(0, 110);
  if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ file: r.file, step: f.step, route: f.route, area: r.area || "" });
}
const steps = runs.reduce((a, r) => a + r.steps.length, 0);
console.log(`${runs.length} runs, ${steps} steps, ${groups.size} different findings\n`);
[...groups.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([k, v]) => {
  console.log(`${v.length}x  ${k}`); v.slice(0, 3).forEach(x => console.log(`      ${x.file} step ${x.step} ${x.route} ${x.area}`)); });
const areas = {}; runs.forEach(r => { const a = r.area || "(all)"; areas[a] = areas[a] || { runs: 0, steps: 0, findings: 0, audit: [] }; areas[a].runs++; areas[a].steps += r.steps.length; areas[a].findings += r.findings.length; if (r.audit) areas[a].audit.push(r.audit.device2 || ""); });
console.log("\nBy area:"); for (const a in areas) console.log(`  ${a}: ${areas[a].runs} runs, ${areas[a].steps} steps, ${areas[a].findings} findings, second phone: ${[...new Set(areas[a].audit)].join("; ")}`);
