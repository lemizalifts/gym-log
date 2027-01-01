/* #537: sign out, sign in again with no signal, then the signal returns. The first sheet read failed, so the app must
   read again by itself: before, every page stayed on grey boxes until the app was closed. */
const { open, check, logSet } = require('../lib.js');
const until = async (h, js) => { for (const end = Date.now() + 20000; Date.now() < end;) { if (await h.ev(js).catch(() => false)) return true; await h.page.waitForTimeout(50); } return false; };   // lib's until stops at a page change, and the sign-in is one
const tap = (h, act) => until(h, `(b => { if (b) b.click(); return !!b; })(document.querySelector('[data-act=${act}]'))`);
const run = async (waiting, ranOut) => {
  const t = waiting ? 'one set waits' : ranOut ? 'the sign-in ran out' : 'nothing waits', G = { ok: false };
  const route = async (page, ctx) => {
    await ctx.route('https://accounts.google.com/**', r => { const st = new URL(r.request().url()).searchParams.get('state');
      r.fulfill({ status: 200, contentType: 'text/html', body: `<script>location.replace("http://gn.test/#${G.ok ? 'access_token=NEW&expires_in=3600' : 'error=login_required'}&state=${st}")</script>` }); });
    await ctx.route('https://oauth2.googleapis.com/**', r => r.fulfill({ status: 200, body: '{}' }));
    await ctx.route('https://openidconnect.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"email":"a@b.c"}' }));
  };
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#train', route, vp: [320, 700], ls: { 'gl.email': 'a@b.c' } });
  h.page.on('dialog', d => d.accept());
  await until(h, '!!D');
  h.state.mode = 'offline';
  if (waiting) { await h.ev('curEx = 0; render()'); await logSet(h, await h.ev('rows.indexOf(dayRows(week, day)[0])'), 0, 8, 2, 60); await until(h, 'queue.length === 1'); }
  await h.ev("location.hash = '#me'");
  await until(h, `!!document.querySelector('[data-act=signout]')`); await h.page.waitForTimeout(800);   // the page slide-in ends first: a tap in the middle of it is not what #537 is about
  await tap(h, 'signout'); G.ok = true;
  await tap(h, 'signin'); await until(h, `/No signal, and nothing/.test(document.querySelector('#view').innerText)`);
  check(t + ': no sheet copy on the phone while there is no signal', await h.ev('!D'));
  if (ranOut) await h.ev('ls.set(AUTH, { token: "OLD", exp: Date.now() - 1000 })');
  h.state.mode = 'ok';
  if (ranOut) { await h.page.evaluate(() => dispatchEvent(new Event('online')));
    await until(h, `!!document.querySelector('#banner [data-act=reauth]')`);
    check(t + ': the bar to sign in again shows', await h.ev(`!!document.querySelector('#banner [data-act=reauth]')`));
    return h.browser.close(); }
  if (waiting) await tap(h, 'flush'); else await h.page.evaluate(() => dispatchEvent(new Event('online')));
  check(t + ': the app reads the sheet when the signal returns', await until(h, '!!D && !queue.length'));   // one look: the app saves its settings right after
  for (const r of ['today', 'progress', 'me']) { await h.ev(`location.hash = '#${r}'`); await h.page.waitForTimeout(400); await until(h, "document.querySelector('#view').innerText.trim().length > 60");   // Progress loads its own file first
    const n = await h.page.evaluate(() => document.querySelector('#view').innerText.trim().length); check(`${t}: ${r} shows its page`, n > 60, n); }
  await h.browser.close();
};
Promise.all([run(true), run(false), run(false, true)]).catch(e => { check('the run ends', false, String(e)); process.exit(1); });
