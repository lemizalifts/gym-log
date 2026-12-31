/* Merges a pull request that is tested, reviewed and approved (Kyle 26 Dec). merge.yml runs it on main's copy.
   It runs no code of a pull request. One merge in a run, the oldest first.
   THE LOCK: a change that can touch saved data or the sheet, or that changes the merge rules, is never merged here: the
   lead merges it by hand, and saved data or the sheet only after Kyle's own yes (except the new-entries fix in CONTRIBUTING.md, rule 5). When this file is not sure, it holds. Any error or empty answer = no merge.
   To stop every merge: put the label "merge-stop" on an open issue. To stop one: put the label "hold" on the pull request.
   Run: R=<owner/repo> node tools/merge-gate.js [--dry]   (needs gh and git; --dry = no merge and no comment; WAIT=0 makes the pauses short) */
const { execFileSync, spawnSync } = require("child_process"), path = require("path"), { touches } = require("./check-branch.js"), STACKS = require("./stacks.js");
const R = process.env.R, DRY = process.argv.includes("--dry"), SLOW = process.env.WAIT === "0" ? 0.001 : 1, OWNER = "lemizalifts";
const run = (c, a) => execFileSync(c, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28, timeout: 60000 });
const git = (...a) => run("git", ["-c", "core.quotePath=false", ...a]).trim(), lines = s => s.split("\n").filter(Boolean), sleep = s => new Promise(r => setTimeout(r, s * 1000 * SLOW));
const said = e => String(e.stderr || e.message).trim().split("\n")[0].slice(0, 160);
// an answer that ok() refuses counts as no answer; each question is asked 3 times
const api = async (what, ok) => { let why; for (const s of [5, 15, 0]) { try { const v = JSON.parse(run("gh", ["api", `repos/${R}/${what}`])); if (ok(v)) return v; why = "nothing usable"; } catch (e) { why = said(e); } if (s) await sleep(s); }
  throw new Error(`GitHub gave no usable answer for ${what.split("?")[0]}: ${why}`); };

/* ---- the lock ---- */
// the rules, their tests, and the scripts that Deploy runs with write rights or that make the live app.js
// Also what can make a check green: hidden files (.gitleaks.toml), packages that Node finds before the real ones, all of tools/test but its cases
const RULES = /^(\.github\/|(.*\/)?(\.[^/]+|package(-lock)?\.json)$|(.*\/)?node_modules\/|CONTRIBUTING\.md$|tools\/(merge-gate|stacks|check-branch|release-gate|stamp|strip|coach-replay|vendor-check)\.js$|tools\/ci\/|tools\/test\/(?!cases\/)|tools\/test\/cases\/(merge-gate|stacks|check-branch|release-gate|stamp-[\w-]+|live-wait|ci-pins)\.js$)/;
/* The functions that build or write a sheet row or a saved value. A changed line that names one, or that is inside one, holds
   the change. "file:name" = the name is a common word, so only the lines inside it count. The test checks that each one exists.
   The lock does not see a changed number, such as a coach rule, that a writer saves later: the reviewer says "data:yes" for that. */
const WRITERS = `app.js:ls bigPut bigTooBig saveSettings qKeep qMerge qClear qSent parkAdd parkOf strPut enqueue enqueueOnce rowKeys rowsCheck logPlace logSent logLost logCheck machPlace
  cardioPlace awPlace setFresh app.js:flush growFor queueOnto dataSafe cellSafe textSafe app.js:colIdx runUpgrades UPGRADES LAYOUT_BASE SET1IX HARDW migVW migHunger
  ensureGrid ensureEq5Cols ensureEnjoyCol ensureLastSetCol ensureMarksCol setNum boxKg lbKg loadOut rowVals setLoads sideStr varStr vrJoin nowStamp cacheLog writeLog
  writeLog1 mergeRemote markSessionDone unmarkSessionDone lastSetWrite enjoySet marksWrite marksSync setMark queueCell saveCells saveMach saveTapeLocal setTodayWeight
  nutriApply setPlain swapForward addExercise ensureLibrary libCredRanges setEx setMods setVariant setPlan setLpd setTop setRows setMerge setSync gymRowOf gymSync
  gymDropGo addGym stampGym stampSession fixOldDays nbFinish setupSheet cardioTab cdClick addRow addRow1 iSave gSave str.js:apply str.js:save str.js:send
  str.js:append str.js:addTab saveSet cardmaker.js:sync saveHistory deleteAll sheetFix awWrite awLate awBack wkPut wkMove savePlan0 writePlan pbSave nbGo obFinish goalsSave
  STR_HEAD HIST_HEAD CARDIO_HEAD LOG_HEAD GYM_HEAD cardmaker.js:HEAD cardmaker.js:TAB NB_TAB VSEP SET_SKIP app.js:D0 
  app.js:MARKC app.js:api app.js:gfetch app.js:isoDay app.js:fr tt.js:save plan-tools.js:save plan-tools.js:send import.js:send extras.js:setX`.split(/\s+/);
// short names that write in one file: a line there that names one counts too
const HERE = { "str.js": "save|send|append|apply", "tt.js": "save", "plan-tools.js": "save|send", "coach-gym.js": "save", "import.js": "send", "extras.js": "setX", "cardmaker.js": "sync" };
const word = file => new RegExp(`(?<![\\w$])(${WRITERS.filter(w => !w.includes(":")).join("|")}${HERE[file] ? "|" + HERE[file] : ""})(?![\\w$])`);
const CELLS = /\b(range|values)\s*:|\blocalStorage\b|\bindexedDB\b|(\bS\(\)|\bsettings)(\??\.\w+|\[[^\]]*\])+ *([-+*]|\|\||\?\?)?=(?![=>])|\bdelete (S\(\)|settings)\b/;
const FUNC = /^(\s*)(?:async )?(?:function (\w+)|const (\w+) = .*=> \{$|.*\baddEventListener\("(\w+)".*=> \{$)/, deep = l => /^\s*/.exec(l)[0].length;
/* for each line of a file: the function that it is inside, when that is a listed one or one that calls a listed one ("Pull
   request 662" changed only which rows awOff gives to the function that writes them). The indent of the lines gives the end. */
const inside = (file, text) => { const WORDS = word(file), at = [], L = text.split("\n"), names = new Set(WRITERS.filter(w => !w.includes(":") || w.startsWith(file + ":")).map(w => w.split(":").pop()));
  const end = i => { let k = i + 1; while (k < L.length && (!L[k].trim() || deep(L[k]) > deep(L[i]))) k++; return /^\s*[}\])]/.test(L[k] || "") ? k : k - 1; };
  L.forEach((l, i) => { const own = [...l.matchAll(/(?:function |const |let |var |, )(\w+)(?:\(| = )/g)].map(m => m[1]).find(n => names.has(n)), f = FUNC.exec(l); if (!own && !f) return;
    const e = end(i); if (own || L.slice(i, e + 1).some(x => WORDS.test(x) || CELLS.test(x))) for (let k = i; k <= e; k++) at[k] = own || at[k] || f[2] || f[3] || "a handler of " + f[4]; }); return at; };
// what the merge of head changes on main: the reasons to hold it (none = []), the files, and if it changes the look
const lock = (main, head) => {
  const tree = git("merge-tree", "--write-tree", "--no-messages", main, head).split("\n")[0];   // fails when they do not join
  const files = lines(git("diff", "--name-only", "--no-renames", main, tree)), hold = []; let look = false;
  if (!files.length) throw new Error("git found no change");
  const rules = files.filter(f => RULES.test(f)); if (rules.length) hold.push("it changes the merge rules or the release: " + rules.slice(0, 3).join(", "));
  const gone = lines(git("diff", "--name-only", "--no-renames", "--diff-filter=D", main, tree)).filter(f => /^tools\/test\/cases\//.test(f)); if (gone.length) hold.push("it removes a test: " + gone.slice(0, 3).join(", "));
  if (lines(git("diff", "--name-only", "--text", "-G", "gitleaks:allow", main, tree)).length) hold.push("it tells the secret scan to pass over a line");
  // each ASK or READ holds, except the two about the look: a new kind of line in check-branch.js then holds too
  touches(main, main, tree, (kind, text) => { if (/^the look: /.test(text)) look = true; else if (kind !== "OK" && !/ draw something on the screen$/.test(text)) hold.push(text.replace(/, for example: .*/s, "")); });
  const hits = [], fresh = lines(git("diff", "--name-only", "--no-renames", "--diff-filter=A", main, tree)).filter(f => /^[^/]+\.(js|mjs|html)$/.test(f)); if (fresh.length) hold.push("it adds a file to the app: " + fresh.join(", "));
  for (const f of files.filter(f => /\.(js|mjs|html)$/.test(f) && !/^(tools|tests)\//.test(f))) {
    const WORDS = word(f), at = c => lines(git("ls-tree", "--name-only", c, "--", f)).length ? inside(f, run("git", ["show", `${c}:${f}`])) : [], was = at(main), is = at(tree); let a = 0, b = 0, hit = "";
    for (const l of run("git", ["diff", "-U0", "--text", "--no-renames", main, tree, "--", f]).split("\n")) {
      const h = /^@@ -(\d+)\S* \+(\d+)/.exec(l); if (h) { a = +h[1]; b = +h[2]; continue; } if (!(a || b) || !/^[+-]/.test(l) || hit) continue;
      const n = l[0] === "-" ? was[a++ - 1] : is[b++ - 1], w = WORDS.exec(l) || CELLS.exec(l); hit = w ? w[1] || w[0] : n || (f === "config.js" && !/^.\s*version:/.test(l) ? "a setting" : /^(cardmaker|import|exercises)\.js$/.test(f) ? "a saved card, history row or lift name" : ""); }
    if (hit) hits.push(`${hit} in ${f}`); }
  if (hits.length) hold.push("it changes code that writes the sheet or saved data: " + hits.slice(0, 4).join(", "));
  return { hold, look, files };
};

/* ---- main is quiet: why no pull request can merge now, "" = it can ---- */
const RUNS = v => Array.isArray(v.workflow_runs), ours = r => r.head_branch === "main";
const busy = async () => {
  if ((await api("issues?labels=merge-stop&state=open&per_page=1", Array.isArray)).length) return "an open issue has the label merge-stop";
  const last = {};
  for (const [name, file] of [["Deploy", "deploy.yml"], ["Live check", "live-check.yml"]]) {
    const all = (await api(`actions/workflows/${file}/runs?branch=main&per_page=50`, v => RUNS(v) && v.workflow_runs.some(ours))).workflow_runs.filter(ours).sort((a, b) => b.id - a.id);
    if (all.some(r => r.status !== "completed")) return `${name} runs or waits`;
    const r = last[name] = all.find(r => !["cancelled", "skipped"].includes(r.conclusion)); if (!r || r.conclusion !== "success") return `the newest ${name} is ${r ? r.conclusion : "missing"}`; }
  const dep = last.Deploy, live = last["Live check"]; if (live.display_title !== "Live check of Deploy " + dep.id && !(Date.parse(live.created_at) >= Date.parse(dep.updated_at))) return "the newest Deploy has no Live check yet";
  // a merge right after a Rollback would put the bad version live again
  const undo = await api(`actions/workflows/rollback.yml/runs?created=%3E%3D${dep.created_at}&per_page=100`, v => RUNS(v) && v.total_count <= 100);
  if (undo.workflow_runs.some(r => r.conclusion !== "skipped")) return "a Rollback ran after the newest Deploy: the lead makes the next release";
  const wait = lines(git("log", "--first-parent", "--format=%ae%x09%s", `${dep.head_sha}..refs/remotes/origin/main`)).filter(l => !/^\S*github-actions\[bot\]@\S*\tchore\(version\):/.test(l));
  return wait.length ? "main holds a merge that no Deploy released: the lead starts Deploy" : "";
};

/* ---- one pull request ---- */
// the link needs a real id, not "..."
const KYLE = /^Kyle's yes: (https:\/\/claude\.ai\/(?=\S*[\w-]{15})[\w./?#=&%-]+)\s*$/m, SAFE = /^Safe fix: `?(tools\/test\/cases\/[\w-]+\.js)`?\s*$/m;
const fetchAll = () => git("fetch", "--quiet", "--no-tags", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*");
const decide = async n => {
  const p = await api("pulls/" + n, v => v.number === n && v.head && v.base && v.user), sha = p.head.sha, is = (kind, why, tell = false) => ({ kind, why, tell, n, sha, title: p.title });
  if (p.state !== "open") return is("WAIT", "it is not open"); if (p.base.ref !== "main") return is("HOLD", "it does not go to main");
  if (!p.head.repo || p.head.repo.full_name !== R) return is("HOLD", "it comes from a fork"); if (p.user.login !== OWNER) return is("HOLD", `its author is not ${OWNER}`);
  if (p.draft !== false) return is("WAIT", "it is a draft");
  for (const name of ["test", "secrets", "coach-replay", "break-it"]) {
    // another label starts a Break-it that is skipped: the run before it on this version counts.
    // filter=all, or a red one that ran again and was then cancelled is not in the answer
    const c = (await api(`commits/${sha}/check-runs?check_name=${name}&filter=all&per_page=100`, v => Array.isArray(v.check_runs))).check_runs.filter(x => x.name === name && x.app && x.app.slug === "github-actions" && !(name === "break-it" && x.conclusion === "skipped")).sort((a, b) => b.id - a.id)[0];
    if (!c || c.status !== "completed" || c.conclusion !== "success") return is("WAIT", `${name} is ${c ? c.conclusion || c.status : "missing"}`); }
  // the review = the newest comment of OWNER, in the agreed form: threads cannot set a commit status. Any later comment of OWNER stops the
  // merge until a new review, so a fault in other words never leaves an older VERIFIED in force
  const all = []; for (let k = 1, more = [1]; more.length; k++) all.push(...(more = await api(`issues/${n}/comments?per_page=100&page=${k}`, Array.isArray)));
  const last = all.filter(c => c.user && c.user.login === OWNER).sort((a, b) => b.id - a.id)[0], v = last && last.body || "";
  if (!v.includes(sha)) return is("WAIT", "the newest comment is no review of this version");
  const text = v.startsWith(`REVIEW ${sha} `) ? v.split("\n")[0].slice(48).trim() : "";
  const ok = /^VERIFIED data:no sheet:no look:(no|yes)$/.exec(text), hold = why => is("HOLD", why, /^VERIFIED\b/.test(text) || /\b(data|sheet):yes\b/.test(text));
  if (!ok) return hold(/^CONCERN\b/.test(text) ? "the review found a fault" : /data:yes/.test(text) ? "the review says that it changes saved data" : /sheet:yes/.test(text) ? "the review says that it changes the sheet" : "the review text is not in the agreed form");
  if (!Array.isArray(p.labels) || p.labels.some(l => l.name === "hold")) return hold("it has the label hold");
  if (/^batch\b/i.test(p.title)) return hold("a joined group needs a merge commit");
  if (/^chore\(version\)/.test(p.title)) return hold("only Deploy uses the title chore(version)");
  if (git("rev-parse", "--verify", "refs/remotes/origin/" + p.head.ref) !== sha) return is("WAIT", "the branch moved");
  // first the general check, so that a clash with main has a clear reason
  const c = spawnSync(process.execPath, [path.join(__dirname, "check-branch.js"), String(n)], { encoding: "utf8", timeout: 180000, maxBuffer: 1 << 28 }), out = c.stdout || "", stop = /^STOP +(.*)$/m.exec(out);
  if (stop) return hold("check-branch.js stops it: " + stop[1]);
  if (c.status !== 0 || /^UNKNOWN/m.test(out) || !/^RESULT {2}GO/m.test(out) || !out.includes(` ${sha.slice(0, 8)}, main `)) return is("WAIT", "check-branch.js gave no clear answer");
  const L = lock("refs/remotes/origin/main", sha); if (L.hold.length) return hold(L.hold.join("; "));
  const body = (p.body || "").replace(/<!--[^]*?(-->|$)/g, ""), yes = KYLE.exec(body), safe = SAFE.exec(body);
  if (!yes) { if (!safe) return hold("its text has no line with Kyle's yes and no safe fix"); if (ok[1] === "yes" || L.look) return hold("a safe fix cannot change the look");
    if (!L.files.includes(safe[1]) || !git("ls-tree", sha, "--", safe[1])) return hold(`it does not change ${safe[1]}`); }
  if (STACKS.isCode(L.files)) {
    const runs = (await api(`commits/${sha}/check-runs?check_name=red-green&filter=all&per_page=100`, v => Array.isArray(v.check_runs))).check_runs;
    const miss = STACKS.judge({ title: p.title, body: p.body, comments: all, sha, files: L.files, redGreen: STACKS.newest(runs, "red-green") }), why = miss.map(m => m.why).join("; ");
    if (miss.length) return miss.every(m => m.wait) ? is("WAIT", why) : hold(why); }
  return { ...is("PASS", yes ? "Kyle said yes" : "safe fix"), note: yes ? "Kyle's yes: " + yes[1] : "Safe fix: " + safe[1] };
};

const say = (v, why = v.why) => console.log(`${v.kind} #${v.n} ${v.title || ""}: ${why}`);
const tell = async v => { const mark = `<!-- held ${v.sha} -->`, why = v.why.replace(/[@<>*\r\n]/g, " ").slice(0, 300);
  if (run("gh", ["api", "--paginate", `repos/${R}/issues/${v.n}/comments?per_page=100`, "--jq", ".[].body"]).includes(mark)) return;
  run("gh", ["api", `repos/${R}/issues/${v.n}/comments`, "-f", `body=**Held: ${why}.** The lead checks it and merges it by hand. A change to saved data or the sheet needs Kyle's own yes first, except the new-entries fix in CONTRIBUTING.md, rule 5.\n${mark}\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_`]); };
const merge = async v => {
  const title = v.title.replace(/\[\s*(skip|no|ci|actions)[\s-]*(ci|skip|actions)?\s*\]|\*\*\*NO_CI\*\*\*|skip-checks:\s*\w+/gi, "").replace(/\s+/g, " ").trim() + ` (#${v.n})`;
  try { run("gh", ["api", "-X", "PUT", `repos/${R}/pulls/${v.n}/merge`, "-f", "merge_method=squash", "-f", "sha=" + v.sha, "-f", "commit_title=" + title, "-f", "commit_message=" + v.note]); }
  catch (e) { const p = await api("pulls/" + v.n, x => x.number === v.n); if (!p.merged_at) throw new Error(`GitHub did not merge #${v.n}: ${said(e)}`); }   // merged, but the answer was lost
  console.log(`MERGED #${v.n} at ${v.sha.slice(0, 7)}`); let why;
  for (const s of [5, 15, 30, 60, 0]) { try { run("gh", ["api", "-X", "POST", `repos/${R}/actions/workflows/deploy.yml/dispatches`, "-f", "ref=main"]); console.log("Deploy started"); return; } catch (e) { why = said(e); } if (s) await sleep(s); }
  throw new Error(`#${v.n} is merged but Deploy did not start: start Deploy by hand on main. ${why}`);
};

const main = async () => {
  if (!/^[\w.-]+\/[\w.-]+$/.test(R || "")) throw new Error("R is not set"); let bad = 0;
  const open = await api("pulls?state=open&sort=created&direction=asc&per_page=100", Array.isArray); fetchAll(); const stop = await busy(), all = [];
  const judge = async n => { try { return await decide(n); } catch (e) { bad++; return { kind: "WAIT", n, why: "no clear answer: " + said(e) }; } };
  for (const { number } of open.sort((a, b) => a.number - b.number)) { const v = await judge(number); all.push(v); say(v, v.kind === "PASS" && stop ? v.why + ", but it waits: " + stop : v.why); }
  if (!open.length) console.log("No open pull request."); if (stop) console.log("No merge now: " + stop);
  if (!DRY) for (const v of all.filter(v => v.kind === "HOLD" && v.tell)) try { await tell(v); } catch (e) { bad++; console.log(`No comment on #${v.n}: ${said(e)}`); }
  const first = all.find(v => v.kind === "PASS");
  if (first && !stop && !DRY) {   // the look at the others took time: ask everything again for the one that merges
    fetchAll(); const v = await judge(first.n), now = await busy();
    if (v.kind !== "PASS" || v.sha !== first.sha || now) console.log(`No merge of #${v.n}: ${now || (v.kind === "PASS" ? "the branch moved" : v.why)}`); else await merge(v); }
  if (bad) process.exitCode = 1;
};
module.exports = { lock, inside, WRITERS };
if (require.main === module) main().catch(e => { console.log("FAIL no merge: " + e.message); process.exit(1); });
