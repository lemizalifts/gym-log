/* 1.123.0 (Kyle 16 Dec): every tiered badge family has a badge at each rarity up to Mythic; 10,000 hard sets exists;
   Overall badges wait for one full week; Strength badges from old scores are cleared once. */
const { open } = require('../lib.js');
let fail = 0; const check = (m, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (d !== undefined && !c ? '  ' + JSON.stringify(d) : '')); if (!c) fail++; };
(async () => {
  const h = await open({ hash: '#progress', ls: { 'gl.badgesSeen': ['Overall Elite', 'First muscle World Class', '100 sessions'], 'gl.badgeVer': 4 } });
  await h.page.waitForTimeout(600);
  const B = JSON.parse(await h.ev('badgeCheck(); JSON.stringify(badges())'));
  const fam = {}; B.forEach(b => { (fam[b[0]] = fam[b[0]] || new Set()).add(b[3]); });
  const single = new Set(['Milestones']);
  for (const [f, rs] of Object.entries(fam)) if (!single.has(f)) check(f + ': rarities 0 to 5', [0, 1, 2, 3, 4, 5].every(r => rs.has(r)), [...rs]);
  check('10,000 hard sets badge', B.some(b => b[1] === '10,000 hard sets' && b[3] === 5));
  const seen = JSON.parse(await h.ev('JSON.stringify(ls.get("gl.badgesSeen", []))'));
  check('old Strength badges cleared once', !seen.includes('Overall Elite') && !seen.includes('First muscle World Class'), seen.filter(n => /Overall|muscle/.test(n)));
  check('1.135.0 reset: a kept badge that is not earned now is taken away', !seen.includes('100 sessions'), seen);
  const ov = B.filter(b => /^Overall /.test(b[1]));
  check('Overall badges explain the full-week rule or are earned honestly', ov.every(b => !b[2] || b[5].startsWith('Overall now')), ov.map(b => [b[1], b[2], b[5]]));
  check('no errors', !h.errs.length, h.errs);
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
