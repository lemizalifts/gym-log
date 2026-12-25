/* Break-it sample for every pull request (.github/workflows/break-it.yml). Two parts, each split into shares so CI runs them
   on several machines at once:
     monkey  every area of the app gets STEPS random steps (tools/test/monkey.js) on one screen size
     year    LIFTERS made-up lifters go through WEEKS weeks of the real app (tools/test/year/run.js), 2 at a time
   The friend profiles, silly-input and fake-sheet cases are normal files in cases/, so the "test" check already runs them.
   SEED picks the screen size, the monkey seeds and which lifters run. CI passes the PR number, so a re-run of the same PR
   repeats the same sample, and the next PR covers other lifters and seeds. A part whose tool is not on the branch yet is
   skipped with a note (monkey.js comes with PR 400, year/ with PR 424).
   BASE_DIR: a checkout of the last released main with this branch's tools/test copied in. A failed run is replayed there (monkey: the
   same saved steps; year: the same lifter); when main fails the same way (same kinds at the same steps, or the same year-run fault), the fault is not the PR's, so it prints a warning and does not fail the PR.
   Run: node tools/test/break-it.js monkey 1/3     node tools/test/break-it.js year 2/2
        SEED=440 STEPS=200 WEEKS=20 LIFTERS=4 node tools/test/break-it.js year 1/1 */
const { spawn } = require("child_process"), fs = require("fs"), path = require("path");
const [part, share = "1/1"] = process.argv.slice(2), [k, n] = share.split("/").map(Number);
const SEED = +process.env.SEED || 1, STEPS = +process.env.STEPS || 200, WEEKS = +process.env.WEEKS || 20, LIFTERS = +process.env.LIFTERS || 4;
const OUT = process.env.BREAKIT_OUT || "/tmp/break-it", BASE = process.env.BASE_DIR || "";
// what fails a PR: crashes, lost or doubled data, bad sheet writes, a stuck page, text cut off at the right edge.
// "leak" (heap growth) is left to the nightly run: one sample of 200 steps is too short to tell growth from noise.
const FAIL_ON = process.env.FAIL_ON || "pageerror,freeze,reloadloss,device2,stuck,dupappend,storage,badwrite,sheetformula,queuestuck,cutoff";
const AREAS = ["today", "food", "train", "progress", "review", "plan", "cardio", "me", "setup"];
const mine = list => list.filter((_, i) => i % n === k - 1);
const run = (args, env) => new Promise(res => {
  const t0 = Date.now(), p = spawn(process.execPath, args, { env: Object.assign({}, process.env, env), stdio: ["ignore", "pipe", "pipe"] }); let out = "";
  p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
  p.on("close", code => res({ code, out, secs: Math.round((Date.now() - t0) / 1000) }));
});
// the same run on the base branch: null when there is no base to run, else its result
const onBase = async (rel, args, env) => { if (!BASE || !fs.existsSync(path.join(BASE, "tools/test", rel))) return null;
  return run([path.join(BASE, "tools/test", rel), ...args], env); };
// a failure without code line numbers, version tags or checkout folders, so the same fault on main and on the PR compares equal
// a freeze line holds measured seconds and a tap place, which differ from run to run: it compares on kind, step and page only
const sig = s => String(s).replace(/^(FAIL freeze at step \S+ \S+?):.*$/m, "$1").replace(/\?v=[^\s:)]+/g, "").replace(/:\d+:\d+/g, "").replace(/[^\s()]*\/tools\/test\//g, "tools/test/");
const fsig = out => out.split("\n").filter(l => /^FAIL\b/.test(l)).map(sig);
const skip = why => { console.log(`::notice::break-it ${part}: skipped, ${why}`); process.exit(0); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); let bad = 0;
  if (part === "monkey") {
    if (!fs.existsSync(path.join(__dirname, "monkey.js"))) skip("tools/test/monkey.js is not on this branch yet (PR 400)");
    // monkey.js picks the profile as seed % 6; 101 shares no factor with 6, and the size changes every 6 PRs,
    // so over 18 PRs each area meets all 6 profiles at all 3 sizes
    const vp = ["phone", "pc", "small"][Math.floor(SEED / 6) % 3];
    // one area at a time: two Chromes on a 4-core runner slow each other and the freeze check then fires falsely
    for (const area of mine(AREAS)) {
      const seed = SEED * 101 + AREAS.indexOf(area), env = { AREA: area, VP: vp, MONKEY_OUT: OUT, QUIET: "1", FAIL_ON };
      const r = await run([path.join(__dirname, "monkey.js"), String(seed), String(STEPS)], env), fails = r.out.split("\n").filter(l => /^FAIL\b/.test(l));
      let tag = r.code ? "FAIL" : "pass";
      if (r.code) { console.log(fails.slice(0, 8).join("\n") || r.out.split("\n").slice(-15).join("\n")); console.log(`  replay: AREA=${area} VP=${vp} node tools/test/monkey.js ${seed} ${STEPS}`);
        // excused only when main gives the same FAIL lines (kind, step, route and message; code line numbers left out)
        // main replays the saved steps of this run, not the seed: with the seed alone main can take other steps part-way
        // (PR 442, seed 44646, from about step 165) and a fault that is on main too is then blamed on the PR
        const trace = fs.readdirSync(OUT).filter(f => f.startsWith(seed + "-") && f.endsWith(".json") && !f.endsWith(".replay.json")).map(f => path.join(OUT, f))[0];
        const benv = Object.assign({}, env, { MONKEY_OUT: OUT + "/base" }), mine = fsig(r.out); let base = [];
        const got = trace && path.join(OUT, "base", path.basename(trace, ".json") + ".replay.json"); if (got) fs.rmSync(got, { force: true });   // never read an older run's file
        const b = trace ? await onBase("monkey.js", ["--replay", trace], benv) : await onBase("monkey.js", [String(seed), String(STEPS)], benv);
        if (b && trace) { try { base = JSON.parse(fs.readFileSync(got, "utf8")).findings
          .filter(f => FAIL_ON.split(",").includes(f.kind)).map(f => sig(`FAIL ${f.kind} at step ${f.step} ${f.route}: ${f.detail.slice(0, 300)}`.toWellFormed().split("\n")[0])); } catch (_) {} }
        else if (b && b.code) base = fsig(b.out);
        if (b && mine.length && mine.every(f => base.includes(f))) { tag = "MAIN"; console.log(`::warning::monkey ${area} seed ${seed} fails on main too: not this PR's fault, open an issue`); } else bad++; }
      console.log(`${tag} monkey ${area} ${vp} seed ${seed}, ${STEPS} steps (${r.secs} s)`);
    }
  } else if (part === "year") {
    const dir = path.join(__dirname, "year");
    if (!fs.existsSync(path.join(dir, "run.js"))) skip("tools/test/year/ is not on this branch yet (PR 424)");
    const all = require(path.join(dir, "lifters.js")).LIFTERS.map(P => P.n);
    const pick = Array.from({ length: Math.min(LIFTERS, all.length) }, (_, i) => all[(SEED * LIFTERS + i) % all.length]);
    // 2 lifters at a time per machine (measured 22 Dec: 20 weeks = 83-120 s each with 2 running on 4 cores)
    const queue = mine(pick), Y = path.join(OUT, "year");
    // a pass needs every week run, no page or runner error, no broken text (NaN, undefined...) and no stuck setup
    const yearBad = (dir, name) => { let R = null; try { R = JSON.parse(fs.readFileSync(path.join(dir, name + ".json"), "utf8")); } catch (_) {}
      return !R ? "no result file" : [R.weeks.length < WEEKS && `${R.weeks.length} of ${WEEKS} weeks`, R.errs.length && `${R.errs.length} errors: ${R.errs[0]}`,
        R.text.length && `broken text: ${JSON.stringify(R.text[0])}`, R.notes.length && `${R.notes[0]}`].filter(Boolean).join("; "); };
    await Promise.all([0, 1].map(async () => { while (queue.length) {
      const name = queue.shift(), r = await run([path.join(dir, "run.js"), name, `--weeks=${WEEKS}`], { YEAR_OUT: Y });
      const why = yearBad(Y, name);
      let tag = r.code || why ? "FAIL" : "pass";
      if (tag === "FAIL") { console.log(r.out.split("\n").slice(-10).join("\n")); console.log(`  replay: node tools/test/year/run.js ${name} --weeks=${WEEKS}`);
        // excused only when main gives the same failure (same weeks reached, same first error, text and note)
        const b = await onBase("year/run.js", [name, `--weeks=${WEEKS}`], { YEAR_OUT: Y + "-base" });
        if (b && why && sig(yearBad(Y + "-base", name)) === sig(why)) { tag = "MAIN"; console.log(`::warning::year ${name} fails on main too: not this PR's fault, open an issue`); } else bad++; }
      console.log(`${tag} year ${name}, ${WEEKS} weeks (${r.secs} s)${why ? ": " + why.slice(0, 600) : ""}`);
    } }));
  } else { console.log("usage: node tools/test/break-it.js monkey|year k/n"); process.exit(2); }
  process.exit(bad ? 1 : 0);
})();
