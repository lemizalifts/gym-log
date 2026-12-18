/* BS57: compares each vendored library with the newest version on npm. Each vendored file starts with a version line:
   / * vendored: <npm name>@<version> * /   (pfx.js and gem.js are built from our own toolkit repo, so they are not checked here.)
   Run: node tools/vendor-check.js (exit 1 when a copy is older). */
const fs = require("fs"), path = require("path"), https = require("https");
const ROOT = path.resolve(__dirname, ".."), FILES = ["vendor/fflate.min.js"];
const latest = n => new Promise((ok, no) => https.get(`https://registry.npmjs.org/${n}/latest`, r => { let b = ""; r.on("data", d => b += d); r.on("end", () => { try { ok(JSON.parse(b).version); } catch (e) { no(e); } }); }).on("error", no));
(async () => {
  let bad = 0;
  for (const f of FILES) {
    const head = fs.readFileSync(path.join(ROOT, f), "utf8").slice(0, 300), m = head.match(/vendored: (\S+)@(\S+)/);
    if (!m) { console.log(`FAIL ${f}: no "vendored: name@version" line at the top`); bad++; continue; }
    const now = await latest(m[1]);
    if (now !== m[2]) { console.log(`FAIL ${f}: copy is ${m[1]}@${m[2]}, newest is ${now}`); bad++; } else console.log(`ok ${f}: ${m[1]}@${m[2]} is the newest`);
  }
  process.exit(bad ? 1 : 0);
})();
