/* BS99: accessibility check (axe-core) on the four main screens and Me. Fails on "critical" problems only; "serious"
   ones are listed for a person to judge. Needs axe-core (CI installs it; locally: npm i --no-save axe-core). */
const { open, check } = require('../lib.js'); let axe;
try { axe = require('fs').readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd(), __dirname, '/tmp/axetry'] }), 'utf8'); } catch (_) { console.log('ok a11y skipped: axe-core is not installed'); process.exit(0); }
(async () => {
  for (const hash of ['#today', '#train', '#progress', '#plan', '#me']) {
    const h = await open({ hash }); await h.page.waitForTimeout(500);
    await h.page.evaluate(s => (0, eval)(s), axe);   // the test page allows eval (lib.js), not inline scripts
    const r = await h.page.evaluate(() => axe.run(document, { resultTypes: ['violations'] }).then(x => x.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, el: v.nodes[0] && v.nodes[0].target.join(' ') }))));
    const crit = r.filter(v => v.impact === 'critical'), ser = r.filter(v => v.impact === 'serious');
    check(`${hash}: no critical accessibility problems`, !crit.length, crit);
    if (ser.length) console.log(`note ${hash}: serious, for a person to judge: ` + JSON.stringify(ser));
    await h.browser.close();
  }
})();
