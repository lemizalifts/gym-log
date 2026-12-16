/* Pixel effects of the game layer (lab 2 picks): pfx.js loads on first use; streak fire (PX8, PX9), session ribbon (PX7), new-best slam (PX1). */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '50', Array.from({ length: +r[3] || 3 }, () => ['10', '1']))); };
const inked = sel => { const c = document.querySelector(sel); if (!c || !c.width) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
(async () => {
  let h = await open({ now: '2026-12-14T20:00:00', hash: '#today', mut });
  check('pfx.js is not loaded before an effect needs it', await h.page.evaluate(() => !window.GNPFX));
  check('no fire under a streak of 2', await h.ev('streakFire(1) === "" && streakFire(0) === ""'));
  check('campfire from 2, brazier from 30', await h.ev('/campfire/.test(streakFire(2)) && /campfire/.test(streakFire(29)) && /brazier/.test(streakFire(30))'));
  await h.page.evaluate(() => { document.getElementById('view').insertAdjacentHTML('beforeend', '<div class="kpi kfire" id="tfire"></div>'); });
  await h.ev('document.getElementById("tfire").innerHTML = streakFire(12); pfxScan(document.getElementById("view")); 1');
  await h.page.waitForTimeout(900);
  check('bundle loaded with 26 effects', await h.page.evaluate(() => window.GNPFX && Object.keys(window.GNPFX.fx).length) === 26);
  check('campfire draws', await h.page.evaluate(inked, '#tfire canvas') > 40);
  if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + '-fire.png' });
  await h.ev('const s = ls.get("gl.sess", {}); week = 1; day = "D1"; s[sessKey()] = { start: Date.now() - 3000000, end: Date.now() - 5000 }; ls.set("gl.sess", s); location.hash = "#train"; render(); 1');
  await h.page.waitForTimeout(1300);
  check('ribbon shows right after the session', await h.page.evaluate(inked, '.sdone canvas.pfxrib') > 100);
  if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + '-ribbon.png' });
  await h.ev('render(); 1'); await h.page.waitForTimeout(200);
  check('ribbon plays once', await h.page.evaluate(() => !document.querySelector('.sdone canvas.pfxrib')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2026-12-15T17:00:00', hash: '#train' });
  await h.ev('week = 1; day = "D1"; curEx = 0; render()'); await h.page.waitForTimeout(300);
  const i = await h.ev('rows.indexOf(dayRows(1, "D1")[0])');
  await h.ev(`pbFx(${i}); 1`); await h.page.waitForTimeout(700);
  check('new best: the pixel slam plays over the card', await h.page.evaluate(inked, 'canvas.pfxfly') > 100);
  if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + '-pb.png' });
  await h.page.waitForTimeout(1600);
  check('and removes itself', await h.page.evaluate(() => !document.querySelector('canvas.pfxfly')));
  // batch D2
  await h.ev(`orbFx(${i}, 0); 1`); await h.page.waitForTimeout(500);
  check('saved set: an orb flies to the day button', await h.page.evaluate(() => document.querySelectorAll('canvas.pfxfly').length >= 1));
  await h.page.waitForTimeout(1200);
  check('the orb removes itself', await h.page.evaluate(() => !document.querySelector('canvas.pfxfly')));
  check('aurora only from 100 sessions', await h.ev('auroraHead() === ""'));
  await h.ev('ls.set("gl.dlfx", []); settings.deloadW = [week]; deloadFx(); 1'); await h.page.waitForTimeout(900);
  check('deload week: feathers play once', await h.page.evaluate(inked, 'canvas.pfxfly') > 30 && await h.ev('ls.get("gl.dlfx", []).includes(week)'));
  await h.ev('deloadFx(); 1'); await h.page.waitForTimeout(100);
  check('not a second time', await h.page.evaluate(() => document.querySelectorAll('canvas.pfxfly').length) === 1);
  if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + '-feather.png' });
  await h.ev('celebrate(document.getElementById("view"), 30, true); 1'); await h.page.waitForTimeout(700);
  if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + '-conf.png' });
  check('big confetti gets the soft pixel layer', await h.page.evaluate(() => [...document.querySelectorAll('canvas.pfxfly')].some(c => c.style.filter.includes('blur'))));
  check('no errors (pb)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
