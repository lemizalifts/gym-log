/* Runs the smoke test and every file in cases/. Prints one line per file and exits 1 when any check fails.
   Run: node tools/test/all.js            (all files)
        node tools/test/all.js cardio     (only the files whose name holds "cardio") */
const { spawnSync } = require("child_process"), fs = require("fs"), path = require("path");
const want = process.argv[2] || "";
const files = [path.join(__dirname, "smoke.js"), ...fs.readdirSync(path.join(__dirname, "cases")).filter(f => f.endsWith(".js")).sort().map(f => path.join(__dirname, "cases", f))].filter(f => f.includes(want));
let bad = 0;
for (const f of files) {
  const r = spawnSync("node", [f], { encoding: "utf8", timeout: 300000 }), out = (r.stdout || "") + (r.stderr || "");
  const pass = (out.match(/^(PASS|ok)\b/gim) || []).length, fail = (out.match(/^(FAIL|not ok)\b/gim) || []).length, crash = r.status !== 0 && !fail;
  if (fail || crash) { bad++; console.log(out.split("\n").filter(l => /^(FAIL|not ok)\b/i.test(l) || (crash && /Error/.test(l))).slice(0, 8).join("\n")); }
  console.log((fail || crash ? "FAIL " : "pass ") + path.basename(f) + "  " + pass + " passed, " + fail + " failed" + (crash ? ", stopped early" : ""));
}
process.exit(bad ? 1 : 0);
