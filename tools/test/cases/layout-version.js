/* BS95: an app older than the sheet layout holds new changes after its session, with a grace time for a session under way. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ token: true, hash: '#today' }); const posts = [];
  await h.page.context().route(/sheets\.googleapis\.com/, r => { if (r.request().method() === 'POST') { posts.push(r.request().postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); } r.abort(); });
  check('same layout: not locked', JSON.parse(await h.ev('sheetLayoutV = 1; layoutLocked()')) === false);
  check('newer sheet layout, no session today: locked', JSON.parse(await h.ev('sheetLayoutV = 2; ls.set("gl.sess", {}); layoutLocked()')) === true);
  const r = JSON.parse(await h.ev('queue.push({ data: [{ range: "Log!H5", values: [["1"]] }], t: 1 }); flush().then(ok => JSON.stringify([ok, queue.length, $("banner").innerText]))'));
  check('a locked app keeps the change on the phone and asks for an update', r[0] === false && r[1] === 1 && /Update the app to save them/i.test(r[2]), r);
  check('nothing was sent', posts.length === 0, posts.length);
  const g = JSON.parse(await h.ev('const m = {}; m[sessKey()] = { start: Date.now() - 3600000, end: Date.now() }; ls.set("gl.sess", m); flush().then(ok => JSON.stringify([ok, queue.length]))'));
  check('a session started an hour ago may finish: the change is saved', g[0] === true && g[1] === 0 && posts.length === 1, g);
  check('after 3 hours the grace ends', JSON.parse(await h.ev('const m = {}; m[sessKey()] = { start: Date.now() - 4 * 3600000 }; ls.set("gl.sess", m); layoutLocked()')) === true);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
