/* Rollback must find each version by its number (25 Dec: it found none after 1.223.0, because the version moved from the
   merge title to its own commit). Runs the workflow's own "Find the commit" step in a small git repo with both kinds of
   commit, and on the real history when this copy has all of it (GitHub's test machines do not).
   Run: node tools/test/cases/rollback-find.js */
const { execFileSync, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const { check } = require("../lib.js"), ROOT = path.join(__dirname, "..", "..", "..");
const yml = fs.readFileSync(path.join(ROOT, ".github/workflows/rollback.yml"), "utf8");
const step = (yml.match(/name: Find the commit\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/) || ["", "exit 9"])[1].replace(/^ {10}/gm, "");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rollback-")), d = path.join(tmp, "a"), out = path.join(tmp, "out"); fs.mkdirSync(d);
const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t.invalid", "-c", "commit.gpgsign=false", ...a], { cwd: d, encoding: "utf8" }).trim();
const find = (dir, WANT, LABEL = "") => { fs.writeFileSync(out, ""); const r = spawnSync("bash", ["-e", "-c", step], { cwd: dir, env: { ...process.env, WANT, LABEL, GITHUB_OUTPUT: out }, encoding: "utf8" }); return { code: r.status, sha: fs.readFileSync(out, "utf8").trim().replace("sha=", "") }; };
const commit = (msg, v, app) => { if (v) fs.writeFileSync(path.join(d, "config.js"), `window.GYM_CONFIG = { version: "${v}" };\n`); fs.writeFileSync(path.join(d, "app.js"), app); git("add", "-A"); git("commit", "-qm", msg); git("update-ref", "refs/remotes/origin/main", "HEAD"); return git("rev-parse", "HEAD"); };
git("init", "-q"); const at = {};
at["1.143.0"] = commit("1.143.0: a title with its version (#1)", "1.143.0", "a");
commit("A change (#2)", "", "b"); at["1.300.0"] = commit("chore(version): 1.300.0 [skip ci]", "1.300.0", "b");
commit("Next (#3)", "", "c"); at["1.374.0"] = commit("chore(version): 1.374.0 [skip ci]", "1.374.0", "c");
commit("Last (#4)", "", "d"); at["1.375.0"] = commit("chore(version): 1.375.0 [skip ci]", "1.375.0", "d");
for (const v in at) { git("checkout", "-q", "origin/main"); const r = find(d, v); check(`finds ${v}`, r.code === 0 && r.sha === at[v], r); }
git("checkout", "-q", "origin/main"); let r = find(d, at["1.300.0"]); check("a commit id still works", r.code === 0 && r.sha === at["1.300.0"], r);
for (const v of ["1.37", "1.999.0"]) { r = find(d, v); check(`refuses ${v}, which is no version`, r.code === 1 && !r.sha, r); }
git("checkout", "-q", "origin/main"); r = find(d, "", "undo to 1.374.0"); check('the label "undo to 1.374.0" finds that version', r.code === 0 && r.sha === at["1.374.0"], r);
for (const l of ["undo to main", "undo to 1.374.0; id", "undo to $(id)", "undo to 1.374.0\nmain", "verified"]) { r = find(d, "", l); check(`refuses the label ${JSON.stringify(l)}`, r.code === 1 && !r.sha, r); }
{ const cond = (yml.match(/deploy:\n {4}if: >-\n([\s\S]*?)\n {4}runs-on/) || ["", "false"])[1];   // the job's own condition, read as JavaScript
  // an "issues" event as GitHub sends it for a label on an issue
  const go = (o = {}) => { const g = { event_name: "issues", ref: "refs/heads/main", ...o, event: { action: "labeled", issue: { number: 5, state: "open", user: { login: "lemizalifts" } }, label: { name: "undo to 1.374.0" }, sender: { login: "lemizalifts" }, ...o.event } };
    return !!new Function("github", "startsWith", "return " + cond.replace(/\s+/g, " ").trim())(g, (a, b) => String(a || "").toLowerCase().startsWith(b.toLowerCase())); };
  check("the label on an issue starts an undo", go()); check("the button still starts it", go({ event_name: "workflow_dispatch", event: { inputs: { version: "1.374.0" }, sender: { login: "x" } } }));
  check("another account does not, also not on an issue of lemizalifts", !go({ event: { sender: { login: "someone" } } }));
  for (const [n, pull_request] of [["open", { state: "open", merged: false }], ["closed", { state: "closed", merged: false }], ["merged", { state: "closed", merged: true }]]) check(`the label on a pull request (${n}) does not`, !go({ event_name: "pull_request", event: { issue: undefined, pull_request } }));
  check("only a label on an issue and the button start this workflow", (yml.match(/\non:\n([\s\S]*?)\npermissions:/) || [])[1].match(/^ {2}\w+:/gm).join() === "  workflow_dispatch:,  issues:" && /\n {2}issues:\n {4}types: \[labeled\]\n/.test(yml));
  check("another label does not", !go({ event: { label: { name: "verified" } } })); }
let full = false; try { full = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: ROOT, encoding: "utf8" }).trim() === "false"; execFileSync("git", ["rev-parse", "-q", "--verify", "origin/main"], { cwd: ROOT }); } catch (_) { full = false; }
if (full) {
  const real = path.join(tmp, "real"); execFileSync("git", ["clone", "-q", "--shared", "--no-checkout", ROOT, real]);
  execFileSync("git", ["update-ref", "refs/remotes/origin/main", execFileSync("git", ["rev-parse", "origin/main"], { cwd: ROOT, encoding: "utf8" }).trim()], { cwd: real });
  for (const v of ["1.375.0", "1.374.0", "1.300.0", "1.219.0", "1.163.0"]) { r = find(real, v);
    const got = r.sha && execFileSync("git", ["show", r.sha + ":config.js"], { cwd: real, encoding: "utf8" });
    check(`real history: finds ${v}`, r.code === 0 && got.includes(`version: "${v}"`), r); }
}
fs.rmSync(tmp, { recursive: true, force: true });
