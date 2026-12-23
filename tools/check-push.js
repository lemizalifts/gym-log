/* Fast check before a push: about a minute or two, no hook to install.
   Run in the repo root: node tools/check-push.js          (compares with origin/main, uncommitted changes included)
     1. a syntax error in any changed .js file;
     2. every test file that takes 2 seconds or less (version lines, workflow pins, layout version, size and so on);
     3. every test file this change adds or edits.
   It does not replace the "test" check: a change that breaks a test it did not touch still shows only there. */
const { execFileSync, spawn, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
process.chdir(path.join(__dirname, ".."));
const git = (...a) => execFileSync("git", ["-c", "core.quotePath=false", ...a], { encoding: "utf8" }).split("\n").filter(Boolean);
try { require.resolve("playwright"); } catch (_) { console.log("FAIL playwright is not installed here. Set NODE_PATH to the folder that holds it (Claude threads: NODE_PATH=/opt/node22/lib/node_modules), or: npm install --no-save playwright@1.63.0"); process.exit(1); }
let base; try { base = git("merge-base", "origin/main", "HEAD")[0]; } catch (_) { console.log("FAIL no origin/main here: run git fetch origin main"); process.exit(1); }
const changed = [...new Set([...git("diff", "--name-only", "--diff-filter=d", base), ...git("ls-files", "--others", "--exclude-standard")])];
const t0 = Date.now(), dir = "tools/test/cases/", CAP = 300;
let bad = 0; const fail = (what, why) => { bad++; console.log("FAIL " + what + (why ? "\n" + why : "")); };
for (const f of changed.filter(f => /\.js$/.test(f))) { const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" }); if (r.status) fail("syntax " + f, r.stderr.split("\n").slice(0, 5).join("\n")); }
let esbuild = true; try { require.resolve("esbuild"); } catch (_) { esbuild = false; }
const all = fs.readdirSync(dir).filter(f => f.endsWith(".js")), times = JSON.parse(fs.readFileSync("tools/test/times-auto.json", "utf8"));
const fast = all.filter(f => times[f] <= 2);
const mine = changed.filter(f => f.startsWith(dir) && f.endsWith(".js")).map(f => path.basename(f));
const skip = esbuild ? [] : ["speed-budget.js", "strip-live.js"];
if (!esbuild) console.log("note: esbuild is not installed, so the size check runs only on GitHub (npm install --no-save esbuild@0.24.0)");
const queue = [...new Set([...mine, ...fast])].filter(f => !skip.includes(f)), n = queue.length;
const run = f => new Promise(res => { let out = ""; const p = spawn(process.execPath, [dir + f]), kill = setTimeout(() => p.kill("SIGKILL"), CAP * 1000);
  p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
  p.on("close", code => { clearTimeout(kill); const l = out.split("\n").filter(x => /^(FAIL|not ok)\b/i.test(x)); if (l.length || code) fail(f, (l.length ? l : out.split("\n").filter(x => /Error/.test(x))).slice(0, 5).join("\n")); res(); }); });
(async () => { await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => { while (queue.length) await run(queue.shift()); }));
  console.log(`${bad ? "FAIL" : "PASS"} before-push check: ${changed.length} changed files, ${n} test files (${mine.length} of them yours), ${bad} failed, ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(bad ? 1 : 0); })();
