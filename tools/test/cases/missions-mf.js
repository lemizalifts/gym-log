/* MF1-MF12 (Kyle 21 Dec, all marked Add): more weekly missions from the research books, shown by the person's goals.
   Clear Head (alcohol) and Caffeine Curfew are for adults only. A picked mission shows on Today as its name and exact line. */
const { open, check, lines } = require('../lib.js');
const tiles = async h => (await lines(h), await h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button b')].map(b => b.textContent)));
(async () => {
  let h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true, settings: { goals: ['muscle'] } }); await h.page.waitForTimeout(700);
  let t = await tiles(h);
  check('muscle goal: Edge Runner and Level Up show; Engine Builder and Stretch Seeker do not', ['Edge Runner', 'Level Up'].every(n => t.includes(n)) && !t.includes('Engine Builder') && !t.includes('Stretch Seeker'), t);
  check('Volume Vault shows only when the plan holds 12+ sets for each priority muscle (Rewards book RG2)', t.includes('Volume Vault') === await h.ev('rvVolOk(5)'), t);
  check('everyone sees Caffeine Curfew, Iron Clock, Sunrise Patrol, Early Finish and Clear Head', ['Caffeine Curfew', 'Iron Clock', 'Sunrise Patrol', 'Early Finish', 'Clear Head'].every(n => t.includes(n)), t);
  check('every tile has an icon and an exact line', await h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button')].every(b => b.querySelector('i svg path, i svg circle, i svg rect') && /this week\.$/.test(b.querySelector('small').textContent))));
  await h.page.click('[data-ri="10"] [data-rifoc][data-v="mf:edge"]'); await h.page.waitForTimeout(200);
  check('a picked mission is saved as mf:<key>', JSON.parse(await h.ev('JSON.stringify(settings.rvFocus)'))[5] === 'mf:edge');
  check('no errors (muscle)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true, settings: { goals: ['cardio', 'mobility'] } }); await h.page.waitForTimeout(700);
  t = await tiles(h);
  check('cardio + mobility: Engine Builder, Interval Raider and Stretch Seeker show; Edge Runner does not', ['Engine Builder', 'Interval Raider', 'Stretch Seeker'].every(n => t.includes(n)) && !t.includes('Edge Runner'), t);
  await h.browser.close();
  h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true, settings: { goals: ['muscle'], dob: '2011-03-01', ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } } }); await h.page.waitForTimeout(700);
  t = await tiles(h);
  check('under 18: no Clear Head (alcohol) or Caffeine Curfew tile (Fuel 24A.20)', t.length > 5 && !t.includes('Clear Head') && !t.includes('Caffeine Curfew'), t);
  await h.browser.close();
  h = await open({ now: '2027-01-12T10:00:00', hash: '#today', token: true, settings: { goals: ['muscle'], rvFocus: { 5: 'mf:caffeine' } } }); await h.page.waitForTimeout(700);
  check('Today shows the picked mission with its exact line', /Mission this week Caffeine Curfew Finish your last coffee 9 hours or more before bed, every day this week\./i.test(await h.page.evaluate(() => (document.querySelector('#view .rvfocus') || {}).innerText?.replace(/\s+/g, ' ') || '')));
  check('no errors (Today)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // review on PR 273: a saved mission stays a tile after its goal is removed, and is never shown as typed text
  h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true, settings: { goals: ['cardio'], rvFocus: { 5: 'mf:edge' } } }); await h.page.waitForTimeout(700);
  t = await tiles(h);
  check('a saved mission whose goal was removed still shows as a picked tile, and there is no own-goal box', t.includes('Edge Runner') && await h.page.evaluate(() => document.querySelector('[data-ri="10"] .on b')?.textContent === 'Edge Runner' && !document.querySelector('[data-rifown]')), t);
  await h.browser.close();
  // review on PR 273: an adult's saved Caffeine Curfew is hidden on Today once a birth date makes them under 18 (Fuel 24A.20)
  h = await open({ now: '2027-01-12T10:00:00', hash: '#today', token: true, settings: { goals: ['muscle'], rvFocus: { 5: 'mf:caffeine' }, dob: '2011-03-01', ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } } }); await h.page.waitForTimeout(700);
  check('under 18: a saved Caffeine Curfew does not show on Today', !(await h.page.evaluate(() => !!document.querySelector('#view .rvfocus'))));
  await h.browser.close();
// Kyle 21 Dec (Feedback): the own-goal box is gone; an own goal saved before it went still shows on Today
  h = await open({ now: '2027-01-12T10:00:00', hash: '#today', token: true, settings: { goals: ['muscle'], rvFocus: { 5: 'Drink 3 litres of water' } } }); await h.page.waitForTimeout(700);
  check('an own goal saved before still shows on Today', /Drink 3 litres of water/i.test(await h.page.evaluate(() => (document.querySelector('#view .rvfocus') || {}).innerText || '')));
  await h.browser.close();
})();
