/* BS101: SHEET.md must match template.json and the app columns (run python3 tools/make-dictionary.py after a change). */
const { check } = require('../lib.js'); const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..'), f = path.join(ROOT, 'SHEET.md'), was = fs.readFileSync(f, 'utf8');
execFileSync('python3', [path.join(ROOT, 'tools', 'make-dictionary.py')], { cwd: ROOT });
const now = fs.readFileSync(f, 'utf8'); if (now !== was) fs.writeFileSync(f, was);
check('SHEET.md is up to date (run python3 tools/make-dictionary.py)', now === was);
check('it lists the app columns Log AV and Daily BN', /\| AV \| Done at \(first set\) \| app \|/.test(now) && /\| BN \| Enjoyment \(1-5, app\) \| app \|/.test(now));
