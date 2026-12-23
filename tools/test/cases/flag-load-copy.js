// A flag or note save writes only the flag and note cells. A load that is typed but not saved must not go into the phone copy of the row,
// or the phone and the sheet show different loads until the next full read.
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
(async () => {
  const S = F.make(JSON.parse(JSON.stringify(require('../seed.json'))));
  const h = await open({ hash: '#train', now: '2026-12-21T09:00:00', token: true, google: S.handler }); await h.page.waitForTimeout(900);
  const i = await h.ev('rows.findIndex(x => x.week === 2 && x.day === "D1" && !loggedSets(x))'), r = await h.ev(`rows[${i}].r`);
  const idle = async () => { for (let k = 0; k < 60 && await h.ev('queue.length'); k++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(400); };
  const type = v => h.page.evaluate(([i, v]) => { const e = document.querySelector(`.card[data-i="${i}"] [data-a=load]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [i, v]);
  const note = t => h.page.evaluate(([i, t]) => { const e = document.querySelector(`.card[data-i="${i}"] [data-a=notes]`); e.value = t; e.dispatchEvent(new Event('change', { bubbles: true })); }, [i, t]);
  const phone = () => h.ev(`String(D.log[${r} - 5][7] || "")`), sheet = () => String(S.get('Log', r)[7] || '');

  await type('77'); await note('felt fine'); await idle();
  check('the note reached the sheet', S.get('Log', r)[19] === 'felt fine', S.get('Log', r)[19]);
  check('no set saved: the typed load is not in the phone copy, as it is not in the sheet', await phone() === sheet(), await phone() + ' / ' + sheet());
  check('the typed load stays in the box', await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-a=load]`).value, i) === '77');

  await logSet(h, i, 0, 8, 2, 77); await h.page.waitForTimeout(1300); await idle();
  check('a saved set puts the load in both', await phone() === '77' && sheet() === '77', await phone() + ' / ' + sheet());
  await type('99'); await note('second note'); await idle();
  check('after a set: a new typed load with only a note save changes neither copy', await phone() === '77' && sheet() === '77', await phone() + ' / ' + sheet());
  // the read of the sheet's own values after a set save is slow, and the next load is typed in that time
  await type('77'); await h.ev('(() => { const g = getRanges; getRanges = async function (r) { if (String(r[0]).includes("!U")) await new Promise(z => setTimeout(z, 1500)); return g.apply(this, arguments); }; })(); 1');
  await logSet(h, i, 1, 8, 2, 77); await h.page.waitForTimeout(500); await type('99'); await h.page.waitForTimeout(2800); await idle();
  check('a load typed while the save finishes is not in the phone copy', await phone() === '77' && sheet() === '77', await phone() + ' / ' + sheet());

  const j = await h.ev(`rows.findIndex(x => x.week === 2 && x.day === "D1" && !loggedSets(x) && x.r !== ${r})`), r2 = await h.ev(`rows[${j}].r`);
  await h.ev(`(() => { const x = rows[${j}]; x.load = "66"; x.s[0].load = "66"; x.s[0].reps = "8"; x.notes = "note first"; writeLog(x, "flags"); })(); 1`); await idle();
  check('a note save puts no unsaved set in the phone copy', await h.ev(`String(D.log[${r2} - 5][8] || "")`) === String(S.get('Log', r2)[8] || ''), await h.ev(`D.log[${r2} - 5].slice(7, 10)`));
  check('no page errors', !h.errs.length, h.errs.slice(0, 2).join(' | '));
  await h.browser.close();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
