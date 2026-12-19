/* Kyle 19 Dec setup test: the split follows the muscles ranked first, and the focus list reacts to sex and goals. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2027-01-06T09:00:00', hash: '#today' }); await h.page.waitForTimeout(500);
  const r1 = JSON.parse(await h.ev('JSON.stringify(splitRecs("1to3", 5, 60, ["Glutes", "Quads", "Hamstrings", "Back"]))'));
  check('5 days with glutes, quads, hamstrings first: best fit is 3 lower + 2 upper', r1[0][0] === 'lul5', r1.map(x => x[0]));
  check('the old 5-day split stays as the second choice', r1[1] && r1[1][0] === 'ulppl5', r1.map(x => x[0]));
  check('lower-led strip reads L U L U L', await h.ev('SPLITS.lul5.code') === 'LULUL');
  const r2 = JSON.parse(await h.ev('JSON.stringify(splitRecs("1to3", 5, 60, ["Chest", "Back", "Quads"]))'));
  check('5 days with chest and back first: unchanged', r2[0][0] === 'ulppl5', r2.map(x => x[0]));
  const r3 = JSON.parse(await h.ev('JSON.stringify(splitRecs("1to3", 4, 60, ["Glutes", "Quads", "Hamstrings"]))'));
  check('4 days: Upper / Lower as before', r3[0][0] === 'ul4', r3.map(x => x[0]));
  const names = pri => h.ev(`JSON.stringify(pbBuild(Object.assign(pbDefaults(), { days: 5, exp: "int", mins: 60, pri: ${JSON.stringify(pri)}, lay: "" })).ses.map(s => s.name))`).then(JSON.parse);
  const a = await names(['Hamstrings + glutes', 'Quads', 'Back']);
  check('the block builder makes 3 lower days for leg priorities', a.filter(n => /^Lower/.test(n)).length === 3 && a.length === 5, a);
  const b = await names(['Chest', 'Back', 'Quads']);
  check('the block builder keeps Upper/Lower/Push/Pull/Legs for upper priorities', b.join() === 'Upper,Lower,Push,Pull,Legs', b);
  const c = await h.ev('JSON.stringify(pbBuild(Object.assign(pbDefaults(), { days: 5, exp: "int", mins: 60, pri: ["Hamstrings + glutes", "Quads", "Back"], lay: "ulppl5" })).ses.map(s => s.name))');
  check('picking the upper-body choice in setup keeps it', JSON.parse(c)[0] === 'Upper', c);
  const first = (g, goals) => h.ev(`(ob = { gender: "${g}", goals: ${JSON.stringify(goals)} }, obFocusList()[0][0])`);
  check('women: Glutes and legs is suggested first', await first('female', ['muscle']) === 'lower');
  check('men building muscle: the list is as before', await first('male', ['muscle']) === 'bigger');
  check('strength only: Balanced first', await first('male', ['strength']) === 'balanced');
  await h.ev('ob = null');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
