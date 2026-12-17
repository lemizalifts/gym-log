const { open, check } = require('../lib.js');
// 1.133.0 (EQ1): catalogue credits follow the encyclopedia, and once per sheet each Library row with a catalogue name or other name takes that credit.
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train', token: true, ls: { 'gl.migCred2': {} },
    mut: D => { D.lib = [["Pec deck", "0.5", "1", ...Array(17).fill("0")], ["Rope pushdown", ...Array(15).fill("0"), "0.5", "1", "0", "0"], ["Chin-up", ...Array(11).fill("0"), "1", "0", "0", "1", "0", "0", "0", "0"], ["My own lift", "1", ...Array(18).fill("0")], ["Kettlebell swing", ...Array(4).fill("0"), "1", "0", "1", ...Array(12).fill("0")]]; } });
  const cat = n => h.ev(`(catMatch(${JSON.stringify(n)}) || {}).name || null`);
  check('Kyle\'s name "Pec deck" finds Machine fly', await cat('Pec deck') === 'Machine fly');
  check('Kyle\'s name "Lat pulldown - neutral close grip" finds the close neutral pulldown', await cat('Lat pulldown - neutral close grip') === 'Lat pulldown (close neutral V-bar)');
  check('brand names are not other names', await cat('Atlantis standing lateral raise machine') === null);
  const cred = n => h.ev(`catMatch(${JSON.stringify(n)}).cred.join(" ")`);
  const K = ["cu","cm","qv","qr","hm","ad","gl","ca","fd","sd","rd","la","ub","tr","bi","tl","tm","fa","ab"], at = (s, k) => +s.split(" ")[K.indexOf(k)];
  check('EQ2: pushdowns give the long head a full set', at(await cred('Rope pushdown'), 'tl') === 1);
  check('EQ3: chin-ups give the biceps half a set', at(await cred('Chin-up'), 'bi') === 0.5);
  check('EQ4: a plank gives the abs a full set', at(await cred('Plank'), 'ab') === 1);
  check('EQ6: kettlebell swing gives at most half a set', (await cred('Kettlebell swing')).split(' ').every(v => +v <= 0.5));
  await h.ev('(getRanges = async () => [[[""]]], migCred())'); await h.page.waitForTimeout(300);
  const w = h.writes.join(' ');
  check('migration writes the changed Library rows', /Library!B5:T5/.test(w) && /Library!B6:T6/.test(w) && /Library!B7:T7/.test(w) && /Library!B9:T9/.test(w) && /Library!AH5:AL5/.test(w), w.slice(0, 300));
  check('a name that is not in the catalogue keeps its credit', !/Library!B8:T8/.test(w));
  check('the app counts the new credit at once', await h.ev('libList().find(e => e.name === "Chin-up").cred[14]') === 0.5);
  const n = h.writes.length; await h.ev('(getRanges = async () => [[[""]]], migCred())'); await h.page.waitForTimeout(300);
  check('runs once per sheet', h.writes.length === n);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
