/* The nightly Claude jobs must find the night (24 and 25 Dec: GitHub started them at 22:00 and 22:45, night.sh wants 23:00,
   and the later start never came, so nothing ran and all was green). For each timed job and each delay of 4 to 7 hours, at
   least two start times must pass the real night.sh, so one that GitHub drops does not cost the night.
   Run: node tools/test/cases/night-starts.js */
const { spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const { check } = require("../lib.js"), ROOT = path.join(__dirname, "..", "..", "..");
const yml = fs.readFileSync(path.join(ROOT, ".github/workflows/claude-nightly.yml"), "utf8");
const pick = (yml.match(/^ +case "\$S" in .*esac$/m) || ["exit 9"])[0];
const crons = [...yml.matchAll(/^ +- cron: "([^"]+)" +# (\w+)/gm)].map(m => [m[1], m[2]]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "night-"));
fs.writeFileSync(path.join(tmp, "date"), '#!/bin/sh\n[ "$1" = +%H%M ] && echo "$NOW" || exec /bin/date "$@"\n', { mode: 0o755 });
const known = {}, passes = min => { const t = ((min % 1440) + 1440) % 1440, NOW = String(Math.floor(t / 60)).padStart(2, "0") + String(t % 60).padStart(2, "0");
  return known[NOW] ??= spawnSync("bash", [path.join(ROOT, ".github/actions/claude/night.sh")], { env: { ...process.env, PATH: tmp + ":" + process.env.PATH, NOW, GITHUB_STEP_SUMMARY: "/dev/null" } }).status === 0 ? "go" : "stop"; };
const hours = f => f.split(",").flatMap(p => { const [a, b = a] = p.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
check("four timed jobs", crons.map(c => c[1]).sort().join() === "deep,flaky,fuzz,qa", crons);
check("night.sh: 22:59 stops, 23:00 and 04:29 go, 04:30 stops", [1379, 1380, 269, 270].map(passes).join() === "stop,go,go,stop");
for (const [cron, job] of crons) {
  const got = spawnSync("bash", ["-c", pick + '\necho "$j"'], { env: { ...process.env, S: cron, J: "" }, encoding: "utf8" }).stdout.trim();
  check(`"${cron}" starts ${job}`, got === job, got);
  const [m, h] = cron.split(" "), few = [];   // London = UTC in winter; summer is one hour of delay more
  for (let late = 240; late <= 420; late += 10) { const n = hours(h).filter(x => passes(x * 60 + +m + late) === "go").length; if (n < 2) few.push(`${late} min late: ${n}`); }
  check(`${job}: two starts or more in the night`, !few.length, few);
}
// a later start of the same night must end before it spends: a fake gh gives a ledger with one qa run, so many hours old
fs.writeFileSync(path.join(tmp, "gh"), '#!/bin/sh\ncase "$2" in *spend.csv*) [ "$BAD" = ledger ] && exit 1; echo "${LINE:-2026-12-25,qa,m,0.5000,77}" | base64 ;; *runs/77) [ "$BAD" = run ] && exit 1; echo "$AT" ;; esac\n', { mode: 0o755 });
const again = (h, more) => spawnSync("bash", [path.join(ROOT, ".github/actions/claude/night.sh"), "qa"], { env: { ...process.env, PATH: tmp + ":" + process.env.PATH, NOW: "0100", R: "x/y", GITHUB_STEP_SUMMARY: "/dev/null", AT: new Date(Date.now() - h * 36e5).toISOString(), ...more } }).status;
check("a second start stops when the job ran 1 or 5 hours ago, and goes after 18", again(1) === 1 && again(5) === 1 && again(18) === 0);
check("no start when the ledger or the last run cannot be read", again(18, { BAD: "ledger" }) === 1 && again(18, { BAD: "run" }) === 1);
// a job that ended well and paid nothing leaves a zero line, which spend.sh keeps and night.sh sees
const step = (yml.match(/- id: j\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/) || ["", "exit 9"])[1].replace(/^ {10}/gm, ""), out = path.join(tmp, "out");
fs.writeFileSync(out, ""); spawnSync("bash", ["-e", "-c", step], { cwd: ROOT, env: { ...process.env, S: "", J: "qa", L: "", GITHUB_RUN_ID: "77", GITHUB_OUTPUT: out } });
const zero = (fs.readFileSync(out, "utf8").match(/^zero=(.*)$/m) || ["", ""])[1], keep = (fs.readFileSync(path.join(ROOT, ".github/actions/claude/spend.sh"), "utf8").match(/grep -E '(\^20[^']+)'/) || ["", "x^"])[1];
check("the zero line has the ledger's form, and stops a later start", new RegExp(keep).test(zero.replace(";", "")) && again(2, { LINE: zero.replace(";", "") }) === 1, zero);
const sp = yml.slice(yml.indexOf("\n  spend:")), js = e => new Function("needs", "format", "always", "return " + e.replace(/needs\.deep-lines/g, 'needs["deep-lines"]'));
const cond = js((sp.match(/\n {4}if: (.*)/) || ["", "0"])[1]), lines = js((sp.match(/lines: "\$\{\{ (.*?) \}\}"/) || ["", "0"])[1]);
const spend = o => { const n = { night: { result: "success", outputs: { zero } } }; for (const k of ["qa", "fuzz", "flaky", "deep", "deep-lines"]) n[k] = { result: "skipped", outputs: { lines: "" }, ...o[k] };
  const f = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i] ?? ""); return cond(n, f, () => true) ? lines(n, f, () => true) : null; };
for (const k of ["qa", "fuzz", "flaky", "deep"]) check(`${k} with nothing to pay writes the zero line`, !!zero && spend({ [k]: { result: "success" } }) === zero);
check("a paid run writes its own line only", spend({ qa: { result: "success", outputs: { lines: "paid;" } } }) === "paid;" && spend({ deep: { result: "failure" }, "deep-lines": { result: "success", outputs: { lines: "paid;" } } }) === "paid;");
check("a job that did not start or broke writes nothing", spend({}) === null && spend({ qa: { result: "failure" } }) === null);
fs.rmSync(tmp, { recursive: true, force: true });
