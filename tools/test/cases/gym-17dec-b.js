// Kyle's gym notes 17 Dec 17:57 (swap search: "chin" showed machines, Match tags gone) and 18:02 (what goes in the load box on chin-ups).
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await h.page.waitForTimeout(300);
  const o = await h.ev(`(() => { const x = rows.find(y => /pulldown/i.test(y.plain)); openPicker("swap", x); pick.q = "chin"; const html = plistHTML();
    const names = [...html.matchAll(/data-pick="([^"]+)"/g)].map(m => m[1]); closePicker();
    return { x: x.plain, names, match: /class="rk">Match/.test(html), newBtn: /New exercise: chin/.test(html), mach: qHit("Machine chest press", "chin"), pre: qHit("Lat pulldown (underhand)", "pull und") }; })()`);
  check('"chin" finds chin-ups', o.names.some(n => /chin-up/i.test(n)), o.names.slice(0, 8));
  check('"chin" no longer finds machines', !o.names.some(n => /machine/i.test(n) && !/chin/i.test(n)) && !o.mach, o.names.filter(n => /machine/i.test(n)).slice(0, 5));
  check('typed words match word starts in any order', o.pre, o);
  check('typing in Swap drops the same-muscle order and Match tags; name hits first; New exercise stays', !o.match && o.newBtn && /^chin/i.test(o.names[0]), o.names.slice(0, 4));
  const l = await h.ev(`(() => { const x = rows.find(y => y.week === 1) ; x.plain = "Weighted chin-up"; const a = card(x, rows.indexOf(x)); x.plain = "Lat pulldown (underhand)"; const b = card(x, rows.indexOf(x)); return { a: /Added kg/.test(a), b: /Added kg/.test(b) }; })()`);
  check('a bodyweight lift labels the box "Added kg"; a machine does not', l.a && !l.b, l);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
