/* T49: the deploy stamp writes the new version into prog.js and tt.js too, so an open older page can see it is older. */
const { check } = require('../lib.js');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const REPO = path.resolve(__dirname, '..', '..', '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gn-stamp-'));
for (const f of ['config.js', 'index.html', 'sw.js', 'prog.js', 'tt.js', 'patch-notes.json']) fs.copyFileSync(path.join(REPO, f), path.join(tmp, f));
const v = cp.execFileSync('node', [path.join(REPO, 'tools', 'stamp.js'), 'fix'], { cwd: tmp }).toString().trim();
const at = f => (fs.readFileSync(path.join(tmp, f), 'utf8').match(/GN_[A-Z]+_V = "([\d.]+)"/) || [])[1];
check('stamp: prog.js gets the new version', at('prog.js') === v, [at('prog.js'), v]);
check('stamp: tt.js gets the new version', at('tt.js') === v, [at('tt.js'), v]);
check('stamp: config.js has the same version', fs.readFileSync(path.join(tmp, 'config.js'), 'utf8').includes(`version: "${v}"`));
fs.rmSync(tmp, { recursive: true, force: true });
// between stamps the repo's own lines must match config.js, or lazyStale reloads every open (a version set by hand)
const cv = fs.readFileSync(path.join(REPO, 'config.js'), 'utf8').match(/version: "([\d.]+)"/)[1];
for (const f of ['prog.js', 'tt.js']) check(`repo: ${f} version line matches config.js`, (fs.readFileSync(path.join(REPO, f), 'utf8').match(/GN_[A-Z]+_V = "([\d.]+)"/) || [])[1] === cv);
