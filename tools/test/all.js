/* Runs the smoke test and every file in cases/. Prints one line per file and exits 1 when any check fails.
   Run: node tools/test/all.js            (all files)
        node tools/test/all.js cardio gym (only the files whose name holds one of these words)
   Speed: files run JOBS at a time (default: one per CPU core). SHARD=k/n runs only share k of n (1-based), so CI can
   split the suite over several machines. Files in SOLO run first and alone, because they measure time. */
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const want = process.argv.slice(2);
const SOLO = ["speed-budget.js"];
const all = [path.join(__dirname, "smoke.js"), ...fs.readdirSync(path.join(__dirname, "cases")).filter(f => f.endsWith(".js")).sort().map(f => path.join(__dirname, "cases", f))].filter(f => !want.length || want.some(w => f.includes(w)));
// Shards: deal files out by their last known run time (tools/test/times.json), longest first, to the share with the least time.
const [k, n] = (process.env.SHARD || "1/1").split("/").map(Number);
// times-auto.json is newer: Deploy writes it from the last green run (times-auto.sh). Do not edit it by hand.
let times = {}; for (const f of ["times.json", "times-auto.json"]) try { Object.assign(times, JSON.parse(fs.readFileSync(path.join(__dirname, f), "utf8"))); } catch (_) {}
const est = f => +times[path.basename(f)] || 20;
const load = Array(n).fill(0), mine = [];
[...all].sort((a, b) => est(b) - est(a) || a.localeCompare(b)).forEach(f => { const i = load.indexOf(Math.min(...load)); load[i] += est(f); if (i === k - 1) mine.push(f); });
const files = all.filter(f => mine.includes(f));
const JOBS = Math.max(1, +process.env.JOBS || os.cpus().length);
// CI installs esbuild; without it speed-budget.js and strip-live.js fail on the unstripped app.js (a false alarm).
try { require.resolve("esbuild"); } catch (_) { if (files.some(f => /speed-budget|strip-live/.test(f))) console.log("note: esbuild is not installed, so speed-budget.js and strip-live.js fail here but not in CI. Fix: npm install --no-save --no-package-lock esbuild@0.24.0"); }
let bad = 0; const took = {};
const run = f => new Promise(res => {
  const t0 = Date.now(); let out = ""; const p = spawn("node", [f]);
  const kill = setTimeout(() => p.kill("SIGKILL"), 300000);
  p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
  p.on("close", code => {
    clearTimeout(kill); took[path.basename(f)] = Math.round((Date.now() - t0) / 1000);
    const pass = (out.match(/^(PASS|ok)\b/gim) || []).length, fail = (out.match(/^(FAIL|not ok)\b/gim) || []).length, crash = code !== 0 && !fail;
    if (fail || crash) { bad++; console.log(out.split("\n").filter(l => crash ? l.trim() && !/^(PASS|ok)\b/i.test(l) : /^(FAIL|not ok)\b/i.test(l)).slice(crash ? -20 : 0, crash ? undefined : 8).join("\n")); }
    console.log((fail || crash ? "FAIL " : "pass ") + path.basename(f) + "  " + pass + " passed, " + fail + " failed" + (crash ? ", stopped early" : "") + "  (" + took[path.basename(f)] + " s)");
    res();
  });
});
(async () => {
  const t0 = Date.now(), solo = files.filter(f => SOLO.includes(path.basename(f))), rest = files.filter(f => !solo.includes(f));
  for (const f of solo) await run(f);
  // Longest first, so the slow files do not start last.
  const queue = rest.sort((a, b) => est(b) - est(a));
  await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, async () => { while (queue.length) await run(queue.shift()); }));
  console.log(`${files.length} files${n > 1 ? ` (share ${k} of ${n})` : ""}, ${JOBS} at a time, ${Math.round((Date.now() - t0) / 1000)} s`);
  if (process.env.TIMES_OUT) fs.writeFileSync(process.env.TIMES_OUT, JSON.stringify(took, null, 1));
  process.exit(bad ? 1 : 0);
})();
