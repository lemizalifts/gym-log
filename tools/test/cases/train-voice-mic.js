/* Train voice note (Kyle 22 Dec, phone script A1): he tapped "Start talking", the button said "Stop", no microphone started and
   no words came; he had refused the microphone before and the app did not say how to allow it again. */
const { open, check } = require('../lib.js');
const SR = body => `window.SpeechRecognition = window.webkitSpeechRecognition = class { addEventListener() {} ${body} };`;
const btn = h => h.page.evaluate(() => document.querySelector('#voice [data-act=mic]').textContent);
const say = h => h.page.evaluate(() => document.getElementById('vprev').innerText);
const op = fake => open({ hash: '#train', route: async page => page.addInitScript(fake) });   // before the app loads: it reads the engine once
const go = async fake => { const h = await op(fake); await h.ev('openVoice()'); await h.page.waitForTimeout(400); await h.page.click('#voice [data-act=mic]'); return h; };
(async () => {
  // 1. the microphone was refused before: the phone answers "not-allowed" and then ends
  let h = await go(SR('start() { setTimeout(() => { this.onerror && this.onerror({ error: "not-allowed" }); this.onend && this.onend(); }, 30); } stop() {}'));
  await h.page.waitForTimeout(300);
  check('a refused microphone puts the button back to Start talking', /Start talking/.test(await btn(h)), await btn(h));
  check('a refused microphone says where to allow it', /microphone is blocked/i.test(await say(h)), await say(h));
  check('no errors (refused)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 2. the phone takes start() and then does nothing (no start, no error, no end)
  // 2a. the phone still shows its "allow the microphone" question after the wait: that is not a dead microphone (review 22 Dec)
  h = await op(SR('start() { setTimeout(() => { this.onstart && this.onstart(); this.onresult({ resultIndex: 0, results: [{ 0: { transcript: "late yes" }, isFinal: true, length: 1 }] }); }, 6000); } stop() {} abort() { window.__ab = 1; }'));
  await h.page.evaluate(() => { navigator.permissions.query = async () => ({ state: "prompt" }); }); await h.ev('openVoice()'); await h.page.waitForTimeout(400); await h.page.click('#voice [data-act=mic]');
  await h.page.waitForTimeout(6500);
  check('a slow answer to the microphone question does not stop the note', /Stop/.test(await btn(h)) && !(await h.page.evaluate(() => window.__ab)) && /late yes/.test(await h.page.evaluate(() => document.getElementById('vtext').value)), [await btn(h), await say(h)]);
  await h.browser.close();
  h = await op(SR('start() {} stop() {} abort() {}')); await h.page.evaluate(() => { navigator.permissions.query = async () => ({ state: "granted" }); });
  await h.ev('openVoice()'); await h.page.waitForTimeout(400); await h.page.click('#voice [data-act=mic]');
  await h.page.waitForTimeout(600);
  check('the button says Stop while the app waits for the microphone', /Stop/.test(await btn(h)));
  await h.page.waitForTimeout(4200);
  check('a microphone that never starts puts the button back to Start talking', /Start talking/.test(await btn(h)), await btn(h));
  check('a microphone that never starts says to type or use the keyboard microphone', /did not start/i.test(await say(h)), await say(h));
  await h.page.click('#voice [data-act=mic]'); await h.page.waitForTimeout(200);
  check('the button can be tapped again after that', /Stop/.test(await btn(h)));
  check('no errors (silent)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 3. the phone gives words only as not-final results until Stop (seen on iPhone): the words must show while you talk
  h = await go(SR('start() { setTimeout(() => { this.onstart && this.onstart(); this.onresult && this.onresult({ resultIndex: 0, results: [{ 0: { transcript: "seat on four felt better" }, isFinal: false, length: 1 }] }); }, 30); } stop() { this.onend && this.onend(); }'));
  await h.page.waitForTimeout(300);
  check('words show in the box while you talk', await h.page.evaluate(() => document.getElementById('vtext').value) === 'seat on four felt better', await h.page.evaluate(() => document.getElementById('vtext').value));
  await h.page.waitForTimeout(4200);
  check('a microphone that works is not stopped by the wait', /Stop/.test(await btn(h)), await btn(h));
  check('no errors (not final)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 4. final results are joined with a full stop and text already in the box is kept
  h = await op(SR('start() { setTimeout(() => { this.onstart && this.onstart(); const f = t => ({ 0: { transcript: t }, isFinal: true, length: 1 }); this.onresult({ resultIndex: 0, results: [f("row elbows wider")] }); this.onresult({ resultIndex: 1, results: [f("row elbows wider"), f("curl felt easy")] }); }, 30); } stop() { this.onend && this.onend(); }'));
  await h.ev('openVoice()'); await h.page.waitForTimeout(400); await h.page.fill('#vtext', 'typed first'); await h.page.click('#voice [data-act=mic]'); await h.page.waitForTimeout(300);
  check('final results are added after the typed text, one sentence each', await h.page.evaluate(() => document.getElementById('vtext').value) === 'typed first. row elbows wider. curl felt easy', await h.page.evaluate(() => document.getElementById('vtext').value));
  check('no errors (final)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 5. Kyle's second report: Start, nothing happens, close the page, open it again: the button was dead until a reload
  h = await go(SR('start() {} stop() {} abort() {}'));
  await h.page.waitForTimeout(300); await h.page.click('#voice [data-act=voiceclose]'); await h.page.waitForTimeout(500);
  await h.ev('openVoice()'); await h.page.waitForTimeout(400); await h.page.click('#voice [data-act=mic]'); await h.page.waitForTimeout(200);
  check('after the page is closed and opened again, the button starts again', /Stop/.test(await btn(h)), await btn(h));
  await h.page.click('#voice [data-act=mic]'); await h.page.waitForTimeout(1300);
  check('Stop works on a phone that does not answer it', /Start talking/.test(await btn(h)), await btn(h));
  check('no errors (closed)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
