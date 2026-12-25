/* Deep-test batch (22 Dec), the reports about words and layout: one block per report, #457 #460 #461 #462.
   #464, #465 and #467 of the same batch were already right on main when this was built. */
const lib = require('../lib.js'), { check, logSet } = lib, H = [], open = async o => { const h = await lib.open(o); H.push(h); return h; };
const SHOT = process.env.SHOT;
const text = h => h.page.evaluate(() => document.getElementById('view').innerText), wait = (h, ms) => h.page.waitForTimeout(ms);
const shot = (h, n) => SHOT && h.page.screenshot({ path: `${SHOT}/${n}.png` });
const J = (s, m) => ({ status: s, contentType: 'application/json', body: JSON.stringify({ error: { message: m } }) });
const T = [
  async () => { for (const vp of [[390, 844], [1366, 768]]) {
    const h = await open({ now: '2026-12-14T09:00:00', hash: '#today', settings: { name: 'Zed', sheetId: 'x' }, vp }); await h.ev('showSignIn(); 1'); await wait(h, 300);
    for (const s of ['dark', 'light']) { await h.page.emulateMedia({ colorScheme: s }); const c = await h.page.evaluate(() => { const l = e => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; return (l(document.querySelector('.splash a[href="privacy.html"]')) + .05) / (.0044 + .05); });
      check(`#457 ${vp[0]} px, ${s}: the Privacy link reads at 4.5:1 or better`, c >= 4.5, c.toFixed(2)); }
    if (vp[0] > 1000) { const o = await h.page.evaluate(() => { const p = [...document.querySelectorAll('.splash p')].map(e => e.getBoundingClientRect()); return [...document.querySelectorAll('.splash .blocks i')].slice(2, 4).some(i => { const b = i.getBoundingClientRect(); return p.some(r => b.right > r.left + 1 && b.left < r.right && b.bottom > r.top && b.top < r.bottom); }); }); check('#457 PC: no left block behind the text', !o); }
    await shot(h, '457-' + vp[0]); await h.browser.close(); } },
  async () => {
    const mut = D => D.log.forEach(r => { for (let k = 7; k < 47; k++) r[k] = k === 25 || k === 26 ? r[k] : ''; });
    const h = await open({ now: '2026-12-21T09:00:00', hash: '#me', token: true, mut, vp: [320, 568] }); await h.page.evaluate(() => document.querySelector('[data-act=pracgo]').click()); await wait(h, 500);
    const s = await h.page.evaluate(() => [document.querySelector('#pracbar li').innerText, document.querySelector('.card[data-i] button.save').innerText]); check('#460 step 1 names the button on the card', /Save\.$/.test(s[0]) && /save/i.test(s[1]), s);
    await h.ev('pracTick("log"); 1');
    for (const r of ['me', 'today', 'progress', 'plan']) { await h.page.evaluate(r => { location.hash = '#' + r; }, r); await wait(h, 400); const n = await h.page.evaluate(() => { const e = document.querySelectorAll('#pracnote'); return [e.length, e[0] && e[0].innerText]; }); check(`#461 ${r}: one notice says that practice is on, with a way out`, n[0] === 1 && /Practice is on/i.test(n[1]) && /End practice/i.test(n[1]), n); if (r === 'me') { await shot(h, '461'); check('#461 Me does not offer a second start', !/Start a practice session/i.test(await text(h))); } }
    await h.page.evaluate(() => { const b = document.querySelector('#pracnote [data-act=pracgo]'); b.click(); b.click(); /* a fast double tap */ }); await wait(h, 400); check('#461 going back keeps the done steps', await h.page.evaluate(() => document.querySelectorAll('#pracbar li.ok').length === 1 && !document.getElementById('pracnote')));
    check('#461 no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); },
  async () => { for (const [s, m, want] of [[404, 'Requested entity was not found.', /cannot open your sheet/], [403, 'The caller does not have permission', /can no longer change your sheet/], [400, 'Unable to parse range: Log!A5:AV700', /The Log tab is missing or was renamed/]]) {
    const h = await open({ token: true, hash: '#train', now: '2026-12-15T09:00:00', settings: { name: 'Sam', sheetId: 'sheetX' } }); const i = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i);
    await h.page.context().route(/sheets\.googleapis|googleapis\.com\/drive/, r => r.fulfill(J(s, m))); await h.ev('refresh(true)'); await wait(h, 900); await logSet(h, i, 0, 8, 2, 60); await wait(h, 1200);
    const b = await h.page.evaluate(() => { const e = document.getElementById('banner'); return [e.innerText, !!e.querySelector('[data-act=othersheet]'), !!e.querySelector('[data-act=flush]'), e.dataset.kind]; });
    check(`#462 ${s}: after a set the banner still says why and offers another sheet`, want.test(b[0]) && /not saved/.test(b[0]) && b[1] && b[2] && !b[0].includes(m), b); if (s === 404) { await shot(h, '462');
      await h.page.context().unroute(/sheets\.googleapis|googleapis\.com\/drive/); await h.page.context().route(/sheets\.googleapis/, r => r.abort()); await h.page.evaluate(() => document.querySelector('#banner [data-act=flush]').click()); await wait(h, 900);
      const off = await h.page.evaluate(() => document.getElementById('banner').innerText); check('#462 no signal: Try again says the changes wait for a signal', /waiting for a signal/.test(off), off); await h.page.context().unroute(/sheets\.googleapis/);
      await h.page.evaluate(() => document.querySelector('#banner [data-act=flush]').click()); await wait(h, 1500); check('#462 when the sheet is back, Try again saves and the banner goes', await h.ev('queue.length === 0') && !(await h.page.evaluate(() => /not saved|cannot open/.test(document.getElementById('banner').innerText)))); }
    await h.browser.close(); } },
];
(async () => { const only = process.env.ONLY; const Q = only ? only.split(',').map(i => T[i]) : T.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) { const f = Q.shift(); try { await f(); } catch (e) { check('block ran: ' + String(e.message).slice(0, 200) + ' ' + f.toString().slice(12, 80), false); } } })); await Promise.all(H.map(h => h.browser.close().catch(() => {})));   // a block that threw left its browser open, and the file hung
})();
