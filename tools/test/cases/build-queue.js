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
// the model and the effort reach the Agent SDK; a job that names no effort sends none
const sdk = path.join(tmp, "node_modules/@anthropic-ai/claude-agent-sdk"); fs.mkdirSync(sdk, { recursive: true });
fs.writeFileSync(path.join(sdk, "sdk.mjs"), 'import fs from "node:fs"; export async function* query({ options: o }) { fs.writeFileSync(process.env.SEEN, JSON.stringify([o.model, o.effort ?? "none", "effort" in o])); yield { type: "result", total_cost_usd: 0 }; }');
const val = k => (new RegExp("^ +" + k + ": (\\S+)$", "m").exec(yml) || [])[1] || "", sent = (MODEL, EFFORT) => { const SEEN = path.join(tmp, "seen"); fs.rmSync(SEEN, { force: true });
  spawnSync(process.execPath, [path.join(__dirname, "../../../.github/actions/claude/run.mjs")], { env: { ...process.env, SDK_DIR: tmp, OUT_FILE: path.join(tmp, "out.json"), SEEN, MODEL, EFFORT, TOOLS: "Read", PROMPT: "x", MAX_TURNS: "1", BUDGET_USD: "1", MINUTES: "", GITHUB_WORKSPACE: tmp } });
  return fs.existsSync(SEEN) ? fs.readFileSync(SEEN, "utf8") : "no run"; };
check("a build runs on Opus 5.6 at medium effort", sent(val("model"), val("effort")) === '["claude-opus-5-6","medium",true]', sent(val("model"), val("effort")));
check("a job with no effort sends none", sent("claude-sonnet-5-5", "") === '["claude-sonnet-5-5","none",false]');
fs.rmSync(tmp, { recursive: true });
