/* T55 (coverage matrix, Kyle 22 Dec): a phone or browser with no speech to text, no location and no vibration.
   Each feature that uses one must still work by its other route, save to the phone and the sheet, and survive a reload. */
const { open, check, logSet } = require('../lib.js');
const STRIP = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
  try { Object.defineProperty(Navigator.prototype, 'geolocation', { get: () => undefined, configurable: true }); } catch (_) {}
  try { delete Navigator.prototype.vibrate; } catch (_) {} };
const bare = async opt => { const h = await open(opt); await h.page.addInitScript(STRIP); await h.page.reload(); await h.page.waitForTimeout(500); return h; };
(async () => {
  // 1) speech: Train voice note falls back to typing; the note lands on the exercise, in the log write, and after a reload
  // noon: from 00:00 to 04:00 a saved set moves today back a day (lateShiftH), so the reload would show another session
  const h = await bare({ now: '2026-12-21T12:00:00', hash: '#train', token: true, settings: { haptics: true } });
  check('the browser really has no speech, location or vibration', await h.page.evaluate(() => !window.SpeechRecognition && !window.webkitSpeechRecognition && !navigator.geolocation && !navigator.vibrate));
  await h.ev('openVoice()'); await h.page.waitForTimeout(500);
  check('Train voice note: no Start talking button, the keyboard hint shows', await h.page.evaluate(() => !document.querySelector('#voice [data-act=mic]') && /keyboard/i.test(document.querySelector('#voice .hint')?.innerText || '')));
  const ex = await h.ev('dayRows(week, day)[0].plain');
  await h.page.fill('#vtext', ex + ' seat on 4 felt better'); await h.page.click('#voice [data-act=voicesave]'); await h.page.waitForTimeout(800);
  const notes = await h.ev('dayRows(week, day)[0].notes || ""');
  check('Train voice note: the typed note lands on the named exercise', /seat on 4 felt better/.test(notes), { ex, notes });
  check('Train voice note: the note is in a sheet write', h.writes.some(w => /seat on 4 felt better/.test(w || '')), h.writes.length);
  // 2) vibration: haptics on, no navigator.vibrate -> the hidden-switch fallback must not break a saved set
  const before = h.writes.length;
  const ci = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i); await logSet(h, ci, 0, 10, 2, 40); await h.page.waitForTimeout(800);
  check('no vibration: a set with haptics on still saves and is written', h.writes.length > before, h.writes.length - before);
  await h.page.reload(); await h.page.waitForTimeout(600);
  check('after a reload the voice note is still on the exercise', /seat on 4 felt better/.test(await h.ev('dayRows(week, day)[0].notes || ""')));
  check('no errors (Train, speech and vibration missing)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // speech: feedback box has no mic, a typed note still goes to the queue
  const f = await bare({ hash: '#today', token: true });
  await f.ev('openFeedback()'); await f.page.waitForTimeout(400);
  check('Feedback: no mic button, the text box shows', await f.page.evaluate(() => !document.querySelector('#fbsheet [data-a=fbmic]') && !!document.getElementById('fbtext')));
  await f.page.fill('#fbtext', 't55 typed note'); await f.page.click('#fbsheet [data-act=fbsend]'); await f.page.waitForTimeout(1200);
  const q = JSON.stringify(f.writes) + await f.ev('JSON.stringify(ls.get("gl.fbq", []).concat(ls.get("gl.formq", [])))');
  check('Feedback: the typed note is sent or queued', /t55 typed note/.test(q));
  check('no errors (feedback)', !f.errs.length, f.errs.slice(0, 3)); await f.browser.close();
  // 3) location: Me > Gyms says it is not available, offers no button that does nothing, and adding a gym by name still works
  const g = await bare({ hash: '#me', token: true, settings: { gymGeo: true } });
  await g.ev('geoSt = ""; gymRows()'); await g.page.waitForTimeout(400);
  const rowsHtml = await g.ev('gymRows()');
  check('Me > Gyms: location says "Not available" and offers no Turn on button', /Not available/.test(rowsHtml) && !/data-act="gymloc"/.test(rowsHtml), rowsHtml.slice(0, 200));
  check('no location: geoOK() is false even with gymGeo on', (await g.ev('geoOK()')) === false);
  const n0 = g.writes.length;
  // the harness answers no sheet reads, so the Gyms tab state is unknown (gymTab undefined); set it as after a real read
  await g.ev('addGym("T55 Gym", null); gymTab = true; gymSync(); render()'); await g.page.waitForTimeout(1500);
  check('no location: a gym added by name is written to the Gyms tab', g.writes.slice(n0).some(w => /T55 Gym/.test(w || '')));
  await g.page.reload(); await g.page.waitForTimeout(600);
  check('after a reload the gym is still there', /T55 Gym/.test(await g.ev('JSON.stringify(gyms())')));
  check('no errors (location missing)', !g.errs.length, g.errs.slice(0, 3)); await g.browser.close();
})();
