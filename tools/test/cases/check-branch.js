/* tools/check-branch.js on a small made-up repository, with a stand-in for the GitHub command. */
const { execFileSync, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const TOOL = path.resolve(__dirname, "../../check-branch.js"), top = fs.mkdtempSync(path.join(os.tmpdir(), "check-branch-")), far = path.join(top, "owner/app.git"), dir = path.join(top, "work"), bin = path.join(top, "bin");
const check = (name, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "  " + JSON.stringify(extra))); if (!ok) process.exitCode = 1; };
const env = { ...process.env, PATH: bin + path.delimiter + process.env.PATH, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@localhost", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@localhost" };
const git = (...a) => execFileSync("git", a, { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const put = files => { for (const f in files) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), files[f]); } };
/* a branch from a start point, with these files, sent to the made-up GitHub */
const branch = (name, files, msg = name, from = "main") => { git("checkout", "-q", "-B", name, from); put(files); git("add", "-A"); git("commit", "-q", "-m", msg); git("push", "-q", "-f", "origin", name); return git("rev-parse", "HEAD"); };
const G = { down: false, open: [], closed: [], issues: {} }, github = () => fs.writeFileSync(path.join(bin, "state.json"), JSON.stringify(G));
const tool = (...a) => { github(); const r = spawnSync(process.execPath, [TOOL, ...a], { cwd: dir, env, encoding: "utf8" }); return { code: r.status, out: r.stdout + r.stderr, has: re => re.test(r.stdout) }; };
const pr = (number, ref, body = "") => ({ number, head: { ref, sha: git("rev-parse", "origin/" + ref) }, body });
const APP = 'const one = 1;\n\n\nconst a = ls.get("gl.old");\n\n\nconst b = settings.units;\n\n\nconst c = ["Log!H5", "Log!A5:AV700", `${t}!A1:Z400`, `\'${NB_TAB}\'!A1:I2000`, `\'Block ${n} Log\'!A5:AV700`, HIST + "!A1:F9"];\n\n\nconst last = 9;\n';
try {
  fs.mkdirSync(far, { recursive: true }); fs.mkdirSync(dir); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, "gh"), `#!${process.execPath}
const G = JSON.parse(require("fs").readFileSync(__dirname + "/state.json")), p = process.argv[3], m = /(issues|pulls)\\/(\\d+)$/.exec(p);
if (G.down) { console.error("no connection"); process.exit(1); }
const r = m ? (m[1] === "issues" ? G.issues[m[2]] : G.open.find(x => x.number === +m[2])) : p.includes("state=open") ? G.open : G.closed;
if (!r) { console.error("Not Found"); process.exit(1); } console.log(JSON.stringify(r));`, { mode: 0o755 });
  execFileSync("git", ["init", "-q", "--bare", far]); git("init", "-q", "-b", "main"); git("remote", "add", "origin", far);
  put({ "app.js": APP, "app.css": "a{}\n", "tools/x.js": "1;\n" }); git("add", "-A"); git("commit", "-q", "-m", "start"); git("push", "-q", "origin", "main");
  const start = git("rev-parse", "HEAD");

  branch("good", { "app.js": APP.replace("last = 9", "last = 10"), "tools/x.js": 'ls.set("gl.test", 1);\n' });
  let r = tool("good"); check("a branch made from main passes, and a new key in the tools does not count", r.code === 0 && r.has(/found no saved data/) && r.has(/RESULT {2}GO$/m), r.out);
  r = tool(); check("with no name it checks the own work", r.code === 0 && r.has(/^good /), r.out);
  put({ "app.css": "b{}\n" }); r = tool(); check("work that is not committed is named", r.has(/not committed/), r.out); git("checkout", "-q", "--", ".");

  branch("data", { "app.js": APP + 'ls.set("gl.fresh", settings.newThing); ls.get("gl.old"); put("Log!BZ5", "Log!H7", `Daily!C${n}`);\n', "app.css": "a{color:red}\n" });
  r = tool("data"); check("new phone data, new sheet cells and a look are found, and only the new ones", r.code === 0 && r.has(/^ASK .*phone: gl\.fresh, settings\.newThing$/m) && r.has(/^ASK .*new cells Log!BZ, Daily!C$/m) && r.has(/^ASK .*look: app\.css$/m) && r.has(/^READ .*save or send/m) && r.has(/Kyle said yes/), r.out);
  /* each form has its own name, and the list must be exact */
  branch("forms", { "app.js": APP + ['get("Log!H5:BA700");', "get(`Log!A${r + 1}:BB${r}`);", 'get("Log!A:BC");', "get(`'${t}'!A1:BD400`);", 'get("Log!A" + r + ":BE" + r);', 'settings["newA"] = 1;', "x = settings?.newB;", 'ls.set("newC", 1);'].join("\n") + "\n" });
  r = tool("forms"); check("a range that gets wider is found in each form that the app can write", r.has(/new cells Log!BA, Log!BB, Log!BC, \(t\)!BD, Log!BE, \(part\)!BE$/m), r.out); check("a setting and a key are found in each form", r.has(/phone: settings\.newA, settings\.newB, newC$/m), r.out);
  branch("reads", { "app.js": APP + 'if (settings.units === "x") y = `<b id="z">${settings.units}</b>`;\n' }); r = tool("reads"); check("a line that only reads a setting does not count as a save", !r.has(/save or send/), r.out);
  branch("tabs", { "app.js": APP + ["get(`'${NB_TAB}'!A1:Z2000`);", "get(`'Block ${n} Log'!A5:BG700`);", 'get(HIST + "!A1:K9");', "get(`${tabOf(t)}!A1:Z400`);"].join("\n") + "\n" });
  r = tool("tabs"); check("each tab name from the code is on its own, also when another tab has that column", r.has(/new cells \(tabOf\(t\)\)!A, \(NB_TAB\)!Z, Block \(n\) Log!BG, \(HIST\)!K, \(tabOf\(t\)\)!Z$/m), r.out);
  const saves = ["delete settings.units;", "settings.units += x;", "settings.units -= 1;", "settings.units ??= 1;", "settings.units ||= 1;", "settings.units++;", "++settings.units;", 'settings["units"] = 2;', "settings[k] = 2;", "settings.units.kg = 2;",
    'api("POST", "/values:batchUpdate", { data });', 'api("PUT", "/values/" + id, v);', "enqueueOnce(setRows());", "settings.units.push(p);", "settings.units[0].nt?.splice(1, 1);", "setSync(true);", "setSyncSoon();", "reqs.push({ addSheet: { properties } });", "localStorage.removeItem(k);", "localStorage[k] = v;"];
  branch("changes", { "app.js": APP + saves.join("\n") + "\n" }); r = tool("changes"); check("each way to change a setting or to send data counts as a save", r.has(new RegExp("^READ +" + saves.length + " changed lines that save", "m")), r.out);
  branch("cells", { "app.js": APP + ['get(tabOf(t) + "!CZ5");', 'get(T[0] + "!CZ5");', 'get(TAB+"!CZ5");', 'get("Log!$CZ$5:$DA$9");'].join("\n") + "\n" });
  r = tool("cells"); check("a tab from a function or a list, no spaces and dollar signs are read too", r.has(/new cells \(tabOf\(t\)\)!CZ, \(T\[0\]\)!CZ, \(TAB\)!CZ, Log!CZ, Log!DA$/m), r.out);
  branch("made", { "app.js": APP + "get(`Log!${colName(48)}${r}`);\nget(`Log!${LAST}5`);\nget('Log!' + colName(3) + 9);\nget('Log!' + LAST2 + r);\n" }); r = tool("made"); check("a column that the code works out is for the reviewer", r.has(/^READ .*code works out: .*colName\(48\).*LAST.*\+ colName.*\+ LAST2/m) && !r.has(/found no saved data/), r.out);
  branch("known", { "app.js": APP + 'get("Log!A9:AV20", "Log!H" + r, `${t}!A7:Z9`, `\'${NB_TAB}\'!A9:I20`, `\'Block ${n} Log\'!A9:AV9`, HIST + "!A3:F3"); x = settings["units"];\nObject.assign(settings, { brandNew: 1 });\n' });
  r = tool("known"); check("known columns in other rows and known settings are not new", !r.has(/^ASK/m), r.out); check("many settings at one time are for the reviewer", r.has(/^READ .*save or send/m), r.out);

  branch("layout", { "SHEET.md": "x\n" }); r = tool("layout"); check("a change of the sheet's own files is found", r.has(/^ASK .*sheet: SHEET\.md/m), r.out);

  /* main moves on */
  branch("clash", { "app.js": APP.replace("one = 1", "one = 2") }); branch("claude/build-7", { "notes.txt": "n\n" }); branch("twice", { "app.js": APP.replace("last = 9;", "last = 9;\nconst extra = 1;") });
  git("checkout", "-q", "main"); put({ "app.js": APP.replace("one = 1;", "one = 3;\nconst extra = 2;") }); git("commit", "-qam", "main moves"); git("push", "-q", "origin", "main");
  G.issues = { 7: { state: "closed", title: "old" }, 8: { state: "open", title: "new" } };
  r = tool("clash"); check("a clash with main stops it and names the file", r.code === 1 && r.has(/^STOP .*does not join with main: app\.js$/m) && r.has(/1 commits behind/), r.out);
  r = tool("twice"); check("two changes that join but do not load stop it", r.code === 1 && r.has(/joins with main$/m) && r.has(/^STOP .*syntax error after the join: app\.js/m), r.out);
  r = tool("good"); check("behind main is fine for the review", r.code === 0 && r.has(/1 commits behind/), r.out);
  r = tool("good", "--merge"); check("behind main stops the merge", r.code === 1 && r.has(/^STOP .*join main, then test again/m), r.out);
  r = tool("claude/build-7"); check("a closed issue of a build branch stops it", r.code === 1 && r.has(/^STOP .*issue 7 is closed/m), r.out);

  const now = git("rev-parse", "main"), MOVED = fs.readFileSync(path.join(dir, "app.js"), "utf8");
  branch("mine", { "app.js": MOVED.replace("last = 9", "last = 11") }, "mine\n\nFixes #8, part of what fixes #7", now); branch("theirs", { "app.js": MOVED.replace("last = 9", "last = 12") }, "theirs", now); branch("apart", { "other.js": "1;\n" }, "apart", now);
  G.open = [pr(3, "mine", "Fixes #8"), pr(4, "theirs"), pr(5, "clash")];
  r = tool("3"); check("a pull request number works; other open work that clashes is named, and work that clashes with main itself is not blamed on it", r.code === 0 && r.has(/^mine /) && r.has(/^READ .*who merges first: .*theirs \(app\.js\)/m) && !r.has(/who merges first:.*(apart|clash)/) && r.has(/not compared.*clash/), r.out);
  check("an open issue is fine, and a closed one from an old commit is only named", r.has(/^OK .*issue 8 is open/m) && r.has(/^READ .*issue 7 is closed/m), r.out);
  r = tool("mine", "--merge"); check("a branch that holds main can merge", r.code === 0, r.out);
  G.open[0].body = "Closes #7"; r = tool("mine"); check("a closed issue in the pull request text stops it", r.code === 1 && r.has(/^STOP .*issue 7/m), r.out);
  G.open = []; G.closed = [{ ...pr(3, "mine"), merged_at: "2026-12-25" }]; r = tool("mine"); check("a version that is merged already stops", r.code === 1 && r.has(/pull request 3 .*merged already/), r.out);

  G.closed = []; G.down = true; r = tool("good"); check("no answer from GitHub is never a GO", r.code === 2 && r.has(/^UNKNOWN .*no connection/m) && !r.has(/RESULT {2}GO/), r.out); r = tool("3"); check("... also for a pull request number", r.code === 2, r.out); G.down = false;
  r = tool("nowhere"); check("a name that does not exist is never a GO", r.code === 2, r.out);
  git("push", "-q", "origin", start + ":refs/heads/empty"); r = tool("empty"); check("a branch with no work stops", r.code === 1 && r.has(/holds no commit/), r.out);
  check("the check leaves the work folder as it was", git("status", "--porcelain") === "" && git("rev-parse", "--abbrev-ref", "HEAD") === "apart");

  /* a short copy, as each thread gets */
  execFileSync("git", ["clone", "-q", "--depth", "1", "-b", "main", "file://" + far, path.join(top, "short")], { env }); github();
  const s = spawnSync(process.execPath, [TOOL, "clash"], { cwd: path.join(top, "short"), env, encoding: "utf8" }); check("a copy with a short history gives the same answer", s.status === 1 && /does not join with main: app\.js/.test(s.stdout), s.stdout + s.stderr);
} finally { fs.rmSync(top, { recursive: true, force: true }); }
