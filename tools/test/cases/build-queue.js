/* The API build job stopped on 26 Dec with three dead branches: their issues were closed, but they still counted as builds that wait.
   Runs the real "Next item" step with a fake gh and git. Run: node tools/test/cases/build-queue.js */
const { spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const { check } = require("../lib.js");
const yml = fs.readFileSync(path.join(__dirname, "../../../.github/workflows/claude-build.yml"), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "queue-"));
const step = (yml.match(/id: pick\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/) || ["", "exit 9"])[1].replace(/^ {10}/gm, "").replaceAll("/tmp/", tmp + "/");
fs.writeFileSync(path.join(tmp, "git"), "#!/bin/sh\necho abc\n", { mode: 0o755 });
fs.writeFileSync(path.join(tmp, "gh"), `#!${process.execPath}
const S = JSON.parse(process.env.STATE), u = process.argv[3], has = (o, n) => Object.hasOwn(o, n); let m;
if (/matching-refs/.test(u)) console.log(Object.keys(S.b).map(n => "claude/build-" + n).join("\\n"));
else if (m = /pulls.*build-(\\d+)$/.exec(u)) { if (S.b[m[1]]) console.log("claude/build-" + m[1] + "\\t" + S.b[m[1]]); }
else if (/issues\\?/.test(u)) console.log(S.q.join("\\n"));
else if (m = /issues\\/(\\d+)$/.exec(u)) { if (process.argv.includes(".state")) { if (S.down) process.exit(1); console.log(S.closed.includes(+m[1]) ? "closed" : "open"); } else console.log("# item"); }
`, { mode: 0o755 });
const run = S => { const out = path.join(tmp, "out"); fs.writeFileSync(out, "");
  const r = spawnSync("bash", ["-c", step], { cwd: tmp, encoding: "utf8", env: { ...process.env, PATH: tmp + ":" + process.env.PATH, R: "x/y", STATE: JSON.stringify({ closed: [], q: [50], ...S }), GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: "/dev/null" } });
  return r.status ? "stop " + r.status : (/^n=(\d+)/m.exec(fs.readFileSync(out, "utf8")) || [0, "none"])[1]; };
// b = build branches: "open" or "closed" is the state of their pull request, "" means none yet
const wait = (n, v) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, v]));
check("nothing waits: the oldest item starts", run({ b: {} }) === "50");
check("7 waiting builds: one more starts; 8: nothing starts", run({ b: wait(7, "") }) === "50" && run({ b: wait(8, "") }) === "none");
check("open pull requests wait too", run({ b: { ...wait(5, ""), 11: "open", 12: "open", 13: "open" } }) === "none");
check("a branch whose issue is closed does not wait, nor one whose pull request is closed", run({ b: { ...wait(7, ""), 11: "", 12: "", 13: "closed" }, closed: [11, 12] }) === "50");
check("an item that has a branch is not built again", run({ b: { 50: "" }, q: [50, 51] }) === "51" && run({ b: { 50: "" } }) === "none");
check("no build when GitHub does not answer for a branch", /^stop/.test(run({ b: wait(1, ""), down: 1 })));
fs.rmSync(tmp, { recursive: true });
