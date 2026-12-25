/* The check after a release (tools/test/live-wait.js) must turn red on a wrong version or a file that is not the release's
   file, and pass when the release arrives late or a newer one is live. A small git repo and a local server stand in for
   main and the live site. Run: node tools/test/cases/live-wait.js   (needs esbuild) */
const { execFileSync, spawn } = require("child_process"), fs = require("fs"), http = require("http"), os = require("os"), path = require("path");
const { check } = require("../lib.js"), { strip } = require("../../strip.js"), ROOT = path.join(__dirname, "..", "..", "..");
(async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "live-wait-")), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t.invalid", "-c", "commit.gpgsign=false", ...a], { cwd: d, encoding: "utf8" }).trim();
  const commit = (msg, o) => { for (const f in o) put(f, o[f]); git("add", "-A"); git("commit", "-qm", msg); git("update-ref", "refs/remotes/origin/main", "HEAD"); return git("rev-parse", "HEAD"); };
  const cfg = v => `window.GYM_CONFIG = { version: "${v}" };\n`, CASE = "tools/test/cases/";
  git("init", "-q");
  for (const f of ["tools/strip.js", "tools/test/live-wait.js"]) put(f, fs.readFileSync(path.join(ROOT, f)));
  const s1 = commit("chore(version): 1.0.0 [skip ci]", { "config.js": cfg("1.0.0"), "app.js": "/* one */\nlet a = 1;\n", "app.css": "a{}", "tools/test/times-auto.json": '{"big.js":2395,"new.js":10}' });
  const m2 = commit("Two (#2)", { "app.js": "/* two */\nlet a = 2;\n", [CASE + "new.js"]: "1" });
  const s2 = commit("chore(version): 1.1.0 [skip ci]", { "config.js": cfg("1.1.0") });
  const m3 = commit("Tests only (#3)", { [CASE + "big.js"]: "1", [CASE + "late.js"]: "1", [CASE + "new.js"]: "2" });
  const m4 = commit("Four (#4)", { "app.css": "b{}" }), s4 = commit("chore(version): 1.2.0 [skip ci]", { "config.js": cfg("1.2.0") });
  let site;   // f => the file's bytes on the "live" site
  const from = sha => f => { const b = execFileSync("git", ["show", sha + ":" + f], { cwd: d, stdio: ["ignore", "pipe", "ignore"] }); return f === "app.js" ? strip(b.toString()) : b; };
  const srv = http.createServer((q, r) => { try { r.end(site(q.url.slice(1).split("?")[0])); } catch (_) { r.statusCode = 404; r.end(); } });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const run = (RELEASE, LIMIT, BASE = "", UNDO = "") => new Promise(res => { const o = path.join(d, "..", path.basename(d) + ".out"); fs.writeFileSync(o, ""); let out = "";
    const p = spawn(process.execPath, ["tools/test/live-wait.js", `http://127.0.0.1:${srv.address().port}/`], { cwd: d, env: { ...process.env, LIVE_APP: d + ".app.js", RELEASE, BASE, UNDO, LIMIT, GITHUB_OUTPUT: o, NODE_PATH: [process.env.NODE_PATH, path.join(ROOT, "node_modules")].filter(Boolean).join(path.delimiter), NODE_USE_ENV_PROXY: "" } });
    p.stdout.on("data", x => out += x); p.stderr.on("data", x => out += x); p.on("close", code => res({ code, out, set: fs.readFileSync(o, "utf8") })); });
  const old = from(s1), two = from(s2);
  site = old; let r = await run(m2, 1);
  check("the old version stays live: red, and it names both versions", r.code === 1 && /live version 1\.0\.0, this release has 1\.1\.0/.test(r.out), r.out);
  site = f => f === "app.js" ? old(f) : two(f); r = await run(m2, 1);
  check("the right version with an old app.js: red, and it names the file", r.code === 1 && /differ.*app\.js/.test(r.out), r.out);
  site = f => { if (f === "app.css") throw 0; return two(f); }; r = await run(m2, 1);
  check("a file that is missing on the site: red", r.code === 1 && /app\.css answers 404/.test(r.out), r.out);
  site = old; setTimeout(() => { site = two; }, 2500); r = await run(m2, 30);
  check("the release arrives late: green, with the tests of this release only", r.code === 0 && r.set === `sha=${s2}\ncases=/new.js\n`, r);
  site = two; r = await run(m3, 1, m2);
  check("a change with no new version: green on the version that stays live; tests over the time limit are named", r.code === 0 && r.set.startsWith(`sha=${m3}\ncases=/big.js\n`) && /NOT RUN here.*late\.js new\.js/.test(r.out), r);
  site = from(s4); r = await run(m2, 1);
  check("a newer release is live already: green on that one", r.code === 0 && r.set.startsWith(`sha=${s4}\n`), r);
  site = two; r = await run(m4, 1);
  check("the next release is not live yet: red", r.code === 1 && /this release has 1\.2\.0/.test(r.out), r.out);
  site = from(s4); r = await run(s2, 1, "", s2);
  check("after an undo the newer version is still live: red", r.code === 1 && /live version 1\.2\.0, this release has 1\.1\.0/.test(r.out), r.out);
  site = two; r = await run(s2, 1, "", s2);
  check("after an undo the older version is live: green, with no tests of its own", r.code === 0 && r.set === `sha=${s2}\ncases=\n`, r);
  const m5 = commit("Five (#5)", { "app.css": "c{}", [CASE + "five.js"]: "1" }); site = from(s4);
  r = await run(m4, 1, m4);
  check("at night, a merge that has no version yet: green on the last release, with no tests", r.code === 0 && r.set === `sha=${s4}\ncases=\n`, r);
  r = await run(m5, 1); check("that merge itself is not live yet: red", r.code === 1 && /no version stamp on main yet/.test(r.out), r.out);
  srv.close(); fs.rmSync(d, { recursive: true, force: true }); for (const x of [".out", ".app.js"]) fs.rmSync(d + x, { force: true });
})();
