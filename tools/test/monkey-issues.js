/* Nightly monkey job: one GitHub issue per new failure signature (area + kind + first line), label "monkey".
   Skips a signature when an issue with that title already exists (open or closed: a closed one means fixed or answered;
   when it comes back, the run still fails and the trace is in the run's artifact).
   Run: node tools/test/monkey-issues.js <folder>   (needs GH_TOKEN, GITHUB_REPOSITORY, RUN_URL; DRY=1 prints only) */
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const dir = process.argv[2] || "/tmp/monkey", { GH_TOKEN, GITHUB_REPOSITORY: R, RUN_URL = "", DRY } = process.env;
const FAIL = (process.env.FAIL_ON || "pageerror,freeze,reloadloss,device2,stuck,dupappend,storage,badwrite,sheetformula,queuestuck,leak,cutoff").split(",");
if (!fs.existsSync(dir)) { console.log("no monkey results (the run job was cancelled or uploaded nothing)"); process.exit(0); }
const runs = fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const clean = s => String(s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");   // hostile text: control, zero-width and direction marks
const sig = (r, f) => `monkey: ${r.area || "all"} ${f.kind}: ${clean(f.detail.split(" | ")[0].split(": row ")[0]).replace(/\d+(\.\d+)?/g, "#").replace(/\s+/g, " ").slice(0, 90).trim()}`;
const MAX = 10;   // a bad night files at most this many issues; the rest are listed in the run log
const found = new Map();
for (const r of runs) for (const f of r.findings) if (FAIL.includes(f.kind)) { const t = sig(r, f); if (!found.has(t)) found.set(t, { r, f }); }
const have = DRY ? "" : execFileSync("node", [path.join(__dirname, "..", "..", ".github", "actions", "claude", "titles.mjs"), "monkey"], { encoding: "utf8" });
let filed = 0, failed = 0;
(async () => {
  for (const [title, { r, f }] of found) {
    if (have.split("\n").some(l => l.replace(/^#\d+ \w+ /, "") === title)) { console.log("known: " + title); continue; }
    const body = [`Found by the nightly monkey run: ${RUN_URL}`, "", `- area: ${r.area || "all"}, profile: ${r.profile}, screen: ${r.vp.join(" x ")}, seed: ${r.seed}${r.mode ? ", mode: " + r.mode : ""}`,
      "- step " + f.step + " on `" + clean(f.route).replace(/`/g, "") + "`", "", "```", f.detail, "```", "", "Last steps before it:", "```json", JSON.stringify(f.last, null, 1).slice(0, 3000), "```", "",
      "Replay: download the run's monkey artifact, then", "```", `AREA=${r.area || ""} node tools/test/monkey.js --replay <the ${r.seed}-${r.profile}-${r.vp.join("x")} file> ${typeof f.step === "number" ? f.step + 1 : ""}`, "```",
      "A fix needs a check in tools/test/cases that fails before it (tools/test/cases/monkey-finds.js)."].join("\n");
    if (DRY) { console.log("would file: " + title); continue; }
    if (filed >= MAX) { console.log("not filed (over " + MAX + " tonight): " + title); continue; }
    const res = await fetch(`https://api.github.com/repos/${R}/issues`, { method: "POST", headers: { accept: "application/vnd.github+json", authorization: `Bearer ${GH_TOKEN}` }, body: JSON.stringify({ title, body, labels: ["monkey"] }) });
    console.log((res.ok ? "filed: " : "could not file (" + res.status + "): ") + title); if (res.ok) filed++; else failed++;
  }
  if (failed) process.exitCode = 1;   // the test job already fails on a finding; this job fails only when an issue could not be filed
})();
