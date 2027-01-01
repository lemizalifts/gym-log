// Facts after a session: never "more than the weight of 0 giant pandas" (finding 71).
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
  const r = await h.ev('(() => { const it = { s: "giant panda", p: "giant pandas", a: "a" }, bad = []; for (let kg = 85; kg <= 508; kg++) { const t = weightOf(kg / 100, it); if (/\\b0 /.test(t)) bad.push(kg + " kg: " + t); } return { bad, a: weightOf(.85, it), b: weightOf(1.2, it), c: weightOf(1.75, it) }; })()');
  check('85 to 508 kg against a 100 kg panda: no zero', !r.bad.length, r.bad); check('85 kg is almost one', /^almost the weight of a/.test(r.a), r.a);
  check('CONTROL 120 kg is more than one, 175 kg almost 2', /^more than/.test(r.b) && r.c === 'almost the weight of 2 giant pandas', [r.b, r.c]);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
