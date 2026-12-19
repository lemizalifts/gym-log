// D38 (Kyle 19 Dec 00:15): in setup, height and weight can be typed with the keyboard in the unit the person picked
// (cm or ft/in; kg, lb or st/lb), on the phone and on a PC. The wheels follow the typed number, and a wheel scroll after typing
// keeps the other wheel's value.
const { open, check } = require('../lib.js');
const typeIn = (h, id, v) => h.page.evaluate(([id, v]) => { const i = document.querySelector('#obStage .obpage:last-child [data-obt="' + id + '"]'); i.value = String(v); i.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
const go = async (h, k, extra = '') => { await h.ev(`${extra} ob.dir = 1; ob.step = OB.indexOf("${k}"); obShow(); 1`); await h.page.waitForTimeout(700); };
(async () => {
  for (const [W, H] of [[390, 844], [1440, 900]]) {
    const h = await open({ ls: { 'gl.onboarded': false } }); await h.page.setViewportSize({ width: W, height: H }); const tag = W < 600 ? 'phone' : 'PC';
    await go(h, 'height', 'ob.name = "Test"; ob.gender = "female"; ob.hu = "cm";');
    check(`${tag}: height page has a box to type in cm`, await h.page.evaluate(() => !!document.querySelector('.obtyp [data-obt="hcm"]')));
    await typeIn(h, 'hcm', 200); await h.page.waitForTimeout(300);
    check(`${tag}: typing 200 sets 200 cm and the read-out`, Math.round(await h.ev('ob.hcm')) === 200 && (await h.page.textContent('#obRead')) === '200 cm');
    check(`${tag}: the cm wheel moved to 200`, await h.page.evaluate(() => document.getElementById('wh_hcm').getAttribute('aria-valuenow')) === '200');
    await typeIn(h, 'hcm', 20); await h.page.waitForTimeout(100);
    check(`${tag}: an out-of-range number is not taken`, Math.round(await h.ev('ob.hcm')) === 200);
    await h.ev('ob.hu = "ftin"; obShow(true); 1'); await h.page.waitForTimeout(500);
    await typeIn(h, 'hft', 5); await typeIn(h, 'hin', 6); await h.page.waitForTimeout(300);
    check(`${tag}: 5 ft 6 in typed = 167.6 cm`, Math.abs(await h.ev('ob.hcm') - 167.64) < 0.1, await h.ev('ob.hcm'));
    await h.page.waitForTimeout(500);
    await h.page.evaluate(() => { const w = document.getElementById('wh_hin'); w.scrollTop = 8 * 44; }); await h.page.waitForTimeout(400);
    check(`${tag}: scrolling the inch wheel keeps the feet (5 ft 8 in = 172.7 cm)`, Math.abs(await h.ev('ob.hcm') - 172.72) < 0.1, await h.ev('ob.hcm'));
    await go(h, 'weight', 'ob.wu = "kg";');
    await typeIn(h, 'wkg', 72.4); await h.page.waitForTimeout(200);
    check(`${tag}: 72.4 kg typed is kept to 0.1 kg`, Math.abs(await h.ev('ob.wkg') - 72.4) < 0.01);
    await h.ev('ob.wu = "st"; obShow(true); 1'); await h.page.waitForTimeout(500);
    await typeIn(h, 'wst', 11); await typeIn(h, 'wsl', 4);
    check(`${tag}: 11 st 4 lb typed = 71.7 kg`, Math.abs(await h.ev('ob.wkg') - 158 * 0.45359237) < 0.01);
    await h.page.focus('[data-obt="wsl"]'); await h.page.keyboard.press('Enter'); await h.page.waitForTimeout(700);
    check(`${tag}: Enter goes to the next page`, await h.ev('OB[ob.step]') === 'act');
    check(`${tag}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
