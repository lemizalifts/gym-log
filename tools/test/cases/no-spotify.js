/* Spotify removed (Kyle 18 Dec 12:23): no Spotify code, no Spotify host in the CSP, old phone data cleared once. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
(async () => {
  const root = path.join(__dirname, '../../..');
  const js = ['app.js', 'me.js', 'progress.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n').replace(/\/\* Spotify removed[\s\S]*?\*\//, '');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  check('app.js has no Spotify code', !/spotify\.com|hypeCard|spTok|spotifyRows|spSync/.test(js));
  check('the CSP has no Spotify host', !/spotify/i.test(html));
  const h = await open({ now: '2026-12-18T09:00:00', hash: '#me', settings: { spotifyId: 'abc' }, ls: { 'gl.sp': { access: 'x' }, 'gl.hype': { a: 1 }, 'gl.settimes': [{ t: 1 }] } });
  const left = JSON.parse(await h.ev('JSON.stringify([localStorage.getItem("gl.sp"), localStorage.getItem("gl.hype"), localStorage.getItem("gl.settimes"), "spotifyId" in settings])'));
  check('old Spotify data is cleared', JSON.stringify(left) === '[null,null,null,false]', left);
  check('Me has no Spotify section', !/spotify/i.test(await h.page.evaluate(() => document.body.innerText)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
