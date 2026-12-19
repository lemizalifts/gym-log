// D36 (Kyle 18 Dec 23:12, accepted): Sunday review on a rest day, web layout B v2. On a PC: the greeting is the page headline
// above the practice card, the privacy note sits at the bottom, the review card is beside the plan card with Continue in its
// header, and the side bar shows the logo next to "Gym Nut". The phone layout does not change.
const { open, check } = require('../lib.js');
(async () => { let h = await open({ now: '2027-01-10T10:00:00', hash: '#today', token: true });
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(800);
  const r = await h.page.evaluate(() => { const v = document.getElementById('view'), box = s => { const e = v.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const g = v.querySelector('.greet span'); return { dsk: document.documentElement.classList.contains('dsk'), greet: box('.greet'), prac: box('.pracoffer'), priv: box('.privline'), plan: box('.plancard'), rv: box('.rvday'), go: box('.rvday .rvdgo'),
      font: g && getComputedStyle(g).fontSize, last: [...v.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect().bottom).sort((a, b) => b - a)[0],
      logo: !!document.querySelector('#side .brand img.bmark[src="icons/mark.svg"]'), brand: (document.querySelector('#side .brand') || {}).textContent }; });
  check('PC layout is on', r.dsk, r.dsk);
  check('rest day shows the review card and the plan card', r.rv && r.plan, { rv: r.rv, plan: r.plan });
  check('greeting is a big headline above the practice card', r.greet && parseFloat(r.font) >= 40 && (!r.prac || r.greet.y < r.prac.y), { greet: r.greet, prac: r.prac, font: r.font });
  check('review card sits beside the plan card, wider', r.rv && r.plan && Math.abs(r.rv.y - r.plan.y) < 4 && r.rv.x > r.plan.x && r.rv.w > r.plan.w, { rv: r.rv, plan: r.plan });
  check('Continue is in the review card header (top right)', r.go && r.go.x > r.rv.x + r.rv.w / 2 && r.go.y < r.rv.y + 80, r.go);
  check('privacy note is at the bottom of the page', !r.priv || r.priv.y + r.priv.h >= r.last - 2, { priv: r.priv, last: r.last });
  check('side bar shows the logo next to Gym Nut', r.logo && /Gym Nut/.test(r.brand), r.brand);
  check('the logo is in the offline cache list (sw.js), so it shows offline', /"\.\/icons\/mark\.svg"/.test(require('fs').readFileSync(require('path').join(__dirname, '..', '..', '..', 'sw.js'), 'utf8')));
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(600);
  const p = await h.page.evaluate(() => { const g = document.querySelector('#view .greet span'); return { dsk: document.documentElement.classList.contains('dsk'), side: !!document.getElementById('side'), font: g && getComputedStyle(g).fontSize }; });
  check('phone: no PC layout, greeting keeps its phone size', !p.dsk && !p.side && (!p.font || parseFloat(p.font) < 40), p);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
