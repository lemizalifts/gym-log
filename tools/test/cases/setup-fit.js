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
  // a day that took a ranked muscle from outside its split is named "Push + back" (U8, 22 Dec): the split order is checked on the part before " + "
  const names = pri => h.ev(`JSON.stringify(pbBuild(Object.assign(pbDefaults(), { days: 5, exp: "int", mins: 60, pri: ${JSON.stringify(pri)}, lay: "" })).ses.map(s => s.name.split(" + ")[0]))`).then(JSON.parse);
  const a = await names(['Hamstrings + glutes', 'Quads', 'Back']);
  check('the block builder makes 3 lower days for leg priorities', a.filter(n => /^Lower/.test(n)).length === 3 && a.length === 5, a);
  const b = await names(['Chest', 'Back', 'Quads']);
  check('the block builder keeps Upper/Lower/Push/Pull/Legs for upper priorities', b.join() === 'Upper,Lower,Push,Pull,Legs', b);
  const c = await h.ev('JSON.stringify(pbBuild(Object.assign(pbDefaults(), { days: 5, exp: "int", mins: 60, pri: ["Hamstrings + glutes", "Quads", "Back"], lay: "ulppl5" })).ses.map(s => s.name.split(" + ")[0]))');
  check('picking the upper-body choice in setup keeps it', JSON.parse(c)[0] === 'Upper', c);
  // Kyle 21 Dec: a friend set up with LULUL could not change it; the builder now has a split pick on 5 days
  const lay = l => h.ev(`JSON.stringify(pbBuild(Object.assign(pbDefaults(), { days: 5, exp: "int", mins: 60, pri: ["Glutes", "Quads", "Back"], lay: "${l}" })).ses.map(s => s.name.split(" + ")[0]))`).then(JSON.parse);
  check('builder PPLUL pick: Push, Pull, Legs, Upper, Lower', (await lay('pplul5')).join() === 'Push,Pull,Legs,Upper,Lower', await lay('pplul5'));
  check('builder ULPPL pick beats lower-led priorities', (await lay('ulppl5')).join() === 'Upper,Lower,Push,Pull,Legs', await lay('ulppl5'));
  await h.ev('(pb = { o: Object.assign(pbDefaults(), { days: 5, lay: "lul5" }), plan: null }, location.hash = "#plan/build")'); await h.page.waitForTimeout(400);
  check('builder shows the split row on 5 days with LULUL on', await h.ev('document.querySelector("[data-pb=lay] .on")?.textContent') === 'LULUL');
  await h.page.click('[data-pb=lay] [data-v=pplul5]'); await h.page.waitForTimeout(200);
  check('tapping PPLUL picks it', await h.ev('pb.o.lay') === 'pplul5' && await h.ev('document.querySelector("[data-pb=lay] .on")?.textContent') === 'PPLUL');
  await h.page.click('[data-pb=days] [data-v="4"]'); await h.page.waitForTimeout(200);
  check('no split row on 4 days', await h.ev('!document.querySelector("[data-pb=lay]")'));
  const first = (g, goals) => h.ev(`(ob = { gender: "${g}", goals: ${JSON.stringify(goals)} }, obFocusList()[0][0])`);
  // SG7 (Kyle 20 Dec): Balanced is suggested first for everyone; sex never sets the focus
  check('women: Balanced is suggested first', await first('female', ['muscle']) === 'balanced');
  check('men building muscle: Balanced is suggested first', await first('male', ['muscle']) === 'balanced');
  check('strength only: Balanced first', await first('male', ['strength']) === 'balanced');
  // goals with no order: Lose fat + Build muscle follows training age and body fat (Fuel 2.3)
  const np = (exp, kg, goals) => h.ev(`(settings.exp = "${exp}", settings.height = 165, settings.weight = ${kg}, settings.gender = "female", settings.goals = ${JSON.stringify(goals)}, (n => n.goal + " " + n.adj + " " + n.kcal + " " + n.maint)(nutriPlan()))`);
  const sameOrder = (await np('1to3', 60, ['fatloss', 'muscle'])) === (await np('1to3', 60, ['muscle', 'fatloss']));
  check('goal order no longer changes the target', sameOrder);
  const nl = await np('start', 75, ['muscle', 'fatloss']);
  check('new lifter with more fat to lose (BMI 27.5): 15% under', /^recomp-new -0.15 /.test(nl), nl);
  const ne = await np('start', 55, ['muscle', 'fatloss']);
  check('new and lean (BMI 20.2): 10% under', /^recomp-lean -0.1 /.test(ne), ne);
  const tr = await np('3plus', 60, ['fatloss', 'muscle']);
  check('trained and lean: 10% under the first guess', /^recomp -0.1 /.test(tr), tr);
  const th = await np('1to3', 85, ['fatloss', 'muscle']);
  check('trained with BMI 31: 10% under', /^recomp-loss -0.1 /.test(th), th);
  const bm = await np('1to3', 60, ['muscle', 'strength']);
  check('build muscle + get stronger: a small surplus, same in any order', /^gain 0.075 /.test(bm) && bm === await np('1to3', 60, ['strength', 'muscle']), bm);
  await h.ev('ob = null');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
