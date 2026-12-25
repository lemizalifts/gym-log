/* BS89 (Kyle 18 Dec: A, named "Patch Notes", plain and only what users notice): Me > Patch Notes lists app changes by day,
   with a dot until opened. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T21:00:00' });
  await h.ev('location.hash = "#me"; render()'); await h.page.waitForSelector("#ms-patch", { state: "attached" });
  check('Me has a Patch Notes section', /Patch Notes/i.test(await h.ev('document.getElementById("ms-patch")?.innerText || ""')));
  check('it shows a dot with the number of new notes', await h.ev('!!document.querySelector("#ms-patch .cndot")') && new RegExp(await h.ev('PATCH_NOTES.length') + ' new').test(await h.ev('document.querySelector("#ms-patch summary").innerText')));
  check('notes are grouped by day, newest first', await h.ev('(() => { const d = new Date(PATCH_NOTES[0][1] + "T12:00:00"), t = document.querySelector("#ms-patch .pnday h3").textContent; return t.includes(String(d.getDate())) && t.includes(d.toLocaleDateString("en-GB", { month: "long" })) && t.includes(String(d.getFullYear())) && PATCH_NOTES.every((n, i, a) => !i || a[i - 1][1] >= n[1]); })()'));
  const fs = require('fs'), dir = require('path').join(__dirname, '../../../notes-next'), next = fs.readdirSync(dir).filter(f => f.endsWith('.txt')).flatMap(f => fs.readFileSync(dir + '/' + f, 'utf8').trim().split('\n'));
  check('every note that waits for its release ends with a full stop', next.every(n => /\.$/.test(n)), next.filter(n => !/\.$/.test(n)));
  check('every note is one or two plain sentences that end with a full stop', await h.ev('PATCH_NOTES.every(n => /\\.$/.test(n[2]) && n[2].split(/\\. (?=[A-Z])/).length <= 3 && !/!/.test(n[2]))'));
  check('notes are newest first by version', await h.ev('PATCH_NOTES.every((n, i) => !i || verNum(PATCH_NOTES[i - 1][0]) >= verNum(n[0]))'));
  await h.ev('(d => { d.open = true; d.dispatchEvent(new Event("toggle")); })(document.getElementById("ms-patch"))'); await h.page.waitForTimeout(100);
  check('opening it marks the notes as seen', await h.ev('ls.get("gl.patchSeen")') === await h.ev('PATCH_NOTES[0][0]'));
  await h.ev('render()'); await h.page.waitForTimeout(200);
  check('after that there is no dot', !(await h.ev('!!document.querySelector("#ms-patch .cndot")')));
  check('the search finds it', await h.ev('/patch/.test(document.querySelector("#ms-patch .pnotes").dataset.k)'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
