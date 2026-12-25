/* The release gate (tools/release-gate.js, run by deploy.yml): a release goes out only when each merged pull request in it
   had a green Break-it. A small git repo and a stand-in for gh play GitHub. Run: node tools/test/cases/release-gate.js */
const { execFileSync, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const { check } = require("../lib.js"), ROOT = path.join(__dirname, "..", "..", ".."), GATE = path.join(ROOT, "tools/release-gate.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gate-")), d = path.join(tmp, "repo"), bin = path.join(tmp, "bin"), db = path.join(tmp, "db.json"); fs.mkdirSync(d); fs.mkdirSync(bin);
// answers from db.json; "down" = the number of calls that fail first; a list of answers gives one for each call
fs.writeFileSync(path.join(bin, "gh"), `#!${process.execPath}
const fs = require("fs"), f = ${JSON.stringify(db)}, o = JSON.parse(fs.readFileSync(f)), k = process.argv[3].replace("repos/o/r/", "").split("?")[0];
if (o.down > 0) { o.down--; fs.writeFileSync(f, JSON.stringify(o)); console.error("HTTP 502"); process.exit(1); }
let v = o.api[k]; if (v && v.turns) { v = v.turns.length > 1 ? v.turns.shift() : v.turns[0]; fs.writeFileSync(f, JSON.stringify(o)); }
if (v === undefined) { console.error("HTTP 404 " + k); process.exit(1); } console.log(JSON.stringify(v));`, { mode: 0o755 });
const git = (...a) => execFileSync("git", ["-c", "commit.gpgsign=false", ...a], { cwd: d, encoding: "utf8" }).trim();
const commit = (msg, mail = "a@a.invalid") => { git("-c", "user.name=t", "-c", "user.email=" + mail, "commit", "-q", "--allow-empty", "-m", msg); return git("rev-parse", "HEAD"); };
const BOT = "1+github-actions[bot]@users.noreply.github.com";
git("init", "-q"); const c0 = commit("Zero (#1)"), c1 = commit("One (#11)"); commit("chore(version): 1.1.0 [skip ci]", BOT); const c2 = commit("Two (#12)"); commit("chore(version): 1.2.0 [skip ci]", BOT);
const run = (id, conclusion, status = "completed") => ({ id, status, conclusion, app: { slug: "github-actions" }, details_url: `https://github.com/o/r/actions/runs/${id}/job/9` });
const pr = (sha, head, merged_at) => [{ merge_commit_sha: sha, head: { sha: head }, merged_at }], runs = (...r) => ({ check_runs: r });
// One merged 10:00, Two merged 11:00; run 22 began 10:30, after One was merged
const good = () => ({ "actions/workflows/deploy.yml/runs": { workflow_runs: [{ head_sha: c0 }] }, [`commits/${c1}/pulls`]: pr(c1, "h1aaaaaaa", "2026-01-01T10:00:00Z"), [`commits/${c2}/pulls`]: pr(c2, "h2aaaaaaa", "2026-01-01T11:00:00Z"),
  "commits/h1aaaaaaa/check-runs": runs(run(11, "success")), "commits/h2aaaaaaa/check-runs": runs(run(22, "success")), "actions/runs/11": { created_at: "2026-01-01T09:30:00Z" }, "actions/runs/22": { created_at: "2026-01-01T10:30:00Z" } });
const gate = (change = {}, down = 0) => { fs.writeFileSync(db, JSON.stringify({ down, api: { ...good(), ...change } }));
  const r = spawnSync(process.execPath, [GATE], { cwd: d, env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, R: "o/r", WAIT: "0", BASE: "", SHA: "" }, encoding: "utf8" }); return { code: r.status, out: r.stdout + r.stderr }; };
const H1 = "commits/h1aaaaaaa/check-runs", H2 = "commits/h2aaaaaaa/check-runs", early = { "actions/runs/22": { created_at: "2026-01-01T09:45:00Z" } };
let r = gate(); check("both green: the release goes; the version commits need nothing", r.code === 0 && /2 merged changes/.test(r.out), r);
r = gate({ [H2]: runs(run(22, "skipped")) }); check("the newest was skipped: stop", r.code === 1 && /FAIL .*Two.*no Break-it ran/.test(r.out), r);
r = gate({ [H2]: runs() }); check("the newest never ran it: stop", r.code === 1, r);
r = gate({ [H2]: runs(run(22, "failure")) }); check("the newest is red: stop", r.code === 1 && /Break-it is failure/.test(r.out), r);
r = gate({ [H2]: runs(run(21, "success"), run(22, "failure")) }); check("green, then red on the same commit: stop", r.code === 1, r);
r = gate({ [H2]: runs(run(22, "success"), run(23, "skipped")) }); check("green, then skipped by another label: goes", r.code === 0, r);
r = gate({ [H1]: runs(run(11, "failure")), ...early }); check("an older change that was stopped does not go out with the next one", r.code === 1 && /FAIL .*One/.test(r.out), r);
r = gate({ [H1]: runs(run(11, "failure")) }); check("it goes when the next one passed Break-it with that change in it", r.code === 0 && /later pull request/.test(r.out), r);
r = gate({ [`commits/${c2}/pulls`]: [] }); check("a commit with no pull request: stop", r.code === 1 && /no pull request/.test(r.out), r);
r = gate({ [H2]: { turns: [runs(run(22, null, "in_progress")), runs(run(22, null, "in_progress")), runs(run(22, "success"))] } }); check("Break-it still runs: waits, then goes", r.code === 0, r);
r = gate({}, 3); check("GitHub fails three times: tries again, then goes", r.code === 0, r);
r = gate({}, 99); check("GitHub never answers: stop, and it says why", r.code === 1 && /no usable answer.*502/.test(r.out), r);
const wf = f => fs.readFileSync(path.join(ROOT, ".github/workflows", f), "utf8"), dep = wf("deploy.yml");
check("deploy.yml runs the gate on the commit that ships, before the deploy", /ref: \$\{\{ needs\.stamp\.outputs\.sha \}\}\n\s+fetch-depth: 0\n[\s\S]*?run: node tools\/release-gate\.js\n[\s\S]*?actions\/deploy-pages@/.test(dep));
check("Rollback has no gate, so an undo always works", !/release-gate/.test(wf("rollback.yml")));
fs.rmSync(tmp, { recursive: true, force: true });
