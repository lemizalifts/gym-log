/* Security audit 21 Dec: M1 (a session name from a shared plan is shown as text, not HTML), M2 (free text written to the
   sheet never becomes a formula) and L7 (sign out also clears the new-user-preview backup). */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ token: true, sheet: true, hash: '#train', settings: { name: 'Kyle' } });
  await h.ev('week = 1; const c = Object.keys(sessNames)[0] || day; day = c; sessNames[c] = "Push<form id=evil action=\\"https://docs.google.com/x\\"><input name=p></form>"; render()');
  await h.ev('openPicker("add")'); await h.page.waitForTimeout(200);
  await h.ev('pick.chosen = { name: "Bench press", cred: MUSC.map(() => 0) }; drawPicker()'); await h.page.waitForTimeout(200);
  check('M1: the session name shows as text, no form is made', await h.page.evaluate(() => !document.querySelector('#picker form, #evil') && /Push<form/.test(document.querySelector('#picker').textContent)));
  await h.ev('closePicker(); addExercise("=HYPERLINK(\\"https://evil.example\\",\\"Bench\\")", 3, "=IMAGE(\\"https://evil.example\\")", "+1", [], 0)');
  await h.page.waitForTimeout(800);
  const q = await h.ev('JSON.stringify(queue.map(x => x.data))'), sent = h.writes.join(' ') + ' ' + q;
  check('M2: the name, reps and RIR are stored as text', /'=HYPERLINK/.test(sent) && /'=IMAGE/.test(sent) && !/"=HYPERLINK/.test(sent.replace(/\\"/g, '')) , sent.slice(0, 400));
  await h.ev('ensureLibrary("@SUM(1)", MUSC.map(() => 0))'); await h.page.waitForTimeout(500);
  const sent2 = h.writes.join(' ') + ' ' + await h.ev('JSON.stringify(queue.map(x => x.data))');
  check('M2: a new Library name is stored as text', /'@SUM\(1\)/.test(sent2));
  await h.page.evaluate(() => localStorage.setItem('glpreview.backup', '{"gl.settings":"{}"}'));
  await h.page.context().route(/oauth2\.googleapis\.com/, r => r.fulfill({ status: 200, body: '' }));
  h.page.on('dialog', d => d.accept());
  await h.ev('queue.length = 0; ls.set("gl.queue", queue); signOutAll()').catch(() => {}); await h.page.waitForTimeout(1200);
  check('L7: sign out clears the preview backup', await h.page.evaluate(() => localStorage.getItem('glpreview.backup') === null));
  await h.browser.close();
})();
