/* Voice note in the feedback box (Kyle 19 Dec 10:41-10:42): speak instead of typing, no kind needed; the kind is
   matched on the owner's side. FB2 (11:26): kind buttons open with explainers, round mic in the text box corner.
   A fake SpeechRecognition stands in for the browser's own. */
const { open, check } = require('../lib.js');
const FAKE = `window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { const r = [{ 0: { transcript: "the session is finished but there is no tick on the day" }, isFinal: true, length: 1 }];
  this.onresult && this.onresult({ resultIndex: 0, results: r }); setTimeout(() => this.onend && this.onend(), 50); }, 50); } stop() { this.onend && this.onend(); } };`;
// the harness answers no append, so a sent note stays in the phone's queue (gl.fbq): read both
const rowOf = async h => JSON.stringify(h.writes) + " " + await h.ev('JSON.stringify(ls.get("gl.fbq", []))');
(async () => {
  const h = await open({ hash: '#today' });
  await h.page.evaluate(FAKE); await h.ev('openFeedback()'); await h.page.waitForTimeout(400);
  check('the mic button shows when the browser can turn speech into text', await h.page.evaluate(() => !!document.querySelector('#fbsheet [data-a=fbmic]')));
  check('FB2: the kind buttons show open with their explainers, none picked, marked optional', await h.page.evaluate(() => document.querySelectorAll('#fbsheet .fbkinds [data-a=fbk] small').length === 9 && !!document.querySelector('#fbsheet .fbkinds').offsetHeight && !document.querySelector('#fbsheet [data-a=fbk].on') && /Optional/.test(document.querySelector('#fbsheet .fbopt').innerText)));
  check('FB2: the mic sits inside the text box', await h.page.evaluate(() => !!document.querySelector('#fbsheet .fbta [data-a=fbmic]')));
  await h.page.click('#fbsheet [data-a=fbmic]'); await h.page.waitForTimeout(400);
  check('the spoken words fill the text box', await h.page.evaluate(() => document.getElementById("fbtext").value.trim() === "the session is finished but there is no tick on the day"));
  check('after speaking the mic offers to speak more', await h.page.evaluate(() => document.querySelector('#fbsheet [data-a=fbmic]').getAttribute('aria-label') === 'Speak more'));
  await h.page.click('#fbsheet [data-act=fbsend]'); await h.page.waitForTimeout(1200);
  check('a spoken note is sent with the kind "Voice note"', /"Voice note","the session is finished but there is no tick on the day"/.test(await rowOf(h)), (await rowOf(h)).slice(0, 300));
  await h.ev('openFeedback()'); await h.page.waitForTimeout(300);
  await h.page.fill('#fbtext', 'typed note one'); await h.page.click('#fbsheet [data-act=fbsend]'); await h.page.waitForTimeout(1200);
  check('a typed note with no kind is sent as "Not sorted"', /"Not sorted","typed note one"/.test(await rowOf(h)));
  await h.ev('openFeedback()'); await h.page.waitForTimeout(300);
  await h.page.click('#fbsheet [data-a=fbk][data-v="Bug"]'); await h.page.click('#fbsheet [data-a=fbk][data-v="Bug"]');
  check('tapping a picked kind again un-picks it', await h.page.evaluate(() => !document.querySelector('#fbsheet [data-a=fbk].on')));
  await h.page.click('#fbsheet [data-a=fbk][data-v="Feature idea"]');
  check('a picked kind is marked', await h.page.evaluate(() => document.querySelector('#fbsheet [data-a=fbk].on')?.dataset.v === 'Feature idea'));
  await h.page.fill('#fbtext', 'typed note two'); await h.page.click('#fbsheet [data-act=fbsend]'); await h.page.waitForTimeout(1200);
  check('a picked kind is sent as picked', /"Feature idea","typed note two"/.test(await rowOf(h)), (await rowOf(h)).slice(-300));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const g = await open({ hash: '#today' });
  await g.page.evaluate(() => { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; }); await g.ev('openFeedback()'); await g.page.waitForTimeout(300);
  check('no mic button where the browser has no speech to text (the keyboard mic still works)', await g.page.evaluate(() => !document.querySelector('#fbsheet [data-a=fbmic]') && !!document.getElementById('fbtext')));
  const pv = require('fs').readFileSync(require('path').join(__dirname, '..', '..', '..', 'privacy.html'), 'utf8');
  check('the privacy page says the app keeps only the text', /keeps no sound/.test(pv));
  check('no errors (no speech)', !g.errs.length, g.errs.slice(0, 3)); await g.browser.close();
})();
