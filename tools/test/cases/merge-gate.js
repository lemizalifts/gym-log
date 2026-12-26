/* The merge gate (tools/merge-gate.js, run by merge.yml): it merges only a pull request that is tested, reviewed and approved,
   and never one that can touch saved data or the sheet. A small git repo and a stand-in for gh play GitHub.
   Run: node tools/test/cases/merge-gate.js */
const { execFileSync, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.resolve(__dirname, "../../.."), GATE = path.join(ROOT, "tools/merge-gate.js"), { lock, inside, WRITERS } = require(GATE);
const check = (name, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "  " + JSON.stringify(extra))); if (!ok) process.exitCode = 1; };
const top = fs.mkdtempSync(path.join(os.tmpdir(), "merge-gate-")), far = path.join(top, "o/r.git"), dir = path.join(top, "work"), bin = path.join(top, "bin"), db = path.join(bin, "db.json");
for (const d of [far, dir, bin]) fs.mkdirSync(d, { recursive: true });
// a stand-in for gh inside the process of the gate, because a new process for each call takes minutes. Answers from db.json;
// "bad" = calls whose text has it fail; it keeps each write. A merge moves nothing
fs.writeFileSync(path.join(bin, "gh.js"), `const cp = require("child_process"), fs = require("fs"), f = ${JSON.stringify(db)}, { execFileSync, spawnSync } = cp;
const gh = args => { let err = "", out = ""; const o = JSON.parse(fs.readFileSync(f)), a = args, all = a.join(" "), q = a.find(x => x.startsWith("repos/")).replace("repos/o/r/", ""), k = q.split("?")[0]; o.calls.push(all);
  const go = () => { const b = o.bad.find(b => all.includes(b.on) && b.times > 0); if (b) { b.times--; if (b.merged) o.api["pulls/1"].merged_at = "2026-01-01"; if (!b.empty) err = "HTTP 502"; return; }
    if (a.includes("-f")) { const body = a.filter((x, i) => a[i - 1] === "-f"); o.wrote.push({ q, how: a[a.indexOf("-X") + 1], body }); if (/comments$/.test(k)) o.api[k] = (o.api[k] || []).concat({ body: body[0].slice(5) }); return; }
    let v = o.api[k]; if (v === undefined && /comments$/.test(k)) v = []; if (v === undefined) { err = "HTTP 404 " + k; return; }
    if (v.check_runs) v = { check_runs: v.check_runs.filter(c => q.includes("check_name=" + c.name + "&")) };
    out = (a.includes("--jq") ? v.map(c => c.body).join("\\n") : JSON.stringify(v)) + "\\n"; };
  go(); fs.writeFileSync(f, JSON.stringify(o)); return { status: err ? 1 : 0, stdout: out, stderr: err }; };
cp.spawnSync = (c, a, x) => c === "gh" ? gh(a) : spawnSync(c, a, x);
cp.execFileSync = (c, a, x) => { if (c !== "gh") return execFileSync(c, a, x); const r = gh(a); if (r.status) throw Object.assign(new Error(r.stderr), { stderr: r.stderr }); return r.stdout; };`);
const env = { ...process.env, NODE_OPTIONS: "--require " + path.join(bin, "gh.js"), R: "o/r", WAIT: "0", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@localhost", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@localhost" };
const git = (...a) => execFileSync("git", a, { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const put = files => { for (const f in files) { const p = path.join(dir, f); if (files[f] === null) fs.rmSync(p); else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, files[f]); } } };
// push = false for the lock: each branch on GitHub makes check-branch.js slower
const branch = (name, files, from = "main", push = true) => { git("checkout", "-q", "-B", name, from); put(files); git("add", "-A"); git("commit", "-q", "-m", name); if (push) git("push", "-q", "-f", "origin", name); return git("rev-parse", "HEAD"); };
const APP = ["const isOk = t => t > 0;", "", "", "function rowVals(x) {", "  const a = x.load;", "", "  return [a, x.reps];", "}", "", "", "function awOff(p) {", "  const left = p.rows;", "", "  awWrite(left);", "}", "", "", "const words = \"Hello\";",
  "", "", "function draw() {", "  const t = words;", "  return t;", "}", "", "", "const old = ls.get(\"gl.old\");", "", "", "const last = 9;", ""].join("\n");
const T = "tools/test/cases/a.js";
try {
  execFileSync("git", ["init", "-q", "--bare", far]); git("init", "-q", "-b", "main"); git("remote", "add", "origin", far);
  put({ "app.js": APP, "app.css": "a{}\n", "guides.json": "{}\n", [T]: "1;\n", "tools/other.js": "1;\n" }); git("add", "-A"); git("commit", "-q", "-m", "start"); git("push", "-q", "origin", "main"); const base = git("rev-parse", "HEAD");
  const text = branch("text", { "app.js": APP.replace("Hello", "Hi"), [T]: "2;\n" }), look = branch("look", { "app.css": "a{color:red}\n", [T]: "2;\n" }), data = branch("data", { "app.js": APP + 'ls.set("gl.old", 1);\n' }), two = branch("two", { "guides.json": "[]\n" });

  /* ---- the lock, on two commits ---- */
  process.chdir(dir); const L = (name, files, from) => lock(base, branch(name, files, from, false)), app = (a, b) => ({ "app.js": APP.replace(a, b) }), held = (what, r, re) => check("lock: " + what, r.hold.length > 0 && re.test(r.hold.join("; ")), r), free = (what, r) => check("no lock: " + what, r.hold.length === 0, r);
  free("a text", lock(base, text)); free("a function that writes nothing", L("f1", app("  return t;", "  return t + 1;"))); free("a test and an outside tool", L("f2", { [T]: "3;\n", "tools/other.js": 'ls.set("gl.x", 1);\n' }));
  let r = lock(base, look); check("no lock: a look, and it says so", r.hold.length === 0 && r.look, r); check("a text is no look", !lock(base, text).look);
  held("new saved data", L("k1", { "app.js": APP + 'x = ls.get("gl.fresh");\n' }), /new saved data/); held("a new sheet cell", L("k2", { "app.js": APP + 'x = get("Log!BZ5");\n' }), /sheet: new cells/); held("the sheet's own files", L("k3", { "SHEET.md": "x\n" }), /sheet: SHEET/);
  held("a line that saves", lock(base, data), /save or send data/); held("a column that the code works out", L("k4", { "app.js": APP + "x = get(`Log!${col(4)}5`);\n" }), /code works out/);
  for (const f of [".github/workflows/x.yml", "CONTRIBUTING.md", ".gitattributes", "tools/merge-gate.js", "tools/check-branch.js", "tools/release-gate.js", "tools/stamp.js", "tools/strip.js", "tools/test/all.js", "tools/test/lib.js", "tools/test/break-it.js", "tools/test/live-check.js", "tools/test/times-auto.sh", "tools/test/cases/merge-gate.js", "tools/test/cases/check-branch.js", "tools/test/cases/release-gate.js"])
    held("a change to " + f, L("rule", { [f]: "x\n" }), /merge rules or the release/);
  held("a call of a writer is added", L("w1", { "app.js": APP + "send(rowVals(x));\n" }), /rowVals in app\.js/); held("a call of a writer goes away", L("w2", app("  awWrite(left);\n", "")), /awWrite in app\.js/); held("the definition of a writer", L("w3", app("rowVals(x)", "rowVals(x, y)")), /rowVals/);
  held("a line inside a writer that names none (as pull request 733)", L("w4", app("a = x.load", "a = isOk(x.load) ? x.load : 0")), /rowVals/); held("a line inside a function that calls a writer (as pull request 662)", L("w5", app("p.rows;", "p.rows.slice(1);")), /awOff/);
  held("a file with a writer goes away", L("w6", { "app.js": null }), /writes the sheet/); held("a page with a script that names a writer", L("w7", { "w.html": "<script>enqueue(x)</script>\n" }), /enqueue in w\.html/);
  held("a zero byte does not hide the lines from git", L("w8", { "app.js": APP.replace("Hello", "\0") + "enqueue(x);\n" }), /enqueue/);
  git("checkout", "-q", "-B", "moved", text); git("reset", "-q", "--hard", "main"); git("merge", "-q", "--no-ff", "-m", "m", data); const main2 = git("rev-parse", "HEAD"); free("main has a data change that the branch does not have", lock(main2, text));
  let threw = ""; try { lock(base, base); } catch (e) { threw = e.message; } check("lock: no change is an error, not a yes", !!threw);
  const got = new Set(); for (const f of fs.readdirSync(ROOT).filter(f => /\.js$/.test(f))) for (const n of inside(f, fs.readFileSync(path.join(ROOT, f), "utf8"))) if (n) got.add(n).add(f + ":" + n);
  check("each function in the list of writers is still in the app", WRITERS.length > 50 && WRITERS.every(w => got.has(w)), WRITERS.filter(w => !got.has(w)));

  /* ---- the decision ---- */
  const KYLE = "Text.\r\nKyle's yes: https://claude.ai/code/session_1#a\r\nMore", SAFE = "Safe fix: " + T, NOTE = "VERIFIED data:no sheet:no look:no", t = "2026-01-01T10:00:00Z";
  const pr = (number, ref, sha, more = {}) => ({ number, state: "open", draft: false, title: "Fix: a text", body: KYLE, labels: [], user: { login: "lemizalifts" }, base: { ref: "main" }, head: { ref, sha, repo: { full_name: "o/r" } }, ...more });
  const run = (id, conclusion = "success", more = {}) => ({ id, status: "completed", conclusion, head_branch: "main", head_sha: base, created_at: t, updated_at: t, ...more }), runs = (...a) => ({ total_count: a.length, workflow_runs: a });
  const NAMES = ["test", "secrets", "coach-replay", "break-it"], one = (name, id, conclusion = "success", slug = "github-actions") => ({ name, id, status: conclusion ? "completed" : "in_progress", conclusion, app: { slug } });
  const checks = (...more) => ({ check_runs: [...NAMES.map((n, i) => one(n, 10 + i)), ...more] }), status = (description, state = "success", id = 5, context = "review") => ({ id, state, context, description });
  const D = "actions/workflows/deploy.yml/runs", LIVE = "actions/workflows/live-check.yml/runs", UNDO = "actions/workflows/rollback.yml/runs", C = `commits/${text}/check-runs`, S = `commits/${text}/statuses`;
  const good = () => ({ "pulls/1": pr(1, "text", text), [C]: checks(), [S]: [status(NOTE)], issues: [], [D]: runs(run(1)), [LIVE]: runs(run(2)), [UNDO]: runs() });
  let P; const gate = (change = {}, bad = [], ...args) => { const api = { ...good(), ...change }; api.pulls = api.pulls || Object.keys(api).filter(k => /^pulls\/\d+$/.test(k)).map(k => api[k]);
    fs.writeFileSync(db, JSON.stringify({ calls: [], wrote: [], bad, api })); const r = spawnSync(process.execPath, [GATE, ...args], { cwd: dir, env, encoding: "utf8" }); P = JSON.parse(fs.readFileSync(db));
    const merges = P.wrote.filter(w => /merge$/.test(w.q)), deploys = P.wrote.filter(w => /dispatches$/.test(w.q)), notes = P.wrote.filter(w => /comments$/.test(w.q)); return { code: r.status, out: r.stdout + r.stderr, merges, deploys, notes }; };
  const mine = more => ({ "pulls/1": pr(1, "text", text, more) }), no = (name, r, re, notes = 0) => check(name, r.merges.length === 0 && r.deploys.length === 0 && re.test(r.out) && r.notes.length === notes, r), yes = (name, r) => check(name, r.code === 0 && r.merges.length === 1 && r.deploys.length === 1, r);

  r = gate(); yes("all is true: it merges and starts Deploy", r); const m = r.merges[0] || { body: [] };
  check("the merge is a squash of the exact head, with its own words", m.how === "PUT" && m.q === "pulls/1/merge" && JSON.stringify(m.body) === JSON.stringify(["merge_method=squash", "sha=" + text, "commit_title=Fix: a text (#1)", "commit_message=Kyle's yes: https://claude.ai/code/session_1#a"]), m);
  check("Deploy starts on main, after the merge", (r.deploys[0] || {}).body == "ref=main" && P.wrote.findIndex(w => /merge$/.test(w.q)) < P.wrote.findIndex(w => /dispatches$/.test(w.q)), P.wrote);
  r = gate(mine({ title: "Fix [skip ci] a [ci skip]text [No CI] skip-checks: true" })); check("a title cannot stop the tests or Deploy", r.merges.length === 1 && r.merges[0].body.includes("commit_title=Fix a text (#1)"), r);
  r = gate({}, [], "--dry"); no("--dry merges nothing", r, /^PASS #1 /m); r = gate({ pulls: [], "pulls/1": undefined }); no("no pull request: nothing to do", r, /No open pull request/); check("... and that is no fault", r.code === 0, r);
  const other = { "pulls/2": pr(2, "two", two), [`commits/${two}/check-runs`]: checks(), [`commits/${two}/statuses`]: [status(NOTE)] };
  r = gate(other); check("two are ready: only the oldest merges", r.merges.length === 1 && r.merges[0].q === "pulls/1/merge" && /^PASS #2 /m.test(r.out), r); r = gate({ ...other, ...mine({ draft: true }) }); check("the older one waits: the next one merges", r.merges.length === 1 && r.merges[0].q === "pulls/2/merge", r);

  no("a draft waits", gate(mine({ draft: true })), /WAIT .*draft/); no("another base is held", gate(mine({ base: { ref: "x" } })), /HOLD .*not go to main/); no("a fork is held", gate(mine({ head: { ref: "text", sha: text, repo: { full_name: "x/r" } } })), /HOLD .*fork/); no("a deleted fork is held", gate(mine({ head: { ref: "text", sha: text, repo: null } })), /HOLD .*fork/);
  no("another author is held", gate(mine({ user: { login: "x" } })), /HOLD .*author/); no("the label hold", gate(mine({ labels: [{ name: "hold" }] })), /HOLD .*label hold/, 1); yes("another label is fine", gate(mine({ labels: [{ name: "verified" }] })));
  no("a title that only Deploy uses", gate(mine({ title: "chore(version): 2.0.0" })), /HOLD .*only Deploy/, 1); no("closed since the list was read", gate(mine({ state: "closed" })), /WAIT .*not open/); no("the branch moved", gate({ "pulls/1": pr(1, "two", text) }), /WAIT .*(no clear answer|moved)/);

  no("the stop switch", gate({ issues: [{ number: 9 }] }), /No merge now: .*merge-stop/); const on = { status: "in_progress", conclusion: null };
  for (const [n, k] of [["Deploy", D], ["Live check", LIVE]]) {
    no(n + " runs", gate({ [k]: runs(run(9, null, on), run(1)) }), new RegExp(n + " runs or waits")); no(n + " waits behind a newer one", gate({ [k]: runs(run(9), run(3, null, { status: "queued", conclusion: null })) }), /runs or waits/); no("the newest " + n + " is red", gate({ [k]: runs(run(9, "failure"), run(1)) }), new RegExp(`newest ${n} is failure`));
    yes(`a cancelled or skipped ${n} does not count`, gate({ [k]: runs(run(9, "cancelled"), run(8, "skipped"), run(1)) })); no(`no ${n} that finished`, gate({ [k]: runs(run(9, "cancelled")) }), /is missing/); no(`an empty list of ${n} runs`, gate({ [k]: runs() }), /FAIL no merge/); }
  no("a Deploy that has no Live check yet", gate({ [D]: runs(run(1, "success", { updated_at: "2026-01-01T11:00:00Z" })) }), /no Live check yet/); no("after a Rollback the lead releases", gate({ [UNDO]: runs(run(3)) }), /Rollback/); no("also when its live check was red", gate({ [UNDO]: runs(run(3, "failure")) }), /Rollback/); yes("a Rollback that was skipped does not count", gate({ [UNDO]: runs(run(3, "skipped")) }));

  for (const n of NAMES) { const rest = checks().check_runs.filter(c => c.name !== n), w = new RegExp(`WAIT .*${n} is `);
    no(n + " is missing", gate({ [C]: { check_runs: rest } }), w); for (const c of ["skipped", "cancelled", "failure", null]) no(`${n}: green, then ${c || "running"}`, gate({ [C]: checks(one(n, 99, c)) }), w); no(n + " of another app does not count", gate({ [C]: { check_runs: [...rest, one(n, 99, "success", "x")] } }), w); }
  yes("red, then green", gate({ [C]: checks(one("test", 1, "failure")) })); r = gate(); check("it asks for every run of a check, not only the newest attempt", P.calls.filter(c => /check-runs/.test(c)).every(c => /filter=all/.test(c)), P.calls);

  no("no review", gate({ [S]: [] }), /WAIT .*no review/); no("another context is no review", gate({ [S]: [status(NOTE, "success", 5, "x")] }), /WAIT .*no review/); no("the newest review counts: red", gate({ [S]: [status(NOTE), status("NOT VERIFIED", "failure", 6)] }), /HOLD .*not green/); yes("the newest review counts: green", gate({ [S]: [status("NOT VERIFIED", "failure", 4), status(NOTE)] }));
  no("a review that still runs", gate({ [S]: [status(NOTE, "pending")] }), /WAIT/); no("the review says data", gate({ [S]: [status("VERIFIED data:yes sheet:no look:no")] }), /HOLD .*saved data/, 1); no("the review says sheet", gate({ [S]: [status("VERIFIED data:no sheet:yes look:no")] }), /HOLD .*sheet/, 1);
  for (const x of ["VERIFIED", NOTE + " ok", "NOT " + NOTE, NOTE.toLowerCase(), "", null]) no(`the review text ${JSON.stringify(x)}`, gate({ [S]: [status(x)] }), /HOLD .*agreed form/, /^VERIFIED/.test(x || "") ? 1 : 0); yes("look:yes with Kyle's yes", gate({ [S]: [status("VERIFIED data:no sheet:no look:yes")] }));

  no("no approval", gate(mine({ body: null })), /HOLD .*no line with Kyle's yes/, 1); no("a link to another place", gate(mine({ body: "Kyle's yes: https://claude.ai.x.com/1" })), /HOLD .*no line/, 1); no("the words inside a line", gate(mine({ body: "Not yet Kyle's yes: https://claude.ai/1" })), /HOLD .*no line/, 1);
  r = gate(mine({ body: SAFE })); yes("a safe fix with its test", r); check("... and the commit names the test", r.merges[0]?.body.includes("commit_message=" + SAFE), r); no("a safe fix with a test that it does not change", gate(mine({ body: "Safe fix: tools/test/cases/b.js" })), /HOLD .*does not change/, 1); no("a safe fix cannot change the look: the review", gate({ ...mine({ body: SAFE }), [S]: [status("VERIFIED data:no sheet:no look:yes")] }), /HOLD .*look/, 1);
  const css = body => ({ "pulls/1": pr(1, "look", look, { body }), [`commits/${look}/check-runs`]: checks(), [`commits/${look}/statuses`]: [status(NOTE)] }); no("a safe fix cannot change the look: the files", gate(css(SAFE)), /HOLD .*look/, 1); yes("a look with Kyle's yes", gate(css(KYLE)));

  const locked = { "pulls/1": pr(1, "data", data), [`commits/${data}/check-runs`]: checks(), [`commits/${data}/statuses`]: [status(NOTE)] }; r = gate(locked); no("saved data is held, also with Kyle's yes and a good review", r, /HOLD .*save or send data/, 1);
  const note = (r.notes[0] || { body: [""] }).body[0]; check("the comment has the agreed words and the footer", /^body=\*\*Held: [^*]+\.\*\* The lead checks it and merges it by hand\. A change to saved data or the sheet needs Kyle's own yes first\.\n/.test(note) && note.endsWith("\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_"), note);
  no("one comment for each head", gate({ ...locked, "issues/1/comments": [{ body: note.slice(5) }] }), /HOLD/); no("a new head gets a new one", gate({ ...locked, "issues/1/comments": [{ body: note.slice(5).replace(data, text) }] }), /HOLD/, 1); no("--dry writes no comment", gate(locked, [], "--dry"), /HOLD/);
  const closed = { ...mine({ body: KYLE + "\nFixes #7" }), "issues/7": { state: "closed", title: "x" } }; no("check-branch.js says STOP", gate(closed), /HOLD .*check-branch\.js stops it: issue 7/, 1); no("check-branch.js says UNKNOWN", gate({}, [{ on: "state=closed", times: 9 }]), /WAIT .*no clear answer/);

  /* ---- faults ---- */
  yes("GitHub fails two times, then answers", gate({}, [{ on: "issues?labels", times: 2 }]));
  for (const on of ["pulls?state=open&sort", "issues?labels", "deploy.yml/runs", "live-check.yml/runs", "rollback.yml/runs", "pulls/1", "check-runs", "statuses"]) for (const empty of /issues|check-runs/.test(on) ? [false, true] : [false]) { r = gate({}, [{ on, times: 99, empty }]); no(`GitHub gives ${empty ? "an empty answer" : "no answer"} for ${on}`, r, /no usable answer/); check("... and the run is red", r.code === 1, r); }
  r = gate({ ...other, "pulls/1": undefined, pulls: [pr(1, "text", text), other["pulls/2"]] }); check("a pull request that cannot be read does not stop the others", r.code === 1 && r.merges.length === 1 && r.merges[0].q === "pulls/2/merge", r);
  r = gate({}, [{ on: "pulls/1/merge", times: 9 }]); no("GitHub refuses the merge: no Deploy", r, /did not merge #1/); check("... and the run is red", r.code === 1, r); r = gate({}, [{ on: "pulls/1/merge", times: 1, merged: true }]); check("merged, but the answer was lost: Deploy starts", r.code === 0 && r.deploys.length === 1, r);
  r = gate({}, [{ on: "dispatches", times: 2 }]); yes("Deploy starts on the third try", r); r = gate({}, [{ on: "dispatches", times: 99 }]); check("Deploy never starts: the run is red and says what to do", r.code === 1 && r.merges.length === 1 && /start Deploy by hand/.test(r.out), r);
  git("checkout", "-q", "main"); put({ "new.txt": "x\n" }); git("add", "-A"); git("commit", "-q", "-m", "A merge (#8)"); git("push", "-q", "origin", "main"); no("main holds a merge that no Deploy released", gate(), /no Deploy released/); yes("and it merges when that one is live", gate({ [D]: runs(run(1, "success", { head_sha: git("rev-parse", "main") })) }));
  git("-c", "user.name=b", "commit", "-q", "--allow-empty", "--author", "b <1+github-actions[bot]@users.noreply.github.com>", "-m", "chore(version): 1.1.0 [skip ci]"); git("push", "-q", "origin", "main"); yes("the version commit needs no Deploy", gate({ [D]: runs(run(1, "success", { head_sha: git("rev-parse", "main~1") })) }));

  const yml = fs.readFileSync(path.join(ROOT, ".github/workflows/merge.yml"), "utf8"), names = /workflows: \[(.*)\]/.exec(yml)[1].split(", "), real = fs.readdirSync(path.join(ROOT, ".github/workflows")).map(f => (/^name: (.*)$/m.exec(fs.readFileSync(path.join(ROOT, ".github/workflows", f), "utf8")) || [])[1]);
  check("merge.yml starts after workflows that exist", names.length === 4 && names.every(n => real.includes(n)), names); check("merge.yml runs main's copy, one at a time, and never cancels", /ref: main\n\s+fetch-depth: 0/.test(yml) && /cancel-in-progress: false/.test(yml) && !/pull_request/.test(yml.replace(/^#.*$/gm, "")) && /context == 'review'/.test(yml));
} finally { process.chdir(ROOT); fs.rmSync(top, { recursive: true, force: true }); }
