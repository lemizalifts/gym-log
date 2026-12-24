const { open, check } = require('../lib.js');
// Leg extension rows in weeks 1-3: left/right reps per set in Log AS (index 44), "L/R,L/R"
const mut = sides => D => { sides.forEach((sd, w) => { const v = D.log.find(r => r[0] === String(w + 1) && r[26] === 'Leg extension - back reclined'); while (v.length < 46) v.push(''); v[7] = '40'; v[8] = '10'; v[9] = '1'; v[10] = '10'; v[11] = '1'; v[29] = '40'; v[30] = '40'; v[44] = sd; }); };
const run = async (name, sides, want) => { const h = await open({ now: '2027-01-04T09:00:00', hash: '#progress/strength', mut: mut(sides) });
  const a = await h.ev('asymList()'), txt = await h.page.evaluate(() => { const c = document.querySelector('#asymcard'); if (!c) return ''; c.querySelector('details').open = true; return c.innerText; });   // absent = '' at once (a locator waited 30 s)
  check(name, want ? a.length === 1 && /left side/.test(txt) : a.length === 0 && !txt, [a, txt.replace(/\s+/g, ' ').slice(0, 160)]); check(name + ': no errors', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close(); };
(async () => {
  await run('3 weeks left behind -> card', ['8/10,8/10', '8/10,7/10', '10/12,10/12'], true);
  await run('only 2 weeks -> no card', ['8/10,8/10', '8/10,8/10'], false);
  await run('side flips -> no card', ['8/10,8/10', '10/8,10/8', '8/10,8/10'], false);
  await run('gap under 10% -> no card', ['10/10,10/10', '10/10,9/10', '10/10,10/10'], false);
})();
