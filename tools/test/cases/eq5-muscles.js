const { open, check } = require('../lib.js');
// 1.134.0 (EQ5): lower back, neck, hip flexors, shins and calves - soleus are muscles of their own. Their Library credit is in AH:AL
// and their weekly sets in Weekly Review BQ:BU, so no older column or formula moves.
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train', token: true, ls: { 'gl.migCred2': {} },
    mut: D => { const z = n => Array(n).fill("0");
      D.lib = [["Seated calf raise", ...z(7), "1", ...z(11)], ["Back extension machine (seated)", ...z(6), "1", ...z(12)], ["My calf thing", ...z(7), "1", ...z(11), "", ...z(12), "0", "0", "0", "0", "1"]]; } });
  check('24 muscles, the 5 new ones last', await h.ev('MUSC.length === 24 && MUSC.slice(19).join() === "Lower back,Neck,Hip flexors,Shins,Calves - soleus" && MUSC[7] === "Calves - gastrocnemius"'));
  const cred = n => h.ev(`catMatch(${JSON.stringify(n)}).cred.join(" ")`), at = async (n, k) => +(await cred(n)).split(' ')[k];
  check('seated calf raise trains the soleus only', await at('Seated calf raise', 23) === 1 && await at('Seated calf raise', 7) === 0);
  check('standing calf raise trains both calf muscles', await at('Standing calf raise (machine)', 7) === 1 && await at('Standing calf raise (machine)', 23) === 1);
  check('back extension machine gives the lower back a set', await at('Back extension machine (seated)', 19) === 1);
  check('tibialis raise gives the shins a set', await at('Tibialis raise', 22) === 1);
  check('hanging leg raise gives the hip flexors a set', await at('Hanging leg raise', 21) === 1);
  check('a Library row reads its new credit from AH:AL', await h.ev('libList().find(e => e.name === "My calf thing").cred[23]') === 1);
  await h.ev('(getRanges = async () => [[[""]]], migCred())'); await h.page.waitForTimeout(300); const w = h.writes.join(' ');
  check('migration writes both credit ranges of a matched row', /Library!B5:T5/.test(w) && /Library!AH5:AL5/.test(w), w.slice(0, 200));
  check('a row that is not in the catalogue is not touched', !/Library!AH7:AL7/.test(w));
  check('seated calf raise moved from gastrocnemius to soleus', await h.ev('JSON.stringify([libList()[0].cred[7], libList()[0].cred[23]])') === '[0,1]');
  const n0 = h.writes.length; await h.ev('ensureLibrary("Neck harness extension", catMatch("Neck harness extension") ? catMatch("Neck harness extension").cred : MUSC.map((_, k) => k === 20 ? 1 : 0))'); await h.page.waitForTimeout(300);
  check('a new Library row writes AH:AL too', h.writes.slice(n0).join(' ').includes('Library!AH8:AL8'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
