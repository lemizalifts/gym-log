/* The release gate (tools/release-gate.js, run by deploy.yml): a release goes out only when each merged pull request in it
   had a green Break-it. A small git repo and a stand-in for gh play GitHub. Run: node tools/test/cases/release-gate.js */
const { execFileSync, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const { check } = require("../lib.js"), ROOT = path.join(__dirname, "..", "..", ".."), GATE = path.join(ROOT, "tools/release-gate.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gate-")), d = path.join(tmp, "repo"), bin = path.join(tmp, "bin"), db = path.join(tmp, "db.json"); fs.mkdirSync(d); fs.mkdirSync(bin);
// answers from db.json; "down" = the number of calls that fail first; a list of answers gives one for each call
fs.writeFileSync(path.join(bin, "gh"), `#!${process.execPath}
const fs = require("fs"), f = ${JSON.stringify(db)}, o = JSON.parse(fs.readFileSync(f)), q = process.argv[3], k = q.replace("repos/o/r/", "").split("?")[0];
if (o.down > 0) { o.down--; fs.writeFileSync(f, JSON.stringify(o)); console.error("HTTP 502"); process.exit(1); }
let v = o.api[k]; if (v && v.turns) { v = v.turns.length > 1 ? v.turns.shift() : v.turns[0]; fs.writeFileSync(f, JSON.stringify(o)); }
if (v && v.check_runs && !/filter=all/.test(q)) v = { check_runs: v.check_runs.slice(-1) };   // as GitHub: only the newest attempt
if (v === undefined) { console.error("HTTP 404 " + k); process.exit(1); } console.log(JSON.stringify(v));`, { mode: 0o755 });
const git = (...a) => execFileSync("git", ["-c", "commit.gpgsign=false", ...a], { cwd: d, env, encoding: "utf8" }).trim();
const env = { ...process.env, GIT_AUTHOR_DATE: "2026-01-01T10:00:00Z", GIT_COMMITTER_DATE: "2026-01-01T10:00:00Z" };
const commit = (msg, mail = "a@a.invalid") => { git("-c", "user.name=t", "-c", "user.email=" + mail, "commit", "-q", "--allow-empty", "-m", msg); return git("rev-parse", "HEAD"); };
const BOT = "1+github-actions[bot]@users.noreply.github.com";
git("init", "-q"); const c0 = commit("Zero (#1)"), c1 = commit("One (#11)"); commit("chore(version): 1.1.0 [skip ci]", BOT); const c2 = commit("Two (#12)"); commit("chore(version): 1.2.0 [skip ci]", BOT);
const n0 = git("rev-parse", "HEAD"); git("checkout", "-q", "-b", "bare", c0); const d1 = commit("Pushed by hand"), d2 = commit("Two (#12)"); git("checkout", "-q", "-B", "bare2", c0); const d3 = commit("Two (#12)"), d4 = commit("Pushed by hand"); git("checkout", "-q", "--detach", n0);
const run = (id, conclusion, status = "completed", of = id) => ({ id, status, conclusion, app: { slug: "github-actions" }, details_url: `https://github.com/o/r/actions/runs/${of}/job/9` });
const pr = (sha, head, merged_at, number, body = null) => [{ merge_commit_sha: sha, head: { sha: head }, merged_at, number, title: "t", body }], runs = (...r) => ({ check_runs: r });
// One merged 10:00, Two merged 11:00; run 22 began 10:30, after One was merged
const good = () => ({ "actions/workflows/deploy.yml/runs": { workflow_runs: [{ head_sha: c0 }] }, [`commits/${c1}/pulls`]: pr(c1, "a1aaaaaaa", "2026-01-01T10:00:00Z", 11), [`commits/${c2}/pulls`]: pr(c2, "a2aaaaaaa", "2026-01-01T11:00:00Z", 12),
  "commits/a1aaaaaaa/check-runs": runs(run(11, "success")), "commits/a2aaaaaaa/check-runs": runs(run(22, "success")), "actions/runs/11": { created_at: "2026-01-01T09:30:00Z" }, "actions/runs/22": { created_at: "2026-01-01T10:30:00Z" },
  "pulls/11/files": [{ filename: "README.md" }], "pulls/12/files": [{ filename: "README.md" }], "issues/12/comments": [] });
const gate = (change = {}, down = 0, SHA = "") => { fs.writeFileSync(db, JSON.stringify({ down, api: { ...good(), ...change } }));
  const r = spawnSync(process.execPath, [GATE], { cwd: d, env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, R: "o/r", WAIT: "0", BASE: "", SHA }, encoding: "utf8" }); return { code: r.status, out: r.stdout + r.stderr }; };
const H1 = "commits/a1aaaaaaa/check-runs", H2 = "commits/a2aaaaaaa/check-runs", early = { "actions/runs/22": { created_at: "2026-01-01T09:45:00Z" } };
let r = gate(); check("both green: the release goes; the version commits need nothing", r.code === 0 && /2 merged changes/.test(r.out), r);
r = gate({ [H2]: runs(run(22, "skipped")) }); check("the newest was skipped: stop", r.code === 1 && /FAIL .*Two.*no Break-it ran/.test(r.out), r);
r = gate({ [H2]: runs() }); check("the newest never ran it: stop", r.code === 1, r);
r = gate({ [H2]: runs(run(22, "failure")) }); check("the newest is red: stop", r.code === 1 && /Break-it is failure/.test(r.out), r);
r = gate({ [H2]: runs(run(21, "success"), run(22, "failure")) }); check("green, then red on the same commit: stop", r.code === 1, r);
r = gate({ [H2]: runs(run(22, "success"), run(23, "skipped")) }); check("green, then skipped by another label: goes", r.code === 0, r);
r = gate({ [H1]: runs(run(11, "failure")), ...early }); check("an older change that was stopped does not go out with the next one", r.code === 1 && /FAIL .*One/.test(r.out), r);
const two = body => ({ [`commits/${c2}/pulls`]: pr(c2, "a2aaaaaaa", "2026-01-01T11:00:00Z", 12, body) }), red = { [H1]: runs(run(11, "failure")) };
r = gate(red); check("a red change does not go out with a green one that says nothing about it", r.code === 1 && /FAIL .*One/.test(r.out), r);
r = gate({ ...red, ...two("Reverts o/r#11") }); check("a red change goes with its green revert", r.code === 0 && /later pull request/.test(r.out), r);
r = gate({ ...red, ...two("Repairs #11.") }); check("a red change goes with its green repair", r.code === 0, r);
r = gate({ ...red, ...two("Repairs #11"), ...early }); check("but not when that Break-it began before the red merge", r.code === 1, r);
r = gate({ ...red, ...two("Repairs #112, see #11") }); check("another number does not count", r.code === 1, r);
r = gate({ [H1]: runs(run(11, "failure"), run(13, null, "in_progress")) }); check("a red Break-it that runs again still needs a named repair", r.code === 1 && /FAIL .*One.*in_progress/.test(r.out), r);
r = gate({ [H1]: runs(run(11, null, "queued")), ...two("Repairs #11") }); check("and it goes with that repair", r.code === 0, r);
r = gate({ [H1]: runs() }); check("a change that never ran Break-it goes when the next one passed with it", r.code === 0, r);
const p2 = c => ({ [`commits/${c}/pulls`]: pr(c, "a2aaaaaaa", "2026-01-01T11:00:00Z", 12) });
r = gate({ ...p2(d3), [`commits/${d4}/pulls`]: [] }, 0, d4); check("a commit with no pull request: stop", r.code === 1 && /FAIL .*by hand: no pull request/.test(r.out), r);
r = gate({ ...p2(d2), [`commits/${d1}/pulls`]: [] }, 0, d2); check("it goes when a later pull request passed with it", r.code === 0 && /by hand: no pull request, but/.test(r.out), r);
r = gate({ ...p2(d2), [`commits/${d1}/pulls`]: [], ...early }, 0, d2); check("but not when that Break-it began before it", r.code === 1, r);
r = gate({ ...p2(d2), [`commits/${d1}/pulls`]: { turns: [[], [], pr(d1, "a1aaaaaaa", "2026-01-01T10:00:00Z", 11)] }, ...early }, 0, d2); check("two empty answers are enough for it: no long wait", r.code === 1 && /no pull request/.test(r.out), r);
r = gate({ [H1]: runs(run(11, "failure"), run(13, "cancelled")) }); check("red, then run again and cancelled: still red", r.code === 1 && /One.*Break-it is failure/.test(r.out), r);
r = gate({ [H1]: runs(run(11, "failure"), run(13, "success", "completed", 11)) }); check("red, then green in a second run: goes", r.code === 0, r);
r = gate({ [H2]: runs(run(22, null, "in_progress")) }); check("Break-it still runs: stops at once, the lock is free for an undo", r.code === 1 && /Break-it is in_progress/.test(r.out), r);
const lateLink = { turns: [[], [], [], pr(c1, "a1aaaaaaa", "2026-01-01T10:00:00Z", 11)] };
r = gate({ [`commits/${c1}/pulls`]: lateLink }); check("GitHub links a merge late: goes", r.code === 0 && !/no pull request/.test(r.out), r);
r = gate({ ...red, [`commits/${c1}/pulls`]: lateLink }); check("a red merge that is linked late is still red", r.code === 1 && /One.*Break-it is failure/.test(r.out), r);
r = gate({ ...red, [`commits/${c1}/pulls`]: [] }); check("a merge that is never linked stops the release", r.code === 1 && /no usable answer/.test(r.out), r);
const code = { "pulls/12/files": [{ filename: "app.css" }] }, STACKS = "Stacks: astack a | mstack b | pstack+ponytail loaded 2026-01-01T08:00Z, first edit 2026-01-01T08:05Z, c | gstack in the review", review = { "issues/12/comments": [{ id: 1, user: { login: "lemizalifts" }, body: "REVIEW a2aaaaaaa VERIFIED data:no sheet:no look:no\ngstack: 0 findings, 0 open. The Stacks line is true.\npstack: safe because one caller reads it; proof: node a.js, 3 PASS" }] };
r = gate(code); check("code merged by hand without the proof of the four stacks: stop", r.code === 1 && /FAIL .*Two.*Stacks line.*no separate review/.test(r.out), r);
r = gate({ ...code, ...review, ...two(STACKS) }); check("with the proof: goes", r.code === 0, r);
r = gate({ ...code, [`commits/${c2}/pulls`]: [{ ...pr(c2, "a2aaaaaaa", "2026-01-01T11:00:00Z", 12)[0], title: "Revert \"One\"", body: "Reverts #11" }] }); check("a revert needs no proof", r.code === 0, r);
r = gate({ "pulls/11/files": [{ filename: "app.js" }], "issues/11/comments": [], ...two("Reverts #11") }); check("a merge without proof that is taken back does not stop the release", r.code === 0, r);
const bare = { "pulls/11/files": [{ filename: "app.js" }], "issues/11/comments": [] };
r = gate({ ...bare, ...two(`This reverts commit ${c1}.`) }); check("also with the text of git revert", r.code === 0, r);
r = gate({ ...bare, ...two("It neither repairs nor reverts #11") }); check("but not with a sentence about it", r.code === 1, r);
r = gate({ ...code, "pulls/12/files": undefined, [`commits/${c2}/pulls`]: [{ ...pr(c2, "a2aaaaaaa", "2026-01-01T11:00:00Z", 12)[0], title: "Revert \"One\"", body: "Reverts #11" }] }); check("a failed read does not stop an undo", r.code === 0, r);
r = gate({ "pulls/11/files": [{ filename: "app.js" }], "issues/11/comments": [], ...red, ...two("Repairs #11"), ...early }); check("and it still needs a Break-it that began after a red merge", r.code === 1 && /One.*Break-it is failure/.test(r.out), r);
r = gate({ "pulls/11/files": [{ filename: "app.js" }], "issues/11/comments": [] }); check("without the revert it stops, and says how to go on", r.code === 1 && /One.*Reverts #11/.test(r.out), r);
r = gate({}, 3); check("GitHub fails three times: tries again, then goes", r.code === 0, r);
r = gate({}, 99); check("GitHub never answers: stop, and it says why", r.code === 1 && /no usable answer.*502/.test(r.out), r);
const wf = f => fs.readFileSync(path.join(ROOT, ".github/workflows", f), "utf8"), dep = wf("deploy.yml");
check("deploy.yml runs the gate on the commit that ships, before the deploy", /ref: \$\{\{ needs\.stamp\.outputs\.sha \}\}\n\s+fetch-depth: 0\n[\s\S]*?run: node tools\/release-gate\.js\n[\s\S]*?actions\/deploy-pages@/.test(dep));
check("the gate has a time limit", /name: Stop when a merged[^\n]*\n[^\n]*\n\s+timeout-minutes: 5\n/.test(dep));
check("Break-it excuses only a fault that is live: it replays on the last release, not on the newest main", /ref: \$\{\{ steps\.live\.outputs\.sha \}\}\n\s+path: base/.test(wf("break-it.yml")) && !/base\.sha/.test(wf("break-it.yml")));
check("Rollback has no gate, so an undo always works", !/release-gate/.test(wf("rollback.yml")));
fs.rmSync(tmp, { recursive: true, force: true });
