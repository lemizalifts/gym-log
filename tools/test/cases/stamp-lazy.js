/* T49: the deploy stamp writes the new version into prog.js and tt.js too, so an open older page can see it is older. */
const { check } = require('../lib.js');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const REPO = path.resolve(__dirname, '..', '..', '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gn-stamp-'));
for (const f of ['index.html', 'patch-notes.json', ...fs.readdirSync(REPO).filter(f => f.endsWith('.js'))]) fs.copyFileSync(path.join(REPO, f), path.join(tmp, f));
fs.writeFileSync(path.join(tmp, 'brand-new.js'), '/* x */\nwindow.GN_BN2_V = "0.0.1";\nwindow.GN_BN2 = G => {};\n');   // a new lazy file with no edit to the deploy files
const v = cp.execFileSync('node', [path.join(REPO, 'tools', 'stamp.js'), 'fix'], { cwd: tmp }).toString().trim();
const at = f => (fs.readFileSync(path.join(tmp, f), 'utf8').match(/GN_[A-Z0-9_]+_V = "([\d.]+)"/) || [])[1];
check('stamp: prog.js gets the new version', at('prog.js') === v, [at('prog.js'), v]);
check('stamp: tt.js gets the new version', at('tt.js') === v, [at('tt.js'), v]);
check('stamp: fr.js gets the new version', at('fr.js') === v, [at('fr.js'), v]);
check('stamp: a new lazy file gets it with no edit to stamp.js', at('brand-new.js') === v, [at('brand-new.js'), v]);
const stamped = fs.readdirSync(tmp).filter(f => f !== 'brand-new.js' && at(f) === v).sort();
// deploy.yml commits the files its own search finds: run that line here
const dl = fs.readFileSync(path.join(REPO, '.github', 'workflows', 'deploy.yml'), 'utf8').match(/lazy=\$\((git grep .*)\)\n/);
const found = dl ? cp.execFileSync('bash', ['-c', dl[1]], { cwd: REPO }).toString().trim().split('\n').sort() : [];
check('deploy.yml commits exactly the files stamp.js writes', stamped.length > 0 && String(found) === String(stamped), [found, stamped]);
check('stamp: config.js has the same version', fs.readFileSync(path.join(tmp, 'config.js'), 'utf8').includes(`version: "${v}"`));
fs.rmSync(tmp, { recursive: true, force: true });
// between stamps a repo line must never be newer than config.js, or lazyStale reloads every open (a version set by hand).
// An older line is harmless (lazyStale acts only on a newer file) and is normal in a PR's test merge with main until the
// deploy stamp sets every line; the stamp itself is checked above.
const cv = fs.readFileSync(path.join(REPO, 'config.js'), 'utf8').match(/version: "([\d.]+)"/)[1];
const vGt = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
for (const f of stamped) { const v = (fs.readFileSync(path.join(REPO, f), 'utf8').match(/GN_[A-Z0-9_]+_V = "([\d.]+)"/) || [])[1];
  check(`repo: ${f} has a version line no newer than config.js`, !!v && !vGt(v, cv), [v, cv]); }
// every file app.js loads later (s.src = "x.js?v=") carries a version line, is stamped, and its loader checks it
const app = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8');
for (const [, f] of app.matchAll(/(?:s\.src = |lazyFile\(\w+, )"([a-z-]+\.js)(?:\?v=)?"/g)) {
  const k = (fs.readFileSync(path.join(REPO, f), 'utf8').match(/window\.(GN_[A-Z0-9_]+_V) = "/) || [])[1];
  check(`lazy ${f}: has a version line, stamp.js writes it, its loader checks it`, !!k && stamped.includes(f) && app.includes(`lazyStale(window.${k})`), k);
}
