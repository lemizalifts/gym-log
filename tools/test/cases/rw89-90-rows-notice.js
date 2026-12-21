// RW89 + RW90 (Kyle 19 Dec 17:33, yes on both). RW89: in "See every badge" each badge is one row with a rarity bar on the
// left and a short right side (count and thin bar, or the date). RW90: on a phone the Today notice is a card above the tab
// bar; after 6 seconds it folds into a count on the profile button, and a tap there brings it back.
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ hash: '#progress' });
  await h.page.evaluate(() => { const d = document.querySelector('.bdall'); d.open = true; d.scrollIntoView({ block: 'start' }); }); await h.page.waitForTimeout(300);
  const r = await h.page.evaluate(() => { const B = [...document.querySelectorAll('.bdall .badge')], box = e => e.getBoundingClientRect(), fam = document.querySelector('.bdall .badges'), fb = [...fam.querySelectorAll('.badge')];
    const lock = B.find(b => b.classList.contains('lock') && /\d of \d/.test(b.querySelector('.bb')?.textContent || '')), rs = lock && lock.querySelector('.rs');
    return { n: B.length, rows: fb.every((b, i) => !i || box(b).top >= box(fb[i - 1]).bottom - 1), wide: fb.every(b => Math.abs(box(b).width - box(fam).width) < 2), tall: B.every(b => box(b).height >= 44),
      allRs: B.every(b => b.querySelector('.rs span')?.textContent.trim()), lockTxt: rs && rs.querySelector('span').textContent, back: lock && lock.querySelector('.bb').textContent, bar: rs && box(rs.querySelector('i')).width, fill: rs && box(rs.querySelector('i b')).width, p: lock && +lock.style.getPropertyValue('--p'),
      rsW: Math.max(...B.map(b => box(b.querySelector('.rs')).width)), over: document.documentElement.scrollWidth > innerWidth, strip: lock && getComputedStyle(lock, '::before').width, bg: lock && getComputedStyle(lock).backgroundColor }; });
  check('every badge is one full-width row, one under the other', r.n > 10 && r.rows && r.wide, r);
  check('every row is at least 44 px tall', r.tall);
  check('every row has a short right side, at most 110 px wide', r.allRs && r.rsW <= 110, r.rsW);
  const m = /(\d[\d.,]*) of (\d[\d.,]*)/.exec(r.back || '');
  check('a locked badge shows its count as "n / m" from its rule', m && r.lockTxt === m[1] + ' / ' + m[2], [r.lockTxt, r.back]);
  check('the thin bar is filled to the progress value', r.bar > 50 && Math.abs(r.fill - r.bar * r.p) < 1.5, [r.bar, r.fill, r.p]);
  check('the rarity colour is a bar on the left, the row has no fill', r.strip === '5px' && /rgba\(0, 0, 0, 0\)|transparent/.test(r.bg), [r.strip, r.bg]);
  check('the page does not scroll sideways', !r.over);
  const f = await h.page.evaluate(() => { const b = document.querySelector('.bdall .badge[data-bflip]'); b.click(); const bb = b.querySelector('.bb'), bf = b.querySelector('.bf'); return { bb: getComputedStyle(bb).display, bf: getComputedStyle(bf).display, under: bb.getBoundingClientRect().top >= bf.getBoundingClientRect().bottom - 1 }; });
  check('a tap on a row shows how it is earned under the name, and the name stays', f.bb !== 'none' && f.bf !== 'none' && f.under, f);
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(600);
  check('PC web: rows stay inside the card', await h.page.evaluate(() => { const c = document.querySelector('.bdall').getBoundingClientRect(); return [...document.querySelectorAll('.bdall .badge')].every(b => { const x = b.getBoundingClientRect(); return x.left >= c.left - 1 && x.right <= c.right + 1; }); }));
  check('no errors (badges)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ hash: '#today' }); await h.page.waitForTimeout(500);
  const st = () => h.page.evaluate(() => { const c = document.querySelector('.privline'), t = document.getElementById('tabs').getBoundingClientRect(), b = c && c.getBoundingClientRect(); return { card: !!c, body: !!c && c.parentElement === document.body, inView: !!document.querySelector('#view .privline'), gap: b && Math.round(t.top - b.bottom), op: c && getComputedStyle(c).opacity, cnt: (document.querySelector('.avatar .pcnt') || {}).textContent || '', hash: location.hash }; });
  let s = await st();
  check('phone: the notice is a card on the body, 10 px above the tab bar, and not at the top of Today', s.card && s.body && !s.inView && s.gap === 10 && s.op === '1', s);
  check('no count on the profile button while the card shows', s.cnt === '');
  // Kyle 21 Dec (look A, spec change): the phone card is one short line
  const ln = await h.page.evaluate(() => { const c = document.querySelector('body > .privline'), sp = c.querySelector('span'); return { h: Math.round(c.getBoundingClientRect().height), t: sp.textContent, one: sp.getBoundingClientRect().height < 24 }; });
  check('phone: the card is one line, at most 44 px high, with the short text', ln.h <= 44 && ln.one && /^Privacy page updated on \d+ Dec\.$/.test(ln.t), ln);
  await h.page.waitForTimeout(6100); s = await st();
  check('after 6 seconds the card goes and the profile button shows a count of 1', !s.card && s.cnt === '1', s);
  await h.page.evaluate(() => location.hash = '#plan'); await h.page.waitForTimeout(500); await h.page.evaluate(() => location.hash = '#today'); await h.page.waitForTimeout(500); s = await st();
  check('the count is still there after a visit to another tab', !s.card && s.cnt === '1', s);
  await h.page.reload(); await h.page.waitForTimeout(900); s = await st();
  check('after the app opens again the card stays folded: only the count shows', !s.card && s.cnt === '1', s);
  await h.page.click('.avatar'); await h.page.waitForTimeout(450); s = await st();
  check('a tap on the profile button brings the card back and stays on Today', s.card && s.cnt === '' && s.hash === '#today', s);
  await h.page.click('.privline .x'); await h.page.waitForTimeout(300); s = await st();
  check('Close removes the card and the count for good', !s.card && s.cnt === '' && JSON.parse(await h.ev('JSON.stringify(ls.get("gl.privacySeen"))')) === await h.ev('PRIVACY_AT'), s);
  await h.page.click('.avatar'); await h.page.waitForTimeout(450);
  check('the profile button opens Me again', (await st()).hash === '#me');
  check('no errors (notice)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
