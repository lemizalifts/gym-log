/* Stops a release when a merged pull request in it had no green "break-it" on its last commit (Kyle 25 Dec). deploy.yml
   runs it just before the deploy, on the commit that ships. main has no required checks, because the version commit could
   not pass them. Rollback does not use it, so an undo always works.
   Looks at every commit since the last good Deploy: a stopped change must not go out with the next one. A later pull request
   whose Break-it is green and began after that merge releases it (break-it.yml excuses only a fault that is live, so not
   the fault of a stopped change). After a Break-it that is not green (red, or running again) it must also say "Repairs #N" or "Reverts #N" in its title or text:
   each pull request gets another random sample, so a green one alone does not prove that the fault is gone.
   It also stops a merged pull request without the proof of the four stacks (tools/stacks.js), so a merge by hand has no side
   door. To release: add the missing part to that pull request, then start Deploy again. A revert needs no proof.
   Never waits for a Break-it that still runs: it holds the lock that an undo needs.
   Run: R=<owner/repo> [BASE=<commit>] [SHA=<commit>] node tools/release-gate.js   (needs gh; WAIT=0 makes the pauses short) */
const { execFileSync } = require("child_process"), STACKS = require("./stacks.js"), R = process.env.R, SLOW = process.env.WAIT === "0" ? 0.001 : 1;
const run = (c, a) => execFileSync(c, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26, timeout: 60000 });
const lines = (...a) => run("git", a).split("\n").filter(Boolean), sleep = s => new Promise(r => setTimeout(r, s * 1000 * SLOW));
// an empty or failed answer is asked again after 5, 10, 20, 40 and 60 s; then the release stops
// "none" = what to return when GitHub answers twice that there is nothing: that is an answer, not a fault
const api = async (what, ok = () => true, none) => { let why, empty = 0; for (const s of [5, 10, 20, 40, 60, 0]) {
  try { const v = JSON.parse(run("gh", ["api", `repos/${R}/${what}`])); if (ok(v)) return v; why = "nothing found"; if (none && ++empty === 2) return none; } catch (e) { why = String(e.stderr || e.message).trim().split("\n")[0]; }
  if (s) await sleep(s); } throw new Error(`GitHub gave no usable answer for ${what}: ${why}`); };
// the newest Break-it that decided something; "skipped" (no label) and "cancelled" decide nothing.
// filter=all: with the default, a red one that was run again and then cancelled is not in the answer
const breakIt = async head => (await api(`commits/${head}/check-runs?check_name=break-it&filter=all&per_page=100`, v => Array.isArray(v.check_runs))).check_runs
  .filter(x => x.app.slug === "github-actions" && !["skipped", "cancelled"].includes(x.conclusion)).sort((a, b) => b.id - a.id)[0];
const all = async what => { const list = []; let k = 1, more; do list.push(...(more = await api(`${what}?per_page=100&page=${k++}`, Array.isArray))); while (more.length === 100); return list; };
const stacks = async pr => { if (STACKS.undo(pr.title, pr.body || "")) return "";   // first, so that a failed read cannot stop an undo
  const files = (await all(`pulls/${pr.number}/files`)).flatMap(f => [f.filename, f.previous_filename || f.filename]); if (!STACKS.isCode(files)) return "";
  const { check_runs } = await api(`commits/${pr.head.sha}/check-runs?check_name=red-green&filter=all&per_page=100`, v => Array.isArray(v.check_runs));
  return STACKS.judge({ title: pr.title, body: pr.body, comments: await all(`issues/${pr.number}/comments`), sha: pr.head.sha, files, redGreen: STACKS.newest(check_runs, "red-green") }).map(m => m.why).join("; "); };
(async () => {
  const sha = lines("rev-parse", process.env.SHA || "HEAD")[0];
  const base = process.env.BASE || (await api("actions/workflows/deploy.yml/runs?branch=main&status=success&per_page=1", v => v.workflow_runs && v.workflow_runs[0])).workflow_runs[0].head_sha;
  run("git", ["merge-base", "--is-ancestor", base, sha]);
  const own = lines("log", "--first-parent", "--format=%H%x09%ae%x09%ct%x09%s", `${base}..${sha}`).map(l => l.split("\t")).filter(([, mail, , s]) => !(/github-actions\[bot\]@/.test(mail) && s.startsWith("chore(version):")));
  const names = (l, n) => new RegExp(`\\b(repairs|reverts)\\s+(${R})?#${n}\\b`, "i").test(l.words), takesBack = (l, n, c) => new RegExp(`^(repairs|reverts)\\s+(${R})?#${n}\\b`, "im").test(l.words) || c.startsWith((/^This reverts commit ([0-9a-f]{7,40})/m.exec(l.words) || [])[1] || "none"), later = []; let bad = 0;   // newest first; later = the green pull requests seen so far: when their Break-it began, and their words
  for (const [c, , secs, title] of own) {
    // GitHub can link a fresh merge late: a title that names its pull request gets every try
    const pr = (await api(`commits/${c}/pulls`, v => v.some(p => p.merge_commit_sha === c), /\(#\d+\)$/.test(title) ? undefined : [])).find(p => p.merge_commit_sha === c && p.merged_at);
    const b = pr && await breakIt(pr.head.sha), name = `${c.slice(0, 7)} ${title}`;
    const miss = pr ? await stacks(pr) : ""; if (miss && !later.some(l => takesBack(l, pr.number, c))) {   // a change that is taken back or repaired later needs no late proof
      bad++; console.log(`FAIL ${name}: ${miss}. To release: add it to #${pr.number} and start Deploy again, or merge a pull request that says "Reverts #${pr.number}".`); continue; }
    if (b && b.conclusion === "success") { console.log(`PASS ${name}`);
      if (own.length > 1) later.push({ t: Date.parse((await api(`actions/runs/${b.details_url.match(/runs\/(\d+)/)[1]}`, v => v.created_at)).created_at), words: `${pr.title}\n${pr.body || ""}` }); continue; }
    const why = !pr ? "no pull request" : !b ? `no Break-it ran on ${pr.head.sha.slice(0, 7)}` : `Break-it is ${b.conclusion || b.status} on ${pr.head.sha.slice(0, 7)}`;
    const at = pr ? Date.parse(pr.merged_at) : secs * 1000, red = !!b;
    if (later.some(l => l.t > at && (!red || names(l, pr.number)))) console.log(`PASS ${name}: ${why}, but a later pull request passed Break-it with this change in it`);
    else { bad++; console.log(`FAIL ${name}: ${why}`); }
  }
  console.log(bad ? "The release stops. For a Break-it fault: merge a pull request whose Break-it starts after this merge and is green. After a Break-it that ran and is not green its text must say \"Repairs #N\" or \"Reverts #N\"." : `${own.length} merged changes since ${base.slice(0, 7)}: the release can go.`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log("FAIL the release stops: " + e.message); process.exit(1); });
