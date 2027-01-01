/* Evidence audit 22 Dec 2026 ("Research/Evidence Audit 22 Dec/APP-CHANGES.md"): app text must not claim more than the
   studies show. Each check names the overstated wording it keeps out and the grade the evidence supports.
   Reads the files only, no browser. */
const fs = require('fs'), path = require('path');
const { check } = require('../lib.js');
const R = path.join(__dirname, '../../..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
const app = rd('app.js') + rd('setup.js') + rd('plan.js') + rd('cardio.js') + rd('me.js') + rd('progress.js') + rd('tap-sheets.js'), evb = JSON.parse(rd('evb.json')), exev = JSON.parse(rd('exev.json')).r;

const grade = k => (app.match(new RegExp(`"${k.replace('.', '\\.')}": \\["[^"]+", "([A-D](?:-[A-D])?)"\\]`)) || [])[1];
// grades as in the Hypertrophy Encyclopedia 2026.3: 1.3 A (failure vs not) / B (dose-response), 2.4 B / C (regional)
const want = { '1.3': 'A-B', '2.4': 'B-C', '5.8': 'C', '6.2': 'C', '7.1': 'C' };
for (const [k, g] of Object.entries(want)) check(`evidence chip ${k} shows grade ${g}`, grade(k) === g, grade(k));
const also = k => (app.match(new RegExp(`\\["${k.replace('.', '\\.')}", "[^"]+", "([A-D](?:-[A-D])?)", `)) || [])[1];
for (const k of ['1.3', '2.4', '7.1']) check(`"Also applies" row ${k} uses the same grade as its chip`, also(k) === grade(k), [also(k), grade(k)]);

const over = [
  ['1.3', /^Muscle growth improves/, 'growth with failure stated as certain'],
  ['2.1', /at least as well as a short one/, 'stretched partials can match full reps'],
  ['2.4', /variation helps all parts/, 'variation did not add size in most trials'],
  ['6.2', /best sign/, 'no head-to-head data'],
  ['6.5', /usually acceptable/, 'one 38-person tendon trial'],
  ['7.1', /in trained people/, 'one 8-week legs-only trial'],
  ['1.4', /^[^]*After 30 reps, a slower/, 'no study tested slow lowering for growth'],
  ['5.8', /^Short sleep lowers muscle building/, 'protein synthesis only, no growth trial'],
  ['5.9', /extrapolation/, 'plain words'],
  ['7.2', /does not cost muscle size/, '4 weeks off cut arm size in trained lifters']
];
for (const [k, re, why] of over) check(`evb ${k} does not overstate (${why})`, !re.test(evb[k]), evb[k].slice(0, 90));
check('evb 7.1 names the one study and its size', /one 8-week study of 43 trained adults/.test(evb['7.1']));

check('drop sets are grade B with "small studies"', /k: "DS", m: 6, g: "B", [^}]*In small studies/.test(app));
check('fat share hint does not claim research sets 25% as a floor', !/lowest the research supports/.test(app) && /25% is the app's lowest setting/.test(app));
check('glute note says 34 beginners and "similar amount", not "as much as"', /9-week study of 34 beginners/.test(app) && !/squats grew the glutes as much as hip thrusts/.test(app));
check('weekly mission never says "missed" (Attendance book N10, 4.2)', !/Mission missed/.test(app));

const ex = { 30: ['A', /does not prove the two are equal/], 32: ['C'], 42: ['A', /similar pec thickness/], 70: ['B', /9 men per group/], 455: ['A', /disagree/], 579: ['C'], 965: ['C', /1987 lab/] };
for (const [i, [g, re]] of Object.entries(ex)) check(`exercise evidence row ${i}: grade ${g}${re ? ', caveat shown' : ''}`, exev[i][1] === g && (!re || re.test(exev[i][3])), exev[i].slice(1, 2).concat(exev[i][3].slice(0, 60)));
check('cardio line says most trials were in people new to lifting', /no cost to muscle size\. Most of those trials were in people new to lifting\./.test(app));
check('mobility line says "on average" (Conditioning 16.6: 55 studies pooled; one chest trial favoured stretching)', /on average, full-range lifting improves range of motion as much as stretching does/.test(app));
check('no exercise evidence text says "equal to"', !exev.some(r => /equal to the/.test(r[3] || '')));

/* Second pass, 22 Dec: exercise labels (fr.js) against App Feature Evidence Part 1 after its 22 Dec audit */
const fr = rd('fr.js'), facts = rd('facts.js'), sel = fr.slice(fr.indexOf('const SEL = ['), fr.indexOf('const MW = ['));
check('labels: a single trial is never above grade C (1.2; a row with 2 or more trials may be B: change this check then)', sel.length > 5000 && !/Grade [AB]/.test(sel), sel.match(/Grade [AB][^.]*/g));
check('labels: incline press is Tested good for upper chest, not best (1.3)', /\["upper chest", "good"/.test(sel) && !/\["upper chest", "best"/.test(sel));
check('labels: leg press calf raise is an untested variant (1.11)', /"Standing barbell calf raise"\], \["Leg press calf raise"/.test(sel));
check('labels: no "grew the same" or "equal" from one small trial', !/\bthe same (as|\()|grew the same|was equal/.test(sel), sel.match(/.{30}(the same (as|\()|grew the same|was equal).{10}/g));
check('labels: a close variant says the trial did not test it', /const V = "The trial did not test this exercise\./.test(fr));
check('labels: the hip thrust row gives the late registration and the donated machine', /gave the hip thrust machine, and the trial was registered after it was done/.test(sel));
check('labels: squat depth rows name the trial that disagrees', (sel.match(/Bloomquist 2013/g) || []).length === 2);
const kg = n => +(facts.match(new RegExp('^' + n + '\\|[^|]*\\|([\\d.]+)', 'm')) || [])[1];
check('facts: hammerhead shark and Siberian tiger use a typical adult weight, not a record', kg('hammerhead shark') <= 300 && kg('Siberian tiger') <= 200, [kg('hammerhead shark'), kg('Siberian tiger')]);
check('one-day split: says it keeps muscle, with the over-60 limit (Bickel 2011, PMID 21131862)', /can keep the muscle you have\. Over 60, you may need two\./.test(app) && !/still builds a little/.test(app));
