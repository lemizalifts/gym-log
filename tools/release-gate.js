/* Stops a release when a merged pull request in it had no green "break-it" on its last commit (Kyle 25 Dec). deploy.yml
   runs it just before the deploy, on the commit that ships. main has no required checks, because the version commit could
   not pass them. Rollback does not use it, so an undo always works.
   Looks at every commit since the last good Deploy: a stopped change must not go out with the next one. A stopped change is
   released by a later pull request (its repair or its revert) whose Break-it began after that merge and is green.
   Run: R=<owner/repo> [BASE=<commit>] [SHA=<commit>] node tools/release-gate.js   (needs gh; WAIT=0 makes the pauses short) */
const { execFileSync } = require("child_process"), R = process.env.R, SLOW = process.env.WAIT === "0" ? 0.001 : 1;
const run = (c, a) => execFileSync(c, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26, timeout: 60000 });
const lines = (...a) => run("git", a).split("\n").filter(Boolean), sleep = s => new Promise(r => setTimeout(r, s * 1000 * SLOW));
// an empty or failed answer is asked again after 5, 10, 20, 40 and 60 s; then the release stops
const api = async (what, ok = () => true) => { let why; for (const s of [5, 10, 20, 40, 60, 0]) {
  try { const v = JSON.parse(run("gh", ["api", `repos/${R}/${what}`])); if (ok(v)) return v; why = "nothing found"; } catch (e) { why = String(e.stderr || e.message).trim().split("\n")[0]; }
  if (s) await sleep(s); } throw new Error(`GitHub gave no usable answer for ${what}: ${why}`); };
// the newest Break-it that decided something; "skipped" (no label) and "cancelled" decide nothing
const breakIt = async head => { for (let i = 0; ; i++) {
  const c = (await api(`commits/${head}/check-runs?check_name=break-it&per_page=100`, v => Array.isArray(v.check_runs))).check_runs.filter(x => x.app.slug === "github-actions" && !["skipped", "cancelled"].includes(x.conclusion)).sort((a, b) => b.id - a.id)[0];
  if (!c || c.status === "completed" || i >= 30) return c; await sleep(30); } };
(async () => {
  const sha = lines("rev-parse", process.env.SHA || "HEAD")[0];
  const base = process.env.BASE || (await api("actions/workflows/deploy.yml/runs?branch=main&status=success&per_page=1", v => v.workflow_runs && v.workflow_runs[0])).workflow_runs[0].head_sha;
  run("git", ["merge-base", "--is-ancestor", base, sha]);
  const own = lines("log", "--first-parent", "--format=%H%x09%ae%x09%s", `${base}..${sha}`).map(l => l.split("\t")).filter(([, mail, s]) => !(/github-actions\[bot\]@/.test(mail) && s.startsWith("chore(version):")));
  let cover = "", bad = 0;   // newest first; cover = when the newest green Break-it seen so far began
  for (const [c, , title] of own) {
    const pr = (await api(`commits/${c}/pulls`, v => v.some(p => p.merge_commit_sha === c)).catch(e => { if (/nothing found/.test(e.message)) return []; throw e; })).find(p => p.merge_commit_sha === c && p.merged_at);
    const b = pr && await breakIt(pr.head.sha), name = `${c.slice(0, 7)} ${title}`;
    if (b && b.conclusion === "success") { console.log(`PASS ${name}`);
      const t = own.length > 1 ? (await api(`actions/runs/${b.details_url.match(/runs\/(\d+)/)[1]}`, v => v.created_at)).created_at : ""; if (t > cover) cover = t; continue; }
    const why = !pr ? "no pull request" : !b ? `no Break-it ran on ${pr.head.sha.slice(0, 7)}` : `Break-it is ${b.conclusion || b.status} on ${pr.head.sha.slice(0, 7)}`;
    if (pr && cover > pr.merged_at) console.log(`PASS ${name}: ${why}, but a later pull request passed Break-it with this change in it`);
    else { bad++; console.log(`FAIL ${name}: ${why}`); }
  }
  console.log(bad ? "The release stops. To release: merge a repair or a revert whose Break-it starts after this merge and is green." : `${own.length} merged changes since ${base.slice(0, 7)}: the release can go.`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log("FAIL the release stops: " + e.message); process.exit(1); });
