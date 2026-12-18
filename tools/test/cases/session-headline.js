/* BS86 (1.144.0): each logged session in the plan list gets one plain headline. */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '50', [['10', '1'], ['10', '1']])); D.log.filter(r => r[0] === '2' && r[1] === 'D1').forEach((r, k) => fill(r, k ? '50' : '70', [['10', '1'], ['10', '1']])); };
(async () => {
  const h = await open({ now: '2027-01-10T09:00:00', hash: '#plan', mut });
  const h1 = await h.ev('sessHeadline(1, "D1")'), h2 = await h.ev('sessHeadline(2, "D1")');
  check('first session: top set sentence', /^Top set: .+ × 10\.$/.test(h1), h1);
  check('second session: the new best', / 70 kg × 10, a new best\.$/.test(h2), h2);
  check('no session logged: no headline', await h.ev('sessHeadline(9, "D3")') === '');
  check('plain text, no hype words', !/!|crush|beast|smash/i.test(h1 + h2));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
