/* App split plan (22 Dec): moves top-level code of app.js into a file that loads on first use, the way prog.js is built.
   Moves are made by this tool and never by hand: when main changes, run it again on the new main.

   node tools/split/move.js --file import.js --global GN_IMPORT --api impApi --take 6202-6445,6710-7011 [--keep a,b] [--write]
     --take   line ranges of app.js; every top-level function, const, let and class that starts there is a candidate
     --keep   names that stay in app.js whatever the ranges say
     --write  write the new file and the changed app.js (without it: the report only)

   What it does:
   1. Statements that run at start (event listeners, calls) stay in app.js. So does any candidate that start-up code
      reads outside a function body, and this repeats until nothing changes.
   2. The moved code reads app.js names through one object (G_ in the new file): functions and constants are passed as they are, `let` values as
      getters (and setters where the moved code writes them), so a value app.js changes later is read fresh.
   3. app.js reads moved names through the api object (impApi.parseCSV), with `let` values as getters and setters.
      The tool lists every such place. The author must check that each one runs only after the file has loaded.
   Needs acorn and eslint-scope (npm install --no-save acorn eslint-scope). They are not needed in CI. */
const fs = require('fs'), path = require('path'), acorn = require('acorn'), es = require('eslint-scope');
const arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1] || ''; };
const ROOT = path.join(__dirname, '..', '..'), APP = arg('app') || path.join(ROOT, 'app.js');
const file = arg('file'), glob = arg('global'), api = arg('api'), write = process.argv.includes('--write');
const ranges = (arg('take') || '').split(',').filter(Boolean).map(r => r.split('-').map(Number)), keep = new Set((arg('keep') || '').split(',').filter(Boolean));
if (!file || !glob || !api || !ranges.length) { console.error('usage: see the top of tools/split/move.js'); process.exit(2); }

const src = fs.readFileSync(APP, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 2023, ranges: true, locations: true });
const fn = ast.body.find(n => n.type === 'ExpressionStatement' && n.expression.type === 'CallExpression').expression.callee;
const scope = es.analyze(ast, { ecmaVersion: 2023, sourceType: 'script' }).acquire(fn);
const DECL = { FunctionDeclaration: 1, VariableDeclaration: 1, ClassDeclaration: 1 };
const stm = fn.body.body.map((n, i) => ({ i, n, start: n.start, end: n.end, line: n.loc.start.line, decl: !!DECL[n.type], kind: n.type === 'VariableDeclaration' ? n.kind : n.type === 'FunctionDeclaration' ? 'function' : n.type === 'ClassDeclaration' ? 'class' : 'effect', names: [] }));
const stmAt = pos => { let lo = 0, hi = stm.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (pos < stm[m].start) hi = m - 1; else if (pos >= stm[m].end) lo = m + 1; else return stm[m]; } return null; };
const owner = new Map();   // name -> the statement that declares it
for (const v of scope.variables) for (const d of v.defs) { const s = stmAt(d.name.start); if (s) { s.names.push(v.name); owner.set(v.name, s); } }
const parents = new Map(); (function walk(n, p) { if (!n || typeof n.type !== 'string') return; parents.set(n, p); for (const k in n) { const c = n[k]; if (Array.isArray(c)) c.forEach(x => x && typeof x.type === 'string' && walk(x, n)); else if (c && typeof c.type === 'string') walk(c, n); } })(fn.body, null);
// G_ is the name the moved code uses for the object app.js passes. No scope in app.js may declare it (three functions have a local G).
const GP = 'G_'; if (/\bG_\b/.test(src)) { console.error('app.js already uses the name G_'); process.exit(1); }
// a function that runs where it is written: (() => {...})() or an inline callback of map, forEach and the like
const LIST_FN = new Set(['map', 'forEach', 'filter', 'reduce', 'some', 'every', 'find', 'findIndex', 'flatMap', 'sort']);
const runsInPlace = f => { const p = parents.get(f); return !!p && p.type === 'CallExpression' && (p.callee === f || (p.arguments.includes(f) && p.callee.type === 'MemberExpression' && LIST_FN.has(p.callee.property.name))); };
// every reference to a top-level name: where it is, whether it writes, whether it runs when its statement runs (not inside a function body)
const refs = [];
for (const v of scope.variables) { const to = owner.get(v.name); if (!to) continue;
  for (const r of v.references) { const from = stmAt(r.identifier.start); if (!from) continue;
    let sc = r.from, eager = true; while (sc && sc !== scope) { if (sc.type === 'function' && !runsInPlace(sc.block)) { eager = false; break; } sc = sc.upper; }
    if (from.kind === 'function') eager = false;
    refs.push({ name: v.name, id: r.identifier, from, to, write: r.isWrite() && !r.init, read: r.isRead(), eager }); } }

// 1. candidates, then pin what start-up code needs
const S = new Set(stm.filter(s => s.decl && ranges.some(([a, b]) => s.line >= a && s.line <= b) && !s.names.some(n => keep.has(n))));
const pinned = [];
for (let again = true; again;) { again = false;
  for (const r of refs) if (S.has(r.to) && !S.has(r.from) && r.eager) { S.delete(r.to); pinned.push(`${r.to.names.join('/')} (read at start by line ${r.id.loc.start.line})`); again = true; } }
// a moved statement whose own start-up code reads app.js names is fine: the file runs after app.js has finished

// 2 and 3. the two name lists
const out = new Map(), inn = new Map();   // name -> { write, sites }
for (const r of refs) {
  if (S.has(r.from) && !S.has(r.to)) { const o = out.get(r.name) || { write: false, kind: r.to.kind }; o.write = o.write || r.write; out.set(r.name, o); }
  if (!S.has(r.from) && S.has(r.to)) { const o = inn.get(r.name) || { write: false, kind: r.to.kind, sites: [] }; o.write = o.write || r.write; o.sites.push(r.id.loc.start.line); inn.set(r.name, o); }
}
const outLet = [...out].filter(([, o]) => o.kind === 'let').map(([n]) => n), outFix = [...out].filter(([, o]) => o.kind !== 'let').map(([n]) => n).sort();
const moved = [...S].sort((a, b) => a.start - b.start), bytes = moved.reduce((a, s) => a + s.end - s.start, 0);

console.log(`${file}: ${moved.length} statements move (${bytes} bytes of source), ${pinned.length} stay because start-up code reads them`);
pinned.forEach(p => console.log('  stays: ' + p));
console.log(`the file reads ${out.size} app.js names (${outLet.length} are let values: ${outLet.join(' ') || 'none'}; written from the file: ${[...out].filter(([, o]) => o.write).map(([n]) => n).join(' ') || 'none'})`);
console.log(`app.js reads ${inn.size} names of the file. Check that each line below runs only after the file has loaded:`);
for (const [n, o] of [...inn].sort()) console.log(`  ${n}${o.kind === 'let' ? ' (let' + (o.write ? ', written' : '') + ')' : ''}: line ${[...new Set(o.sites)].join(', ')}`);
// tests reach app.js names through the test hook: a moved name is no longer in that scope
const tdir = path.join(ROOT, 'tools', 'test'), tfiles = [...fs.readdirSync(tdir), ...fs.readdirSync(path.join(tdir, 'cases')).map(f => 'cases/' + f)].filter(f => f.endsWith('.js'));
const mnames = moved.flatMap(s => s.names), hit = {};
for (const f of tfiles) { const t = fs.readFileSync(path.join(tdir, f), 'utf8'); for (const n of mnames) if (n.length > 3 && new RegExp('\\b' + n.replace(/\$/g, '\\$') + '\\b').test(t)) (hit[f] = hit[f] || []).push(n); }
console.log(`tests that name a moved value (${Object.keys(hit).length} files): each must still pass, or the name goes in --keep`);
for (const f in hit) console.log(`  ${f}: ${hit[f].join(' ')}`);
if (!write) process.exit(0);

// rewrite: every edit is [start, end, text] on the source, applied from the end
const edits = [];
const swap = (id, text) => { const p = parents.get(id); edits.push([id.start, id.end, p && p.type === 'Property' && p.shorthand ? `${id.name}: ${text}` : text]); };
for (const r of refs) {
  if (S.has(r.from) && !S.has(r.to) && r.to.kind === 'let') swap(r.id, GP + '.' + r.name);
  if (!S.has(r.from) && S.has(r.to)) swap(r.id, `${api}.${r.name}`);
}
const apply = (text, base, list) => list.sort((a, b) => b[0] - a[0]).reduce((t, [a, b, x]) => t.slice(0, a - base) + x + t.slice(b - base), text);
// a moved statement takes the comment lines right above it
const lead = s => { const prevEnd = s.i ? stm[s.i - 1].end : fn.body.start + 1, gap = src.slice(prevEnd, s.start), m = gap.match(/\n((?:[ \t]*(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/)[ \t]*\n)+)[ \t]*$/); return m ? s.start - m[0].length + 1 : s.start; };
const pieces = moved.map(s => { const a = lead(s); return { a, b: s.end, text: apply(src.slice(a, s.end), a, edits.filter(e => e[0] >= a && e[1] <= s.end)) }; });
const apiKeys = [...inn].sort().map(([n, o]) => o.kind === 'let' ? `get ${n}() { return ${n}; }${o.write ? `, set ${n}(v) { ${n} = v; }` : ''}` : n);
const ver = (fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8').match(/version: *"([\d.]+)"/) || [])[1] || '0.0.0';
const modText = `/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (${api}) and passes its own names in one object: constants and functions as they are,
   and app.js \`let\` values as getters, so a value app.js changes later is read fresh. */
window.${glob}_V = "${ver}";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.${glob} = ${GP} => {
"use strict";
const { ${outFix.join(', ')} } = ${GP};
${pieces.map(p => p.text).join('\n')}
return { ${apiKeys.join(', ')} };
};
`;
const gObj = [...outLet.map(n => `get ${n}() { return ${n}; }${out.get(n).write ? `, set ${n}(v) { ${n} = v; }` : ''}`), ...outFix].join(', ');
const load = `/* ${file} (app split plan): loaded on first use. ${api} is null until then. */
let ${api} = null;
const ${api}Load = () => ${api} ? Promise.resolve(true) : ${api}Load.p || (${api}Load.p = new Promise(res => {
  const s = document.createElement("script"); s.src = "${file}?v=" + (CFG.version || "");
  s.onload = () => { if (lazyStale(window.${glob}_V)) { ${api}Load.p = null; s.remove(); return res(false); } try { ${api} = window.${glob}({ ${gObj} }); res(true); } catch (e) { ${api}Load.p = null; res(false); } };
  s.onerror = () => { ${api}Load.p = null; s.remove(); res(false); }; document.head.append(s); }));
`;
const cut = pieces.map(p => [p.a, p.b, '']); cut[0][2] = load.trimEnd();
const outside = edits.filter(e => !pieces.some(p => e[0] >= p.a && e[1] <= p.b));
fs.writeFileSync(path.join(ROOT, file), modText);
fs.writeFileSync(APP, apply(src, 0, [...cut, ...outside]).replace(/\n{3,}/g, '\n\n'));
const swp = path.join(ROOT, 'sw.js'), sw = fs.readFileSync(swp, 'utf8');
if (!sw.includes(`"./${file}"`)) fs.writeFileSync(swp, sw.replace('"./config.js"', `"./${file}", "./config.js"`));
// the deploy step stamps the version line of every lazy file: the new file joins its two lists
for (const [f, a, b] of [['tools/stamp.js', '"obpc.js"]', `"obpc.js", "${file}"]`], ['.github/workflows/deploy.yml', 'fr.js obpc.js', `fr.js obpc.js ${file}`]]) {
  const fp = path.join(ROOT, f), t = fs.readFileSync(fp, 'utf8'); if (t.includes(file)) continue;
  if (!t.includes(a)) { console.error(`add ${file} to the lazy file list in ${f} by hand`); continue; } fs.writeFileSync(fp, t.split(a).join(b)); }
console.log(`wrote ${file} and app.js. Call ${api}Load() before the first use, then run the tests.`);
