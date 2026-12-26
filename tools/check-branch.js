/* Can this branch go to the review, or to the merge? Under a minute; it runs no code of the branch.
   Run in the repo root:  node tools/check-branch.js [branch or pull request number] [--merge]
     no branch = your own work, as committed (HEAD). --merge = the last check before the merge: main must be in the branch.
   STOP = do not review or merge. ASK = Kyle must have said yes to this. READ = the reviewer looks at these lines.
   UNKNOWN = git or GitHub did not answer. Exit code: 0 = no STOP and no UNKNOWN, 1 = STOP, 2 = UNKNOWN. */
const { spawnSync } = require("child_process");
const run = (cmd, args, input) => spawnSync(cmd, args, { encoding: "utf8", input, maxBuffer: 1 << 28, timeout: 60000 });
const git = (...a) => { const r = run("git", ["-c", "core.quotePath=false", ...a]); if (r.status !== 0) throw new Error("git " + a[0] + ": " + (r.stderr || "").trim().split("\n").pop()); return r.stdout.trim(); };
const lines = s => s.split("\n").filter(Boolean), uniq = a => [...new Set(a)], some = (a, n = 6) => a.slice(0, n).join(", ") + (a.length > n ? ` and ${a.length - n} more` : "");
const MAIN = "refs/remotes/origin/main", DAY = 864e5, FRESH = 3 * DAY;
const args = process.argv.slice(2), merging = args.includes("--merge"), arg = args.find(a => !a.startsWith("--"));
const out = [], say = (kind, text) => { out.push(kind); console.log(kind.padEnd(8) + text); };
const slug = () => (/[/:]([^/:]+\/[^/]+?)(?:\.git)?$/.exec(git("remote", "get-url", "origin")) || [])[1];
const gh = path => { const r = run("gh", ["api", `repos/${slug()}/${path}`]); if (r.status !== 0) throw new Error("GitHub: " + (r.stderr || r.error || "no answer").toString().trim().split("\n").pop()); return JSON.parse(r.stdout); };
/* the files that clash when b joins a, [] when they join */
const clash = (a, b) => { const r = run("git", ["-c", "core.quotePath=false", "merge-tree", "--write-tree", "--name-only", "--no-messages", a, b]); if (r.status > 1 || r.status === null) throw new Error("git merge-tree: " + r.stderr.trim()); const l = lines(r.stdout); return { tree: l[0], files: r.status ? uniq(l.slice(1)) : [] }; };

/* what the change touches; the tools and tests are not the app. tools/merge-gate.js asks this too */
const touches = (base, main, me, say) => {
  const files = lines(git("diff", "--name-only", base, me)).filter(f => !/^(tools|tests|\.github)\//.test(f)), APP = ["--", "*.js", ":!tools", ":!tests"];
  const diff = lines(git("diff", "-U0", "--text", "--no-renames", base, me, ...APP)).filter(l => /^[+-](?![+-]{2} )/.test(l)), added = diff.filter(l => l[0] === "+").join("\n");
  /* the words of one kind in the added lines that main does not have */
  const fresh = (re, clean = x => x.replace(/["'`]/g, "")) => { const r = run("git", ["grep", "-hoE", re, main, ...APP]); if (r.status > 1) throw new Error("git grep: " + r.stderr); const has = new Set(lines(r.stdout).map(clean)); return uniq((added.match(new RegExp(re, "g")) || []).map(clean)).filter(x => !has.has(x)); };
  const keys = [...fresh("[\"'`]g[lk]\\.[A-Za-z0-9_.]+"), ...fresh("settings([?]?[.]|([?][.])?[[][\"'`])[A-Za-z_][A-Za-z0-9_]*", x => "settings." + /\w+$/.exec(x)[0]), ...fresh("(ls[.]set|setItem)[(][\"'`][A-Za-z0-9_.]+", x => /[\w.]+$/.exec(x)[0]).filter(x => !/^g[lk]\./.test(x)), ...fresh("Store\\.set\\([\"'`][A-Za-z0-9_]+")];
  if (keys.length) say("ASK", "new saved data on the phone: " + some(keys, 12));
  /* a cell address gives its tab with the first and the last column: Log!A5:AV700 is Log!A and Log!AV. A tab name from the code keeps the name of its variable: (NB_TAB)!A */
  const TAB = "([A-Za-z_][A-Za-z0-9_.]*([(][^()]*[)]|[[][A-Za-z0-9_.]+\\])* *[+] *[\"'`]|([$][{][^}]*[}]|[A-Za-z0-9 ])+)'?!", ROW = "([$]?[0-9]+|[$][{][^}]*[}]|[\"'`]([^\"'`]{1,60}[\"'`])?)", END = ":([$]?[A-Z]{1,2}|[$][{][^}]*[}])";
  const tabOf = x => x.slice(0, x.lastIndexOf("!")).replace(/^(.+?) *\+ *["'`]$/, "($1)").replace(/\$\{([^}]*)\}/g, "($1)").replace(/'$/, "").trim();
  const cell = n => x => { const at = x.lastIndexOf("!"), m = /^!\$?([A-Z]{1,2}).*?(?::\$?([A-Z]{1,2}|\$\{.*))?$/.exec(x.slice(at)); return m && m[n] ? tabOf(x) + "!" + m[n] : ""; }, addr = `${TAB}[$]?[A-Z]{1,2}(${ROW}(${END})?|${END})`;
  const cols = uniq([...fresh(addr, cell(1)), ...fresh(addr, cell(2)), ...fresh("[\"'`]:[$]?[A-Z]{1,2}[\"'`0-9$]", x => "(part)!" + /[A-Z]+/.exec(x)[0])].filter(Boolean)), sheet = files.filter(f => /^(template\.json|SHEET\.md)$/.test(f)), layout = diff.filter(l => /\b(UPGRADES|LAYOUT_BASE)\b/.test(l)).length;
  if (cols.length || sheet.length || layout) say("ASK", "sheet: " + [cols.length && "new cells " + some(cols, 12), ...sheet, layout && "the list of layout steps"].filter(Boolean).join("; "));
  const save = diff.filter(l => /\bls\.(set|del)\(|\b(enqueue\w*|saveSettings|flush|(set|gym)Sync(Soon)?)\(|\bapi\(\s*["'`](POST|PUT|PATCH|DELETE)\b|\bmethod:\s*["'`](POST|PUT|PATCH|DELETE)\b|\baddSheet\b|\bqueue\s*=|\bqueue\.(push|splice|shift|length\s*=)|\bindexedDB\b|\bsetItem\(|\blocalStorage(\[|\.(removeItem|clear)\()|\bsettings(\??\.\w+|(\?\.)?\[[^\]]*\])+\??\.(push|unshift|splice|pop|shift|sort|reverse|fill)\(|Object\.assign\(settings\b|\bsettings(\.\w+|\[[^\]]*\])+\s*((\?\?|\|\||&&|[-+*/%])?=[^=>]|\+\+|--)|(\bdelete\s+|\+\+|--)settings\b|Store\.(put|set)\(/.test(l));
  if (save.length) say("READ", `${save.length} changed lines that save or send data, for example: ${save[0].slice(0, 140)}`);
  const made = fresh("[A-Za-z0-9}\"'`]'?!([$][{][^}]*[}]|[\"'`] *[+] *[A-Za-z_][A-Za-z0-9_.]*[(]?)", x => x);
  if (made.length) say("READ", "a sheet column that the code works out: " + some(made.map(x => x.slice(0, 60))));
  const look = files.filter(f => /\.css$|^(icons|fonts|cards|pics)\/|\.svg$/.test(f)), html = diff.filter(l => /class="|style="|<svg/.test(l)).length + files.filter(f => /\.html$/.test(f)).length;
  if (look.length) say("ASK", "the look: " + some(look)); if (html) say("READ", `${html} changed lines or pages draw something on the screen`);
  if (!keys.length && !cols.length && !sheet.length && !layout && !save.length && !made.length && !look.length && !html) say("OK", "found no saved data change, no sheet cell and no look");
};
const check = () => {
  git("fetch", "--quiet", "--no-tags", "--prune", ...(git("rev-parse", "--is-shallow-repository") === "true" ? ["--unshallow"] : []), "origin", "+refs/heads/*:refs/remotes/origin/*");
  let open = null, closed = [];
  try { open = gh("pulls?state=open&per_page=100"); closed = gh("pulls?state=closed&sort=updated&direction=desc&per_page=100"); } catch (e) { say("UNKNOWN", e.message); }
  const byNo = /^#?\d+$/.test(arg || "") && +arg.replace("#", "");
  const name = byNo ? gh("pulls/" + byNo).head.ref : arg ? arg.replace(/^origin\//, "") : git("rev-parse", "--abbrev-ref", "HEAD");
  const me = git("rev-parse", "--verify", arg ? "refs/remotes/origin/" + name : "HEAD"), main = git("rev-parse", MAIN), base = git("merge-base", main, me);
  console.log(`${name} ${me.slice(0, 8)}, main ${main.slice(0, 8)}, ${merging ? "before the merge" : "before the review"}`);
  if (!arg && git("status", "--porcelain")) say("READ", "changes that are not committed are not in this check");
  if (base === me) say("STOP", "the branch holds no commit that main does not have");

  const joined = clash(main, me), behind = +git("rev-list", "--count", me + ".." + main);
  if (joined.files.length) say("STOP", "does not join with main: " + some(joined.files)); else say("OK", "joins with main");
  if (behind && merging) say("STOP", `${behind} commits behind main: join main, then test again`); else say("OK", behind + " commits behind main");
  /* two changes can join with no clash and still not load, for example when both add the same const */
  if (!joined.files.length) { const broken = lines(git("diff", "--name-only", "--diff-filter=d", main, joined.tree)).filter(f => /\.js$/.test(f)).filter(f => run(process.execPath, ["--check", "-"], git("show", joined.tree + ":" + f)).status);
    if (broken.length) say("STOP", "syntax error after the join: " + some(broken)); }

  if (open) {
    const pr = open.find(p => p.head.ref === name), done = !pr && closed.find(p => p.head.ref === name && p.head.sha === me);
    if (done) say("STOP", `pull request ${done.number} of this version is ${done.merged_at ? "merged" : "closed"} already`);
    /* a commit can come from another branch that is merged already, so only the branch name and the pull request text stop it */
    const named = t => [...t.matchAll(/\b(?:fix(?:e[sd])?|close[sd]?|resolve[sd]?):?\s+#(\d+)/gi)].map(m => m[1]);
    const own = [...((/^claude\/build-(\d+)$/.exec(name) || []).slice(1)), ...named(pr && pr.body || "")];
    for (const n of uniq([...own, ...named(git("log", "--format=%B", base + ".." + me))]))
      try { const i = gh("issues/" + n); say(i.state === "open" ? "OK" : own.includes(n) ? "STOP" : "READ", `issue ${n} is ${i.state}: ${i.title}`); } catch (e) { say("UNKNOWN", `issue ${n}. ${e.message}`); }
    /* the others: every open pull request, and new work with no pull request yet */
    const now = Date.now(), refs = lines(git("for-each-ref", "--format=%(refname:lstrip=3) %(objectname) %(committerdate:unix)", "refs/remotes/origin")).map(l => l.split(" ")).filter(([n]) => n !== "main" && n !== "HEAD" && n !== name);
    const others = refs.filter(([n, sha, at]) => open.some(p => p.head.ref === n) || now - at * 1000 < FRESH && !closed.some(p => p.head.sha === sha) && git("merge-base", main, sha) !== sha);
    const bad = [], old = [];
    if (joined.files.length) say("OK", "other open work not compared: join main first"); else {
    for (const [n, sha] of others) { if (clash(main, sha).files.length) { old.push(n); continue; } const c = clash(me, sha).files; if (c.length) bad.push(`${n} (${some(c, 3)})`); }
    if (bad.length) say("READ", "clashes with other open work, so agree who merges first: " + bad.join("; ")); else say("OK", `joins with the other open work (${others.length - old.length} branches)`);
    if (old.length) say("OK", "not compared, because they do not join with main themselves: " + some(old)); }
  }

  touches(base, main, me, say);
};
module.exports = { touches };
if (require.main === module) {
  try { check(); } catch (e) { say("UNKNOWN", e.message); }
  const code = out.includes("STOP") ? 1 : out.includes("UNKNOWN") ? 2 : 0;
  console.log(code === 1 ? "RESULT  STOP" : code ? "RESULT  UNKNOWN, run it again" : `RESULT  GO${out.includes("ASK") ? ", if Kyle said yes to each ASK line" : ""}`);
  process.exit(code);
}
