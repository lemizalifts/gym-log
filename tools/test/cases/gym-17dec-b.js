// Kyle's gym notes 17 Dec 17:57 (swap search: "chin" showed machines, Match tags gone) and 18:02 (what goes in the load box on chin-ups).
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await h.page.waitForTimeout(300);
  const o = await h.ev(`(() => { const x = rows.find(y => /pulldown/i.test(y.plain)); openPicker("swap", x); pick.q = "chin"; const html = plistHTML();
    const chi = (() => { pick.q = 'chi'; return [...plistHTML().matchAll(/data-pick="([^"]+)"/g)].map(m => m[1]); })(); pick.q = 'chin'; const names = [...html.matchAll(/data-pick="([^"]+)"/g)].map(m => m[1]); closePicker();
    return { chi, html, x: x.plain, names, match: /class="rk">Match/.test(html), newBtn: /New exercise: chin/.test(html), mach: qHit("Machine chest press", "chi"), pre: qHit("Lat pulldown (underhand)", "und pull") }; })()`);
  check('"chin" finds chin-ups', o.names.some(n => /chin-up/i.test(n)), o.names.slice(0, 8));
  check('every hit for "chi" has chi in its own name', o.chi.length && o.chi.every(n => /chi/i.test(n)), o.chi.filter(n => !/chi/i.test(n)));
  check('"machine" still counts for "chi" (Kyle 18:25)', o.mach, o);
  check('typed words match anywhere in the name, any order', o.pre, o);
  check('typing in Swap keeps Match tags and New exercise', o.match && o.newBtn, o.names.slice(0, 6));
  check('no hit by another name only (Lat pulldown underhand is not in the chin list)', !o.names.includes('Lat pulldown (underhand)'), o.names);
  const l = await h.ev(`(() => { const x = rows.find(y => y.week === 1) ; x.plain = "Weighted chin-up"; const a = card(x, rows.indexOf(x)); x.plain = "Lat pulldown (underhand)"; const b = card(x, rows.indexOf(x)); return { a: /Added kg/.test(a), b: /Added kg/.test(b) }; })()`);
  check('a bodyweight lift labels the box "Added kg"; a machine does not', l.a && !l.b, l);
  const ss = await h.ev(`(() => { const rs = dayRows(week, day), a = rs[0], b = rs[1]; rs.forEach(y => y.name = y.name.replace(/ \(SS-[A-Z]\)/, "")); a.name += " (SS-Z)"; b.name += " (SS-Z)"; settings.ssKit = {}; ssStore()[ssKey(a.plain, b.plain)] = "keep"; const live1 = ssLive(a);
    ssStore()[ssKey(a.plain, b.plain)] = "split"; const live2 = ssLive(a), html = card(a, rows.indexOf(a)); return { live1, live2, mc: modCount(a), badge: /Superset/.test(html.split('class="tags')[1].split('</div>')[0]) }; })()`);
  check('after "Too far apart" the pair is not a superset: no SS badge, no modifier count, no superset badge credit', ss.live1 && !ss.live2 && ss.mc === 0 && !ss.badge, ss);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
