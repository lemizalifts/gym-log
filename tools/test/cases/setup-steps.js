// D27 = L2 (Kyle 18 Dec 21:33): the sheet setup wait lists the real steps; the current one spins, finished ones are ticked.
const { open, check } = require('../lib.js');
(async () => { const h = await open({});
  const st = () => h.page.evaluate(() => [...document.querySelectorAll('#stList li')].map(l => l.className + ':' + l.textContent.trim()));
  await h.ev(`setupSteps = { list: ["Making your sheet", "Adding your plan", "Opening Today"] }; setupSay("Making your sheet"); 1`);
  let s = await st();
  check('every step is listed; the first one is current, none ticked', s.length === 3 && s[0] === 'now:Making your sheet' && s[1] === ':Adding your plan' && s[2] === ':Opening Today', s);
  const ul = await h.page.evaluate(() => { window.__ul = document.getElementById('stList'); return 1; });
  await h.ev(`setupSay("Adding your plan · 40%"); 1`); s = await st();
  check('a finished step gets a tick; the current one shows its real progress', s[0] === 'done:Making your sheet' && s[1] === 'now:Adding your plan 40%', s);
  check('the list updates in place (the spinner does not restart)', await h.page.evaluate(() => document.getElementById('stList') === window.__ul));
  await h.ev(`setupSay("Opening Today"); 1`); s = await st();
  check('last step: all earlier steps ticked', s[0].startsWith('done') && s[1].startsWith('done') && s[2].startsWith('now'), s);
  await h.ev(`setupSay("Setup stopped: error.", true); 1`);
  check('an error shows Try again, not the list', await h.page.evaluate(() => !document.getElementById('stList') && !!document.querySelector('[data-act=setupagain]')));
  await h.ev(`setupSay("Copying your old sets…"); 1`);
  check('after an error, plain messages work again', await h.page.evaluate(() => !document.getElementById('stList') && /Copying/.test(document.querySelector('.splash p').textContent)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close(); })();
