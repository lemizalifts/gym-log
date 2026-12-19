/* Sets the next app version when a change reaches main (Deploy workflow), so pull requests never edit version lines
   and two open pull requests never clash on them (19 Dec: 39 of 59 PRs had to merge main again or renumber).
   node tools/stamp.js feat|fix   (run in the repo root)
   feat raises the middle number, fix the last one (Kyle's F9 rule). It writes config.js, every ?v= in index.html,
   the cache name in sw.js (+1), and adds one Patch Notes row per file in notes-next/ (then deletes those files).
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
const sw = rd("sw.js"); if (!/gymnut-v\d+/.test(sw)) throw new Error("no cache name in sw.js");
fs.writeFileSync("sw.js", sw.replace(/gymnut-v(\d+)/, (_, n) => "gymnut-v" + (+n + 1)));
// One note file per pull request (notes-next/<branch>.txt: one short sentence, user-visible changes only).
const nd = "notes-next", notes = fs.existsSync(nd) ? fs.readdirSync(nd).filter(n => n.endsWith(".txt")).sort() : [];
const rows = notes.map(n => fs.readFileSync(path.join(nd, n), "utf8").trim()).filter(Boolean)
  .map(t => `  [${JSON.stringify(v)}, "${day}", ${JSON.stringify(t)}],\n`).join("");
notes.forEach(n => fs.unlinkSync(path.join(nd, n)));
if (rows) {
  const app = rd("app.js"), i = app.indexOf("const PATCH_NOTES = [");
  if (i < 0) throw new Error("PATCH_NOTES not found in app.js");
  const k = app.indexOf("\n", i) + 1;   // new rows go first: the list is newest first
  fs.writeFileSync("app.js", app.slice(0, k) + rows + app.slice(k));
}
console.log(v);
