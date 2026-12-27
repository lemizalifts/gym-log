/* Kyle's iPhone, 22 Dec: in the app opened from the Home Screen icon no microphone button worked (Train voice note, Feedback; the note on one set in extras.js has the same button),
   with every setting on Allow; speech worked only in Safari. iOS gives no speech to a Home Screen app (WebKit bug 225298).
   His pick (card, 21:02): hide the buttons there and say why. Safari, Android and PC keep the buttons. */
const { open, check } = require('../lib.js');
const SR = `window.SpeechRecognition = window.webkitSpeechRecognition = class { addEventListener() {} start() {} stop() {} abort() {} };`;
const dev = (ua, home) => `Object.defineProperty(navigator, "userAgent", { value: "${ua}" }); Object.defineProperty(navigator, "standalone", { value: ${home} });`;
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15", ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143 Mobile";
async function look(ua, home) {
  const h = await open({ hash: '#train', touch: true, route: async page => page.addInitScript(dev(ua, home) + SR) }), p = h.page;
  await h.ev('openVoice()'); await p.waitForTimeout(450);
  const v = await p.evaluate(() => ({ btn: !!document.querySelector('#voice [data-act=mic]'), text: document.querySelector('#voice .sheetbody').innerText, box: !!document.getElementById('vtext') }));
  await p.evaluate(() => document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on'))); await h.ev('openFeedback()'); await p.waitForTimeout(450);
  const f = await p.evaluate(() => ({ btn: !!document.querySelector('#fbsheet [data-a=fbmic]'), text: document.querySelector('#fbsheet').innerText, ph: document.getElementById('fbtext').placeholder }));
  await p.evaluate(() => document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on')));
  await h.ev(`exLoad().then(() => { rows[+document.querySelector('.card[data-i]').dataset.i].s[0].reps = '8'; render(); return 1; })`); await p.waitForTimeout(400);
  const nb = await p.$('.card[data-i] .set.saved .fsl'); await nb.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const bb = await nb.boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(400);
  const n = await p.evaluate(() => ({ open: !!document.querySelector('#exvoice.on'), btn: !!document.querySelector('#exvoice [data-xa=vnmic]'), box: !!document.getElementById('exvtext'), text: document.getElementById('exvoice')?.innerText || '' }));
  const row = await h.ev(`/Speak instead of typing/.test(accRows())`), last = await h.ev(`/Screen readers/.test(accRows())`);
  const errs = h.errs.slice(0, 3); await h.browser.close(); return { v, f, n, row, last, errs };
}
(async () => {
  const [home, tab, android] = await Promise.all([look(IPHONE, true), look(IPHONE, false), look(ANDROID, undefined)]);
  const why = /Speech does not work in the Home Screen app on iPhone\. Type your note here, or open the app in Safari to speak it\./;
  check('Home Screen app, voice note: no Start talking button, the text box stays', !home.v.btn && home.v.box, home.v);
  check('Home Screen app, voice note: one line says why and what works', why.test(home.v.text) && !/microphone on the keyboard/.test(home.v.text), home.v.text);
  check('Home Screen app, Feedback: no microphone button, and nothing tells the person to tap one', !home.f.btn && !/the mic/i.test(home.f.ph + home.f.text), home.f);
  check('Home Screen app, Feedback: the same line', why.test(home.f.text), home.f.text);
  check('Home Screen app, note on one set: no Start talking button, the text box stays, the same line', home.n.open && !home.n.btn && home.n.box && why.test(home.n.text), home.n);
  check('iPhone Safari and Android keep the button in the note on one set', tab.n.open && tab.n.btn && android.n.open && android.n.btn && !why.test(tab.n.text + android.n.text), [tab.n, android.n]);
  check('App settings: the row "Speak instead of typing" is gone only in the Home Screen app', !home.row && home.last && tab.row && android.row, [home.row, home.last, tab.row, android.row]);
  check('iPhone Safari keeps both buttons and shows no such line', tab.v.btn && tab.f.btn && !why.test(tab.v.text + tab.f.text), tab);
  check('Android keeps both buttons and shows no such line', android.v.btn && android.f.btn && !why.test(android.v.text + android.f.text), android);
  check('no page errors', !home.errs.length && !tab.errs.length && !android.errs.length, [home.errs, tab.errs, android.errs]);
})().catch(e => { console.error(e); process.exit(1); });
