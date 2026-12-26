/* Supply chain (security hunt 22 Dec): every action from outside this repo runs at a full commit SHA, and every npm package a
   workflow installs has an exact version. A moved tag or a new package release then cannot change what runs in Deploy. */
const fs = require("fs"), path = require("path"), { check } = require("../lib.js");
const dir = path.join(__dirname, "..", "..", "..", ".github"), files = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.ya?ml$/.test(e.name) && files.push(path.join(d, e.name)));
walk(dir);
const uses = [], npm = [];
for (const f of files) for (const l of fs.readFileSync(f, "utf8").split("\n")) {
  const u = l.match(/(?<!\w)uses:\s*([^\s#]+)/); if (u && !u[1].startsWith("./")) uses.push(path.basename(f) + ": " + u[1]);
  const n = l.match(/(?:npm (?:install|i)\b|^\s*packages:)(.*)/); if (n) n[1].split(/\s+/).filter(w => w && !w.startsWith("-") && !w.startsWith("$") && !w.startsWith('"') && !w.startsWith(">") && !w.startsWith("2>")).forEach(p => npm.push(path.basename(f) + ": " + p));
}
check("every outside action is pinned to a 40-character commit SHA", uses.length > 0 && uses.every(u => /@[0-9a-f]{40}$/.test(u)), uses.filter(u => !/@[0-9a-f]{40}$/.test(u)));
check("every npm package a workflow installs has an exact version", npm.length > 0 && npm.every(p => /@\d+\.\d+\.\d+$/.test(p)), npm.filter(p => !/@\d+\.\d+\.\d+$/.test(p)));
