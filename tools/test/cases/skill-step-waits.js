// Calisthenics: a step passed before its 2 weeks are over goes up when they are, also when the app was opened in between (Training Types 1.3, 4.2).
const { open, check } = require('../lib.js');
const ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10), ses = n => ({ d: ago(n), i: 4, s: [1, 2, 3].map(() => [12, '', '2', '', '']) });
(async () => {
  const h = await open({ fast: true, now: '2026-12-29T09:00:00', hash: '#train', token: true, settings: { styles: ['pump', 'body'], trMode: 'body', age: '30' } }); await h.ev('ttLoad().then(() => 1)'); await h.ev('setTab = true');
  const at = async n => { await h.page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 29 + n, 9))); return h.ev('(() => { render(); return settings.ttBody.st.push.i; })()'); };
  const put = lg => h.ev(`settings.ttBody = { set: 1, skills: ["push"], eq: [], st: { push: { i: 4, since: "${ago(10)}", start: "${ago(10)}", own: 3, tnext: "2027-12-01" } }, lg: { push: ${JSON.stringify(lg)} } }`);
  await put([ses(5), ses(1)]);
  let a = await at(0), b = await at(3), c = await at(4); check('passed on day 9, app opened on day 10 and 13: the step goes up on day 14', a === 4 && b === 4 && c === 5, [a, b, c]);
  await put([ses(5), { ...ses(1), s: [[8, '', '2', '', '']] }]); a = await at(0); c = await at(6);
  check('CONTROL the second session did not pass: no step up', a === 4 && c === 4, [a, c]);
  await put([ses(5), ses(1)]); await h.ev(`settings.hold = "${ago(2)}"`); const on = await h.ev('holdOn()'); await at(0); a = await at(5); 
  check('CONTROL Hold progress on: no step up', on && a === 4, [on, a]);
  await h.ev('delete settings.hold'); a = await at(6); check('CONTROL Hold progress off again: a pass from the hold does not move the step', a === 4, a);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
