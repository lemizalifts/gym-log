/* App split plan, step 2 (22 Dec): the contract between app.js and the files it loads on first use.
   A lazy file is one function, window.GN_X = G => {...}: it reads app.js names from G (tt.js names it A). This test reads the files as text
   and fails when a lazy file asks for a name app.js does not pass, when a lazy file is not in the service worker's list
   (it would not work offline), or when index.html loads it at start. No browser. */
const { check } = require('../lib.js'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const app = rd('app.js'), sw = rd('sw.js'), html = rd('index.html');
// every script the app adds to the page itself (app.js or a lazy file): "name.js?v=" or "vendor/name.js"
const all = fs.readdirSync(ROOT).filter(f => f.endsWith('.js') && f !== 'sw.js').map(rd).join('\n');
const lazy = [...new Set([...all.matchAll(/(?:\.src = |lazyFile\(\w+, )"([\w/.-]+\.js)(\?v=)?"/g)].map(m => m[1]))].filter(f => !/^https?:/.test(f));
check('app.js loads at least 5 files on first use', lazy.length >= 5, lazy);
const lazyFile = new Function("document", "CFG", (app.match(/^const lazyFile = [\s\S]*?\n(?=\S)/m) || [""])[0] + "return lazyFile;");
(async () => { for (const newer of [true, false]) {
  let el, started = false, answer; const load = {};
  lazyFile({ createElement: () => el = { remove() {} }, head: { append() {} } }, {})(load, "x.js", () => newer, () => { started = true; }).then(a => { answer = a; });
  el.onload(); await null;
  check(newer ? "lazyFile: a newer file does not start, and the next call tries again" : "lazyFile: a file of this version starts", newer ? !started && answer === false && !load.p : started && answer === true, { started, answer });
} })();
for (const f of lazy) {
  check(`${f} exists`, fs.existsSync(path.join(ROOT, f)));
  check(`${f} is in the service worker list (works offline)`, sw.includes(`"./${f}"`));
  check(`${f} is not loaded at start by index.html`, !html.includes(`src="${f}`));
}
// the object literal app.js passes to window.GN_X( ... ): its keys, read with a bracket count (strings in it hold no brackets)
const passed = name => {
  const at = app.indexOf(`window.${name}({`); if (at < 0) return null;
  let i = at + name.length + 9, d = 1; while (d && i < app.length) { const c = app[i++]; if (c === '{') d++; else if (c === '}') d--; }
  let body = app.slice(at + name.length + 9, i - 1), was;   // drop every bracket pair (getter bodies, arrow values, calls), then each piece between commas starts with its key
  do { was = body; body = body.replace(/\{[^{}]*\}|\([^()]*\)|\[[^\[\]]*\]/g, ''); } while (body !== was);
  const keys = new Set(), sets = new Set();
  for (const part of body.split(',')) { const m = part.trim().match(/^(get |set )?([A-Za-z_$][\w$]*)/); if (m) { keys.add(m[2]); if (m[1] === 'set ') sets.add(m[2]); } }
  return { keys, sets };
};
for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.js') && f !== 'app.js')) {
  const src = rd(f), m = src.match(/window\.(GN_[A-Z0-9_]+) = ([\w$]+) => \{/); if (!m) continue; const g = m[2].replace(/\$/g, '\\$');
  const has = passed(m[1]);
  check(`${f}: app.js calls window.${m[1]}`, !!has); if (!has) continue;
  const asked = new Set([...src.matchAll(new RegExp('const \\{([^}]*)\\} = ' + g + ';', 'g'))].flatMap(x => x[1].split(',').map(s => s.trim().split(':')[0].trim()).filter(Boolean)));
  for (const x of src.matchAll(new RegExp('\\b' + g + '\\.([A-Za-z_$][\\w$]*)', 'g'))) if (!(x[1] in Array.prototype)) asked.add(x[1]);   // a local list named G (prog.js) calls G.map: not an app.js name
  const miss = [...asked].filter(n => !has.keys.has(n));
  check(`${f}: app.js passes every name the file asks for (${asked.size})`, miss.length === 0, miss);
  const wr = [...new Set([...src.matchAll(new RegExp('\\b' + g + '\\.([A-Za-z_$][\\w$]*)\\s*(?:[-+*/]?=(?!=)|\\+\\+|--)', 'g'))].map(x => x[1]))].filter(n => !has.sets.has(n));
  check(`${f}: app.js has a setter for every value the file writes`, wr.length === 0, wr);
  // tools/stamp.js and deploy.yml find a lazy file by this line; without it an older open page runs a newer file with the old name list
  check(`${f} has its version line`, new RegExp('^window\\.' + m[1] + '_V = "\\d+\\.\\d+\\.\\d+"', 'm').test(src));
  check(`${f}: app.js checks that version (lazyStale)`, app.includes(`lazyStale(window.${m[1]}_V)`));
}
