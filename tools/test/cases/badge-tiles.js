// D15 = DB3 (Kyle 16 Dec, built 18 Dec): badges as family tiles on phone and PC; every badge stays in the "See every badge" fold.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ hash: '#progress' });
  const r = await h.page.evaluate(() => { const t = [...document.querySelectorAll('.bdtile')], fams = document.querySelectorAll('.bdall .bdfam');
    return { tiles: t.length, fams: fams.length, word: t[0] && t[0].querySelector('.bdtw').textContent, dots: t.every(x => x.querySelectorAll('.bddots i').length >= 1 && x.querySelectorAll('.bddots i').length <= 12), open: document.querySelector('.bdall').open }; });
  check('one tile per badge family', r.tiles > 0 && r.tiles === r.fams, r);
  check('each tile shows a tier word and 1 to 12 dots', !!r.word && r.dots, r);
  check('every badge is still in the fold, closed when nothing is new', r.fams > 0 && !r.open, r);
  await h.page.evaluate(() => document.querySelector('.bdtile').click()); await h.page.waitForTimeout(500);
  check('tapping a tile opens the fold', await h.page.evaluate(() => document.querySelector('.bdall').open));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
