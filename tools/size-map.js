/* App split plan (22 Dec): what each part of app.js costs in the live file. A part runs from one "/* =====" heading to
   the next. The cost is measured: the live file (tools/strip.js) is zipped with and without the part.
   node tools/size-map.js            (needs esbuild: npm install --no-save esbuild@0.24.0) */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { strip } = require('./strip.js');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), lines = src.split('\n');
const gz = s => zlib.gzipSync(strip(s)).length, full = gz(src);
const heads = lines.map((l, i) => /^\/\* =====/.test(l) ? i : -1).filter(i => i > 0);
const parts = heads.map((a, k) => ({ a, b: heads[k + 1] || lines.length - 2, name: lines[a].replace(/^\/\* =+ ?|=+.*$/g, '').trim().slice(0, 70) }));
for (const p of parts) { try { p.gz = full - gz([...lines.slice(0, p.a), ...lines.slice(p.b)].join('\n')); } catch (e) { p.gz = null; } }   // null: the heading sits inside a statement
console.log(`live app.js ${full} bytes gzip; the part before line ${heads[0] + 1} is not listed`);
for (const p of parts.sort((x, y) => (y.gz || 0) - (x.gz || 0))) console.log(String(p.gz ?? '?').padStart(7), `lines ${p.a + 1}-${p.b}`.padEnd(18), p.name);
