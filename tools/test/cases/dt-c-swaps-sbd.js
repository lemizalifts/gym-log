// Deep-test batch C (21 Dec): swaps and SBD. One check per issue, named by its GitHub number.
const { open, check, logSet } = require('../lib.js');
const ONLY = process.argv[2];   // node dt-c-swaps-sbd.js 296 runs one part
const part = n => !ONLY || ONLY === String(n);
(async () => {
  if (part(296) || part(297)) {   // week 1 D3: rows[39] is Hack squat, its first alt Pendulum squat
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', token: true }); await h.page.waitForTimeout(500);
    await h.ev('saveMach("Hack squat" + VSEP + "Prime plate", {9: "lb"}); setVariant(rows[39], "Prime plate"); render(); 1');
    await logSet(h, 39, 0, 10, 2, 220); await h.page.waitForTimeout(300); await logSet(h, 39, 1, 9, 1, 220); await h.page.waitForTimeout(300);
    await h.page.selectOption('.card[data-i="39"] select[data-a=swap]', { index: 1 }); await h.page.waitForTimeout(500);
    const s = await h.ev('[rows[39].plain, rows[39].vr, mk(rows[39]), D.log[rows[39].r - 5][45] || ""]');
    check('#296 a swap drops the old exercise\'s machine variant', s[0] === 'Pendulum squat' && s[1] === '' && s[2] === 'Pendulum squat' && s[3] === '', s);
    const t = await h.ev('[document.getElementById("tX").textContent, (ls.get("gl.rest", {}) || {}).txt || ""]'); await h.page.waitForTimeout(400);
    const kept = await h.ev('(ls.get("gl.rest", {}) || {}).txt || ""');
    check('#297 the rest bar names the swapped-in exercise', /Set 3 next · Pendulum squat/.test(t[0]) && !/Hack/.test(t[0]) && !/Hack/.test(kept), [t[0], kept]);
    check('#296/#297 no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
