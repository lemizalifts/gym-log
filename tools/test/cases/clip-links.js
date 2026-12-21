/* Audit L1: a demo-library row is written by any sheet editor, so the clip frame shows only a Drive id or a Drive/YouTube link. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today' });
  const v = c => h.ev(`clipView({ clip: ${JSON.stringify(c)} })`);
  const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
  check('a Drive id opens in the Drive frame', (await v(id)).includes(`drive.google.com/file/d/${id}/preview`));
  check('a YouTube link is offered as a link', /href="https:\/\/www\.youtube\.com\/watch\?v=abc"/.test(await v('https://www.youtube.com/watch?v=abc')));
  check('a Drive link is offered as a link', /href="https:\/\/drive\.google\.com\//.test(await v('https://drive.google.com/file/d/x/view')));
  const bad = await v('https://evil.example/google-login');
  check('any other site gives no link and no frame', !/href=|iframe/.test(bad) && !/evil/.test(bad), bad);
  const look = await v('https://drive.google.com.evil.example/x');
  check('a look-alike host gives no link', !/href=/.test(look), look);
  const odd = await v('../../x?y');
  check('a short or odd id gives no frame', !/iframe/.test(odd), odd);
  check('http (not https) gives no link', !/href=/.test(await v('http://youtu.be/abc')));
  check('a Google Form link gives no link', !/href=/.test(await v('https://docs.google.com/forms/d/e/x/viewform')));
  check('a YouTube redirect gives no link', !/href=/.test(await v('https://www.youtube.com/redirect?q=https://evil.example')));
  await h.browser.close();
})();
