// Calisthenics: an exercise from the app's own list shows its ladder step and hold timer on Train (Training Types 4.2).
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ fast: true, now: '2026-12-29T09:00:00', hash: '#train', token: true, settings: { styles: ['pump', 'body'], trMode: 'body', age: '30' } }); await h.ev('ttLoad().then(() => 1)');
  const list = require('fs').readFileSync(require('path').join(__dirname, '../../../exercises.js'), 'utf8');
  const step = n => h.ev(`(ttStep({ plain: ${JSON.stringify(n)}, s: [] }).match(/<b>(.*?)<.b>/) || [])[1] || ""`);
  const want = { 'Incline push-up (hands elevated)': 'PU2', 'Chest dip (parallel bars, forward lean)': 'DP4', 'Triceps dip (parallel bars, upright)': 'DP4', 'Weighted chest dip': 'DP6', 'Inverted row (feet elevated)': 'RW4', 'Pistol squat (assisted)': 'SQ5',
    'Tuck L-sit': 'LS1', 'Handstand push-up (wall, strict)': 'HP3', 'Explosive pull-up (high pull to chest or waist)': 'MU1', 'Straight bar dip': 'MU2', 'Muscle-up transition drill (low bar or band-assisted)': 'MU3', 'Bar muscle-up (strict)': 'MU4',
    'Front lever (full)': 'FL6', 'Back lever (full)': 'BL5', 'Planche (full)': 'PN7' };
  for (const n in want) { const t = await step(n); check(`${n} is in the list and shows ${want[n]}`, list.includes(`["${n}"`) && t.endsWith(want[n]), t); }
  check('Tuck L-sit has the hold timer', await h.ev('/data-tt="hold"/.test(ttStep({ plain: "Tuck L-sit", s: [] }))'));
  await h.ev('settings.ttBody = { set: 1, skills: ["dip"], st: { dip: { i: 4, since: "2026-12-01", start: "2026-12-01" } }, lg: {} }');
  const own = await step('Triceps dip (parallel bars, upright)'); check('the own step wins when one exercise has two steps', own.endsWith('DP5'), own);
  const old = [await step('Dip'), await step('Pull-up'), await step('Planche lean')]; check('CONTROL names that matched before still match', old[0].endsWith('DP5') && old[1].endsWith('PL6') && old[2].endsWith('PN1'), old);
  const no = [await step('Bulgarian split squat (DB)'), await step('Machine dip (seated)')]; check('CONTROL a loaded or machine lift shows no bodyweight step', !no[0] && !no[1], no);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
