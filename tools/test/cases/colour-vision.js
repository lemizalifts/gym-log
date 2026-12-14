const { open, check } = require('../lib.js');
const lum = h => { if (h.length === 4) h = '#' + [...h.slice(1)].map(c => c + c).join(''); const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
const run = async cv => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train', settings: cv ? { cv } : {} });
  const o = await h.ev(`({ rar: [0,1,2,3,4,5].map(rarityCol), comp: [0,1,2,3,4,5,6,7,8,9].map(compBg), ink: [0,1,2,3,4,5,6,7,8,9].map(compInk), chip9: compChip(9), badge: modBadge("SS") })`);
  await h.page.evaluate(b => { const d = document.createElement('div'); d.id = 'tb'; d.innerHTML = b + ['LP','SH','DS','RP','BFR'].map(k => b.replace(/mb-ss/, 'mb-' + k.toLowerCase())).join(''); document.body.append(d); }, o.badge);
  o.mb = await h.page.evaluate(() => [...document.querySelectorAll('#tb .mb')].map(e => getComputedStyle(e).getPropertyValue('--c').trim()));
  o.errs = h.errs; await h.browser.close(); return o; };
(async () => {
  const std = await run(''), safe = await run('safe'), grey = await run('grey');
  check('standard: rarity and levels unchanged', std.rar[1] === '#3CCB5A' && std.comp[0] === '#5E6B7A' && /prism/.test(std.chip9) && std.mb[0] === '#2F6FE0', [std.rar[1], std.comp[0], std.mb[0]]);
  const up = a => a.every((c, i) => !i || lum(c) > lum(a[i - 1]));
  check('safe: 6 rarity steps go dark to light', up(safe.rar), safe.rar); check('safe: 10 level steps go dark to light', up(safe.comp), safe.comp);
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const crs = safe.comp.map((c, i) => +cr(c, safe.ink[i]).toFixed(1)); check('safe: level number readable on its chip (contrast 4.5+)', crs.every(v => v >= 4.5), crs);
  check('safe: level 10 has no rainbow', !/prism|gradient/.test(safe.chip9), safe.chip9.slice(0, 90));
  check('safe: 6 modifier badges, 6 different colours, changed', new Set(safe.mb).size === 6 && safe.mb[0] === '#0072B2', safe.mb);
  check('greyscale: same ordered steps', up(grey.rar) && up(grey.comp)); check('no errors', !std.errs.length && !safe.errs.length && !grey.errs.length);
})();
