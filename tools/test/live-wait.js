/* Waits until GitHub Pages serves a release, then says which tests to run on it. Used by .github/workflows/live-check.yml.
   Run: RELEASE=<commit on main, default HEAD> BASE=<commit of the release before it> node tools/test/live-wait.js
   Live = config.js has the release's version AND every shipped file equals that commit's file (app.js after tools/strip.js).
   A newer release that is live in the meantime counts too, but not with UNDO set (after a rollback the newer one is the wrong one). Asks every 5 s; exit 1 after LIMIT seconds (default 360).
   Writes for the workflow: sha (the commit that is live), cases (test files that the release added or changed).
   The live app.js goes to LIVE_APP (/tmp/live-app.js): LIVE_APP=/tmp/live-app.js makes the tests run on it (lib.js). */
const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
const URL0 = process.argv[2] || "https://lemizalifts.github.io/gym-log/", LIMIT = +process.env.LIMIT || 360, CAP = 2400;
const raw = (...a) => execFileSync("git", ["-c", "core.quotePath=false", ...a], { cwd: path.join(__dirname, "..", ".."), maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
const git = (...a) => raw(...a).toString().split("\n").filter(Boolean), STAMP = "--grep=^chore(version):";
const UNDO = !!process.env.UNDO, release = git("rev-parse", process.env.RELEASE || "HEAD")[0], before = UNDO ? release : git("log", "--format=%H", STAMP, "-1", release)[0];
// the same two lists as deploy.yml: what makes a new version, and what is copied to the site
const ships = git("diff", "--name-only", before, release).some(f => !/^(tools\/|\.github\/|cards\/|notes-next\/README\.md$)|\.md$/.test(f));
const files = sha => git("ls-tree", "-r", "--name-only", sha).filter(f => !/^(tools\/|\.github\/|node_modules|notes-next\/|cards\/)/.test(f));
const version = s => (String(s).match(/version:\s*"([\d.]+)"/) || [])[1];
const get = async f => { const r = await fetch(URL0 + f + "?live=" + Date.now(), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(f + " answers " + r.status); return Buffer.from(await r.arrayBuffer()); };
// strips app.js with that commit's own tools/strip.js, as deploy.yml and rollback.yml do (versions before it ship as they are)
const strip = (sha, src) => { let code; try { code = raw("show", sha + ":tools/strip.js").toString(); } catch (_) { return src; } const m = { exports: {} }; new Function("exports", "require", "module", code)(m.exports, require, m); return Buffer.from(m.exports.strip(src.toString())); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const t0 = Date.now(); let why = "", sha = "";
  for (;;) {
    try {
      try { raw("fetch", "-q", "origin", "main"); } catch (_) {}
      const after = git("log", "--reverse", "--format=%H", STAMP, release + "..origin/main"), ok = UNDO ? [release] : ships ? after : [release, ...after];
      const v = version(await get("config.js")), at = ok.filter(c => version(raw("show", c + ":config.js")) === v).pop();
      if (!at) why = `live version ${v}, this release has ${ok.length ? version(raw("show", ok[0] + ":config.js")) : "no version stamp on main yet"}`;
      else {
        const old = (await Promise.all(files(at).map(async f => { const live = await get(f), want = raw("show", at + ":" + f);
          if (f === "app.js") fs.writeFileSync(process.env.LIVE_APP || "/tmp/live-app.js", live);
          return live.equals(f === "app.js" ? strip(at, want) : want) ? "" : f; }))).filter(Boolean);
        if (!old.length) { sha = at; console.log(`PASS version ${v} is live after ${Math.round((Date.now() - t0) / 1000)} s, ${files(at).length} files equal ${at.slice(0, 7)}`); break; }
        why = `version ${v}, but these live files differ from ${at.slice(0, 7)}: ${old.slice(0, 8).join(", ")}`;
      }
    } catch (e) { why = String(e.message || e).split("\n")[0]; }
    if (Date.now() - t0 > LIMIT * 1000) { console.log(`FAIL not live after ${LIMIT} s: ${why}`); process.exit(1); }
    await wait(5000);
  }
  let base = before; try { base = git("rev-parse", "--verify", "-q", process.env.BASE + "^{commit}")[0]; } catch (_) {}
  const times = require("./times-auto.json"); let sum = 0; const run = [], left = [];
  for (const f of git("diff", "--name-only", "--diff-filter=d", base, sha, "--", "tools/test/cases").filter(f => f.endsWith(".js")).map(f => path.basename(f))) ((sum += times[f] || 20) <= CAP ? run : left).push(f);
  console.log(`tests of this release: ${run.join(" ") || "none"}` + (left.length ? `\nNOT RUN here, over ${CAP / 60} machine minutes: ${left.join(" ")}` : ""));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `sha=${sha}\ncases=${run.map(f => "/" + f).join(" ")}\n`);
})();
