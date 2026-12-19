/* BS98: a copy of the app on another address says it is not the official app; the real, test and preview hosts do not. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today' });
  check('test host: no warning', await h.page.evaluate(() => !document.getElementById('copysite')));
  check('official host passes', await h.ev('copySite("lemizalifts.github.io")') === false);
  check('preview hosts pass', await h.ev('[copySite("localhost"), copySite("abc.claudeusercontent.com"), copySite("claude.ai")].every(x => x === false)'));
  check('a copy is caught', await h.ev('[copySite("someone.github.io"), copySite("gym-nut.netlify.app"), copySite("evilclaude.ai")].every(x => x === true)'));
  await h.ev('copyGuard("someone.github.io"); copyGuard("someone.github.io")');
  const t = await h.page.evaluate(() => [document.querySelectorAll('#copysite').length, document.getElementById('copysite')?.innerText || '']);
  check('one warning with the real address', t[0] === 1 && /not the official Gym Nut address/.test(t[1]) && /lemizalifts\.github\.io\/gym-log/.test(t[1]), t);
  check('privacy page names the official address', require('fs').readFileSync(require('path').join(__dirname, '../../../privacy.html'), 'utf8').includes('https://lemizalifts.github.io/gym-log/'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
