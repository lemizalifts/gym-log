/* Sets the next app version when a change reaches main (Deploy workflow), so pull requests never edit version lines
   and two open pull requests never clash on them (19 Dec: 39 of 59 PRs had to merge main again or renumber).
   node tools/stamp.js feat|fix   (run in the repo root)
   feat raises the middle number, fix the last one (Kyle's F9 rule). It writes config.js, every ?v= in index.html,
   the cache name in sw.js (+1), the version line of every lazy file (each root .js file that has one), and adds one row to patch-notes.json per file in notes-next/ (then deletes those files).
   Prints the new version. */
const fs = require("fs"), path = require("path");
const kind = process.argv[2], rd = f => fs.readFileSync(f, "utf8");
if (!["feat", "fix"].includes(kind)) throw new Error("usage: node tools/stamp.js feat|fix");
const cfg = rd("config.js"), cur = cfg.match(/version: "(\d+)\.(\d+)\.(\d+)"/);
if (!cur) throw new Error("no version in config.js");
let [a, b, c] = cur.slice(1).map(Number);
if (kind === "fix") c++; else { b++; c = 0; }
const v = `${a}.${b}.${c}`, day = new Date().toISOString().slice(0, 10);
fs.writeFileSync("config.js", cfg.replace(cur[0], `version: "${v}"`));
fs.writeFileSync("index.html", rd("index.html").replace(/\?v=\d+\.\d+\.\d+/g, "?v=" + v));
// T49: the lazy files carry the version too, so an older open page can see that it is older (app.js lazyStale)
// The files are found by their version line, so a new lazy file needs no edit here (lazy-contract.js fails a lazy file with no such line).
const VLINE = /^(window\.GN_[A-Z0-9_]+_V = ")\d+\.\d+\.\d+"/m, lazy = fs.readdirSync(".").filter(f => f.endsWith(".js") && VLINE.test(rd(f)));
if (!lazy.length) throw new Error("no lazy file with a version line");
for (const f of lazy) fs.writeFileSync(f, rd(f).replace(VLINE, "$1" + v + '"'));
const sw = rd("sw.js"); if (!/gymnut-v\d+/.test(sw)) throw new Error("no cache name in sw.js");
fs.writeFileSync("sw.js", sw.replace(/gymnut-v(\d+)/, (_, n) => "gymnut-v" + (+n + 1)));
// One note file per pull request (notes-next/<branch>.txt: one short sentence, user-visible changes only).
const nd = "notes-next", notes = fs.existsSync(nd) ? fs.readdirSync(nd).filter(n => n.endsWith(".txt")).sort() : [];
const rows = notes.map(n => fs.readFileSync(path.join(nd, n), "utf8").trim()).filter(Boolean)
  .map(t => `  [${JSON.stringify(v)}, "${day}", ${JSON.stringify(t)}],\n`).join("");
notes.forEach(n => fs.unlinkSync(path.join(nd, n)));
if (rows) {   // patch-notes.json (loaded when Me opens): new rows go first, the list is newest first
  const pn = rd("patch-notes.json"), k = pn.indexOf("\n") + 1;
  if (!pn.startsWith("[\n")) throw new Error("patch-notes.json must start with [ and a new line");
  fs.writeFileSync("patch-notes.json", pn.slice(0, k) + rows + pn.slice(k)); JSON.parse(rd("patch-notes.json"));
}
console.log(v);
